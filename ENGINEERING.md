# مراجعة نموذج التدريب بعد 4ce5e03

هذا محاكي تعليمي لنقطة كتلية. لا توجد جداول أداء معتمدة أو خرائط محرك معتمدة أو معايرة بمسجّل رحلة أو نموذج 6 درجات حرية. لم يتوفر دليل Boeing Operations Manual في ملفات المشروع لهذه المراجعة. لا تستخدم النموذج لاختيار سرعات، أو قبول مدرج، أو تخطيط وقود، أو تنفيذ إجراء طيران.

## تجربة رحلة

1. في Dispatch اختر المطارين وطرفي المدرج والمسافة التدريبية والرياح القادمة بالاتجاه الحقيقي. اترك المسافة فارغة للتقدير المباشر أو أدخل رموز المطارات الوسيطة. المسافة اليدوية تمرين مستقل. راجع LOAD وOFP وWX. طابق المدرج والرياح في EFB ومستوى OFP في PERF INIT وCRZ. أدخل ارتفاع الاعتراض INT المعروض في DES إن استخدمت الصفحة.
2. فعّل الحركة قبل التاكسي. عند كل اتصال راجع بطاقة ATC الافتراضية، ثم اضبط VHF 1 STBY يدوياً وانقل التردد إلى ACTIVE. بعد طلب التصريح أدخل رمز SQUAWK المخصص للسيناريو. القنوات مولدة على شبكة 25 kHz ولا تشير إلى محطات المطارات. يمكن ضبط 121.500 يدوياً على COM2 في تمرين المراقبة، ولا يوجد استقبال صوتي حي. أعد المعلومة المطلوبة من الرسالة الإنجليزية. أمثلة لصيغ مقبولة حسب الرسالة هي RUNWAY 12R أو 12R، وFL350 أو 35000 أو MAINTAIN 35000 FEET. يدعم المحلل أرقاماً منطوقة بالإنجليزية منفردة ونداء الرحلة في الطرفين. لا يفهم كل العبارات. [FAA AIM 4-2](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap4_section_2.html) مرجع للمصطلحات. الرسائل مختصرة ومبرمجة ولا تمثل اتصالات حية.
3. اختر LNAV وVNAV للتسليح، وبعد الإقلاع اختر CMD. يتحكم A/T بالسرعة مستقلاً. يستهدف VNAV ارتفاع MCP ضمن حدود FMC والخطة. راقب FMA عند التقاط ALT HOLD، إذ تنتقل السرعة إلى MCP. تغيير هدف الارتفاع وحده لا يلغي HOLD. اختر V/S بالإشارة الصحيحة أو أعد اختيار VNAV. فصل CMD ينقل الميل الحالي للتحكم اليدوي، وفصل A/T يعيد التحكم إلى موضعي ذراعي الدفع.
4. بعد الاستقرار في مستوى الخطة قارن تقدير الوقود الحي بخطة الوصول. في خانة مراجعة الخطة أدخل Block ناقص Taxi وTrip. عند TOD اختر INT ثم VNAV. خفض السرعة قبل الاقتراب. في مرحلة الهبوط اختر هدف MCP صفرًا ثم VNAV لتفعيل مسار التدريب إلى ارتفاع المدرج. هذا ترميز خاص بالتمرين، وليس إجراء Boeing. عند التلامس ينفصل التوجيه والدفع الآلي، فراجع الذراعين واستخدم الفرامل.
5. مع CMD وA/T والمسار الفعال، يعيد GO AROUND فتح مرحلة الاقتراب والاتصال. يتجه النموذج إلى INT بسرعة مستهدفة 165 عقدة، ويتجه عكس محور التدريب إلى أن تبقى 23 NM أو أكثر ثم يعترض المحور مجددًا. لا ينقل الطائرة لحظيًا أو يغير الرفارف أو يعبئ MCP. راقب التقاط الارتفاع وأعد ضبط السرعة. هذا تمرين هندسي بلا عوائق أو مسار منشور أو منطق TO/GA حقيقي.

## المعادلات والوحدات

- يتقدم الزمن بخطوة 0.1 ثانية محاكاة. الارتفاع بالقدم MSL، والسرعات بالعقدة، والمسافة NM، والكتلة كغ، والقوة نيوتن. التحويلات 1852 م للميل البحري، 0.3048 م للقدم. مضاعف الزمن يزيد عدد الخطوات. إخفاء الصفحة أو الاستئناف يوقف الساعة.
- جو جاف طبقي حتى 14 كم. T=288.15−0.0065h بالكلفن إلى 11 كم ثم ثابتة. الضغط من التوازن الهيدروستاتيكي وقانون الغاز المثالي، ρ=p/(RT)، a=√(1.4RT). [NASA، طبقات الغلاف الجوي](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/earth-atmosphere-equation-metric/) مرجع للبنية، والمعاملات هنا تقريب مستقل. لا يؤثر QNH أو OAT المدخل في EFB على جو الحركة.
- Mach=TAS/a. من [علاقات الجريان المتساوي الإنتروبيا](https://www.grc.nasa.gov/www/k-12/airplane/isentrop.html) نحسب ضغط الصدم p[(1+0.2M²)^3.5−1] ونحل العلاقة العكسية عند سطح البحر للحصول على IAS≈CAS دون أخطاء جهاز أو موضع. المجال دون الصوتي فقط. نطرح المركبة الرأسية تربيعيًا ثم نجمع متجه الريح مع السرعة الأفقية للحصول على GS والمسار. على الأرض تتبع GS العجلات وتعتمد قراءة الهواء على المركبة الطولية. لا انجراف للعجلات.
- [الرفع](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-equation/) و[المقاومة](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/) و[المقاومة المستحثة](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/induced-drag-coefficient/) و[توازن القوى في الصعود](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/forces-in-a-climb/) من NASA. q=ρV²/2، الرفع المطلوب mg/cos(bank) مع حد qS CLmax، والمقاومة qS CD. تسارع المسار (T−D)/m−g sin(γ) مع حماية المقام عند السرعات الصغيرة. دوران منسق g tan(bank)/V. أمر الميل يمثل زاوية المسار تقريبًا. قصور الرفع يفرض هبوطًا تقريبيًا، بلا نموذج زاوية هجوم أو انهيار تفصيلي.
- افتراضات البرنامج القابلة للمعايرة فقط هي S=124 م² وCLmax=1.50+0.035F وCD=0.021+0.001F+0.045CL² وإضافات مكبح الهواء، حيث F رقم وضع الرفارف. أقصى دفع مشترك 220000(ρ/1.225)^0.72. في الخطط السابقة فقط، التدفق لكل محرك يعمل 165+0.014T كغ/ساعة، ولا احتساب لاستهلاك APU. تحسب الكتلة من ZFW والوقود الباقي. حدود رقمية للحماية عند Mach 0.95 و45000 قدم و6000 قدم/دقيقة وليست حدود تشغيل. لا تمثل مؤشرات المحركات خرائط CFM56. بقي حساب EFB القديم تمرين إدخال مستقلًا.


## خطة الإصدار الثالث

تستمر الرحلات السابقة بحسابات الإصدار المحفوظ حتى لا يتبدل وزنها أو رصيدها أو بيانات الطيار. لا يوجد تحويل تلقائي لخطة جارية. يحافظ الإصدار الثالث على بنية الحفظ العامة ويميّز الرحلات الجديدة عبر plan.version.

- كانت القراءة 7.43 عقدة تساوي تقريباً 10 × cos(90° − 48°). استُخدم محور الوصول عند الوقوف، واختُزلت TAS إلى السرعة الطولية فقط. الآن يُطرح متجه الرياح من متجه السرعة الأرضية. طول الفرق هو TAS، ومركبته الأمامية غير السالبة تدخل علاقة الضغط لحساب IAS على الأرض. عند السكون قد تكون TAS غير صفرية وGS صفرًا. هذا تقريب عند سرعة منخفضة وانحراف جانبي كبير، ولا يحاكي عتبات إظهار شريط السرعة الفعلي. لا يبدأ العداد بالتفعيل أو الاستئناف من ملف.
- تستخدم الخطة والحركة علاقة التدفق لكل محرك من [OpenAP](https://github.com/junzis/openap/blob/master/openap/fuel.py)، مع [معاملات B738](https://github.com/junzis/openap/blob/master/openap/data/fuel/fuel_models.csv) و[مرجع CFM56-7B26E رقم 11CM072](https://github.com/junzis/openap/blob/master/openap/data/engine/engines.csv). النسبة قوة المحرك بالنيوتن مقسومة على 117000، مع تقييد ناعم وفق Air.flow. إذا كانت النسبة المقيدة x فالتدفق كغ/ساعة يساوي 3600 c1 (1 − exp(−c2 x exp(c3 x))) حيث المعاملات 1.075484519 و1.877730317 و1.889552214 بالترتيب. المحرك المتوقف يستهلك صفرًا. النموذج لا يستبدل بيانات أداء المشغل، والقوة المقدرة لا تمثل خريطة دفع المحرك.
- إعادة حساب الميزانية تجمع Taxi + Trip + 5% من Trip بعد التقريب + Alternate + 1800 كغ احتياطي نهائي + Extra. وقود الإقلاع هو Block ناقص Taxi ووقود الهبوط يطرح Trip أيضاً. يضاف كل رصيد إلى ZFW للحصول على وزن مرحلته. حدود الوزن وسعة 20900 كغ وافتراضات الاحتياطي للتمرين فقط. يحرق المحرك من Block حسب الزمن والدفع الفعليين للمحاكاة، فلا يُخصم بدل التاكسي مرة ثانية. لا يتوقع تطابق الرحلة مع الميزانية.
- المسافة مجموع أقواس دائرة عظمى تقريبية بين مراكز مطارات اللقطة بنصف قطر 3440 NM وتقريب كل مقطع. لا توجد بيانات مواقف أو ربط بمسار AIRAC. الرياح موحدة. ترتب أطراف المدرج حسب الرياح الأمامية ثم الطول بعد طرح إزاحة العتبة. يقارن البديل أفضل طرف له بمدرج الوصول من حيث العرض والطول بعد الإزاحة، مع أولوية تجنب الرياح الخلفية ثم الأبعاد ثم القرب. ليست هذه معايير قبول تشغيلي. لا توجد بيانات صلاحية طائرة أو طقس أو NOTAM موثقة. يقدر وقود البديل بتشغيل منحنى مستقل من الوصول إلى البديل دون احتياطي بديل متكرر أو نمذجة تفصيلية للاقتراب الفائت.
- الرحلات التي لا تتسع لمراحل FL100 والاقتراب تستخدم ميزانية مقربة بتقليص زمن المقاطع والمسافات بنسبة واحدة. تعرض كتخطيط إجرائي فقط ولا يُفعّل محرك الحركة لها.

## الخطة والملاحة وتقييم الأداء

- البيانات من [OurAirports](https://ourairports.com/data/) في 14 ديسمبر 2026. يعيد الأمر `python tests/extract_airports.py airports.csv runways.csv` بناء ملف المطارات من لقطة المصدر. بصمة SHA-256 للمطارات `accb930f25d580781f53ab931265ffbe532966599849dbf74aab7a80cdd89476` وللمدارج `550048b56a508e1cfde34a9dbd06ed09f7f1b62b60afb2b4a7ada269b076a5ce`. تُستبعد السجلات المغلقة أو بلا اتجاه. ارتفاع المطار بديل عند غياب ارتفاع الطرف، والإزاحة المفقودة تُعامل كصفر. لا تحقق من NOTAM أو المسافات المعلنة أو صلاحية البديل. ترتيب البدائل بالمسافة الكروية فقط. القيم في WX سيناريو.
- في الإصدار الثالث يبدأ المشهد بمحور مدرج المغادرة من نقطة صفر محلية. عند انفصال الطائرة ينتقل مرجع المسار المحلي إلى محور الوصول مع بقاء اتجاه الطائرة دون قفزة. لا يمثل هذا الانتقال انعطاف مغادرة منشوراً. لا توجد إحداثيات GPS حية أو إجراءات SID/STAR أو تضاريس. تتغير أرضية التمرين من ارتفاع المغادرة إلى الوصول في منتصف المسافة. يقسم ND المسافة على خمس أرجل افتراضية، ويعوض LNAV الرياح بانحراف الاتجاه ويحد زاوية الاعتراض. ليست HOLD وFIX مسارات توجيه.
- تقسم الخطة الارتفاع إلى شرائح حتى 1000 قدم مع تقدير الكتلة حسب الحمولة والمسافة، صعود 2000 قدم/دقيقة عند 250 ثم 270 عقدة وسقف Mach 0.78، نزول 1800 عند 240، واحتياطي مسافة نهائية 23 NM. ينخفض المستوى من FL350 بخطوات 1000 قدم حتى FL100 عند قصر المسافة. TOC وTOD تقديران من بداية المسار، وقد لا تتسع الرحلات القصيرة جدًا لجميع المراحل. لا يفرض العداد نقطة النزول على الطائرة. INT نحو 3000 قدم فوق المدرج مقرب إلى مئات الأقدام.
- وقود الرحلة مجموع تدفقات الشرائح مع سماح 100 كغ للإقلاع، وبدل تاكسي منفصل 300 كغ. الاحتياطي وهامش 5% افتراضات قديمة للتمرين. تقدير الوصول الحي يطرح من المخزون الفعلي ما تبقى من ميزانية كل مرحلة بالاستيفاء الخطي بين حدودها. لا يعيد حل المسار إذا تغيرت السرعة أو نفذت دورة إضافية. قد يكون التقدير سالبًا عند العجز.
- حدود تقييم الاقتراب تعليمية مختارة وليست SOP. بين 1000 و50 قدمًا فوق المدرج يراقب النموذج 130–175 IAS ونزول 300–1100 قدم/دقيقة، اتجاه مسار ضمن 5 درجات، انحراف داخل نصف العرض، فرق ارتفاع حتى 150 قدمًا عن مسار 318 قدمًا لكل ميل إلى نقطة تبعد 0.22 NM بعد العتبة، ورفارف 30/40 ومكبح هوائي مسلح. لا يحاكي flare. يسجل اللمس فوق 900 قدم/دقيقة، الخروج الجانبي أو تجاوز الطول الهندسي بعد إزاحة العتبة، والتباطؤ حتى أقل من عقدة. تبقى ملاحظات المحاولات السابقة بعد إعادة الاقتراب.
- يعرض التقرير عينات كل دقيقة وعند تغيّر المرحلة أو CMD أو حالة الطيران حتى 1500 عينة وآخر 32 حدثًا، وتنتقل مع تصدير الرحلة. لا يثبت غياب علامة المراجعة أن المتدرب لم ينفذ الإجراء. لا سجلات بأثر رجعي. تحفظ ملفات d0e699b مساراتها ومدارجها الافتراضية وحساب الخطة القديم ونافذة الوصول القديمة، وتبدأ الاستعانة بالنموذج الجديد عند متابعة الحركة. لن يتطابق تطور الحركة مع الإصدار السابق.


## إعادة الاختبارات

من جذر المشروع، باستخدام Python Playwright وChromium في /usr/bin/chromium، نفّذ الأوامر التالية. لتشغيل اختبار الرحلة على النشر حدّد TRAINER_URL لملف index.html. يقارن الاختبار محتوى الصفحة وملفات التطبيق بالنسخة المحلية قبل التفاعل.

```sh
python tests/consistency.py
python tests/plans.py
python tests/upgrade.py
FROM_V12=1 python tests/upgrade_deck.py
python tests/navigation.py
python tests/touch.py
python tests/controls.py
python tests/flight.py
DYNAMIC=1 DESKTOP=1 WIDTH=1440 python tests/flight.py
MIN_TOW=65000 DYNAMIC=1 DESKTOP=1 WIDTH=1440 ROUTE="OMAA OKKK 520 15 130" python tests/flight.py
DYNAMIC=1 ROUTE="OERK OEJN 520 14 250" WIDTH=412 EXAM=1 python tests/flight.py
DYNAMIC=1 ROUTE="OTHH OBBI 150 0 0" GA=1 python tests/flight.py
```

يقيس plans حسابات 14 مطارًا × 13 وجهة × 3 حالات، مع تبديل البديل واختبار رفض مدرج غير موجود. لا يطير هذه الرحلات. يولّد اختبار الرحلة الفعلية الحمولة عند استلام التكليف ويضيف وقود تمرين عند الحاجة إلى حد EFB الأدنى. تسجل السكربتات الوزن الفعلي في النموذج. تُختبر الأعطال على نسخ منفصلة من حالة الرحلة داخل Chromium بعد بدء المحركين. اختبار الترقية يُنشئ حالة جوية اصطناعية داخل إصدار d0e699b ثم يحفظها ويقارن حقولها بعد تحميل الإصدار الجديد.

## نتائج تاريخية من Chromium قبل خطة الإصدار الثالث

الصفوف لرحلات منفردة، لاختبار اتساق البرنامج وليست مرجعًا لأداء الطائرة. الوزن هو TOW في ورقة الحمولة. طول التوقف من التلامس حتى أول قراءة GS أقل من عقدة، حسب محور التمرين.

| المسار | NM | TOW كغ | المستوى | الرياح °T / kt | بعد العتبة م | مسافة التوقف م |
|---|---:|---:|---:|---:|---:|---:|
| OMDB → OSDI | 1000 | 60268 | FL350 | 090 / 10 | 412 | 522 |
| OTHH → OBBI مع إعادة الاقتراب | 150 | 60287 | FL230 | 000 / 0 | 413 | 546 |
| OERK → OEJN في وضع الاختبار | 520 | 60258 | FL350 | 250 / 14 | 411 | 542 |
| OMAA → OKKK | 520 | 65337 | FL350 | 130 / 15 | 409 | 453 |

أكملت الرحلات الأربع المراحل الست عشرة والتصدير والاستيراد. تغيّرت الرياح والحمولة والمسافة معًا، فلا تنسب فروق التوقف إلى متغير واحد. في رحلة الرياض رصدت الجولة الأولى خروجًا جانبيًا بسبب تطبيق سمت مقدمة الطائرة على العجلات. بعد الإصلاح يحفظ النموذج اتجاه متجه السرعة عند اللمس ويدوّر المقدمة نحوه تدريجيًا. إعادة الاختبار لم تسجل خروجًا.

لقطات Playwright لرحلة دبي–دمشق تعرض [الشاشات أثناء الطيران](docs/engineering/cruise.png) و[السرعات والوقود](docs/engineering/status.png) و[الاقتراب](docs/engineering/final.png).

### v32.24 · constrained descent (training only)
For an active LEGS speed cap in coupled LNAV/VNAV with A/T and without SPD INTV, let V be current TAS in m/s and U(h) the TAS at target indicated speed. At zero thrust, dV/dt = −D/m − g·VS/V. Requesting U′(h)·VS + 0.065·(U−V) yields a lower bound on signed VS of [−D/m + 0.065·(V−U)] / [g/V + U′(h)]. Use the existing polar, a one-foot numerical derivative and the existing 30 m/s divisor floor. Limit the descent command, never change actual altitude or IAS to meet a constraint. The thrust loop also tracks changing target TAS at measured VS. A late descent may require drag or revised clearance. No guarantee of feasibility, certified speed tolerance or Boeing implementation. The displayed profile FPM is the geometric request before energy limiting, not actual VS. Crossing reports use rounded altitude and speed.

### v32.27 · training energy model
At zero thrust, steady vertical velocity in m/s is −drag × TAS / (mass × g). This pays for drag through altitude loss. If hydraulic authority remains, add the requested pitch component so pitch can still exchange speed and height. With no authority the model uses passive glide. Existing lift and vertical acceleration bounds remain. This is not a stall, windmilling, phugoid or engine-out performance table. IAS can increase during descent with nearly constant TAS. Auto-pause is a simulator event. Resume for motion.
LVL CHG uses nominal pitch-loop vertical rate and local TAS derivative for constant IAS plus speed feedback. Combined thrust demand is allocated to available engines only. Each remains bounded by its own share. Lever slew uses the existing simulated N1 rate divided by the 80-point working range (22.5% travel/s). No Boeing thrust limits inferred. N2 and EGT remain illustrative functions of spool state. Legacy motion.n1/n2 are engine 1/2 fan readings.

### v32.30 classroom landing
The virtual VNAV final uses 318 ft/NM, so nominal sink is GS × 318/60 ft/min. It continues to touchdown without an independent pitch intervention. SIM FLARE is a separate opt-in aid on final with CMD and LNAV/VNAV final or simulated LOC/G/S, controls available, actual flaps 30/40 and gear down. Below 40 ft above modeled runway elevation the commanded sink is bounded by 220 + 15 × height in ft/min. Actual pitch, lift and rate dynamics still apply. A simulated assisted contact requests steering only, a capped 2 deg/s proportional track and cross-track correction, cancelled by pilot steering or differential braking, loss of modeled rudder supply or stop. No braking automation, terrain radio altimeter or certified autoland.
Existing >900 ft/min is a classroom finding, not a maintenance or manufacturer threshold. A crossing beyond runway width/2 or usable end before GS drops below 1 kt stores the first sample at 0.1 s resolution. Stop measures longitudinal travel from contact, not threshold distance. No attribution to pilot. Missing legacy crossing details stay unknown.
Stage snapshots use a separate IndexedDB store. One start and latest rolling five-minute airborne and GA points per stage per flight. No backfill. Local only, exported attempts are ordinary flights, point history is not yet portable. Retry validates the snapshot then allocates a separate ID. It pauses time on entry. Missing storage does not block ordinary saves.

### Portable practice v1 and grading
Full export adds practice.version=1 and practice.points to the existing save. JSON flights carry grades and open lesson baselines. Keys are flight ID, zero-based stage and kind. Import rejects orphaned, invalid or divergent keys. It stages inserts before flight merge and aborts them on merge rejection. IndexedDB and localStorage have no shared crash transaction. Keep the export until a second export compares successfully. This is transfer, not two-way synchronization.
Only verified training gates or recorded attempt ends create rows. Classroom rubric in assessment.js uses unique categories per attempt. Critical taxi, runway, rate or gear events fail. A runtime exception during practice flags the lesson for no score. Silent interface malfunctions are not reliably detectable. Generic clicks and rejected buttons do not incur generic deductions. Older unobserved history has no reconstructed grades. Duration tracks simulation motion, excluding systems-only time.

### v32.32 landing roll experiment
Only the landing phase after a valid touchdown and before stop (GS below 1 kt) enables paired reverse. Select both levers idle and disconnect A/T. SIM AUTOBRAKE can arm before touchdown. Ground pressure comes from the existing hydraulic brake path. On rollout an armed speed brake with available spoiler hydraulics moves UP at idle, feeding the existing drag polar. Brake demand solves (free acceleration + 2.5 − 0.12) / 4.88 clamped to [0,1] for the existing ground model in m/s². The exercise aims at a constant 2.5 m/s² deceleration. Manual pedals, brake lock, parking brake, hydraulic loss or non-idle ground thrust disarm automatic braking. The simulator pauses on contact for crew action. RELEASE PEDALS + LOCK clears both pedal inputs and the simulated brake lock, leaving the parking brake alone.
Paired reverse requests a normalized 0.35 spool command per powered engine, with signed force and positive fuel flow. Spool-down after cancellation contributes no forward acceleration until idle. Reverse requires both engines and cancels at stop. These two design choices are arbitrary exercise inputs for comparison only. They cannot be used for runway planning. The model omits reverser transit, detailed anti-skid, asymmetric selection, brake temperatures and surface-dependent traction. Stop distance remains a longitudinal projection from touchdown, excluding distance from threshold to touchdown.

### v32.33 departure candidate
The retained flight step field initializes at zero. Mission gates and review keys use missionStep. Engine starter step fields are independent. A zero legacy step is not evidence of a failed migration. ALPHA is a synthetic straight exercise, not a taxi chart. Its green interval is 0.06–0.1 NM (111.12–185.2 m). At 0.066784 NM (123.68 m) the distance condition can pass. Stopped GS, lateral and heading limits, clearance and remaining checks still apply.
Previously A/T fed the target-speed controller on the runway. In the classroom departure mode, ARM does not command the levers. TO/GA requests the existing takeoff readiness checks and a committed, unchanged N1 LIMIT matching the accepted card. The spool model maps 0–1 to 20–100, so the scale is (N1ref - 20)/80. This caps the target at the card value as the levers move. Airborne CMD with VNAV or LVL CHG hands back to existing climb control on the next integration step. Manual A/T disengagement remains possible. This does not implement aircraft THR HLD, certified thrust reduction, or an operational takeoff procedure. Speed callouts are exercise markers at 80 and card speeds. Voice delivery depends on browser speech support.
The existing synthetic fuel curve saturates at high power. At density 1.225 the paired model yields 7743.08675 and 7743.26029 kg/h for N1 98.4 and 100, both 7743 rounded. No calibration change made. A single FF value cannot identify the active thrust command. In the old code the manual LAB2 scale was applied only while rolling. The first airborne tick allowed full travel to target 100. This can explain a difference with the card, but no supplied event history identifies the exact cause of the field observation.
Dynamic motion.n1 and motion.n2 are respectively the first and second engine fan speeds (both N1). engineData uses the selected fan speed to derive running N2 as min(100,60+0.45×(N1−20)). sys.starts entries are starter states. These fields are not interchangeable. Comparison to the specific reported screen is still pending.

## Departure candidate ef89d82 / a968404
SIM ALPHA uses projected runway-axis distance, slopes ±0.14 over two 150 m segments then straight. Stop A1 130–170 m, hold 310–360 m, tolerance .005 NM lateral and 3 degrees final. Synthetic geometry only. The 80 kt call gates THR HLD for this exercise, not a Boeing threshold. Rejection idles both commands, trainee brakes and retries. Optional staged exercise uses manually selected initial clearance and separate MCP. Level pause tolerance 4 ft and <150 fpm. No automatic dial changes.
Independent lessons use gzip-compressed stage starts from one synthetic OKKK–OJAI browser run, new IDs, paused clock and fresh grading. DecompressionStream required. No historical reconstruction. Opening a stage is not evidence of completing it.

## v32.33 candidate · departure review
Ground projection uses (signed lateral boundary − offset)/tan(heading error) in metres for constant heading. Display only if that forward crossing is within remaining simulated TORA. This ignores rotation, steering changes and wind, and cannot predict actual exit. The ±0.005 NM exercise corridor is unchanged. A heading tolerance at hold does not guarantee centerline tracking during acceleration.
Optional reduction and acceleration cues use integer heights relative to departure elevation. Choose both before Tower request. The 700/1300 ft inputs in the regression are arbitrary test stimuli. The trainer pauses on each rising crossing in climb, retains cueStep and does not set levers, MCP or flap positions for the user. These are review points, not automatic thrust transitions. FD data comes from Motion.director with actual bank/pitch shown separately. ROLL and PITCH are manual axes, not computed intercept commands. No certified rating, airport chart, SID or airline procedure inferred.
2d864d1 · Hold geometry shared by taxi and departure. Retry available before roll with failed geometry. Same .005 NM and 3° limits. N1 1R copy is a simulator shortcut only. Arrival status uses validated d.touch and preserves raw motion and touchdown scoring.
