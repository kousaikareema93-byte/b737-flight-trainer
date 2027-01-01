"""Archived comparisons only. Preserve unavailable operations explicitly."""
from declared185 import fields,Path,csv
with Path('tests/evidence/partial188.csv').open() as src:
    rows=list(csv.reader(src))[1:]
keys=set()
for a,r,e,t,d,s,l in rows:
    assert (a,r) not in keys and e=='FULL'
    keys.add((a,r))
    length=fields[a]['ends'][r]['length']
    if t=='NOT USED':
        assert t==d==s and (a,r)==('OLBA','16')
    else:
        assert 0<int(t)<=min(int(d),int(s),length)
    if l=='NOT USED':
        assert (a,r)==('OLBA','34')
    else:
        assert 0<int(l)<=length
assert len(keys)==10
assert {r for a,r in keys if a=='OLBA'}==set(fields['OLBA']['ends'])
assert set(fields['OKKK']['ends'])-{r for a,r in keys if a=='OKKK'}=={'16','34'}
print('10 partial rows. No OKKK 16/34. OLBA 16 excludes takeoff, 34 excludes landing in historical source.')
