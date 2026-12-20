# PacketMind

**Network Traffic Classification Using Machine Learning** — a local university AIML laboratory with a real CIC-IDS2017 binary baseline and an interactive educational network scene.

The 3D network topology, moving packets, and learning simulations use **illustrative demo traffic**. The dataset explorer displays validated source rows. Classification, comparison, and reports show **trained-model outputs** only after a successful local experiment. “Suspicious” in the demo is a review state, not a trained class.

## Requirements

Apple Silicon M1 with 8 GB RAM is supported. Install Node.js 20+, npm, and Python 3.9+. The project uses free open-source React, Three.js, FastAPI, pandas, and scikit-learn. No account or cloud service is needed to run it.

## Install and run

The workspace directory starts with a space; quote its path when entering it. From the repository root:

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/download_dataset.py
cd ../frontend
npm ci
npm run build
cd ../backend
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000`. FastAPI serves the built frontend and `/api` on one origin. For frontend development, use `cd frontend && npm run dev` in a second terminal; Vite proxies `/api` to port 8000. The 77 MB CSV is downloaded only when the script is run, verified by SHA-256, and ignored by Git.

## Run an experiment

1. Open **Training lab**. The pinned CIC-IDS2017 Friday DDoS CSV appears automatically when downloaded; a compatible CSV can also be uploaded.
2. Choose samples per class (default 10,000), test fraction (default 20%), and seed (default 42). Select **Train and evaluate all three models** and wait for completion.
3. Inspect measured metrics and confusion matrices in **Model comparison**. Open **Traffic explorer** for validated source rows; send a row to **Classify traffic**, or enter eight features manually. Batch CSV prediction supports up to 100 rows.
4. Open **Results & reports** and download the JSON experiment manifest. It records the dataset hash, split, feature schema, model settings, metrics, and limitations.

Training results and model artifacts stay in ignored `backend/artifacts/`. They reload on backend restart. Training is bounded and runs in a background worker so API requests remain responsive. The binary target is **BENIGN/NORMAL versus DDoS/MALICIOUS**. Uploaded CSVs need both classes and the eight documented feature headers; see [DATASET.md](DATASET.md).

## Verification

```bash
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
cd ../backend
PYTHONPATH=. .venv/bin/python -m pytest -q
```

For the local HTTP workflow, start FastAPI and open `/api/health`, `/api/dataset`, `/api/train/status`, and `/api/experiments/latest`. API contracts are in `backend/app/schemas.py`; route details are at `/docs`.

## Interpretation

The measured benchmark uses a random held-out sample from **one Friday DDoS capture**. Similar capture conditions can appear in both partitions, so its high scores do not prove performance on a different network, future campaign, or other attack type. Dataset sample predictions may include rows used for training; use held-out evaluation for performance claims. This is an educational research baseline, not a security product.

See [PROJECT_STATUS.md](PROJECT_STATUS.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [DEVELOPMENT.md](DEVELOPMENT.md) for scope and implementation details.
