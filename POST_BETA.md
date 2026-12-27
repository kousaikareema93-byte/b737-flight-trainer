# Post-beta acceptance supplement to the 21 workstreams, 35 axes and TRACE_200
72 pre-test gates (training only). Import export 8 unchanged. Reproduce GS 4.18 ±0.02 kt and H delta −7.1 ±0.1 m. Touch both pedals 100%, release and tap RUN. Require retained input, decreasing GS to zero within 2 simulated seconds, positive elapsed time and no automatic clearance. Explicitly recover outside ±6 m and ±6° to H, stop within the original 52–78 m zone, obtain Ground clearance and drive to S1 under 10 kt (4 kt near stand), within 4 m lateral and 5 m longitudinal, zero GS. Require parking clearance, brake, alternate power, shutdown, both reviews, completion, retained contact and historical points. No internal state injection. Actual Android independent. Prior M1–M3, B1 and G1 still apply.

72a. The old touch center handler zeroed toe sliders at finger release. RUN rejected EXIT beyond y=72 without both pedals at 100%, idle or equivalent brake. A forced pause there and the old recovery guidance also left no recovery for bad alignment. Old H display used y=65, orange line and last stop y=78. Use the displayed y=65 for both line and last permitted stop, tightening the old upper limit. Same ±6 m and ±6° checks. Synthetic tug repositions at up to 1 m/s and 5°/s to 20 m before H (25 before docking target), stationary request only, no radio credit, brake cancels. This aid is neither aircraft physics nor a real towing procedure. Arrival toe sliders retain input, HOLD remains momentary. Speed, path and H violations recorded without a freeze. Off-route detection uses centre point only. Taxi-out still separate.
Export 8 offline Chromium 360: old and new same start. Old touch release and RUN returned 0%, GS 4.2. Revised retained 100%, stopped at −7.4 m. SIM TOW, self taxi to H 5.4 m short, Arrival Ground readback, S1 3.4 m short XTK 0, parking clearance, attempted shutdown denied before APU GEN, both engines stopped after transfer. Reviews and 16/16 closure with contact unchanged and 15 points in resulting export. Does not validate real Android or a fresh entire flight.

## Scope after batch 72
This is the supplemental register. MASTER_21, AXIS_COVERAGE, TRACE_200, RECURRING_ISSUES and their original evidence remain authoritative for unchanged rows. Stable baseline 22a1c2c, beta aace430196, backup 9ad5626. Status is local to these scenarios. Regression means a reported failure in a previously working path, not attribution to a particular revision. No Android retest yet.

|Finding|Priority|Work|Status|Observed or requested / evidence still needed|
|---|---|---|---|---|
|BETA-01|High|T16|Open|Stepwise flap extension, test gear and speed sequence|
|BETA-02|High|T16|Partially Implemented|Show flap limits throughout approach|
|BETA-03|High|T17|Partial 74|Go around actions beyond path tracking|
|BETA-04|High|T16|Partial 74|Gear and flap sequence after missed approach|
|BETA-05|High|T17|Partial 74|Missed approach notification and new clearance|
|BETA-06|High|T10|Open|Compare predictions at identical timestamps|
|BETA-07|High|T10|Partially Implemented|Reserve alert present, contingency guidance pending|
|BETA-08|High|T14|New Requirement|Autobrake selector and briefing|
|BETA-09|High|T14|Open|Reverse guidance and independent levers|
|BETA-10|High|T14,T15|Partially Implemented|Export 8 no brake lock required, other phases pending|
|BETA-11|High|T18,R064|Partially Implemented|Focused taxi-in map and controls, physical phone and taxi-out pending|
|BETA-12|Critical|IN3,T18|Partially Implemented|XTK and overrun events, recovery. Wheel geometry, boundaries at all exits pending|
|BETA-13|Critical|IN3,T18|Partially Implemented|H overrun retained, stop and re-approach required. Need fresh crossings both routes|
|BETA-14|Critical|T18,R059|Partially Implemented|Reproduced export 8, af8e345 recovered. Real phone retest pending|
|BETA-15|Critical|T18,R062|Partially Implemented|Arrival sliders retain touch value. HOLD still momentary. Test Android|
|BETA-16|High|T01|Partially Implemented|RUN rejection in FDR when recording and bounded event log, test all gates|
|BETA-17|Medium|T05|Open|Identify and explain purple 12 on PFD|

### Other work retained
A §§4–6 recovery, B §§7–11 T11/T18/T19 (19 stages, airport diagram, external views and hardware-style controls open). C §§12–17 T06–15, manual and assisted trials separate, genuine Autoland unverified, braking and spoilers open. D §§18–20 T02–10 performance and fuel open. E §§21–26 T16–19 procedures, levels, ATC, systems, securing. F §§27–31 T01/T20/T21 monitoring, replay, scoring, transport. G §32–33 requires per-device fidelity catalog, references and dependencies. H above. I §§35–38 and J §§39–42 use AC table below. No reduction of 35 axes, Dispatch, 3D cockpit, R055–068 or prior criteria.

Export 8 contains a retry. Planned landing 2966 vs contact 1689.96 kg gives −1276.04 kg. After contact to saved state 40.68 kg further burn. Final reserve 1800 vs saved 1649.28. No attribution to missed approach without paired runs.

## AC-01 to AC-10 • b199fe8
|Gate|Status|Evidence and exclusions|
|---|---|---|
|AC-01|Verified in Chromium|tests/hold72.py export 8, existing retry ID. Both PM reviews, contact and all prior points retained. SIM TOW is explicit recovery, not unassisted driving.|
|AC-02|Partially Implemented|upgrade_bundle33.py. Stable shell to development 10 flights/82 points incl. assignment; old beta to build 72 7/50 plus four rejected conflicts with no replacement. Not every device or schema.|
|AC-03|Partially Implemented|Failed before, touch release holds now. Refused RUN logged while VACATED. Other gates not exhausted.|
|AC-04|Verified in Chromium, direct assisted only|394bc21c88 VAW505 stages 1–16, DOCKED then secure, tests/evidence/OMAA-OEJN-VAW505.txt.|
|AC-05|Open|Intermediate F40 failed M2 at 920 fpm. Full M1 outstanding. R068 open.|
|AC-06|Open|Batch 74 VAW797 assisted retrials only. Full integrated GA procedure pending.|
|AC-07|Open|Matched fuel and braking measurements in DEVELOPMENT_PROGRESS.md. No reference calibration.|
|AC-08|Blocked|Requires physical phone. Emulation is not Android.|
|AC-09|Partially Implemented|95/200. No new closed criterion. Per-row historical implementation attribution remains incomplete.|
|AC-10|Verified for branch isolation|No main update. Release remains blocked.|

### Evidence delta for TRACE_200
Implementation af8e345 and b199fe8. Other rows retain their previous status and evidence without a new verdict. All deltas below use tests/hold72.py LAB=1 with export 8 except where named.

|IDs|Prior → now|Expected → observed|Remaining limitation|
|---|---|---|---|
|A04-V2, A23-V1,V2|Verified → Verified within scope|Two fingers 700 ms then release → 100/100. Map, six axes, ATC and clock inside 320×640, 390×844, 412×915, reversed sizes and 360×780. Zoom cycle returns to overview.|Browser emulation only. No acceptance of A04-P1/A23-P1.|
|IN1, IN5|Verified → Verified within prior scope|From EXIT stop before H, request BRAVO, stop inside S1 → H 3.2 m short, S1 3.4 m short, XTK zero. Parking clearance accepted.|No new departure or left exit run.|
|IN2, IN3, IN7|Open → Partially Implemented, still uncredited|After brake release event, retained 100%, initial tick 3.21 kt then zero within 2 s. 528 consecutive 0.1 s FDR ticks through H in one run, OFF_ROUTE, H_OVERRUN, PAUSE and rejection. APU transfer before shutdown.|No intersecting lanes, tyre geometry or complete power matrix.|
|A27-V1,V2,V3, IN10, 35.29|Historical statuses unchanged|See AC-02 above. Offline comparisons use actual exports in tests/upgrade_bundle33.py. Conflict test uses CHECK_CONFLICT=1 plus BETA_OLD and BETA_NEW asset directories.|No storage exhaustion or device migration claim.|

### خطة اختبار الهاتف
- تحقق من BETA b199fe8d06. صدّر نسخة احتياطية أولاً. استورد الملف 8 من الحفظ والاستكمال إن لم يكن موجوداً. لا تحذف حفظاً متعارضاً. اختر VAW861 بمعرّف يبدأ R95a6e89 في المرحلة 15. افتح المحاكاة وتحقق من FDR REC.
- GROUND يعرض الخريطة والتحكم. اختبر التكبير وتدوير الهاتف. اجعل الدفع صفراً، حرّك BRAKE BOTH إلى 100% ثم ارفع الإصبع وشغّل RUN. تحقق من وصول GS إلى صفر وبقاء 100%. لا تحتاج إلى Brake Lock.
- عند التوقف خارج المسار صفّر الفرامل والدفع وحرّر PARK ثم اضغط SIM TOW مرة واحدة وانتظر توقف السحب. هذه مساعدة افتراضية. يجب أن يبقى 20 م إلى H. استخدم 1× وتحرك بدفع خفيف. اخفض الدفع واكبح قبل الخط حتى VACATED. لا تعبر H.
- ارجع من GROUND إلى ATC. اطلب تصريح Arrival Ground وأعد قراءته مع النداء. حرّر الفرامل وتابع BRAVO إلى S1. راقب السرعة والمسافة، توقف داخل 5 م وبانحراف لا يتجاوز 4 م. اطلب موافقة الوقوف وثبّت PARK، تحقق من نقل الكهرباء قبل إطفاء المحركات، ثم أتم مراجعات PM والتأمين.
- صدّر FDR JSON من المحاكاة وصدّر كل الرحلات JSON مع النقاط من الحفظ والاستكمال. احتفظ بلقطة لأي رفض مع اسم الزر ووقت الحدث. عند اختبار الهبوط استخدم محاولة مستقلة تبدأ من الاقتراب النهائي من ملف يحوي النقطة، وافصل AP وA/T ولا تشغّل SIM FLARE. سجّل F30 وF40 بشكل مستقل وفق ACCEPTANCE_71.md. لا تغيّر الرحلة الأصلية.

### AC-04 update, superseding the earlier pending row
Verified in scope on b199fe8. VAW797, new OMAA–OEJN 871 NM assignment. All 16 stages via Chromium UI, ALPHA then BRAVO. Assisted SIM FLARE, not manual, not Autoland. Current full-run evidence in tests/evidence/OMAA-OEJN-VAW797.txt. FDR ends at rollout. Exit and stand evidence is visible UI plus subsequent snapshots and export, not continuous FDR. Reproduce with FORCE_LAB=1 CUE_REVIEW=1 LONG_ALPHA=1 ROLL_FLOW=1 STEP_CLIMB=1 TOGA=1 UI_TAXI=1 UI_CLIMB=1 UI_COMPLETE=1 DYNAMIC_GROUND=1 ORIGIN=OMAA SECOND_ROUTE=OEJN TRANSFER_ALL=1 KEEP_PACKAGE=/tmp/flight72.json python -u tests/public23.py. No automatic acceptance on later commits.
Final preview hold72 run on b199fe8, 511 TICK samples before Ground readback. H 5.5 m short, S1 3.9 m short. Export through FDR JSON and export all flights. Instructor review via إرسال للمدرب / ChatGPT. Do not send externally without reviewing.

## Batch 73 • source 95c8397 • BETA build v32.36.73

- T01/T10, IN9, R063, BETA-06/07 remain partial. Fuel Review under save/import uses one attempt's local checkpoints, simulation seconds, actual contact and snapshot amounts. A missing retry start never falls back to block. A stage 14 return interval is a measured period, not a counterfactual. tests/ledger73.py checked both export 8 and the VAW797 package offline on the preview. Unchanged flights, active ID, checkpoints and input bytes.
- VAW861 export 8 had 2916.45 kg inherited at the retry start and consumed 1267.17 kg through save. Between the GA snapshot at 3164.6 s and the subsequent stage 14 at 3902.2 s the drop was 886.58 kg. The observed 40.68 kg after contact includes braking, exit, and time on the ground. No matched direct baseline for that original attempt. No conversion of the VAW797 delta to VAW861.
- T05/BETA-17 partially verified. instruments.js reads Motion.target. Final VNAV target in motion.js uses Air.end(f).elev. In airports.js OTHH 34R is 12 ft. tests/contact861.py LAB=1 PFD_SOURCE=1 with export 7 checked 12 FT, SIM RWY and the expandable explanation. Assisted 311.84 fpm, IAS 139.77 GS 133.09 N1 20. This is exercise geometry. No reference or Android legibility acceptance.
- AC-01 regression tests/hold72.py LAB=1 with export 8 at 95c8397. 513 FDR ticks through H, 100/100 retained after touch, zero GS, H 5.3 m short, S1 2.6 m short. Shutdown and closure 16/16 with 15 resulting points. AC-02 incremental upgrade from build 72 to 73 compared 10 flights, 82 points, active ID offline. AC-04 latest full run b199fe8, not repeated on 95c8397. Branch main unchanged. Physical Android and release gates remain open.
- T17/T20 AC-06/07. Run tests/paired73.py with the same VAW797 export from batch 72 separately under MISSES=0, 1, 2 and SAVE_RECORD pointing to different local files. Compare downloads in order with tests/compare73.py. See tests/evidence/paired73.csv. Identical stage 14 entry at 7998.8 s, 60322.87 kg, 5359.87 kg fuel, F30, same wind, track, configuration, AP and A/T. Each extra GA commanded at entry after landing clearance. Each time request Approach, follow OUTBOUND/INBOUND, PM review, then new Tower clearance. All three use SIM FLARE. Actual contact fuel relative to direct decreased 985.907 kg after one and 1955.246 after two. Per-sample mass closure within 0.01 kg does not establish correct FF. **BETA-04 reproduced**. All sampled GA ticks kept F30 and gearTravel=1 with no pilot reconfiguration. The simulator allowed re-entry without verifying the intermediate configuration sequence. BETA-03/04/05 open. Do not interpret these times or fuel deltas as operational targets or independent tests of manual flight.
- Next test must distinguish level or descending flight from positive climb before gear guidance. Verify intermediate settings, missed altitude, fuel effect and a new clearance separately. No automatic gear/flap movement on behalf of the pilot. Repeat the paired trial after the procedure revision.
