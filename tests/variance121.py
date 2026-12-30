"""OFP profile vs liftoff-to-stage-11 burn. Accounting identity, not causal attribution."""
import json,sys
from pathlib import Path
for src in sys.argv[1:]:
 bundle=json.loads(Path(src).read_bytes())
 rec=json.loads(Path(src+'.fdr.json').read_bytes())
 f=bundle['flights'][bundle['active']]
 assert rec['id']==f['id'] and f['completed'] and f['plan']['version']==3
 rows=[r for p in rec['parts'] for r in p['rows']]
 lift,=[i for i,r in enumerate(rows) if r['event']=='LIFTOFF']
 end=next(i for i,r in enumerate(rows) if r['stage']==11)
 x,y=rows[lift],rows[end]
 assert x['systems']==y['systems'] and lift<end
 apu=flow=0
 for a,b in zip(rows[lift:end],rows[lift+1:end+1]):
  dt=b['time']-a['time']
  assert dt>=0 and b['air'] and not b['ga']
  apu+=dt*(a['apuKgH']+b['apuKgH'])/7200
  flow+=dt*(a['totalFlowKgH']+b['totalFlowKgH'])/7200
 p=f['ofp']
 assert not p.get('short')
 # physics.js profile: 2000 ft/min integration plus 100 kg fixed allowance.
 planned=(p['fl']*100-(x['altFt']-x['fieldHeightFt']))/2000*60
 rate=(p['upFuel']-100)/planned
 elapsed=y['time']-x['time']
 actual=x['fuel']-y['fuel']
 parts=dict(duration=(elapsed-planned)*rate,engineRate=flow-apu-elapsed*rate,apu=apu,fixed=-100,residual=actual-flow)
 assert abs(sum(parts.values())-(actual-p['upFuel']))<.001 and abs(parts['residual'])<1
 print(f['no'],'planned/actual seconds',round(planned,2),round(elapsed,2),'burn excess kg',round(sum(parts.values()),3),{k:round(v,3) for k,v in parts.items()})
