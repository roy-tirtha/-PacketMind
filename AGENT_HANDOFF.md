# Agent handoff

PacketMind lives at `/Users/someone/Developer/university_projects/ PacketMind` (note the leading space in the directory name). The GitHub remote is `https://github.com/roy-tirtha/-PacketMind.git`.

## Current State

- Read `PROJECT_STATUS.md` for completed visual engineering work and pending backend/ML items.
- **Frontend (`frontend/src/`)**:
  - `data.ts`: Deterministic topology (`devices`, including `Edge gateway` and `Core switch`), five normal & malicious `scenarios`, `computeFlowFeatures()`, `simulateFlowClassification()` (deterministic educational scorer), and `referenceBenchmarkModels` (`provenance: 'synthetic-reference'`).
  - `NetworkScene.tsx`: Three.js WebGL 3D network laboratory with procedural cel/ink-outlined hardware, curved links, classified packet meshes, raycast + projected 2D HTML pill selection, orbit/zoom/reset/top-down/focus/speed/pause controls, and M1 optimizations.
  - `Visualizations.tsx`: Interactive 2D SVG components (`TrafficDistributionViz`, `LearningLabView`, `ClassifySandboxView`, `TrainingLabView`, `ModelComparisonView`, `ReportsProvenanceView`).
  - `App.tsx` & `styles.css`: Full multi-route navigation, Device/Packet Inspector, and responsive layouts verified at `1440×900`, `768×1024`, and `375×812`.
  - All workspace ML routes (`#classify`, `#training`, `#compare`, `#reports`) explicitly distinguish synthetic reference/sandbox visuals from real backend ML measurements (no fake measurements are claimed).
- **Backend (`backend/`)**: Still exposes only `GET /api/health` (`backend/app/main.py`).

## Next Milestone Guidance

1. Research and document a compact, reproducible public labelled flow dataset suitable for M1 8 GB RAM.
2. Implement backend dataset validation, deduplication, leakage-safe train/val/test splitting before scaler/encoder fitting, model training (`LogisticRegression`, `DecisionTreeClassifier`, `RandomForestClassifier`), confusion matrix & ROC evaluation, and artifact provenance serialization.
3. Wire FastAPI endpoints to replace the synthetic reference/sandbox data in `#classify`, `#training`, `#compare`, and `#reports` only when real measured runs complete, preserving the existing demo mode clearly.

## Git & Tooling Notes

- This environment restricts writing `.git` at the root, so Git metadata lives in ignored `.packetmind-git/`. Always run Git commands from the project root using:
  `git --git-dir=.packetmind-git --work-tree=. <command>`
- Before committing/pushing, verify `git status`, inspect diffs for secrets, run `cd frontend && npm run typecheck && npm run lint && npm test && npm run build`, push to `origin main`, and independently verify the remote commit SHA (`git ls-remote origin main`).
- Do not overwrite concurrent changes if another session is active.
