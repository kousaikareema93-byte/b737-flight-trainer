"""Read both unmodified Android exports, preserving duplicate-time control rows."""
import json,sys,collections,hashlib
from pathlib import Path
raw=[Path(p).read_bytes() for p in sys.argv[1:]]
a,b=sorted(map(json.loads,raw),key=lambda x:'flights'in x)
r=[x for y in a['parts'] for x in y['rows']]
f=b['flights'][b['active']];d=f['motion']
assert a['id']==b['active']==f['id'] and f['completed'] and a['build']=='v32.36.105'
i,=[j for j,x in enumerate(r) if x['event']=='CONTACT']
c=r[i]
assert all(x['time']<=y['time'] for x,y in zip(r,r[1:]))
assert abs(c['fuel']-d['contactFuel'])<.001 and abs(c['impactFpm']-d['impact'])<.001
print('SHA256',*[hashlib.sha256(x).hexdigest() for x in raw])
print(a['build'],len(r),len(b['flights']),f['missionStep'],f['retryOf'],r[0]['altFt'],r[0]['fuel'])
print('TD IAS GS FPM flap offset lateral stop',c['ias'],c['gs'],c['impactFpm'],c['flapAct'],d['offset'],d['lateral'],d['stop'])
print('pre-contact',c['forces']['preContact'])
print('plan touchdown closure delta tanks L-R',f['ofp']['fuel']['land'],c['fuel'],d['fuel'],f['sys']['distribution']['delta'])
for k,n in collections.Counter(x['event'] for x in r if 'REJECT' in x['event']).items():print(n,k)
for x in r[i-90:i:10]:
 print('ft VS stick lever pitch',x['fieldHeightFt'],x['vsFpm'],x['stick'],x['engines'][0]['lever'],x['pitch'])
for x,y in zip(r[i:],r[i+1:]):
 if any(x[k]!=y[k] for k in ('spoiler','lock','park')) or x['engines'][0]['lever']!=y['engines'][0]['lever']:
  print('after TD s GS spoiler lock park lever',round(y['time']-c['time'],2),round(y['gs'],2),y['spoiler'],y['lock'],y['park'],y['engines'][0]['lever'])
hold=[x for x in r[i:] if x['event']=='TICK' and x['gs']==0 and x['engines'][0]['lever']==100]
print('stationary full lever tick counts, lock park braking AT',collections.Counter((x['lock'],x['park'],x['forces']['braking'],x['at']) for x in hold))
assert all(x['forces']['braking']==1 and (x['lock'] or x['park']) for x in hold)
