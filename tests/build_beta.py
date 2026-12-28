"""Build an isolated, commit-pinned engineering preview from tracked assets only."""
from pathlib import Path
import subprocess as sp, sys, json
def git(*args):
    return sp.check_output(['git',*args])
rev=git('rev-parse','HEAD').decode().strip()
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
<summary style="cursor:pointer;padding:6px 0">نسخة اختبار مستقلة · <b dir="ltr">v32.36 BETA · {rev[:10]}</b> · تفاصيل الاختبار</summary>
<div dir="ltr">ground31 · {rev}</div>
<p>لاستعادة VAW861 افتح المحاكاة ثم GROUND. أثناء التاكسي بعد الهبوط تبقى منزلقات الفرامل على آخر قيمة حتى تحررها بنفسك. SIM TOW مساعدة تدريبية فقط. ابدأ رحلة جديدة أو استورد نسخة احتياطية ثم أنشئ محاولة مستقلة من نقطة حفظ لتجربة نموذج الحركة ومسجل الرحلة FDR. هذه مساحة مستقلة عن النسخة المستقرة. صدّر نتائجك قبل مغادرتها.</p>
<p>تمرين SIM GA المساعد فقط · تابع تعليمات SIM GA عند كل توقف، وتحقق من الحركة الفعلية للرفارف والعجلات. ليس إجراء مغادرة منشوراً.</p>
<p>للاختبار فقط · قارن التحكم اليدوي بمساعدة SIM FLARE. ما زالت طاقة التسوية مع رفارف 40 ومسافة الكبح وسرعات الهبوط قيد التحقق. بيانات تدريبية غير معتمدة.</p></details>"""
html=p.read_text().replace('<header>','<header>'+banner,1)
html=html.replace('<head>',"""<head><script>
{const u=new URL(location.href);u.searchParams.set('engineering','1');history.replaceState(null,'',u);}
</script>""",1)
p.write_text(html)
sp.run([sys.executable,'-c',git('show',rev+':tests/build_shell.py').decode(),'v32.36.85'],cwd=dest,check=True)
print(rev)
