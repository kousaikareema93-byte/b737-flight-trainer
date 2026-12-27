"""Report controls and outcomes, not a score. Pass actual FDR downloads on the CLI."""
from pathlib import Path
import json,sys
for arg in sys.argv[1:]:
    f=json.loads(Path(arg).read_bytes())
    rows=[r for part in f['parts'] for r in part['rows']]
    hit,=[r for r in rows if r['event']=='CONTACT']
    print(f['flight'],Path(arg).stem,'contact IAS GS impact pitch XTK(m) fuel',*[round(hit[k]*(1852 if k=='crossNm' else 1),3) for k in ('ias','gs','impactFpm','pitch','crossNm','fuel')])
    pre=hit['forces']['preContact']
    print('CMD AT FLARE F',pre['ap'],pre['at'],pre['flare'],hit['flapAct'])
    if not pre['ap']:
        ticks=[r for r in rows if r['event']=='TICK' and r['air']]
        if any(r['ap'] or r['at'] for r in ticks):
            last=max(i for i,r in enumerate(ticks) if r['ap'] or r['at'])
            ticks=ticks[last+1:]
            print('Assisted entry, manual segment only from',round(ticks[0]['fieldHeightFt'],1),'ft AGL')
            assert ticks[0]['fieldHeightFt']>700
        assert all(not r['ap'] and not r['at'] and not r['flare'] for r in ticks)
        inputs=next(r for r in ticks if r['stick'] and all(e['lever']==0 for e in r['engines']))
        print('idle + stick',inputs['stick'],'at',round(inputs['fieldHeightFt'],2),'ft')
        from energy_audit69 import audit_samples
        work=audit_samples(Path(arg),ticks)
        print('idle to last airborne tick J/kg',work)
        zone=[r for r in ticks if 50<=r['fieldHeightFt']<=500]
        for k in ('ias','vsFpm','crossNm'):
            print(k,round(min(r[k] for r in zone),4),round(max(r[k] for r in zone),4))
    roll=rows[rows.index(hit):]
    for i,z in enumerate(roll):
        if z['gs']>=1:continue
        t=z['time']-hit['time']
        segment=roll[1:i+1]
        print('stop first sampled GS<1',round(t,2),'s',round((z['alongNm']-hit['alongNm'])*1852,2),'m mean decel',round((hit['gs']-z['gs'])*1852/3600/t,3),'m/s2')
        print('auto reverse spoilers',*[any(x[k] for x in segment) for k in ('autoBrake','reverse')],any(x['spoiler']=='UP' for x in segment))
        break
