# Evidence
Recovered development logs for ground25, cart27, consistency, integration, arrival20, dynamic flight, ramp31 and offline upgrade. systems.py reported an exam count failure before a subsequent logging change. Repeat on release candidate. Reconstructed saves are not the original device storage.

## v31 local evidence
Chromium with Playwright in isolated profiles. No physical Android or iOS. No Boeing certification.
|Command under tests/|Passed assertions|Scope limits|
|---|---|---|
|node network.js, node readback31.js|256 feed combinations, both engines, motoring gate, pneumatic cutout, 9 accepted and 36 rejected replies|simulation logic and local grammar|
|yoke31.py, touch.py, ramp31.py|hold, continuous movement, release, second contact, slider and wheel, viewport scrolling, dial, repeated taps|emulation only, 320/360/390/412 portrait and landscape across suite|
|mobile22.py, tug22.py, ground22.py|thrust and steering, tow, overspeed, holding point, incomplete reply, blocked takeoff|includes isolated setup|
|systems.py, stations.py, integration.py|power, IRS, engine resume, hydraulic failure, exam, cockpit navigation and clock|retested after panel layout correction and explicit ALT ON in navigation flow|
|cart27.py, ground25.py|external air and GPU, two starts, tow and restart|scenario tests|
|reference28.py, geo29.py, crossing29.py, trim26.py, crew19.py, readiness22.py|CDU edits, mode changes, constraints, trim, invalid CG and stale performance|selected functions only|
|FROM_V301=1 FIELD773=1 TAXI773=1 python tests/upgrade_deck.py|offline old record unchanged, cursor 3, ALPHA and brake reason visible|reconstruction seeded for migration only, not phone data|
[Restored taxi display](docs/v31/taxi773.png)
