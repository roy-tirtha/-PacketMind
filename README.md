# PacketMind

**Network Traffic Classification Using Machine Learning** — a university AIML project in development.

The first milestone is an interactive frontend foundation. It provides a network topology with selectable devices and packets, three deterministic traffic scenarios, playback and view controls, a filterable traffic explorer, and a visual explanation of the planned classification pipeline. All displayed traffic is **illustrative demo data**. There is no trained model or classification result yet.

## Run locally

Requirements: Node.js 20 or newer, npm, and Python 3.9 or newer.

```bash
cd frontend
npm install
npm run dev
```

Open the address printed by Vite (normally `http://127.0.0.1:5173`).

The API foundation has a health endpoint:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Visit `http://127.0.0.1:8000/api/health`.

## Checks

```bash
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
```

Backend: `cd backend && PYTHONPATH=. python3 -m pytest` after installing requirements.

## Scope and data integrity

The example IP addresses use the reserved documentation range. Demo categories are hand-authored labels, not model predictions or security findings. The classification, training, comparison, and reporting pages describe future workflows without invented metrics. See [PROJECT_STATUS.md](PROJECT_STATUS.md) for current status.
