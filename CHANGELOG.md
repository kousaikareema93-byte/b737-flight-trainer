# v31 development
Ground services, air selectors, radio panel, offline readback and cockpit viewport changes staged for verification.

## v31 — flight workspace
- Retain yoke grip during refresh, synchronize wheel and axes, release commands independently of aircraft attitude.
- Display radio acknowledgement across phases, chart fictional ALPHA on ground and ND, provide taxi blockers and phase states, isolate PFD clipping IDs.
- Preserve the existing save namespace and recover the legacy Taxi radio cursor without replaying a transmission.
v31 Pages verified using tests/deployed.py and public23.py. Main 04db500. No change to user flight records during tests.
