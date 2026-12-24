"""Read-only reconciliation. Never infer an unrecorded touchdown from closure."""
from pathlib import Path
from math import isfinite
from hashlib import sha256
import sys,json

def audit(f,points):
    d=f['motion']
    plan=f['ofp']['fuel']
    delta=plan['block']-d['burn']-d['fuel']
    print(f['id'],f['no'],'GA',d.get('attempts'),'motion seconds',round(d['time'],1))
    print('fuel',round(d['fuel'],2),'burn',round(d['burn'],2),'mass residual kg',round(delta,4))
    print('planned landing',plan['land'],'current minus planned',round(d['fuel']-plan['land'],2))
    if not isfinite(delta) or abs(delta)>.01:
        print('REVIEW mass balance / refuel history')
    saved=sorted((x for x in points if x['snap']['id']==f['id'] and x['stage']>=12),key=lambda x:x['at'])
    last=None
    for pt in saved:
        m=pt['snap']['motion']
        if last is not None and m['time']>=last['time']:
            print('to',pt['kind'],pt['stage']+1,'elapsed',round(m['time']-last['time'],1),'burn interval kg',round(last['fuel']-m['fuel'],2))
        print('snapshot',pt['kind'],pt['stage']+1,round(m['time'],1),round(m['fuel'],2),'attempts',m.get('attempts'))
        last=m
    td=d.get('contactFuel')
    inbound=d.get('inbound',{})
    if td is None:
        print('no measured contact fuel')
    else:
        print('touchdown minus plan kg',round(td-plan['land'],2))
        if 'fuel' in inbound:
            print('roll kg',round(td-inbound['fuel'],2),'taxi and services kg',round(inbound['fuel']-d['fuel'],2))
    trace=d.get('trace',[])
    print('rounded trace segments within same stage only, excludes gaps and transitions')
    totals={}
    for a,b in zip(trace,trace[1:]):
        if a[5]!=b[5] or not 0<b[0]-a[0]<=61:continue
        row=totals.setdefault(a[5]+1,[0,0])
        row[0]+=b[0]-a[0]
        row[1]+=a[4]-b[4]
    print('stage: [seconds, kg]',totals)

for path in map(Path,sys.argv[1:]):
    raw=path.read_bytes()
    bundle=json.loads(raw)
    flights=bundle.get('flights') or {'review':bundle.get('flight')}
    for f in flights.values():
        if f and f.get('no')=='VAW483' and f.get('motion'):audit(f,bundle.get('practice',{}).get('points',[]))
    assert raw==path.read_bytes()
    print('unchanged',sha256(raw).hexdigest())
