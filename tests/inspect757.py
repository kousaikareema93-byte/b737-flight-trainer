"""Read-only inspection. Never infer the time of an input between samples."""
import json,sys
from pathlib import Path
source,rec=sorted([json.loads(Path(p).read_bytes()) for p in sys.argv[1:]],key=lambda x:'parts' in x)
f=source['flights'][rec['id']]
assert f['no']==rec['flight']=='VAW757'
r=[x for part in rec['parts'] for x in part['rows']]
lift=next(x for x in r if x['event']=='LIFTOFF')
window=[x for x in r if lift['time']<=x['time']<=max(r,key=lambda y:y['pitch'])['time']]
print('Build',rec['build'],'rows',len(r),'flights',len(source['flights']),'checkpoints',len(source.get('practice',{}).get('points',[])))
print('VR',f['fmc']['v']['vr'],'N1 ACT',f['fmc']['n1'],f['fmc']['v']['n1to'])
print('Liftoff',lift['time'],lift['ias'],'CG',lift['cg'],'trim',lift['trim'],'N1',lift['engines'][0]['n1'])
print('AP samples through peak',sum(bool(x['ap']) for x in window))
for k in ['pitch','vsFpm','pitchRate']:
 x=max(r,key=lambda y:y[k] or 0)
 print(k,x[k],round(x['time'],2))
for start,end in [(167.4,170.9),(170.9,173.9),(179.9,189.8)]:
 w=[x for x in window if start<=round(x['time'],1)<end and x['event']!='PAUSE' and (round(x['time'],1)!=start or x['event']=='RUN' or start==170.9)]
 print(start,end,'sticks',sorted(set(x['stick'] for x in w)),'pitch',round(w[0]['pitch'],2),round(w[-1]['pitch'],2),'path',round(w[0]['pathDeg'],2),round(w[-1]['pathDeg'],2))
print('First observed AT',next((round(x['time'],1),round(x['ias'],1),x['engines'][0]['lever']) for x in r if x['at']))
print('First positive roll input',next((round(x['time'],1),round(x['ias'],1),x['stick']) for x in r if x['stage']==9 and x['stick']>0))
