"""Cross-source inventory, not an active runway database. Never infer a missing direction."""
from pathlib import Path
import csv,json,re
root=Path('tests/evidence')
fields={k:json.loads(v) for k,v in re.findall(r'^ ([A-Z]{4}):(\{.*\}),?$',Path('airports.js').read_text(),re.M)}
local={(a,r):end['length'] for a,f in fields.items() for r,end in f['ends'].items()}
rows={}
for name in ('uae184','gulf185','sa186','syria187','partial188','heca192'):
    with (root/(name+'.csv')).open() as stream:
        for row in csv.DictReader(stream):
            key=tuple(row[k] for k in ('airport','end','entry'))
            assert key not in rows,key
            rows[key]=row
full={k[:2]:r for k,r in rows.items() if k[2]=='FULL'}
assert len(rows)==175 and {a for a,r in full}==set(fields)
for (a,r,e),row in rows.items():
    parent=full[a,r]
    if row['tora']=='NOT USED':
        assert (a,r,e)==('OLBA','16','FULL')
        continue
    t,d,s=[int(row[k]) for k in ('tora','toda','asda')]
    assert 0<t<=min(d,s)
    assert all(int(row[k])<=int(parent[k]) for k in ('tora','toda','asda'))
    assert (e=='FULL')==bool(row['lda'])
for r,m in [('05L',3301),('23R',3301),('05C',3999),('23C',3999),('05R',4000),('23L',4000)]:
    assert all(int(full['HECA',r][k])==m for k in ('tora','toda','asda','lda'))
diff={k:int(row['tora'])-local[k] for k,row in full.items() if k in local and row['tora']!='NOT USED' and int(row['tora'])!=local[k]}
assert {r:v for (a,r),v in diff.items() if a=='HECA'}=={'05C':-1,'23C':-1,'05L':1,'23R':1}
print(len(rows),'historical rows;',len(full),'directions;',len(rows)-len(full),'intersections')
print('Local directions without exact record',sorted(local.keys()-full.keys()))
print('Unmapped published directions',sorted(full.keys()-local.keys()))
print('TORA minus physical length (m), review only',sorted(diff.items()))
# A0164/25 is an explicit identifier link, not a geometry correction.
aliases={('OSAP','09'):('OSAP','09R'),('OSAP','27'):('OSAP','27L')}
for key,pub in aliases.items():
    assert key not in full and pub not in local
    assert int(full[pub]['tora'])==local[key]==2910
    assert int(full[pub]['asda'])==(3015 if key[1]=='09' else 2995)
remaining=local.keys()-full.keys()-aliases.keys()
assert remaining=={('OKKK','16'),('OKKK','34')}
print('After A0164/25, local directions without documented ID',sorted(remaining))
print('Published directions outside simulator',sorted(full.keys()-local.keys()-set(aliases.values())))
# The reference can be accurate for its edition yet incompatible with the SIM.
conflicts=[]
for key in sorted(local.keys()-remaining):
    airport,end=key
    lda=full[aliases.get(key,key)]['lda']
    if lda=='NOT USED':
        continue
    span=local[key]-fields[airport]['ends'][end]['displaced']
    assert 0<span<=local[key] and int(lda)>0
    if int(lda)>span:
        conflicts.append((airport,end,int(lda),span))
print('Historical LDA beyond SIM span from threshold (airport, end, LDA m, span m)',conflicts)
