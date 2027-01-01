"""Build a traceable frozen index of the 200 existing acceptance criteria. Not a test score."""
from pathlib import Path
import re
links={}
for line in Path('MASTER_21.md').read_text().splitlines():
    if line.startswith('|T'):
        _,work,prio,axes,issues,files,tests,_=line.split('|')
        links[work.split()[0]]=(list(map(int,axes.split(','))),issues,files,tests)
assert len(links)==21
criteria={}
for line in Path('AXIS_COVERAGE.md').read_text().splitlines():
    if not re.match(r'^\|\d+ ',line):continue
    _,name,score,passed,remaining,*_=line.split('|')
    n=int(name.split()[0])
    if n>33:continue
    for state,words in ((True,passed),(False,remaining)):
        for j,label in enumerate(words.split('، '),1):
            ref=re.fullmatch(r'IN\d+',label)
            key=label if ref else f'A{n:02}-{"V" if state else "P"}{j}'
            criteria[key]=(n,state,label)
for line in Path('MASTER_TASKS.md').read_text().splitlines():
    m=re.match(r'^- \[(.)\] (3[45]\.\d+) (.+)',line)
    if m:
        state,key,label=m.groups()
        criteria[key]=(int(key[:2]),state=='x',label)
print(len(criteria),sum(c[1] for c in criteria.values()))
assert len(criteria)==200 and sum(c[1] for c in criteria.values())==95
lines=['# فهرس التتبع عند 621a6ba','',
'أسماء A مشتقة من ترتيب معايير المحاور 1–33 في لقطة AXIS_COVERAGE، وIN ومعرفات 34 و35 من الخطة. الحالات منقولة من المصفوفة التاريخية. ارتباط العمل على مستوى المحور يدل على موضع مراجعة الدليل ولا يثبت أن تجربة جديدة غطت كل صف. راجع [العمل والملاحظات والملفات](MASTER_21.md) و[سجل الأدلة](TEST_RESULTS.md) و[الملاحظات](RECURRING_ISSUES.md). لا تعيد تسمية الصفوف عند تحديث الحالة.','',
'|المعرف|المحور|المعيار|الحالة السابقة|حزم العمل|','|---|---|---|---|---|']
for key,(axis,passed,label) in criteria.items():
    jobs=', '.join(w for w,d in links.items() if axis in d[0])
    assert jobs
    lines.append('|'+ '|'.join([key,str(axis),label.replace('|','/'),'مثبت بالنطاق' if passed else 'مفتوح',jobs])+'|')
if __name__=='__main__':
    path=Path('TRACE_200.md')
    if not path.exists():path.write_text('\n'.join(lines)+'\n')
    else:
        actual=path.read_text().splitlines()
        if any(line.startswith('|المعرف|') and 'الحالة الحالية' in line for line in actual):
            # The expanded matrix adds evidence columns and a running log.
            # Compare every original identifier, requirement, baseline and job.
            table=[line.split('|')[1:-1] for line in actual if line.startswith('|')][2:]
            assert len(table)==len(criteria)==200
            for row,expected in zip(table,lines[-len(criteria):]):
                assert len(row)==11 and row[:5]==expected.split('|')[1:-1],row[0]
            print('200 original criteria and job mappings match')
        else:
            assert actual==lines
