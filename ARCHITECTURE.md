# Architecture

PacketMind is one Vite/React/TypeScript frontend and one FastAPI/scikit-learn backend. Production-style local use serves the Vite build from FastAPI; Vite development mode proxies `/api` to port 8000. No database, cloud service, or remote inference is required.

## Data and model path

`backend/scripts/download_dataset.py` fetches one pinned CIC-IDS2017 Friday DDoS CSV with SHA-256 verification. `backend/app/ml.py` validates schema, labels, size, and numeric values, removes conflicting and duplicate feature vectors, and exposes usable rows for the explorer. It samples per class using a fixed seed and creates one stratified train/test split. Scikit-learn pipelines fit median imputation on train rows; logistic regression additionally fits `log1p` and standard scaling. Decision Tree and Random Forest use bounded depths and tree counts. Models share the test partition. The worker computes measured metrics, confusion matrices, ROC-AUC, times, and feature importance; it stores joblib artifacts and a JSON manifest under ignored `backend/artifacts/`.

`backend/app/main.py` exposes dataset inspection/upload, background training/status, model availability, latest experiment and metrics, JSON and CSV inference, and JSON report export. `backend/app/schemas.py` defines typed request/response contracts; `frontend/src/api.ts` mirrors them. A single background training worker keeps the API responsive. Upload and inference limits protect the 8 GB target machine.

## Frontend boundaries

`frontend/src/NetworkScene.tsx` is the existing interactive Three.js educational topology. Its moving packets and five scenarios remain simulated. `frontend/src/Visualizations.tsx` contains illustrative learning diagrams and the deterministic sandbox. `frontend/src/RealML.tsx` connects training, real dataset explorer, classification, measured comparison, and reports to the API. `frontend/src/App.tsx` routes between these views. Source labels, demo states, and model predictions are marked separately; the 3D demo lacks the complete directional flow feature vector needed for direct inference.

## Limitations

Only binary normal versus DDoS classification is implemented. The current evaluation is a random holdout from a single capture, not independent network validation. Uploaded datasets must conform to the eight-feature schema and supported labels. Joblib artifacts are local code-bearing files and should only be loaded from a trusted local workspace. See [DATASET.md](DATASET.md) for provenance and evaluation scope.
