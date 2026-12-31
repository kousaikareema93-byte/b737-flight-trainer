"""Verify selected SIM target against speed loss over each moving tick."""
import sys,json
from pathlib import Path
def load(path):
    rows=[r for p in json.loads(Path(path).read_bytes())['parts'] for r in p['rows']]
    td,=[r for r in rows if r['event']=='CONTACT']
    return td,[r for r in rows if r['event']=='TICK' and r['time']>td['time']]
base,old=load(sys.argv[1])
prev=float('inf')
for path,(level,target) in zip(sys.argv[2:],zip(['1','2','3','MAX AUTO'],[1.25,1.75,2.5,3.5]),strict=True):
    hit,steps=load(path)
    assert all(hit[k]==base[k] for k in ('time','fuel','kg','wind','gs','pitch','impactFpm','engines','runwayContact'))
    prior=hit
    for row in steps:
        z=row['forces']
        assert row['autoLevel']==level and z['autoTarget']==target
        actual=(prior['gs']-row['gs'])*1852/3600/(row['time']-prior['time'])
        assert abs(actual-max(target,.12-z['accelBeforeBrakes']))<1e-6
        prior=row
    distance=(prior['alongNm']-hit['alongNm'])*1852
    assert 0<distance<prev and prior['gs']<1 and not prior['autoBrake']
    if level=='3':
        assert all(a['gs']==b['gs'] and a['fuel']==b['fuel'] for a,b in zip(old,steps,strict=True))
    print(level,'SIM m/s²',target,'ticks',len(steps),'stop m',round(distance,3))
    prev=distance
