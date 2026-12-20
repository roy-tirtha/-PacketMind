# Agent handoff

Workspace: `/Users/someone/Developer/university_projects/ PacketMind` (leading space). Remote: `https://github.com/roy-tirtha/-PacketMind.git`. Git metadata is in ignored `.packetmind-git/`; run `git --git-dir=.packetmind-git --work-tree=. <command>` at the root. Follow [AGENTS.md](AGENTS.md) for commit, push, and SHA verification.

## Current implementation

The original 3D React/Three.js network laboratory and educational simulations are preserved. `frontend/src/RealML.tsx` adds connected training, explorer, classifier, measured comparison, and reports. `frontend/src/api.ts` holds typed client contracts. `backend/app/ml.py` handles the bounded CIC-IDS2017 dataset, validation, deduplication, leakage checks, three scikit-learn pipelines, model evaluation/artifacts/inference. `backend/app/main.py` and `schemas.py` serve typed API routes; a Vite production build is served from FastAPI. See README for setup and DATASET for provenance and evaluation limits.

Pinned CSV: `data/raw/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv` is ignored by Git. Fetch/verify with `backend/.venv/bin/python backend/scripts/download_dataset.py`. It is 77,123,859 bytes with SHA-256 `6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee`. Local artifacts are ignored under `backend/artifacts/`. A seed-42, 10,000-per-class real experiment completed; 16,000/4,000 train/test, no exact vector overlap. Inspect `/api/experiments/latest` for exact metrics and latest experiment ID. Timing values vary.

## Verification and next work

Run `cd frontend && npm run typecheck && npm run lint && npm test && npm run build`; `cd backend && PYTHONPATH=. .venv/bin/python -m pytest -q`. Start `cd backend && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000`. The API is documented at `/docs`. Browser checks in this phase used Chrome DevTools, not Playwright. Browser verified actual dataset browsing, selected-row classification, measured metrics/matrix interactions, report details, and 3D network appearance/control at desktop and laptop widths.

Next research priority: evaluate on a held-out capture/day with compatible features and inspect attack-generalization. Current high scores are limited to one Friday DDoS capture. Multiclass labels and independent validation are still open. Do not relabel demo “Suspicious” as a trained class or present same-capture metrics as production accuracy.
