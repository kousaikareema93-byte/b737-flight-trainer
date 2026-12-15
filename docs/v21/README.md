# v21 • دليل الاستخدام ومراجعة 737-800 NG

النسخة المستقرة السابقة [v20](../v20/README.md). تكوين تمرين افتراضي من عائلة CFM56-7B دون فئة دفع أو رقم برنامج FMC أو مشغّل محدد. لا تستخدم المحاكي للتخطيط التشغيلي أو الطيران.

## دليل المتدرب

1. من Saved Flights استأنف في المتصفح نفسه. احتفظ بتصدير قبل إفراغ التخزين. الإصدار لا يغيّر صيغة الحفظ. لتجربة مستقلة أنشئ رحلة جديدة.
2. استلم الحزمة في EFB. افتح Data Source Manager. يفتح كل قسم نموذج JSON. أدخل بيانات مخوّل لك استعمالها واحتفظ بالمفاتيح والوحدات الظاهرة. حقول from وuntil تمثل بداية اليوم UTC، وتاريخ النهاية مستبعد. أعد الاستيراد بعد تغيير المراجعة. بيانات AIRPORT وRUNWAY وAPPROACH تخص الوصول. BALANCE يتطلب تطابق ZFW وTOW وPROFILE يقارن حدود الأوزان. MATCH يعني اجتياز فحوص البنية والسياق فقط. لا تُفحص التراخيص أو الأصالة. لا يحل الملف محل بيانات الأداء أو قاعدة الملاحة.
3. استورد SimBrief من OFP والطقس من WX والأداء من TO أو LDG. راجع TECH وNOTAM وأزل اختلافات المراجعة بالرجوع للمصدر. انقل المطلوب يدوياً إلى CDU.
4. في القمرة اختر SYSTEMS ثم AC أو AIR أو HYD أو FUEL. اللون الأخضر يمثل حالة التوصيل أو التغذية في النموذج. ارجع إلى FWD OVERHEAD وغيّر المفتاح ثم قارن النتيجة. لا يوفر المخطط قياسات ضغط أو جهد فعلية.
5. اختر Abnormal Procedures وجهّز مورداً عاملاً. اختر التشخيص مع تلميح أو عطل مفاجئ. راقب المؤشرات ثم اختر السبب. الأمر الأخير يزيل العطل المحقون فقط. لا يعيد إعدادات الطائرة ولا يعالج محاذاة IRS. التشخيص يسجّل في crewLog. التمرين يؤثر على الرحلة الحالية ولا يعلّم إجراءات طوارئ.
6. استخدم Fit to Screen واللمس للتكبير. تبقى الأدوات في الشريط أعلى اللوحة. في وضع الاختبار المستقل تُحجب المخططات التعليمية.

## المطابقة البصرية

رُوجعت مجموعات اللوحة العلوية في [دليل محاكاة X-Plane، ص17](https://www.x-plane.com/manuals/B737_Pilot_Operating_Manual.pdf). هذا مرجع ثانوي. B يرمز إلى [ملخص المستخدم من D6-27370-TBC Rev 10 لعام 2002](../reference-v17.md). لم تتوفر نسخة أصلية كاملة أو صور مقيسة لكل مفتاح. FAA يشير إلى [AIM 1-1-9](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap1_section_1.html). E يشير إلى [توثيق النموذج](../../ENGINEERING.md) ومنه [OpenAP للسحب](https://github.com/junzis/openap/blob/master/openap/drag.py). T قرار محلي. X يشير إلى دليل X-Plane.

|المنطقة|قبل|بعد|ما تحقق وحدوده|
|---|---|---|---|
|overview|[v20](../v20/overview.png)|[v21](overview.png)|مجموعات سقف جديدة ومؤشرات محرك سفلية وعرض VHF. المنظور تقريبي|
|forward|[v20](../v20/forward.png)|[v21](forward.png)|أربعة أعمدة مستقلة ومفاتيح محورية وتنبيه المولد. لا مطابقة موضعية كاملة|
|aft|[v20](../v20/aft.png)|[v21](aft.png)|محددات IRS فقط ومؤشر معدات مبسط|
|mcp|[v20](../v20/mcp.png)|[v21](mcp.png)|نوافذ الأهداف وأقراص EFIS. بقيت بعض الأوضاع في شريط منفصل|
|captain|[v20](../v20/captain.png)|[v21](captain.png)|PFD وND دون إثبات أبعاد هندسية|
|officer|[v20](../v20/officer.png)|[v21](officer.png)|العرض الأيمن مرتبط بتغذية جانبه لكن EFIS مشترك|
|center|[v20](../v20/center.png)|[v21](center.png)|ذراع معدات رأسي وموضع منفصل عن السفر الفعلي|
|cdu|[v20](../v20/cdu.png)|[v21](cdu.png)|شاشة النظرة العامة تستعمل بيانات الطيار. لوحة المفاتيح التفصيلية موروثة|
|throttle|[v20](../v20/throttle.png)|[v21](throttle.png)|اختبار الحركة والتنقل. الأذرع ليست نسخة هندسية|
|pedestal|[v20](../v20/pedestal.png)|[v21](pedestal.png)|قنوات الراديو وعدسات حريق مرتبطة بالاختبار. لا إطفاء|
|flight|[v20](../v20/flight.png)|[v21](flight.png)|المقود تفاعلي. لا نموذج قوى راجعة|
|phone-390|[v20](../v20/phone-390.png)|[v21](phone-390.png)|محاكاة لمس عمودية|
|phone-844|[v20](../v20/phone-844.png)|[v21](phone-844.png)|محاكاة لمس أفقية|

## المطابقة الوظيفية والأنظمة

- يحسب grid المصادر والربط. يبقى مفتاح المولد مختاراً عند عطل IDG، وقد يغذي مصدر آخر الحافلة. رُبطت لمبة المضخة بفقد مسارها، وصُحح وضع الخزانات الرئيسية الفارغة عند تخصيص كل الوقود للوسط. لا يوجد حساب تيارات أو نموذج سحب بالجاذبية. يعرض المستكشف المسار المتاح قبل طلب الحمل.
- تستخدم الشاشتان engineData. قيم البدء تمثيلية، وبيانات الزيت غير مكتملة. ضغط الهيدروليك وتوفر الهواء حالتان منطقيتان. لا تمثل عدسات الحريق كشفاً حرارياً أو إطفاء. حالة تنبيه النظرة العامة محصورة في Crew.alertState.
- ما زال المسار النشط محوراً بخمسة مقاطع. بيانات SimBrief وبيانات الاقتراب مرجع للمقارنة فقط. لا يستخدم التوجيه تردد المحطة. صفحات CLB وCRZ وDES وHOLD وFIX تمارين حقول. اختيار MOD/EXEC لا يوفر نظام إدارة رحلات كاملاً.
- الإجراءات الست عشرة سيناريو محلي. لم يُعتمد SOP لتوزيع PF/PM، ولم يتوفر QRH. لا يثبت نجاح رحلة ديناميكية مطابقة الطائرة.
- Visual Only ينطبق على تفاصيل عدادات الاحتياط المرسومة في المشهد. Missing ينطبق على الإطفاء الفعلي وإعادة التشغيل الزمنية للرحلة. لم تُمنح أي مجموعة Reference Verified. يصف Functionally Simulated سلوكاً مختبراً محدوداً. Partially Simulated تعني تغطية جزء من الطلب. Blocked by External Data تخص الجزء المحتاج إلى بيانات مرخصة، حتى عند وجود واجهة استيراد.

## الاختبارات

اختبارات [Chromium وPlaywright](../../tests) تستخدم اللمس والنقر وتهيئة حالات برمجية. لم يتم فحص جهاز Android فعلي أو إجراء مراجعة مستقلة من طيار. فحص 216 ضغطة في نسخة التطوير يقيس قابلية النقر وأخطاء JavaScript، ولا يقيس صحة كل أمر. جرى فحص لقطات اللوحات كمجموعة، دون قياس كل عنصر. لم تُختبر كل الحقول أو حالات الذاكرة طويلة المدى.

- audit21.py يتحقق من خمسة ملفات مرجعية و25 رفضاً وبقاء FMC دون تعبئة وحفظ البيانات وإشارات المولد والمضخة والتحذير. systems20.py يختبر قرارين تشخيصيين وفقد موارد وعودة التوجيه. network.js اختبر 256 توليفة.
- stations.py فتح عشر لوحات على 1440 و390 و844. touch.py اختبر ثلاث دورات سحب عند 320 و360 و390 و412. upgrade_deck.py استخرج أصول الإصدار من Git بدلاً من قائمة استثناءات ناقصة وأثبت تطابق عينة v20 بعد التحديث دون إنترنت.
- رحلة VAW314 الديناميكية من OMDB إلى OSDI بطول 1099 NM اجتازت 16 مرحلة مع التقاط LOC وG/S التدريبي وحفظ وتصدير واستيراد. لم تُعد تجربة Go-Around في هذه الدفعة. تمت إعادة اختبارات اللوحات بعد تحديث الرسومات.
- راجع [الأعمال المتبقية](../../DEVELOPMENT_BACKLOG.md) و[دليل استكمال العمل](../../CONTINUE_WORK.md).

## مصفوفة 51 محوراً

دليل v21 في العمود الأخير. البنود الموروثة تحتفظ باختباراتها وحدودها في مصفوفة v20 ولا تُحسب إعادة اختبار. الحالة تخص نطاق المطلب العام.

|المحور|التصنيف|الدليل السابق أو الحالي|قيود سابقة أو متبقية|إعادة الاختبار أو تطور v21|
|---|---|---|---|---|
|1 التكليف|Partially Simulated|briefing.js ربط التسجيل والمطارين والبديل والمراجعة • supplements20|لا إثبات صلاحية جوية|briefing وaudit21 • 8a6b23c|
|2 OFP|Partially Simulated|routeSketch وcompareBrief • C|لا تحميل ملاحة نشطة|crew19 وData Source Manager|
|3 الوقود|Partially Simulated|تحدّي BLOCK من الخطة • C وR|الاستهلاك تقريبي|موروث • d4f062a|
|4 الحمولة|Partially Simulated|مطابقة وحدات الملف مع LOAD • C وR|لا CG أو Trim|BALANCE وPROFILE • audit21|
|5 الطقس|Partially Simulated|ملف اختياري ومراجعة قبل الاعتماد • supplements20|لا تغذية حية|references وbriefing|
|6 الإقلاع|Blocked by External Data|حفظ المطابقة وإعادة حساب الرياح عند الاستيراد • R وF بملف اصطناعي|لا محرك أداء معتمد|briefing ومراجعة الأداء|
|7 المطارات|Blocked by External Data|إظهار تعارض المدرج المستورد • C وplans|لا مراجعة AIP مستقلة|RUNWAY وAIRPORT • audit21|
|8 CDU|Partially Simulated|Arrival وAPPROACH REF وإدخال FLAPS/VREF • arrival20|لا برنامج FMC محدد|تصحيح شاشة النظرة العامة • audit21|
|9 IRS|Partially Simulated|إخفاء مفتاح السيناريو في Exam • I وsystems|لم يتحقق توقيت حقيقي|integration|
|10 المسار|Partially Simulated|رسم إحداثيات وعرض VIA • C|لا SID أو STAR فعّالة|crew19 • رسم فقط|
|11 PERF INIT|Partially Simulated|مصدر خارجي للمراجعة فقط • F وC|حقول البرنامج جزئية|موروث • c0a1ef9|
|12 N1|Blocked by External Data|عرض N1 من الملف المطابق أو UNAVAILABLE • F مع وبدون ملف|لا حساب TO-1 أو TO-2|موروث • 64d6537|
|13 TAKEOFF REF|Partially Simulated|speedStrip وLSK يدوياً مع تمييز ACT • F مع ملف واختبار خطأ V1|التخطيط ليس مطابقاً لإصدار FMC محدد|arrival20 اختبر الوصول فقط|
|14 القمرة|Partially Simulated|جهاز مراقبة وتحكم مشترك • arrival20|تجميع تدريبي إضافي|stations • 8a6b23c و3a1979c|
|15 كهرباء|Partially Simulated|onlineGen وgrid • systems20 وnetwork.js|لا تيارات تفصيلية|audit21 وnetwork|
|16 APU|Partially Simulated|فحص حالة البدء والتوقف القائمة • F وsystems|لا منحنيات EGT حقيقية|موروث • 242a957|
|17 الوقود|Partially Simulated|عزل feedL/R • systems20|لا ضغط عددي|اختبار فقد تغذية المضخة • audit21|
|18 الهواء|Partially Simulated|عزل duct وpack • systems20|لا منحنيات ضغط|systems20 وAIR في المستكشف|
|19 هيدروليك|Partially Simulated|ربط ضغط A بالحركة واختبار B • systems20 وcrew19|لا نموذج تدفق|integration وHYD في المستكشف|
|20 ضغط المقصورة|Partially Simulated|cabinTick • systems20|تقديري|systems20|
|21 بدء المحرك|Partially Simulated|startStation • arrival20|قيم تمثيلية|arrival20|
|22 ترتيب التشغيل|Partially Simulated|توجيه للساعة ومصادر التغذية • F|لا SOP ملزم|موروث • c0a1ef9|
|23 شاشة المحرك|Partially Simulated|N1 وN2 وEGT وFF والزيت • arrival20|لا معايرة محرك|شاشة النظرة العامة • stations|
|24 الدفع|Partially Simulated|مراجعة الأذرع والرفارف • D وbuttons|لا منظومة reverse مستقلة|موروث • 242a957|
|25 التحضير|Partially Simulated|اختبار FIRE وتحذير ANTI-ICE • C|لا إطفاء أو أكسجين أو نموذج جليد|اختبار FIRE • audit21|
|26 التوجيه|Partially Simulated|التقاط LOC وG/S وإلغاؤهما • systems20 وdynamic_trip|محور افتراضي فقط|flight مع APP_SIM|
|27 الساعة|Functionally Simulated|إعادة فحص النبضات والتوقف • R وI|زمن الحركة منفصل|stations|
|28 المدرّب|Partially Simulated|تدرج الشرح وأسئلة سببية • C|لا فهم نص حر|systems20 • تشخيص مع تلميح|
|29 التحديد|Partially Simulated|مراجعة locateTask • F|لا اختبار كل الدقات|navigation|
|30 القوائم|Partially Simulated|إعادة مراجعة البندين عند GA • D مع GA|تحديات مختصرة|موروث • 1cd4ca1|
|31 الأنماط|Partially Simulated|خمسة خيارات بنفس المحرك • C وQ|لا منهج مستقل لكل مستوى|crew19|
|32 الهاتف|Functionally Simulated|وضع ENG START مشترك • arrival20 وtouch|Chromium بمحاكاة لمس|touch وstations|
|33 التكامل|Partially Simulated|FaultLab وفقد 12 مورداً أو وظيفة • systems20|لا QRH|systems20 وaudit21|
|34 الحفظ|Functionally Simulated|تجنب كتابة app عند الفصل • upgrade_deck|لا يشمل كل الحالات|upgrade_deck وflight|
|35 التقرير|Partially Simulated|Practice.retry وسجل الردود • C|لم يختبر كل سؤال|تسجيل محاولة التشخيص • systems20|
|36 الاختبار|Partially Simulated|اختبار الإدخال والرفض والاستئناف • arrival20|بيانات اختبار|audit21 وflight وstations|
|37 المرجع|Blocked by External Data|تحديد النطاق والمراجع أعلاه • قراءة مصادر|لا مصادقة Boeing|ص17 • مراجعة ترتيب مجموعات فقط|
|38 النشر|Functionally Simulated|sw.js v20 • upgrade_deck|النشر في تقرير التسليم|sw.js وupgrade_deck v20 → v21|
|39 الاستمرارية|Partially Simulated|نقاط رجوع Git • git log|لا تشغيل دائم|CONTINUE_WORK.md|
|40 تحسين مستقل|Functionally Simulated|توحيد توزيع المضخات • systems|غير معاير هندسياً|استخراج ملفات الاختبار من Git • upgrade_deck|
|41 التصميم|Partially Simulated|إضاءة ومفاتيح وشاشات SVG • stations وR|ليست نسخة بصرية مطابقة|مقارنة بصرية أعلاه|
|42 الصوت|Partially Simulated|ربط speechSynthesis وتنبيه غياب الصوت • C وR|الصوت المسموع غير متحقق|موروث • c0a1ef9|
|43 كامل الرحلة|Partially Simulated|مقارنة تقرير الهبوط وإدخال السرعة يدوياً • arrival20|لا حساب VREF|VAW314 • APP_SIM|
|44 الحركة|Partially Simulated|Air.polar وLVL CHG • systems20 ورحلة GA|نموذج مبسط|flight وsystems20|
|45 مستويات التعلم|Partially Simulated|Practice وCrew • C|لا تقييم معتمد|تشخيص عشوائي واختبار الصواب والخطأ|
|46 الاتصالات|Partially Simulated|Company وتأكيد عدد الركاب • systems20|نصي تدريبي|systems20|
|47 الرئيسية|Partially Simulated|progressLedger للرحلات المحفوظة • مراجعة كود|لا تقييم معتمد|موروث • 7227ce6|
|48 إعادة الاختبار|Partially Simulated|اختبارات إضافية وتشغيل متكرر • systems وnavigation وC|لا اختبار كل تبديلة ممكنة|إعادة اختبارات القمرة والمصادر|
|49 الإدارة|Partially Simulated|stable-v19-1 وcrew-v20 • git branch|فرع احتياطي محلي|stable-v20 محلياً|
|50 القبول|Partially Simulated|تمييز حدود كل مجموعة • المصفوفة|لا تطابق تشغيلي شامل|قبول جزئي فقط|
|51 التسليم|Partially Simulated|صور ومراجعة الأدلة • عد الصفوف|القيود موضحة|دليل ومصفوفة وصور v21|
