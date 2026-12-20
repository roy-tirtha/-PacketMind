from __future__ import annotations

import io
import time

import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sklearn.model_selection import train_test_split

from app import main
from app.ml import FEATURES, DatasetError, MLService, load_dataset


def make_csv(path, conflicting=False):
    rows = []
    for label, offset in (("BENIGN", 0), ("DDoS", 100)):
        for index in range(60):
            rows.append({
                "Flow Duration": 100 + offset + index,
                "Total Fwd Packets": 2 + index % 7 + offset,
                "Total Backward Packets": 1 + index % 3,
                "Total Length of Fwd Packets": 50 + index + offset,
                "Total Length of Bwd Packets": 10 + index % 11,
                "Flow IAT Mean": 40 + index + offset,
                "SYN Flag Count": 1 if label == "BENIGN" else 7,
                "ACK Flag Count": 2 if label == "BENIGN" else 0,
                "Label": label,
            })
    rows.append(rows[0].copy())
    if conflicting:
        rows.append({**rows[1], "Label": "DDoS"})
    pd.DataFrame(rows).to_csv(path, index=False)


@pytest.fixture
def csv_path(tmp_path):
    path = tmp_path / "flows.csv"
    make_csv(path)
    return path


def test_validation_deduplicates_before_split_and_rejects_bad_schema(csv_path, tmp_path):
    make_csv(csv_path, conflicting=True)
    data = load_dataset(csv_path)
    assert data.info["duplicate_feature_rows_removed"] == 1
    assert data.info["conflicting_label_rows_removed"] == 2
    assert data.info["usable_rows"] == 119
    bad = tmp_path / "bad.csv"
    pd.read_csv(csv_path).drop(columns=[FEATURES[0]]).to_csv(bad, index=False)
    with pytest.raises(DatasetError, match="missing required columns"):
        load_dataset(bad)
    duplicated_header = tmp_path / "duplicate_header.csv"
    duplicated_header.write_text(csv_path.read_text().replace("Flow Duration,", "Flow Duration,Flow Duration,", 1))
    with pytest.raises(DatasetError, match="duplicate selected column names"):
        load_dataset(duplicated_header)
    missing_label = tmp_path / "missing_label.csv"
    frame = pd.read_csv(csv_path)
    frame.loc[0, "Label"] = None
    frame.to_csv(missing_label, index=False)
    with pytest.raises(DatasetError, match="Label contains missing values"):
        load_dataset(missing_label)


def test_api_dataset_train_predict_evaluate_and_report(csv_path, tmp_path, monkeypatch):
    service = MLService(artifact_dir=tmp_path / "artifacts", default_dataset=csv_path)
    monkeypatch.setattr(main, "service", service)
    client = TestClient(main.app)
    assert client.get("/api/health").json()["status"] == "ok"
    info = client.get("/api/dataset").json()["dataset"]
    assert info["class_counts"] == {"Normal": 60, "Malicious": 60}
    assert info["duplicate_feature_rows_removed"] == 1
    records = client.get("/api/dataset/records", params={"label": "Malicious", "limit": 3}).json()
    assert records["total"] == 60
    assert all(row["binary_label"] == "Malicious" for row in records["records"])

    response = client.post("/api/train", json={"sample_per_class": 100, "test_size": 0.2, "seed": 7})
    assert response.status_code == 202
    assert client.post("/api/train", json={}).status_code == 409
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        job = client.get("/api/train/status").json()
        if job["state"] not in ("queued", "running"):
            break
        time.sleep(0.05)
    assert job["state"] == "completed", job
    experiment = client.get("/api/experiments/latest").json()
    assert experiment["split"]["overlapping_feature_vectors"] == 0
    assert set(experiment["results"]) == {"logreg", "dtree", "rforest"}
    assert all(item["available"] for item in client.get("/api/models").json()["models"])
    test_count = experiment["split"]["test_rows"]
    for result in experiment["results"].values():
        assert sum(map(sum, result["confusion_matrix"])) == test_count
        assert 0 <= result["roc_auc"] <= 1
        assert result["training_seconds"] > 0
    sampled = pd.concat([group.sample(n=min(100, len(group)), random_state=7) for _, group in service.dataset.frame.groupby("target")]).sample(frac=1, random_state=7).reset_index(drop=True)
    train_x, _, _, _ = train_test_split(sampled[list(FEATURES)], sampled["target"], test_size=0.2, stratify=sampled["target"], random_state=7)
    assert service.models["logreg"].named_steps["imputer"].statistics_[0] == train_x[FEATURES[0]].median()

    features = records["records"][0]["features"]
    prediction = client.post("/api/predict", json={"model_id": "rforest", "features": features}).json()
    assert prediction["prediction"]["label"] in ("Normal", "Malicious")
    assert abs(sum(prediction["prediction"]["probabilities"].values()) - 1) < 1e-9
    batch = client.post("/api/predict/batch", json={"model_id": "logreg", "rows": [features, features]}).json()
    assert len(batch["predictions"]) == 2
    csv_body = pd.DataFrame([features, features]).to_csv(index=False).encode()
    csv_result = client.post("/api/predict/batch-csv", files={"file": ("batch.csv", io.BytesIO(csv_body), "text/csv")}).json()
    assert len(csv_result["predictions"]) == 2
    report = client.get("/api/report")
    assert report.status_code == 200
    assert report.json()["experiment_id"] == experiment["experiment_id"]
    assert "attachment" in report.headers["content-disposition"]
    assert client.get("/api/metrics/dtree").json()["model_id"] == "dtree"
    assert client.post("/api/predict", json={"features": {**features, "unexpected": 3}}).status_code == 422
    reloaded = MLService(artifact_dir=tmp_path / "artifacts", default_dataset=csv_path)
    assert reloaded.latest()["experiment_id"] == experiment["experiment_id"]
    assert reloaded.predict("dtree", [features])["predictions"][0]["label"] in ("Normal", "Malicious")


def test_upload_rejects_invalid_file_without_replacing_active_dataset(csv_path, tmp_path, monkeypatch):
    service = MLService(artifact_dir=tmp_path / "artifacts", default_dataset=csv_path)
    monkeypatch.setattr(main, "service", service)
    client = TestClient(main.app)
    prior = client.get("/api/dataset").json()["dataset"]["sha256"]
    response = client.post("/api/dataset/upload", files={"file": ("bad.csv", b"foo,Label\n1,DDoS\n", "text/csv")})
    assert response.status_code == 422
    assert client.get("/api/dataset").json()["dataset"]["sha256"] == prior
    changed = pd.read_csv(csv_path)
    changed.loc[0, "Flow Duration"] += 1
    response = client.post("/api/dataset/upload", files={"file": ("valid.csv", changed.to_csv(index=False).encode(), "text/csv")})
    assert response.status_code == 200
    uploaded = response.json()["dataset"]
    assert uploaded["source_type"] == "uploaded"
    assert uploaded["sha256"] != prior
