"""Audit VAW861 export 7 final. Local training axis, not airport geodesy."""
import sys,json,math
from pathlib import Path
def audit(path):
    rows=[x for p in json.loads(Path(path).read_bytes())['parts'] for x in p['rows']]
    contact=next(x for x in rows if x['event']=='CONTACT')
    air=[x for x in rows if x['air'] and x['event']=='TICK']
    assert all(not (x['ap'] or x['flare'] or x['at']) and x['course']==336 for x in air)
    start=air[0]
    print(Path(path).stem,'bank',round(start['bank'],6),'max abs',round(max(abs(x['bank']) for x in air),6))
    for gate in [2900,1500,500,50]:
        x=next(x for x in air if x['fieldHeightFt']<=gate)
        err=(x['track']-x['course']+180)%360-180
        xtk=x['crossNm']*1852
        projection=xtk+(204-x['alongNm'])*1852*math.tan(math.radians(err))
        print('AGL, track error deg, cross m, projected threshold m, wind cross kt',*(round(v,3) for v in [x['fieldHeightFt'],err,xtk,projection,x['wind']['cross']]))
    print('contact cross m',round(contact['crossNm']*1852,3))
    return start
a,b=map(audit,sys.argv[1:])
for k in ('heading','wind','course','flapAct','gear','fuel','ias','pitch','trim','stick'):
    if a[k]!=b[k]:print('entry delta',k,a[k],b[k])
