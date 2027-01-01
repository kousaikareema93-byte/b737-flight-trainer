"""Historical comparison only. Do not use as an operational runway database."""
from pathlib import Path
import csv,json,re,math
from collections import Counter

fields={k:json.loads(v) for k,v in re.findall(r'^ ([A-Z]{4}):(\{.*\}),?$',Path('airports.js').read_text(),re.M)}
def audit(rows):
    data={}
    for airport,end,entry,t,d,s,l in rows:
        key=airport,end,entry
        if key in data or end not in fields[airport]['ends'] or not re.fullmatch('[A-Z0-9]+',entry):
            raise ValueError(key)
        t,d,s=map(int,(t,d,s))
        if not 0<t<=min(d,s) or (entry=='FULL')!=bool(l) or l and int(l)<=0:
            raise ValueError(key)
        data[key]=t,d,s,int(l) if l else None
    for (a,r,e),values in data.items():
        full=data.get((a,r,'FULL'))
        if not full or any(x>y for x,y in zip(values[:3],full[:3])):
            raise ValueError((a,r,e))
    return data

rows=[]
for name in ['uae184','gulf185','sa186']:
    with Path('tests/evidence',name+'.csv').open() as src:
        rows.extend(list(csv.reader(src))[1:])
data=audit(rows)
assert Counter(k[0] for k in data)==dict(OMDB=48,OMAA=21,OMSJ=4,OTHH=31,OBBI=4,OJAI=4,OERK=14,OEDF=7,OEJN=14,OEMA=4)
for a in {k[0] for k in data}:
    assert {r for k,r,e in data if k==a and e=='FULL'}==set(fields[a]['ends'])
assert [data['OTHH',r,'A6'][0] for r in ['16L','34R']]==[2497,2386]
assert data['OTHH','16R','S']==(1604,1604,1604,None)
assert data['OTHH','34L','S1']==(2672,2672,2672,None)
assert data['OBBI','30L','FULL']==(2530,3130,2530,2410)
assert data["OJAI","08L","FULL"]==data["OJAI","26R","FULL"]==(3668,4507,3814,3668)
for r in ('12L','30R'):
    assert data['OBBI',r,'FULL'][0]-fields['OBBI']['ends'][r]['length']==8
# AD 2.12 runway start -> threshold coordinates, degrees/minutes/seconds.
def offset(start,thr):
    def angle(d,m,s):return math.radians(d+m/60+s/3600)
    a,b,c,d=[angle(*x) for x in (*start,*thr)]
    return 12742000*math.asin(math.sqrt(math.sin((a-c)/2)**2+math.cos(a)*math.cos(c)*math.sin((b-d)/2)**2))
for end,start,thr in [('12',((25,20,24.93),(55,30,5.73)),((25,20,19.72),(55,30,14.78))),
                      ('30',((25,19,14.29),(55,32,8.33)),((25,19,19.50),(55,31,59.28)))]:
    metres=offset(start,thr)
    assert abs(metres-300)<2 and data['OMSJ',end,'FULL'][3]==3760
    print('OMSJ',end,'approx offset m',round(metres,1),'local',fields['OMSJ']['ends'][end]['displaced'])
for bad in [rows+[rows[-1]],rows+[['OBBI','30L','X','2531','3130','2531','']],
            rows+[['OTHH','16L','X','1','1','1','1']],rows[:-1]+[['OBBI','31L','FULL','1','1','1','1']]]:
    try:audit(bad)
    except ValueError:continue
    raise AssertionError('invalid data passed')
print(len(data),'rows, 4 negative controls. Missing',sorted(set(fields)-{k[0] for k in data}))
assert data['OERK','15R','RH']==(3500,3500,3500,None)
assert data['OEDF','16R','FULL']==(4000,4000,4120,4000)
assert data['OEJN','34C','G2']==(3800,3800,3800,None)
assert data['OEMA','36','FULL']==(3050,3290,3050,3050)
