"""Partial M1/M2 audit for VAW861 export 7 OTHH 34R. Not a release score."""
import json,sys
from pathlib import Path
from energy_audit69 import audit_samples
for arg in sys.argv[1:]:
 data=json.loads(Path(arg).read_bytes())
 assert data['flight']=='VAW861'
 rows=[x for p in data['parts'] for x in p['rows']]
 a=[x for x in rows if x['air'] and x['event']=='TICK']
 print(Path(arg).stem,'entry',round(a[0]['fieldHeightFt'],1),'manual from start',all(not any(x[k] for k in ('ap','at','flare')) for x in a))
 hits=[x for x in rows if x['event']=='CONTACT']
 if len(hits)!=1:
  print('INCOMPLETE',len(hits),'contacts, last AGL',a[-1]['fieldHeightFt'])
  continue
 hit=hits[0]
 # Branch-specific targets from the training card shown for this fixture.
 flap=hit['flapAct']
 ref,app={30:(138,143),40:(130,135)}[flap]
 zone=[x for x in a if 50<=x['fieldHeightFt']<=500]
 assert zone
 offset=(hit['alongNm']-204)*1852
 print('contact IAS, pitch, FPM, along m, cross m',*[round(k,2) for k in (hit['ias'],hit['pitch'],hit['impactFpm'],offset,hit['crossNm']*1852)])
 checks={'capture':min(x['fieldHeightFt'] for x in zone)<55 and max(x['fieldHeightFt'] for x in zone)>495,
 'VAPP':all(abs(x['ias']-app)<=5 for x in zone),
 'VS':all(-1000<=x['vsFpm']<=-300 for x in zone),
 'alignment':all(abs(x['crossNm'])*1852<=30 for x in zone),
 'configured':all(x['gear']==1 and x['flapAct']==flap for x in zone),
 'pavement':0<=offset<=4850 and abs(hit['crossNm'])*1852<=30,
 'firstThird':0<=offset<=4850/3,
 'speed':ref-5<=hit['ias']<=app+5,
 'sink':0<=hit['impactFpm']<=360}
 if any(x['engines'][0]['lever']==0 and x['stick'] for x in a):
  idle=next(i for i,x in enumerate(a) if x['engines'][0]['lever']==0 and x['stick'])
  energy=audit_samples(Path(arg),a[idle:])
  print(energy)
  if energy['loss']>100:checks['work']=abs(energy['residual'])<.02*energy['loss']
  low=float('inf')
  checks['rebound']=True
  for x in a[idle:]:
   low=min(low,x['fieldHeightFt'])
   if x['fieldHeightFt']-low>10:checks['rebound']=False
 else:checks['flareInput']=False
 print('failed checks',[k for k,v in checks.items() if not v],'rollout not assessed')
