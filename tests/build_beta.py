"""Build an isolated, commit-pinned engineering preview from tracked assets only."""
from pathlib import Path
import subprocess as sp, sys, json, re
def git(*args):
    return sp.check_output(['git',*args])
rev=git('rev-parse','HEAD').decode().strip()
subject=git('show','-s','--format=%s',rev).decode()
batch=re.match(r'(\d+):',subject)
if not batch:
    raise SystemExit('Use a numbered release commit, e.g. 168: ...')
base=re.search(r'const APP_BUILD="(v[0-9.]+)"',git('show',rev+':index.html').decode())[1]
version=base+'.'+batch[1]
dest=Path(sys.argv[1]).resolve()
dest.mkdir(exist_ok=False)
for name in git('ls-tree','--name-only',rev).decode().splitlines():
    if Path(name).suffix in {'.html','.js','.css','.png','.webmanifest'}:
        (dest/name).write_bytes(git('show',rev+':'+name))
manifest=dest/'manifest.webmanifest'
data=json.loads(manifest.read_text())
data.update(name='B737 Flight Trainer • Beta',short_name='B737 Beta',id='./lab')
manifest.write_text(json.dumps(data))
p=dest/'index.html'
banner=f"""<details style="width:100%;overflow-wrap:anywhere;color:#ffe29b">
<summary style="cursor:pointer;padding:6px 0">نسخة اختبار مستقلة · <b dir="ltr">{version} BETA · {rev[:10]}</b> · تفاصيل الاختبار</summary>
<div dir="ltr">ground31 · {rev}</div>
<p>اختبار APP اختياري. عند تفعيل تمرين SIM LOC / GS، راقب التقاط LOC وG/S. تبقى SIM FLARE مساعدة اختيارية مستقلة وليست Autoland.</p>
<p>VAW757 · استورد نسخة الحفظ رقم 2، ثم افتح الطيران الديناميكي والوقت متوقف. اختر ATC SIM REJOIN وراجع SIM BASE وSIM JOIN وRWY 34C في LEGS. التوجيه تدريبي بلا AIRAC. تابع LNAV وVNAV وانتظر التقاط 3000 قدم والمحور قبل مراجعة المرحلة. التصريح بالهبوط مستقل.</p>
<p>SIM PROJECTED · توقع موضع الملامسة على المحور التدريبي إذا بقي المسار الأرضي ومعدل النزول ثابتين. لا يحسب التسوية ولا يحرّك المقود. LONG يعني تجاوز الثلث الأول المتوقع، وOUTSIDE يعني تجاوز الحد الجانبي المتوقع.</p>
<p>VAW757 · YOKE INPUT هو أمر المقود. للحفظ القديم الذي يفتقد جدول الصعود، أوقف الزمن وافتح Review SIM CLB قبل ارتفاع التخفيض. راجع القيم قبل الموافقة. معدل الصعود العالي لا يزال قيد التحقق.</p>
<p>تمرين المغادرة الجغرافية قبل طلب تصريح البرج عند التوقف. اختر LOAD SIM ENERGY وارتفاع التصريح الأولي وSIM DCT ثم Staged climb. راجع نص البرج كاملاً. المسار تدريبي بلا SID، وتستخدم العودة اتجاه المدرج ونقطة المطار كعتبة تقريبية. الصعود اليدوي العالي قيد التحقيق.</p>
<p>لاستعادة VAW861 افتح المحاكاة ثم GROUND. أثناء التاكسي بعد الهبوط تبقى منزلقات الفرامل على آخر قيمة حتى تحررها بنفسك. SIM TOW مساعدة تدريبية فقط. ابدأ رحلة جديدة أو استورد نسخة احتياطية ثم أنشئ محاولة مستقلة من نقطة حفظ لتجربة نموذج الحركة ومسجل الرحلة FDR. هذه مساحة مستقلة عن النسخة المستقرة. صدّر نتائجك قبل مغادرتها.</p>
<p>تمرين SIM GA المساعد فقط · تابع تعليمات SIM GA عند كل توقف، وتحقق من الحركة الفعلية للرفارف والعجلات. ليس إجراء مغادرة منشوراً.</p>
<p>للاختبار فقط · قارن التحكم اليدوي بمساعدة SIM FLARE. ما زالت طاقة التسوية مع رفارف 40 ومسافة الكبح وسرعات الهبوط قيد التحقق. بيانات تدريبية غير معتمدة.</p></details>"""
html=p.read_text().replace('<header>','<header>'+banner,1)
html=html.replace('<head>',"""<head><script>
{const u=new URL(location.href);u.searchParams.set('engineering','1');history.replaceState(null,'',u);}
</script>""",1)
# Keep saved flights, points and FDR separate from the original preview.
assert 'const KEY = "b737_training_v"' in html
html=html.replace('const KEY = "b737_training_v"', 'const KEY = "b737_beta_v"')
# A parent service worker may still control the first visit to a pinned path.
html=html.replace('if(!controller)return;', "if(!controller||controller.scriptURL!==new URL('./sw.js',location.href).href)return;")
p.write_text(html)
fdr=dest/'fdr.js'
assert "'trainer-fdr-v1'" in fdr.read_text()
fdr.write_text(fdr.read_text().replace("'trainer-fdr-v1'","'trainer-beta-fdr-v1'"))
sp.run([sys.executable,'-c',git('show',rev+':tests/build_shell.py').decode(),version],cwd=dest,check=True)
# CacheStorage is origin-wide. Pinned siblings must not purge one another.
sw=dest/'sw.js'
worker=sw.read_text()
start=worker.index(' for(const key of await caches.keys())')
end=worker.index('})()));',start)
worker=worker[:start]+worker[end:]
assert "const CACHE='b737-trainer-'" in worker
sw.write_text(worker.replace("const CACHE='b737-trainer-'", "const CACHE='pinned-"+rev[:10]+"-'"))
print(rev)
