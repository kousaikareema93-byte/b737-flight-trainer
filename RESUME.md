من 167 · اتبع [خطة الإغلاق](CLOSURE.md) أولاً. الحالي 35.29 حماية الرحلات. استمر عليه حتى القبول أو اعتماد تقني موثّق. الأولويات القديمة تاريخية. ground31 فقط.

166 · Tower draft survives COM1 retuning. Next manual landing and changed ATC clearance. 95/200. No main.
165 · VAW140 offline final capture, NAV1 loss, retune, APP recapture and FDR passed. Next manual landing and ATC changes. 95/200. No main.
164 · SIM APP loss reasons tested on detached states. Next connected loss during approach, manual landing and ATC changes. 95/200. No main.
163b · Preview 68b2535498. Offline VAW757 manual receiver tuning + SIM FLARE from overshoot through secure PASS. tests/evidence/rejoin163.txt. Next test loss during capture, manual landing and ATC changes. No main.
163 · ALT INTV and T/D floors. Next connected approach with NAV1/2, intervention tests, Android. Keep 95/200. main protected.
161 · Manual SIM tuning via Center Pedestal. See tests/nav161.py. Pending connected interception, Android, 95/200.
159 · FMC intervention tested on detached data. Continue radio tuning. 95/200.
159 · COM1 active/standby and code guidance tested offline. Next FMC constraints. LAB-PWR152 isolated. 95/200. No main.
158 · Operational branch. 156–158 tests in TRACE_200.md. Next FMC constraints and radio tuning. Keep LAB-PWR152 isolated. 95/200.
155 · N1 indication tests passed. Next test loaded schedule through reduction and cruise, paired power and fuel. Use git log -1. No main.
154 · ground31 · LIVE vs PLAN weights verified offline. 153 isolated LAB-PWR152 remains excluded. Next check N1 reference vs applied cap, then paired power runs. 95/200. No main.
# ground31 · اقرأ هذا أولاً
- الحالة الدقيقة عبر git log -1 وgit status -sb. قفل .git/trainer.lock قبل الكتابة. النسخة المستقرة 22a1c2c دون نشر. المعاينة 16ce5cf8d2.
- النطاق محفوظ في MASTER_TASKS.md وMASTER_21.md وPOST108.md وPOST136.md. المحاور AXIS_COVERAGE.md. التتبع TRACE_200.md. القبول ACCEPTANCE_71.md. لا تغيير على 95/200.
- استخدم فقط الصفوف والاختبارات المتعلقة بالتغيير. احفظ إحصاءات FDR والاستثناءات في tests/evidence ونتائج كل دفعة في DEVELOPMENT_PROGRESS.md. اختبارات مستهدفة ثم رحلة متصلة عند تغيير مشترك. لا تستبدل اختبار Android بالمحاكاة.
- 147 معزول. من git archive في مجلد مؤقت شغّل python tests/blend117.py ثم انسخ المجلد، أنشئ .lab147 في النسخة وشغّل python tests/authority147.py فيها. اختبر node tests/authority147.js مع المجلدين. لا تستورد بطاقة المختبر في النسخة العامة.
- VAW818 فشل تسليم التحكم على 1873 قدم. لم يُحفظ FDR لهذه المحاولة. لا تستنتج سبب فصل CMD من الوقود وحده. التالي فصل أثر خريطة التدفق عن أثر الدفع ومراجعة آلية الالتقاط عند الفشل.

## 148
في نسخة مؤقتة من 147 فقط، شغّل python tests/net148.py قبل أي استخدام. أبقِ البطاقات منفصلة حسب الإصدار. نموذج الدفع ما زال تقريبياً، ولم تُعتمد معايرة الوقود. اختبر node tests/net148.js مع مسار المختبر وملفات FDR. قارن الحالات التي يستطيع النموذج إنتاج دفعها فقط. راجع الأعمدة المستبعدة في tests/evidence/net148.txt.

## 150 · ground31
النسخة المتاحة 259f5f70fc (149). آخر تطوير المختبر c50e5bc. راجع tests/evidence/VAW215-148.txt فقط لمقارنة الرحلة وتوقع الصعود، وinterlock149.txt لفحص الكبح. VAW215 هبوط مساعد واختبار مستقل عن VAW818، لا تعِد الرحلة دون تغيير مؤثر. لا توجد عينة تحرير مقود يدوية كافية. التالي مطابقة حدود N1 في EnergyPlan.schedule مع خريطة القوة في المختبر وفصل انحراف الوقود حسب المراحل. لا ترقِّ LAB-NET148 إلى العامة.

## 151 · مختبر
طبّق tests/rating151.py في نسخة مستقلة من NET148. node tests/rating151.js NET148 CAP151 /tmp/trip148.json . ثبت فشل فرضية الاكتفاء بتحويل N1. طلب 2000 قدم/دقيقة وحده تجاوز المتاح في 11938 عينة، والباقي بسبب هامش التسارع. راجع ميزان الطاقة مع تغير TAS عند IAS ثابتة. لا تدمج الاختبار.

## 152 · الحالة الحالية
- نسخة الهاتف 259f5f70fc. نتائج المختبر غير منشورة. راجع آخر سطر DEVELOPMENT_PROGRESS.md وgit log -1 قبل العمل.
- أنشئ نسخة مؤقتة من CAP151 وشغّل tests/power152.py. اختبار ثابت node tests/power152.js LAB /tmp/trip148.json ثم POWER152_BENCH=1 node tests/schedule124.js LAB /tmp/trip148.json. ملفات /tmp محلية فقط. إذا فُقدت، لا تستبدلها برحلة أخرى على أنها VAW215.
- استبعد محاولة خصم التسارع مرتين (accel152.txt). البديل يحسب قدرة الصعود عند IAS ثابتة من فائض الدفع ومشتق TAS مع الارتفاع. لا تعديل على طيران المستخدم. بقي N1 عند الحد في اختبار التوقع. المطلوب اختبار مغلق الحلقة للتدرج وسلوك IAS ومعدل الصعود بعد انتقال A/T ثم مراجعة حدود النموذج قبل دمجه.
