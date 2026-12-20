"""Bounded CIC-style flow training, evaluation, provenance, and inference."""

from __future__ import annotations

import hashlib
import json
import os
import csv
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from threadpoolctl import threadpool_limits


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATASET = ROOT / "data/raw/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv"
ARTIFACTS = ROOT / "backend/artifacts"
FEATURES = (
    "Flow Duration",
    "Total Fwd Packets",
    "Total Backward Packets",
    "Total Length of Fwd Packets",
    "Total Length of Bwd Packets",
    "Flow IAT Mean",
    "SYN Flag Count",
    "ACK Flag Count",
)
OPTIONAL_METADATA = ("Destination Port",)
LABEL = "Label"
MAX_DATASET_BYTES = 100 * 1024 * 1024
MAX_ROWS = 500_000
MAX_BATCH = 100
SOURCE_URL = "https://www.unb.ca/cic/datasets/ids-2017.html"
MIRROR_URL = "https://huggingface.co/datasets/c01dsnap/CIC-IDS2017/blob/main/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv"
KNOWN_SHA256 = "6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee"


class DatasetError(ValueError):
    pass


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


@dataclass
class Dataset:
    path: Path
    source_type: str
    frame: pd.DataFrame
    info: dict[str, Any]


def load_dataset(path: Path, source_type: str = "uploaded", display_name: Optional[str] = None) -> Dataset:
    if not path.is_file():
        raise DatasetError("Dataset file is missing. Download the documented CIC-IDS2017 CSV or upload a compatible CSV.")
    size = path.stat().st_size
    if size > MAX_DATASET_BYTES:
        raise DatasetError("CSV exceeds the 100 MiB upload and training limit.")
    if size == 0:
        raise DatasetError("CSV is empty.")
    sha = file_sha256(path)
    if source_type == "cicids2017" and sha != KNOWN_SHA256:
        raise DatasetError("Local CIC-IDS2017 CSV hash differs from the documented mirror hash.")
    try:
        with path.open(newline="", encoding="utf-8-sig") as stream:
            raw_headers = next(csv.reader(stream))
    except (UnicodeDecodeError, StopIteration) as exc:
        raise DatasetError("CSV header is missing or invalid UTF-8.") from exc
    headers = [header.strip() for header in raw_headers]
    wanted = set(FEATURES + OPTIONAL_METADATA + (LABEL,))
    selected_headers = [header for header in headers if header in wanted]
    if len(set(selected_headers)) != len(selected_headers):
        raise DatasetError("CSV has duplicate selected column names after whitespace normalization.")
    missing = sorted(set(FEATURES + (LABEL,)) - set(headers))
    if missing:
        raise DatasetError("CSV is missing required columns: " + ", ".join(missing))
    try:
        frame = pd.read_csv(path, usecols=lambda header: header.strip() in wanted, nrows=MAX_ROWS + 1, low_memory=False)
    except (pd.errors.ParserError, UnicodeDecodeError) as exc:
        raise DatasetError(f"Could not parse CSV: {exc}") from exc
    frame.columns = [column.strip() for column in frame.columns]
    if len(frame) > MAX_ROWS:
        raise DatasetError("CSV exceeds the 500,000-row limit. Supply a reproducible sample.")
    if len(frame) < 100:
        raise DatasetError("Dataset needs at least 100 labelled flow records.")
    raw_rows = len(frame)
    frame[LABEL] = frame[LABEL].astype("string").str.strip()
    if frame[LABEL].isna().any() or (frame[LABEL] == "").any():
        raise DatasetError("Label contains missing values.")
    labels = set(frame[LABEL].dropna().unique())
    allowed = {"BENIGN", "DDoS", "NORMAL", "MALICIOUS"}
    if not labels or not labels <= allowed:
        raise DatasetError("Supported baseline labels are BENIGN/NORMAL and DDoS/MALICIOUS; found: " + ", ".join(sorted(map(str, labels))))
    label_counts = {str(key): int(value) for key, value in frame[LABEL].value_counts().items()}
    frame = frame[frame[LABEL].notna()].copy()
    frame["target"] = frame[LABEL].isin(["DDoS", "MALICIOUS"]).astype("int8")
    if frame["target"].nunique() != 2 or frame["target"].value_counts().min() < 20:
        raise DatasetError("Dataset needs at least 20 normal and 20 malicious labelled flows.")
    for feature in FEATURES:
        frame[feature] = pd.to_numeric(frame[feature], errors="coerce")
        frame[feature] = frame[feature].replace([np.inf, -np.inf], np.nan)
    negative = (frame[list(FEATURES)] < 0).any(axis=1)
    negative_rows = int(negative.sum())
    frame = frame.loc[~negative].copy()
    if "Destination Port" in frame:
        frame["Destination Port"] = pd.to_numeric(frame["Destination Port"], errors="coerce")
    missing_counts = {feature: int(frame[feature].isna().sum()) for feature in FEATURES}
    if any(count / len(frame) > 0.2 for count in missing_counts.values()):
        raise DatasetError("A required feature is more than 20% missing.")
    all_missing = frame[list(FEATURES)].isna().all(axis=1)
    frame = frame.loc[~all_missing].copy()
    # A feature vector with contradictory labels cannot be supervised. Remove every
    # occurrence before deduplication or splitting, including rows with NaNs.
    conflicting = frame.groupby(list(FEATURES), dropna=False)["target"].transform("nunique") > 1
    conflict_rows = int(conflicting.sum())
    frame = frame.loc[~conflicting].copy()
    duplicate_rows = int(frame.duplicated(subset=list(FEATURES)).sum())
    frame = frame.drop_duplicates(subset=list(FEATURES), keep="first").reset_index(drop=True)
    if frame["target"].value_counts().min() < 20:
        raise DatasetError("Too few examples remain in one class after conflict removal and deduplication.")
    info = {
        "name": display_name or path.name,
        "source_type": source_type,
        "source_url": SOURCE_URL if source_type == "cicids2017" else None,
        "mirror_url": MIRROR_URL if source_type == "cicids2017" else None,
        "sha256": sha,
        "known_mirror_hash_match": sha == KNOWN_SHA256 if source_type == "cicids2017" else None,
        "size_bytes": size,
        "raw_rows": raw_rows,
        "usable_rows": len(frame),
        "original_labels": label_counts,
        "class_counts": {"Normal": int((frame["target"] == 0).sum()), "Malicious": int((frame["target"] == 1).sum())},
        "missing_values": missing_counts,
        "invalid_negative_rows_removed": negative_rows,
        "duplicate_feature_rows_removed": duplicate_rows,
        "conflicting_label_rows_removed": conflict_rows,
        "feature_columns": list(FEATURES),
        "excluded_columns": sorted(set(headers) - set(FEATURES) - {LABEL}),
        "model_scope": "Binary normal versus DDoS baseline; no claim of general intrusion detection.",
    }
    return Dataset(path=path, source_type=source_type, frame=frame, info=info)


def validate_features(values: dict[str, Optional[float]]) -> dict[str, Optional[float]]:
    missing = set(FEATURES) - set(values)
    extra = set(values) - set(FEATURES)
    if missing or extra:
        raise DatasetError(f"Feature schema mismatch. Missing: {sorted(missing)}; extra: {sorted(extra)}")
    result: dict[str, Optional[float]] = {}
    for name in FEATURES:
        value = values[name]
        if value is not None and (not np.isfinite(value) or value < 0):
            raise DatasetError(f"{name} must be nonnegative and finite, or null for imputation.")
        result[name] = value
    return result


def _models(seed: int) -> dict[str, Pipeline]:
    return {
        "logreg": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("log", FunctionTransformer(np.log1p, feature_names_out="one-to-one")),
            ("scaler", StandardScaler()),
            ("model", LogisticRegression(max_iter=800, class_weight="balanced", random_state=seed)),
        ]),
        "dtree": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("model", DecisionTreeClassifier(max_depth=12, min_samples_leaf=4, class_weight="balanced", random_state=seed)),
        ]),
        "rforest": Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("model", RandomForestClassifier(n_estimators=64, max_depth=14, min_samples_leaf=3, max_features="sqrt", n_jobs=2, class_weight="balanced_subsample", random_state=seed)),
        ]),
    }


MODEL_NAMES = {"logreg": "Logistic Regression", "dtree": "Decision Tree", "rforest": "Random Forest"}


class MLService:
    def __init__(self, artifact_dir: Path = ARTIFACTS, default_dataset: Path = DEFAULT_DATASET):
        self.artifact_dir = artifact_dir
        self.default_dataset = default_dataset
        self.lock = threading.RLock()
        self.executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="packetmind-training")
        self.dataset: Optional[Dataset] = None
        self.models: dict[str, Pipeline] = {}
        self.manifest: Optional[dict[str, Any]] = None
        self.job: Optional[dict[str, Any]] = None
        self._load_latest()

    def _load_latest(self) -> None:
        pointer = self.artifact_dir / "latest.json"
        if not pointer.is_file():
            return
        try:
            experiment_id = json.loads(pointer.read_text())["experiment_id"]
            if not isinstance(experiment_id, str) or not all(c in "0123456789abcdef" for c in experiment_id):
                return
            directory = self.artifact_dir / experiment_id
            manifest = json.loads((directory / "manifest.json").read_text())
            models = {model_id: joblib.load(directory / f"{model_id}.joblib") for model_id in MODEL_NAMES}
            self.manifest, self.models = manifest, models
        except (OSError, KeyError, ValueError, TypeError):
            return

    def get_dataset(self) -> Optional[Dataset]:
        with self.lock:
            if self.dataset is not None:
                return self.dataset
            path = Path(os.environ.get("PACKETMIND_DATASET", self.default_dataset))
            if not path.is_file():
                return None
            source_type = "cicids2017" if path.resolve() == DEFAULT_DATASET.resolve() else "uploaded"
            self.dataset = load_dataset(path, source_type)
            return self.dataset

    def set_dataset(self, dataset: Dataset) -> None:
        with self.lock:
            self.dataset = dataset

    def records(self, limit: int, offset: int, label: Optional[str], search: str) -> dict[str, Any]:
        dataset = self.get_dataset()
        if dataset is None:
            raise DatasetError("No dataset loaded.")
        frame = dataset.frame
        if label in ("Normal", "Malicious"):
            frame = frame.loc[frame["target"] == (1 if label == "Malicious" else 0)]
        if search:
            frame = frame.loc[frame[LABEL].str.contains(search, case=False, regex=False) | frame.index.astype(str).str.contains(search, regex=False)]
        total = len(frame)
        page = frame.iloc[offset : offset + limit]
        records = []
        for index, row in page.iterrows():
            features = {feature: (None if pd.isna(row[feature]) else float(row[feature])) for feature in FEATURES}
            port = row.get("Destination Port")
            records.append({"row_id": int(index), "label": str(row[LABEL]), "binary_label": "Malicious" if row["target"] else "Normal", "destination_port": None if port is None or pd.isna(port) else int(port), "features": features})
        return {"total": total, "offset": offset, "limit": limit, "records": records, "class_counts": dataset.info["class_counts"]}

    def start_training(self, sample_per_class: int, test_size: float, seed: int) -> dict[str, Any]:
        dataset = self.get_dataset()
        if dataset is None:
            raise DatasetError("No dataset loaded. Download or upload a compatible CSV first.")
        with self.lock:
            if self.job and self.job["state"] in ("queued", "running"):
                raise DatasetError("A training job is already running.")
            job = {"job_id": uuid.uuid4().hex, "state": "queued", "progress": 0, "stage": "Queued", "error": None, "experiment_id": None}
            self.job = job
            self.executor.submit(self._train, dataset, job, sample_per_class, test_size, seed)
            return job.copy()

    def _update_job(self, job: dict[str, Any], **changes: Any) -> None:
        with self.lock:
            job.update(changes)

    def _train(self, dataset: Dataset, job: dict[str, Any], sample_per_class: int, test_size: float, seed: int) -> None:
        try:
            self._update_job(job, state="running", stage="Sampling validated flows", progress=8)
            frame = dataset.frame
            samples = [group.sample(n=min(sample_per_class, len(group)), random_state=seed) for _, group in frame.groupby("target")]
            sampled = pd.concat(samples).sample(frac=1, random_state=seed).reset_index(drop=True)
            x = sampled[list(FEATURES)].copy()
            y = sampled["target"].astype(int)
            x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=test_size, stratify=y, random_state=seed)
            # Deduplication by the complete model feature vector happened before this split.
            train_hashes = set(pd.util.hash_pandas_object(x_train, index=False).to_numpy())
            test_hashes = set(pd.util.hash_pandas_object(x_test, index=False).to_numpy())
            overlap = len(train_hashes & test_hashes)
            if overlap:
                raise RuntimeError(f"Leakage guard rejected {overlap} overlapping feature vectors.")
            self._update_job(job, stage="Fitting three models", progress=20)
            experiment_id = uuid.uuid4().hex
            directory = self.artifact_dir / experiment_id
            directory.mkdir(parents=True, exist_ok=False)
            results: dict[str, Any] = {}
            trained: dict[str, Pipeline] = {}
            with threadpool_limits(limits=2):
                for index, (model_id, pipeline) in enumerate(_models(seed).items()):
                    self._update_job(job, stage=f"Training {MODEL_NAMES[model_id]}", progress=25 + index * 23)
                    model = clone(pipeline)
                    start = time.perf_counter()
                    model.fit(x_train, y_train)
                    training_seconds = time.perf_counter() - start
                    start = time.perf_counter()
                    predicted = model.predict(x_test)
                    probability = model.predict_proba(x_test)[:, 1]
                    inference_seconds = time.perf_counter() - start
                    matrix = confusion_matrix(y_test, predicted, labels=[0, 1]).tolist()
                    classifier = model.named_steps["model"]
                    importance_values = getattr(classifier, "feature_importances_", None)
                    if importance_values is None:
                        importance_values = np.abs(classifier.coef_[0])
                    total_importance = float(np.sum(importance_values)) or 1.0
                    importance = sorted([{"feature": feature, "importance": float(value / total_importance)} for feature, value in zip(FEATURES, importance_values)], key=lambda item: item["importance"], reverse=True)
                    results[model_id] = {
                        "model_id": model_id,
                        "name": MODEL_NAMES[model_id],
                        "accuracy": float(accuracy_score(y_test, predicted)),
                        "precision": float(precision_score(y_test, predicted, zero_division=0)),
                        "recall": float(recall_score(y_test, predicted, zero_division=0)),
                        "f1": float(f1_score(y_test, predicted, zero_division=0)),
                        "roc_auc": float(roc_auc_score(y_test, probability)),
                        "confusion_matrix": matrix,
                        "training_seconds": training_seconds,
                        "inference_ms_per_flow": inference_seconds * 1000 / len(x_test),
                        "feature_importance": importance,
                    }
                    joblib.dump(model, directory / f"{model_id}.joblib", compress=3)
                    trained[model_id] = model
            manifest = {
                "experiment_id": experiment_id,
                "created_at": pd.Timestamp.now(tz="UTC").isoformat(),
                "dataset": dataset.info,
                "config": {"sample_per_class": sample_per_class, "test_size": test_size, "seed": seed, "feature_columns": list(FEATURES), "models": list(MODEL_NAMES)},
                "split": {"training_rows": len(x_train), "test_rows": len(x_test), "class_counts_train": {"Normal": int((y_train == 0).sum()), "Malicious": int((y_train == 1).sum())}, "class_counts_test": {"Normal": int((y_test == 0).sum()), "Malicious": int((y_test == 1).sum())}, "overlapping_feature_vectors": overlap, "preprocessing_fit": "training partition only"},
                "results": results,
                "limitations": ["Single Friday CIC-IDS2017 DDoS capture; random held-out rows may share temporal and campaign patterns.", "Binary DDoS versus benign classification only; not validated for other attacks or live networks.", "Accuracy and ROC-AUC are measured on this held-out sample, not on an independent capture."],
            }
            (directory / "manifest.json").write_text(json.dumps(manifest, indent=2))
            self.artifact_dir.mkdir(parents=True, exist_ok=True)
            (self.artifact_dir / "latest.json").write_text(json.dumps({"experiment_id": experiment_id}))
            with self.lock:
                self.models, self.manifest = trained, manifest
            self._update_job(job, state="completed", stage="Completed", progress=100, experiment_id=experiment_id)
        except Exception as exc:
            self._update_job(job, state="failed", stage="Failed", error=str(exc))

    def training_status(self) -> dict[str, Any]:
        with self.lock:
            return self.job.copy() if self.job else {"job_id": None, "state": "idle", "progress": 0, "stage": "No job started", "error": None, "experiment_id": None}

    def latest(self) -> Optional[dict[str, Any]]:
        with self.lock:
            return self.manifest

    def predict(self, model_id: str, rows: list[dict[str, Optional[float]]]) -> dict[str, Any]:
        if model_id not in MODEL_NAMES:
            raise DatasetError("Unknown model ID. Choose logreg, dtree, or rforest.")
        if not rows or len(rows) > MAX_BATCH:
            raise DatasetError("Prediction batch must contain 1 to 100 flows.")
        clean = [validate_features(row) for row in rows]
        with self.lock:
            model = self.models.get(model_id)
            manifest = self.manifest
        if model is None or manifest is None:
            raise DatasetError("No trained model available. Complete a training run first.")
        frame = pd.DataFrame(clean, columns=list(FEATURES))
        start = time.perf_counter()
        probabilities = model.predict_proba(frame)
        elapsed_ms = (time.perf_counter() - start) * 1000
        predictions = []
        for values, probs in zip(clean, probabilities):
            malicious = float(probs[1])
            predictions.append({"label": "Malicious" if malicious >= 0.5 else "Normal", "probabilities": {"Normal": float(probs[0]), "Malicious": malicious}, "review_recommended": 0.4 <= malicious <= 0.6, "features": values})
        return {"experiment_id": manifest["experiment_id"], "dataset_sha256": manifest["dataset"]["sha256"], "model_id": model_id, "inference_ms_total": elapsed_ms, "predictions": predictions}
