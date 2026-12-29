"""Read-only v32.36.90 VAW757 recorder audit. Do not combine repeated timestamps."""
import json,sys,hashlib,math
from pathlib import Path
raw=Path(sys.argv[1]).read_bytes()
rec=json.loads(raw)
rows=[r for p in rec['parts'] for r in p['rows']]
a=[x for x in rows if x['air']]
assert rec['build']=='v32.36.90' and rec['flight']=='VAW757' and len(rows)==1378 and len(a)==610
print(rec['build'],rec['flight'],rec['id'],hashlib.sha256(raw).hexdigest())
print(len(rows),len(a),len({x['time'] for x in a}),'air seconds',round(a[-1]['time']-a[0]['time'],2))
print('Liftoff IAS',a[0]['ias'],'last altitude',a[-1]['altFt'])
for k in ('pitch','pitchRate','vsFpm','ias','altFt'):
 x=max(a,key=lambda x:x[k])
 print(k,round(x[k],5),'at',round(x['time'],2),'stick',x['stick'])
for k in ('at','ap','cg','trim','flapAct','n1Limit','takeoffPower','thrustHold'):
 print(k,sorted({x[k] for x in a}))
print('N1',sorted({e['n1'] for x in a for e in x['engines']}))
print('max neutral pitch',max(x['pitch'] for x in a if x['stick']==0))
i=max(i for i,x in enumerate(a) if x['event']=='YOKE RELEASE stick')
print('time stick elev pitch rate IAS VS moment')
for x in a[i-1:]:
 print(*[round(x[k],5) for k in ('time','stick','elevator','pitch','pitchRate','ias','vsFpm','moment')])
errors=[]
for x,y in zip(a,a[1:]):
 h=y['time']-x['time']
 if h<1e-6:continue
 assert abs(h-.1)<1e-6
 press=(x['ias']/150)**2
 restore=4-x['aoaDeg']
 drive=(y['elevator']+restore)*3*press
 damping=-3*press*150/x['tas']*x['pitchRate']
 errors.append(abs(drive+damping-y['moment']))
 assert abs(x['pitchRate']+h*y['moment']-y['pitchRate'])<1e-7
 if x is a[i]:print('first post-release restoring, damping, elevator delta',drive,damping,(y['elevator']-x['elevator'])*3*press)
print('transitions',len(errors),'max acceleration residual',max(errors))
assert max(errors)<1e-6
