# PacketMind Academic Project Report Assets

This directory contains the public documentation assets for the B.Tech CSE Artificial Intelligence and Machine Learning project report (**Network Traffic Classification Using Machine Learning**).

## Contents

- `PacketMind_Public_Project_Report.docx` and `PacketMind_Public_Project_Report.pdf` — Concise `15`-page publicly shareable, enrollment-redacted report deliverables (`6` preliminary pages + `9` main/reference pages across Chapters 1–7 and References) formatted to A4, Times New Roman, 1.5 line spacing, 1.5-inch left / 1.0-inch right-top-bottom margins, bottom-centered page numbers, and native Word headings/TOC/captions.
- `assets/composites/` — High-resolution readable composite plates combining the key `1440 × 900` UI screenshots and verified ML evaluation charts (`plate_6_1_core_ui_overview.png`, `plate_6_2_xai_and_batch.png`, `plate_6_3_roc_and_importance.png`).
- `assets/diagrams/` — Seven 300-DPI architectural, DFD (Level 0 & Level 1), UML Use Case, ML Training Pipeline, Single-Flow XAI, and Chunked Batch CSV workflow diagrams.
- `assets/charts/` — Six 300-DPI evaluation charts generated directly from the pinned CIC-IDS2017 CSV and saved experiment manifest `b2a0166b98de4a3888675a0985c1e5eb` (dataset cleaning/partition balance, accuracy & timing, multi-metric comparison, confusion matrices, measured ROC curves, and normalized global feature importances).
- `assets/screenshots/` — Eleven genuine `1440 × 900` screenshots captured from the live PacketMind application serving on localhost.

> **Privacy Note:** The unredacted university submission files (`PacketMind_Final_Project_Report.docx` and `PacketMind_Final_Project_Report.pdf`) contain student enrollment numbers and are excluded from Git via `.gitignore` so they remain local only.

## Verified Experiment Reference

- **Dataset:** CIC-IDS2017 Friday Afternoon DDoS (`Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv`, SHA-256 `6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee`, `225,745` raw -> `209,317` usable unique flows).
- **Split:** `16,000` train / `4,000` held-out test (`seed = 42`, `0` overlapping feature vectors, train-only preprocessing).
- **Models (`b2a0166b98de4a3888675a0985c1e5eb`):**
  - Logistic Regression: `99.350%` accuracy, `0.993539` F1, `0.997631` ROC-AUC
  - Decision Tree: `99.850%` accuracy, `0.998498` F1, `0.999494` ROC-AUC
  - Random Forest: `99.975%` accuracy, `0.999750` F1, `0.9999965` ROC-AUC (`TN=2000, FP=0, FN=1, TP=1999`)
- **Scope Boundary:** Binary `BENIGN` vs `DDoS` benchmark on a single capture only; not validated as a universal or production intrusion detection system.
