# Defects
- P0 Wheel binding uses first two inputs and primary pointer only. Lost capture renders all controls. Range changes lack wheel synchronization.
- P0 Radio index advances before the next phase, hiding the taxi instruction. Ground chart separate from ND. READY booleans hide both progress and blockers.
- P0 Prior GPU switch conflated cable and bus. No crew check. Partial v31 changes need combined checks. Verify saved flights without cable metadata.
- P0 Radio STBY empty, 21px letter spacing hides digit four, full rerender discards viewport. Retest repeated taps.
- P1 Air selector duplication, readback rigidity, limited simulated procedures. Audit remaining systems per MASTER_ISSUE_TRACKER.md.
