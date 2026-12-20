# Architecture

PacketMind has a Vite/React/TypeScript frontend and a small FastAPI backend. The frontend currently runs independently with deterministic demonstration traffic in `frontend/src/data.ts`. The SVG topology renders those flows; selection, scenario changes, playback, and view controls are local UI state. The traffic explorer reads the same scenario data.

The backend currently exposes only `GET /api/health`. The next implementation milestone will add a dataset contract and scikit-learn training pipeline. It will split data before fitting preprocessing, preserve dataset provenance, and return measured evaluation values only after a successful run. No inference API or model artifact exists yet.

SVG was chosen for this topology because labels, hit targets, keyboard access, and low-power rendering are clearer in 2D. The scene supports view rotation and zoom without requiring WebGL.
