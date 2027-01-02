# Batch 74 • assisted missed approach
Pre-test gates on fd21cd2. No changes to the frozen 200 rows. AC-06 remains open until a full procedure can be validated. Pilot operates controls through Chromium only. Require measured flap 15, gear travel to zero and flap 5 on the outbound leg. For a climb require positive vertical speed before gear selection. Level starts at the interception height are separate, not positive climb evidence. Require re-extension, gear lock, new radio calls and PM review before landing. Deliberately omitted actions must block completion without blocking the clock. Same VAW797 stage 14 snapshot for 0/1/2 GA. Compare FDR timestamps, integrated GS, FF and N1, burn and touchdown. Reject mixed initial conditions, fuel creation or mass error over 0.01 kg. Do not equate the change with pure drag effects if control speeds/times change.

## Results • engineering build 74
- P0. The previous pinned 95c8397a74 build opened in a fresh Chromium mobile context, imported export 8 and reopened offline with Fuel Review. Header-only symptom not reproduced. No storage reset or startup change. Android remains pending.
- Root cause. The old gate inspected only the returned final configuration. It did not require any evidence of drag reduction outbound. The new SIM circuit observes actual travel at each leg, persists progress and requires new approach readback and landing clearance. No automatic flap/gear actuation. Legacy circuits without the new object retain their original contract. The level-entry exception is explicitly a training reposition, not positive climb.
- Assumptions. Existing local 23 NM turnaround, OFP intercept, previous departure acceleration cue if present (otherwise 1000 ft over arrival, capped 100 ft below intercept), 1.2 × modeled F5 stall at sea-level density rounded up, target at least 165 or that floor +3, limited by flap placard less 5. These are simulator assumptions, not type procedures, a published missed approach, certified limits or real TO/GA thrust. CMD and automatic thrust are prerequisites for this assisted exercise. No manual GA validation or independent FD claim.
- Reproduction. In Chromium run tests/paired73.py on the recorded batch 72 VAW797 export with MISSES=0/1/2, SAVE_RECORD=prefix-0.json etc. Additional MISSES=1 runs with OMIT=1 and LOW_ENTRY=1. tests/compare73.py on the ordered triple verified matching start and mass residual under 0.01 kg. tests/metrics74.py with old/new prefixes produced tests/evidence/paired74.csv. Distance integrated from GS, means time weighted, GA window ends at axis capture. Original and checkpoint snapshots compared in completed trials. Assisted contact only.
- tests/audit74.py on omission/one/low downloads produced tests/evidence/axis74.txt. Same starting conditions, same new speed logic, 400.3 s to axis. Leaving F30/down consumed 146.788 kg more than changing both. This is a combined configuration effect in simulation. It does not explain the whole before/after difference to touchdown. Omission showed GA CONFIG MISSED 0/7 with stage 13 disabled. Guided recovery remains available. FDR max gap 0.1 s in these GA windows only. Descending entry 1787 ft at −781 fpm, gear first moved at 1834 ft +1733 fpm, assisted contact 316.36 fpm. No level-only substitution.
- Pre-manoeuvre steady estimates 4262 kg vs actual 4387.43 (one) and 3459 before the second vs 3600.99 (two). Direct unchanged. No fuel coefficients adjusted. VAW861 886.58 kg covers different endpoints, not compared as an identical trial. R058/R068 remain open. Remaining work includes sustained configuration checks, real references, FD, manual missed approach and flap guidance outside the circuit.

## Batch 75 • regression and failure evidence on 394bc21c88
No runtime changes. COMMIT for both batches' simulator code is 394bc21c88, recovery branch backup/pre-ga-fd21cd2. Stable 22a1c2c untouched. No matching automation visible. No commercial work.

- Chromium, Playwright tests/public23.py with FORCE_LAB CUE_REVIEW LONG_ALPHA ROLL_FLOW STEP_CLIMB TOGA UI_TAXI UI_CLIMB UI_COMPLETE DYNAMIC_GROUND TRANSFER_ALL all set to 1, ORIGIN=OMAA SECOND_ROUTE=OEJN and KEEP_PACKAGE set. Fresh VAW505 completed stages 1–16. Direct flight, assisted SIM FLARE 318.94 fpm at GS 141.10, 455.15 m to below 1 kt with full manual pedals and spoilers down. Arrival Ground readback, 138.778 m actual inbound motion to DOCKED (15.406,130.315 m), then secure. Desktop import and offline mobile restart matched 47 checkpoints and grades. Export/FDR reconciliation in tests/evidence/OMAA-OEJN-VAW505.txt. OFP plan 5581 vs contact 5199.627 kg. Extra airborne burn 580.134 kg offset by 198.762 kg less burn before liftoff vs taxi budget (different phase boundaries). Closure 5173.603 kg. No GA on this flight.
- Chromium tests/contact861.py on original export 7, LAB=1 MANUAL=1 WIDTH=390 TOUCH_FLAP=30 or 40, SAVE_RECORD to separate files. Two simultaneous simulated touch points on thrust and pitch. Same intermediate retry at about 714 ft AGL, not M1 full final. AP/AT/SIM FLARE off through airborne ticks. F30 input at 51.88 ft produced 238.31 fpm. F40 selection from the F30 snapshot without re-trim or speed matching, input at 37.08 ft produced **919.74 fpm, failed M2**. Not a controlled flap-only contrast. Before flare the F40 run already oscillated from climb to 1523 fpm descent. Idle to last airborne tick work residual below 0.21% in both. This does not validate force coefficients. Preserve failure and retest with early stabilization, matched VAPP, trim and thrust, same input height, no hidden assistance.
- tests/paired73.py on VAW797, MISSES=0 BRAKING=full/auto/rev, SAVE_RECORD per trial. Equal contact GS 140.110 kt, 319.526 fpm, armed spoilers deployed and airborne reverse refused. Full manual 423.22 m, SIM AUTO 1035.46 m, SIM AUTO plus paired reverse 965.51 m. tests/contact_metrics74.py on the two manual, three braking and one connected FDR exports produced tests/evidence/contact74.txt. First recorded GS under 1 kt. The short manual stops reflect a fixed 0.12 + 4.88 × pedal acceleration penalty on top of aerodynamic and thrust forces (motion.js), independent of wheel normal load. Not calibrated. No claim of anti-skid, actual selector levels, surface friction or independent reversers.
- upgrade_bundle33.py 73→74, exports original/7/8 plus assignment, offline 10 flights and 82 checkpoints preserved. Separate snapshot path /394bc21c88/ on port 3000 with its own worker cache, no cache purge. 25 files matched on the local preview server. Chromium opened from old root workers aace430196 and 95c8397a74 then verified new header and offline reload with export 8, nine points and identical flights. Same beta origin shares beta storage. Stable data separate. Android untested. No cloud preview uptime guarantee.
- Prior run notes. The initial omission test tried tapping the stage button from the wrong panel and timed out. The corrected test checks disabled status in Mission directly at axis reacquisition. One diagnostic continuation after missed configuration flew beyond final before stopping. Use the MISSED prompt to restart the manoeuvre, not unattended fast-forward. A previously observed premature F5 command now requires a measured acceleration gate at actual F15 before selection.

## Batch 76 • approach trim indication and R068
Baseline 7a73a52. Before the patch VAW861 export 7, intermediate stage 14, selected F40. Coach showed SIM F40 trim 4.6 and levers 17.9%. Cockpit displayed ACT 5.0 · FMC 5.0 · MATCH. trimConsole kept comparing against takeoff CG while airborne. The common advisory now uses the existing -3 degree training balance solver with current mass, CG, density, flap and simulated VAPP. No automatic changes to controls, forces or saved flights. With a selected flap beyond an entered reference it suppresses the estimate and requests APPROACH REF review. No balance prompt in exams. Ground takeoff calculation retained.

Chromium Playwright tests/landing36.py CHECK_CONFLICT=1 on export 7. Manual CDU entries, F30 reference with F40 selected flagged, return to 30 cleared warning. F40/130 VAPP 135, MCP changed only through UI. This checks consistency, not certified values. tests/contact861.py on export 7 with LAB=1 MANUAL=1 TRIM_CHECK=1 WIDTH=390 TOUCH_FLAP=30 or 40 and SAVE_RECORD. New attempts from original intermediate point, manual trim via trimMove buttons and touch lever setting 16/18%. Initial test failed to hit the narrow lever at the expected percentage. Centered the view, retried adjacent pixels and checked displayed input. Two simultaneous touch points for idle and pitch, no AP/AT/flare in flight ticks. No state writes. See tests/evidence/contact76.txt. Prior M1/M2 thresholds stand. F40 still failed at 726 fpm, descent exceeded 1300 fpm before flare. Different input heights preclude attributing the difference from 920 fpm to trim alone. Historical failure retained. No coefficient changes.

## Batch 77 • early setup, same d1a15688a0 simulator
Use contact861.py with the batch 76 settings plus EARLY_CONFIG=1. First attempt waited for descent without the pending landing readback and timed out. The updated script tunes Tower, sends the runway-specific readback and checks 9/10. It retries stage 14 from its real start in export 7, selects flaps before descent, sets MCP IAS from the displayed training VAPP and uses VNAV for entry. AP and A/T disconnected around 1000 ft, trim/power set by UI, two-point touch to idle + stick 4. No SIM FLARE. FDR results in tests/evidence/early76.txt via tests/contact_metrics74.py.
- F30 manual from 1056.7 ft AGL. 500–50 ft IAS 142.49–142.96, descent 685–734 fpm. Input 51.44 ft. Contact 307.06 fpm, IAS 129.55 below the provisional 133 minimum (138−5).
- F40 manual from 999.8 ft AGL. 500–50 ft IAS 135.02–135.18, descent 664–697 fpm. Input 52.53 ft. Contact 385.79 fpm, IAS 124.61 below 125 (130−5). Failed 360 fpm gate. Pre-flare stability improved relative to late setup. Start time, AP entry and flare timing differ, so no single-factor inference. Neither passes M1/M2. No operational recommendation.
- Pinned /d1a15688a0/ port 3000 checked 25 files on preview server and header from two older roots offline including 9 points from export 8. upgrade_bundle33.py beta 74→76 kept 10 flights and 82 points across restart. No actual Android, full connected rerun or certification claim. Existing preview storage shared across beta paths. Stable untouched.

## FMS 78–79 · 8c7b456ac0
NG SIM U13 target. See FMS_TRACE.md for reference scope, gaps, pilot drag and source display. Backup backup/pre-fms-1f0ff96. No publication to main.
8c7b456ac0 VAW574 OMAA–OEJN via tests/public23.py 16/16, SIM FLARE 316.19 fpm, stop 442.18 m uncalibrated. Fuel at touchdown 5207.73 kg vs 5537 planned. 46 points and grades retained offline. VAW242 reached 14/16 after pilot configuration. See tests/evidence/fms79.txt.

Batch 80 · 2da9a2620b · FMS_TRACE.md and tests/evidence/fms80.txt. Partial T/D release and manual APPROACH REF tests. Frozen 95/200. No AC closure.

Batch 81 · ce03ce55a7 · FMS_TRACE.md and tests/evidence/fms81.txt. Cruise preselection, ALT INTV rejection and T/D regression passed on VAW574. 95/200 unchanged. Android pending.

82 · 412452d MCP climb capture under a higher ceiling. 83 · 2d59a50 delayed deletion protection. FMS_TRACE.md, tests/evidence/legs82.txt and legs83.txt. VAW574 SIM axis only. No new AC or engineering closure (95/200).

84 · VAW574 band 230/290A320B, MCP 28800 conflict and 30000 capture before TDX01, followed by ALT INTV to 35000. See tests/evidence/band84.txt and BAND84=1 tests/legs82.py. No increase to 95/200.
85 · PMDG B737 FMC Guide, FMC User’s Manual 8-28, secondary simulation reference only. PARTIAL85=1 BAND84=1 tests/legs82.py. See tests/evidence/partial85.txt.

86 · 7e2cf4d. GEO preview restored. tests/evidence/geo86.txt. VAW598 stage 13 blocked, retained failure.
87 · 16a53ce. tests/evidence/drag87.txt and flight87.txt. Pilot drag restored approach readiness from the same export, with additional burn. Separate VAW788 connected assisted OKKK–OJAI 16/16, 39 points and grades matched on offline migration. Pilot inputs include keyboard and touch. No Android result.
88 · eccd5bf. Compute drag cue from preview of the same VNAV speed selection, including Mach and ECON. Retested saved descent to approach acceptance and T/D regression, verified isolated preview. Full flight evidence applies to 87. No main release.
89 · VAW757 matched touch rotation comparison and FDR diagnosis in PITCH89.md. Short release unsafe, no closure.
Batch 90 • VAW757 manual rotation, thrust hold and course diagnostics. See PITCH89.md and tests/evidence/hold90.txt. Acceptance open.
Preview /8a40a516ed/ validated locally (TEST_RESULTS.md). Next manual release through climb, then early TO/GA and active geographic legs. No acceptance closure.

Batch 91 · VAW757 manual release. Compare 8a40a516ed with this runtime using COAST=13000 CLIMB=1 PULL=8 OUTPUT=... and tests/vaw757.py with original two JSONs. tests/release91.py checks 101 consecutive neutral airborne samples each, AP off. See tests/evidence/release91.txt. Both separated at 164.99 kt. Automatic 50 ft pause differed by one tick. Compare first 10 s, max absolute pitch rate 3.095 → 2.734 deg/s. Frozen torque integrated analytically with reference critical damping for the manual free-air oscillator only. Not a measured NG derivative. High thrust acceleration and subsequent pitch increase remain. No acceptance closure.
Batch 92 • DEPARTURE92.md. Geographic Tower/LNAV and CLB N1 on ground31. VAW574 high VS unresolved. VAW559 climb through Center observed.
Batch 93 · See DEPARTURE92.md. VAW559 backup failure, bounded motion log with linked full Tower ACK. VAW574 48 points and early reduction sensitivity. VAW757 touch push. No acceptance closure.
a96490a confirmed VAW482 connected 16 stages, 47 checkpoints, grades and offline import. tests/evidence/path93.txt. 95/200 unchanged.
94 · VAW482 Center UI exercise and FDR armed state passed. See DEPARTURE92.md. 95/200.
94 · da0f4cccdd pin. Offline Chromium upgrades, 25 assets and old/new switches 320×720 and 844×390 with 3 supplied flights. No Android device. See tests/evidence/offline94.txt.
95 · Android report, residual and sensitivity in ANDROID95.md. YOKE INPUT, integrated surface travel and FDR fields. High pitch unresolved.
96 · VAW757 legacy recovery and matched power test in tests/evidence/power96.txt. 95/200 unchanged.

### 95–97 · independent evidence
071ccf5 integrates actuator travel during manual pitch updates. ANDROID95.md documents v90 Android release reconstruction and its limitations. ec4518dc89 adds explicit schedule review for eligible older saves. Matching release tests in tests/evidence/power96.txt isolate power policy, not stability certification. Simulated early power reduction is a diagnostic perturbation only. Operational N1 calibration remains open.
97 adds full manual final testing from the existing stage 14 checkpoint, including failed attempts. No production changes after ec4518dc89. Continue with lateral control and flare energy before acceptance, runway-aligned geographic arrival, clearance and full flight verification. Preserve prior roadmap and gates.

### 98 · manual incidence integration
Backup backup/pre98-c75c3fd. See ANDROID95.md. VAW757 scheduled power UI and two VAW861 manual descents tested. No new credit. Continue with manual lateral authority, geographic arrival and rollout.

99 · Connected 98 VAW311, manual bank and SIM trend trials in TEST_RESULTS.md. Real runway frame not yet flown. Next rollout recorder and braking audit.

100 · FDR stage 14 ground recording and paired braking regression. See TEST_RESULTS.md. Next verify assisted geographic final transition and manual power/trim sensitivity across weights. No commercial changes.

101 · SIM DCT arrival, VAW153 connected UI, historical VAW757 descent fuel audit. See ARRIVAL101.md. Next reconcile VNAV release latch, stop at gate with alternate power and verify restored retry.

102 · VAW757 restored, see ARRIVAL101.md. Next fix paused station reporting in PROG and ND. No main.

103 · PROG and ND follow SIM arrival on offline reload. See ARRIVAL101.md and tests/evidence/cdu103.txt. VAW563 connected 102 rerun passed. Fuel calibration, manual landing and Android remain open.

104 · VAW757 SIM ILS completed 16/16 via 34C with pilot-selected SIM FLARE, 315.95 FPM. Regression VAW861 380.05 m 118 ticks. See ARRIVAL101.md and tests/evidence/ils104.txt. Backup backup/pre104-5abd003.

105 · Chromium mobile offline import VAW757 export 2. CHECK_CDU=1 APP_SIM=1 python tests/rejoin101.py <export>. SIM ILS + SIM FLARE through docking and secure 16/16. Contact 315.82 FPM, fuel 4188.10 kg. Estimate 4816 → 4102 kg at 64 NM, signed error +627.90 → −86.10 kg against this run. See tests/evidence/forecast105.txt and fuel105.txt. No Android or manual landing credit.
106 · Manual free-flight predictor and VAW757/861 evidence. See ANDROID95.md and TEST_RESULTS.md. Excess climb unresolved. Backup backup/pre106-23dcd31.
107 · Isolated speed lapse prototype only. See ANDROID95.md and tests/evidence/lapse107.txt. No deploy or gate change. Next correct end-speed rollout integration.
107–108 · See TEST_RESULTS.md. VAW304 16 stages on 106. Speed lapse prototype isolated. Landing roll distance integration corrected. Backup backup/pre106-23dcd31.
109 · VAW757 Android diagnosis and isolated EFB sensitivity, connected VAW366. See POST108.md. Lab retry blocked by stale card.
110 · Runway views and FDR source diagnostics, paused mode reject deduplication. See TEST_RESULTS.md.
111 · APU selector reasons, cooldown guard, FDR power states and simulator countdown. See TEST_RESULTS.md.
112 · Versioned classroom validation. Original VAW757 resumed in isolated build. See TEST_RESULTS.md.
113 · Preserve long FDR sessions. VAW672 evidence incomplete. Isolated rerun underway. See TEST_RESULTS.md.
114 · Runway focus through RUN/PAUSE and live synthetic lights. See tests/evidence/views114.txt.

115 • Isolated LAB-LAPSE2 only. Archive HEAD before applying tests/version115.py. OpenAP 2.6.2 approximation (B738 11 km Mach .789, engine cruise proxy 20% of 117 kN + 890 N each), blend takeoff to climb RED–ACC. VAW477 assisted connected 16/16, offline grades matched, integrated stop 445.742 m. Landing fuel delta −1247.942 kg vs VAW635 −2615.642 kg, unmatched weights, no causal credit. See tests/evidence/{trip113,trip115,force115}.txt. 30k ft seam requires investigation. 95/200.

116 • Android 105 VAW757 export rejected because the exact parking power RUN refusal exceeds the short journal schema. Allow this legacy message only, bound future summaries, retain full FDR. Offline Chromium tests/replay116.py with flights-only (3) and FDR (5) rejects mutated message, imports six, replays both sessions with event selection, no flight mutation. Evidence tests/evidence/replay116.txt. Comparison and device acceptance open. 95/200.

117 • tests/blend117.py on disposable archive only. Pressure smoothstep over 29–31 kft is an engineering interpolation, not engine data. tests/seam117.js max adjacent force difference 2876.0 → 1.92 N/ft across 18027 samples per variant (bench threshold 20 N/ft for seam detection only). tests/evidence/seam117.txt. Next matched climb, fuel and runway trials. 95/200.

118 • tests/paired118.js <lab115> <lab117> <FDRs> matched-state replay. First harness failed changed>0 due to TAS units and field height vs elevation. Corrected per physics.js and fdr.js. 37541 ticks, 3288 force changes restricted to 29–31 kft. See tests/evidence/paired118.txt. No closed-loop acceptance. Preview 132ba9572d verified 25 assets and offline upgrade from aace430196 and 95c8397a74. Next matched flight trials. 95/200.

119 • tests/matched119.py VAW477 independent offline retry at 1200 s in lab archives version115 and blend117. Initial 117 cache integrity failure fixed by rebuilding shell after interpolation. tests/compare119.py and tests/evidence/matched119.txt: 1296 identical pre-band ticks, 4024 common 32x ticks. Force step near 30k ft 2520.97 → 0.46 N, final fuel delta +0.042 kg. No deployment, no engineering credit. Next rate sensitivity.

120 • Run tests/matched119.py with RATE=16 and RATE=32 on lab117 VAW477 retry, then tests/rate120.py <32x.json> <16x.json>. 4006 common ticks at 10 Hz identical through 1600.6 s including engine force, modes, fuel, pitch and VS. tests/evidence/rate120.txt. Only VNAV climb segment, not full flight or Android. 95/200. Next separate fuel variance into flow vs time.

121 • tests/variance121.py trip106.json trip113.json trip115.json with matching .fdr.json sidecars. tests/evidence/variance121.txt partitions climb burn variance at planned rate then measured duration, separate APU, subtract fixed 100 kg allowance. Stage timing and different weights limit attribution. 95/200.

122 • tests/profile122.js <blend117 archive> steady IAS energy balance, FL200–350 clean, 100 percent N1 with plan demand 2000 fpm. See tests/evidence/profile122.txt. Synthetic sensitivity only, no wind, turns or level capture. Next validate against VAW477 interval and speed schedule before considering planning changes. No change to approved cards. 95/200.

123 • tests/profile122.js <lab117> <m115> <m117> <rate117> reproduces tests/evidence/interval123.txt. At FL270 entry 65128.37 kg, FL325 prediction 354.47 s vs 347.4 s in blend117, engine 668.81 vs 655.54 kg excluding APU. Fixed IAS and full N1 assumptions, no operational calibration. Next test lower climb, changing speed and thrust. 95/200.

124 • tests/schedule124.js <lab117> trip115.json trip113.json trip106.json. Clean VNAV test forecast using entry mass and speed, changing ECON and N1, no APU or weather. tests/evidence/crossModel124.txt retains mismatch when forcing LAB2 for other models. Rating-specific results in schedule124.txt. 6000–32500 ft engine-only errors +10.89/+20.53/+6.39 kg. Same simulator, no external validation or approval. 95/200. Next guard against discontinuities and estimate level-offs.

125 • FDR Replay now uses pre-contact VS and yoke in traces and numeric readout. Added ranges, force, engine and guidance traces. Chromium tests/replay116.py with Android export 3 and FDR 5, tests/evidence/replay125.txt: −515.88 fpm at CONTACT, 6 flights unchanged offline. Device acceptance remains open. 95/200. Next time-axis comparison.

126 • FDR two-session elapsed overlay, same scale, nearest timestamp displayed, overlap clipped to primary duration. tests/replay116.py offline passes tests/evidence/replay126.txt. Same-file comparison only, not synchronized by flight phase. 95/200. Next separate files and contact alignment.

127 • tests/replay116.py flights-only-3 FDR5 trip115.json.fdr.json offline touch Chromium. Fixed new file input collision with time slider. Two files align by unique CONTACT. VAW757 manual 515.88 vs VAW477 assisted 314.91 fpm. Missing LIFTOFF suppressed comparison. Invalid second file retained prior overlay. Six flights unchanged. Evidence tests/evidence/replay127.txt. Different flights are not matched physics trials. 95/200. Next approach detail window.

128 • Replay final approach: actual samples immediately before last downward crossings of 500/200/100/50/30/20/10 ft above simulated field plus CONTACT. No interpolation across gaps >1.01 s. tests/replay116.py offline mobile Chromium selects VAW757 10 ft row then CONTACT, eight samples and six unchanged flights. tests/evidence/replay128.txt. No Android acceptance or terrain claim. 95/200. Next verify final descent energy and lateral position.

129 • tests/approach129.py flights-only-3 FDR5 trip115.json trip115.json.fdr.json. OEJN 34C SIM local projection agrees within 0.01 m in both, airport coordinates are not a surveyed threshold. Last 50 ft to last airborne tick: work-energy residuals 0.451 and 0.984 J/kg. VAW757 IAS increased 145.355 to 145.695 kt. R068 remains open. tests/evidence/approach129.txt. 95/200.

130 • Replay energy, IAS and VS changes over final continuous 50 ft section. Explicit SIM runway contact snapshot for new files only. Older logs show recorded XTK without assuming a runway frame. tests/replay116.py offline plus tests/contact861.py LAB=1 BRAKE_TEST=1 export 7, tests/roll108.py --verify. Evidence tests/evidence/replay130.txt. VAW861 assisted stop 383.454 m. Not a manual landing or calibrated brake acceptance. 95/200.

131 • VAW861 original export 7 via tests/contact861.py LAB=1 BRAKE_TEST=1 SAVE_RECORD=... and repeat with HALF=1 VERIFY_RWY=1. Keyboard pedal controls in mobile Chromium. tests/brake131.py and roll108.py --verify: identical assisted contact states, GS below 1 kt after 11.8/20.7 s, 383.454/643.938 m. tests/evidence/brake131.txt. No claim of real braking calibration. 95/200. Next display roll metrics from recorded data.

132 • Replay rollout integrates GS through first sub-knot tick, reports mean deceleration and separate projected runway remaining with new snapshots. tests/replay116.py flights3 FDR5 trip115.json.fdr.json full.json half.json offline Chromium, tests/evidence/replay132.txt. Matched VAW861 results reproduced, all six flights unchanged. 95/200. Next audit physical brake forces and runway assumptions.

133 • SIM speed loss per rollout tick. Wheel 4.88 × input, rolling 0.12 m/s² unchanged. Separate existing spoiler Cd from remaining drag. tests/forces133.py oldFull newFull oldHalf newHalf and replay116.py offline. 325 ticks unchanged, max speed closure residual <7e−15 m/s, tests/evidence/forces133.txt. No real friction claim. 95/200. Next auto vs reverse.

134 • VAW861 export 7 contact861.py LAB=1 BRAKE_TEST=1 AUTO_TEST=1 VERIFY_RWY=1 SAVE_RECORD=... then repeat REV_TEST=1. Original UI timeout when 0.958915 kt displayed as 1.0. Explicit roll end and extra precision without gate changes. tests/same134.py and auto134.py evidence tests/evidence/auto134.txt. Paired SIM reverse reduced wheel contribution, 8.9 s zero wheel demand. Assisted only, keyboard idle, mobile Chromium. No certified braking or Android credit. 95/200. Next expose auto demand vs physical contribution.

135 • Added replay traces for automatic demand state, wheel and reverse deceleration. tests/replay116.py flights3 FDR5 trip115.json.fdr.json full half auto autoRev. Offline Chromium, six flights unchanged. SIM auto zero wheel 0 vs 8.9 s, tests/evidence/replay135.txt. No actual Android or calibrated friction credit. 95/200. Next manual override and reverse interlocks.

136 • VAW861 export 7 contact861.py LAB=1 BRAKE_TEST=1 AUTO_TEST=1 VERIFY_RWY=1 OVERRIDE_TEST=1 SAVE_RECORD=... Original short tap failed as momentary toes return on release. Sustained Chromium touch transferred from auto to manual, release reset. FDR rejection before contact, auto selection, precise disarm reason. tests/evidence/override136.txt. No device or real autobrake credit. 95/200. Next independent braking and runway model validation.

137 • A05-V2 supplemental SIM landing levels. LAB=1 AUTO_TEST=1 BRAKE_TEST=1 VERIFY_RWY=1 AB_LEVEL=<level> SAVE_RECORD=<file> tests/contact861.py export 7 x4. tests/levels137.py legacy3 1 2 3 MAX. tests/evidence/levels137.txt. Identical level 3 speed and fuel. Assisted only, calibration open. 95/200. Next VAW883-08.

138 • VAW883-08 partial. tests/prog138.py cold new OMDB–OLBA using battery and GPU offline Chromium. Procedural pre-ACT PROG now shows 1156 NM and OFP ETE 169 min. New assignments vary in fuel. No original VAW883 file. tests/evidence/prog138.txt. Next authorization and power guidance. 95/200.

139 • VAW883-02 tests/apu139.py new OMDB–OLBA. PMDG NGX FCOM v1 Before Taxi Procedure: warn before OFF when bleed selected, preserve deliberate training interruption. Cancellation kept AVAILABLE. Correct shutdown reached COOLDOWN then OFF. tests/evidence/apu139.txt. AC source matrix open. 95/200. Next VAW883-01.

140 • VAW883-01 / A15-V1. tests/start140.py [--dynamic] Chromium 390×844 OMDB–OLBA. Before free practice started ENG2 at N2 7 without approval. Now blocked before and after crew confirmation. Stand authorization permits procedural crank. Dynamic before clearance directs to stage 6. See tests/evidence/start140.txt. Full dynamic start, historical files and Android pending. 95/200. Next verify upgrade and taxi gate.
140 c98beb0008 • Verified 25 served assets. Offline upgrades from aace430196 and 95c8397a74 retained identical flights, active and practice, 9 restore points per test. See tests/evidence/upgrade140.txt. Matrix extended for 200 IDs, individual attribution incomplete.

141 · A05-V2 partial · tests/departure33.py LIBRARY=1 RTO=auto (also XPDR_TEST=1), RTO=manual. tests/evidence/rto141.txt. PMDG NGX FCOM v1 Before Taxi selector RTO. Exercise uses explicit reject after 80 call as proxy, full model wheel demand with hydraulic brakes. Pedal takeover, loss of pressure and low speed require separate tests. Positions from roll start 499 and 576 m automatic, 875 m manual, UI timing varied. Stopped and blocked climb all three. STBY showed Pedestal options at RUN. No device verification. 95/200. Next independent climb fuel validation.

142 • 35.20 related only. tests/evidence/climb142.txt 10 archived climbs. Forecast now follows Motion.target and enabled EnergyPlan instead of assuming ECON. VAW574 6000–32500 ft forecast error −89.67 → +1.67 kg against integrated engine flows. Legacy recordings missing APU lack mass cross-check. Newer ones checked against balance. Only engine climb, no approval for flight-wide integration. RTO ab1ced8 upgrade tests/evidence/upgrade141.txt. Next VAW883-09. 95/200.

143 • A13-V1 related, VAW883-09. tests/battery143.py 390×844 Chromium offline OMDB–OLBA. Summary omitted DC and standby, detailed grid already present. Battery → GPU → battery displayed inverter/TR3/inverter. Wrong legacy pump message assertion failed, corrected to actual overhead rejection. AC pump rejected, APU started on battery. tests/evidence/battery143.txt. 95/200. Next runway datum.

144 · VAW883-06 and 10 supplemental, 35.14 still open. Original VAW757 and VAW861 in mobile Chromium, VIEWS109=1 vaw757.py and LAB=1 VIEWS109=1 contact861.py. TOP/SIDE/FWD four sizes each, animated geometry, focus, RUN and PAUSE passed. OMDB 62 vs 12L 11 MSL vs relative 0. No terrain sensor. tests/evidence/view144.txt. Next touch layout and reference review. 95/200.

145 • VAW883-10 partial, 35.14 remains open. Same two UI tests as 144. tests/evidence/view145.txt. GEAR UP bottom 866→514 px, CMD A 746→600 on 320×680 takeoff. Landscape 780×360 547→206 and 427→292. On final GEAR UP 555 and CMD A 641 on 320×680. Secondary controls still scroll. No physical device claim. Next brake authority checks and takeoff model. 95/200.

146 • runtime bd69db0eca · A05-V2 partial. VAW861 #7 LAB=1 BRAKE_TEST=1 AUTO_TEST=1 PREARM=1 AB_LEVEL=2 OVERRIDE_TEST=1 VERIFY_RWY=1 tests/contact861.py. ARM airborne → ACTIVE after contact → 54 automatic and 104 manual samples to 0.18 kt. 634.953 m mixed braking. Assisted only, 311.845 fpm. tests/evidence/prearm146.txt and upgrade145.txt. AC-07, AC-08 remain open. Next takeoff and longitudinal calibration in isolated lab, gear/pressure interlocks and continuous flights. 95/200.

147 • LAB-AUTH147 isolated. tests/evidence/authority147.txt. Flat N1 steps 2712→0 /7200. EFB 66785 kg 20°C required 2116→2156 m. VAW818 completed 13 stages, no handoff at 1873 ft, fuel 310.2 kg. FAILED. No runtime promotion. Resume via RESUME.md.

148 · LAB-NET148 only. Engine FF uses the force delivered per engine in air. Old card logic and ground FF unchanged. tests/evidence/net148.txt covers two historical replays, not acceptance. Updated schedule124.js to select the matching force map. public23.py saves failed FDR where available. VAW215 connected run pending.

149 • A05-V2 partial. LAB=1 BRAKE_TEST=1 AUTO_TEST=1 PREARM=1 AB_LEVEL=2 OVERRIDE_TEST=1 VERIFY_RWY=1 PREARM_INTERLOCK=1 tests/contact861.py original #7. Paused at 10% thrust ACTIVE → WAIT IDLE, idle and manual takeover verified. tests/evidence/interlock149.txt. Assisted only. 95/200.

150 · VAW215 LAB-NET148 16/16 DOCKED assisted 319.225 fpm, Δfuel −702.317 kg, rollout 459.572 m confirmed numerically. 49 points and grades retained offline. tests/evidence/VAW215-148.txt. Public beta 259f5f70fc separate, upgrade149.txt two prior builds. No manual acceptance or physical calibration.

151 • VAW215 frozen climb, tests/evidence/rating151.txt. First harness looked for unpublished demand field, corrected by independently reconstructing its formula. 15419 valid ticks. CAP151 saturates throughout. Not accepted.

152 • Lab only, tests/evidence/{accel152,power152,project152}.txt. Initial transient budget negative on 13060/15419 points. Constant-IAS power budget 0 negative, peak finite-difference residual 0.0493 N. Hypothetical forecast 6000–32500 ft 1385.31 s / 1833.20 kg / IAS 276 vs NET148 recorded 1541.8 s / 1944.79 kg / 255.4. N1 saturation unresolved. NET148 regression byte identical. Not flight evidence.

154 · VAW883-12 partial. PLAN RAMP uses ZFW + block and LIVE GW uses remaining fuel. tests/energy154.js trip109/115/148 vs 03cf7bc, source154.py mobile offline. All 146 live schedules identical. tests/evidence/source154.txt. VAW883 original unavailable.
153 · LAB-PWR152 VAW530 6000–32500 ft coupled VNAV. High saturation remains open. tests/evidence/climb153.txt. Different masses, no paired inference.
155 · PARTIAL AFDS N1. Shared coupled cap eligibility, distinct manual target, reference and actual. tests/cap155.js 18 cases and tests/air155.py offline cruise REF OFF → tests/evidence/cap155.txt. Active airborne UI unverified. 95/200.
155b · 16ce5cf8d2 verified 25 assets and 2 offline upgrades × 9 points (verify140.py). level155.py isolated VAW530 cruise import with schedule enabled showed CLB INACTIVE. No Android or power approval.
156 · PARTIAL VNAV intervention. tests/intv156.py detached controller Chromium offline PTH 240 → SPD 210 → PTH 240. Same altitude and CMD OFF rejected. geo29.py blocked earlier at airOnly line 44. No flight acceptance.
157 · PARTIAL ATC voice. tests/radio157.py offline touch Tower practice: tune, hide, request, show, reject without repeat, replay. OS speech stub only. tests/evidence/ops156.txt. Android pending.
158 · PARTIAL SIM ILS and runway views. tests/ils158.js 7 capture cases, slope114.js 10 boundaries, view158.py 8 and 13 touch offline 6 scene switches. tests/evidence/ils158.txt. No receiver, Autoland or real-device approval.
159 · PARTIAL FMC speed intervention. tests/intv156.py isolated controller PTH 240 → SPD 210 → PTH 240. LEGS warning and inactive route isolation. Android pending.
159 · 35.24 PARTIAL. COM1 tuning guidance on ATC and pedestal. Offline touch tests/radio157.py passed. tests/evidence/radio159.txt. Android pending.
160 · Integrated d424c3b COM1 and a30360a speed limits. tests/radio157.py and tests/intv156.py PASS. 95/200.
161 · PARTIAL SIM ILS. tests/nav161.py → tests/evidence/nav161.txt. Offline touch tuning and reload. Detached signal/APP checks only. Manual training channels hash airport/runway onto 40 simulated frequencies. Exact rounded true course required. No actual navaids or autoland.
162 · PARTIAL SIM ILS. tests/view158.py 13 via MCP panel (all-panels selector unavailable) and nav161.py passed offline. tests/evidence/landing162.txt. Signal gates shared with APP. No connected trial.
163 · PARTIAL ALT INTV + auto T/D. tests/intv156.py detached cases PASS rejection above staged Tower, release after Departure, inhibit below Arrival, resume at intercept. No connected trial.
163b · 68b2535498 · SIM ILS VAW757 recovery assisted only, not published approach or dual autopilot. tests/evidence/rejoin163.txt. Updated evidence A19-V1/V2, 35.24, 35.27. tests/trace21.py checks 200 frozen requirements. 95/200.
164 · PARTIAL SIM APP loss. tests/nav161.py and tests/ils158.js passed. See tests/evidence/loss164.txt. Connected loss and Android pending.
165 · PARTIAL SIM ILS. tests/loss165.py VAW140 offline connected final segment and exported NAV event modes passed after sampling correction. tests/evidence/loss165.txt. Android pending.
166 · 35.24 PARTIAL. Preserve ATC draft during retuning. Offline tests/radio157.py and tests/loss165.py passed. tests/evidence/radio166.txt.

167 · مراجعة إغلاق عند 7f66dfd. قبل 95/200 وبعد 95/200. مغلق 0، معاد فتحه 0. أسباب الـ105 واعتماداتها في CLOSURE.md. 35.29 أولاً لغياب إثبات سلامة الدمج عند التكرار والنقص وفشل التخزين. لا تغيير تشغيلي أو بيانات رحلات. trace21 وclosure نجحا، ورفض الفحص في الذاكرة نقص الصف والتكرار والاعتماد الدائري والإغلاق الفارغ والدليل المفقود. تحقق العد المتغير ببيانات مؤقتة فقط.
168 · إغلاق 35.29 فقط. 95 إلى 96/200، لا إعادة فتح. أدلة tests/evidence/import168.txt. ربط 68 بلاغاً في FEEDBACK.md. المتبقي 104 حسب CLOSURE.md. الحالي A27-P2 لنقص مصفوفة ترقية جميع الإصدارات. إصلاح ترقيم BETA وعزل الحفظ.
169 · A27-P2 closed 96→97/200. None reopened. 103 remaining per CLOSURE.md. tests/evidence/migration169.txt. Next A31-P1 isolated rollback.
170 · A31-P1 closed 97→98/200, none reopened. tests/evidence/rollback170.txt. 102 open per CLOSURE.md. A28-P1 needs original VAW773, A01-P1 needs real quota interruption and resumed run. Recheck both next cycle. Next independent A02-P1.
171 · A02-P1 closed 98→99/200. None reopened. 101 open per CLOSURE.md. No VAW773 original or quota interruption evidence found. A02-P2 needs function classification and coverage map. No operational code changes.
172 · A02-P2 closed 99→100/200, none reopened. 100 outstanding per CLOSURE.md. tests/evidence/catalog172.txt. Next 35.24. اختبر تغيير التصريح والرمز والتردد واستقلال النص والصوت عبر المحطات.
173 · 35.24 closed 100→101/200, none reopened. 99 outstanding per CLOSURE.md. tests/evidence/atc173.txt. Next IN6. تحقق من رفض القديم والملتبس بعد تعديل المدرج والموقف وأعد الاتصال بالمحطة الصحيحة.
174 · IN6 closed 101→102/200, none reopened. 98 outstanding per CLOSURE.md. tests/evidence/stand174.txt. Next A06-P2. تحقق من اللهجات المحلية والنداء والأرقام وفقد الصوت.
175 · A06-P2 open. 102→102/200, none reopened. Chromium returned zero local voices. Recheck each cycle and resume immediately with two audible English locales per tests/evidence/voices175.txt. Alternate 35.20.
176 · 35.20 closed 102→103/200, none reopened. 97 outstanding per CLOSURE.md. tests/evidence/clock176.txt. Next IN7. اختبر نقل الحافلتين إلى GPU وAPU وفقد التغذية قبل الإطفاء والاسترداد.
177 · IN7 closed 103→104/200, none reopened. 96 outstanding per CLOSURE.md. tests/evidence/buses177.txt. Next IN4. افصل الإطفاء العادي والطوارئ والتدريب الخاص وتحقق من كل نتيجة.
178 · IN4 closed 104→105/200, none reopened. 95 outstanding per CLOSURE.md. tests/evidence/stop178.txt. Next IN8. تحقق من Turnaround وCold and Dark والأبواب والأوتاد والخدمات واستقلال التغذية.
179 · IN8 closed 105→106/200, none reopened. 94 outstanding per CLOSURE.md. tests/evidence/services179.txt. Next A07-P1. اختبر تعديلات الأوزان والتوزيع ورفض رد الحمولة القديم.
180 · A07-P1 closed 106→107/200, none reopened. 93 outstanding per CLOSURE.md. tests/evidence/load180.txt. Next A07-P2. تحقق من تسليم العطل للصيانة والمنع عند الرفض وإعادة التسليم.
181 · A07-P2 closed 107→108/200, none reopened. 92 outstanding per CLOSURE.md. tests/evidence/maint181.txt. Next A03-P1. استكمل مصفوفة المصادر الرسمية وإصدارها وصلاحيتها وحدود تطبيقها.
182 · A03-P1 and dependent A03-P2 blocked. 108→108/200, none reopened. Official EASA and Boeing planning documents checked per REFERENCE_MATRIX.md. Recheck each cycle for effectivity, AFM, W&B and complete authorized manuals. A10-P1 next. BETA 181 verified offline and 58 runtimes via identical save payloads.
183 · A10-P1 closed 108→109/200, none reopened. 91 outstanding per CLOSURE.md. tests/evidence/time183.txt. Next A10-P2. راجع مصادر المسافات المعلنة لكل اتجاه وتقاطع ومدى صلاحيتها.
184 · A10-P2 ongoing. 108→109 in 183, 109→109 now, no reopening. Historical UAE audit only. Resolve OMSJ 12 and remaining airports per REFERENCE_MATRIX.md. BETA 183 offline and 59-runtime matrix verified.
185 · A10-P2 open. 109→109/200, none reopened. 39 further historical rows, coordinate cross-check, four rejection cases. Continue coverage, validity and conflict checks per REFERENCE_MATRIX.md. No runtime change.
186 · A10-P2 open, 109→109/200, none reopened. Reference comparison, import checks, round trip through 183 and Saudi historical tables. Next missing airports, validity and conflicts per CLOSURE. No operational authorization.
187 · A10-P2 open. 109→109/200, none reopened. Six unmatched directions quarantined. Missing HECA, OKKK and OLBA. Continue effective coverage and conflict audit. No change to saved runway IDs.
188 · A10-P2 open, 109→109/200. None reopened. Independent arrival LDA reference and ETA checks. Ten provisional rows, no operational use. See REFERENCE_MATRIX.md for gaps and conflicts.

189 · A10-P2 مفتوح 109/200. مقارنة مسافات الإقلاع والهبوط عند الاعتماد وإعادة المراجعة عند استبدال المرجع. لا مسح للسرعات المدخلة بانتهاء الوقت. إصلاح استقبال null من Playwright في فحص الحركة دون تغيير العتبات. راجع tests/evidence/review189.txt.

190 · A10-P2 مفتوح 109/200. ربط اختيار التقاطع بالتقرير ونقل السرعات إلى MOD وإبطالها بالتغيير. سجلت محاور Android الستة R069–R074 للتحقق، دون افتراض أعطال أو إغلاق. راجع tests/evidence/entry190.txt.

191 · R071 بلاغ Android مباشر أثناء A10-P2. ربط مراجع المطارين المنفذة برسم ND. لا تغيير في ترتيب الإغلاق أو النسبة. ما زال A10-P2 الحالي، وA09-P2 جزئي. tests/evidence/fix191.txt

192 · A10-P2 وR069 جزئيان. منع نقل 4R وطلب TO/GA عند انتهاء المرجع بعد الاعتماد دون تعديل بيانات الرحلة. جرد الجداول الستة ومراجعة القاهرة. 109/200. الأدلة tests/evidence/catalog192.txt.
193 · بلاغ VAW678 المباشر R075–R081. اختبارات الاستعادة والدفع والارتفاع في tests/evidence/vaw678_193.txt. لا إغلاق. A10-P2 مستمر وفق سجل المصادر.
194 · A10-P2 وR069 جزئيان. إعادة ترتيب جدول المسافات لا تلغي الاعتماد. تغيير الإصدار قبل الحركة يتطلب إعادة المراجعة. tests/evidence/revision194.txt. الموانع في REFERENCE_MATRIX.md ما زالت قائمة.
195 · A10-P2 جزئي. ربط تسميات حلب في EFB مع حفظ المسار القديم. 109/200. tests/evidence/aleppo195.txt
196 · A10-P2 وR069 جزئيان. استبعاد اتجاه أو تقاطع من الإقلاع مع حفظ LDA وإعادة المراجعة. tests/evidence/exclusions196.txt. لا تغيير في النسبة أو ترتيب الاعتمادات.
197 · A10-P2 جزئي. تسجيل مسافة الهبوط المعلنة عند الملامسة وفحص موقع التوقف من العتبة. تبقى موانع المراجع والهندسة في CLOSURE.md. 109/200.
198 · A10-P2 وR021 جزئيان. ربط ASDA بحد رفض الإقلاع وتصحيح مسافة آخر خطوة للكبح. لا اعتماد هندسي جديد. 109/200. tests/evidence/asda198.txt.

199 · A10-P2 · توحيد هامش المدرج في نافذة المدرج وFDR وفصل طول الرصف. [الأدلة والموانع](tests/evidence/margin199.txt). بقي 109/200.

200 · A10-P2 · رفض مسافة الهبوط المتجاوزة للرصف بعد العتبة مع إبقاء الإدخالات القديمة. [الدليل](tests/evidence/span200.txt). 109/200.

201 · A10-P2 · [نتائج المدينة المنورة](tests/evidence/madinah201.txt). بقي 109/200. راجع الإصدار الساري وهندسة العتبات والتقاطعات ومسافات الكويت في الدورة التالية قبل 35.12.

202 · A10-P2 · [حماية طلب البطاقة والمقارنة](tests/evidence/offer202.txt). 109/200. راجع جداول الكويت وتعارضات هندسة المدرج والتقاطعات في الدورة التالية قبل 35.12.

203 · راجعت مانع A10-P2. لم أجد جدول AD 2.13 ساريًا للكويت 16/34، ولا تحسم SUP 08/25 المسافات. يلزم أيضاً مصدر هندسة التقاطعات وتسوية التعارضات العشرة، ولا تعالجها اختبارات إضافية ببيانات مفترضة. أبقيت A10-P2 و35.12 مفتوحين وفق قاعدة الانتقال 2. أعد الفحص بداية كل دورة وعد عند توفر الأدلة. البديل المستقل 35.8 بعد A10-P1. [نتائج الاستيراد](tests/evidence/weather203.txt). 109/200.

204 · 35.8 · [اختبارات توقيت النشرات](tests/evidence/weather204.txt). 109/200. لا يعادل ETA الوجهة موعد الوصول للبديل. يبقى فحص تقادم الرصد وNOTAM والرياح والحرارة. لم يظهر عند إعادة البحث جدول رسمي يحسم الكويت 16/34، يبقى مانع A10-P2 و35.12.
