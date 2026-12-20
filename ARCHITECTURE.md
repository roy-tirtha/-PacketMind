# Architecture

PacketMind is a local two-tier application consisting of a **Vite / React / TypeScript** frontend and a **FastAPI / scikit-learn** backend. Production-style local execution via `./start_packetmind.sh` serves the built `frontend/dist/` bundle and `/api` routes from a single FastAPI origin on `http://127.0.0.1:8000`. Vite dev mode (`http://127.0.0.1:5173`) proxies `/api` to port `8000`. No external database, cloud API, or remote inference service is used.

---

## Backend Data, Training, and Inference Pipeline

### 1. Dataset Validation & Leakage Prevention (`backend/app/ml.py`)
- `backend/scripts/download_dataset.py` fetches the pinned CIC-IDS2017 Friday afternoon DDoS CSV (`77,123,859` bytes) with a `100 MiB` cap and mandatory SHA-256 verification before placement under `data/raw/`.
- `load_dataset()` enforces size (`<= 100 MiB`) and row (`<= 500,000`) bounds, normalizes whitespace in headers, rejects duplicate names among selected columns while ignoring duplicate excluded columns (`Fwd Header Length`), requires the 8 feature columns + `Label`, validates allowed labels (`BENIGN`/`NORMAL`, `DDoS`/`MALICIOUS`), removes rows with negative selected features (`2` rows in CIC-IDS2017), removes every row whose exact 8-feature vector has contradictory labels (`429` rows), and deduplicates exact feature vectors (`15,997` rows), leaving `209,317` usable flows.
- `MLService._train()` samples up to `sample_per_class` (`100–20,000`) per class with a fixed seed (`42`), builds one shared stratified train/test split (`test_size` `0.1–0.35`), and runs an explicit hash-based overlap guard confirming `0` overlapping feature vectors between train and test.

### 2. Bounded Model Pipelines & Artifacts
All three scikit-learn pipelines fit `SimpleImputer(strategy="median")` strictly on the training partition:
- `logreg`: `SimpleImputer` -> `FunctionTransformer(np.log1p)` -> `StandardScaler` -> `LogisticRegression(max_iter=800, class_weight="balanced")`
- `dtree`: `SimpleImputer` -> `DecisionTreeClassifier(max_depth=12, min_samples_leaf=4, class_weight="balanced")`
- `rforest`: `SimpleImputer` -> `RandomForestClassifier(n_estimators=64, max_depth=14, min_samples_leaf=3, max_features="sqrt", n_jobs=2, class_weight="balanced_subsample")`

Training executes on a single-worker `ThreadPoolExecutor` (`threadpool_limits(limits=2)`) to preserve responsiveness on MacBook Air M1 (8 GB RAM). Measured metrics, confusion matrices, ROC-AUC, timings, normalized global feature importances, joblib models, and `manifest.json` are saved under ignored `backend/artifacts/<experiment_id>/` and reloaded on startup via `latest.json`.

### 3. Explainable AI (`_explain_batch` in `backend/app/ml.py`)
Per-flow local attributions are computed in pure NumPy/scikit-learn without heavy external SHAP dependencies:
- **Logistic Regression (`method: "linear_log_odds"`, `unit: "log_odds"`):** Computes exact additive contributions `coef * z` on the imputed, `log1p`-transformed, standardized feature vector, with `base_value` equal to the signed intercept and `sigmoid(output_value) == P(Malicious)`.
- **Decision Tree & Random Forest (`method: "tree_decision_path"`, `unit: "probability"`):** Traverses `est.decision_path(imputed)` and sums node-probability deltas `P_child(Malicious) - P_parent(Malicious)` along each split feature (averaged across all 64 trees for Random Forest), with `base_value` equal to the root node prior `P(Malicious)` and `output_value == predicted P(Malicious)`.
- **Honest Methodological Distinction:** Tree attribution uses local Saabas decision-path decomposition along `tree_.decision_path`, **not** interventional TreeSHAP, and is labeled as such in both the API payload (`PredictionExplanation.note`) and UI.
- **API Behavior:** `POST /api/predict` (`include_explanation=True` by default) and `POST /api/explain` return per-flow explanations. Batch endpoints omit explanations (`explanation=None`) so 10,000-row scoring stays fast; the UI requests `/api/explain` on demand for selected flows.

### 4. Scalable Chunked Batch Classification (`backend/app/main.py`, `backend/app/ml.py`)
- `POST /api/predict/batch` scores up to `10,000` JSON flow objects (`CHUNK_SIZE = 1,000`).
- `POST /api/predict/batch-csv` scores CSV uploads up to `10,000` rows / `10 MiB` synchronously.
- `POST /api/predict/batch-csv/jobs` parses the CSV via `parse_batch_csv()` (validating the 8 required numeric features while retaining all extra original columns) and submits a background job on `batch_executor` (`max_workers=1`, keeping up to `MAX_BATCH_JOBS = 20` jobs in memory).
- The worker scores in `1,000`-row chunks, updates `processed_rows`, `progress`, `summary` (`total`, `normal`, `malicious`, `review_recommended`), and up to `PREVIEW_LIMIT = 100` preview rows (each storing both `features` and `original` columns), and writes an enriched CSV appending `packetmind_prediction`, `packetmind_prob_normal`, `packetmind_prob_malicious`, `packetmind_review_recommended`, and `packetmind_model_id`.
- `GET /api/predict/batch-csv/jobs/{job_id}` exposes live polling status and preview rows; `GET /api/predict/batch-csv/jobs/{job_id}/download` streams the enriched CSV attachment.

---

## Frontend Boundaries

- `frontend/src/NetworkScene.tsx` & `frontend/src/data.ts`: Existing interactive Three.js 3D hardware laboratory and 5 simulated traffic scenarios. Preserved unchanged; demo flows lack the full directional CICFlowMeter feature vector required for real model inference.
- `frontend/src/Visualizations.tsx`: Illustrative learning diagrams, deterministic classification sandbox, and fallback educational comparison/report panels when no trained experiment exists.
- `frontend/src/RealTrafficViz.tsx`:
  - `FeatureAttributionChart`: Interactive SVG diverging bar chart for `PredictionExplanation` (`linear_log_odds` and `tree_decision_path`).
  - `RealTrafficViz`: Interactive feature-space scatter plot (6 axes, `Log1p`/`Linear` toggle, `1x–12x` zoom, drag pan, class/review/mismatch encoding), Destination Port-to-Classification SVG breakdown (top 8 ports, click-to-filter), and clickable flow inspector with on-demand `api.explain()`. Accepts either `DatasetRecord[]` (scored via `api.predictBatch`) or `BatchJobPreviewRow[]`. Explicitly notes that endpoint IPs and MACs are absent from the 8-feature CSV.
- `frontend/src/RealML.tsx`: Connects Training lab, Traffic explorer (including `RealTrafficViz`), Classify traffic (single-flow XAI + chunked batch CSV jobs with live polling, download, preview table, and optional `RealTrafficViz` toggle), Measured comparison, and Results & reports to `frontend/src/api.ts`.
- `frontend/src/App.tsx`: Top-level navigation and route coordination (`#network`, `#explorer`, `#learn`, `#classify`, `#training`, `#compare`, `#reports`).

---

## API Contract Summary

Typed Pydantic contracts live in `backend/app/schemas.py` and are mirrored in `frontend/src/api.ts`:
- `GET /api/health` — liveness probe
- `GET /api/dataset`, `POST /api/dataset/upload`, `GET /api/dataset/records` — dataset inspection, bounded upload (`<= 100 MiB`), and paginated explorer records
- `POST /api/train`, `GET /api/train/status`, `GET /api/models`, `GET /api/experiments/latest`, `GET /api/metrics/{model_id}`, `GET /api/report` — training lifecycle, measured metrics, and JSON report export
- `POST /api/predict`, `POST /api/explain` — single-flow classification and on-demand XAI attribution
- `POST /api/predict/batch`, `POST /api/predict/batch-csv`, `POST /api/predict/batch-csv/jobs`, `GET /api/predict/batch-csv/jobs/{job_id}`, `GET /api/predict/batch-csv/jobs/{job_id}/download` — chunked batch scoring up to `10,000` rows / `10 MiB`

---

## Limitations

- Binary classification (`Normal` vs `Malicious` / `DDoS`) only; other CIC-IDS2017 attack classes are not modeled.
- Single-capture random holdout evaluation does not validate cross-day or cross-network generalization.
- Batch jobs are held in memory (capped at `20` recent jobs) and reset on backend restart; trained experiment artifacts persist in `backend/artifacts/` (joblib files should only be loaded from a trusted local workspace).
- See [DATASET.md](DATASET.md) for dataset provenance, cleaning counts, and evaluation scope.
