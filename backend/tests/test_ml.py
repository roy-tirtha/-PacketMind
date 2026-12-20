from __future__ import annotations

import io
import math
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


def _train_test_client(csv_path, tmp_path, monkeypatch):
    service = MLService(artifact_dir=tmp_path / "artifacts", default_dataset=csv_path)
    monkeypatch.setattr(main, "service", service)
    client = TestClient(main.app)
    res = client.post("/api/train", json={"sample_per_class": 100, "test_size": 0.2, "seed": 7})
    assert res.status_code == 202
    deadline = time.monotonic() + 30
    job = {}
    while time.monotonic() < deadline:
        job = client.get("/api/train/status").json()
        if job["state"] not in ("queued", "running"):
            break
        time.sleep(0.05)
    assert job["state"] == "completed", job
    return client, service


def _assert_direction_and_sort(contributions):
    assert len(contributions) == len(FEATURES)
    assert [c["feature"] for c in contributions] == [
        c["feature"] for c in sorted(contributions, key=lambda item: (-abs(item["contribution"]), item["feature"]))
    ]
    for item in contributions:
        val = item["contribution"]
        if val > 1e-12:
            assert item["direction"] == "increases_risk"
        elif val < -1e-12:
            assert item["direction"] == "decreases_risk"
        else:
            assert item["direction"] == "neutral"


def test_explanations_logreg_trees_and_explain_endpoint(csv_path, tmp_path, monkeypatch):
    client, _ = _train_test_client(csv_path, tmp_path, monkeypatch)
    records = client.get("/api/dataset/records", params={"limit": 2}).json()["records"]
    sample_features = records[0]["features"]

    # POST /api/predict includes explanation by default; batch endpoints omit it
    pred_default = client.post("/api/predict", json={"model_id": "logreg", "features": sample_features}).json()
    assert pred_default["prediction"]["explanation"] is not None

    batch_res = client.post("/api/predict/batch", json={"model_id": "logreg", "rows": [sample_features]}).json()
    assert batch_res["predictions"][0]["explanation"] is None

    # Test logreg exact linear log-odds additivity & sigmoid match
    logreg_res = client.post("/api/explain", json={"model_id": "logreg", "features": sample_features}).json()
    logreg_pred = logreg_res["prediction"]
    logreg_exp = logreg_pred["explanation"]
    assert logreg_exp["method"] == "linear_log_odds"
    assert logreg_exp["unit"] == "log_odds"
    contrib_sum = sum(c["contribution"] for c in logreg_exp["contributions"])
    assert abs((logreg_exp["base_value"] + contrib_sum) - logreg_exp["output_value"]) < 1e-9
    sigmoid = 1.0 / (1.0 + math.exp(-logreg_exp["output_value"]))
    assert abs(sigmoid - logreg_pred["probabilities"]["Malicious"]) < 1e-9
    _assert_direction_and_sort(logreg_exp["contributions"])

    # Test dtree and rforest exact Saabas decision-path additivity
    for model_id in ("dtree", "rforest"):
        res = client.post("/api/explain", json={"model_id": model_id, "features": {**sample_features, "Flow Duration": None}}).json()
        pred = res["prediction"]
        exp = pred["explanation"]
        assert exp["method"] == "tree_decision_path"
        assert exp["unit"] == "probability"
        assert "TreeSHAP" in exp["note"]
        assert "decision-path" in exp["note"]
        tree_sum = sum(c["contribution"] for c in exp["contributions"])
        assert abs((exp["base_value"] + tree_sum) - exp["output_value"]) < 1e-9
        assert abs(exp["output_value"] - pred["probabilities"]["Malicious"]) < 1e-9
        _assert_direction_and_sort(exp["contributions"])

    assert client.post("/api/explain", json={"model_id": "rforest", "features": {"unexpected": 1.0}}).status_code == 422


def test_scalable_batch_10000_chunking_and_2500_csv_job_with_original_columns(csv_path, tmp_path, monkeypatch):
    client, _ = _train_test_client(csv_path, tmp_path, monkeypatch)
    records = client.get("/api/dataset/records", params={"limit": 4}).json()["records"]
    base_features = [r["features"] for r in records]

    # 10,000-row JSON batch (exercises CHUNK_SIZE = 1000 across 10 chunks)
    rows_10k = [base_features[i % len(base_features)] for i in range(10_000)]
    batch_10k = client.post("/api/predict/batch", json={"model_id": "rforest", "rows": rows_10k})
    assert batch_10k.status_code == 200
    batch_10k_json = batch_10k.json()
    assert len(batch_10k_json["predictions"]) == 10_000
    assert all(item["explanation"] is None for item in batch_10k_json["predictions"][:5])

    # 10,001 rows exceeds MAX_BATCH = 10_000
    assert client.post("/api/predict/batch", json={"model_id": "rforest", "rows": rows_10k + [base_features[0]]}).status_code == 422

    # 2,500-row CSV with extra original columns in custom order
    csv_records = []
    for idx in range(2_500):
        feats = base_features[idx % len(base_features)]
        csv_records.append({
            "Flow ID": f"flow-{idx}",
            "Destination Port": 80 if idx % 2 == 0 else 443,
            **feats,
            "Label": "BENIGN" if idx % 2 == 0 else "DDoS",
        })
    original_columns = list(csv_records[0].keys())
    csv_bytes = pd.DataFrame(csv_records).to_csv(index=False).encode()

    # Sync /api/predict/batch-csv also accepts extra columns
    small_bytes = pd.DataFrame(csv_records[:12]).to_csv(index=False).encode()
    sync_csv = client.post("/api/predict/batch-csv?model_id=dtree", files={"file": ("extra.csv", io.BytesIO(small_bytes), "text/csv")})
    assert sync_csv.status_code == 200
    assert len(sync_csv.json()["predictions"]) == 12

    # Reject missing feature column or negative value in batch CSV job upload
    bad_missing = pd.DataFrame(csv_records[:5]).drop(columns=[FEATURES[0]]).to_csv(index=False).encode()
    assert client.post("/api/predict/batch-csv/jobs?model_id=rforest", files={"file": ("bad.csv", io.BytesIO(bad_missing), "text/csv")}).status_code == 422
    neg_df = pd.DataFrame(csv_records[:5])
    neg_df.loc[0, FEATURES[0]] = -5.0
    assert client.post("/api/predict/batch-csv/jobs?model_id=rforest", files={"file": ("neg.csv", io.BytesIO(neg_df.to_csv(index=False).encode()), "text/csv")}).status_code == 422

    # Chunked background job for 2,500 rows
    start_res = client.post("/api/predict/batch-csv/jobs?model_id=rforest", files={"file": ("flows_2500.csv", io.BytesIO(csv_bytes), "text/csv")})
    assert start_res.status_code == 202
    job = start_res.json()
    job_id = job["job_id"]
    assert job["total_rows"] == 2_500

    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        job = client.get(f"/api/predict/batch-csv/jobs/{job_id}").json()
        if job["state"] in ("completed", "failed"):
            break
        time.sleep(0.05)

    assert job["state"] == "completed", job
    assert job["processed_rows"] == 2_500
    assert job["progress"] == 100
    assert job["summary"]["total"] == 2_500
    assert job["summary"]["normal"] + job["summary"]["malicious"] == 2_500
    assert len(job["preview"]) == 100
    assert job["preview"][0]["row_index"] == 0
    assert job["preview"][0]["original"]["Flow ID"] == "flow-0"
    assert job["preview"][0]["original"]["Destination Port"] == 80
    assert job["preview"][0]["original"]["Label"] == "BENIGN"

    download = client.get(f"/api/predict/batch-csv/jobs/{job_id}/download")
    assert download.status_code == 200
    assert download.headers["content-type"].startswith("text/csv")
    assert "attachment" in download.headers["content-disposition"]

    out_df = pd.read_csv(io.BytesIO(download.content))
    expected_columns = original_columns + [
        "packetmind_prediction",
        "packetmind_prob_normal",
        "packetmind_prob_malicious",
        "packetmind_review_recommended",
        "packetmind_model_id",
    ]
    assert list(out_df.columns) == expected_columns
    assert len(out_df) == 2_500
    assert out_df.loc[0, "Flow ID"] == "flow-0"
    assert out_df.loc[2499, "Flow ID"] == "flow-2499"
    assert out_df.loc[0, "Destination Port"] == 80
    assert out_df.loc[1, "Destination Port"] == 443
    assert set(out_df["packetmind_model_id"]) == {"rforest"}
    assert set(out_df["packetmind_prediction"]) <= {"Normal", "Malicious"}

    assert client.get("/api/predict/batch-csv/jobs/nonexistent").status_code == 404
    assert client.get("/api/predict/batch-csv/jobs/nonexistent/download").status_code == 404
