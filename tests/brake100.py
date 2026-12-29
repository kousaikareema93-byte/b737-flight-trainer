"""Compare FDR rollouts from the same stage 14 checkpoint, no state injection."""
import json,sys
from pathlib import Path
def audit(path,pedal):
    rows=[x for p in json.loads(Path(path).read_bytes())['parts'] for x in p['rows']]
    hit,=[x for x in rows if x['event']=='CONTACT']
    roll=[x for x in rows if x['event']=='TICK' and x['time']>hit['time']]
    assert hit['forces']['preContact']['flare'] and roll[-1]['gs']<1
    assert all(x['forces']['braking']==pedal and not x['reverse'] and not x['autoBrake'] for x in roll)
    assert all(abs(y['time']-x['time']-.1)<1e-6 and y['gs']<=x['gs'] for x,y in zip([hit]+roll,roll))
    length=(roll[-1]['alongNm']-hit['alongNm'])*1852
    print(pedal,'fraction',len(roll),'ticks, GS',hit['gs'],'to',roll[-1]['gs'],'kt, distance',length,'m')
    return hit,length
full,a=audit(sys.argv[1],1)
half,b=audit(sys.argv[2],.5)
for k in ['gs','kg','wind','fuel','impactFpm','flapAct','gear','heading','altFt','alongNm','crossNm','engines']:
    assert full[k]==half[k],k
assert a<b
print('matched contact, longer at half pressure')
