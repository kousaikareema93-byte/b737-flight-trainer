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
