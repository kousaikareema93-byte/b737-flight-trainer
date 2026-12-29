"""Read-only work-energy balance. No state injection or helper control."""
from pathlib import Path
import json,sys,math
def read(path):
 data=json.loads(Path(path).read_bytes())
 ticks=[x for p in data['parts'] for x in p['rows'] if x['air'] and x['event']=='TICK']
 assert ticks and all(not x['ap'] and x['at'] for x in ticks)
 return ticks
def compare(rows):
 release=next(i for i,x in enumerate(rows) if x['stick']==0)
 coast=rows[release:]
 assert all(x['stick']==0 for x in coast)
 print('release s, IAS, N1, pitch, rate, FPM, thrust, drag, dE, netWork, residual J/kg')
 work=0
 for i,x in enumerate(coast):
  force=x['forces']
  if i:
   last=coast[i-1]
   dt=x['time']-last['time']
   assert abs(dt-.1)<1e-6
   power=(force['thrustN']*math.cos(math.radians(force['forceAoA']))-force['dragN'])*last['tas']*1852/3600
   work+=power*dt/last['kg']
  delta=x['energyJkg']-coast[0]['energyJkg']
  if i%50==0 or x is coast[-1]:
   print(i/10,*[round(v,2) for v in (x['ias'],x['engines'][0]['n1'],x['pitch'],x['pitchRate'],x['vsFpm'],force['thrustN'],force['dragN'],delta,work,delta-work)])
 print('peak',max(x['vsFpm'] for x in coast),'reduction at',next(x['altFt'] for x in coast if x['forces'].get('clbCapN1')))
for path in sys.argv[1:]:compare(read(path))
