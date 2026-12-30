# Post-108 extensions to MASTER_21
Keep all 35 axes, 200 criteria, AC01–10 and earlier open issues. Supplemental numbers refer to the user's post-108 sections. These checks confer no new engineering credit.

|Scope|Axes|Status and remaining test|
|---|---|---|
|1–3, 38–43 baselines, evidence, Android and continuity|1–3,26–33,35|PARTIAL. Maintain original matrix, preserve originals, require AC01–10 and approval before main.|
|4–6 dynamics, TOGA, manual F30/F40|11,12,15,16,19|PARTIAL. Reconcile card and force, repeat through rollout in multiple winds and weights.|
|7–9 takeoff, landing and Android|4,18,22,23|PARTIAL. Verify top, side and forward cues in motion, independent controls, PAPI, low height and touch on hardware.|
|10–16 FMC, VNAV, SPD/ALT INTV, LNAV, AFDS, ND|9,10,12,18–20|PARTIAL. Test ACT/MOD, individual constraints and interventions across phases, descent and capture.|
|17–18 ATC and voice|6,7,20,24|PARTIAL. Validate routing, readback, independent voice and text, replay.|
|19–22 radio height, ILS, approach, GA|18–21,24|PARTIAL. Simulated runway plane only. Manual ILS, radio tuning, dual-channel autoland, warnings and missed procedures open.|
|23–28 rollout, brakes, reverse, thrust and taxi|5,12,15,16|PARTIAL. Verify friction, anti-skid, spoilers, independent reverse, pedal override and stand recovery.|
|29–32 APU, electrical, systems and fuel|8,13–17,21,34|PARTIAL. Test power transfer, starts and phase budgets.|
|33–37 trainer, stages, clocks, save, FDR, replay and assessment|7,24–26,32|PARTIAL. Stage migration, independent grading, replay and export comparison open.|

## 109 · VAW757
Run tests/android109.py on FDR 5 and flights-only 3. See tests/evidence/android109.txt. Six flights, matching retry, completed stage 16. No original takeoff trace. At 50 ft sink was 706 fpm. First observed pull 2 at 26.7 ft, 2.6 s before contact. Sink decreased to 516 fpm, both levers still at 20% at contact. No unique attribution to pilot or dynamics. The single contact model cannot validate individual gear compression or bounce. Assessment.js previously returned NOT FULLY EVALUATED for every stopped landing without a tracked critical finding. The 900 fpm training flag is not acceptance of a 516 fpm landing.

Lever ARMED at contact refers to speed brake. Idle selected at the same motion timestamp after contact. UP at +0.1 s indicates modeled deployment, not measured surfaces. At +28.4 s both thrust levers were commanded to 100%. At +31.6 s SIM lock was set. At +33.2 s N1 77.6%, brake source switched to parking. All 120 stationary full-lever ticks have braking 1. Source device and intent are unknown. Ground logic holds zero GS with brakes. No evidence of automatic forward thrust. Keep lock and parking distinct from toe inputs.

APP rejected 16 times with SIM ILS off. ALT INTV released a level once, then rejected 14 times without VNAV level capture. RUN blocked 8 times before ground clearance and 17 for shutdown power preparation. Old APU rejection text lacks enough state to distinguish individual causes. Planned minus contact 1254.29 kg, then 117.93 kg to closure. L−R −438.526 kg. In operations.js APU drains left. Initial distribution, crossfeed history and earlier burns cannot be reconstructed from this partial recording.

## Isolated force experiment
In a disposable git archive apply python tests/envelope109.py, then from repository run node tests/strip109.js <archive> <original flights-only 1>. Columns in strip109.txt are mass kg, comparison °C, VR, N1, legacy/new required m, legacy/new modeled kg to V2. Uses 107 reference with local Mach, static-equivalent fuel load and common EFB/flight force. Temperature sensitivity is EFB-only. Old UI retry stopped before acceleration. perfValid recomputes required distance 2116 versus approved 1845 and invalidates the historical card. Preserve validation, version historical cards and require fresh review before changing policy. Do not deploy this experiment. See trip109.txt for connected VAW366 on b52698d after roll correction. 48 points and grades retained offline.
