# Resume
Read AUTOMATION_STATUS.md and hold the exclusive lock. Check git status, git log and fetch origin main ground31. Preserve uncommitted work. Repo https://github.com/kousaikareema93-byte/b737-flight-trainer. Use ground31, fast-forward only. Read MASTER_TASKS.md, PROGRESS.md, BUG_TRACKER.md, TEST_RESULTS.md, REFERENCE_MATRIX.md and CHANGELOG.md before editing.
v32.7 main 7a7db2f verified on Pages, rollback stable-v32.6. Repeat FLY_TURNS and RESTART_ROLL on Pages before next runtime.
RETRY_CHECK=1 TURN_CHECK=1 WIND_CHECK=1 MULTI_TAXI=1 ROUTE_CHECK=1 ORIGIN=OKKK POS_CHECK=1 UI_COMPLETE=1 UI_CLIMB=1 UI_TAXI=1 DYNAMIC_GROUND=1 SECOND_ROUTE=OJAI python -u tests/public23.py
Set TRAINER_URL=https://kousaikareema93-byte.github.io/b737-flight-trainer/ for Pages. Upgrade via FROM_V326=1 FIELD773=1 TAXI773=1 python tests/upgrade_deck.py and separately FROM_V326=1 FIELD302=1.
Published Chromium baseline (regular flight). Prefix OFFLINE_ROLL=1 ROLL_RETRY=1 for the separate protected stop scenario or TURN_ROUTE=1 for synthetic multi-turn programming. Do not combine those modes.
TRAINER_URL=https://kousaikareema93-byte.github.io/b737-flight-trainer/ WIND_CHECK=1 MULTI_TAXI=1 ROUTE_CHECK=1 ORIGIN=OKKK POS_CHECK=1 UI_COMPLETE=1 UI_CLIMB=1 UI_TAXI=1 DYNAMIC_GROUND=1 SECOND_ROUTE=OJAI python -u tests/public23.py
Prefix RESTART_ROLL=1 OFFLINE_ROLL=1 ROLL_RETRY=1 for cold browser restart. Separately prefix FLY_TURNS=1 for full synthetic multi-turn flight (includes a new navigation plan via EFB and CDU). Run with TRAINER_URL unset locally.
Next P0 retain offline restart coverage. P1 test constrained and late turns near final, high crosswinds and go-around transitions. P2 landscape legibility of final approach, non-duplicated guidance. Remaining master tasks stay open.
