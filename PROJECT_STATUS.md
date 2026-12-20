# Project status

## Interactive Visual Engineering Milestone

- **3D Network Laboratory (`frontend/src/NetworkScene.tsx`)**: Upgraded from 2D SVG to an interactive Three.js WebGL hardware laboratory featuring procedural cel/ink-outlined 3D models for Router (`Edge gateway`), Layer-2 Switch (`Core switch`), Servers (`Web server`, `DNS resolver`), Workstation (`Analyst laptop`), IoT Sensor (`Sensor array`), and WAN Cloud (`Public network`).
- **3D Interactions & Controls**: Implemented drag-to-orbit, scroll/button zoom, hover highlighting, click-to-inspect (both 3D raycasting and projected 2D callout pills), camera reset, top-down/isometric view toggle, turntable auto-rotate, focus-selected zoom, speed slider (`0.25x`–`2.5x`), pause/resume (actually freezes packet animation), traffic classification filter pills (`All` / `Normal` / `Suspicious` / `Malicious`), and five reproducible scenarios (`Campus morning`, `Service traffic`, `Sensor burst`, `Port scan & exfil`, `DDoS SYN flood`).
- **M1 / Memory Optimizations**: Adaptive DPR (`<= 1.75`), zero React re-renders during `requestAnimationFrame`, baked soft contact shadows, automatic pause when hidden or off-screen, `prefers-reduced-motion` support, and full geometry/material/renderer disposal on unmount.
- **Interactive 2D Visualizations (`frontend/src/Visualizations.tsx`)**:
  - Traffic Explorer (`#explorer`): Interactive classification donut + protocol distribution bars (Flow count vs. Byte volume toggle, click-to-filter) and derived flow telemetry.
  - Learning Lab (`#learn`): 5-stage synchronized pipeline walkthrough with interactive flow grouping, safe vs. leaky split comparison, live feature-extraction bars, model family diagrams, and confusion quadrants.
  - Classify Sandbox (`#classify`): Interactive feature sliders and scenario presets driving a deterministic educational scorer with live SVG feature contribution bars.
  - Training Lab (`#training`): Interactive dataset split/class-balance simulator and clickable 6-stage pipeline DAG.
  - Model Comparison (`#compare`): Synthetic reference grouped metric chart and interactive clickable Confusion Matrix (`TN`, `FP`, `FN`, `TP`), explicitly marked as not measured.
  - Results & Reports (`#reports`): Interactive ROC threshold slider and immutable experiment provenance manifest preview.
- **Verification**:
  - Fresh `npm install` completed with self-contained `frontend/node_modules` and `frontend/package-lock.json` (`three` + `@types/three`).
  - `npm run typecheck`, `npm run lint` (5 source files), `npm test` (7/7 tests passing across `tests/data.test.ts` and `tests/render.test.tsx`), and `npm run build` passed.
  - `python3 -m py_compile backend/app/main.py backend/tests/test_health.py` passed.
  - Live browser verification on `http://127.0.0.1:4173/` across `1440×900`, `768×1024`, and `375×812` confirmed 0 console/page errors, working 3D orbit/zoom/pause/selection/filtering, working 2D visualizations, and clean responsive layouts.

## Pending

- Research and select a real public labelled network flow dataset (including usage terms and Apple Silicon M1 8 GB memory fit).
- Implement backend schema validation, deduplication, leakage-safe preprocessing/splitting, scikit-learn training (`LogisticRegression`, `DecisionTreeClassifier`, `RandomForestClassifier`), evaluation, and model serialization.
- Connect `#classify`, `#training`, `#compare`, and `#reports` to real measured FastAPI backend endpoints and uploaded datasets while keeping synthetic demo/sandbox data clearly separated.
- Minor cosmetic note: on macOS WebKit/Chromium, the native `<select>` caret can appear alongside the custom chevron icon inside `.scenario-picker`.
