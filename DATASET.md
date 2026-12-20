# Dataset and Provenance

## Selection and Provenance

PacketMind uses the **Friday afternoon DDoS flow CSV** from the [University of New Brunswick CIC-IDS2017 dataset](https://www.unb.ca/cic/datasets/ids-2017.html). The bounded downloader (`backend/scripts/download_dataset.py`) fetches a [public Hugging Face mirror of this single CSV](https://huggingface.co/datasets/c01dsnap/CIC-IDS2017/blob/main/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv), not the multi-day corpus. The mirror lists its license as “other”; verify redistribution terms with the dataset owners before any external redistribution. Raw CSVs are never committed to Git (`data/raw/` and `data/uploads/` are ignored).

When citing CIC-IDS2017 in academic submissions, cite:
> Sharafaldin, I., Lashkari, A. H., & Ghorbani, A. A. (2018). *Toward Generating a New Intrusion Detection Dataset and Intrusion Traffic Characterization*. ICISSP 2018.

- **Local Path:** `data/raw/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv`
- **File Size:** `77,123,859` bytes (~77 MB decimal)
- **SHA-256:** `6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee`
- **Download Command (from repository root):**
  ```bash
  backend/.venv/bin/python backend/scripts/download_dataset.py
  ```
  The script enforces a `100 MiB` download limit and verifies the SHA-256 digest before placing the file.

---

## Cleaning, Feature Schema, and Leakage Guards

The raw CIC-IDS2017 Friday DDoS CSV contains **225,745 rows** and **79 columns** (`97,718` `BENIGN` and `128,027` `DDoS`). `load_dataset()` in `backend/app/ml.py` applies deterministic validation and cleaning:

1. **Header & Duplicate-Column Handling:** Trims whitespace from headers. The source CSV repeats the excluded `Fwd Header Length` header; PacketMind rejects duplicate names among required/metadata columns while ignoring duplicates in excluded source columns.
2. **Invalid / Negative Removal:** Coerces nonfinite values (`inf`, `-inf`) to missing (`NaN`), rejects any column with `> 20%` missing values, and removes **2 rows** containing negative values in the 8 selected features.
3. **Contradictory Vector Removal:** Removes all **429 rows** whose exact 8-feature vector appears with both `BENIGN` and `DDoS` labels.
4. **Deduplication:** Removes **15,997 duplicate** 8-feature vectors, leaving **209,317 usable unique flows** (`82,153` Normal and `127,164` Malicious).

### Selected Model Features (in exact order)
1. `Flow Duration` (microseconds)
2. `Total Fwd Packets`
3. `Total Backward Packets`
4. `Total Length of Fwd Packets` (bytes)
5. `Total Length of Bwd Packets` (bytes)
6. `Flow IAT Mean` (microseconds)
7. `SYN Flag Count`
8. `ACK Flag Count`

- **Optional Explorer Metadata:** `Destination Port` is retained for **Traffic explorer** and **RealTrafficViz** port breakdown charts, but is **excluded from model training** so classifiers cannot overfit directly to port numbers.
- **Excluded Columns:** All other 69 columns (including packet-rate ratios, window sizes, subflow stats, and the duplicate `Fwd Header Length`) are excluded. Endpoint IP addresses and MAC addresses are not present in this CSV schema.
- **Train-Only Preprocessing:** Median imputation (`SimpleImputer`) and Logistic Regression's `log1p` + `StandardScaler` are fit **only on the training partition**. An explicit hash check verifies **0** overlapping feature vectors between train and test partitions.

---

## Upload and Batch Scoring Limits

| Operation | Endpoint(s) | Row / Size Bounds | Column Requirements |
| --- | --- | --- | --- |
| Training CSV upload | `POST /api/dataset/upload` | `<= 100 MiB`, `<= 500,000` rows, `>= 20` usable rows per class | 8 required features + `Label` (`BENIGN`/`NORMAL`, `DDoS`/`MALICIOUS`); optional `Destination Port` |
| Batch JSON inference | `POST /api/predict/batch` | `1 – 10,000` flows (scored in chunks of `1,000`) | Exact 8 required feature keys |
| Batch CSV inference / Jobs | `POST /api/predict/batch-csv`, `POST /api/predict/batch-csv/jobs` | `1 – 10,000` rows, `<= 10 MiB` (scored in chunks of `1,000`) | 8 required feature headers; **all extra original columns** (e.g., `Destination Port`, `Flow ID`, `Label`) are preserved in preview (first `100` rows) and enriched CSV download |

---

## Measured Baseline & Evaluation Limits

Default experiment configuration (`sample_per_class = 10,000`, `test_size = 0.2`, `seed = 42`) draws 10,000 unique vectors per class and produces a shared `16,000` train / `4,000` held-out test split with `0` overlapping feature vectors:

- **Logistic Regression (`logreg`):** Accuracy `0.9935`, Precision `0.987648`, Recall `0.9995`, F1 `0.993539`, ROC-AUC `0.997631` (`TN=1975, FP=25, FN=1, TP=1999`)
- **Decision Tree (`dtree`):** Accuracy `0.9985`, Precision `0.999499`, Recall `0.9975`, F1 `0.998498`, ROC-AUC `0.999494` (`TN=1999, FP=1, FN=5, TP=1995`)
- **Random Forest (`rforest`):** Accuracy `0.99975`, Precision `1.0`, Recall `0.9995`, F1 `0.999750`, ROC-AUC `0.999997` (`TN=2000, FP=0, FN=1, TP=1999`)

### Critical Scope & Limitation Disclosures
- **Single-Capture Random Split:** Even with exact duplicate removal, flows from a single Friday afternoon capture share attack-tool timing, burst patterns, and background traffic characteristics across train and test.
- **Binary Scope Only:** Models distinguish only `BENIGN` vs `DDoS` from this capture. They must **not** be presented as general intrusion detection, multi-attack classification, or production security validation.
- **Un-calibrated Probabilities & Review Band:** `P(Malicious)` values are raw model estimates (not calibrated risk probabilities), and the `0.4 <= P(Malicious) <= 0.6` **Review recommended** flag is an interface triage cue rather than a third trained class.
- **Local XAI Scope:** Tree feature attributions (`tree_decision_path`) use exact Saabas decision-path decomposition along `tree_.decision_path` rather than interventional TreeSHAP; attributions depend on the model's learned splits within this single-capture feature distribution.
