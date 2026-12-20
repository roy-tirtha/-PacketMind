# Agent Handoff

Workspace: `/Users/someone/Developer/university_projects/ PacketMind` (note leading space). Remote: `https://github.com/roy-tirtha/-PacketMind.git`. Git metadata lives in ignored `.packetmind-git/`; run `git --git-dir=.packetmind-git --work-tree=. <command>` from the repository root. Follow [AGENTS.md](AGENTS.md) for all preservation, honesty, and Mandatory GitHub workflow steps.

## Current Implementation

- **Launcher & Docs:** Executable [`start_packetmind.sh`](start_packetmind.sh) handles the leading-space path, checks `backend/.venv/bin/uvicorn`, builds `frontend/dist` if missing, warns if the pinned CSV is missing, and starts FastAPI on `http://127.0.0.1:${1:-8000}`. [README.md](README.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DATASET.md](DATASET.md), [PROJECT_STATUS.md](PROJECT_STATUS.md), [AGENTS.md](AGENTS.md), and [docs/academic-report/README.md](docs/academic-report/README.md) reflect the current implementation and public academic report assets. Unredacted `PacketMind_Final_Project_Report.docx/.pdf` are local-only (`.gitignore`).
- **Backend (`backend/app/`):**
  - `ml.py`, `schemas.py`, `main.py`: Validated CIC-IDS2017 pipeline (`209,317` usable flows), three bounded scikit-learn pipelines (`logreg`, `dtree`, `rforest`), local XAI `_explain_batch` (`linear_log_odds` for `logreg`, Saabas `tree_decision_path` for `dtree`/`rforest`—explicitly labeled as local decision-path decomposition rather than interventional TreeSHAP), `POST /api/explain`, and chunked batch scoring up to `MAX_BATCH = 10,000` flows / `10 MiB` CSV (`CHUNK_SIZE = 1,000`) with background jobs (`/api/predict/batch-csv/jobs`, status polling, and preserved-column CSV download).
- **Frontend (`frontend/src/`):**
  - `NetworkScene.tsx` & `Visualizations.tsx`: Existing Three.js 3D hardware lab, 5 simulated scenarios, and educational diagrams remain preserved.
  - `RealTrafficViz.tsx`: Exports interactive SVG `FeatureAttributionChart` and `RealTrafficViz` (6-axis `Log1p`/`Linear` feature-space scatter with `1x–12x` zoom/pan, `All`/`Normal`/`Malicious`/`Review` filters, `Port -> Classification` SVG breakdown, selectable flow nodes with on-demand `/api/explain`, and explicit no-endpoint-IP honesty note).
  - `RealML.tsx` & `api.ts`: Single-flow classification with `FeatureAttributionChart`, 10,000-row chunked batch CSV jobs with live progress, summary stats, enriched CSV download, clickable 100-row preview with cached XAI, optional `RealTrafficViz` toggle, and `RealTrafficViz` embedded in `RealDatasetExplorer`.
- **Local Artifacts & Data (Ignored by Git):**
  - Pinned CSV: `data/raw/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv` (`77,123,859` bytes, SHA-256 `6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee`; download via `backend/.venv/bin/python backend/scripts/download_dataset.py`).
  - Latest measured experiment (`b2a0166b98de4a3888675a0985c1e5eb`, seed `42`, `16,000` train / `4,000` held-out test, `0` overlapping feature vectors):
    - `logreg`: acc `0.9935`, prec `0.987648`, rec `0.9995`, F1 `0.993539`, ROC-AUC `0.997631`, CM `[[1975, 25], [1, 1999]]`
    - `dtree`: acc `0.9985`, prec `0.999499`, rec `0.9975`, F1 `0.998498`, ROC-AUC `0.999494`, CM `[[1999, 1], [5, 1995]]`
    - `rforest`: acc `0.99975`, prec `1.0`, rec `0.9995`, F1 `0.999750`, ROC-AUC `0.9999965`, CM `[[2000, 0], [1, 1999]]`

## Verification Status

- **Backend:** `cd backend && PYTHONPATH=. .venv/bin/python -m pytest -q` (`5 passed`).
- **Frontend:** `cd frontend && npm run typecheck && npm run lint && npm test && npm run build` (`typecheck` 0 errors, `lint` 8 files passed, Vitest `9/9` passed across 2 test files, Vite production build succeeded).
- **Launcher:** `bash -n start_packetmind.sh` passed; `./start_packetmind.sh 8011` smoke-tested `/api/health` and `/` (`200 OK`).
- **Live Browser QA (`http://127.0.0.1:8010/`):** Verified `0` console errors across 3D scene/controls/DDoS scenario/inspector, Training lab, Model comparison, `RealTrafficViz`, Classify traffic + SVG XAI, Results & reports + `/api/report` download, and responsive widths (`1440x900` and `375x812`). Note: browser UI file-upload for batch CSV paused at the webview upload-approval prompt; batch CSV upload, chunking, and enriched CSV export were verified via backend `pytest` `TestClient`. Playwright is not installed or used.

## Next Priorities & Guardrails

- Evaluate models on an independent capture/day with compatible features and investigate multi-class attack support when labeled data is available.
- Persist batch job history only if needed beyond the current in-memory 20-job cap.
- Never claim universal intrusion detection from the single-capture `BENIGN` vs `DDoS` baseline, and never relabel demo “Suspicious” or the `0.4–0.6` review band as a trained class.
