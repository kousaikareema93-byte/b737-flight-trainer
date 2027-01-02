# Reference scope
737-800 NG classroom configuration. D6-27370-TBC Rev 10 (2002-09-30) identifier supplied by user. Only chapter 11 PDFs available. Other chapter numbering below is requested scope pending edition verification.
|Scope|Reference|Implementation / difference|Verification required|
|---|---|---|---|
|FMC|11.40, see docs/v28 and docs/v29|selected pages, incomplete variants|reference28, geo29, crossing29 and page review|
|Exterior, radio, ATC|1,5, NP/SP pending|virtual SOP, synthetic channels|ramp31, crew19, dynamic flight|
|Air, power, engines, fuel|2,6,7,12, NP.20.26–27 pending|relative duct loads, simplified GPU and motoring|network, ground25, cart27, actual curves missing|
|Controls, hydraulics, gear|9,13,14 pending|command model and training geometry|touch and hydraulic failures|
|AFDS, instruments|4,10 pending|approximate modes and graphics|trajectory and rendered checks|
|Ice, fire, warnings|3,8,15 pending|limited exercises|fault and linkage review|
|Performance|FCTM, aircraft-specific W&B and performance data pending|CLASSROOM only|no certified engine-out or obstacle validation|

v31 verification supplement — see TEST_RESULTS.md. Ramp, ATC persistence, cable interlock, relative load and command response passed classroom tests. ALPHA is a fictional exercise with no airport chart or AIRAC claim. PFD and ND corrections do not establish visual equivalence. Reference checks for the exact aircraft options and procedures remain open.
v31 published UI journey passed. Functional result only. No new aircraft reference evidence.

|Function|Source|Scope|Verification|
|---|---|---|---|
|Runway mismatch and reissue|Field requirement 6/8, no airline SOP or FCOM claim|Simulation-only interlock, compares instruction and FMC against plan. No real ATC or airport routing.|ground22.py Ground and Tower, isolated revisions + UI reissue passed|
v31.1 UI-only taxi reached Tower on VAW196. Synthetic map only. No airport-specific chart verification.
Held pitch pause publication is simulator interface behavior only. No Boeing procedural equivalence.
P1 VNAV SPD and LVL CHG acceleration in classroom model. Positive climb demand could produce a descent command after rotation. Limit the speed correction to level flight under modeled lift margin >= 1 with A/T and both engines running. This is not a real Boeing law. Inadequate lift still produces sink.
v31.3 checklist feedback and locking are simulator policy under user requirements 8 and 24. No aircraft checklist or operator SOP equivalence claimed.
v31.3 mobile evidence for phase reasons above fixed nav after scrolling, including landscape.

## v32 | D6-27370-TBC Rev 10 supplied extracts, NG GPS option
|Scope|Expected|Change and test|Limit|
|---|---|---|---|
|Visual / functional 11.40.9–13|POS REF GPS L/R 4L/5L, POS INIT 4R|Correct side, preserve copy over PREV, wrong side recovery and invalid position in public23 POS_CHECK|Educational messages, ARP or Operations position, no sensor accuracy validation|
|Procedural 11.40.9–13|REF AIRPORT, optional GATE|2L airport and manual 3L if supplied, 3R copies|Operations file is a simulator convention|
|Functional 11.40.14–16|CO ROUTE 2L, review changes before execution|Local catalog, unknown name rejected, pending edits, gap rejection and erase in public23 ROUTE_CHECK|Limited to compatible known rows, no proprietary database or exact software claim|
|Engineering, independent classroom model|Wind follows station|tests/wind32.js checks projected vectors and old saves|Linear interpolation, no forecast aloft|

v32 local library validation via COMPANY_CHECK=1 python tests/positions32.py on Pages. Positive recall into new compatible flight and negative route mismatch. Visual capture shows VIA / TO caption not precisely aligned above right-hand fixes. No claim of visual identity. No procedure database added.

## v32.1
|Area|Basis|Expected / implemented|Verification and limits|
|---|---|---|---|
|ATC safety|Master 6, simulated communications|Detect stale call context, preserve history, block incompatible ACK, request new clearance at rest|ground22 isolated Chromium scenarios. No real ATC or time-based expiration. Legacy cursor cannot establish historical runway.|
|RTE layout|D6-27370-TBC 11.40.14–16 subset|VIA left and TO right, hide unavailable list navigation|Synthetic rows only for local axis. No exact FMC variant claim.|
|Import|Training catalog policy|Detect source cycle, runway, revision or position differences|route321.js synthetic SimBrief-shaped data. No AIRAC authenticity verification.|
Touch input verification is simulator interaction only, not a Boeing flight-control response test. Active movement diagonal check and independent two-contact yoke checks passed.

## v32.2 | 737 NG classroom, U10-style subset
|Scope|Reference and applicability|Current change|Limits and check|
|---|---|---|---|
|Heading and wind|D6-27370-TBC 11.20.5, page dated 15 Oct 2001 in supplied chapter 11. Real IRS uses position-dependent magnetic variation.|Motion and selected PFD headings identified °T. Station projections use true runway headings, motion uses aircraft heading. Negative lateral air velocity means wind FROM RIGHT.|No magnetic solution without a validated model and epoch. wind32 and readiness22 cover signs. Interpolation is educational.|
|PERF INIT|11.40.27–28, U10.1 options|Guidance identifies LOAD, FUEL and OFP for initial weights and altitude.|Exercise TOW and final reserve differ from real FMC policies.|
|TAKEOFF REF|11.40.42–43 U10.1 options|Guidance depends on PERF completion and accepted EFB evidence.|Manual CLASSROOM inputs. No certified speeds or full variant equivalence.|
|Touch|Simulator UI only|One captured pointer per range|Synthetic Chromium touch, not aircraft response validation.|
v32.2 four-contact cancel verified with tests/axes322.py on Pages. This tests retained slider settings, not hydraulic braking forces.

## v32.3 imported distance handling
Simulator-specific validation, no Boeing minimum assumed. SimBrief-shaped JSON distances retained in NM to JS numeric precision, rounded only for display. A zero initial origin is allowed. Subsequent cumulative distances must increase. A reviewed short segment can be valid for LEGS yet outside the separate projected guidance envelope. pathPanel explains missing coordinates, revision, cumulative distance or geometry. The 1 NM projected step and 0.6 slope restrictions are legacy simulation constraints, not AIRAC rules. Existing rounded files cannot recover discarded precision without reimport.
Imported route test covers zero origin, 0.1 NM fractional leg and zero duplicate. The classroom projection cannot guide a 0.1 NM along-axis step.

## v32.4 | Classroom only
- Engineering: ALPHA is a synthetic straight corridor. Limits 20/10 kt and steering demand threshold 2.4 in the yaw model are exercise settings, not Boeing limitations. Symmetric braking slows, unequal braking also contributes to heading. Speed warning and exercise pause share the same limit. Recovery requires braking with actual deceleration. No tire, brake energy or anti-skid qualification.
- Visual/procedural: map shows independent toe commands, signed lateral and heading deviation expressed as sides, and current speed limit. ND requires compatible clearance. Ground22 covers branching using isolated fixtures. Public23 TURN_CHECK exercises actual touch inputs after normal readback.
- Navigation: geographic overshoot evaluated against spherical leg remaining distance rather than duplicated legacy axis. Projected guard unchanged. geo29 and link27 cover both. Route shape restrictions still apply before activation.
The ground lock is an educational freeze. Displayed IAS recomputed from simulated wind at zero ground speed. No certified stop-distance or real airport geometry.
v32.4 educational ALPHA guide and limits in docs/v32.4. No Boeing airframe fidelity claim.
v32.5 | ALPHA restart | simulator exercise only, no Boeing procedure | require idle and parking brake, renewed Ground clearance | ground22 and public23 RETRY_CHECK passed | synthetic geometry.
VNAV | educational rate bounds only | geo29.py close successive fixes and non-closing leg passed | no certified performance validation.
v32.6 | runway limit and Tower reissue | simulator protection only | ground22 stale clearance after 80 synthetic metres vs at hold | no real ATC or rejected takeoff procedure simulated.
LEGS | simulator spherical model, independent cosine check using radius 3440.065 NM | TURN_ROUTE verified adjacent distances and persistence only | no AIRAC or Boeing fidelity claim.
v32.7 | sphereLeg tangent and LNAV SIM FINAL | mathematical great-circle normal projected onto local east/north, synthetic 20 NM transition | geo29 tests tangent continuity and guards | no procedure or localizer claim. See docs/v32.7.
v32.8 | GA, ND, ATC | training-only outbound/inbound, geography from same spherical frame, no published missed approach or Boeing validation | geo29 + VAW602 UI | real procedure data absent.
v32.9 | PWA | browser Service Worker controller and Cache Storage, no aircraft applicability | cold329 controlled HTTP failures. SIM FINAL | synthetic 20 NM boundary | geo29 late fix guard, no procedure data.
v32.10 | SIM CROSS | classroom geographic intermediate fix transition | displayed IAS and altitude vs executed LEGS constraints, absolute XTK | geo29 isolated AT, A, B, window, overspeed and duplicate checks plus public23 UI. No certified tolerance or navigation source claim.
v32.11 | virtual operations workflow, no Boeing conformity claim | packet issue time, owner, mismatch routing and crew acceptance | ops3211 and briefing passed | per-document signatures and timing remain open.

## v32.12
|المجال|المرجع والنطاق|التطبيق والاختبار|القيد|
|---|---|---|---|
|HECA وOSAP|https://ourairports.com/data/ airports.csv وrunways.csv، لقطة 2026-12-18 حسب ساعة البيئة، معرفا 3183 و5302|قورنت كل حقول OSAP المستخرجة بالإصدار السابق وتطابقت وأضيفت ست نهايات مدارج HECA. رحلة public23|بيانات عامة للتدريب وليست AIP أو AIRAC أو إثباتاً لفتح المطار أو إتاحة المدرج|
|الجدولة|متطلبات المستخدم 34، لا مرجع Boeing|office3212، UTC وETE وتعارض الفترة المحددة ومراجعة الوثائق|لا زمن دوران أو موقع بوابة حقيقي، NOTAM غير متاح|
|VNAV|نموذج رياضي تعليمي للمسارات الجغرافية|geo29، إسقاط الرياح على اتجاه كل مقطع لاحق باستخدام TAS الحالي|لا توقعات رياح مستقبلية أو منحنيات أداء ملزمة، لا تحقق مرجعي من جهاز فعلي|

v32.13 · 34.22 جزئي. مصدر إحداثيات مراكز المطارات Fields من OurAirports. حساب المسافة المخططة من altDistance والاتجاه الحقيقي من sphereLeg. تقديم السجل ومراجعته إجراءات تعليمية خاصة بالتطبيق. لا إثبات لمطابقة FMC فعلي أو بيانات AIRAC أو صلاحية ممر جوي.
v32.14 · XTK is the absolute spherical leg cross-track distance. LEAD and PAST use signed remaining along-track distance at sequencing. Training model, no Boeing tolerance or true overflight implied.
v32.15 · 34.24 virtual airline exercise, no Boeing reference claimed. Local same-device requests tested in reissue3215, no remote dispatcher or in-flight amendment.
v32.16 · 34.24 virtual SOP. Reuse Bag.snapshot for 11 planning fields. No operational data source added. Office approval covers a specific proposal and EFB revision. Not a Boeing procedure.

## v32.17 · D6-27370-TBC · Chapter 11 Part 2
|الصفحات|المراجعة|التطبيق والحدود|
|---|---|---|
|11.40.9–10 POS INIT|البوابة الحقيقية مرتبطة بقاعدة الملاحة|رمز Ground Operations تجريبي فقط. من دون بيانات موقف لا تتغير إحداثيات ARP. لا تخمين لموقع البوابة|
|11.40.27–31 PERF INIT|GW وZFW متبادلان مع وقود الطائرة وRESERVES وCI 0–500|تكليف المكتب الجديد يعرض كغ كاملة لا صيغة xxx.x. طريقة الاحتياطي Alternate + Final سياسة تمرين. لا نموذج ECON من CI. تبقى الرحلات القديمة بأسلوبها السابق|
|11.40.58–59 TAKEOFF REF|مراجعة الرياح والميل واتجاه المدرج وحالته|اتجاه حقيقي من OurAirports للمدرج المخطط. المدخلات المرجعية لا تعيد حساب بطاقة EFB. لم تتوفر جداول أداء Boeing|
|الفصل 1 غير متاح هنا|POSITION حسب طلب المستخدم|مفتاح تدريبي ثلاثي بتمثيل SIM AC. لا تحقق من التوصيلات الفعلية أو الشكل أو الإضاءة الخارجية|
|EFB training overlay|35.6 user request|Simulated geographic dead reckoning only for active geographic routes. No Boeing display equivalence. Airborne tracking pending.|
|D6-27370-TBC 11.20.5–6, 11.40.10|Stationary IRS initialization and AC+DC loss|Manual GPS transfer tested. Four ticks and exact training position are illustrative. See RECOVERY_3219.md.|
|35.18 · D6-27370-TBC 11.20.5–6 prior review|IRS power loss|Battery backup for both simulated units tested. Transfer priority, preview and warnings are training aids. Chapter 6 hardware equivalence unverified.|
|35.18 · training model only|IDG loss with isolated buses|Chromium UI verified independent and dual faults. Chapters 6, 13 and configuration-specific transfer logic remain unverified.|
|35.6 / 35.26 · EFB teaching overlay|North-up heading and track, spherical active leg|Shared simulated position and routeCue, airport reference points only. No AIRAC or Boeing map equivalence.|
|35.27 speed preview|Simulator A/T feedback, no Boeing claim|Three nominal time constants from gain 0.065/s during descent. No energy guarantee. No new manual consulted.|
|20 / 35.27 live descent|Training model only, ENGINEERING.md v32.24|Two synthetic LEGS restrictions. No published procedure, AIRAC or Boeing performance data.|
|35.26 / 35.33 EFB GA|Training only, assessment.js and operations.js geoFrame|Phase from motion.ga, spherical distance to ARP and absolute cross-track from exercise axis. No missed-approach procedure or ground coordinates inferred.|
|35.27 Direct To|Training EFB only|Projected line joins current or execution position to selected point. No AIRAC or real clearance implied.|
|15/17/19/20 · v32.27|Existing simulator polar and energy balance, ENGINEERING.md|No new Boeing manual or engine deck. Synthetic probes and offline field report kept separate.|
|19/20/35 v32.28|assessment.js, crew.js|Synthetic axis and gates only. No Boeing authority, ILS signal or charted missed approach.|FIELD28.md|
|14,19,20,25,35 · v32.30|Existing classroom path, modeled runway dimensions and documented training parameters in ENGINEERING.md|No new Boeing references verified. Optional pitch and steering aids only. No certified autoland, real ILS or maintenance decision.|
v32.31 · R05–07 classroom grading only. 80-point pass and deductions are training rules, without Boeing certification or operational significance.
v32.32 · R04 classroom-only deceleration and symmetric reverse, engineering choices in ENGINEERING.md. No Boeing autobrake settings, stopping chart, certified reverser or runway data claimed.
v32.33 candidate · B–F, K–L. Classroom ALPHA geometry, synthetic N1 scale, voice markers and FF curve documented in ENGINEERING. No verified Boeing THR HLD, acceleration schedule or SID data used.

v32.33 dev · https://github.com/junzis/openap/blob/master/openap/data/engine/engines.csv row 11CM072 CFM56-7B26E, 117000 N, 0.986 and 1.213 kg/s at 85% and 100% per engine. Optional roll-only interpolation joins existing curve at 35% (exercise choice). Airborne and default model retain original saturation. Discontinuity at liftoff needs study. No certified consumption, flap schedule, reduction altitude or Boeing procedure claimed.

v32.33 climb lab · Ground drift from Motion.tick straight wheel geometry and .005 NM corridor. FD from d.director, actual angles d.bank and d.pitch. Positive rate d.vs > 0, gear from Crew.gear and loads. The 700/1300 ft test cues and flap detents are scenario inputs only. No new Boeing reference or certified retraction speeds.

v32.33 field regression · User export (private, not bundled), airports.js Fields.OMDB.ends['12L'] 121°T and Fields.OSDI.ends['05R'] 48°T. ALPHA remains synthetic. No new Boeing performance data.

### v32.34 development · actual flap extension
[B737 NG Systems Summary, Flight Controls, p.37](https://static1.1.sqspcdn.com/static/f/1003521/14628641/1318581726933/B737NG%2BFlight%2BControls.pdf#page=37), lower right 737-800/700IGW/737-900 IAS placard. Detents 1/2/5/10/15/25/30/40 correspond to 250/250/250/210/200/190/175/162 kt. Secondary summary only. Not operator performance data. No maneuver or retraction speeds inferred. Next larger detent during transit, 5 kt buffer, manual exercise pause and 1 NM ROLL advisory are local teaching choices.

v32.35 SIM ONLY. Arrival.speeds uses current ZFW plus remaining fuel. Air.polar uses the project's 124 m² wing, 1.225 kg/m³ reference density, wings level, CLmax = 1.50 + .035 × flap setting. VREF = ceil(1.3 × theoretical stall knots), VAPP = VREF + 5 kt. Factors are classroom assumptions, not manufacturer performance, wind correction or landing clearance. No stopping assurance. EFB and APPROACH REF share this calculation. Operator reports retain separate planned weight validation and manual CDU entry. Gear OFF behavior and final descent envelope are local simulator rules. No new Boeing manual reviewed.

## 182 · 737-800 passenger NG · source and conflict register

Verified 2027-01-01 UTC against the following publisher downloads. Recheck if the publisher changes the edition. Pinning a PDF does not establish applicability to a particular registration or an operator. Run `python tests/references182.py path-to-tcds.pdf path-to-acap.pdf` with the two original files. [Page and file checks](tests/evidence/references182.txt).

|Source and edition|Page and applicability|Decision and outstanding evidence|
|---|---|---|
|[EASA IM.A.120 issue 30, 28 Oct 2026](https://www.easa.europa.eu/en/downloads/7297/en#page=26) · [publication index](https://www.easa.europa.eu/en/document-library/type-certificates/aircraft-cs-25-cs-22-cs-23-cs-vla-cs-lsa/easaima120-boeing-737)|§4.1 pp.26–30 covers the passenger 737-800. Page 27 lists engine variants. Freighter changes start on p.31.|A03-P1/P2 and A15-P2. CFM56-7B alone cannot resolve the installed rating or transient response. Require an aircraft effectivity list and validated curves. Exclude the 737-8, BCF and the separate noise certificate.|
|[Same TCDS pp.28–29](https://www.easa.europa.eu/en/downloads/7297/en#page=28)|Page 28 refers CG range and airspeed limits to the AFM and datum to the W&B manual. Page 29 identifies AFM D631A001.J02 and maintenance manual D633A101.|A11-P1/P2, A12-P1/P2/P3, 34.10. No authority for the classroom loading arms, engine-out path, assumed temperature or operator MEL. Obtain applicable revisions, W&B, performance data, actual obstacles and operator-approved MEL separately.|
|[Boeing D6-58325-7 Rev C, October 2025](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/737NG_REV_C.pdf#page=25)|Printed 2-4 and 2-13, PDF 25 and 34. Aircraft characteristics and non-winglet exterior dimensions. Separate winglet drawing 2-14.|A03-P2, A18-P2, A22-P1. Do not infer cockpit panel geometry, tail configuration or certified operating weights from airport planning illustrations.|
|[Same Boeing ACAP, 4-6](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/737NG_REV_C.pdf#page=119)|PDF 119, §4.2.5, no-slip geometry for 737-800. Actual operational radii may be larger.|IN2, IN3, A05-P2. No conversion of synthetic taxi paths into actual stands or published taxi routes. Requires current airport surveys and charts.|
|[Same Boeing ACAP, 5-5 and 5-11](https://www.boeing.com/content/dam/boeing/v2/airports/acaps/737NG_REV_C.pdf#page=135)|PDF 135 and 141, §§5.1.4 and 5.2.4. Typical turnaround for 737-800 and -800W.|IN8, 34.26 and A08-P2. Planning illustrations cannot establish operator roles, required service intervals, duty limits or an electrical procedure.|

[Licensed manuals catalogue](https://services.boeing.com/training-solutions/flight-training/licensed-manuals) is an acquisition lead only. No accessible matched FCOM set beyond the earlier chapter 11 notes, option list, FCTM, operator SOP or aircraft-specific W&B was found. Preserve the historical page dates separately from the user-specified 2002 revision. A03-P1 and A03-P2 stay open. Recheck on receipt of authorized documents or an updated publisher edition. No new simulator constants derived.

## 184 · A10-P2 · UAE GCAA eAIP historical comparison only

Edition 2026-P12, reviewed 2027-01-01 UTC. HTML AD 2.13 tables, metres. [Fixture](tests/evidence/uae184.csv) and [comparison](tests/evidence/declared184.txt). Not current, no NOTAM review or operational validity. Never load this test fixture into performance calculations. Blank LDA is unspecified for intersection departures. FULL denotes the direction row and does not mean physical pavement length or standard entry.

- [OMDB](https://www.gcaa.gov.ae/en/ais/AIPHtmlFiles/AIP/Current/AIRACs/2026-P12/html/eAIP/AD-2.OMDB-en-GB.html) AD 2.13 notes 1–3 and 2.13.1. 48 rows. K9 unavailable on 30L. Full rows for 30R and 30L reference M15A/N12 and K17/M20 respectively. Entry restrictions and standard performance points differ. Example 12L physical 4351, direction TORA 4050, M1C TORA 3576.
- [OMAA](https://www.gcaa.gov.ae/en/ais/AIPHtmlFiles/AIP/Current/AIRACs/2026-P12/html/eAIP/AD-2.OMAA-en-GB.html) AD 2.13. 21 rows. Keep 31L E6 and H separate despite their similar declared distances.
- [OMSJ](https://www.gcaa.gov.ae/en/ais/AIPHtmlFiles/AIP/Current/AIRACs/2026-P12/html/eAIP/AD-2.OMSJ-en-GB.html) AD 2.13. Four rows. Both direction rows record 300 m displacement and 3760 m LDA. Project runway 12 records zero displacement, 30 records 300. Reconcile AD 2.12 and current declarations before any runtime correction.

Remaining airports listed by the audit. Before closure obtain dated effective editions, reconcile displaced thresholds, runway gradients and restrictions, then validate selection and invalidation in the EFB. Direction-level TORA cannot substitute for an intersection.

## 185 · Historical declarations audit · A10-P2

Publisher HTML tables and one numbered PDF page reviewed 2027-01-01 UTC. [Additional rows](tests/evidence/gulf185.csv) use metres and the same FULL convention as 184. Historical snapshots only. Effective dates do not establish continued validity on the simulated date. No current NOTAM reconciliation, runtime import or operational use.

- [Qatar AIM OTHH AD 2.13](https://aim.gov.qa/AIP/03-SEP-2026/AIP-30/2026-10-01-000000/html/eAIP/QA-AD-2-OTHH-mobile-en-GB.html) effective 1 Oct 2026, four threshold rows plus 27 intersection rows. Same entry A6 differs by 111 m between opposite directions. The intersection note requires pilot initiation and ATC approval subject to traffic and continuous visual contact. No automatic permission from a table row.
- [Bahrain AIM OBBI AD 2.13](https://aim.mtt.gov.bh/eAIP/2026-07-09-AIRAC/html/eAIP/OB-AD-2.OBBI-en-BH.html) 9 Jul 2026 edition. Four direction rows only. TORA 3964 m exceeds local length by 8 m on 12L and 30R. Keep the discrepancy visible. Do not clamp the publication or relax the EFB guard.
- [Jordan CARC OJAI AD 2.13](https://www.carc.gov.jo/sites/default/files/inline-files/airac-aip-amdt-26-2026.pdf#page=26) AIRAC AMDT 26/2026, printed AD 2.OJAI-14 dated 14 May 2026. Four direction rows. 08L and 26R TORA exceed the project length by 8 m. Neither this nor the Bahrain direction table establishes intersection availability.
- [Sharjah AD 2.12 and 2.13](https://www.gcaa.gov.ae/en/ais/AIPHtmlFiles/AIP/Current/AIRACs/2026-P12/html/eAIP/AD-2.OMSJ-en-GB.html) UAE GCAA 2026-P12. Spherical start-to-displaced-threshold check with radius 6371 km yields 299.5 m and 299.6 m. Both agree with 300 m to within 2 m. Project end 12 still records zero. Preserve the runtime geometry pending effective data and regression on historical flights.

Nine airports lack even historical coverage. Also require current dates, intersection restrictions, slopes and performance integration before acceptance.

## 186 · A10-P2 · Saudi SANS historical eAIP

[39 rows in metres](tests/evidence/sa186.csv). Publisher edition paths reviewed 2027-01-01 UTC. Section numbers identify HTML tables. Direction rows and listed intersections only. No assumption about unlisted entries, validity today, NOTAM or ATC permission.
- [OERK AD 2.13](https://aimss.sans.com.sa/assets/FileManagerFiles/AIP%20AMDT%2011_26_2026_12_10/eAIP/AD%202%20OERK%20RIYADH%20-%20KING%20KHALED%20INTERNATIONAL-en-US.html) · 2026-12-10
- [OEDF AD 2.13](https://aimss.sans.com.sa/assets/FileManagerFiles/AIRAC%20AIP%20AMDT%2011_26_2026_10_29/eAIP/AD%202%20OEDF%20DAMMAM%20-%20KING%20FAHD%20INTERNATIONAL-en-US.html?amdt=show) · 2026-10-29
- [OEJN AD 2.13](https://aimss.sans.com.sa/assets/FileManagerFiles/AIRAC%20AIP%20AMDT%2011_26_2026_10_29/eAIP/AD%202%20OEJN%20JEDDAH%20-%20KING%20ABDULAZIZ%20INTERNATIONAL-en-US.html) · 2026-10-29
- [OEMA AD 2.13](https://aimss.sans.com.sa/assets/FileManagerFiles/AIRAC%20AIP%20AMDT%2010_26_2026_10_01/eAIP/AD%202%20OEMA%20MADINAH%20-%20PRINCE%20MOHAMMAD%20BIN%20ABDULAZIZ%20INTERNATIONAL-en-US.html) · 2026-10-01

The Data Source Manager accepts a separate DECLARED comparison for a flight, registration, packet revision and departure end. Require matching physical length, unique entry labels, FULL with LDA, no intersection LDA, UTC validity at import/display and scheduled departure where available. Source authenticity and completeness cannot be inferred. Reference data do not replace calculated values, remove performance gates or constitute 35.12. The historical CSV files are never loaded by the app.

## 187 · Syria GACA historical eAIP · A10-P2

Initial edition SY-AIP-20261028T002236Z-cdec0a9a92c4 effective 28 Oct 2026 00:00 UTC. Reviewed 2027-01-01. The publisher offers a newer edition. These eight [direction records](tests/evidence/syria187.csv) are historical only. No operational validity, NOTAM clearance, intersection or geometry equivalence inferred.

- [OSDI AD 2.13](https://eaip.gaca.gov.sy/public/eaip/SY-AIP-20261028T002236Z-cdec0a9a92c4/section/59) normalizes the space in 05 R. The project includes 05R and 23L only. Quarantine 05L and 23R despite equal distances.
- [OSAP AD 2.13](https://eaip.gaca.gov.sy/public/eaip/SY-AIP-20261028T002236Z-cdec0a9a92c4/section/60) has two parallel pairs. Preserve A0157/25 on 09L and 27R. Different ASDA on 09R and 27L. Legacy 09 and 27 cannot be assigned a suffix from length or heading alone. Never silently migrate these saved routes.

The ten-airport audit reports missing exact catalog coverage. The Syria audit separately counts historical tables, including six unmatched rows. HECA, OKKK and OLBA remain without verified tables.

## 188 · A10-P2 · partial rows, never active performance inputs

Reviewed 2027-01-01 UTC. [Quarantined table](tests/evidence/partial188.csv) in metres, with explicit exclusions. Neither item establishes current validity or completes coverage.

- [Kuwait DGCA SUP 17/24, 4 Dec 2024, page 1](https://dgcawebappstg.blob.core.windows.net/upload/AIPSubPDF/live/120/SUP%2017-24.pdf#page=1) replaces [16/24](https://dgcawebappstg.blob.core.windows.net/upload/AIPSubPDF/live/119/AIP%20SUP%2016-24.pdf#page=1) for AD 2.OKKK-8 §2.13. Four direction rows only. Do not assign a single intersection remark to all three takeoff fields. No 16/34 coverage. Verify supersession against the current AIP.
- [Lebanon DGCA AIRAC 1/2021, 25 Mar 2021, AD 2.OLBA-6 §2.13](https://lb.ivao.aero/wp-content/uploads/2023/12/LB-AD-2.OLBA-en-GB.pdf#page=6) is a third-party training mirror. Provisional comparison only. Preserve NOT USED for 16 departure and 34 arrival. Do not infer declared values from geometry.
- HECA remains missing. The [JICA layout appendix](https://openjicareport.jica.go.jp/pdf/12065942.pdf#page=91) cites older Egypt AD 1.3 and does not establish AD 2.13.

ARRIVAL_LDA is an optional, independent reference attached to the destination end. Imported values are checked against current UTC and scheduled STD and ETA when available. Without a dated schedule only current validity is checked. No changes to landing approvals, FMC, aircraft state or runway identity. Mismatches are advisory until conflict and source review is complete.

### 189 · A10-P2
Imported references only. Block new departure approval on a missing exact entry, stale source or any TORA/TODA/ASDA discrepancy. FULL LDA can explicitly say NOT USED. Arrival review rejects a different LDA, NOT USED or expired applicability. A UTC rollover does not erase previously entered speeds. No new authoritative coverage. Named real intersections still need supported selection and geometry. HECA, current complete Kuwait and Beirut tables and prior direction conflicts remain open.

### 190 · A10-P2
Named entries from valid DECLARED references are selectable for external reports. Entry IDs alone do not establish physical offsets. No SIM-500 substitution or new airport coverage. Still need documented intersection coordinates, usable direction and valid declarations for all ends, including HECA, OKKK and OLBA.

### 192 · A10-P2 · Cairo historical cross-check
[DIRCAM, Manuel en route Afrique, AER 3.5.3 CAB-CAI, page 1, 07 SEP 23, HECA AGA Piste](https://www.dircam.dsae.defense.gouv.fr/images/Stories/Doc/ERA/4_AER_3.5.3-Lettre_C.pdf#page=1), reviewed 2027-01-01 UTC. [Six directions](tests/evidence/heca192.csv) in metres, published in pairs. Secondary dated page only. No verified end date, intersections or current Egyptian AD 2.13. Do not apply as live data. Four one-metre differences require reconciliation. The [inventory](tests/evidence/catalog192.txt) compares exact identifiers only. A TORA shorter than physical pavement can be intentional. No tolerance, automatic renaming or inference of distances from length.

### 193 · VAW678 · R075–R081
- [737 NG FCTM Rev 21, 30 Jun 2022, 3.33, PDF p.133](https://p7aviation.com/LMS/wp-content/uploads/2023/03/B737-NG-FCTM_Rev_21.pdf#page=133). Training sequence for flaps 5 is 1 then UP, with increasing IAS. No automatic flap movement. Later speed cue uses the simulator estimate of VREF40, not certified speeds.
- [GEK 116823 U10.8A, 13 Feb 2009, pp. 2-95–96](https://studylib.net/doc/27625416/737-fms-pilot-guide-u10.8a-size-modified) covers editable acceleration and engine-out heights. [Secondary NG FCOM 11.40 discussion](https://aviation.stackexchange.com/questions/81689/) for AFE and numeric limits. Not proof of exact operator software. No airline defaults inferred.
- SIM conventions: 3L/3R/4L with EXEC, reduction 800–9999 ft, both acceleration entries 400–9999 ft, RED <= ACC. EO range and single-engine control, FMA, MCP anticipation, N1 cap and energy model require matched reference validation. No operational use.

### 195 · A10-P2 · identifier resolution, checked 2027-01-02 UTC
[Syrian GACA eAIP OSAP](https://eaip.gaca.gov.sy/public/eaip/SY-AIP-20261028T002236Z-cdec0a9a92c4/section/60), initial edition effective 2026-10-28 00:00 UTC, PDF locator p.180, A0164/25, AD 2.12–13. Explicit redesignation 09 to 09R and 27 to 27L supersedes the unresolved identity in audit 187. ASDA 3015 and 2995 m respectively. The parallel 09L/27R pair remains excluded. Bearings 96.68/276.70 true differ from simulator 97.3/277.3. No geometry migration. The portal signals a newer edition, so no assertion of continuing operational validity. EFB declaration templates require both simRunway and published runway at OSAP. Old undifferentiated sources require review, flight IDs remain unchanged.

[Kuwait DGCA SUP 08/25](https://dgcawebappstg.blob.core.windows.net/upload/AIPSubPDF/live/139/SUP%2016%2034.pdf#page=1), 05 Aug 2025, p.1 §2, planned effect 30 Oct 2025. Announces 34/16 commissioning and temporary 33R/15L closure. No numerical declared distances or proof of present availability. Obtain applicable AD 2.13 and amendments before use.

### 196 · A10-P2 · exclusions
Historical examples in 184 (OMDB 30L K9) and 188 (OLBA 16) motivate explicit unavailability. No airport restriction hardcoded. In a dated DECLARED record, all three takeoff fields must explicitly say NOT USED together to indicate an exclusion. Missing values are not exclusions. A FULL exclusion cannot coexist with positive takeoff distances at a named entry. LDA remains independent. No new validity claims. Kuwait SUP 08/25 still lacks usable AD 2.13 figures for 16/34.

200 · A10-P2 · [فحص العتبة](tests/evidence/span200.txt). عشرة اتجاهات تحتاج مطابقة بيانات الرصف والعتبة مع إصدار AD 2.12 وAD 2.13 الساري قبل الاعتماد. تبقى مسافات الكويت وهندسة التقاطعات مفتوحة.

### 201 · OEMA · A10-P2
- [OEMA AD 2.12 and 2.13](https://aimss.sans.com.sa/assets/FileManagerFiles/AIRAC%20AIP%20AMDT%2010_26_2026_10_01/eAIP/AD%202%20OEMA%20MADINAH%20-%20PRINCE%20MOHAMMAD%20BIN%20ABDULAZIZ%20INTERNATIONAL-en-US.html) · 2026-10-01
SANS AIRAC AIP AMDT 10/26, HTML tables (unpaginated), checked 2027-01-02 UTC. AD 2.12 lists 4335 × 60 m for 17/35 and 3050 × 45 m for 18/36. AD 2.13 confirms the four FULL rows in sa186.csv. For 17 the 4335 m LDA exceeds SIM span 3785 by 550 m. 35 matches length and LDA. 18/36 differ from SIM length 3060 by 10 m. Edition-specific comparison only. Neither displacement removal nor current validity inferred. Verify applicable amendments and threshold coordinates before any geometry migration.

### 203 · 35.8
[NOAA AWC Product Info](https://aviationweather.gov/help/data/) · live HTML, METAR and TAF sections, no numbered pages or fixed edition, consulted 2027-01-02 UTC. UTC observation and issue groups, validity day/hour groups and midnight 24 convention. The trainer treats the end as exclusive and rejects ambiguous same-time replacements. This is an import policy, not a universal METAR lifetime. Before-period is a time label only, not instruction to disregard amendments. Imported files remain unauthenticated comparison data.
