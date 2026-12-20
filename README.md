# PacketMind

**Network Traffic Classification Using Machine Learning** — a local university AIML laboratory combining a real, reproducible CIC-IDS2017 binary classification pipeline (Explainable AI, interactive feature-space visualization, and chunked 10,000-row batch CSV scoring) with an interactive Three.js 3D network studio.

> **Truthfulness & Scope Boundary:** The 3D network topology, moving packets, and learning-lab simulations use **illustrative demo traffic**. **Traffic explorer** displays validated source rows with their source annotations. **Classify traffic**, **Model comparison**, and **Results & reports** display **trained-model outputs** only after a local training experiment completes. The `0.4 <= P(Malicious) <= 0.6` **Review** cue and demo “Suspicious” tag are interface aids, not a third trained class.

---

## Core Capabilities

- **Reproducible 3-Model ML Pipeline (`backend/app/ml.py`):** Trains and compares **Logistic Regression** (`imputer` -> `log1p` -> `StandardScaler`), **Decision Tree** (`max_depth=12, min_samples_leaf=4`), and **Random Forest** (`n_estimators=64, max_depth=14, min_samples_leaf=3, n_jobs=2`) on one shared, deduplicated, leakage-checked stratified split across 8 CICFlowMeter features.
- **Explainable AI (XAI):**
  - **Logistic Regression (`linear_log_odds`):** Exact additive log-odds decomposition (`coef * z` on the imputed, `log1p`-transformed, standardized feature vector; `base_value` = intercept, `sigmoid(output_value) == P(Malicious)`).
  - **Decision Tree & Random Forest (`tree_decision_path`):** Exact Saabas path decomposition along `tree_.decision_path` on the imputed vector (averaged across all 64 trees for Random Forest; `base_value` = root node prior `P(Malicious)`, `output_value == P(Malicious)`). Explicitly documented as local decision-path decomposition rather than interventional TreeSHAP.
  - **Interactive SVG `FeatureAttributionChart` (`frontend/src/RealTrafficViz.tsx`):** Horizontal diverging bars (`← TOWARD NORMAL` vs `TOWARD MALICIOUS →`), hover/click/keyboard row inspection, `Base → Output` progression, plain-language summary, and method note, backed by `POST /api/predict` and `POST /api/explain`.
- **Real Classified Traffic Visualization (`RealTrafficViz.tsx`):**
  - Feature-space scatter plot across 6 selectable axes (`Flow Duration`, `Total Fwd Packets`, `Total Length of Fwd Packets`, `Flow IAT Mean`, `SYN Flag Count`, `ACK Flag Count`) with `Log1p` / `Linear` scale toggle, `1x–12x` zoom buttons/wheel, drag pan, reset, class filters (`All`, `Normal`, `Malicious`, `Review`), and source-vs-model mismatch rings.
  - Interactive **Port → Classification Breakdown** SVG showing the top destination ports with click-to-filter support.
  - Clickable flow inspector showing source label vs trained prediction, `Destination Port`, 8-feature values, and on-demand `POST /api/explain` attribution.
  - Explicit honesty note: endpoint IP and MAC metadata are absent from the 8-feature CSV, so PacketMind renders feature-space and destination-port relationships without inventing network endpoints.
- **Scalable Chunked Batch CSV Classification:**
  - Supports **1 to 10,000 rows** and up to **10 MiB** CSV files via `POST /api/predict/batch` (JSON) and asynchronous background jobs (`POST /api/predict/batch-csv/jobs`, `GET /api/predict/batch-csv/jobs/{job_id}`, `GET /api/predict/batch-csv/jobs/{job_id}/download`).
  - Scores rows in chunks of `1,000` (`CHUNK_SIZE = 1000`), preserves **all original input columns** (such as `Destination Port`, `Flow ID`, or `Label`) in both the 100-row UI preview and the downloadable enriched CSV (`packetmind-predictions-*.csv`), and supports cached on-demand `/api/explain` inspection per preview row plus optional feature-space visualization.

---

## Measured CIC-IDS2017 Baseline

Measured locally on the pinned **CIC-IDS2017 Friday Afternoon DDoS** capture (`Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv`, SHA-256 `6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee`) with default settings (`sample_per_class = 10,000`, `test_size = 0.2`, `seed = 42`):

- **Split:** `16,000` training rows (`8,000` Normal / `8,000` Malicious) and `4,000` held-out test rows (`2,000` Normal / `2,000` Malicious); **0** overlapping feature vectors; imputation and scaling fit on training rows only.

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | Confusion Matrix `[[TN, FP], [FN, TP]]` |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Logistic Regression (`logreg`) | 0.99350 | 0.987648 | 0.9995 | 0.993539 | 0.997631 | `[[1975, 25], [1, 1999]]` |
| Decision Tree (`dtree`) | 0.99850 | 0.999499 | 0.9975 | 0.998498 | 0.999494 | `[[1999, 1], [5, 1995]]` |
| Random Forest (`rforest`) | 0.99975 | 1.000000 | 0.9995 | 0.999750 | 0.999997 | `[[2000, 0], [1, 1999]]` |

> **Single-Capture Limitations:** This benchmark evaluates a random held-out split from **one Friday DDoS capture** distinguishing only **BENIGN vs DDoS**. Flows from the same capture window share campaign and temporal conditions. These scores **do not** demonstrate generalization to other attack families, zero-day threats, different networks, or live production intrusion detection.

---

## Requirements & Installation (MacBook Air M1, 8 GB RAM)

- **Target Hardware:** Apple Silicon M1 with 8 GB RAM (bounds: `n_jobs=2` / `threadpool_limits(2)`, max `20,000` samples per class for training, max `10,000` rows / `10 MiB` for batch CSV, max `100 MiB` / `500,000` rows for training CSV).
- **Software:** macOS, Python 3.9+, Node.js 20+, npm. No cloud account, database, or Playwright installation is required.
- **Important Path Note:** The workspace folder name starts with a leading space (`/Users/someone/Developer/university_projects/ PacketMind`). Always quote the path in shell commands.

### One-Time Setup

```bash
cd "/Users/someone/Developer/university_projects/ PacketMind"

# 1. Backend virtual environment and Python dependencies
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt

# 2. Download and SHA-256-verify the 77 MB CIC-IDS2017 Friday DDoS CSV (optional if uploading your own CSV)
.venv/bin/python scripts/download_dataset.py

# 3. Frontend dependencies and production bundle
cd ../frontend
npm ci
npm run build
```

---

## Startup (`start_packetmind.sh`)

Use the safe launcher at the repository root (handles the leading-space directory path, checks `backend/.venv/bin/uvicorn`, builds `frontend/dist` if missing, warns if the raw CSV has not been downloaded yet, and serves both UI and `/api` on one origin):

```bash
cd "/Users/someone/Developer/university_projects/ PacketMind"
./start_packetmind.sh          # defaults to port 8000
# or specify a custom port:
./start_packetmind.sh 8000
```

Open `http://127.0.0.1:8000` in Chrome or Safari. FastAPI serves `frontend/dist` at `/` and interactive API docs at `http://127.0.0.1:8000/docs`.

For hot-reload frontend development, run `./start_packetmind.sh` in terminal 1 and `cd frontend && npm run dev` in terminal 2 (`http://127.0.0.1:5173`, proxying `/api` to port `8000`).

---

## Verification

Run all automated checks from the repository root:

```bash
cd "/Users/someone/Developer/university_projects/ PacketMind"

cd frontend && npm run typecheck && npm run lint && npm test && npm run build
cd ../backend && PYTHONPATH=. .venv/bin/python -m pytest -q
```

Quick HTTP health check once the server is running:
- `GET http://127.0.0.1:8000/api/health`
- `GET http://127.0.0.1:8000/api/dataset`
- `GET http://127.0.0.1:8000/api/experiments/latest`

---

## University Demonstration Walkthrough

1. **Network studio (`#network`):** Orbit the 3D hardware scene, switch simulated scenarios, and click a device or moving packet to contrast **illustrative demo traffic** with the real ML workspace.
2. **Training lab (`#training`):** Confirm the SHA-256-verified CIC-IDS2017 CSV (`209,317` usable flows after cleaning), keep defaults (`10,000` per class, `20%` test, seed `42`), and click **Train and evaluate all three models**.
3. **Model comparison (`#compare`):** Switch between Logistic Regression, Decision Tree, and Random Forest to inspect held-out metrics, interactive confusion matrix tiles, and global feature importance.
4. **Traffic explorer (`#explorer`):** Browse validated source rows, then inspect **Classified Traffic Feature-Space & Port Visualization** (`RealTrafficViz`): toggle `Log1p`/`Linear`, switch axes, filter by `Normal` / `Malicious` / `Review` or click a `Destination Port` bar, and click any flow node to load its on-demand XAI attribution.
5. **Classify traffic (`#classify`):**
   - **Single-flow XAI:** Select a dataset sample (or enter values manually), click **Classify this flow**, and inspect the interactive `FeatureAttributionChart` bars and `Base → Output` progression across `logreg`, `dtree`, and `rforest`.
   - **10,000-row Batch CSV:** Upload a compatible CSV (up to 10,000 rows / 10 MiB), watch the chunked job progress bar, inspect summary counts, download the enriched CSV with preserved original columns, click preview rows for on-demand XAI attribution, and toggle **Visualize preview in feature space**.
6. **Results & reports (`#reports`):** Review the experiment provenance, leakage guard (`0` overlapping vectors), limitations, and download the JSON report (`/api/report`).

See [ARCHITECTURE.md](ARCHITECTURE.md), [DATASET.md](DATASET.md), [PROJECT_STATUS.md](PROJECT_STATUS.md), [DEVELOPMENT.md](DEVELOPMENT.md), and [docs/academic-report/README.md](docs/academic-report/README.md) for further technical details and academic report assets.
