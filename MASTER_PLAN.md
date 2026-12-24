# خطة التطوير المستمرة · 35 محوراً
التفاصيل ومعايير القبول في [MASTER_TASKS](MASTER_TASKS.md) والتغطية في [AXIS_COVERAGE](AXIS_COVERAGE.md). ابدأ من [NEXT_ACTION](NEXT_ACTION.md) بعد أخذ القفل المشترك.

## v32.17
- P0 حماية رحلات VAW702 وVAW302 وVAW773. اختبارات مستقلة للهاتف والاستئناف دون اتصال بعد كل تغيير.
- P1 مواصلة قيود النزول المتتالية والربط الجغرافي للرحلة المباشرة والتأكد من تأثير الصلاحيات وتعديلات الموقف والتصاريح. لا تحول ARP إلى موقع موقف أو مسار مصرح.
- P2 تحسين خريطة EFB واللوحات والإضاءة وPDF والمدرب مع اختبار الأجهزة الفعلية عند توفرها.
- قارن كل دورة بالفرعين، وحدث سجلات الاختبار والمعايير ونقطة الاستئناف. لا تعد الاختبارات القديمة إنجازات جديدة.
v32.17 • VAW702 and VAW812 UI evidence in TEST_RESULTS.md. Next verify geographic guidance, consecutive descent and map tracking. Keep all 35 axes open.
Pages 2d14299 verified. Extend VAW702 UI coverage beyond Before Start.
v32.18 · 35.6 partial. VAW702 UI now continues through taxi and climb. Next verify geographic tracking airborne, consecutive VNAV constraints and remaining axes.
v32.19 candidate · Post v32.18 A–S added as 35.16–36. Primary P0 field recovery. Keep the 35 axes and previous acceptance conditions. Test history and diagnosis in RECOVERY_3219.md.
v32.19 verified. Next restore scenario after generator/bus loss, monitor airborne geography and consecutive VNAV descent. Private report restricted to localhost.
v32.20 · 35.18 ground source transfer verified in selected scenarios. Next test failure injection and airborne map with consecutive VNAV conditions. Preserve 35 axes.
v32.21 · Ground isolated IDG cases added to 35.18. Next validate airborne geographic tracking through OLBA, sequential descent and airborne electrical reversion.
v32.22 · Next verify sequential VNAV descent constraints and map during approach / go-around. Preserve remaining P0 recovery checks.

## v32.36 · قيد التطوير
إضافة A36.1–15 من MASTER_TASKS.md إلى المحاور الـ35. وصول BRAVO التدريبي ضمن المرحلة 15، ثم تأمين الطائرة في المرحلة 16. معايير IN1–10 تضاف إلى الـ190 السابقة. تبقى قائمة قبول الرحلة الكاملة والتحديث والعمليات والقمرة قائمة.

## متابعة 5971760
تتبع إضافات الاختبار في A36 continuation بعد 5971760. لم يتغير عدد المحاور أو معايير القبول. مساران افتراضيان فقط حتى الآن. الأولوية لتقاطعات الشبكة والحالات الكهربائية الاستثنائية ومراجعة سرعات الاقتراب في ظروف متنوعة قبل أي نشر.

### VAW861
See MASTER_TASKS VAW861 and RECURRING_ISSUES. R039–046 now gate acceptance before additional features. Previous work stays open until verified, including IN2–10 as applicable. No production rollout from this candidate.
