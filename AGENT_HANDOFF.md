# Agent handoff

PacketMind lives at `/Users/someone/Developer/university_projects/ PacketMind` (leading space in the directory name). The exact remote repository is `https://github.com/roy-tirtha/-PacketMind.git`. The first milestone starts from an empty local and remote repository.

Read `PROJECT_STATUS.md` for completed and pending work. Frontend traffic records are in `frontend/src/data.ts` and are explicitly demonstration data. `NetworkScene.tsx` is an SVG interaction surface. `App.tsx` contains navigation, the explorer, the learning walkthrough, and honest planned states for ML sections. The backend currently has only a health endpoint.

Next: research a small, public, reproducible labelled flow dataset and its usage terms; implement a leakage-safe scikit-learn pipeline and API; connect the UI to real experiment results. Keep demo data distinct from uploaded data and trained predictions. Maintain the first milestone's interactions and visual quality. Before every meaningful milestone, run checks, inspect staged files and secrets, commit with a descriptive emoji, push, and verify the remote SHA.

This environment restricts writing `.git` at the root, so Git metadata is kept in ignored `.packetmind-git/`. Run Git commands from the project root as `git --git-dir=.packetmind-git --work-tree=. <command>`.

The shell cannot currently reach the npm registry or bind a local port. Frontend validation used links to an existing local dependency installation in ignored `frontend/node_modules/`. Run a fresh `npm install` and browser smoke test when network and local port access are available. FastAPI is not installed in this shell; only backend syntax was checked.

The first Git push failed on DNS resolution of `github.com`. The local milestone commit is ready; retry `GIT_DIR=.packetmind-git GIT_WORK_TREE=. git push -u origin main` and independently compare the remote head SHA before claiming publication.
