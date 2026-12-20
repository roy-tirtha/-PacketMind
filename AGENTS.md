# PacketMind agent guidance

Preserve the existing 3D hardware models, network controls, animations, navigation, learning diagrams, and visual style. Distinguish simulated traffic, source labels, and trained predictions. Do not invent benchmark metrics or make general security claims from the single-capture baseline. Keep raw datasets and local model artifacts out of Git. Do not install or use Playwright for this project.

## Mandatory GitHub workflow after each verified implementation milestone

1. Inspect Git status and changed files using `git --git-dir=.packetmind-git --work-tree=. status` and `diff` from the repository root.
2. Run applicable frontend and backend checks and inspect for credentials, large datasets, generated artifacts, and ignored files.
3. Stage only intended files. Create a descriptive commit with relevant, creatively placed emojis.
4. Push to `origin/main` without force pushing.
5. Verify local HEAD equals `git ls-remote origin refs/heads/main` and confirm a clean working tree.
6. If a push fails, investigate non-destructively and report the blocker; a local commit alone is incomplete.

Use the exact workspace path `/Users/someone/Developer/university_projects/ PacketMind` including its leading space. Document actual completed work and limitations in README, PROJECT_STATUS, and AGENT_HANDOFF.
