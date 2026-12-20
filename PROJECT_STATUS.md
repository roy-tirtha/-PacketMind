# Project Status

## Completed

- **3D Hardware Laboratory & Educational Scope Preserved:** Existing Three.js hardware models, five animated traffic scenarios, camera/device/packet controls, and learning diagrams remain intact. Simulated demo traffic, validated source labels, and trained-model predictions are explicitly separated; “Suspicious” remains an illustrative demo state and `0.4 <= P(Malicious) <= 0.6` review cue, never a trained class.
- **Validated CIC-IDS2017 Dataset Pipeline:** Bounded, SHA-256-verified `77,123,859`-byte Friday afternoon DDoS CSV (`225,745` raw rows -> `209,317` usable unique flows: `82,153` Normal, `127,164` Malicious after removing `2` negative-feature rows, `429` conflicting-label rows, and `15,997` duplicate 8-feature vectors). Raw datasets and uploads stay outside Git. See [DATASET.md](DATASET.md).
- **Three Bounded Scikit-Learn Models & Reproducible Artifacts:** Logistic Regression (`logreg`), Decision Tree (`dtree`), and Random Forest (`rforest`) share one deduplicated, stratified split with train-only preprocessing and a zero-overlap leakage guard. Models and JSON manifests persist under ignored `backend/artifacts/` and reload on restart.
- **Explainable AI (XAI):**
  - Backend `_explain_batch` (`backend/app/ml.py`) computes exact `linear_log_odds` attribution (`coef * z` + intercept) for Logistic Regression and exact Saabas `tree_decision_path` decomposition along `tree_.decision_path` for Decision Tree and Random Forest (averaged across 64 trees), explicitly documented as local decision-path decomposition rather than interventional TreeSHAP.
  - Exposed via `POST /api/predict` (default `include_explanation=True`) and on-demand `POST /api/explain`.
  - Frontend `FeatureAttributionChart` (`frontend/src/RealTrafficViz.tsx`) renders an interactive SVG diverging bar chart (`← TOWARD NORMAL` vs `TOWARD MALICIOUS →`) with hover/click/keyboard row inspection, `Base → Output` progression, plain-language summary, and method note.
- **Real Classified Traffic Visualization (`frontend/src/RealTrafficViz.tsx`):**
  - Interactive 6-axis feature-space scatter plot (`Log1p` / `Linear` scale toggle, `1x–12x` zoom, drag pan, reset, `All` / `Normal` / `Malicious` / `Review` filters, and source-vs-model mismatch rings).
  - Interactive **Port → Classification Breakdown** SVG (top destination ports with click-to-filter support) and selectable flow inspector with on-demand `/api/explain` attribution.
  - Explicit honesty note: endpoint IPs and MAC metadata are absent from the 8-feature CSV, so PacketMind visualizes feature-space and destination-port relationships without inventing network endpoints.
- **Scalable Chunked Batch Classification:**
  - Raised batch limits to `MAX_BATCH = 10,000` flows and `MAX_BATCH_CSV_BYTES = 10 MiB` (`CHUNK_SIZE = 1,000`) across `POST /api/predict/batch`, `POST /api/predict/batch-csv`, and asynchronous background jobs (`POST /api/predict/batch-csv/jobs`, `GET /api/predict/batch-csv/jobs/{job_id}`, `GET /api/predict/batch-csv/jobs/{job_id}/download`).
  - Preserves all original input columns (e.g., `Destination Port`, `Flow ID`, `Label`) in both the 100-row UI preview and downloadable enriched CSV (`packetmind-predictions-*.csv`), with live polling progress, summary cards, optional feature-space preview toggle, and cached on-demand row explanation.
- **University Submission Launcher & Documentation:** Added executable [`start_packetmind.sh`](start_packetmind.sh) (safely quoting the leading-space workspace path, checking `backend/.venv/bin/uvicorn`, building `frontend/dist` if missing, checking the raw CSV, and starting uvicorn on `127.0.0.1:${1:-8000}`). Updated [README.md](README.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DATASET.md](DATASET.md), and [AGENTS.md](AGENTS.md) (persisting the Mandatory GitHub workflow).
- **Academic B.Tech Project Report & Verified Assets (`docs/academic-report/`):** Generated submission-ready A4 Times New Roman report (`56` total pages: `10` preliminary pages + `41` main report pages across Chapters 1–7 + `5` pages of references and appendices), verified 300-DPI system/DFD/UML/workflow diagrams, verified ML evaluation charts (including ROC curves computed from saved `.joblib` models), and `11` genuine `1440 × 900` live application screenshots (including a live `1,500`-row batch CSV run). Kept unredacted `PacketMind_Final_Project_Report.docx/.pdf` local-only via `.gitignore` and published enrollment-redacted `PacketMind_Public_Project_Report.docx/.pdf` + non-personal visual assets.

## Latest Local Measured Baseline

- **Experiment ID:** `b2a0166b98de4a3888675a0985c1e5eb` (stored locally in ignored `backend/artifacts/`)
- **Config & Split:** CIC-IDS2017 Friday DDoS CSV; `sample_per_class = 10,000`, `test_size = 0.2`, `seed = 42`; `16,000` training rows (`8,000` Normal / `8,000` Malicious) and `4,000` held-out test rows (`2,000` Normal / `2,000` Malicious); `0` overlapping feature vectors; train-only preprocessing.
- **Logistic Regression (`logreg`):** accuracy `0.9935`, precision `0.987648`, recall `0.9995`, F1 `0.993539`, ROC-AUC `0.997631`, confusion matrix `[[1975, 25], [1, 1999]]`.
- **Decision Tree (`dtree`):** accuracy `0.9985`, precision `0.999499`, recall `0.9975`, F1 `0.998498`, ROC-AUC `0.999494`, confusion matrix `[[1999, 1], [5, 1995]]`.
- **Random Forest (`rforest`):** accuracy `0.99975`, precision `1.0`, recall `0.9995`, F1 `0.999750`, ROC-AUC `0.9999965`, confusion matrix `[[2000, 0], [1, 1999]]`.

## Verification Summary

- **Backend pytest:** `PYTHONPATH=. .venv/bin/python -m pytest -q` passed (`5 passed`), covering XAI attribution math/additivity, `POST /api/explain`, `10,000`-row batch scoring, and `2,500`-row chunked batch CSV background job completion with preserved original columns in preview and CSV download.
- **Frontend checks:** `npm run typecheck`, `npm run lint` (8 source files), `npm test` (9/9 tests across `data.test.ts` and `render.test.tsx`), and `npm run build` all passed.
- **Launcher smoke test:** `bash -n start_packetmind.sh` passed and `./start_packetmind.sh 8011` served `/api/health` (`200`) and `/` (`200`) cleanly.
- **Live browser QA (`http://127.0.0.1:8010/`):** Verified `0` console errors, 3D hardware/controls/pause/resume/DDoS scenario/inspector, Training lab, Model comparison across all 3 models and confusion matrix cells, `RealTrafficViz` (model switch, axis/scale, filters, zoom/pan, port filter, scatter node click + XAI), Classify traffic across all 3 models + SVG XAI label spacing, Results & reports + `/api/report` download, and responsive layouts at `1440x900` and `375x812`. Browser UI file-upload for batch CSV paused at the webview upload-approval prompt; batch CSV upload, chunking, and enriched CSV export were verified via backend `pytest` `TestClient`.

## Remaining Limitations

- **Single-Capture Scope:** The baseline evaluates a random held-out split from **one Friday DDoS capture** (`BENIGN` vs `DDoS` only). These metrics do not validate universal threat detection, other attack classes, or independent network deployments.
- **In-Memory Batch Jobs & Uncalibrated Probabilities:** Batch CSV job state (`MAX_BATCH_JOBS = 20`) resets on backend restart, probabilities are raw model outputs rather than calibrated risk scores, and 3D demo flows remain illustrative.
