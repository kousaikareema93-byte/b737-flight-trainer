# استئناف التطوير

- آخر تغيير تشغيلي في هذه الدفعة 3a1979c بعد 8a6b23c. نقطة الرجوع v20 هي 7d22a0d في الفرع المحلي stable-v20. راجع git status وgit log ونسخة main البعيدة قبل أي تعديل.
- راجع [تقرير v21](docs/v21/README.md) و[الأعمال المتبقية](DEVELOPMENT_BACKLOG.md). الأولوية التالية لعقد المسار بين FMC وMotion وND وتقييم الرحلة، وحالات فقد التغذية البديلة. لا تحوّل بيانات المقارنة إلى توجيه تلقائي.
- ابدأ من جذر المستودع مع Chromium في /usr/bin/chromium وPython Playwright وNode وpdftotext. اختبارات تحميل بيانات السيناريو تستخدم عينات اصطناعية فقط.
- لإعادة بناء دليل الاختبار شغّل الأوامر أدناه. ضع لقطات التجربة في مسار جديد وقارنها يدوياً. راجع فشل كل اختبار قبل أي نشر.
```sh
node tests/network.js
for n in audit21 systems20 integration arrival20 briefing crew19 navigation references buttons touch upgrade_deck; do python tests/$n.py || exit 1; done
SHOTS=/tmp/stations-check python tests/stations.py
VAW314=1 DYNAMIC=1 APP_SIM=1 DESKTOP=1 WIDTH=1440 SHOTS=/tmp/flight-check python tests/flight.py
DYNAMIC=1 GA=1 DESKTOP=1 WIDTH=1440 python tests/flight.py
```
- غيّر مفتاح الذاكرة مع اختبارات العامل في الإصدار التالي، وأضف SHA المنشور إلى upgrade_deck.py. لا ترفع رقم تنسيق التخزين دون ترحيل. بعد النشر شغّل python tests/deployed.py ثم اختبارات الواجهة مع TRAINER_URL للرابط العام. لا تعتبر نجاح HTTP وحده تطابقاً.
v22 — راجع MASTER_ISSUE_TRACKER.md وdocs/v22. أعد اختبار حفظ v21 أثناء الإقلاع دون rollVerified، ثم اختبر الأجهزة الفعلية.

v23 · Start with CLASSROOM.md and MASTER_ISSUE_TRACKER.md. Run python tests/public23.py with TRAINER_URL for clean procedural acceptance. SECOND_ROUTE=1 selects Doha. LAB=1 VAW314=1 DYNAMIC=1 APP_SIM=1 DESKTOP=1 WIDTH=1440 python tests/flight.py is separate instrumented QA. Never substitute its outcome for the public run.
v24 · Field tests with FIELD773=1 or FROM_V23=1 in tests/upgrade_deck.py. Run tests/field24.py and SECOND_ROUTE=OEJN python tests/public23.py. See MASTER_ISSUE_TRACKER.md and VIRTUAL_SOP.md.
