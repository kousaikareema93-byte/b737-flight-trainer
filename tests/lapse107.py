"""Compare manual UI takeoffs. Use the same save and RED/ACC exercise."""
import json,sys
from pathlib import Path
def read(path):
 data=json.loads(Path(path).read_bytes())
 rows=[x for part in data['parts'] for x in part['rows']]
 lift=next(x for x in rows if x['event']=='LIFTOFF')
 roll=rows[:rows.index(lift)+1]
 distance=sum((v["time"]-u["time"])*(v["gs"]+u["gs"])*1852/7200 for u,v in zip(roll,roll[1:]))
 print("from saved roll only, ground m",round(distance,2),"fuel kg",round(rows[0]["fuel"]-lift["fuel"],3),"starting IAS",round(rows[0]["ias"],3))
 released=next(x for x in rows if x['event']=='YOKE RELEASE stick')
 coast=[x for x in rows if x['event']=='TICK' and x['time']>released['time']]
 assert all(x['air'] and x['at'] and not x['ap'] and x['stick']==0 for x in coast)
 red=next(x for x in coast if x.get('manualClb'))
 assert 920<=red['fieldHeightFt']<935 and coast[-1]['fieldHeightFt']>=1840
 assert all(x['thrustHold'] for x in coast if x['fieldHeightFt']<920)
 print(Path(path).stem,'liftoff IAS',round(lift['ias'],3),'release',round(released['time'],1),'RED',round(red['fieldHeightFt'],2),'AGL','end N1',coast[-1]['engines'][0]['n1'])
 return data['flight'],rows[0],released,coast
a,b=map(read,sys.argv[1:])
assert a[0]==b[0]=='VAW757'
for key in ('wind','kg','fuel','trim','cg','gear','flapAct','ias','time'):
 assert a[1][key]==b[1][key],key
for rec in (a,b):
 for ticks in (rec[3][:min(len(a[3]),len(b[3]))],rec[3]):
  print('window',round(ticks[-1]['time']-rec[2]['time'],2),'s',[(k,round(max(x[k] for x in ticks),3)) for k in ('pitch','pitchRate','vsFpm')])
