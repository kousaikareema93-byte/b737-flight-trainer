"""Check speed-loss closure from the contact frame through the first sub-knot tick."""
import json,sys
from pathlib import Path
def rollout(path):
    rows=[r for p in json.loads(Path(path).read_bytes())['parts'] for r in p['rows']]
    hit,=[i for i,r in enumerate(rows) if r['event']=='CONTACT']
    result=[rows[hit]]
    for r in rows[hit+1:]:
        if r['event']!='TICK':continue
        result.append(r)
        if r['gs']<1:break
    assert result[-1]['gs']<1
    return result
for before,after in zip(sys.argv[1::2],sys.argv[2::2],strict=True):
    old=rollout(before)
    rows=rollout(after)
    assert len(rows)==len(old)
    totals=dict.fromkeys('wheel rolling drag spoiler reverse forward gravity'.split(),0.)
    residual=0
    for oldrow,r in zip(old,rows):
        assert all(oldrow[k]==r[k] for k in ['time','fuel','gs','alongNm','crossNm','pitch','ias','spoiler','autoBrake','reverse'])
    for a,b in zip(rows,rows[1:]):
        dv=b['forces']['rolloutDelta']
        assert 0<dv['dt']<=.100001
        observed=(a['gs']-b['gs'])*1852/3600
        residual=max(residual,abs(observed-sum(dv[k] for k in totals)))
        for k in totals:totals[k]+=dv[k]
    print(len(rows)-1,'ticks, max residual m/s',residual,{k:round(v,4) for k,v in totals.items()})
    assert residual<1e-8
    assert totals['wheel']>0 and totals['rolling']>0 and totals['drag']>0 and totals['reverse']==0
