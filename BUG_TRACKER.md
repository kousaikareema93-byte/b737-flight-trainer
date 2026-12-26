# Defects
- P0 Wheel binding uses first two inputs and primary pointer only. Lost capture renders all controls. Range changes lack wheel synchronization.
- P0 Radio index advances before the next phase, hiding the taxi instruction. Ground chart separate from ND. READY booleans hide both progress and blockers.
- P0 Prior GPU switch conflated cable and bus. No crew check. Partial v31 changes need combined checks. Verify saved flights without cable metadata.
- P0 Radio STBY empty, 21px letter spacing hides digit four, full rerender discards viewport. Retest repeated taps.
- P1 Air selector duplication, readback rigidity, limited simulated procedures. Audit remaining systems per MASTER_ISSUE_TRACKER.md.

## v31 retest
- Held command and range feedback corrected. Earlier test assumed an unset neutral axis was numeric. Verified command and attitude separately.
- Radio ACK now survives the station gap. Legacy recovery inferred only at Taxi with index 3 and a runway. Missing historic instructions cannot be recovered exactly.
- Simulator taxi checks now report specific blockers. Old station regression attempted movement in STBY. Test now selects ALT ON through the panel and clears GPU.
- Repaired overhead bleed row overlap. Exam, stations, radio, controlled vocabulary and repeated taps passed. Remaining risks include nonstandard readbacks, legacy data without cable status, real mobile browser gesture arbitration and airport-specific routing.
- Clearance Delivery snapshot ordering fixed. Before the change the pending record omitted the newly assigned code. A genuine change to a pending instruction still requires a new request.
Pages verification passed on v31. No physical phone results, no cloud access to device saves. Open issue to retest historical clearance after runway revision.

v31.1 P0. An acknowledged clearance could survive a runway mismatch because the radio cursor was sufficient. Resolved for stored Ground and Tower ACKs with tests in ground22. Legacy cursor-only saves cannot prove original runway after an edit. Dispatch revisions stay locked after motion begins. Reissue is a classroom procedure.
No remaining observed blocker in fresh UI journey through Taxi on OMDB–OEJN. Test revised takeoff and climb via UI next. Physical device still untested.
v31.2 candidate. Hold an input during auto pause and verify final telemetry. During v31.1 UI-only flight VAW397 takeoff READY the pause marker timed out at 25 seconds while holding pitch. Render deferral prevented the final update. Added a narrow refresh with pointer retained. Await full regression.
Held input pause corrected. VNAV SPD attempted descent during initial acceleration VAW194. Corrected and verified VAW677. Open limits include autothrottle energy model and equipment-specific AFDS behavior.
P0 stage-06.png from VAW159 showed a generic blocker despite a specific coach task. The mission view did not use phaseBlock. Confirmed preflight checks could be unchecked after liftoff but never rechecked. Freeze the two recorded responses after liftoff without setting either automatically.
Remaining UI improvement: generic phase title instruction can compete with current prerequisite. Use prerequisite-first guidance, especially start permission before the first starter action.

## v32
- P0 POS REF GPS values rendered on opposite side from active keys. Repositioned and added recoverable diagnostics. Cannot infer exact VAW302 keystrokes.
- P1 Missing stand identity / ARP ambiguity. Optional Operations record. Catalog and geographic ground map open.
- P1 Local OFP second route page unavailable, no saved route library. Allow edits against known segments only. Full airway database open.
- P1 Uniform flight wind despite station variation. Vector interpolation for motion. Dispatch profile still departure estimate.
- P2 Generic prompt competing with missing action. Suppressed during outstanding requirements. Full Exam review pending.
Assignment failure previously rebuilt form. Inline rejection preserves chosen airport, STAND_ONLY verified.
P2 visual review v32: RTE page 2 has TO caption offset from values and inner pagination alongside page title. Revisit when separating FMC pages from catalog rows.

## v32.1
- P0 Missing ACK at radio cursor could produce an invented legacy Taxi clearance from the current runway despite existing history. Reconstruct only for history-free legacy flights. Inconsistent modern history blocks movement until stopped reissue. Explicit pending Tower state prevents replaying Taxi during reissue.
- P0 Pending readback compared words only. Compare station, cursor, generated frequency, instruction and callsign when recorded. Old records without callsign remain readable.
- P2 Align right-hand TO heading and suppress no-op subpage captions when all rows fit.
P0 remaining: verify end-to-end steering and differential braking in the same active gesture as thrust. Current diagonal and second-contact tests are narrower.
Open P1 sim.js status X FROM R+ -11.7 KT on VAW579 landing. Signed convention ambiguous. Use explicit side and magnitude with tests against EFB and independent directions.

v32.2. Ambiguous signed R+ label replaced with pilot-relative direction. Multiple native sliders could compete for focus. Independent captures added. Stage glossary no longer issues TAKEOFF REF instructions during PERF INIT.
Correction to prior reports: v32 as a source was missing from the FIELD773 allowlist. That run tested generic persistence, not Taxi VAW773. Now fail on unsupported requested scenarios. VAW302 and VAW773 reconstructed and verified separately from v32.1.
Audit finding, needs reproduction: routeSheetExec compares < vs projectedRoute <= for consecutive distances. Rounded short navlog legs can pass CDU and fail imported navigation. Keep existing rejection of invalid coordinates.
v32.3 reproduced 220 + 0.1 NM becoming 220/220. Store original numeric sums, reject equal consecutive distances on EXEC and recall, explain unsupported geometry. Do not rewrite legacy records.
v32.3 short-leg defect corrected and tested. Source precision already lost in legacy imports requires reimport of originals. Automatic remediation of missing data is not attempted.
v32.4 P0 partial brake masked acceleration overspeed; inconsistent warning 30 vs exercise 20/10, no differential turn limit. P1 legacy overshoot could invalidate a geographic leg. Corrected and regression tested.
v32.4 P0 forced stop stale air data addressed. Taxi heading tolerance does not guarantee continued runway tracking. User must steer. Synthetic runway display scales by available TORA.
v32.4 legacy flight.py expected removed generic hint. Now checks the context coach and retains PM selection across mode changes.
v32.5 Fixed stale active Ground message and conflicting brake release guidance after corridor exit. Reset invalidates prior acknowledgements and pending calls while preserving history.
v32.6 P0 — atHold survives the roll as evidence of completed taxi. Reissue previously ignored distance rolled, so a stopped aircraft with a stale Tower clearance could request another on the runway. Guard the handler and display with the same recovery policy. Regression caught recursion in instruction generation, fixed by only resolving the squawk channel at Delivery.
v32.6 offline recovery and multi-turn programming regressions passed. Actual LNAV flight on this new route still unverified.
v32.7 P0/P1 — v32.6 VAW227 sequenced all three imported fixes but landing stage failed to complete. Geographic frame used changing direct-to bearing rather than a continuous along-track tangent, and last-leg guidance did not intercept the assessment corridor. Preserve scoring. No claim about the exact contact offset in the original run.
v32.8 GA previously switched geographic flights to integrated axis and left stale stage 13 reviews and ATC drafts. Fixed. Investigate intermittent initial offline reload when service worker may not control page.
v32.9 Cold install failure was invisible after addAll rejection. Retry atomic download once and report verified cache availability. Navigation now falls back on 5xx as well as offline. Earlier field failure not conclusively attributed.
v32.10 Crossing outcomes previously absent from review. Now includes observed values and rounded deviations. Isolated fixture originally lacked CRZ FL. VAW838 stage 12 missed transient play symbol so the browser test now also accepts visible elapsed time changing.
v32.11 no dedicated dispatch desk or change summary. Added desk, discrepancy links and durable revision mail. Replaced brittle PDF six-page test with per-page labels and combined vs individual totals. Source of repeated notification remains unknown.

## v32.12
- صححنا ترتيب مدارج الوصول في نموذج المكتب بعد أن كشف أول اختبار اختيار مدرج القاهرة برياح حلب. النسخة المعدلة تعرض مركبات المحطة نفسها في القائمة والوثائق.
- حُفظ نطاق المطارات القديم للبديل التلقائي في الخطط السابقة حتى لا يغير إدخال HECA حساب الرحلة عند تحميلها.
- كشف اختبار geo29 تهيئة GS جوية مع TAS متبقٍ من الأرض. أضيف TAS صريح لسيناريو الاختبار المعزول مع الحفاظ على اختبارات تضارب القيود.
- مفتوح ربط VIA الجغرافي بالملاحة وتعديل الحزم المرسلة ومقارنة دليل التشغيل واختبار Android فعلي.

v32.13 · كانت نقاط Via في الجدول تعدّل تقديرات OFP دون تقديم سجل إحداثيات للطيار. يتيح OFP الآن المراجعة الاختيارية لمسار المكتب. تظل المزامنة بعد تغيير إصدار الحزمة وقيود الانعطاف ومصادر الإجراءات مفتوحة.
v32.14 · The last 32 general events could lose early waypoint transitions before shutdown. Added optional bounded navHistory with escaped output and validation.
v32.15 · Source for revisions is the original issued schedule, not pilot-side amendments. Separate EFB and Dispatch history still needs reconciliation. Original archived flight remains resumable.
v32.16 · Dispatcher previously could reissue over divergent EFB planning inputs without reviewing differences. New gate checks current EFB revision and values against the reviewed proposal. Cross-tab concurrency remains open.
v32.17 · Fixed missing office gate, hardcoded CI, ambiguous TOW vs GW, false NO PERF LINK and PDF degree/arrow replacement. Still open actual stand positioning, EFB continuous aircraft updates, real device layout, licensed routes and performance.
v32.18 · OFP snapshot stale while motion runs. Refresh only telemetry and marker every 500 ms until map removed. Airborne verification remains open.
v32.19 · See RECOVERY_3219.md for IRS power versus injected fault, HYD scenario, engine telemetry, stale locator and review import. Old logs cannot identify trigger or which RTE field failed. Physical thermal recovery unimplemented.
35.18 · Previously only GPU warned before switching off. systems.js now compares buses and IRS power before commanded changes. Automatic failure injection is distinct. Source priority remains simplified.
35.18 · powerMap had used engine running alone to label IDG availability. Shared grid now separates availability, selection and breaker. Fault reset in the SIM reconnects selected available generation. No claim of actual breaker reset behavior.
35.26 · Replaced static orientation marker with heading symbol and added route context, Follow and Recenter. Auto-pause no longer rebuilds an open EFB map. Regional projection not conformal.
35.27 · Subsequent speed caps waited for sequencing. Added bounded lookahead. A/T saturation and real flight sequential verification remain open.
35.27 · v32.24 capped descent rate by energy balance after observed 251/244 kt. Retest high floors and low remaining approach distance. No certified energy model.
35.26 EFB · Generic GA label lacked phase and geometry. Stale airborne position could be mistaken for ground tracking. Ground coordinates remain outside airborne EFB model.
35.27 · EFB lacked pending/active Direct To distinction. Overlay follows CDU. ATC amendment remains independent.
v32.27 · FL350 dry level flight and LVL CHG overspeed reproduced. Energy corrections tested. Auxiliary-powered low speed protection, projected fuel and CLB tables unresolved.
v32.28 · FIELD28 02.1–6. Generic APP and direct-only display reproduced. GA fuel estimate remains optimistic.
v32.29 · Fixed stale dashboard literal. Previous worker confirmed presence only. No evidence identifying which files ran on a remote device.
v32.30 · R03 nominal sink persisted to contact on VNAV final. R04 BRAKES previously latched and touch pedal release retained position. R06 one undifferentiated excursion label and progression did not indicate critical landing result. R14 selected flaps alone sufficed and parked pulses did not move flaps after landing. Engineering notes list changes. No reconstruction of legacy contact cause. R05 portable checkpoint history, R06 detailed scoring and R07 comparison open.
v32.31 · R05 export previously omitted IndexedDB points. Unified JSON added. Open cross-store crash handling, physical Android, silent software issue attribution and complete stage rubric coverage.
v32.32 · R04 residual asymmetric pedal input can prevent arming. Show L/R values and require explicit release. Prototype disarmed wheel braking at CMD disconnect on touchdown. Separated the two states and retained go-around cancellation. Surface and failure cases still open.

v32.33 candidate · C ground A/T previously used speed feedback. Added ARM and SIM N1. D previous auto-rotation concern requires separating pitch from speed. Existing lift gate also needs pitch, lift margin, no braking and VR. B short ALPHA explained in ENGINEERING. J pending request replacement now asks before clearing. K procedural and zero-time takeoff should not get dynamic credit. Open actual retry and VAW667 exports missing, phase-scheduled clearances, RTO, THR HLD, flap sequencing, N2 image comparison, FF calibration and speech hardware.
Departure open · missing original R54718cbc report, THR HLD calibration, roll-to-air FF transition, staged flap/reduction sources, FD cues, authority-loss RTO, late procedural conversion and unified monitoring.
ALPHA-35 · A stop inside hold tolerance does not guarantee a straight takeoff. Projection advisory added, verify crosswinds, user corrections and RTO. FD-35 · speed schedule, calibrated thrust change, manual intercept validation and real device remain open.

VAW483-HOLD open. A stale atHold flag could mask invalid geometry from requiresGroundReset. Now stationary pre-roll invalid holds expose ALPHA recovery and specific conditions. PM reviews remain gated. Exact field cause unknown. VAW483-N1 wrong-key branch reproduced separately, fixed in candidate. ARR-33 positive distance after touchdown came from unsigned distance to threshold. Display now ends on validated touch, offset and findings retained.
VAW483 hold and PM · Reproduced and verified via private UI import. Corrected stale axis reuse on manual ALPHA restart and regenerated squawk disagreement. No automatic success, no grade penalty for axis mismatch. Original checkpoint retained. See TEST_RESULTS.

v32.34 · VAW483. Reproduced zero LVL CHG climb demand and intermediate snapshot overwrite. Both paths retested, see TEST_RESULTS. Manual acceleration in THR HLD can still exceed the margin after the trainee resumes. Open: selected versus actual speed explanations, prevention of premature extension on approach, hard touchdown control, storage growth and older readers rejecting repeated intermediate points.

v32.35 · A35.1 confirmed two independent PM blockers, stale generic gear prompt, duplicate rejection logs, active import selection, late descent geometry and GA point replacement. Keep A35.2–6 open. GA trial landed 409 kg below planned final reserve, requiring earlier forecast guidance. Other phases still need granular PM reasons. Timed point accumulation and older bundle readers remain limitations.

A36 arrival · Earlier gate only checked touch, speed under one knot and parking brake. No stand coordinates and no test of remaining buses after both IDGs disconnect. New dynamic stage entry requires BRAVO and alternate power. Historical saves already at parking retain legacy path. Missing emergency cutoff path, off-route recovery beyond stop zone, GPU service at S1, interactive multi-route map, turnaround, dedicated ramp channel and full hydraulic loss tests. VAW127 early flap extension warnings require deceleration windows and corrected pilot sequence. Recheck flare thrust and flap overspeed from #6 when available. Android physical validation outstanding.

A36.4 after 5971760. Final path guidance without flare had no intervention before surface contact. New hold guard and on-screen landing margin. The previous public23 test commanded flaps 30 before IAS responded, now waits for margin and actual travel. Still need progressive slowdown targets including low-speed margin in clean configuration and more winds/weights, manual crosswind, ILS, service failures, emergency shutdown and taxi intersections. No actual #6 closure data. Retain 200 criteria.

### VAW861
See RECURRING_ISSUES R039–046. ALT HOLD reverted to MCP following managed cruise capture. VNAV SPD demand did not use available thrust margin to accelerate. Candidate baaaf37 changes both. Retest intervention and resumed capture. High-altitude cap saturation and forecast residuals remain open. R038 file #6 is VAW483 only.

### 1c9e345
R055–064 in RECURRING_ISSUES. Baseline reproduction at 3.17°, not the original device. Keep unexplained ACT reset open. Full UI first GA run captured axis but failed ND SIM FINAL assertion because only imported corridors carried the label. Recheck synthetic leg with actual track within 3° and cross-track under .05 NM. No invented navigation data.
