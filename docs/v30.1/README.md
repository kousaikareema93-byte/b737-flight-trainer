# v30.1 · Engine-start simulation

Baseline c79a0ef retained on stable-v30. This patch also addresses the v29 defect. No changes to storage keys or pilot entries.

## Simulation contract

Before taxi the dynamic panel's SYSTEMS button runs or pauses systems pulses without starting the movement integrator. The separate tow exercise can still move the aircraft on systems pulses. A starter remains a clock consumer while waiting for the lever. Manual steps remain available when paused.

In the classroom model an open starter accelerates the rotor using available duct capacity. The lever and coach share a gate checking the starter, electrical supply, air, fuel, N1 rotation and N2. The simulated normal threshold is 25% N2. For limited air the simulation requires a plateau at or above 20% for five unchanged pulses. A pulse is an accelerated teaching increment. The model uses two synthetic motoring ceilings (27 and 22), not measured CFM56 curves. At IDLE fuel and ignition start. Light-off precedes acceleration, then starter cutout at simulated 56% releases the duct load before RUN. During stabilization the starter switch indication and ignition are off. Faults are exercises, not a QRH.

The supplied D6-27370-TBC excerpts cover navigation. NP.20.26–27 and the applicable engine chapter 7 for the intended 737-800 configuration are still required for independent verification. No FCOM conformity claim. Do not use these thresholds, timings, fault responses or indications for aircraft operation.

## Evidence

Interactive 390 × 844 Chromium touch session from a fresh flight using cockpit controls, with GPU power and APU bleed. The pilot controls were tapped through Playwright, without engine-state injection.

[Engine 2 motoring](motor2.png) · [Engine 1 motoring with 2 running](motor1.png) · [Cutout before idle](cutout1.png) · [Both running](both.png)

- tests/network.js checks both engine channels, rejection and admission at the same legacy step, air loss, reduced-air plateau and starter unloading. Old saved steps are read lazily.
- tests/integration.py checks engine 1, reload in motoring and pre-taxi SYSTEMS pause without motion.
- tests/arrival20.py checks engine 2 and offline resume. tests/cart27.py covers ground air, failures and sequential starts. tests/ground25.py covers tow and restart.
- tests/public23.py uses a fresh mobile profile and visible controls for both starts and the procedural flight. tests/flight.py includes separate fixture-based regression checks.
- tests/upgrade_deck.py with FIELD773=1 and FROM_V29=1 or FROM_V30=1 checks offline upgrades using reconstructed VAW773 records. The original phone save was unavailable.
