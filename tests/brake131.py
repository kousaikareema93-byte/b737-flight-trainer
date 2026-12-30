"""Matched rollout regression only, not a published stopping-distance reference."""
import json,sys
def run(path):
    rows=[r for p in json.load(open(path))['parts'] for r in p['rows']]
    hit,=[r for r in rows if r['event']=='CONTACT']
    roll=[r for r in rows if r['event']=='TICK' and r['time']>hit['time']]
    assert roll[-1]['gs']<1
    return hit,roll
a,b=map(run,sys.argv[1:])
for key in ['kg','time','gs','pitch','impactFpm','runwayContact','fuel','wind','flapAct','gear','engines']:
    assert a[0][key]==b[0][key],key
dist=[]
for (hit,roll),braking in zip([a,b],[1,.5]):
    assert all(r['forces']['braking']==braking and not r['reverse'] and not r['autoBrake'] for r in roll)
    rw=hit['runwayContact']
    d=(roll[-1]['alongNm']-hit['alongNm'])*1852
    dist.append(d)
    print(braking,'distance m',round(d,3),'remaining m',round(rw['lengthM']-rw['alongM']-d,3),'time s',round(roll[-1]['time']-hit['time'],2))
assert dist[1]>dist[0]>0
