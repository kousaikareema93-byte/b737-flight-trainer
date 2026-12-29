"""Compare two original VAW757 UI replays. SIM cue heights specific to this scenario."""
import json, sys
from pathlib import Path
def run(path):
    rows=[x for part in json.loads(Path(path).read_bytes())['parts'] for x in part['rows']]
    lift=next(x for x in rows if x['event']=='LIFTOFF')
    release=next(x for x in rows if x['event']=='YOKE RELEASE stick')
    ticks=[x for x in rows if x['event']=='TICK' and x['time']>release['time']]
    assert all(x['at'] and not x['ap'] and x['stick']==0 for x in ticks)
    red=next(x for x in ticks if x.get('manualClb'))
    assert 920<=red['fieldHeightFt']<935 and ticks[-1]['fieldHeightFt']>=1840
    for x in ticks:
        if x['fieldHeightFt']<920:
            assert x['thrustHold'] and all(e['n1']==98.4 for e in x['engines'])
        if x['time']>=red['time']:
            assert x['manualClb'] and not x['thrustHold']
    cap=ticks[-1]['forces']['clbCapN1']
    assert all(abs(e['n1']-cap)<.1 for e in ticks[-1]['engines'])
    print(Path(path).stem,'liftoff IAS',round(lift['ias'],3),'release',round(release['time'],2),'RED AGL',round(red['fieldHeightFt'],2),'end N1',cap)
    return lift,release,ticks
a,b=map(run,sys.argv[1:])
for key in ('wind','cg','trim','time','flapAct','gear'):
    assert a[1][key]==b[1][key],key
for key in ('kg','fuel'):
    print(key,'delta',b[1][key]-a[1][key])
    assert abs(a[1][key]-b[1][key])<1e-6
assert abs(a[0]['ias']-b[0]['ias'])<.1
n=min(len(a[2]),len(b[2]))
for _,start,ticks in (a,b):
    group=ticks[:n]
    print('seconds',round(group[-1]['time']-start['time'],2),'peak after release',[(k,round(max(x[k] for x in group),5)) for k in ('pitch','pitchRate','vsFpm')])
