"""Download the pinned 77 MB CIC-IDS2017 Friday DDoS CSV mirror."""

from __future__ import annotations

import hashlib
import sys
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]
DESTINATION = ROOT / "data/raw/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv"
URL = "https://huggingface.co/datasets/c01dsnap/CIC-IDS2017/resolve/main/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv?download=true"
EXPECTED_SHA256 = "6ff1580f5f81c0ae28a26f7631721018577f5f7c5e0feac28b795fcfe7b411ee"
MAX_BYTES = 100 * 1024 * 1024


def digest(path: Path) -> str:
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()


def main() -> None:
    if DESTINATION.exists() and digest(DESTINATION) == EXPECTED_SHA256:
        print(f"Verified existing dataset: {DESTINATION}")
        return
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    temporary = DESTINATION.with_suffix(".part")
    total = 0
    try:
        with urlopen(URL, timeout=60) as response, temporary.open("wb") as output:
            while chunk := response.read(1024 * 1024):
                total += len(chunk)
                if total > MAX_BYTES:
                    raise RuntimeError("Download exceeded the 100 MiB dataset limit.")
                output.write(chunk)
        if digest(temporary) != EXPECTED_SHA256:
            raise RuntimeError("Downloaded CSV hash does not match the published mirror hash.")
        temporary.replace(DESTINATION)
        print(f"Downloaded and verified {total:,} bytes to {DESTINATION}")
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print(f"Dataset download failed: {error}", file=sys.stderr)
        raise SystemExit(1)
