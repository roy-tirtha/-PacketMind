<div align="center">

<img src="docs/academic-report/assets/packetmind_banner.svg" alt="PacketMind — Network Traffic Classification Using Machine Learning" width="100%" />

<h3>Network Traffic Classification Using Machine Learning</h3>

<p>
  <strong>A transparent, leakage-safe machine learning laboratory and interactive 3D network studio for flow-level DDoS classification, model comparison, and Explainable AI.</strong>
</p>

<p>
  <img src="https://img.shields.io/badge/Python-3.9%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.9+" />
  <img src="https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/scikit--learn-1.4%2B-F7931E?style=flat-square&logo=scikitlearn&logoColor=white" alt="scikit-learn" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js-3D%20Studio-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js" />
  <img src="https://img.shields.io/badge/Dataset-CIC--IDS2017-136F63?style=flat-square" alt="CIC-IDS2017" />
</p>

<p>
  <a href="#-getting-started">Quick Start</a> •
  <a href="#-application-showcase">Screenshots</a> •
  <a href="#-model-performance">Benchmark Results</a> •
  <a href="#-lab-report--documentation">Academic Lab Report (PDF / DOCX)</a> •
  <a href="#-testing--verification">Verification</a>
</p>

</div>

---

## 📑 Table of Contents

- [🌐 Project Overview](#-project-overview)
- [✨ Key Features](#-key-features)
- [🖥️ Application Showcase](#-application-showcase)
- [🏛️ System Architecture](#-system-architecture)
- [🔄 Machine Learning Workflow](#-machine-learning-workflow)
- [📊 Dataset & Preprocessing](#-dataset--preprocessing)
- [📈 Model Performance](#-model-performance)
- [🛠️ Technology Stack](#-technology-stack)
- [🚀 Getting Started](#-getting-started)
- [📁 Project Structure](#-project-structure)
- [🎓 Lab Report & Documentation](#-lab-report--documentation)
- [🧪 Testing & Verification](#-testing--verification)
- [⚠️ Limitations & Future Scope](#-limitations--future-scope)
- [👥 Contributors & Acknowledgements](#-contributors--acknowledgements)

---

## 🌐 Project Overview

**PacketMind** helps students, researchers, and network analysts understand how machine learning detects volumetric network attacks from packet-flow statistics—without hiding behind opaque black-box predictions or mixing simulated visuals with real model outputs.

In plain terms, PacketMind gives you two coordinated environments in one local web app:

1. **Explore & Learn (3D Studio + Interactive Learning Lab):** Orbit a 3D campus topology to watch how normal web/IoT traffic differs from port scans and DDoS SYN floods, and step through an interactive 5-stage pipeline explaining flow aggregation and data-leakage prevention.
2. **Real ML Workspace (Train, Compare, Explain, Batch-Score):** Load the SHA-256-verified **CIC-IDS2017 Friday Afternoon DDoS** dataset (or a compatible CSV), train **Logistic Regression**, **Decision Tree**, and **Random Forest** on a shared zero-overlap split, inspect **per-flow Explainable AI (XAI)** attributions, explore classified flows in feature space, and score up to **10,000 flows** in chunked batch CSV jobs.

> **Truthfulness & Scope Boundary:** The 3D network studio, moving packets, and Learning Lab simulators use **illustrative demonstration data**. **Traffic explorer** displays validated CSV rows with source labels, while **Training lab**, **Model comparison**, **Classify traffic**, and **Results & reports** display **measured outputs** from locally trained scikit-learn models. The `"Suspicious"` demo tag and the `0.4 <= P(Malicious) <= 0.6` **Review recommended** triage flag are interface aids, **not** a third trained class.

---

## ✨ Key Features

- **Reproducible 3-Model ML Pipeline:** Trains and benchmarks **Logistic Regression**, **Decision Tree**, and **Random Forest** on a single deduplicated, stratified `80/20` split across 8 CICFlowMeter features (`backend/app/ml.py`).
- **Strict Leakage Prevention:** Strips header whitespace, purges negative-feature rows (`2`), contradictory-label vectors (`429`), and exact duplicate feature tuples (`15,997`) before splitting; fits imputation and scaling strictly on training rows; and enforces an explicit hash-based zero-overlap guard.
- **Exact Model-Native Explainable AI (XAI):**
  - **Logistic Regression (`linear_log_odds`):** Exact additive log-odds decomposition (`coef * z` + intercept, where `sigmoid(output_value) == P(Malicious)`).
  - **Decision Tree & Random Forest (`tree_decision_path`):** Exact **Saabas local decision-path decomposition** along `tree_.decision_path` (averaged across all `64` Random Forest trees), explicitly labeled as local path decomposition rather than interventional TreeSHAP.
- **Interactive Feature-Space & Port Visualization (`RealTrafficViz`):** 6-axis scatter plot with `Log1p` / `Linear` scale toggle, `1x–12x` zoom and drag pan, class/review filters, source-vs-model mismatch rings, clickable **Port → Classification Breakdown**, and on-demand `/api/explain` inspection.
- **Chunked 10,000-Row Batch CSV Engine:** Scores `1` to `10,000` rows (up to `10 MiB`) asynchronously in `1,000`-row chunks (`CHUNK_SIZE = 1000`), streams live progress, preserves **all original columns** (such as `Destination Port`, `Flow ID`, and `Label`), and exports enriched CSV predictions (`packetmind-predictions-*.csv`).
- **Resource-Bounded Local Execution:** Designed and verified on an Apple Silicon M1 (8 GB RAM) laptop (`n_jobs=2`, `threadpool_limits(limits=2)`, single-worker executors) with zero external database or cloud requirements.

---

## 🖥️ Application Showcase

All screenshots below were captured directly from the live PacketMind application at `1440 × 900`.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/01_network_studio_3d.png" alt="Interactive 3D Network Studio" width="100%" />
      <br />
      <sub><strong>Interactive 3D Network Studio (<code>#network</code>)</strong> — Three.js campus hardware topology showing an illustrative DDoS SYN flood scenario and flow inspector.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/03_traffic_explorer_viz.png" alt="Traffic Explorer and RealTrafficViz" width="100%" />
      <br />
      <sub><strong>Traffic Explorer &amp; RealTrafficViz (<code>#explorer</code>)</strong> — 6-axis <code>Log1p</code> scatter plot, Destination Port breakdown, and clickable flow node inspector.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/05_training_lab.png" alt="Machine Learning Training Laboratory" width="100%" />
      <br />
      <sub><strong>Training Laboratory (<code>#training</code>)</strong> — SHA-256-verified CIC-IDS2017 CSV (<code>209,317</code> usable flows), cleaning counts, and split/seed controls.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/07_model_comparison_matrix.png" alt="Model Comparison and Confusion Matrix" width="100%" />
      <br />
      <sub><strong>Model Comparison (<code>#compare</code>)</strong> — Held-out metrics table, interactive Confusion Matrix (<code>TN=2000, FP=0, FN=1, TP=1999</code>), and global feature importance.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/09_explainable_ai_saabas.png" alt="Explainable AI Feature Attribution Chart" width="100%" />
      <br />
      <sub><strong>Single-Flow Explainable AI (<code>#classify</code>)</strong> — Interactive SVG <code>FeatureAttributionChart</code> showing Saabas decision-path deltas (<code>Base 50.0% → Output 100.0%</code>).</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/10_batch_classification.png" alt="1500-Row Chunked Batch CSV Classification" width="100%" />
      <br />
      <sub><strong>Batch CSV Classification (<code>#classify</code>)</strong> — Completed <code>1,500</code>-row CIC-IDS2017 job (<code>750</code> Normal, <code>750</code> Malicious, <code>1</code> Review, <code>267.9 ms</code>) with preserved-column export and per-row XAI.</sub>
    </td>
  </tr>
</table>

<details>
<summary>📸 View additional application captures (Learning Lab, Flow Table, Single-Flow Form, Results & Reports)</summary>
<br />
<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/04_learning_lab.png" alt="Learning Laboratory" width="100%" />
      <br />
      <sub><strong>Learning Laboratory (<code>#learn</code>)</strong> — Interactive 5-stage visual ML pipeline walkthrough.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/02_traffic_explorer_table.png" alt="Validated Dataset Table" width="100%" />
      <br />
      <sub><strong>Validated Flow Table (<code>#explorer</code>)</strong> — Paginated CIC-IDS2017 records with source annotations.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/08_single_flow_classify.png" alt="Single-Flow Classification" width="100%" />
      <br />
      <sub><strong>Single-Flow Inference (<code>#classify</code>)</strong> — Scoring CIC-IDS2017 row <code>15987</code> (<code>DDoS</code>) via Random Forest.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/academic-report/assets/screenshots/11_results_reports.png" alt="Results and Reports" width="100%" />
      <br />
      <sub><strong>Results &amp; Reports (<code>#reports</code>)</strong> — Experiment provenance manifest, limitations, and JSON report download.</sub>
    </td>
  </tr>
</table>
</details>

---

## 🏛️ System Architecture

PacketMind is a local two-tier web application. In production-style execution (`./start_packetmind.sh`), FastAPI serves the built React/Vite bundle (`frontend/dist/`) at `/` and typed JSON endpoints under `/api/*` from a single origin (`http://127.0.0.1:8000`). No external relational database, cloud service, or remote inference API is used; datasets live in `data/`, trained `.joblib` pipelines and JSON manifests persist under `backend/artifacts/<experiment_id>/`, and up to `20` recent batch jobs reside in memory.

<div align="center">
  <img src="docs/academic-report/assets/diagrams/fig_4_1_system_architecture.png" alt="PacketMind Two-Tier Local System Architecture" width="92%" />
</div>

See [ARCHITECTURE.md](ARCHITECTURE.md) for the complete module breakdown, Pydantic schema contracts, and API surface.

---

## 🔄 Machine Learning Workflow

Every training experiment follows a strict, deterministic sequence inside `load_dataset()` and `MLService._train()` (`backend/app/ml.py`):

1. **Cryptographic & Schema Validation:** Verifies the SHA-256 hash on the pinned CIC-IDS2017 CSV (or validates uploaded CSVs up to `100 MiB` / `500,000` rows), trims header whitespace, and enforces the 8 required numeric features plus `Label`.
2. **Deterministic Cleaning:** Removes negative-feature rows (`2`), purges every occurrence of contradictory-label vectors (`429`), and deduplicates exact 8-feature vectors (`15,997`).
3. **Balanced Sampling & Stratified Split:** Samples up to `10,000` unique flows per class (default `seed = 42`) and creates a shared `80/20` stratified split (`16,000` training / `4,000` held-out test).
4. **Zero-Overlap Hash Guard:** Computes row hashes via `pd.util.hash_pandas_object` to confirm `0` shared feature vectors between train and test.
5. **Train-Only Preprocessing & Bounded Fitting:** Fits `SimpleImputer(strategy="median")` (plus `log1p` + `StandardScaler` for Logistic Regression) strictly on `x_train`, then fits all three models under `threadpool_limits(limits=2)`.
6. **Evaluation, Persistence & XAI:** Logs held-out metrics, confusion matrices, timings, and global feature importances to `manifest.json`, saves compressed `.joblib` pipelines, and exposes per-flow `linear_log_odds` / Saabas `tree_decision_path` attributions via `/api/predict` and `/api/explain`.

<div align="center">
  <img src="docs/academic-report/assets/diagrams/fig_4_5_ml_pipeline_flowchart.png" alt="PacketMind Leakage-Safe ML Training Pipeline Flowchart" width="88%" />
</div>

---

## 📊 Dataset & Preprocessing

PacketMind's baseline corpus is the **Friday afternoon DDoS flow CSV** from the [UNB CIC-IDS2017 dataset](https://www.unb.ca/cic/datasets/ids-2017.html) (`Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv`, `77,123,859` bytes, SHA-256 `6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee`), retrieved and verified by [`backend/scripts/download_dataset.py`](backend/scripts/download_dataset.py).

| Cleaning Stage | Record Count | Details |
| :--- | ---: | :--- |
| **Raw CSV Rows** | `225,745` | `97,718` `BENIGN` + `128,027` `DDoS` across `79` raw columns |
| **Negative Feature Rows Removed** | `-2` | Rows with negative values in selected flow counters |
| **Contradictory-Label Rows Removed** | `-429` | Identical 8-feature vectors assigned both `BENIGN` and `DDoS` |
| **Exact Duplicate Vectors Removed** | `-15,997` | Duplicate 8-feature vectors dropped prior to splitting |
| **Usable Unique Flows Retained** | **`209,317`** | **`82,153` Normal (`39.25%`) + `127,164` Malicious (`60.75%`) · `0` missing values** |

### Selected Model Features (`8`)

`Flow Duration` (µs) · `Total Fwd Packets` · `Total Backward Packets` · `Total Length of Fwd Packets` (bytes) · `Total Length of Bwd Packets` (bytes) · `Flow IAT Mean` (µs) · `SYN Flag Count` · `ACK Flag Count`

> `Destination Port` is retained solely as optional metadata for **Traffic explorer** and **RealTrafficViz** port breakdown charts; it is **excluded from model training** so classifiers cannot overfit to port numbers. Endpoint IP and MAC addresses are not present in this CSV schema. See [DATASET.md](DATASET.md) for full provenance and feature statistics.

---

## 📈 Model Performance

Measured locally on the saved baseline experiment (`b2a0166b98de4a3888675a0985c1e5eb`) using default settings (`sample_per_class = 10,000`, `test_size = 0.2`, `seed = 42` → `16,000` training rows / `4,000` held-out test rows, `2,000` Normal and `2,000` Malicious, `0` overlapping feature vectors):

| Model | Accuracy | Precision | Recall | F1-Score | ROC-AUC | Confusion Matrix `[[TN, FP], [FN, TP]]` | Train Time | Inference / Flow |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- | ---: | ---: |
| **Logistic Regression** (`logreg`) | `99.350%` | `0.987648` | `0.999500` | `0.993539` | `0.997631` | `[[1975, 25], [1, 1999]]` | `0.246 s` | `0.00181 ms` |
| **Decision Tree** (`dtree`) | `99.850%` | `0.999499` | `0.997500` | `0.998498` | `0.999494` | `[[1999, 1], [5, 1995]]` | `0.048 s` | `0.00064 ms` |
| **Random Forest** (`rforest`) | **`99.975%`** | **`1.000000`** | **`0.999500`** | **`0.999750`** | **`0.9999965`** | **`[[2000, 0], [1, 1999]]`** | `0.378 s` | `0.00862 ms` |

<div align="center">
  <img src="docs/academic-report/assets/charts/fig_6_4_confusion_matrices.png" alt="Held-Out Confusion Matrices" width="90%" />
  <br /><br />
  <img src="docs/academic-report/assets/composites/plate_6_3_roc_and_importance.png" alt="Measured ROC Curves and Global Feature Importance" width="92%" />
</div>

> **Evaluation Scope Note:** These metrics evaluate a random held-out split from **one Friday afternoon CIC-IDS2017 capture** distinguishing only **`BENIGN` versus `DDoS`**. Flows from the same capture window share attack-tool configurations and temporal traffic conditions. These results **do not** establish generalization to unseen attack families, zero-day threats, different networks, or live production intrusion detection.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend UI & 3D Graphics** | React 19, TypeScript 5.9, Vite 6.4, Three.js (`^0.187.0`), Lucide React, custom interactive SVG charts |
| **Backend API & Validation** | Python 3.9+, FastAPI, Uvicorn, Pydantic v2, `python-multipart` |
| **Machine Learning & Data** | scikit-learn (`LogisticRegression`, `DecisionTreeClassifier`, `RandomForestClassifier`), pandas, NumPy, joblib, `threadpoolctl` |
| **Automated Testing** | `pytest` + `httpx` (`TestClient`), Vitest + TypeScript typecheck + source lint |

---

## 🚀 Getting Started

### Prerequisites

- **Python** `3.9+`
- **Node.js** `20+` and `npm`
- **macOS / Linux / WSL2** with a WebGL-capable browser (Chrome or Safari)

### 1. Clone the Repository

```bash
git clone https://github.com/roy-tirtha/-PacketMind.git
cd -PacketMind
```

> **Note:** If you are working in the original local university workspace whose folder name starts with a leading space (`"/Users/someone/Developer/university_projects/ PacketMind"`), always quote the path in shell commands.

### 2. Install Python Dependencies & Download Dataset

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt

# Optional if uploading your own compatible CSV; downloads & SHA-256-verifies ~77 MB CIC-IDS2017 Friday DDoS CSV
.venv/bin/python scripts/download_dataset.py
```

### 3. Install Frontend Dependencies & Build Bundle

```bash
cd ../frontend
npm ci
npm run build
cd ..
```

### 4. Start PacketMind

```bash
./start_packetmind.sh          # Serves UI + /api at http://127.0.0.1:8000
# Or pass a custom port:
./start_packetmind.sh 8025
```

Open **`http://127.0.0.1:8000`** in your browser (interactive Swagger API docs are also available at `http://127.0.0.1:8000/docs`).

<details>
<summary>⚡ Optional: Hot-reload frontend development mode</summary>

Run `./start_packetmind.sh` in terminal 1 (`127.0.0.1:8000`) and run the Vite dev server in terminal 2:

```bash
cd frontend && npm run dev   # http://127.0.0.1:5173 (proxies /api to port 8000)
```

</details>

### 5. First-Time Walkthrough (Train & Classify)

1. **Explore the 3D Lab (`#network`):** Switch between the 5 demo scenarios (e.g., *Campus morning*, *DDoS SYN flood*) and click any hardware node or moving packet.
2. **Train All Three Models (`#training`):** Confirm the verified CIC-IDS2017 CSV (`209,317` usable flows), keep defaults (`10,000` samples/class, `20%` test, seed `42`), and click **Train and evaluate all three models**.
3. **Compare Metrics (`#compare`):** Switch between Logistic Regression, Decision Tree, and Random Forest to inspect held-out metrics, confusion matrix tiles, and global feature importances.
4. **Explore Flows in Feature Space (`#explorer`):** Switch to **Actual dataset** to browse validated rows and interact with the `RealTrafficViz` scatter plot and Destination Port breakdown.
5. **Classify & Explain (`#classify`):**
   - *Single Flow:* Choose a dataset sample (or enter values manually), click **Classify this flow**, and inspect the `FeatureAttributionChart` drivers.
   - *Batch CSV:* Download the CSV template (or upload any compatible CSV up to `10,000` rows / `10 MiB`), run **Classify CSV batch**, click preview rows for on-demand XAI, and download the enriched CSV.
6. **Export Provenance (`#reports`):** Inspect the experiment ID, split counts, zero-overlap check, and download the full JSON manifest (`/api/report`).

---

## 📁 Project Structure

```text
PacketMind/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI endpoints & static bundle mount
│   │   ├── ml.py                # Dataset validation, leakage guard, 3 ML pipelines, XAI & batch jobs
│   │   └── schemas.py           # Typed Pydantic v2 request/response contracts
│   ├── scripts/
│   │   └── download_dataset.py  # Bounded SHA-256 dataset downloader
│   ├── tests/
│   │   └── test_ml.py           # Automated API, XAI math & 10k-row batch tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx              # Navigation, hash routing & inspector shell
│   │   ├── NetworkScene.tsx     # Three.js 3D hardware topology & packet animations
│   │   ├── Visualizations.tsx   # Learning Lab SVG diagrams & educational sandboxes
│   │   ├── RealTrafficViz.tsx   # FeatureAttributionChart & RealTrafficViz scatter/port SVGs
│   │   ├── RealML.tsx           # Training, Explorer, Single/Batch Classify, Compare & Reports
│   │   ├── api.ts               # Typed REST client
│   │   └── data.ts              # Deterministic 3D demo topology & 5 scenarios
│   ├── tests/                   # Vitest unit & render tests
│   └── package.json
├── docs/academic-report/
│   ├── PacketMind_Public_Project_Report.pdf   # 15-page public academic report (PDF)
│   ├── PacketMind_Public_Project_Report.docx  # 15-page public academic report (Word)
│   ├── README.md                              # Report asset guide
│   └── assets/                                # Banner, diagrams, charts, screenshots & composites
├── ARCHITECTURE.md
├── DATASET.md
├── DEVELOPMENT.md
├── PROJECT_STATUS.md
├── AGENT_HANDOFF.md
└── start_packetmind.sh          # One-command single-origin launcher
```

---

## 🎓 Lab Report & Documentation

The complete, concise **15-page B.Tech CSE Academic Project Report** (*Network Traffic Classification Using Machine Learning*, Brainware University, December 2026) is available directly in this repository:

- 📄 **PDF Version:** [docs/academic-report/PacketMind_Public_Project_Report.pdf](docs/academic-report/PacketMind_Public_Project_Report.pdf)
- 📝 **Editable Word Version:** [docs/academic-report/PacketMind_Public_Project_Report.docx](docs/academic-report/PacketMind_Public_Project_Report.docx)

Additional technical documentation:
- [ARCHITECTURE.md](ARCHITECTURE.md) — Two-tier system design, XAI math, chunked batch pipeline & API contracts
- [DATASET.md](DATASET.md) — CIC-IDS2017 provenance, cleaning attrition, feature schema & evaluation bounds
- [DEVELOPMENT.md](DEVELOPMENT.md) — Developer setup, reproducibility instructions & Git workflow
- [PROJECT_STATUS.md](PROJECT_STATUS.md) — Completed milestones and latest verification summary

> **Privacy Notice:** Student enrollment numbers are redacted in the public repository report files above. Unredacted university submission copies remain strictly local and are excluded from Git via `.gitignore`.

---

## 🧪 Testing & Verification

Run all automated frontend and backend checks from the repository root:

```bash
# Frontend: TypeScript check, source lint, Vitest (9 tests), and production build
cd frontend && npm run typecheck && npm run lint && npm test && npm run build

# Backend: Pytest suite (5 tests covering leakage guard, XAI additivity, 10k batch & 2.5k CSV jobs)
cd ../backend && PYTHONPATH=. .venv/bin/python -m pytest -q
```

Quick API health verification once `./start_packetmind.sh` is running:

- `GET http://127.0.0.1:8000/api/health`
- `GET http://127.0.0.1:8000/api/dataset`
- `GET http://127.0.0.1:8000/api/experiments/latest`

---

## ⚠️ Limitations & Future Scope

**Current Limitations**
- **Single-Capture Binary Scope:** Models classify only `BENIGN` vs `DDoS` from one Friday afternoon CIC-IDS2017 capture; cross-day and cross-network generalization are not yet evaluated.
- **No Live NIC Capture:** Operates on offline CSV flow records matching the 8-feature schema rather than live packet sniffing; endpoint IP and MAC metadata are absent from the CSV.
- **Uncalibrated Probabilities & Ephemeral Jobs:** Probability outputs are raw model estimates (`0.4–0.6` is a UI triage cue), tree attributions use local Saabas path decomposition rather than interventional TreeSHAP, and batch job history (`<= 20` jobs) resets on backend restart.

**Planned Future Enhancements**
- Independent capture and temporal/host-disjoint cross-evaluation
- Multiclass attack taxonomy (PortScan, Brute Force, Botnet, Web Attacks)
- Post-hoc probability calibration (`CalibratedClassifierCV`) and optional interventional TreeSHAP comparison
- Optional bounded live-flow ingestion bridge for campus testbed monitoring

---

## 👥 Contributors & Acknowledgements

**Department of Computer Science and Engineering — Brainware University (B.Tech CSE, Academic Session 2026–2027)**

- **Yuvraj Singh**
- **Kamolika Sarker Puja**
- **Sumaiya Khatuna**
- **Priyanka Roy**
- **Tirtha Roy**

**Acknowledgements:** We thank the Canadian Institute for Cybersecurity (University of New Brunswick) for the CIC-IDS2017 benchmark dataset (*Sharafaldin, I., Lashkari, A. H., & Ghorbani, A. A., ICISSP 2018*), and the open-source FastAPI, scikit-learn, React, and Three.js communities.
