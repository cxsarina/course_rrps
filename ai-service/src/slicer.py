import subprocess
import os
import re
from pathlib import Path
import trimesh
import numpy as np

PRUSA_SLICER_PATH = r"F:\PrusaSlicer\prusa-slicer-console.exe"
PROFILES_DIR = Path(__file__).parent.parent / "profiles"
OUTPUT_DIR = Path(__file__).parent.parent / "data" / "gcode"

# щільність матеріалів г/см³
DENSITIES = {"PLA": 1.24, "PETG": 1.27, "ABS": 1.05, "TPU": 1.21}

# коефіцієнт корекції ваги (PrusaSlicer дає ~1.8x більше ніж Bambu)
WEIGHT_CORRECTION = 0.56

def prepare_model(stl_path: str) -> str:
    """Опускає модель на стіл перед слайсингом"""
    try:
        mesh = trimesh.load(stl_path)
        if isinstance(mesh, trimesh.Scene):
            mesh = trimesh.util.concatenate(list(mesh.geometry.values()))
        
        # опускаємо на стіл
        bounds = mesh.bounds
        mesh.apply_translation([0, 0, -bounds[0][2]])
        
        # центруємо
        center = mesh.centroid
        mesh.apply_translation([-center[0] + 128, -center[1] + 128, 0])
        
        prepared_path = stl_path.replace('.stl', '_prepared.stl').replace('.obj', '_prepared.stl')
        mesh.export(prepared_path)

        del mesh
        
        return prepared_path
    except Exception as e:
        print(f"Помилка підготовки: {e}")
        return stl_path

def slice_model(
    stl_path: str,
    material: str = "PLA",
    infill: int = 20,
    supports: bool = False,
    layer_height: str = "0.20"
) -> dict:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # підготовка моделі
    print("Підготовка моделі...")
    prepared_path = prepare_model(stl_path)

    stl_name = Path(stl_path).stem
    output_gcode = OUTPUT_DIR / f"{stl_name}.gcode"
    config_file = PROFILES_DIR / "bambu_a1.ini"

    temps = {
        "PLA":  {"temp": "220", "bed": "60"},
        "PETG": {"temp": "240", "bed": "85"},
        "ABS":  {"temp": "250", "bed": "100"},
        "TPU":  {"temp": "230", "bed": "40"},
    }
    t = temps.get(material, temps["PLA"])

    cmd = [
        PRUSA_SLICER_PATH,
        "--export-gcode",
        "--load", str(config_file),
        "--layer-height", layer_height,
        "--fill-density", f"{infill}%",
        "--temperature", t["temp"],
        "--bed-temperature", t["bed"],
        "--first-layer-temperature", t["temp"],
        "--first-layer-bed-temperature", t["bed"],
        "--bed-shape", "0x0,256x0,256x256,0x256",
        "--center", "128,128",
        "--perimeters", "2",
        "--top-solid-layers", "4",
        "--bottom-solid-layers", "4",
        "--fill-pattern", "gyroid",
    ]

    if supports:
        cmd.append("--support-material")

    cmd.extend(["--output", str(output_gcode), str(prepared_path)])

    try:
        print(f"Запускаємо PrusaSlicer...")
        print(f"Параметри: material={material}, infill={infill}, layer={layer_height}")
        
        # Використовуємо subprocess.run, як було раніше
        subprocess.run(cmd, timeout=180)
        
        # Пауза для того, щоб диск встиг записати файл
        import time
        time.sleep(1.5)

        if output_gcode.exists() and output_gcode.stat().st_size > 1000:
            data = parse_gcode(str(output_gcode), material)
            return data
        else:
            print("G-code не створено — використовуємо estimate")
            return estimate_from_mesh(stl_path, material, infill, layer_height)
    
    except subprocess.TimeoutExpired:
        # Примусове вбивство завислого процесу
        subprocess.run(["taskkill", "/F", "/IM", "prusa-slicer-console.exe"], capture_output=True)
        print("Таймаут — вбиваємо процес і використовуємо estimate")
        return estimate_from_mesh(stl_path, material, infill, layer_height)
        
    except Exception as e:
        print(f"Помилка: {e}")
        return estimate_from_mesh(stl_path, material, infill, layer_height)
        
    finally:
        try:
            if prepared_path != stl_path and os.path.exists(prepared_path):
                os.unlink(prepared_path)
        except:
            pass

def parse_gcode(gcode_path: str, material: str = "PLA") -> dict:
    data = {
        "filament_used_g": 0.0,
        "filament_used_mm": 0.0,
        "estimated_time_minutes": 0,
        "has_supports": False,
        "layer_count": 0,
        "source": "slicer",
        "gcode_file_path": gcode_path
    }

    try:
        with open(gcode_path, 'r', encoding='utf-8', errors='ignore') as f:
            content = f.read()

        # об'єм пластику
        cm3_match = re.search(r'filament used \[cm3\] = ([\d.]+)', content)
        if cm3_match:
            volume_cm3 = float(cm3_match.group(1))
            density = DENSITIES.get(material, 1.24)
            raw_weight = volume_cm3 * density
            # застосовуємо коефіцієнт корекції для Bambu
            data["filament_used_g"] = round(raw_weight * WEIGHT_CORRECTION, 2)

        # довжина філаменту
        mm_match = re.search(r'filament used \[mm\] = ([\d.]+)', content)
        if mm_match:
            data["filament_used_mm"] = float(mm_match.group(1))

        # час
        time_match = re.search(r'estimated printing time.*?= (.+)', content)
        if time_match:
            data["estimated_time_minutes"] = parse_time(time_match.group(1).strip())

        # підтримки
        data["has_supports"] = bool(re.search(r';TYPE:Support', content))

        # шари
        layer_match = re.search(r';LAYER_COUNT:(\d+)', content)
        if layer_match:
            data["layer_count"] = int(layer_match.group(1))

    except Exception as e:
        print(f"Помилка парсингу: {e}")

    return data


def estimate_from_mesh(stl_path: str, material: str, infill: int, layer_height: str) -> dict:
    """Резервний розрахунок якщо слайсер недоступний"""
    try:
        mesh = trimesh.load(stl_path)
        if isinstance(mesh, trimesh.Scene):
            mesh = trimesh.util.concatenate(list(mesh.geometry.values()))

        if mesh.is_watertight:
            volume = float(abs(mesh.volume))
        else:
            volume = float(mesh.convex_hull.volume) * 0.15

        density = DENSITIES.get(material, 1.24)
        infill_factor = infill / 100.0
        shell_volume = volume * 0.30
        inner_volume = volume * 0.70
        filled_volume = inner_volume * infill_factor
        total_cm3 = (shell_volume + filled_volume) / 1000
        weight = round(total_cm3 * density, 2)

        bounds = mesh.bounds
        height_mm = float(bounds[1][2] - bounds[0][2])
        layers = int(height_mm / float(layer_height))
        time_minutes = int(layers * 0.25 + weight * 1.5)

        del mesh

        return {
            "filament_used_g": weight,
            "filament_used_mm": 0,
            "estimated_time_minutes": time_minutes,
            "has_supports": False,
            "layer_count": layers,
            "source": "estimate",
            "gcode_file_path": None 
        }
    except Exception as e:
        print(f"Помилка estimate: {e}")
        return {
            "filament_used_g": 0,
            "filament_used_mm": 0,
            "estimated_time_minutes": 0,
            "has_supports": False,
            "layer_count": 0,
            "source": "error",
            "gcode_file_path": None 
        }

def parse_time(time_str: str) -> int:
    total = 0
    h = re.search(r'(\d+)h', time_str)
    m = re.search(r'(\d+)m', time_str)
    s = re.search(r'(\d+)s', time_str)
    if h: total += int(h.group(1)) * 60
    if m: total += int(m.group(1))
    if s: total += int(s.group(1)) // 60
    return total