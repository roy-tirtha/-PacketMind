# Project status

## Completed

- Existing Three.js hardware laboratory, five animated demo traffic scenarios, camera/device/packet controls, and responsive scientific learning visualizations remain intact. Demo traffic and “Suspicious” review states are clearly separated from trained predictions.
- CIC-IDS2017 Friday DDoS CSV chosen as a bounded, hash-verified 77,123,859-byte input. Validator handles schema/labels, missing and nonfinite values, negatives, conflicting labels, duplicate vectors, and source provenance. Raw data remains outside Git. See [DATASET.md](DATASET.md).
- Three real scikit-learn pipelines: Logistic Regression, Decision Tree, Random Forest. One reproducible stratified split is shared across models; preprocessing fits on training only; exact feature-vector overlap is checked. Serialized local artifacts and experiment manifest reload after restart.
- FastAPI dataset/upload/records, async training/status, models, single and batch JSON/CSV prediction, model metrics, experiment, and report endpoints use typed schemas and limits.
- Frontend training, dataset explorer, manual/sample/CSV classification, measured model comparison (chart, matrix, importance), and report views connect to the API. Educational sandbox remains labelled as illustrative.

## Latest local measured baseline

CIC-IDS2017 Friday DDoS CSV; seed 42; 10,000 vectors per class; 16,000 training and 4,000 held-out rows; 0 exact feature-vector overlap. The latest local experiment is stored only in ignored `backend/artifacts/`. Accuracy / precision / recall / F1: Logistic Regression 0.9935 / 0.987648 / 0.9995 / 0.993539; Decision Tree 0.9985 / 0.999499 / 0.9975 / 0.998498; Random Forest 0.99975 / 1 / 0.9995 / 0.999750. These are same-capture random-row results and do not demonstrate out-of-capture detection.

## Verified this phase

Backend pytest, frontend typecheck/lint/Vitest/build, live HTTP dataset-to-report flow, and Chrome DevTools browser checks across 1440×900, 1280×800, and 1024×700 were run. The live UI displayed actual dataset rows, trained predictions, measured comparison and report provenance; 3D hardware and controls remained present. See final phase handoff for Git and test outcome.

## Remaining

- Independent capture or time-separated evaluation and calibrated probabilities are needed before claims beyond this single-capture DDoS baseline.
- Multiclass attacks, broader uploaded schemas, persistent experiment history, and 3D flow inference would require additional labeled data and a full compatible feature vector.
- Browser packet-mesh click was not retested in this phase because the moving target evaded direct DevTools click; the previous visual milestone tested packet selection.
