# برنامج التطوير | أمر 35 محوراً
الخطة الرئيسية الحالية [MASTER_21](MASTER_21.md) بترتيب P0–P6. التطوير التجاري متوقف. تظل المحاور 1–35 وشروطها كاملة.
كل بند مفتوح جزئياً ما لم يسجل TEST_RESULTS تحققاً محدداً. راجع أيضاً MASTER_ISSUE_TRACKER.md وDEVELOPMENT_BACKLOG.md وCONTINUE_WORK.md.
- 1–3 الاستئناف، النسخة الاحتياطية، التدقيق والمراجع. راجع الملفات الثمانية ومصفوفات docs.
- P0 4–8، 18، 23، 28 المقود متعدد اللمس وربط المدخلات والسطوح، خريطة ALPHA، التصاريح الفعالة والتاريخ، الفريق والجاهزية وقوائم التحقق، أرقام PFD وND، مساحة الطيران واستئناف VAW773.
- P1 9–12 كل صفحات CDU ومفاتيحها، التوزيع والمستندات وPDF، الاتزان والتريم والمقارنة بين 36 تهيئة وحدود الأداء.
- P1 13–17 الكهرباء والهواء والضغط والمحركات والهيدروليك والوقود، اختبارات فقدان المصدر والأعطال والتوقف.
- P1 19–21 AFDS وFMA والمسار الجغرافي والتوجيه والهبوط والأنظمة والتحذيرات المتبقية.
- P2 22–25 اللوحات العشر، القيادة المتنقلة، التوجيه بحسب المستوى والمراحل الست عشرة.
- 26–27 اختبار رحلة بلا حقن للحالة، سيناريو السحب وعربة الهواء، المسارات والطقس، الهاتف والكمبيوتر والحفظ والتصدير والترقية دون اتصال.
- 29–33 كرر التدقيق والتنفيذ والتحقق ثم Git والنشر المحمي وتقرير عربي بالقيود والأدلة. لا تستخدم بيانات Boeing غير موثقة.
v31 checkpoint evidence in TEST_RESULTS.md covers part of P0. Keep the full dynamic user journey, real phones and aircraft reference verification open.
v31 published. Sections 26–28 verified in part using Chromium. Full dynamic UI-only and actual hardware still open.
v31.1 P0 stored departure clearance mismatch addressed. Continue user-only dynamic testing and P1/P2.
26 UI dynamic through stage 8 tested locally. Published UI dynamic through stage 7 and Taxi ACK. No airborne dynamic UI acceptance yet.
26/27 extended UI dynamic acceptance in progress. Preserve procedural branch.
26 fresh UI dynamic scenario now verified locally, other routes and failures remain open.
26/27 documented v31.2 UI-only dynamic evidence for two destinations. Still no physical devices or real airport surface routing.
P0 verified visibility after user scroll. Preserve coverage of captured controls and disabled gates.

## VAW302 / OKKK–OJAI
- P0 GPS POS copy, wrong side and error recovery, preserve scratch across pages. Verify each airport and saved Taxi.
- P1 Stand provenance → assignment/OFP/POS/map. Open authorized catalog, actual stand geometry and taxi paths.
- P1 Local CO ROUTE and RTE second page. Open airway expansion, procedure transitions, ILS, route geometry through ND/PROG/AFDS, SimBrief revisions.
- P1 Station wind vs runway, fuel and load cross-checks. Open integrated wind planning and authorized performance.
- P2 Stage-specific prompts vs generic hints, Exam isolation. Retain prior systems, cockpit, touch and full-flight work.
P0 v32 -- saved route compatibility and mobile panel fit tests extended. Continue with stale clearances and yoke during active turns.
v32.1 P0 history validation, P1 import compatibility tests and P2 RTE labels. Keep multi-axis turns, wind planning, authorized procedures, AFDS and remaining master work open.
P0 mobile diagonal input verified during isolated ground movement. Open real-flight concurrent steering, thrust and differential toe brakes; Android hardware not available.
v32.2 P0 concurrent touch, P1 true wind and P2 coach context. Open exact magnetic variation, aloft forecast planning, live device, AFDS, route and procedure integration.
Next P1: reconcile routeSheetExec allowing equal cumulative distances with projectedRoute rejecting them. Distinguish rounded distance and duplicate fixes. Preserve valid endpoints. Check LEGS/ND/PROG activation with synthetic geographic routes.
v32.3 P1 preserve fractional navlog distances. Still open: decouple geographic guidance from legacy projection, evaluate curved/backtracking routes, test actual licensed procedure data.
P0 active taxi turns and stopping distances need sustained steering trials beyond captured inputs. P1 full geographic steering and forecast-aware planning remain open.
v32.4 P0 steering, braking, ground map feedback, P1 geographic overshoot. Further work: curved routes, sustained turn corridors, non-straight approach transitions, device validation and previous master items.
P2 next: separate trajectory errors from stop-state display, test narrow landscape readability, preserve P0 touch. Continue P1 spherical guidance, route constraints and AFDS.
v32.5 P0 ALPHA reset, clearance lifecycle and touch recovery. Remaining P0 failed roll recovery in full UI, P1 VNAV constraints, P2 device checks.
P1 geographic VNAV conflict branch tested on cloned TEST1/TEST2, synthetic constraints only. Multi-turn full UI validation remains open.
v32.6 P0 stale Tower after movement and reset. P1 verify multi-turn geometry through UI. P2 test landscape guidance with old clearance history.
v32.6 P0 offline stop and recovery, P1 geographic LEGS checks and P2 landscape reload passed. Live turns and device ergonomics open.
v32.7 P0 offline cold browser restart after Ground renewal. P1 geographic tangent, terminal LNAV and ND/PROG. P2 SIM FINAL indication. Remaining work includes constrained multi-turn paths, off-axis extremes, AFDS and hardware tests.
v32.8 P0 offline verification, P1 spherical GA transition, P2 GA ND. Still open cold SW timing, late constrained turns, real-device verification and previous tasks.
v32.9 P0 cold install status and retry plus cached navigation for server failure. P1 isolated constrained late waypoint. Remaining live constraint tracking, crosswind and device validation stay open.
v32.10 P0 v32.9 restart verified, P1 actual geographic fix crossing observations, P2 Arabic feedback. Remaining consecutive descent constraints, speed intervention, history retention, hardware and master tasks.

## 34 · Airline Operations & Flight Dispatch Center
النطاق المستخلص من المتطلبات المتاحة في المحادثة. لا توجد مواصفات مستقلة باسم المركز في المستودع قبل هذه الدفعة. لا تسقط أي متطلبات لاحقة.
- [x] 34.1 الوصول من EFB إلى مركز الرحلة النشطة والاستلام اليدوي.
- [x] 34.2 عرض الجهات المسؤولة عن المستندات الخمسة ورقم الإصدار ووقت إصدار الحزمة.
- [x] 34.3 كشف تعارض Load Control وإحالة الطيار للمستند وطلب تصحيح.
- [x] 34.4 إظهار حالة مراجعة المستندات ومتابعة الاعتماد اليدوي.
- [x] 34.5 تسجيل فرق الركاب وإبطال الاعتماد بعد LMC.
- [x] 34.6 استعادة سجل التغييرات دون اتصال والتحقق من عرض الأزرار على الهاتف.
- [ ] 34.7 سجل إصدار مستقل لكل مستند، مصدر البيانات وصلاحيتها وسبب المراجعة وتوقيع الجهة وتاريخ الموافقة.
- [ ] 34.8 لوحة تكليف متعددة الرحلات والتسجيلات والتجهيزات والأوقات والبوابات والمواقف الموثقة وربط الموقع.
- [ ] 34.9 مقارنة البدائل والطقس والقيود والوقود وبيانات المدرج واتخاذ القرار مع أسباب الاستبعاد.
- [ ] 34.10 صيانة وMEL/CDL وNOTAM وتقارير الطقس المستوردة وفترات الصلاحية وحالات المنع.
- [ ] 34.11 مسار OFP والملاحة المستوردة وإصدارات البيانات، مزامنة EFB وFMC مع الحفاظ على الإدخال اليدوي.
- [ ] 34.12 تسليمات وتأكيدات مستقلة بين Operations وDispatcher وLoad Control وMaintenance وFueling وGround وCabin وATC والطيارين.
- [ ] 34.13 التحقق من فروق كل تعديل بما فيها الحمولة والتوزيع وCG وTrim والمدارج والوقود والطقس وأثرها على الأداء والاعتمادات.
- [ ] 34.14 أرشيف كل إصدار ومستند PDF وفروق الإصدار وسجل القبول والرفض والتصدير والاستيراد.
- [ ] 34.15 اختبار رحلة كاملة عبر المركز وتعدد الرحلات واستقلال Exam Mode واستئناف الهاتف الحقيقي.

## قاعدة كل دورة
قارن الفرعين بنقطة البداية المحفوظة. سجّل الالتزامات الجديدة ونتائج الاختبار وأي عائق. حدّث AXIS_COVERAGE.md وأضف الأدلة. لا تعِد إصدار تقرير قديم عند غياب التغييرات. لا تُحسب إعادة الاختبار كتطوير جديد.

### توسيع المعايير بناء على طلب مكتب مستقل بعد v32.11
- [x] 34.16 الوصول قبل أول رحلة وعزل مسودات Dispatcher عن Pilot وعرض الاثنين في Full Operation ضمن المتصفح.
- [x] 34.17 حفظ الجدول المحلي واكتشاف تعارض الموارد زمنياً والسماح بفترة لاحقة. لا تشمل أهلية الطاقم.
- [x] 34.18 رسم مطارات وإضافة وحذف مقطع من الخريطة وحساب المسافة والزمن والوقود ودعم السحب والتكبير بإصبعين.
- [x] 34.19 إعادة مراجعة مستقلة قبل التسليم مع سبب وإبطال انتقائي لنموذج تغيير Extra Fuel.
- [x] 34.20 منع الإرسال قبل المراجعة واستلام الطيار يدوياً بعد إعادة تحميل دون اتصال.
- [x] 34.21 مطابقة OSAP بلقطة OurAirports وإدخال HECA وتنفيذ حلب–القاهرة من مكتب العمليات حتى Secure في Chromium.
- [ ] 34.22 خريطة نقاط ملاحية وممرات مرخصة وإرسالها إلى FMC وND والمزامنة عند التعديل.
- [ ] 34.23 إدارة الأسطول وأهلية الطواقم وتناوب الرحلات وانتقال الطائرة بين المطارات وضبط تاريخ الوصول بعد منتصف الليل.
- [ ] 34.24 تعديل بعد الإصدار مع توجيه الطلبات بين الدورين ومراجعة عدم تغيير أصل رحلة قائمة وتوحيد سجل المراجعات.
- [ ] 34.25 مزامنة موقف حقيقي مع Ground وATC وإرجاع حالة الرحلة وسجلها الكامل إلى المكتب.
- [ ] 34.26 قيود الرحلات غير القابلة للتنفيذ والتحقق من زمن المناوبة والتوقف الأرضي حسب مصادر المشغل.
- [ ] 34.27 استيراد حزم المكتب والجداول بعد النسخ الاحتياطي وإدارة تعارضات الحفظ المتزامن.
تظل المحاور 1–33 وكل تفاصيل الطلبات السابقة مفتوحة حسب الأدلة. الأدوار واجهات تدريبية محلية وليست نظام صلاحيات.
تقدم 34.22 في v32.13 يشمل مراجعة ARP يدوياً عبر OFP وإدخال DCT في CDU والتحقق من الشاشات. المعيار ما زال مفتوحاً.
34.22 · Verify airborne sequencing and postflight preservation separately from ARP route transfer. Keep licensed procedures and revisions open.
v32.15 · 34.24 partial. Pilot request and dispatcher reply with separate reissue tested. Continue pilot-side change comparison and unified audit history without overwriting original flights.
v32.16 · 34.24 comparison and decision history implemented. Full cross-role chronological audit including legacy records and proposal withdrawal still open.

## 35 · اختبار Android · VAW702 · OMDB–OSDI
كل معيار عينة تحقق محددة. تبقى التفاصيل الأوسع أدناه مفتوحة ولو نجحت العينة.
- [x] 35.1 سحب طلب قيد المراجعة وإبطال المسودة وحفظ التسلسل وإتاحة طلب جديد دون اتصال.
- [x] 35.2 التمييز بين Gate وStand في ASSIGN وOFP وإدخال بوابة المكتب التدريبية في POS INIT بعد REF AIRPORT.
- [ ] 35.3 إحداثيات موقف موثوقة وتحرك Pushback وTaxi من الموقف وربط تصريح الفريق الأرضي بالموقع.
- [ ] 35.4 مسار جغرافي موحد لجميع الرحلات بما فيها المباشرة وWaypoints وAirways وVOR وNDB وإجراءات SID وSTAR وApproach المرخصة وقيود التعديل الجوي.
- [x] 35.5 خريطة OFP للمنشأ والوجهة والبديل ومسافات واتجاهات مقاطع المطار، وتكبيرها والتحقق من تطابق المقاطع مع CDU بعد إعادة التحميل دون اتصال.
- [ ] 35.6 ربط حي لموقع الطائرة والتقدم وTOC وTOD والانحراف بالمقاطع والإجراءات عبر كامل الرحلة وفحص اللمس المتعدد داخل EFB.
- [x] 35.7 تصدير سجل ARP يتضمن إحداثيات واتجاهاً حقيقياً ومسافات وزمناً ووقوداً تقديريين، وفحص نص PDF لرحلة VAW702 دون علامة استفهام بديلة.
- [ ] 35.8 توثيق صلاحية METAR وTAF وNOTAM والرياح الحقيقية والمغناطيسية والحرارة على المسار والتحقق من التقارير القديمة.
- [x] 35.9 رفض TOW كمدخل GW في الرحلة المختبرة، حساب ZFW من GW وعرض الأوزان ومراجعة RSV مستقلة عن FINAL.
- [x] 35.10 اختبار حساب GW من ZFW ورفض CI خاطئ وقبول قيمة صحيحة غير 30 في رحلة كاملة.
- [ ] 35.11 N1 LIMIT وSEL TEMP وCLB وDerate وفق تجهيز ومصدر أداء مرجعي معتمد.
- [ ] 35.12 TORA وTODA وASDA والتقاطعات والميل الفعلي والتحقق من أثر التعديلات ومنع النتائج القديمة.
- [x] 35.13 اختبار STROBE & STEADY وSTEADY وOFF عند انقطاع الكهرباء وعودتها ضمن نموذج SIM AC.
- [ ] 35.14 مراجعة المدرب واللوحات الفعلية ومرحلة Before Start وإضاءة خارجية وتكبير واستعادة موضع CDU وPDF على Android حقيقي.
- [x] 35.15 إنشاء VAW702 من الواجهة حتى Before Start ومقارنة بطاقة الأداء وترقية الحفظ دون اتصال لنسخ VAW702 وVAW302 وVAW773.
تظل متطلبات المشغل والصلاحيات والتسلسل الموحد لجميع المستندات ومراحلها ضمن 34 مع توثيق التقدم في 35.1. لا تغلق 1–34 أو توقف الجدولة. استمر في قيود النزول المتتالية في VNAV. مرجع العمل التفصيلي MASTER_TASKS.md ونقطة البدء NEXT_ACTION.md.
v32.18 · 35.6 partial. Validate an airborne imported route through turns and pause with live map open, including XTK and TOC/TOD. Keep remaining tasks open.

## Post v32.18 · A–S · تتبع تكميلي دون حذف المعايير السابقة
التفاصيل والقيود في RECOVERY_3219.md وTEST_RESULTS.md. كل معيار يشير إلى الجزء المقابل بكامل متطلباته المفتوحة.
- [x] 35.16 A/B حفظ نسخة خاصة من التقرير المضمّن واستيراد الحالة دون استبدال المعرّف أو تصفير المرحلة.
- [x] 35.17 C إعادة إنتاج عطل مزدوج وفصل حقن العطل عن التبديل وتحقق قبول الموقع وعودة NAV بعد إعادة التحميل دون اتصال.
- [ ] 35.18 D انقطاع AC/DC وعودة التغذية ونقل المصادر المتكرر والأعطال مع كل تشكيلات الشبكة.
- [ ] 35.19 E اختبار كل حقول CDU وتحديد كل مفتاح في الاستعادة والتحقق من مسار الأخطاء.
- [ ] 35.20 F تزامن المحركات والوقود عبر التوقف وجميع سرعات الساعتين والحفظ.
- [x] 35.21 G اختبار إزالة علم SIM HYD A HOT ثم تفعيل مضخات المحرك والتحقق من جاهزية التاكسي. النموذج الحراري خارج هذا الاختبار.
- [ ] 35.22 G/H نموذج الحرارة والضغط ومصادر الهواء وكافة سيناريوهات السحب والاستعادة.
- [ ] 35.23 I تشخيص متكيف لكل مرحلة ومستوى بما فيها الاختبار المستقل.
- [ ] 35.24 J استقلال النص الراديوي والتحقق من تغيير التردد والتصريح والرمز.
- [ ] 35.25 K تغطية الصفوف الإلزامية والإرشادية لكل مراحل الجاهزية السبع.
- [x] 35.26 L التتبع الجغرافي والانعطاف والتوسيط واتجاه الرمز والانحراف حتى Go-Around.
- [ ] 35.27 M قيود VNAV المتتالية وتغيير المسار والمدرج والتصريح عبر الرحلة.
- [ ] 35.28 N جميع اختبارات الهاتف العمودية والأفقية وAndroid الفعلي.
- [ ] 35.29 O استيراد النسخ المكررة والملفات الناقصة وفشل التخزين والتحقق من عزل الرحلات.
- [x] 35.30 P1 متابعة نسخة التقرير من مرحلة 7 حتى التأمين عبر الواجهة.
- [x] 35.31 P2 رحلة نظيفة من مكتب العمليات حتى إغلاق الحزمة في Chromium.
- [ ] 35.32 P3 جميع الاختبارات السلبية بما فيها فقد الوقود والهواء أثناء البدء.
- [x] 35.33 P4 تكامل الخرائط والتحكم وقيود النزول مع الرحلة الكاملة.
- [ ] 35.34 P5 اختبار النشر والترقية والتراجع الفعلي وهاتف حقيقي.
- [ ] 35.35 Q مراجعة المراجع الفنية الأخرى والإجراءات والفروق الهندسية.
- [ ] 35.36 R/S استدامة التحقق وسجل الفروق والإصدارات حتى إغلاق جميع المتطلبات.
v32.20 · 35.18 partial. Repeated ground transfers, intentional outage, isolation and cancellation tested. Still test injected IDG failures with tie isolated, automatic trips and restoration during flight.
v32.21 · 35.18 partial. Ground IDG 1, IDG 2 and dual loss tested with tie isolated, battery on and APU selected. Still open airborne failure transitions, battery unavailable and alternative source combinations.
v32.22 · 35.6 and 35.26 partial. North-up live flight map through OLBA. Still verify full descent, touchdown, missed approach and manual pan after Follow. 34 pilot package map enhanced without changing approval policy.
v32.23 · 90/188 unchanged. 35.27 partial. Next fly two descent gates using UI only, verify speed residuals and route changes. 35.34 local rollback passed, hardware remains. Axis 22/23 final phase after systems stability: seated first-person cockpit, free look forward/overhead/pedestal/sides, zoom, mobile camera and direct controls sharing existing systems. No rebuild yet.
v32.24 · Axis 20 consecutive live descent verified in two scenarios. 91/188. 35.27 remains partial pending route/runway/reclearance changes. 35.33 EFB tracking during GA still open. Axis 34 unchanged.
v32.25 · 35.26 and 35.33 verified in the synthetic exercise (v32.22 rotation + v32.25 touch and live GA). 35.27 route and runway edits still open. 34 unchanged.
v32.26 · 35.27 partial, Direct To MOD/ERASE/EXEC during cruise and descent verified. ATC amendments and runway changes remain open. 93/188.

### v32.27 · VAW702 field review mapped to existing 188 checks
P0 axes 13/15/16/17/19/20/35.20/32 · exhaustion, single and dual engine failure, electrical and hydraulic coupling, kinetic and potential energy, stall, CMD and A/T limits. Repeat under different masses, backup power, mode transitions and real-time sampling. Do not infer physical fidelity from stage completion.
P1 axes 9/10/12/15/17/19/20 · calibrate independent spool, thermal and fuel response. Obtain applicable data before CLB N1, derates and thrust reduction. Publish shared manual OFP/EFB/CDU speed schedule (IAS/Mach crossover, acceleration, restrictions, descent) and test MOD/EXEC. Reconcile landing estimates, ETE, TOC/TOD and accelerated time. Test converging/diverging LNAV intercepts with wind. Preserve Direct To and pending ATC/runway amendments under 35.27.
P1/P2 axes 4/8/16/18/22–25/27/35.23/28 · verify actual gear/flap travel and retraction schedule, contextual single-step coach and rejection reasons, FMA armed vs active, legends, MCP/PFD/ND legibility, zoom preservation and Android hardware. No new denominator.

v32.28 · FIELD28.md retains post-v32.27 findings under axes 1–35 including Office 34. Keep all 188 original criteria. Add two independent integration tests absent from axes 22 and 23 (panel dimensions and device checks do not test these workflows). No new credits. 93/190 = 48.95%.
- [ ] 35.37 Monitor all FIELD28 08 readings while flying, pausing and changing panels, compare every value with its source, test touch and return.
- [ ] 35.38 After system stabilization verify seated camera, free look, zoom, reach, state parity across panels and mobile frame timing.
v32.29 · Run python tests/build_shell.py vNN.N after final asset changes, always with a new version. Retain all 35 axes. No data schema changes.

## v32.30 — Full Flight Review backlog (additive, identifiers match order sections)
Acceptance stays open until the entire row is verified. No change to baseline audit counts. Retain Dispatch Center 34, FIELD28 and all previous tasks. All coefficients and limits in this iteration are training assumptions.
- R01–02 · 2/26/28/35.29 · protect original files, distinguish closure summary from recoverable save. Compare historical findings without inferring missing trace, direction or touchdown fuel. Full final save unavailable.
- R03 · 14/18/19/20/35.25 · separate manual, VNAV, simulated ILS and assisted landing. Optional flare and runway tracking partial. Verify manual and coupled cases, failure transitions, callouts, documented weight/flap VREF and approach speed before any autoland claim.
- R04 · 4/5/14/16 · hold/cancel pedals and excursion reason partial. Test crosswind envelope, ground steering, autobrakes, spoilers, reverse, stopping distance and runway bounds.
- R05 · 25–28/35.29 · stage-entry snapshot, latest intermediate per airborne stage and missed approach, local clone, original return. Verify all states after restart, independent attempt lineage and package import/export. Legacy missing points must remain unavailable, never reconstruct silently.
- R06 · 8/24/25/32 · critical landing result independent of progress. Pending 16-stage evidence and review, editable 95/90/80/60 bands, deductions with explanations and correct actions, critical overrides and retained failure. Separate Completed, Passed, Failed, Completed with Findings, Blocked by Simulator Issue and Not Evaluated. Prevent duplicates and penalties from broken controls or coaching.
- R07 · 24–28 · Training Progress across flights. Record attempt no., timestamp, reason, help, mode, score, duration, errors, best/latest and change.
- R08 · 15/17/20/35.20 · phase fuel ledger including GA, closure vs touchdown, plan vs actual, FF/N1/N2/EGT, mass, reserve and updated estimate. No forced reconciliation.
- R09–10 · 6/9/18–20/35.27 · Mach and IAS validation/crossover, cruise targets, FMA and MCP, active leg consistency, terminal remaining distance/time, GA ETA, transitions, separate approach attempts and clearances, runway replanning.
- R11–13 · 6/8/24/35.23–24 · name/control, bilingual expansion, location highlight, actual/target/source, reason, result and verification for each live blocker. Guided/Assisted/Assessment with mode retained per result. Semantic radio readbacks, text and voice, tuning reasons and history, expect vs clearance.
- R14 · 13–17/25 · actual flap retraction gate and ground recovery partial. Review secure sequencing, IRS, XPDR, lights, pump switches, expected electrical warnings.
- R15–16 · 4/22/23/35.37–38 · unified live monitoring and numeric entry, touch regression. Defer seated 3D, both seats, free look, runway scene and shared controls until stable.
- R17–18 · 26–33 · verify full flight, independent retries, manual/assisted/hard landing, excursions, failure retention after success, restart/portable saves, scoring boundaries, fuel and mass, all mobile controls and hardware. Report untested items.

### v32.31 follow-up within the existing 35 axes
* P0 R05–07 · portable points and graded attempts. Verify device transfer, quotas, conflict recovery, timing across restarts, blocked classification, independent retries and performance comparison. Audit each stage for missed actions, configurable scoring, explanations, user versus software attribution and old partial lessons. Keep previous requirements.
* P1 R03–04, R08–10, R14 · next test paired stopping distances with Autobrake, Reverse and Speed Brake. Retain manual and assisted FLARE/ROLLOUT, voice callouts, weight/flap speed evidence, phase fuel versus plan, FMC speed control, LNAV/VNAV/Mach/FMA, go-around and recapture.
* P2 R11–15 and axis 34 · unified monitoring, device location and reason, bilingual expansions, progressive hints, mobile hold and numeric entry, independent operations roles and revisions. P3 R16 only after systems stability.

v32.32 · R04 under axes 20,21,25–27 and 35. Partial paired reverse, manual override, automatic wheel demand, ground spoiler drag and pedal release. Still test hydraulic loss under load, reject invalid reversal after fuel loss, investigate asymmetric brakes, wind and traction, multiple masses, callouts and speed model evidence. Preserve R01–18, Operations Center and all open items.

### v32.32 field feedback, retained inside all 35 axes
- A (1–3,28,35) preserve immutable retry by ID, distinguish legacy step, gate index and checks, verify migration, timing, fuel, headings and engine indications against source. New retry export and comparison image missing.
- B (5,7,8,25) stand, explicit push or direct exit, start approval, taxi substeps, ALPHA location and stop, steering/brakes, incursion guards, contextual coach and short-course rationale.
- C (9,19,20) TO/GA, N1 card and MOD/EXEC validation, manual thrust, A/T ARM vs ACTIVE and FMA, rejected configuration, training THR HLD transitions.
- D (18–21,25) clearance, PM, brakes, trim and actual configuration, split thrust, IAS calls and speech, rotation/VR/lift, climb gate, RTO, TORA.
- E (9,19–21,24) positive rate, gear travel, initial speed, reduction and acceleration references, flap sequence, climb thrust, checklist, pitch/CG/trim response and stable climb.
- F (18–20,24) PF/PM, FD and manual vs CMD, HDG SEL and LNAV capture, active route and intercept angle, XTK, rejection reasons, true vs local axes.
- G (6,19,25) clear initial altitude, phased/direct scenarios, station, frequency, altitude vs plan, FL phraseology, flexible readback, active/pending/history. No automatic MCP entry.
- H (25–28,35) bilingual full-stage, intermediate and independent practice, complete snapshots and retry-only reset, preserve results, explain unavailable history.
- I–J (7,8,24) live bilingual beginner instruction, location, value and source, reason, verification, recovery and next step, avoid duplicate logs. Scoped fuel, brake, cabin, passenger, revision requests, confirmation and input reset.
- K–L (10,17,20,25–28) separate procedural from dynamic results, audit zero-time takeoffs, order, help, controls and clearance quality. Compare matching taxi, roll and climb fuel intervals, validate FF vs N1 and predicted arrival.
- M–N (4,18,22,23,35.37–38) unified live monitoring and controls, mobile interaction, N2 audit. Keep free-look cockpit deferred.
- O–P (26–33) UI full flight, manual and auto, stop and negative cases, retries, original reports, offline upgrades, deployment, shared lock, no duplicate schedule. Preserve all Operations Center work.

### Continuing after 2c123b7, no replacement of previous scope
* 1–3 and 28. Compare exact new retry ID privately before field acceptance. Preserve VAW773, VAW314, both older VAW702 records, originals, retry points and grades. Missing report is not equivalent to an older flight.
* 4–8, 19–21, 24–26, 35. Extend manual taxi with bends, intermediate stop, hold and tower guards. Verify THR HLD and reject path including authority loss. Initial clearance, positive rate, actual gear travel, FD, thrust reduction and acceleration references, staged flap schedule, climb rating, intercept, LNAV/VNAV/CMD, after-takeoff checklist. Ground through initial altitude and full shutdown without direct state edits.
* 8, 23–28. Provide independent practice for all sixteen stages even without historic saves. Safe procedural conversion, preserve original instrumentation and state. Contextual bilingual coach and unified mobile screen.
* 7, 17, 18. Review high power flow sensitivity, separate per-engine rotor names and retain legacy saves. Keep all operations/dispatch, regression, rollback and later cockpit requirements.

## Continuation from 46eae7f · same 35 axes and 190 criteria
- 6/8/19/20/21/24/25/26/35 · Require one connected ALPHA run through both stops, roll, positive rate, gear, staged configuration, arrival and secure aircraft. Keep isolated lessons separate. Do not lower lateral, clearance or motion gates.
- 7/17/18/19 · Follow up the optional review pauses with traceable speed/configuration schedules and calibrated thrust handoff. Manual FD intercept, wind correction, source-based speed limits, safe procedural conversion, unified monitoring, engine calibration and previous acceptance requirements remain in scope.

## VAW483 · additive field report under axes 6, 8, 19, 20, 24–27, 35
P0 retain exact original JSON privately by ID, import on isolated origin, reproduce SIM HOLD / RWY ALIGN, PM and N1 state, verify callsign rejection, drive to climb without state changes. Do not substitute the library exercise. Keep critical release gate open. Continue independent departure control, sourced climb and flap schedules, monitoring, engine and fuel calibration, arrival indication and in-place update tests.
v32.33 · Original VAW483 import and connected recovery to cruise now evidenced. Continue 35 axes including manual energy management, speed schedule and monitoring. Field test on a physical handset remains open.

### VAW483 Android · following v32.33 · additive, axes 1–35 retained
- P0 4–8/18–21/23/26–28. Preserve raw export outside Git. Test stage 9 start, taxi reset where no stage 8 checkpoint, Tower and PM interlocks, 80/V1/VR/V2, rotation, positive rate, actual gear, manual to CMD, THR HLD to managed power, overspeed, LVL CHG, flap travel and speed margin, 121°T versus virtual 48°, sustained XTK, staged 5000 / FL350 and direct scenarios, offline mid-climb, shutdown and round trip. Retain all earlier failure and rollback tests.
- P1 19–25/35. One current action with reason, control, bilingual name, current and requested values, source, timing, acceptance, confirmation and recovery for roll, V1, rotate, liftoff, rate, gear, initial climb, reduction, acceleration, flap schedule, AP, intercept and managed climb. Avoid repeated COM tuning. Monitor actual and armed modes, mode disagreement, altitude/VS/IAS, thrust, engines, gear, flaps, heading, XTK, route, fuel, clearance and next action. Keep rehearsal thresholds separate from operator data.
- All preceding criteria including axis 34 Airline Operations & Flight Dispatch Center, instructor independence and later first-person cockpit remain open according to the matrix.

### 24 Dec 2026 · VAW483 Android v32.34 (additive to 35 axes)
- A35.1 P0 · Reproduce original and retry separately. Track actual and selected gear, flap movement, brakes, speed, approach distance, ATC and PM. No silent normalization. Regression on mobile, intermediate restore, GA, original checkpoint integrity, previous flights and offline update.
- A35.2 P0 · All phases including Before Takeoff need separate checks, disabled reasons, current and required values, locator, de-duplicated failed attempts, PM and exam independence. Approach board first. Audit every other phase separately.
- A35.3 P1 · EFB live landing mass, sourced VREF/VAPP or disclosed exercise model, APPROACH REF, deceleration, staged flaps, gear and spoiler cues. Retain authorized external inputs.
- A35.4 P1 · Simulated ILS/LOC/GS/APP capture and refusal reasons, Expect versus approach and landing clearances, missed approach, stabilization, flare, touchdown and shutdown assessment. Compare fuel forecast, remaining, plan and reserve. No real frequencies or operational claims.
- A35.5 P1 · Instructor per action: action, rationale, control location, actual/target, source and math, expected effect, verification, refusal and recovery, bilingual abbreviations, no stale guidance. Live unified monitoring for instruments, systems, fuel, engines and modes.
- A35.6 · Regression matrix remains cumulative. Protect VAW483, both VAW702, VAW314, VAW667 and VAW773. Keep operations center and later first-person cockpit. No change to 190 sampled criteria.

## v32.36 development · extension of all 35 axes after v32.35
The 190 previous criteria and all prior subitems remain. A36 numbers trace the additional Android order. Preserve the 16 main stages. No claim of Boeing conformity.
- A36.1–2 Departure and navigation. Taxi, hold, clearance and takeoff, TO/GA, THR HLD, LVL CHG, FD, manual interception and AP handoff, reduction and acceleration, mass-dependent flap schedule, training versus geographic reference, speed and height provenance. All CDU route, leg, progress, climb, cruise, descent and approach references, lateral/vertical modes, conflicts, FMA, wind, IAS/Mach, TOC/TOD time and distance, Direct To, route/runway revisions remain open where unverified.
- A36.3–4 Couple individual N1/N2/EGT, flow, spool and thrust to phase accounting through taxi-in, starvation and glide. Compare plan at matching points, changing route/speed/level, missed approach reserve before decision. Reproduce actual 176 kt flaps 30, flare thrust rise and 254 fpm. Verify landing weight, VREF/VAPP, EFB/CDU/coach linkage, slowdown windows, early limit warnings, actual configuration, stable gates, virtual ILS/LOC/GS, manual/assisted/automatic, GA reclearance and interception. Evaluate touchdown position, drift, sink, speed, rollout, braking, spoilers and reverse contributions separately from completion.
- A36.5–7 Arrival priority. Landing roll → runway exit → vacated → after landing checklist → handover → taxi clearance → stand assignment → taxi in → docking → on blocks → parking checklist → engine shutdown → secure. See new acceptance rows in AXIS_COVERAGE. Include multiple exits, junctions, route and next turn on interactive airport diagram, heading, tiller, rudder, differential brakes, inertia, speed, deviation and recovery, stop protection, fuel/time. Separate special practice and emergencies. Require alternate bus handover, APU/GPU, pumps, hydraulics, air, lights, navigation, chocks, door and ground service conditions. Distinguish turnaround and cold shutdown. Validate station, frequency, callsign, runway, altitude, heading, readback and clearance freshness from Delivery to Ramp, including Arrival and Tower, separate expectation from approval.
- A36.8–10 Every step needs action, rationale, panel, bilingual control, actual and target, source, calculation, expected result, verification, rejection and recovery. Show all simultaneous blockers, avoid stale descent/altitude, repeated hints and duplicate faults. Guided and independent. Synchronize monitoring of IAS/TAS/GS/Mach, altitude/target/AGL/VS, heading/track/XTK, FMA, engine channels, flow, fuel estimates, TOC/TOD, configuration, braking, buses, hydraulics, clearance, guidance, taxi, distance, clock and stage across mobile/desktop. Immutable stage and intermediate snapshots, retry copies, GA history, report and event export/import, distinguish software faults.
- A36.11–12 Preserve axis 34 fleet, planning, staffing, OFP, load, fuel, alternate, weather, release, revisions, history, evaluation and EFB/FMC integration. First-person free look, touch/desktop and interactive airport views only after systems stability with the shared model.
- A36.13–15 Require UI cold start through gate, normal/manual/assisted/RTO, ILS and missed approach, power/fuel loss, runway and route changes, all checkpoint restoration, offline upgrade and handset tests. Preserve original exports and private data outside Git. File 6 and original VAW667 absent here. Keep all prior acceptance, lock, scheduling, publication, backup and evidence requirements.

### A36 continuation after 5971760 — acceptance still pending
These requests refine the existing 200 criteria. Retain the entire 35-axis order and IN1–10. No additional credit from opening an exercise.
1. IN2/3: multiple exits, stands, distances, junctions and alternate routings. Validate both signs of turns, ground display and stand-specific radio, premature requests and detours.
2. Landing: investigate repeated 769 fpm without assistance. Separate AP-off and A/T-off manual pitch, lateral and throttle tests from explicit flare aid. Validate speed, drift, touchdown and stopping envelope in multiple conditions.
3. Instructor: schedule slowdown ahead of extension, live mass-derived VREF/VAPP, actual flap travel, mode and remaining distance. Reject unsafe final with recovery. No automatic action for the pilot.
4. IN4/7: APU, GPU, failed feed, controlled transfer, alternate bus and emergency path. Normal cutoff must not be the only emergency option.
5. IN8: turnaround service, chocks, ramp crew, doors, full cold and dark sequence with independent source verification.
6. IN9: obtain actual export #6, separate GA sensitivity, taxi-in and shutdown, validate forecast and fuel conservation.
7. IN10: repeat uninterrupted 1–16 after last change, preserve stage retries, no state injection.
8. Axes 16/23/27: finger-only tests including simultaneous steering, braking and thrust on real Android and emulators.
9–10. Keep monitoring, full instructor, dispatch and subsequent first-person work. Recheck existing schedule only, never duplicate. Stable release only after acceptance.

## VAW861 recurring acceptance gate · v32.36 dev

[Permanent register](RECURRING_ISSUES.md) R001–054 retains FIELD28 sub-IDs, the original 35 axes, IN1–10 and 200 criteria. R039–046 gate the next candidate. Exercise CLB N1 authority, weight/fuel/CI/level sensitivity, CLB/CRZ/DES and IAS/Mach in continuous flight, actual reduction/acceleration events, manual overrides and data handoff at matching weights, VNAV/A/T response and live instructor sources. Require short 204 NM FL310 and long FL350 tests plus varied loads, repeated climbs, flap margins, no uncommanded power excursions and phase fuel reconciliation. Keep both routes, rejected modes and updated saves in regression. Do not close by displaying numbers. Original VAW861 absent from #6. Keep taxi intersections, electrical failures, services, full monitoring and Dispatch active. First person after systems.

### VAW861 follow-up · R055–064
P0 low-speed runway correction without relaxing 3° or Tower/PM, powered stationary flap travel, unexplained return to zero, clock gate audit across all 16 stages, verified performance handoff, causal guidance, negative UI coverage, matched GA fuel comparison and unified monitor. Preserve R001–054, IN and all 200 criteria. No release until prior gates also pass.

### Commercial Readiness Audit & Product Strategy
Research only, after the current engineering batch and its test evidence are saved to GitHub. Deliver COMMERCIAL_READINESS_AUDIT.md. No change to visibility, product code, payments, licensing or publication. Any business decision remains with the owner.
Development after 621a6ba • FDR before contact, path and throttle comparison in TEST_RESULTS.md. 95/200 unchanged. R067 open.
T06–08 experimental retry • FDR auto on sim panel, force-based flight path and manual elevator probes. Assisted flare regression blocks release. 95/200 unchanged.
T06–08 R068 engineering-only control curve, energy instrumentation, assisted flare timing. 95/200 unchanged. See TEST_RESULTS.
Engineering rotation matched to positive normal force. VAW488 OMAA–OEJN connected 16/16 assisted. No change in acceptance count.
VAW708 matched fuel and 47-point upgrade check. 92 bounded cases in tests/evidence. R068 and R058 remain open, 95/200 unchanged.
T07–10 assisted idle request on engineering flights. A/T-off independence verified on saved VAW861 final. R068 remains open. No release.
VAW698 on 8c1ca82 • connected assisted 16/16. Ground roll and energy validation open. 95/200 unchanged.

### 71 · ground31 · v32.36 beta only
See ACCEPTANCE_71.md and tests/evidence/balance71.csv. M3 diagnostic, 95/200. Next full manual final and braking convergence. Keep main unchanged. Isolated preview via tests/build_beta.py.

### 72 · Post-beta · ground31
[Acceptance and BETA-01 to BETA-17](POST_BETA.md). af8e345 and b199fe8, backup 9ad5626. Recovered VAW861 export 8 and [fresh assisted VAW797](tests/evidence/OMAA-OEJN-VAW797.txt). IN3 partial, 95/200 unchanged. No main release. Android retest pending. No matching scheduler visible in last lookup, no duplicate created. Next fuel attribution, ground map and M1/M2.

### 73 · ground31 · 95c8397
[Post-beta evidence](POST_BETA.md) · T05/T10 altitude and fuel review, matched assisted GA [0/1/2](tests/evidence/paired73.csv). BETA-04 reproduced, R058 and R068 remain open. 95/200. No main update or matching automation confirmed.

Batch 74 • BETA-03/04/05 partial, AC-06/07 open. See [procedure, tests and limitations](DEVELOPMENT_PROGRESS.md). No main release. No matching trainer schedule visible.

Batch 75 • 394bc21c88 Chromium regression, F40 intermediate retry failed M2. R068 open. See DEVELOPMENT_PROGRESS.md. AC-08 pending. No scheduler change.

Batch 76 • airborne takeoff trim MATCH removed. R068 open, F40 failed M2. See DEVELOPMENT_PROGRESS.md and tests/evidence/contact76.txt. 95/200 unchanged. Scheduler not found. No main release.

## FMS 78–79 · 8c7b456ac0
Integrate NG FMC/CDU requirements 1–21 tracked in [FMS_TRACE.md](FMS_TRACE.md) in addition to existing axes and gates. Continue flight controls, R068, ATC, dispatch and ground work. Preserve stable main.

Batch 80 · 2da9a2620b · FMS_TRACE.md and tests/evidence/fms80.txt. Partial T/D release and manual APPROACH REF tests. Frozen 95/200. No AC closure.

Batch 81 · ce03ce55a7 · FMS_TRACE.md and tests/evidence/fms81.txt. Cruise preselection, ALT INTV rejection and T/D regression passed on VAW574. 95/200 unchanged. Android pending.

82 · 412452d MCP climb capture under a higher ceiling. 83 · 2d59a50 delayed deletion protection. FMS_TRACE.md, tests/evidence/legs82.txt and legs83.txt. VAW574 SIM axis only. No new AC or engineering closure (95/200).

84–88 · see DEVELOPMENT_PROGRESS.md, FMS_TRACE.md and tests/evidence/{band84,partial85,geo86,drag87,flight87}.txt. Partial FMS integration and assisted regression. Unchanged 95/200. Android, raw speed tolerance and fuel calibration open.

## Post-88 extension · additive to all prior gates
P0 VAW242/757 pitch, roll-to-flight continuity, manual response, TO/GA, accepted N1, spool, THR HLD, reduction and acceleration, VR/V2 and readiness. P1 geographic route and ND, pilot departure turn guidance, SID/STAR options, vectors and ATC voice/readback, manual F30/40, R068, assisted comparisons and braking. P2 controlled energy, fuel by phase, descent and GA, FMC ACT/MOD validation, instructor sequencing, severity and scoring. P3 Android, telemetry, braking, time display, short routes, migration. Retain 14 requested validation scenarios, 35 axes, 21 tasks, 200 criteria and all AC gates. Record unresolved cases in PITCH89.md and progress log.
Post-108 requirements and supplemental checks are tracked in [POST108](POST108.md).
Post-136 operational priorities and VAW883-01–13 retained in [POST136](POST136.md).
