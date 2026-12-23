import trimesh
import numpy as np
from dataclasses import dataclass
from typing import Optional

@dataclass
class ModelFeatures:
    """Геометричні ознаки 3D моделі для AI аналізу"""
    # розміри
    size_x: float
    size_y: float
    size_z: float
    volume: float 
    surface_area: float
    
    # складність геометрії
    vertex_count: int
    face_count: int
    
    # проблемні зони
    min_wall_thickness: float
    overhang_ratio: float
    is_watertight: bool
    has_self_intersections: bool
    has_isolated_overhangs: bool
    
    # для розрахунку
    estimated_weight_pla: float
    complexity_score: float


def analyze_model(file_path: str) -> Optional[ModelFeatures]:
    try:
        mesh = trimesh.load(file_path)
        
        if isinstance(mesh, trimesh.Scene):
            mesh = trimesh.util.concatenate(
                [g for g in mesh.geometry.values()]
            )

        original_mesh = mesh
        
        if len(mesh.faces) > 100000:
            print(f"Спрощуємо для ray casting: {len(mesh.faces)} → 50000")
            target = 50000 / len(mesh.faces)
            simplified_mesh = mesh.simplify_quadric_decimation(target)
        else:
            simplified_mesh = mesh
        
        # розміри
        bounds = original_mesh.bounds
        size = bounds[1] - bounds[0]
        
        # реальний об'єм
        if original_mesh.is_watertight:
            real_volume = float(abs(original_mesh.volume))
        else:
            try:
                fixed = original_mesh.copy()
                trimesh.repair.fill_holes(fixed)
                real_volume = float(abs(fixed.volume)) if fixed.is_watertight else float(original_mesh.convex_hull.volume) * 0.12
            except:
                real_volume = float(original_mesh.convex_hull.volume) * 0.12
        
        surface_area = float(original_mesh.area)
        
        # нависання на оригінальній
        face_normals = original_mesh.face_normals
        down_vector = np.array([0, 0, -1])
        angles = np.arccos(np.clip(np.dot(face_normals, down_vector), -1, 1))
        overhang_mask = angles < np.radians(45)
        overhang_ratio = float(np.sum(overhang_mask) / len(face_normals))
        
        # ray casting на спрощеній моделі
        has_isolated_overhangs = False
        if np.sum(overhang_mask) > 0:
            s_normals = simplified_mesh.face_normals
            s_angles = np.arccos(np.clip(np.dot(s_normals, down_vector), -1, 1))
            s_overhang_mask = s_angles < np.radians(45)
            
            if np.sum(s_overhang_mask) > 0:
                overhang_indices = np.where(s_overhang_mask)[0]
                overhang_centers = simplified_mesh.triangles_center[overhang_indices]
                
                # стабільний seed для однакових результатів
                rng = np.random.RandomState(42)
                sample_size = min(50, len(overhang_centers))
                sample_indices = rng.choice(
                    len(overhang_centers), sample_size, replace=False
                )
                
                isolated_count = 0
                for idx in sample_indices:
                    center = overhang_centers[idx]
                    ray_origin = center + np.array([0, 0, 0.1])
                    ray_direction = np.array([[0, 0, -1]])
                    
                    try:
                        locations, _, _ = simplified_mesh.ray.intersects_location(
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
        
        # товщина стінок — стабільний seed
        if len(original_mesh.vertices) > 100:
            rng = np.random.RandomState(42)
            sample_indices = rng.choice(
                len(original_mesh.vertices), min(200, len(original_mesh.vertices)), replace=False
            )
            sample_vertices = original_mesh.vertices[sample_indices]
            distances = []
            for i in range(0, len(sample_vertices), 10):
                dists = np.linalg.norm(
                    sample_vertices - sample_vertices[i], axis=1
                )
                dists = dists[dists > 0]
                if len(dists) > 0:
                    distances.append(np.min(dists))
            min_wall = float(np.percentile(distances, 5)) if distances else 1.0
        else:
            min_wall = 1.0
        
        # вага
        volume_cm3 = real_volume / 1000
        weight_pla = volume_cm3 * 1.24
        
        # складність
        complexity = min(1.0, (
            overhang_ratio * 0.4 +
            min(1.0, len(original_mesh.faces) / 100000) * 0.3 +
            (0.3 if not original_mesh.is_watertight else 0.0)
        ))
        
        return ModelFeatures(
            size_x=float(size[0]),
            size_y=float(size[1]),
            size_z=float(size[2]),
            volume=real_volume,
            surface_area=surface_area,
            vertex_count=len(original_mesh.vertices),
            face_count=len(original_mesh.faces),
            min_wall_thickness=min_wall,
            overhang_ratio=overhang_ratio,
            is_watertight=bool(original_mesh.is_watertight),
            has_self_intersections=bool(
                original_mesh.is_self_intersecting
            ) if hasattr(original_mesh, 'is_self_intersecting') else False,
            has_isolated_overhangs=has_isolated_overhangs,
            estimated_weight_pla=weight_pla,
            complexity_score=complexity
        )
        
    except Exception as e:
        print(f"Помилка аналізу моделі: {e}")
        return None

def get_issues(features: ModelFeatures) -> list:
    issues = []
    
    # тонкі стінки — тільки якщо реально критичні
    if features.min_wall_thickness < 0.3:
        issues.append({
            "type": "thin_walls",
            "severity": "critical",
            "message": f"Дуже тонкі стінки ({features.min_wall_thickness:.1f}мм). Мінімум для 3D друку — 1.2мм",
        })
    
    # нависання — тільки якщо реально критичне
    if features.overhang_ratio > 0.15 or features.has_isolated_overhangs:
        issues.append({
            "type": "overhangs",
            "severity": "warning",
            "message": f"Виявлено нависання ({features.overhang_ratio*100:.1f}%). Рекомендується увімкнути підтримки",
        })
    
    if not features.is_watertight:
        issues.append({
            "type": "not_watertight",
            "severity": "critical",
            "message": "Модель має незамкнуті поверхні. Можливі проблеми при слайсингу",
        })
    
    if features.has_self_intersections:
        issues.append({
            "type": "self_intersections",
            "severity": "critical",
            "message": "Модель має самоперетини геометрії. Потребує виправлення",
        })
    
    if features.size_x > 256 or features.size_y > 256 or features.size_z > 256:
        issues.append({
            "type": "too_large",
            "severity": "critical",
            "message": f"Модель ({features.size_x:.0f}x{features.size_y:.0f}x{features.size_z:.0f}мм) перевищує розмір столу Bambu Lab A1 (256x256x256мм)",
        })
    
    return issues


def recommend_settings(features: ModelFeatures) -> dict:
    if features.complexity_score > 0.7 or features.overhang_ratio > 0.4:
        material = "PETG"
        material_reason = "Складна геометрія — PETG краще тримає форму"
    elif features.min_wall_thickness < 1.5:
        material = "PLA"
        material_reason = "Тонкі деталі — PLA дає кращу точність"
    elif features.estimated_weight_pla > 200:
        material = "PETG"
        material_reason = "Велика модель — PETG міцніший"
    else:
        material = "PLA"
        material_reason = "Стандартна модель — PLA оптимальний вибір"
    
    if features.complexity_score > 0.8:
        infill = 40
        infill_reason = "Висока складність — потрібне міцне заповнення"
    elif features.estimated_weight_pla > 150:
        infill = 30
        infill_reason = "Велика модель — помірне заповнення"
    elif features.overhang_ratio > 0.3:
        infill = 25
        infill_reason = "Нависання — середнє заповнення з підтримками"
    else:
        infill = 20
        infill_reason = "Стандартне заповнення"
    
    needs_supports = features.overhang_ratio > 0.15 or features.has_isolated_overhangs
    
    return {
        "material": material,
        "material_reason": material_reason,
        "infill": infill,
        "infill_reason": infill_reason,
        "needs_supports": needs_supports,
        "layer_height": 0.2,
        "print_speed": 60 if features.complexity_score < 0.5 else 40,
    }