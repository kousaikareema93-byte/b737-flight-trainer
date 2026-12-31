"""Paired SIM AUTOBRAKE runs. One intentional difference: paired reverse request."""
import sys,json
from pathlib import Path
def measure(path):
    rec=json.loads(Path(path).read_bytes())
    rows=[r for p in rec['parts'] for r in p['rows']]
    hit,=[i for i,r in enumerate(rows) if r['event']=='CONTACT']
    td=rows[hit]
    steps=[r for r in rows[hit+1:] if r['event']=='TICK']
    assert steps and steps[-1]['gs']<1
    total=dict.fromkeys('wheel rolling drag spoiler reverse forward gravity'.split(),0.)
    last=td
    unloaded=0
    for r in steps:
        dv=r['forces']['rolloutDelta']
        assert dv['auto']
        loss=(last['gs']-r['gs'])*1852/3600
        # Existing simulator demand is 2.5 m/s², not a certified setting.
        if dv['wheel']>0:
            assert abs(loss/dv['dt']-2.5)<1e-7
        else:
            assert loss/dv['dt']>=2.5-1e-7
            unloaded+=1
        assert abs(loss-sum(dv[k] for k in total))<1e-7
        for k in total:total[k]+=dv[k]
        last=r
    print('auto at zero wheel demand s',unloaded/10)
    print('seconds, m, final kt',*[round(v,4) for v in (last['time']-td['time'],(last['alongNm']-td['alongNm'])*1852,last['gs'])])
    print('m/s', {k:round(v,4) for k,v in total.items()})
    return td,total
a,b=map(measure,sys.argv[1:])
for k in ['time','kg','gs','wind','impactFpm','fuel','engines','runwayContact','gear','flapAct']:
    assert a[0][k]==b[0][k],k
assert a[1]['reverse']==0<b[1]['reverse'] and b[1]['wheel']<a[1]['wheel']
print('matched touchdown, reverse reduces wheel demand')
