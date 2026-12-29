"""Compare identical manual release states, fixed lever vs approved schedule."""
import json,sys
from pathlib import Path
def read(name):
 ticks=[x for p in json.loads(Path(name).read_bytes())['parts'] for x in p['rows']]
 release=next(x for x in ticks if x['event']=='YOKE RELEASE stick')
 data=[x for x in ticks if x['time']>release['time'] and x['event']=='TICK']
 return release,data
a,left=read(sys.argv[1])
b,right=read(sys.argv[2])
for k in ('time','fuel','kg','heading','wind','flapAct','gear','stick','pitch','pitchRate','elevator','ias','tas','cg','trim','altFt','vsFpm','engines'):
 assert a[k]==b[k],k
print('matched release',a['time'],a['kg'],a['ias'],a['pitch'],a['pitchRate'])
assert len(left)>=len(right)>=200
for x,y in zip(left,right):
 assert x['time']==y['time'] and x['flapAct']==y['flapAct'] and x['gear']==y['gear']
 assert all(v['at'] and not v['ap'] and v['stick']==0 for v in (x,y))
print('seconds after release, N1, pitch, rate, VS, IAS')
for run in (left[:len(right)],right):
 for i in (0,49,99,149,199,len(right)-1):
  x=run[i]
  print((i+1)/10,x['engines'][0]['n1'],*[round(x[k],3) for k in ('pitch','pitchRate','vsFpm','ias')])
 print('peak VS',max(x['vsFpm'] for x in run))
