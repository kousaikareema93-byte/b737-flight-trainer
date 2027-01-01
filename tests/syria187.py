"""Audit official identifiers separately from the legacy simulator catalog."""
from declared185 import audit,fields,data,csv,Path
with Path('tests/evidence/syria187.csv').open() as src:
    rows=list(csv.reader(src))[1:]
assert len(rows)==8
seen=set()
matched=[]
for *row,note in rows:
    a,r,e,t,d,s,l=row
    assert (a,r) not in seen and e=='FULL'
    seen.add((a,r))
    assert int(t)==int(d)==int(l)>0 and int(s)>=int(t)
    assert bool(note)==(r in ('09L','27R'))
    if r in fields[a]['ends']:
        matched.append(row)
    else:
        try:audit([row])
        except ValueError:pass
        else:raise AssertionError('unmodelled runway mapped')
assert set(audit(matched))=={('OSDI','05R','FULL'),('OSDI','23L','FULL')}
assert {r for a,r in seen if a=='OSAP'}=={'09L','09R','27L','27R'}
assert {r for a,r in seen if a=='OSDI'}=={'05L','05R','23L','23R'}
assert not (set(fields['OSAP']['ends']) & {r for a,r in seen if a=='OSAP'})
print('Historical rows',len(data)+len(rows),'exact end IDs',len(data)+len(matched),'quarantined',len(rows)-len(matched))
print('No table:',sorted(set(fields)-{k[0] for k in data}-{a for a,r in seen}))
