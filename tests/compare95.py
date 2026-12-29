"""Extract post-release windows without aligning to different peak times."""
from pathlib import Path
import json,sys
windows=[]
for fn in sys.argv[1:]:
 data=json.loads(Path(fn).read_bytes())
 r=[x for p in data['parts'] for x in p['rows'] if x['air']]
 release=next(i for i,x in enumerate(r) if x['event']=='YOKE RELEASE stick')
 t=r[release]['time']
 w=[x for x in r[release:] if x['event']=='TICK' and 0<x['time']-t<=27.01]
 assert len(w)==270 and all(not x['ap'] and x['stick']==0 for x in w)
 windows.append(w)
 print('life/rel',*[round(x,4) for x in (r[0]['ias'],t,r[release]['pitch'],r[release]['ias'])])
 print('s IAS pitch rate VS N1')
 for i in (1,3,10,50,100,200,270):
  x=w[i-1]
  print(i/10,*[round(x[k],3) for k in ('ias','pitch','pitchRate','vsFpm')],x['engines'][0]['n1'])
 print('Peak pitch/VS',max(x['pitch'] for x in w),max(x['vsFpm'] for x in w))
