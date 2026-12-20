# Dataset and provenance

## Selection and usage

PacketMind uses the **Friday afternoon DDoS flow CSV** from the [University of New Brunswick CIC-IDS2017 dataset](https://www.unb.ca/cic/datasets/ids-2017.html). The official page describes the capture, labeled flow CSVs, attack schedule, and research citation. The bounded download script fetches a [public Hugging Face copy of this one CSV](https://huggingface.co/datasets/c01dsnap/CIC-IDS2017/blob/main/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv), not the multi-day corpus. The mirror marks its license “other”; verify any redistribution rights with the dataset owner. Raw data is never committed here. Cite Sharafaldin, Lashkari, and Ghorbani, “Toward Generating a New Intrusion Detection Dataset and Intrusion Traffic Characterization,” ICISSP 2018 when using CIC-IDS2017 in academic work.

The pinned CSV is **77,123,859 bytes** (about 77 MB decimal), SHA-256 `6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee`. Download with `backend/.venv/bin/python backend/scripts/download_dataset.py` from the project root. The script refuses downloads over 100 MiB and verifies the digest before replacing the local file. `data/raw/` and `data/uploads/` are ignored by Git.

## Validated local file

The downloaded CSV has 225,745 raw flow rows and 79 columns: 97,718 `BENIGN` and 128,027 `DDoS`. The validator removes 2 rows with negative selected features, then all 429 rows whose identical eight-feature vector has contradictory labels, then 15,997 duplicate feature vectors. This leaves **209,317 usable flows**: 82,153 Normal and 127,164 Malicious. Duplicate counts are measured after conflict removal. Exact counts are exposed at `/api/dataset` and recorded in every experiment manifest.

The model uses these numeric CICFlowMeter columns, in this order:

1. `Flow Duration` (microseconds)
2. `Total Fwd Packets`
3. `Total Backward Packets`
4. `Total Length of Fwd Packets` (bytes)
5. `Total Length of Bwd Packets` (bytes)
6. `Flow IAT Mean` (microseconds)
7. `SYN Flag Count`
8. `ACK Flag Count`

`Destination Port` is displayed as explorer metadata but excluded from training. All other CSV columns are excluded from this baseline, including addresses, IDs, and potentially capture-specific fields. Selected nonfinite values become missing; a column with over 20% missing values is rejected. Imputation and logistic scaling are fit **only on the training partition**. Duplicate and contradictory vectors are removed before stratified sampling and splitting, and an exact feature-vector overlap guard checks both partitions.

The source CSV repeats the excluded `Fwd Header Length` header. The loader rejects duplicate names among selected feature, label, and metadata columns while ignoring duplicate names in excluded source columns.

Uploads are limited to 100 MiB and 500,000 rows, require the eight feature columns plus `Label`, and must have at least 20 usable examples per class. Accepted labels are `BENIGN`/`NORMAL` and `DDoS`/`MALICIOUS`. This baseline does not use other CIC-IDS2017 attack classes. Batch inference CSVs require exactly the eight feature headers, 1–100 rows, and at most 1 MiB.

## Evaluation limits

Default training samples at most 10,000 unique vectors per class using seed 42, then makes the same stratified 80/20 split for all three models. The 4,000 test rows are held out from all fitting. Exact duplicate-vector exclusion is useful but does not remove correlated flows or traffic from the same attack campaign. This is a **single capture random-row evaluation**, not a cross-day or cross-network validation. Probability estimates are model outputs, not calibrated security risk. The 0.4–0.6 “review suggested” range is an interface cue, not a third class or measured detection guarantee.
