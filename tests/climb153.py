"""Summarize only uninterrupted, clean, coupled VNAV climb. No state writes."""
import json,sys
for path in sys.argv[1:]:
    b=json.load(open(path))
    f=b['flights'][b['active']]
    rec=json.load(open(path+'.fdr.json'))
    assert rec['id']==f['id']
    rows=[x for part in rec['parts'] for x in part['rows'] if x['event']=='TICK' and x['stage']==10 and 6000<=x['altFt']<=32500]
    a,z=rows[0],rows[-1]
    assert a['altFt']<6100 and z['altFt']>32400
    assert all(r['ap'] and r['at'] and r['vert']=='VNAV' and not r['flapAct'] for r in rows)
    times=[r['time']-l['time'] for l,r in zip(rows,rows[1:])]
    assert min(times)>0 and max(times)<=2
    burn=sum(t*sum(e['ffKgH'] for e in r['engines'])/3600 for t,r in zip(times,rows[1:]))
    assert abs(a['fuel']-z['fuel']-burn-sum(t*r['apuKgH']/3600 for t,r in zip(times,rows[1:])))<2
    sat=sum(t for t,r in zip(times,rows[1:]) if all(e['n1']>=99.95 for e in r['engines']))
    print(f['no'],f['efb']['external']['ratingVersion'],'kg, s, engine burn, exit IAS, N1, saturation %, max VS, pitch, rate')
    print(*(round(x,2) for x in [a['kg'],sum(times),burn,z['ias'],z['engines'][0]['n1'],100*sat/sum(times),*[max(r[k] or 0 for r in rows) for k in ['vsFpm','pitch','pitchRate']]]))
