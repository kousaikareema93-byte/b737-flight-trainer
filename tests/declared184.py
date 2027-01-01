"""Historical AD 2.13 audit. No operational or runtime lookup."""
import csv,json,re
from pathlib import Path
from collections import Counter
fields={k:json.loads(v) for k,v in re.findall(r'^ ([A-Z]{4}):(\{.*\}),?$',Path('airports.js').read_text(),re.M)}
assert len(fields)==15
data={}
with open('tests/evidence/uae184.csv') as src:
    for a,r,e,t,d,s,l in list(csv.reader(src))[1:]:
        key=a,r,e
        assert key not in data and r in fields[a]['ends'] and re.fullmatch('[A-Z0-9]+',e),key
        t,d,s=map(int,(t,d,s))
        assert min(d,s)>=t>0 and bool(l)==(e=='FULL')
        data[key]=t,d,s,int(l) if l else None
assert Counter(a for a,r,e in data)==dict(OMDB=48,OMAA=21,OMSJ=4)
for (a,r,e),dist in data.items():
    full=data[a,r,'FULL']
    assert all(x<=y for x,y in zip(dist[:3],full[:3]))
    if e=='FULL':
        end=fields[a]['ends'][r]
        print(a,r,'physical/offset',end['length'],end['displaced'],'declared',dist)
assert ('OMDB','30L','K9') not in data
assert data['OMDB','12L','M1C']==(3576,3636,3702,None)
assert data['OMAA','31L','H'][0]==1422
assert data['OMSJ','30','B14'][0]==3052
print('Missing airports',sorted(set(fields)-{k[0] for k in data}))
