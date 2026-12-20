"""PacketMind API: bounded dataset, experiment, inference, and report routes."""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from .ml import (
    MAX_BATCH_CSV_BYTES,
    MAX_DATASET_BYTES,
    MODEL_NAMES,
    ROOT,
    DatasetError,
    MLService,
    load_dataset,
    parse_batch_csv,
)
from .schemas import (
    BatchJobStatus,
    BatchPredictionRequest,
    BatchPredictionResponse,
    DatasetPageResponse,
    DatasetResponse,
    ExperimentResponse,
    HealthResponse,
    ModelMetrics,
    ModelsResponse,
    PredictionRequest,
    PredictionResponse,
    TrainRequest,
    TrainStatusResponse,
)


app = FastAPI(title="PacketMind API", version="0.3.0")
service = MLService()
UPLOADS = ROOT / "data/uploads"


def bad_request(exc: DatasetError) -> HTTPException:
    return HTTPException(status_code=422, detail=str(exc))


@app.get("/api/health", response_model=HealthResponse)
def health() -> dict[str, str]:
    return {"status": "ok", "service": "packetmind-api"}


@app.get("/api/dataset", response_model=DatasetResponse)
def dataset_info() -> dict:
    try:
        dataset = service.get_dataset()
    except DatasetError as exc:
        raise bad_request(exc) from exc
    return {"status": "ready" if dataset else "missing", "dataset": dataset.info if dataset else None}


@app.post("/api/dataset/upload", response_model=DatasetResponse)
async def upload_dataset(file: UploadFile = File(...)) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="Upload a .csv file with the documented flow schema.")
    UPLOADS.mkdir(parents=True, exist_ok=True)
    path = UPLOADS / f"{uuid.uuid4().hex}.csv"
    total = 0
    try:
        with path.open("wb") as output:
            while chunk := await file.read(1024 * 1024):
                total += len(chunk)
                if total > MAX_DATASET_BYTES:
                    raise DatasetError("CSV exceeds the 100 MiB upload limit.")
                output.write(chunk)
        dataset = await run_in_threadpool(load_dataset, path, "uploaded", Path(file.filename).name)
        service.set_dataset(dataset)
        return {"status": "ready", "dataset": dataset.info}
    except DatasetError as exc:
        path.unlink(missing_ok=True)
        raise bad_request(exc) from exc
    except Exception:
        path.unlink(missing_ok=True)
        raise
    finally:
        await file.close()


@app.get("/api/dataset/records", response_model=DatasetPageResponse)
def dataset_records(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    label: Optional[str] = Query(default=None),
    search: str = Query(default="", max_length=80),
) -> dict:
    if label not in (None, "Normal", "Malicious"):
        raise HTTPException(status_code=422, detail="Label filter must be Normal or Malicious.")
    try:
        return service.records(limit, offset, label, search)
    except DatasetError as exc:
        raise bad_request(exc) from exc


@app.post("/api/train", status_code=202, response_model=TrainStatusResponse)
def train(request: TrainRequest) -> dict:
    try:
        return service.start_training(request.sample_per_class, request.test_size, request.seed)
    except DatasetError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@app.get("/api/train/status", response_model=TrainStatusResponse)
def training_status() -> dict:
    return service.training_status()


@app.get("/api/models", response_model=ModelsResponse)
def models() -> dict:
    manifest = service.latest()
    return {"experiment_id": manifest["experiment_id"] if manifest else None, "models": [{"model_id": model_id, "name": name, "available": model_id in service.models} for model_id, name in MODEL_NAMES.items()]}


@app.get("/api/experiments/latest", response_model=ExperimentResponse)
def latest_experiment() -> dict:
    manifest = service.latest()
    if manifest is None:
        raise HTTPException(status_code=404, detail="No completed experiment yet.")
    return manifest


@app.get("/api/metrics/{model_id}", response_model=ModelMetrics)
def metrics(model_id: str) -> dict:
    manifest = service.latest()
    if manifest is None or model_id not in manifest["results"]:
        raise HTTPException(status_code=404, detail="No measured result for this model yet.")
    return manifest["results"][model_id]


@app.post("/api/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest) -> dict:
    try:
        result = service.predict(request.model_id, [request.features], include_explanation=request.include_explanation)
        return {**{key: value for key, value in result.items() if key != "predictions"}, "prediction": result["predictions"][0]}
    except DatasetError as exc:
        raise bad_request(exc) from exc


@app.post("/api/explain", response_model=PredictionResponse)
def explain(request: PredictionRequest) -> dict:
    try:
        result = service.predict(request.model_id, [request.features], include_explanation=True)
        return {**{key: value for key, value in result.items() if key != "predictions"}, "prediction": result["predictions"][0]}
    except DatasetError as exc:
        raise bad_request(exc) from exc


@app.post("/api/predict/batch", response_model=BatchPredictionResponse)
def predict_batch(request: BatchPredictionRequest) -> dict:
    try:
        return service.predict(request.model_id, request.rows, include_explanation=False)
    except DatasetError as exc:
        raise bad_request(exc) from exc


@app.post("/api/predict/batch-csv", response_model=BatchPredictionResponse)
async def predict_batch_csv(file: UploadFile = File(...), model_id: str = "rforest") -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="Upload a .csv file.")
    body = await file.read(MAX_BATCH_CSV_BYTES + 1)
    await file.close()
    if len(body) > MAX_BATCH_CSV_BYTES:
        raise HTTPException(status_code=413, detail="Batch CSV exceeds 10 MiB.")
    try:
        _, clean_rows = await run_in_threadpool(parse_batch_csv, body)
        return await run_in_threadpool(service.predict, model_id, clean_rows, False)
    except DatasetError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/predict/batch-csv/jobs", status_code=202, response_model=BatchJobStatus)
async def start_batch_csv_job(file: UploadFile = File(...), model_id: str = Query(default="rforest")) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="Upload a .csv file.")
    body = await file.read(MAX_BATCH_CSV_BYTES + 1)
    await file.close()
    if len(body) > MAX_BATCH_CSV_BYTES:
        raise HTTPException(status_code=413, detail="Batch CSV exceeds 10 MiB.")
    try:
        frame, clean_rows = await run_in_threadpool(parse_batch_csv, body)
        return service.start_batch_csv_job(model_id, Path(file.filename).name, frame, clean_rows)
    except DatasetError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/predict/batch-csv/jobs/{job_id}", response_model=BatchJobStatus)
def batch_csv_job_status(job_id: str) -> dict:
    job = service.get_batch_csv_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Batch job not found.")
    return job


@app.get("/api/predict/batch-csv/jobs/{job_id}/download")
def download_batch_csv_job(job_id: str) -> Response:
    result = service.get_batch_csv_download(job_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Batch job not found.")
    state, filename, csv_content = result
    if state != "completed" or csv_content is None:
        raise HTTPException(status_code=409, detail="Batch job is not completed yet.")
    stem = "".join(ch if ch.isalnum() or ch in ("-", "_") else "_" for ch in Path(filename).stem).strip("_") or "batch"
    download_name = f"packetmind-predictions-{stem}-{job_id[:8]}.csv"
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{download_name}"'},
    )


@app.get("/api/report")
def export_report() -> Response:
    manifest = service.latest()
    if manifest is None:
        raise HTTPException(status_code=404, detail="No experiment report available yet.")
    filename = f"packetmind-report-{manifest['experiment_id']}.json"
    return Response(content=json.dumps(manifest, indent=2), media_type="application/json", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


dist = ROOT / "frontend/dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
