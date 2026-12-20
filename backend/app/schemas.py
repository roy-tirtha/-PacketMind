"""Versioned API request and response contracts."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

ModelId = Literal["logreg", "dtree", "rforest"]
BinaryLabel = Literal["Normal", "Malicious"]


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: Literal["packetmind-api"]


class DatasetInfo(BaseModel):
    name: str
    source_type: Literal["cicids2017", "uploaded"]
    source_url: Optional[str]
    mirror_url: Optional[str]
    sha256: str
    known_mirror_hash_match: Optional[bool]
    size_bytes: int
    raw_rows: int
    usable_rows: int
    original_labels: dict[str, int]
    class_counts: dict[str, int]
    missing_values: dict[str, int]
    duplicate_feature_rows_removed: int
    conflicting_label_rows_removed: int
    invalid_negative_rows_removed: int
    feature_columns: list[str]
    excluded_columns: list[str]
    model_scope: str


class DatasetResponse(BaseModel):
    status: Literal["ready", "missing"]
    dataset: Optional[DatasetInfo]


class DatasetRecord(BaseModel):
    row_id: int
    label: str
    binary_label: BinaryLabel
    destination_port: Optional[int]
    features: dict[str, Optional[float]]


class DatasetPageResponse(BaseModel):
    total: int
    offset: int
    limit: int
    records: list[DatasetRecord]
    class_counts: dict[str, int]


class TrainRequest(BaseModel):
    sample_per_class: int = Field(default=10_000, ge=100, le=20_000)
    test_size: float = Field(default=0.2, ge=0.1, le=0.35)
    seed: int = Field(default=42, ge=0, le=2_147_483_647)


class TrainStatusResponse(BaseModel):
    job_id: Optional[str]
    state: Literal["idle", "queued", "running", "completed", "failed"]
    progress: int
    stage: str
    error: Optional[str]
    experiment_id: Optional[str]


class ModelAvailability(BaseModel):
    model_id: ModelId
    name: str
    available: bool


class ModelsResponse(BaseModel):
    experiment_id: Optional[str]
    models: list[ModelAvailability]


class FeatureImportance(BaseModel):
    feature: str
    importance: float


class ModelMetrics(BaseModel):
    model_id: ModelId
    name: str
    accuracy: float
    precision: float
    recall: float
    f1: float
    roc_auc: float
    confusion_matrix: list[list[int]]
    training_seconds: float
    inference_ms_per_flow: float
    feature_importance: list[FeatureImportance]


class ExperimentConfig(BaseModel):
    sample_per_class: int
    test_size: float
    seed: int
    feature_columns: list[str]
    models: list[ModelId]


class ExperimentSplit(BaseModel):
    training_rows: int
    test_rows: int
    class_counts_train: dict[str, int]
    class_counts_test: dict[str, int]
    overlapping_feature_vectors: int
    preprocessing_fit: str


class ExperimentResponse(BaseModel):
    experiment_id: str
    created_at: str
    dataset: DatasetInfo
    config: ExperimentConfig
    split: ExperimentSplit
    results: dict[str, ModelMetrics]
    limitations: list[str]


class PredictionRequest(BaseModel):
    model_id: ModelId = "rforest"
    features: dict[str, Optional[float]]


class BatchPredictionRequest(BaseModel):
    model_id: ModelId = "rforest"
    rows: list[dict[str, Optional[float]]] = Field(min_length=1, max_length=100)


class Prediction(BaseModel):
    label: BinaryLabel
    probabilities: dict[str, float]
    review_recommended: bool
    features: dict[str, Optional[float]]


class PredictionResponse(BaseModel):
    experiment_id: str
    dataset_sha256: str
    model_id: ModelId
    inference_ms_total: float
    prediction: Prediction


class BatchPredictionResponse(BaseModel):
    experiment_id: str
    dataset_sha256: str
    model_id: ModelId
    inference_ms_total: float
    predictions: list[Prediction]
