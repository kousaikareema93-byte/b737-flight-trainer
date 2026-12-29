"""Gate SIM OMDB-OEJN UI exports. Does not create or modify flight state."""
from pathlib import Path
import json,sys,math
b,rec=(json.loads(Path(x).read_bytes()) for x in sys.argv[1:3])
f=b['flights'][b['active']]
assert f['id']==rec['id'] and f['completed'] and f['plan']['arrival']=='34C'
r=[x for p in rec['parts'] for x in p['rows']]
print(f['no'],f['dep'],f['arr'],len(r),'rows',len(b['practice']['points']),'points')
for event in ['ATC SIM ARRIVAL','VNAV DES T/D','VNAV CAPTURE 3000','CONTACT']:
    y,=[x for x in r if x['event']==event]
    print(event,'seconds, along, FT, IAS, course, fuel',*(round(y[k],3) for k in ['time','alongNm','altFt','ias','course','fuel']))
    if event=='VNAV CAPTURE 3000':
        assert f['nm']-y['alongNm']>9.6 and y['stage']==12
    if event=='CONTACT':
        assert abs(y['course']-340)<.1 and abs(y['crossNm']*1852)<30
        print('impact',y['impactFpm'],'assisted',y['forces']['preContact']['flare'],'stop',f['motion']['stop'])
if '--flow' in sys.argv:
    assert {x.get('arrivalStep') for x in r if x.get('arrivalStep')!=None}=={0,1,2}
    ticks=[x for x in r if x['stage']==12 and x['event']=='TICK']
    assert all(abs(x['totalFlowKgH']-x['apuKgH']-sum(e['ffKgH'] for e in x['engines']))<1e-6 for x in ticks)
    dt=lambda x,y:y['time']-x['time']
    for k in ['totalFlowKgH','apuKgH']:
        use=sum(dt(x,y)*(x[k]+y[k])/7200 for x,y in zip(ticks,ticks[1:]))
        print(k,'integral kg',round(use,3))
    print('stage 12 tick delta kg',round(ticks[0]['fuel']-ticks[-1]['fuel'],3))
