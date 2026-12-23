import torch
import numpy as np
import joblib
from pathlib import Path
from .model import PrintabilityNet
from .analyzer import analyze_model, get_issues

MODELS_DIR = Path(__file__).parent.parent / "models"

MATERIAL_NAMES = {0: "PLA", 1: "PETG", 2: "ABS", 3: "TPU"}

FEATURE_COLUMNS = [
    "size_x", "size_y", "size_z",
    "volume", "surface_area",
    "vertex_count", "face_count",
    "min_wall_thickness", "overhang_ratio",
    "is_watertight", "weight_pla",
    "complexity_score", "aspect_ratio",
    "has_isolated_overhangs"
]

def load_model():
    model = PrintabilityNet(input_size=14)
    model.load_state_dict(
        torch.load(MODELS_DIR / "best_model.pt", map_location="cpu")
    )
    model.eval()
    return model

def predict(file_path: str) -> dict:
    """
    Аналізує STL/OBJ файл і повертає передбачення навченої моделі
    """
    # геометричний аналіз
    features = analyze_model(file_path)
    if not features:
        return None

    # завантаження моделі та скейлера
    model = load_model()
    scaler = joblib.load(MODELS_DIR / "scaler.pkl")

    # підготовка ознак
    size = features.size_x * features.size_y * features.size_z
    aspect_ratio = max(features.size_x, features.size_y, features.size_z) / (
        min(features.size_x, features.size_y, features.size_z) + 0.001
    )

    feature_vector = np.array([[
        features.size_x,
        features.size_y,
        features.size_z,
        features.volume,
        features.surface_area,
        features.vertex_count,
        features.face_count,
        features.min_wall_thickness,
        features.overhang_ratio,
        int(features.is_watertight),
        features.estimated_weight_pla,
        features.complexity_score,
        aspect_ratio,
        int(features.has_isolated_overhangs),
    ]], dtype=np.float32)

    # нормалізація
    feature_scaled = scaler.transform(feature_vector)
    tensor = torch.FloatTensor(feature_scaled)

    # передбачення
    with torch.no_grad():
        outputs = model(tensor)

    material_probs = torch.softmax(outputs["material"], dim=1).numpy()[0]
    material_idx = int(np.argmax(material_probs))
    material = MATERIAL_NAMES[material_idx]
    material_confidence = float(material_probs[material_idx])

    infill = int(round(float(outputs["infill"].numpy()[0][0])))
    infill = max(10, min(80, infill))

    needs_supports = float(outputs["supports"].numpy()[0][0]) > 0.5
    is_printable = float(outputs["printable"].numpy()[0][0]) > 0.5

    issues = get_issues(features)

    return {
        "features": {
            "size_x": round(features.size_x, 2),
            "size_y": round(features.size_y, 2),
            "size_z": round(features.size_z, 2),
            "volume": round(features.volume, 2),
            "surface_area": round(features.surface_area, 2),
            "vertex_count": features.vertex_count,
            "face_count": features.face_count,
            "min_wall_thickness": round(features.min_wall_thickness, 2),
            "overhang_ratio": round(features.overhang_ratio, 3),
            "is_watertight": features.is_watertight,
            "estimated_weight_pla": round(features.estimated_weight_pla, 2),
            "complexity_score": round(features.complexity_score, 3),
        },
        "issues": issues,
        "has_critical_issues": any(i["severity"] == "critical" for i in issues),
        "recommendations": {
            "material": material,
            "material_confidence": round(material_confidence * 100, 1),
            "material_reason": f"ML модель впевнена на {material_confidence*100:.1f}%",
            "infill": infill,
            "infill_reason": f"Розраховано на основі геометрії моделі",
            "needs_supports": needs_supports,
            "layer_height": 0.2,
            "print_speed": 60 if features.complexity_score < 0.5 else 40,
        },
        "ml_predictions": {
            "material_probabilities": {
                MATERIAL_NAMES[i]: round(float(p) * 100, 1)
                for i, p in enumerate(material_probs)
            },
            "is_printable": is_printable,
        }
    }