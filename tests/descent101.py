"""Read-only Android VAW757 fuel and descent audit, stage 12 only."""
import sys,json,hashlib
from pathlib import Path
def load(arg):
    data=Path(arg).read_bytes()
    print('sha256',hashlib.sha256(data).hexdigest())
    return json.loads(data)
bundle,rec=map(load,sys.argv[1:])
assert bundle['active']==rec['id']
f=bundle['flights'][rec['id']]
rows=[x for part in rec['parts'] for x in part['rows']]
assert f['no']==rec['flight']=='VAW757' and len(rows)==1349
d=f['motion']
assert d['time']==rows[-1]['time'] and abs(d['fuel']-rows[-1]['fuel'])<1e-6
samples={x['time']:x for x in rows}
ticks=list(samples.values())
print(rec['build'],len(rows),'rows',len(ticks),'unique times',len(bundle['flights']),'flights')
for x in [ticks[0],next(x for x in ticks if x['alongNm']>=f['nm']),ticks[-1]]:
    print('time FT NM IAS fuel course',*[round(x[k],4) for k in ('time','altFt','alongNm','ias','fuel','course')])
total=[0.,0.]
gaps=[]
for x,y in zip(ticks,ticks[1:]):
    dt=y['time']-x['time']
    assert dt>0
    gaps.append(dt)
    for i in (0,1):
        total[i]+=dt*(x['engines'][i]['ffKgH']+y['engines'][i]['ffKgH'])/7200
burn=ticks[0]['fuel']-ticks[-1]['fuel']
print('max gap s',max(gaps),'trapezoidal kg',total,'tank burn',burn,'sampling residual kg',sum(total)-burn)
print('max mass residual kg',max(abs(x['fuel']+x['burn']-f['ofp']['block']) for x in rows))
print('at start vs planned landing kg',ticks[0]['fuel']-f['ofp']['fuel']['land'])
# Reconstruct only the documented v96 SIM APU hypothesis, not historical proof.
import math
assert f['sys']['apuRun'] and f['plan']['version']==3
u=1/117000
x=.03+(math.log1p(math.exp(50*(u-.03)))-math.log1p(math.exp(45*(u-1.2))))/math.log1p(math.exp(50))
apu=-1800*1.075484518912494*math.expm1(-1.8777303165419037*x*math.exp(1.8895522140156369*x))
use=apu*(ticks[-1]['time']-ticks[0]['time'])/3600
print('if APU continuous: kg/h',apu,'kg',use,'unexplained kg',burn-sum(total)-use)
