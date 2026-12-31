# تغطية معايير التحقق · v32.36 development

هذه عينة تدقيق محددة لكل محور، وليست نسبة اكتمال كل المتطلبات الفرعية أو المطابقة للطائرة. البسط عدد البنود ذات الدليل في العمود الثالث، والمقام مجموعها مع بنود العمود الرابع. تفصل الفاصلة العربية بين البنود. الأدلة السابقة في TEST_RESULTS.md، وأدلة المركز في tests/ops3211.py وtests/briefing.py. لا تعامل الحالات المعزولة كرحلات كاملة. تبقى جميع البنود التفصيلية السابقة مفتوحة ما لم تغطها الأدلة. لا يوجد خط أساس رقمي سابق للمقارنة.

|المحور|التغطية|مثبت ضمن النطاق|مطلوب للتحقق|
|---|---|---|---|
|1 الاستمرارية|2/3 67%|جدولة نشطة، قفل حصري|استئناف بعد نفاد الحد|
|2 التدقيق|1/3 33%|نسخة رجوع|كل التعريفات المكررة، تصنيف جميع الوظائف|
|3 المراجع|1/3 33%|مصفوفة جزئية|المراجع الناقصة، تطبيق التجهيز كاملاً|
|4 اللمس|3/4 75%|سحب مستمر، تعدد اللمس، استعادة الالتقاط|هاتف فعلي|
|5 الحركة الأرضية|4/9 44%|التوجيه، الكبح، حماية الانتظار، IN1|ممرات منحنية، بيانات مواقف موثقة، IN2، IN3، IN4|
|6 ATC|4/7 57%|الردود، إلغاء التصريح، إعادة الإصدار، IN5|تبديل المحطة حسب الموقع بجميع المطارات، لهجات صوتية، IN6|
|7 الأطقم|1/3 33%|التنسيق مع الجرار|اختلافات الحمولة في الردود، دورة تسليم الصيانة|
|8 الجاهزية|2/4 50%|منع الإقلاع، إعادة المراجعة|القوائم الشرطية كاملة، توزيع أدوار موثق|
|9 FMC|3/6 50%|POS، VIA وTO، قيود LEGS|HOLD الكامل، FIX الكامل، كل المفاتيح حسب الإصدار|
|10 المستندات|4/6 67%|مقارنة المستندات، مراجعة الحمولة، تصدير PDF، الإبطال|كل مصادر التوقيت، مدارج معلنة كاملة|
|11 الاتزان|2/4 50%|إدخال CG، رفض Trim مختلف|أذرع مرجعية، غلاف اتزان موثق|
|12 الأداء|2/5 40%|مقارنة 36 تهيئة، إبطال الأداء|بيانات المحرك المتوقف، العوائق، SEL TEMP موثق|
|13 الكهرباء|2/6 33%|GPU، انتقال المولدات|كل أعطال TR، توزيع الأحمال الكامل، IN7، IN8|
|14 الهواء|2/4 50%|عربة الهواء، فقدان مصدر البدء|معايرة الضغط، جميع أوضاع المقصورة|
|15 المحركات|2/4 50%|التدوير الهوائي، تشغيل متتابع|كل الأعطال عبر الواجهة، معايرة الاستجابة|
|16 التحكم|2/4 50%|فقد الضغط، فحص المحاور|أحمال كل سطح، الهيدروليك الاحتياطي الكامل|
|17 الوقود|1/4 25%|توليفات التغذية|درجة الحرارة، تدقيق الاستهلاك كامل الرحلة، IN9|
|18 الشاشات|2/4 50%|ND وPROG، بيانات الرياح|كل أوضاع EFIS، القياسات البصرية المرجعية|
|19 AFDS|3/5 60%|ALT INTV، SPD INTV، إعادة الاقتراب|كل انتقالات FMA، قنوات مزدوجة|
|20 الملاحة|4/5 80%|هندسة كروية، انعطافات، عبور مقيّد، قيود نزول متتالية حية|اقتراب منشور|
|21 الأنظمة الأخرى|1/4 25%|تجهيز العجلات في الرحلة|TCAS مع حركة، الأكسجين، معدات الطوارئ|
|22 القمرة|1/3 33%|التنقل بين اللوحات|مطابقة الأبعاد، مطابقة المفاتيح كاملة|
|23 مساحة الهاتف|2/4 50%|ملاءمة اللوحة، تشغيل محاور متزامنة|أجهزة Android، أجهزة iOS|
|24 المدرّب|2/4 50%|توجيه استعادة ALPHA، فصل التقييم في الاختبارات السابقة|كل الأجهزة، تمارين نقاط الضعف|
|25 المراحل|2/4 50%|مسار عادي، إعادة الاقتراب|جميع فروع الأعطال، تدقيق SOP كاملاً|
|26 الرحلات|2/3 67%|رحلة الواجهة الكاملة، رحلات متعددة|الرحلة الأصلية على الجهاز|
|27 الانحدار|3/6 50%|دون اتصال، إعادة التشغيل، ترقية الحفظ|الأجهزة الفعلية، جميع الإصدارات، IN10|
|28 VAW773|1/2 50%|نسخة مُعاد تكوينها|الأصل غير متاح|
|29 الأولويات|1/2 50%|سجل الأولويات|إغلاق الموانع المتبقية|
|30 دورة التطوير|2/3 67%|إصلاح وإعادة اختبار، نقاط Git|تغطية كل فرع وظيفي|
|31 النشر|2/3 67%|تطابق ملفات إصدار سابق، حفظ فرع مستقر|تجربة رجوع معزولة|
|32 التقرير|1/2 50%|تقرير فروق الدورة|تقرير قبول شامل|
|33 الاستمرار|1/2 50%|دورات مطبقة|تحقق كل المتطلبات|
|34 مركز العمليات|12/27 44%|34.1–6 و34.16–21|34.7–15 و34.22–27 (34.24 جزئي، إصدار مستقل ومقارنة الفروق، 34.22 جزئي، نقل ARP والانعطاف وسجل الإغلاق اختُبرت) في MASTER_TASKS.md|
|35 اختبار VAW702|15/38 39%|35.1،2،5،7،9،10،13،15،16،17،21،26،30،31،33|35.3،4،6،8،11،12،14،18–20،22–25،27–29،32،34–38 في MASTER_TASKS.md|
v32.28 · 35.37 و35.38 معياران جديدان مفتوحان لشاشة المراقبة المتزامنة والقمرة بمنظور الطيار. بقيت المعايير الـ188. التحقق 93/190 (48.95%).
v32.30 · 93/190 (48.95%). R01–18 work packages in MASTER_TASKS.md refine existing axes without retiring any tests. No new full credit.
v32.31 · R05–07 partial. Portable practice and assessment tests refine axes 25–28. No new entire criterion closed. 93/190 (48.95%).
v32.32 · R04 partial rollout tests. No additional entire criterion closed. 93/190 (48.95%).
v32.33 candidate · Departure A–P work refines current axes. No full criterion added or retired. 93/190 (48.95%).
v32.33 dev · Partial departure, independent starts and roll-flow experiments. No full criterion closed. 93/190 (48.95%).
v32.33 dev after 46eae7f · axes 24–27 evidence extended with execution of all sixteen independent lessons. This does not close all failures, SOP, original device or all upgrade paths. No additional full criterion. 93/190 (48.95%).
2d864d1 · No additional complete criterion. 93/190 (48.95%). Independent results under TEST_RESULTS, original VAW483 missing.
v32.33 · VAW483 is additional evidence for 6, 8, 24–27. No verified original handset run. Keep 93/190 (48.95%).
v32.34 · 93/190 (48.95%). New evidence for climb control, instructor, retry and transfer without closing any whole axis criterion. See TEST_RESULTS. Physical Android and complete performance validation still pending.
v32.35 · Additional evidence for approach, checkpoint transfer and PM feedback. No full criterion retired or closed. 93/190 (48.95%).

### A36 · إضافات الوصول الأرضي ضمن المحاور الحالية
إضافة 10 معايير مستقلة لنطاق كان ينتهي عند التوقف على المدرج. الاحتفاظ بكامل 93/190. تحقق اثنان محلياً. المجموع 95/200 = 47.50%، المتبقي 105. دليل الاختبارات في TEST_RESULTS.md.
- IN1 مثبت. الخروج بانعطاف يدوي والتوقف عند H ثم السير والتوقف الفعلي ضمن حدود S1 على مسار BRAVO الافتراضي. دليل VAW483 العرضان 360 و390.
- IN2 مفتوح. تحديد مسار تفاعلي متعدد المخارج والتقاطعات والمواقف مع توجيه الانعطاف التالي.
- IN3 جزئي. اختبارات حد السرعة والانحراف والتصحيح وحد الانتظار والفرامل التفاضلية وفقد الهيدروليك خلال السير.
- IN4 مفتوح. الفصل بين إغلاق طبيعي وطوارئ وتدريب خاص مع اختبار كل مسار.
- IN5 مثبت. اتصال خروج ثم اتصال أرضي ثم وقوف، رفض نداء رحلة أخرى وقبول الصحيح لكل رسالة في VAW483.
- IN6 مفتوح. رفض التصريح القديم أو ملتبس المحتوى بعد تغيير مدرج أو موقف وإعادة الاتصال بالجهة الصحيحة.
- IN7 جزئي. اختبار مساري GPU وAPU ونقل الحافلتين وفقد المصدر قبل الإطفاء.
- IN8 مفتوح. اختبار Turnaround وCold & Dark مع أوتاد العجلات والأبواب والخدمات.
- IN9 جزئي. مطابقة وقود الملامسة والسير والإغلاق مع سجل كل مرحلة وحساسية توقع إعادة الاقتراب للرياح وتغير الدفع.
- IN10 جزئي. نقل نقاط الوصول وإعادة كل نقطة وتحديث التطبيق واستئنافها على جهاز حقيقي.

### ab2aa21 · v32.36 development
35 axes, 95/200 (47.50%), 105 open. IN2 remains partial. E/BRAVO and W/CHARLIE exercise two exits and two stand distances but no intersection routing. IN7–8 partial with GPU deselection and re-selection, two live buses after cutoff, chocks and removal. IN9 partial audit without the original closure export. IN10 and 23 remain open for actual hardware. See TEST_RESULTS.

### VAW861 gate
35 axes retained. 95/200 (47.50%), 105 outstanding. No increment from partial R039–046 probes or two route scenarios. IN9 now has the #6 closure export and interval audit but lacks exact touchdown fuel and matched no-GA control. Android hardware still open.

### 1c9e345 field report
R056 and R057 confirmed for bounded test cases, not entire axis criteria. All 35 axes retained, 95/200 verified (47.50%), 105 outstanding. R055 and R058 require the actual report.

P0/P1 after 0f2fa5f. 95/200 (47.50%) retained. MASTER_21 links axes and individual R evidence. The 30 arithmetic checks do not certify the model.

### 72 · Post-beta · ground31
[Acceptance and BETA-01 to BETA-17](POST_BETA.md). af8e345 and b199fe8, backup 9ad5626. Recovered VAW861 export 8 and [fresh assisted VAW797](tests/evidence/OMAA-OEJN-VAW797.txt). IN3 partial, 95/200 unchanged. No main release. Android retest pending. No matching scheduler visible in last lookup, no duplicate created. Next fuel attribution, ground map and M1/M2.

### 73 · ground31 · 95c8397
[Post-beta evidence](POST_BETA.md) · T05/T10 altitude and fuel review, matched assisted GA [0/1/2](tests/evidence/paired73.csv). BETA-04 reproduced, R058 and R068 remain open. 95/200. No main update or matching automation confirmed.

Batch 74 evidence supplement, T16/T17/T20. See DEVELOPMENT_PROGRESS.md and tests/evidence/{paired74.csv,axis74.txt}. Partial assisted GA and matched fuel contrast. No new verified row. tests/trace21.py 95/200.

Batch 75 on 394bc21c88. tests/evidence/contact74.txt and OMAA-OEJN-VAW505.txt. M2 failure, B1 partial, integrated direct assisted path verified within scope. Retain 95/200.

Batch 76 • airborne takeoff trim MATCH removed. R068 open, F40 failed M2. See DEVELOPMENT_PROGRESS.md and tests/evidence/contact76.txt. 95/200 unchanged. Scheduler not found. No main release.

Batch 77 • VAW861 early setup, both M2 speed failures retained, R068 open. See tests/evidence/early76.txt. No score change, 95/200.

## FMS 78–79 · 8c7b456ac0
95/200 (47.5%). C/D in FMS_TRACE.md are supplemental and partial. No original criterion closed.

Batch 80 · 2da9a2620b · FMS_TRACE.md and tests/evidence/fms80.txt. Partial T/D release and manual APPROACH REF tests. Frozen 95/200. No AC closure.

Batch 81 · ce03ce55a7 · FMS_TRACE.md and tests/evidence/fms81.txt. Cruise preselection, ALT INTV rejection and T/D regression passed on VAW574. 95/200 unchanged. Android pending.

82 · 412452d MCP climb capture under a higher ceiling. 83 · 2d59a50 delayed deletion protection. FMS_TRACE.md, tests/evidence/legs82.txt and legs83.txt. VAW574 SIM axis only. No new AC or engineering closure (95/200).

84–88 · see DEVELOPMENT_PROGRESS.md, FMS_TRACE.md and tests/evidence/{band84,partial85,geo86,drag87,flight87}.txt. Partial FMS integration and assisted regression. Unchanged 95/200. Android, raw speed tolerance and fuel calibration open.
Batch 89–90 · c994286 / 8a40a516ed · Diagnostic scope only. VAW757 rotation, demand, held levers and offline preview tests documented in PITCH89.md and tests/evidence/{rotation89,hold90,upgrade90}.txt. Stable unchanged. Android pending.
A15-P2 A16-P1 A19-P1 remain open. Diagnostic coverage T06–08/T11 via ea3d689, c6b8c8f and a96490a. tests/evidence/release91.txt, energy93.txt, path93.txt and offline93.txt. 95/200 unchanged.
94 · da0f4cccdd. Center vector and intercept on SIM DCT only. A19-P1 remains open. 95/200.

Batch 97 · 95/200 unchanged. A15-P2, A16-P1, A19-P1 and T06/07/08/11/12 retain prior status. See TEST_RESULTS.md and tests/evidence/{landing97,center96,offline96}.txt. AC-05 failed manual final samples, AC-08 pending new Android test. No new credit.

98 · 95/200 retained. AC-05 open, F40 fails. AC-07 open. Numerical evidence only for longitudinal integration, see TEST_RESULTS.md.

99 · 95/200 retained. AC-04 connected evidence tests/evidence/trip98.txt for 5e967f9, SIM axis limitation. AC-05 failed on speed, sink and first third despite lateral correction.

100 · AC-07 partial only. tests/evidence/brake100.txt demonstrates braking sensitivity and recording cadence in simulated time. No operational calibration. 95/200 unchanged.

101 · 95/200 retained. AC-04 evidence VAW153, AC-07 accounting only, AC-05 and AC-08 open. No credit for real procedure fidelity.

102 · 95/200. Additional recovery case VAW757 and 24 geometry probes do not close AC-05/07/08 or existing manual/operational gates.

103 · AC-04 VAW563 assisted, AC-07 sampled flow only, AC-08 pending, AC-10 main unchanged. Retain 95/200.

104 · VAW757 optional SIM ILS and assisted rollout only. 95/200 unchanged. No new manual, fuel calibration or Android acceptance.

105 · AC-07 partial. Airborne total flow reconciled against VAW563, vector prediction comparison in tests/evidence/forecast105.txt. No general calibration credit. 95/200 unchanged.
106 · AC05 partial at both flap settings. One failed F40 attempt retained. No additional credit, 95/200.
107 · AC07 open, 95/200. Experimental takeoff sensitivity only, see ANDROID95.md.
108 · AC04 new connected evidence tests/evidence/trip106.txt on 106. AC07 straight roll numerical checks only, calibration open. AC08 physical device pending. 95/200 unchanged.
109–110 · 95/200 unchanged. AC04 evidence trip109 on b52698d only. AC07 partial, AC08 new UI pending. See POST108.md.
111 · Axis 13 partial. VAW314 source and restart test only, 95/200.
112 · Axis 12 and 26 partial. Legacy replay evidence version112.txt. 95/200 unchanged.
113 · Recorder transport stress only. 95/200 unchanged.
114 · Axes 18/23 partial, Android gate open. 95/200.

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

141 · A05-V2 partial · tests/departure33.py LIBRARY=1 RTO=auto (also XPDR_TEST=1), RTO=manual. tests/evidence/rto141.txt. PMDG NGX FCOM v1 Before Taxi selector RTO. Exercise uses explicit reject after 80 call as proxy, full model wheel demand with hydraulic brakes. Pedal takeover, loss of pressure and low speed require separate tests. Positions from roll start 499 and 576 m automatic, 875 m manual, UI timing varied. Stopped and blocked climb all three. STBY showed Pedestal options at RUN. No device verification. 95/200. Next independent climb fuel validation.

143 • A13-V1 related, VAW883-09. tests/battery143.py 390×844 Chromium offline OMDB–OLBA. Summary omitted DC and standby, detailed grid already present. Battery → GPU → battery displayed inverter/TR3/inverter. Wrong legacy pump message assertion failed, corrected to actual overhead rejection. AC pump rejected, APU started on battery. tests/evidence/battery143.txt. 95/200. Next runway datum.

144 · VAW883-06 and 10 supplemental, 35.14 still open. Original VAW757 and VAW861 in mobile Chromium, VIEWS109=1 vaw757.py and LAB=1 VIEWS109=1 contact861.py. TOP/SIDE/FWD four sizes each, animated geometry, focus, RUN and PAUSE passed. OMDB 62 vs 12L 11 MSL vs relative 0. No terrain sensor. tests/evidence/view144.txt. Next touch layout and reference review. 95/200.

145 • VAW883-10 partial, 35.14 remains open. Same two UI tests as 144. tests/evidence/view145.txt. GEAR UP bottom 866→514 px, CMD A 746→600 on 320×680 takeoff. Landscape 780×360 547→206 and 427→292. On final GEAR UP 555 and CMD A 641 on 320×680. Secondary controls still scroll. No physical device claim. Next brake authority checks and takeoff model. 95/200.

146 • runtime bd69db0eca · A05-V2 partial. VAW861 #7 LAB=1 BRAKE_TEST=1 AUTO_TEST=1 PREARM=1 AB_LEVEL=2 OVERRIDE_TEST=1 VERIFY_RWY=1 tests/contact861.py. ARM airborne → ACTIVE after contact → 54 automatic and 104 manual samples to 0.18 kt. 634.953 m mixed braking. Assisted only, 311.845 fpm. tests/evidence/prearm146.txt and upgrade145.txt. AC-07, AC-08 remain open. Next takeoff and longitudinal calibration in isolated lab, gear/pressure interlocks and continuous flights. 95/200.
