import asyncio
import os
import shutil
import tempfile
import time
from uuid import uuid4

from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from src.predict import predict
from src.slicer import slice_model

app = FastAPI(title="FABBLY AI Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5000", "http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Асинхронні задачі слайсингу -------------------------------------------
JOBS: dict = {}          # стан задач (у пам'яті процесу)
TASKS: set = set()       # посилання на фонові задачі, щоб їх не прибрав збирач сміття
JOB_TTL_SECONDS = 3600
_slice_sem = None


def get_slice_sem() -> asyncio.Semaphore:
    # Один слайсер одночасно: аварійне завершення (taskkill) зачіпає всі його процеси
    global _slice_sem
    if _slice_sem is None:
        _slice_sem = asyncio.Semaphore(1)
    return _slice_sem


def remove_artifact(job: dict) -> None:
    result = job.get("result") or {}
    path = result.get("gcode_file_path")
    if path and os.path.exists(path):
        try:
            os.unlink(path)
        except OSError:
            pass
    result["gcode_file_path"] = None


def prune_jobs() -> None:
    now = time.time()
    old = [j for j, v in JOBS.items()
           if now - v["created"] > JOB_TTL_SECONDS and v["status"] in ("done", "failed")]
    for job_id in old:
        remove_artifact(JOBS[job_id])
        del JOBS[job_id]


async def run_slice_job(job_id, tmp_path, material, infill, supports, layer_height):
    async with get_slice_sem():
        JOBS[job_id]["status"] = "running"
        try:
            # важка робота виконується в окремому потоці, цикл подій лишається вільним
            result = await asyncio.to_thread(
                slice_model, tmp_path,
                material=material, infill=infill,
                supports=supports, layer_height=layer_height,
            )
            JOBS[job_id].update(status="done", result=result)
        except Exception as e:
            JOBS[job_id].update(status="failed", error=str(e))
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


@app.post("/jobs/slice", status_code=202)
async def create_slice_job(
    file: UploadFile = File(...),
    material: str = Form("PLA"),
    infill: int = Form(20),
    supports: str = Form("false"),
    layer_height: str = Form("0.20"),
):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".stl", ".obj"]:
        raise HTTPException(400, "Дозволені тільки STL та OBJ файли")

    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    prune_jobs()
    job_id = uuid4().hex
    JOBS[job_id] = {"status": "queued", "created": time.time()}
    task = asyncio.create_task(
        run_slice_job(job_id, tmp_path, material, infill, supports.lower() == "true", layer_height)
    )
    TASKS.add(task)
    task.add_done_callback(TASKS.discard)
    return {"jobId": job_id}


@app.get("/jobs/{job_id}")
async def get_job(job_id: str):
    job = JOBS.get(job_id)
    if not job:
        raise HTTPException(404, "Задачу не знайдено")
    out = {"status": job["status"]}
    if job["status"] == "failed":
        out["error"] = job.get("error")
    if job["status"] == "done":
        result = dict(job["result"])
        path = result.pop("gcode_file_path", None)   # локальний шлях назовні не віддаємо
        result["has_artifact"] = bool(path and os.path.exists(path))
        out["result"] = result
    return out


@app.get("/artifacts/{job_id}")
async def get_artifact(job_id: str):
    job = JOBS.get(job_id)
    path = ((job or {}).get("result") or {}).get("gcode_file_path")
    if not path or not os.path.exists(path):
        raise HTTPException(404, "Файл не знайдено")
    return FileResponse(path, media_type="application/octet-stream", filename=f"{job_id}.gcode")


@app.delete("/artifacts/{job_id}")
async def delete_artifact(job_id: str):
    job = JOBS.get(job_id)
    if job:
        remove_artifact(job)
    return {"deleted": True}


# ---- Наявні ендпоїнти ------------------------------------------------------
@app.get("/health")
def health():
    return {"status": "OK", "message": "AI сервіс працює!"}


@app.post("/slice")
async def slice_endpoint(
    file: UploadFile = File(...),
    material: str = Form("PLA"),
    infill: int = Form(20),
    supports: str = Form("false"),
    layer_height: str = Form("0.20")
):
    print(f"Отримано: material={material}, infill={infill}, supports={supports}, layer={layer_height}")
    supports_bool = supports.lower() == "true"
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".stl", ".obj"]:
        raise HTTPException(400, "Дозволені тільки STL та OBJ файли")

    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        result = slice_model(
            tmp_path,
            material=material,
            infill=infill,
            supports=supports_bool,
            layer_height=layer_height
        )
        return {"success": True, **result}
    finally:
        os.unlink(tmp_path)


@app.post("/analyze")
async def analyze(file: UploadFile = File(...)):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".stl", ".obj"]:
        raise HTTPException(400, "Дозволені тільки STL та OBJ файли")

    with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    try:
        # тільки ML аналіз геометрії — без слайсингу!
        result = predict(tmp_path)
        if not result:
            raise HTTPException(500, "Не вдалось проаналізувати модель")

        return {"success": True, **result}
    finally:
        os.unlink(tmp_path)
