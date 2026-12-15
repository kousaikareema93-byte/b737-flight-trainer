# سجل المراجعة v23

الأولوية 0 للجاهزية والحركة وسلامة الحفظ، 1 للترابط، 2 للشكل والتوسعات. أسماء الاختبارات تشير إلى tests/*.py. نجاح السيناريو لا يثبت المطابقة للطائرة.

|البند|أولوية|النتيجة والحدود|دليل أو اختبار مطلوب|الحالة|
|---|---|---|---|---|
|1 المرجع|1|مقتطفات المستخدم D6-27370-TBC Rev 10 لعام 2002 فقط، لا تحقق مستقل من تكوين الطائرة|يلزم دليل التكوين|Blocked – Reference Required|
|2 التكليف|1|جزئي، مسارات تدريبية ومراجعات، لا AIRAC مضمونة|plans وbriefing|Partially Implemented|
|3 التوازن|0|جزئي، عزوم مناطق وشحن ووقود في CLASSROOM وTrim يدوي، لا أذرع طائرة حقيقية|readiness22 وpublic23 وclassroom23|Partially Implemented|
|4 الأداء|0|بطاقة داخلية باستخدام نموذج الحركة، لا أداء محرك متعطل أو عوائق|readiness22 وpublic23 وclassroom23|Partially Implemented|
|5 CDU|1|جزئي، إدخال يدوي ومقارنة السرعات، مطابقة جميع الصفحات مفتوحة|flight|Partially Implemented|
|6 IRS|1|محاذاة تدريبية، توقيت واقعي غير مثبت|flight|Partially Implemented|
|7 الكهرباء|1|مصادر مترابطة تدريبياً، تحقق المولدات|flight|Partially Implemented|
|8 الوقود|1|جزئي، اختبار توقف الاستهلاك، تدقيق توزيع الخزانات مفتوح|tug22|Partially Implemented|
|9 الهواء|1|جزئي، شروط تشغيل وتغذية، ضغط غير معتمد|flight|Partially Implemented|
|10 المحركات|1|تشغيل متدرج، لا تحقق منحنيات المحرك|flight|Partially Implemented|
|11 بعد التشغيل|1|شروط جاهزية إضافية، لا SOP مشغل موثق|flight|Partially Implemented|
|12 ATC|0|التصريح قبل التشغيل في الديناميكي، لا توزيع محلي للجهات|flight|Partially Implemented|
|13 الرد|1|النداء والتعليمات، لا فهم حر لكل الصيغ|ground22|Partially Implemented|
|14 VHF|1|ضبط خشن ودقيق، قنوات تمرين|flight|Partially Implemented|
|15 XPDR|1|مطابقة الرمز، TCAS غير مكتمل|flight|Partially Implemented|
|16 الطاقم|1|عدد الركاب والسحب، تنسيق جزئي|tug22 وflight|Partially Implemented|
|17 السحب|1|اختياري مستقيم، لا هندسة مواقف|tug22|Partially Implemented|
|18 التاكسي|0|مسار ALPHA مستقل وحماية نقطة الانتظار وإيقاف التجاوز، بلا خريطة حقيقية|ground22|Partially Implemented|
|19 الدفع|0|مشترك ومستقل، هندسة الأذرع تقريبية|mobile22|Partially Implemented|
|20 التحكم|0|عودة الأوامر للوسط، معايرة Gamepad مفتوحة|stations|Partially Implemented|
|21 التوجيه|0|فصل Tiller وRudder عن Roll، تقريب تدريبي|mobile22|Partially Implemented|
|22 الكبح|0|تدريجي وتفاضلي، لا تحقق Anti-skid|mobile22 وground22|Partially Implemented|
|23 شاشة الحركة|1|عرض PFD وND وبيانات المحركات وMCP في Sim، ATC بالتمرير، لا ظهور متزامن لكل الأدوات|mobile22|Partially Implemented|
|24 الرفارف|0|فحص الوضع الفعلي، توقيت غير معتمد|flight|Partially Implemented|
|25 MCP|1|فحص أهداف تدريبية، ليس AFDS كاملاً|flight|Partially Implemented|
|26 الشاشات|1|قراءات متغيرة، معايرة غير مثبتة|flight|Partially Implemented|
|27 العجلات|1|شرط وضع العجلات، تفاصيل كل عجلة مفتوحة|flight|Partially Implemented|
|28 الإقلاع|0|فحص مشترك وإعادة تقييم أثناء التدحرج، المسار الإجرائي لا يختبر الموقع|ground22 وflight وpublic23 وclassroom23|Partially Implemented|
|29 الحركة|0|فصل المسافة الجوية والتحقق من التدحرج، القوى تقريبية|flight|Partially Implemented|
|30 المدرب|0|أسباب المنع، الشرح المتدرج غير شامل|ground22|Partially Implemented|
|31 القوائم|1|مراجعة PM، لا محاكاة طاقم كاملة|flight|Partially Implemented|
|32 القمرة|2|تنقل عشر لوحات، المطابقة البصرية مفتوحة|stations|Partially Implemented|
|33 الهاتف|1|Chromium بمحاكاة لمس، يلزم أجهزة فعلية|navigation وmobile22|Partially Implemented|
|34 الزمن|0|توقف السحب واستمرار الساعة بالتنقل|tug22 وstations|Partially Implemented|
|35 الحفظ|0|اختبار v22 برحلة VAW314 معاد إنشاؤها دون اتصال وتصدير واستيراد، يلزم اختبار حفظ وسط الإقلاع القديم|upgrade_deck وflight|Partially Implemented|
|36 التقرير|2|تقرير رحلة جزئي، فصل جميع أخطاء البرنامج مفتوح|flight|Partially Implemented|
|37 الاختبارات|0|رحلة إجرائية دون حقن، اختبار ديناميكي منفصل، لم تستنفد كل التباديل|flight وpublic23 وclassroom23|Partially Implemented|
|38 التسليم|1|نسخة stable-v22 وصور docs/v23|deployed للتحقق بعد النشر|Partially Implemented|


## حدود تصنيف البنود

التصنيف الإجمالي يتبع نطاق البند كله. لا تعني نتيجة المسار الطبيعي اعتماد كل مفتاح أو إجراء فرعي.

|الجزء المحدد|الحالة|الدليل أو القيد|
|---|---|---|
|إصدار بطاقة CLASSROOM ومطابقة Trim وإبطال القيم المتغيرة في نطاقها|Fully Implemented and Tested|public23 وclassroom23|
|العودة بحفظ VAW314 أُنشئ على v22 بعد ترقية العامل دون اتصال|Fully Implemented and Tested|upgrade_deck على حفظ مبكر|
|مشغّل معتمد وحساب توازن هيكل حقيقي|Blocked – Reference Required|لا دليل كامل خاص بالتجهيز ولا جداول مرخصة|
|مخارج المحرك الواحد وتجاوز العوائق|Not Implemented|تمرين تسارع وتوقف فقط|
|استعادة حفظ المستخدم الشخصي من هاتفه|Blocked – Technical Limitation|ملف الحفظ غير موجود في مساحة العمل|
|مطابقة جميع أدوات الهاتف في وقت واحد|Partially Implemented|mobile22 على Chromium، يلزم تمرير على أصغر الشاشات|

انظر [دليل CLASSROOM](CLASSROOM.md) للمصادر والافتراضات. اختبار public23 يستعمل متصفحاً نظيفاً ومحتوى المستندات الظاهر. flight.py مع LAB=1 اختبار تقني مستقل يقرأ حالة المحاكاة ويحرك أدوات برمجياً.

## v24 · اختبار Android حتى المرحلة الخامسة · VAW773

هذا القسم يحدّث نتائج v23 أعلاه. الاختبارات المؤتمتة في tests. لا توجد شهادة مطابقة لطراز أو مشغل.

|رقم الملاحظة|التغيير|اختبار أو دليل|الحالة وما بقي|
|---|---|---|---|
|1 Dispatch|مقارنة المرشحين من OFP، رياح المحطات، وقود التحويل، مخصص التاكسي في تقدير الوصول|field24 وconsistency وplans|Partially Implemented · لا بيانات قيود موثقة أو طقس حي يغيّر قرار الترتيب، المسار الجوي يستخدم رياحاً مبسطة|
|2 IRS|اختيار NAV مباشرة، عداد، توقف التقدم مع الحركة، تدريب إعادة محاذاة مشروطة ورسالة مطار غير معروف|field24 وflight|Partially Implemented · توقيت وLSK وEXEC في POS INIT بحاجة للتحقق من نسخة FMC|
|3 RTE|ورقة NEXT للمراجعة اليدوية من Navlog مع VIA وTO وحالة MOD وفجوات وEXEC|field24 وreview18|Partially Implemented · مرجع منفصل عن التوجيه وتعديل المسار الجوي|
|4 DEP/ARR|إتاحة مدرج الوصول من 2R بعد تفعيل المسار والتحقق من OFP|field24|Partially Implemented · SID وSTAR والانتقالات وإجراءات الاقتراب المنشورة تتطلب قاعدة مرخصة|
|5 LEGS|مسافة كل جزء للتمرين واتجاه المحور، ومراجعة المسافة والاتجاه الحقيقي من الملف|مراجعة الكود، يلزم اختبار جميع صفحات ملف طويل|Partially Implemented · قيود الملاحة والتوجيه من الملف غير منفذة|
|6 PERF INIT|MOD مؤقت، بيان وزن حالي ومخطط ومطابقة ZFW ووقود الإقلاع مع TOW، FINAL خاص بالتدريب|field24 وupgrade_deck مع FIELD773 وflight|Partially Implemented · لا نمذجة كاملة لسياسة FMC reserves|
|7 EFB|CLASSROOM 2 يحسب التسارع والتوقف والسقف الأرضي والأهداف التدريبية والمدخلات المؤثرة|classroom23 وfield24 وpublic23|Partially Implemented · لا SEL TEMP أو أسطح مبللة أو عوائق أو معاملات معتمدة|
|8 التوازن|توزيع الأمتعة ضمن وزن الراكب، أمر تحميل الخزان الأوسط من EDIT، ربط العزم ببطاقة الأداء|field24 وbriefing|Partially Implemented · أذرع افتراضية، لا اتزان جانبي أو DOW موثق|
|9 التهيئة|مقارنة 9 توليفات، Packs وAnti-Ice وتدرّج الدفع ومطابقة الحالة|classroom23 وground22|Partially Implemented · معاملات حساسية خاصة بالتمرين|
|10 SOP|دليل عربي وإرشاد PF وPM متاح داخل صفحة المراحل|VIRTUAL_SOP.md وpublic23|Partially Implemented · لا تحقق من النداءات الصوتية الفردية|
|11 المدرب|مصادر إدخال وأسماء مفهومة وفصل مراجعة المرحلة عن فتح صفحة أخرى|flight وpublic23|Partially Implemented · بعض المتطلبات تبقى مجمعة|
|12 المدرج|FULL وSIM-500 وبيان اتجاه الرياح والفصل بين بيانات الطول والتمرين|classroom23 وreadiness22|Partially Implemented · لا LDA أو تقاطع أو ميل موثق|
|13 الاستقرار|إبقاء بطاقات LAB1 القديمة واختبار الحفظ والتاكسي والسحب والتحكم|upgrade_deck وmobile22 وtug22 وground22|Partially Implemented · لا هاتف فعلي|
|14 التحقق|إعادة بناء VAW773 على 0715f1a بالحمولة المفترضة 140 راكباً و925 كغ، والمدرجين 12L و16C والبديل OERK|FIELD773=1 python tests/upgrade_deck.py|Partially Implemented · لا وصول لحفظ الهاتف الخاص|

القيم المعاد إنتاجها بالكيلوغرام هي 54625 + 12323 = 66948 و66948 − 300 = 66648. وقود الإقلاع 12023 والوقود المخطط عند الهبوط 5604. بيانات الحالة الاختبارية محصورة في الاختبار ولا تدخل قرارات التطبيق.
