# Resume
Read AUTOMATION_STATUS.md and hold the exclusive lock. Check git status, git log and fetch origin main ground31. Preserve uncommitted work. Repo https://github.com/kousaikareema93-byte/b737-flight-trainer. Use ground31, fast-forward only. Read MASTER_TASKS.md, PROGRESS.md, BUG_TRACKER.md, TEST_RESULTS.md, REFERENCE_MATRIX.md and CHANGELOG.md before editing.
v32.6 tested locally. Check main and Pages verification. Backup stable-v32.5.
RETRY_CHECK=1 TURN_CHECK=1 WIND_CHECK=1 MULTI_TAXI=1 ROUTE_CHECK=1 ORIGIN=OKKK POS_CHECK=1 UI_COMPLETE=1 UI_CLIMB=1 UI_TAXI=1 DYNAMIC_GROUND=1 SECOND_ROUTE=OJAI python -u tests/public23.py
Set TRAINER_URL=https://kousaikareema93-byte.github.io/b737-flight-trainer/ for Pages. Upgrade via FROM_V325=1 FIELD773=1 TAXI773=1 python tests/upgrade_deck.py and separately FROM_V325=1 FIELD302=1.
Next P0 verify saved recovery at restart with live navigation continuity. ROLL_RETRY=1 on public23 above runs a separate negative scenario terminating after renewed taxi permission. P1 consecutive incompatible VNAV constraints and curved routes. P2 narrow map readability. Preserve all master items.
