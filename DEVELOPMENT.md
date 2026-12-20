# Development

## Setup

Run from the repository root, whose directory name begins with a space:

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/download_dataset.py
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In another terminal: `cd frontend && npm ci && npm run dev`. Vite runs on `http://127.0.0.1:5173` and proxies API calls to FastAPI. For one-port local use, run `npm run build` in `frontend/` and open `http://127.0.0.1:8000` while FastAPI is running. Python 3.9+ and Node 20+ are required. The download is about 77 MB; training and artifact memory/disk costs are bounded by the 20,000-per-class UI/API cap.

## Reproducibility and checks

The default configuration is 10,000 samples per class, 20% held-out, seed 42. Request `POST /api/train` with `{"sample_per_class":10000,"test_size":0.2,"seed":42}` or use the Training lab. Poll `/api/train/status`. Download `/api/report` after completion. The dataset SHA, selected features, split, and model results are in the report. Timing varies across runs and machines.

```bash
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
cd ../backend
PYTHONPATH=. .venv/bin/python -m pytest -q
```

The frontend lint script is a targeted project source check, not ESLint. Backend pytest covers validation, missing labels, duplicate/conflicting vectors, train-only imputation, API routes, model training, inference, serialization/reload, and report export. Browser verification uses Chrome DevTools; Playwright is not installed or required.

## Storage and Git

The original workspace uses ignored `.packetmind-git/` as its Git directory. From the project root use `git --git-dir=.packetmind-git --work-tree=. <command>`. The remote is `https://github.com/roy-tirtha/-PacketMind.git`. `data/raw/`, `data/uploads/`, `backend/artifacts/`, virtual environments, `node_modules/`, and builds are ignored. Follow [AGENTS.md](AGENTS.md) before every milestone commit and push.
