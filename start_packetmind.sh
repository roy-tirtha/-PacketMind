#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
PORT="${1:-8000}"
UVICORN_BIN="$ROOT_DIR/backend/.venv/bin/uvicorn"
FRONTEND_DIR="$ROOT_DIR/frontend"
FRONTEND_DIST="$FRONTEND_DIR/dist"
DATASET_CSV="$ROOT_DIR/data/raw/Friday-WorkingHours-Afternoon-DDos.pcap_ISCX.csv"

if [[ ! -x "$UVICORN_BIN" ]]; then
  echo "Error: backend virtual environment or uvicorn not found at:" >&2
  echo "  $UVICORN_BIN" >&2
  echo "" >&2
  echo "Run these setup commands first:" >&2
  echo "  cd \"$ROOT_DIR/backend\"" >&2
  echo "  python3 -m venv .venv" >&2
  echo "  .venv/bin/python -m pip install -r requirements.txt" >&2
  exit 1
fi

if [[ ! -d "$FRONTEND_DIST" ]]; then
  echo "Frontend build not found at \"$FRONTEND_DIST\". Building production bundle..."
  if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
    echo "Error: frontend dependencies are not installed." >&2
    echo "Run these commands first:" >&2
    echo "  cd \"$FRONTEND_DIR\" && npm ci && npm run build" >&2
    exit 1
  fi
  (cd "$FRONTEND_DIR" && npm run build)
fi

if [[ ! -f "$DATASET_CSV" ]]; then
  echo "Note: Pinned CIC-IDS2017 CSV not found at:"
  echo "  $DATASET_CSV"
  echo "To download and SHA-256-verify it (~77 MB), run:"
  echo "  \"$ROOT_DIR/backend/.venv/bin/python\" \"$ROOT_DIR/backend/scripts/download_dataset.py\""
  echo "Starting server anyway; you can also upload a compatible CSV in Training lab."
fi

echo "Starting PacketMind at http://127.0.0.1:${PORT}"
cd "$ROOT_DIR/backend"
exec "$UVICORN_BIN" app.main:app --host 127.0.0.1 --port "$PORT"
