# v31 development
Ground services, air selectors, radio panel, offline readback and cockpit viewport changes staged for verification.

## v31 — flight workspace
- Retain yoke grip during refresh, synchronize wheel and axes, release commands independently of aircraft attitude.
- Display radio acknowledgement across phases, chart fictional ALPHA on ground and ND, provide taxi blockers and phase states, isolate PFD clipping IDs.
- Preserve the existing save namespace and recover the legacy Taxi radio cursor without replaying a transmission.
v31 Pages verified using tests/deployed.py and public23.py. Main 04db500. No change to user flight records during tests.

## v31.1 — runway consistency
Ground and Tower checks compare departure selection, plan and last acknowledged instruction. With a stale acknowledgement, stop the exercise and set parking brake before requesting reissue. Enter the readback manually. History and position survive. Updated cache namespace.
UI-only test coverage extended to dynamic Clearance Delivery, Ground start and Taxi ACK.
v31.2 candidate adds final instrument and clock refresh on pause with controls held.
Corrected climb acceleration feedback in VNAV SPD and LVL CHG. VAW677 completed a full fresh UI-only dynamic flight.
v31.3 candidate fixes generic checklist blocker, identifies unanswered checks and protects the departure record after liftoff.
Published checks of phase text at narrow widths are recorded in docs/v31.3.

## v32
GPS copy and input diagnostics, optional Operations stand, second route page and local company routes, station wind and contextual trainer changes. Old flights need no reset. Company routes are browser-local, separate from flight export.
Preserve assignment fields on stand validation errors.
v32 Pages asset check passed. Additional development tests committed separately from release.
v32.1 ATC readback and history integrity, stopped reissue, VIA/TO heading placement, Service Worker refresh.
Development-only regression extension checks both pitch and roll through active motion clock updates.
v32.2 pilot-relative wind components, explicit true reference, independent touch captures, separate PERF and takeoff guidance.
Touch regression: verify independent left/right brakes and steering neutral after cancellation.
v32.3 import precision and guidance diagnostic changes. No change to dispatch weights or persistent schema.
v32.3 released after short-leg route and compatibility checks. Keep stable-v32.2.
v32.4 unify simulated Taxi speed limits, permit actual braking recovery, deduplicate stop event, add live map deviation and pedal feedback, separate geographic and axis overshoot checks.
Recompute speed indications on protected stop and replace taxi strip during roll. Show distance remaining vs scenario TORA.
Added Arabic ALPHA exercise guide and published-device regression evidence.
v32.5 Protect ALPHA restart, show clearance cancellation and coordinate coach, readiness and post-reset motion.
Added regression for closely spaced synthetic constraints and Arabic ALPHA recovery guide on ground31.
v32.6 Prevent runway reissue after leaving the hold with invalid Tower clearance. Retain at-hold reissue and old radio history.
Development tests only — public23 OFFLINE_ROLL and TURN_ROUTE. Published v32.6 unchanged.
v32.7 — Separate course tangent from direct-to bearing. Tie final synthetic LNAV guidance and ND XTK to the landing exercise frame. Add persistent Chromium restart and FLY_TURNS coverage.
v32.8 — Keep spherical position through simulated go-around. Label ND directions and axis, reset both approach and landing reviews and pending ATC drafts, retain history.
v32.9 — Show offline readiness in Arabic, automatically retry failed asset download once, allow manual retry and serve cached navigation on 5xx.
v32.10 Log geographic constrained fix crossings in the training report, including altitude and speed deviations, lateral distance and Arabic explanation.
v32.11 EFB Operations Center with live document owners, conflict navigation, release state and revision delta history. Hourly prompt now requires new evidence and comparative reporting.

## v32.12
- فتح Operations Center من الرئيسية دون تكليف سابق. أنشئ جدولاً وحدد الموارد والمسار عبر المطارات وراجع المستندات ثم أرسل إلى Pilot Inbox. يظل استلام الحزمة وإدخال FMC يدويين.
- HECA ورحلة OSAP → HECA. سجل مراجعة مستقل للمكتب وإظهار معلومات التكليف في تقرير التقييم. تظل أرقام REV داخل EFB بعد التسليم مستقلة.
- توقيت مقاطع VNAV الجغرافية بالرياح واتجاه كل مقطع لاحق. تحديث ذاكرة العامل وإضافة dispatch.js للعمل دون اتصال.
v32.13 · Optional Dispatch ARP reference from OFP before manual route entry, with explicit source and no automatic activation. Cache v32.13.
v32.14 candidate · 34.22 geographical sequencing and independent replay of the last 400 waypoint transitions after flight closure.
v32.15 · EFB requests, dispatcher decline or selective revision, new independent package, visible revision on saves and deletion confirmation.
v32.16 · Dispatch snapshots for new issues. Three-way comparison, explicit decision and stale approval invalidation on EFB changes. Legacy missing baseline marked unavailable.
v32.17 · 35 added, ARP EFB map and navlog, office gate/stand, GW/ZFW, CI and reserves, heading and reference-only inputs, position switch, withdrawal and UTC audit. New assignments only for PERF workflow.
v32.18 · EFB map updates its aircraft marker and ground speed / simulation time without rebuilding the SVG or resetting zoom. No position synthesized for SIM AXIS. Extended FIELD702 regression beyond Before Start.
v32.19 · Restore training review JSON, separate manual IRS and hydraulic fault recovery from normal controls, explain readiness, warn before GPU loss, synchronize idle telemetry, separate ATC notice from phrase.
v32.20 · Guard planned AC and IRS supply loss, preview both buses after GRD OFF, log manual source changes, expose BUS TIE recovery.
v32.21 · Separate simulated IDG availability from engine RUN and GEN selection. Log bus transitions on IDG fault and reset. Add per-bus diagnostic views for DC, IRS, FCC and electric hydraulic pumps.
v32.22 · Live EFB heading, track, cross-track and remaining route with follow, manual pan and recenter. Added OLBA UI regression and displacement check.
- v32.22 Correct inverse zoom steps and display map scale for dispatcher and pilot.
v32.23 · Preview stricter near descent speeds, explain MCP/rate conflicts and retain crossing errors in postflight. Offline recovery and rollback tests.
v32.24 · Show two upcoming LEGS constraints and vertical request, bound coupled descent by drag, compensate changing target TAS and retain postflight explanations.
v32.25 · Live EFB GA phases, ARP distance and axis deviation. Hide frozen airborne symbol after touchdown.
v32.26 · Preview and monitor Direct To on pilot EFB while retaining planned route.
v32.27 · Dual loss glide, A/T slew and available thrust, LVL CHG, telemetry, climb configuration and LNAV guidance.
v32.28 · GA countdown, capture coaching, ND sketch, EFB status, APP refusal reasons, LEGS and PROG targets and provisional GA fuel.
v32.29 · Shared runtime build on dashboard and flight panel. Versioned resources, SRI, worker integrity checks, automatic refresh at idle home.
v32.30 · Optional SIM FLARE and directional rollout, manual takeover prompt, momentary brake pedal, runway event location and critical landing assessment, actual flap gate, local stage snapshots and independent retry flights.
v32.31 · Unified flight and checkpoint export/import, independent results and Training Progress. No retrospective score changes to archived stages.
v32.32 · SIM AUTOBRAKE, paired SIM REVERSE, armed ground spoilers, live pedal and rollout indications, explicit pedal release. Existing manual braking retained.
v32.33 candidate · TO/GA exercise, N1 indication, speed calls, departure prompts, bilingual retry selection, pending company dialog and takeoff evidence checks. Development only.
Unreleased ground31 · ef89d82 departure exercises, RTO, staged initial clearance, per-engine review and optional ground fuel curve. a968404 independent practice library.
v32.33 unreleased 7761b47/a0f4db0 · projected lateral exit, live FD comparison, gear and configurable training cues. Chromium lesson execution and ALPHA integration. Same release gates.
2d864d1 · PM and hold detail, N1 1R copy, post-contact distance and TOD, manual interception and portable bundle regression. No deployment.

## v32.33
- Recover a stale ground course on explicit ALPHA retry. Preserve first stage starts and issued squawk. Explain hold geometry and PM blockers. N1 LIMIT 1R copies the EFB reference. Validated touchdown clears distance and TOD.
- Turning taxi scenario, TO/GA and rejection exercise, classroom thrust hold, staged initial clearance, FD comparison, configurable training review heights and optional roll fuel curve. Independent recorded lessons for all sixteen stages.
- Field recovery instructions in RECOVERY_33_AR.md. No automatic stage completion or certified performance claims. Roll back to stable-v32.32 with a new release build identifier if needed.

## v32.34
- LVL CHG climb power, specific engagement refusal, THR HLD and flap speed cues, shared manual/LNAV intercept reference.
- Preserve previous intermediate checkpoints during long flights. Use v32.34 or newer for new exports with multiple intermediate points per stage.

## v32.35
- Restore active exercise on clean bundle import. Preserve earlier GA and retry points.
- Show selected versus actual approach configuration, ATC, speed and required descent rate. Reject mismatched flap travel and infeasible final descent, and coalesce identical consecutive PM refusals.
- Shared SIM-only reference and approach speed estimates in EFB and APPROACH REF. Separate operator file entry retained.

### v32.36 development only · bba8371
Added synthetic BRAVO exit, stop, radio handover, S1 docking, backup-power cutoff interlock, arrival snapshots, live GA sensitivity and separate contact fuel. No main update.

### v32.36 development ab2aa21 · not released
Coupled final now pauses for explicit handover if flare assistance is unarmed. Live EFB speed cues and next flap margin. Second synthetic arrival via W/Charlie/N2. Cockpit ground services for chocks, GPU request and confirmation, bus status, and door interlock. Tests for finger controls and read-only fuel reconciliation.

### v32.36 testing only · baaaf37 / 3d7dc62
Optional SIM ENERGY data shared across briefing, tablet, CDU and dynamics. Managed climb thrust ceiling and speed schedule with captured cruise Mach. Added crossover regression and retry fuel audit. No stable build change.

### v32.36 testing only · 1c9e345
Low-power steering and braking recovery at stage 9, stationary SYSTEMS +1 at taxi/takeoff, alignment monitor, EFB speed preview and 4R transfer to MOD, synthetic final axis indication after missed approach. No main deployment.

v32.36 dev. Optional local FDR, manual SIM landing reference entry and wind margin. No release.
Development after 621a6ba • FDR before contact, path and throttle comparison in TEST_RESULTS.md. 95/200 unchanged. R067 open.
T06–08 experimental retry • FDR auto on sim panel, force-based flight path and manual elevator probes. Assisted flare regression blocks release. 95/200 unchanged.
T06–08 R068 engineering-only control curve, energy instrumentation, assisted flare timing. 95/200 unchanged. See TEST_RESULTS.
Engineering rotation matched to positive normal force. VAW488 OMAA–OEJN connected 16/16 assisted. No change in acceptance count.
VAW708 matched fuel and 47-point upgrade check. 92 bounded cases in tests/evidence. R068 and R058 remain open, 95/200 unchanged.
T07–10 assisted idle request on engineering flights. A/T-off independence verified on saved VAW861 final. R068 remains open. No release.
VAW698 on 8c1ca82 • connected assisted 16/16. Ground roll and energy validation open. 95/200 unchanged.

### 72 · Post-beta · ground31
[Acceptance and BETA-01 to BETA-17](POST_BETA.md). af8e345 and b199fe8, backup 9ad5626. Recovered VAW861 export 8 and [fresh assisted VAW797](tests/evidence/OMAA-OEJN-VAW797.txt). IN3 partial, 95/200 unchanged. No main release. Android retest pending. No matching scheduler visible in last lookup, no duplicate created. Next fuel attribution, ground map and M1/M2.

### 73 · ground31 · 95c8397
[Post-beta evidence](POST_BETA.md) · T05/T10 altitude and fuel review, matched assisted GA [0/1/2](tests/evidence/paired73.csv). BETA-04 reproduced, R058 and R068 remain open. 95/200. No main update or matching automation confirmed.
