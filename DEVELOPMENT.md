# Development

## Frontend

Run `npm install` and `npm run dev` in `frontend/`. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` before committing frontend changes.

## Backend

Create a virtual environment in `backend/`, install `requirements.txt`, and run `uvicorn app.main:app --reload --port 8000`. Run `PYTHONPATH=. python3 -m pytest` in `backend/`.

## Repository note

The supplied local directory initially contained no files and did not have Git metadata. This environment restricts writing `.git` at the project root. Git metadata for the first milestone is stored in the ignored `.packetmind-git/` directory; use `git --git-dir=.packetmind-git --work-tree=.` from the project root. The GitHub remote is `https://github.com/roy-tirtha/-PacketMind.git`.
