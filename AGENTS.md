# PacketMind agent guidance

Preserve the existing 3D hardware models, network controls, animations, navigation, learning diagrams, and visual style. Distinguish simulated traffic, source labels, and trained predictions at all times ("Suspicious" is an illustrative demo state and review band, never a trained class). Do not invent benchmark metrics, fabricate network endpoints, or make general security claims from the single-capture CIC-IDS2017 baseline. Keep raw datasets, uploads, virtual environments, builds, and local model artifacts out of Git. Do not install or use Playwright for this project.

## Mandatory GitHub workflow after each verified implementation milestone

1. Inspect Git status and changed files from the repository root using:
   - `git --git-dir=.packetmind-git --work-tree=. status`
   - `git --git-dir=.packetmind-git --work-tree=. diff`
2. Run applicable frontend and backend checks:
   - `cd frontend && npm run typecheck && npm run lint && npm test && npm run build`
   - `cd backend && PYTHONPATH=. .venv/bin/python -m pytest -q`
   - Inspect changed/untracked files for credentials, secrets, large datasets (`data/raw/`, `data/uploads/`), generated artifacts (`backend/artifacts/`, `frontend/dist/`, `*.joblib`), and ignored files.
3. Stage only intended files (`git --git-dir=.packetmind-git --work-tree=. add <paths>`). Create a descriptive commit with relevant, creatively placed emojis.
4. Push to `origin/main` without force pushing (`git --git-dir=.packetmind-git --work-tree=. push origin main`).
5. Verify local `HEAD` equals `git --git-dir=.packetmind-git --work-tree=. ls-remote origin refs/heads/main` and confirm a clean working tree.
6. If a push fails, investigate non-destructively and report the blocker; a local commit alone is incomplete.

Use the exact workspace path `/Users/someone/Developer/university_projects/ PacketMind` including its leading space. Document actual completed work and limitations in `README.md`, `PROJECT_STATUS.md`, and `AGENT_HANDOFF.md`.
