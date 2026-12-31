"""Verify telemetry-only change does not alter the physical rollout."""
import json,sys
from pathlib import Path
def samples(path):
    rec=json.loads(Path(path).read_bytes())
    rows=[r for p in rec['parts'] for r in p['rows']]
    i,=[i for i,r in enumerate(rows) if r['event']=='CONTACT']
    return [r for r in rows[i:] if r['event'] in ('CONTACT','TICK')]
for old,new in zip(sys.argv[1::2],sys.argv[2::2],strict=True):
    a,b=map(samples,[old,new])
    assert a and a[-1]['gs']<1
    for x,y in zip(a,b,strict=True):
        for k in ('time','gs','alongNm','crossNm','kg','fuel','engines','forces','autoBrake','reverse'):
            assert x[k]==y[k],(k,x['time'])
    print('identical frames incl CONTACT',len(a),'end kt',a[-1]['gs'])
