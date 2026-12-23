import os
import numpy as np
import trimesh
from pathlib import Path
from typing import Optional
import csv

DATA_DIR = Path(__file__).parent.parent / "data"
FEATURES_FILE = DATA_DIR / "features.csv"


def extract_features_for_training(file_path: str, model_id: str) -> Optional[dict]:
    try:
        mesh = trimesh.load(file_path)
      

        if isinstance(mesh, trimesh.Scene):
            geometries = list(mesh.geometry.values())
            if not geometries:
                return None
            mesh = trimesh.util.concatenate(geometries)

        if not hasattr(mesh, 'faces') or len(mesh.faces) == 0:
            return None

        # розміри
        bounds = mesh.bounds
        size = bounds[1] - bounds[0]

        # реальний об'єм
        if mesh.is_watertight:
            real_volume = float(abs(mesh.volume))
        else:
            try:
                fixed = mesh.copy()
                trimesh.repair.fill_holes(fixed)
                real_volume = float(abs(fixed.volume)) if fixed.is_watertight else float(mesh.convex_hull.volume) * 0.12
            except:
                real_volume = float(mesh.convex_hull.volume) * 0.12

        surface_area = float(mesh.area)

        # аналіз нависань
        face_normals = mesh.face_normals
        down_vector = np.array([0, 0, -1])
        angles = np.arccos(np.clip(np.dot(face_normals, down_vector), -1, 1))
        overhang_mask = angles < np.radians(45)
        overhang_ratio = float(np.sum(overhang_mask) / len(face_normals))

        # ізольовані нависання
        has_isolated_overhangs = False
        if np.sum(overhang_mask) > 0:
            overhang_face_indices = np.where(overhang_mask)[0]
            overhang_centers = mesh.triangles_center[overhang_face_indices]

            sample_size = min(50, len(overhang_centers))
            sample_indices = np.random.choice(
                len(overhang_centers), sample_size, replace=False
            )

            isolated_count = 0
            for idx in sample_indices:
                center = overhang_centers[idx]
                ray_origin = center + np.array([0, 0, 0.1])
                ray_direction = np.array([[0, 0, -1]])

                try:
                    locations, _, _ = mesh.ray.intersects_location(
                        ray_origins=[ray_origin],
                        ray_directions=ray_direction
                    )
                    below = [l for l in locations if l[2] < center[2] - 0.5]
                    if len(below) == 0:
                        isolated_count += 1
                except:
                    pass

            isolated_ratio = isolated_count / sample_size if sample_size > 0 else 0

            if isolated_ratio > 0.10:
                overhang_ratio = max(overhang_ratio, 0.20)
                has_isolated_overhangs = True
            elif isolated_ratio > 0.05:
                overhang_ratio = max(overhang_ratio, 0.12)
                has_isolated_overhangs = True

        # товщина стінок
        if len(mesh.vertices) > 200:
            sample_idx = np.random.choice(
                len(mesh.vertices), min(200, len(mesh.vertices)), replace=False
            )
            sample_verts = mesh.vertices[sample_idx]
            distances = []
            for i in range(0, len(sample_verts), 10):
                dists = np.linalg.norm(sample_verts - sample_verts[i], axis=1)
                dists = dists[dists > 0]
                if len(dists) > 0:
                    distances.append(np.min(dists))
            min_wall = float(np.percentile(distances, 5)) if distances else 1.0
        else:
            min_wall = 1.0

        # вага PLA
        volume_cm3 = real_volume / 1000
        weight_pla = volume_cm3 * 1.24

        # aspect ratio
        aspect_ratio = max(size) / (min(size) + 0.001)

        # складність
        complexity = min(1.0, (
            overhang_ratio * 0.4 +
            min(1.0, len(mesh.faces) / 100000) * 0.3 +
            (0.3 if not mesh.is_watertight else 0.0)
        ))

        # мітки
        if not mesh.is_watertight and complexity > 0.6:
            material = "PETG"
        elif min_wall < 0.8:
            material = "PLA"
        elif weight_pla > 300:
            material = "PETG"
        elif overhang_ratio > 0.4:
            material = "PETG"
        elif complexity > 0.7:
            material = "PETG"
        elif float(size[2]) > 150 and aspect_ratio > 5:
            material = "ABS"
        else:
            material = "PLA"

        if complexity > 0.8 or weight_pla > 400:
            infill = 40
        elif complexity > 0.6 or weight_pla > 200:
            infill = 30
        elif overhang_ratio > 0.3:
            infill = 25
        else:
            infill = 20

        needs_supports = int(
            overhang_ratio > 0.10 or has_isolated_overhangs
        )
        is_printable = int(
            mesh.is_watertight and
            min_wall > 0.4 and
            float(size[0]) <= 256 and
            float(size[1]) <= 256 and
            float(size[2]) <= 256
        )

        return {
            "model_id": model_id,
            "size_x": round(float(size[0]), 2),
            "size_y": round(float(size[1]), 2),
            "size_z": round(float(size[2]), 2),
            "volume": round(real_volume, 2),
            "surface_area": round(surface_area, 2),
            "vertex_count": len(mesh.vertices),
            "face_count": len(mesh.faces),
            "min_wall_thickness": round(min_wall, 3),
            "overhang_ratio": round(overhang_ratio, 4),
            "is_watertight": int(mesh.is_watertight),
            "weight_pla": round(weight_pla, 2),
            "complexity_score": round(complexity, 4),
            "aspect_ratio": round(float(aspect_ratio), 3),
            "has_isolated_overhangs": int(has_isolated_overhangs),
            "material": material,
            "infill": infill,
            "needs_supports": needs_supports,
            "is_printable": is_printable,
        }

    except Exception as e:
        print(f"Помилка обробки {model_id}: {e}")
        return None


def process_dataset(stl_folder: str, max_models: int = None):
    DATA_DIR.mkdir(exist_ok=True)
    stl_path = Path(stl_folder)

    all_files = (
        list(stl_path.glob("**/*.stl")) +
        list(stl_path.glob("**/*.obj"))
    )

    # завантажуємо вже оброблені ID
    existing_ids = set()
    if FEATURES_FILE.exists():
        with open(FEATURES_FILE, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                existing_ids.add(row['model_id'])
        print(f"Вже оброблено: {len(existing_ids)} файлів")

    stl_files = [f for f in all_files if f.stem not in existing_ids]
    print(f"Нових файлів для обробки: {len(stl_files)}")

    if not stl_files:
        print("Всі файли вже оброблені!")
        return

    results = []
    for i, stl_file in enumerate(stl_files):
        if i % 1 == 0:
            print(f"Прогрес: {i}/{len(stl_files)} — {stl_file.name}")

        features = extract_features_for_training(
            str(stl_file),
            stl_file.stem
        )
        if features:
            results.append(features)

    if not results:
        print("Не вдалось обробити жодного файлу!")
        return

    with open(FEATURES_FILE, 'a', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=results[0].keys())
        if not existing_ids:
            writer.writeheader()
        writer.writerows(results)

    print(f"Збережено {len(results)} нових записів у {FEATURES_FILE}")


if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1:
        process_dataset(sys.argv[1])
    else:
        print("Використання: python -m src.dataset /шлях/до/stl/файлів")