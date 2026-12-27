"""Usage: python tests/metrics74.py /tmp/paired73 /tmp/final74. Simulated figures only."""
import json,sys,csv
out=csv.writer(sys.stdout,lineterminator='\n')
out.writerow('batch count seconds nm burn extra contact ga_s ga_nm ga_kg ga_mean_ff_total ga_mean_n1_pair ga_min_flaps ga_min_gear hit_fpm'.split())
base=None
for batch,prefix in zip([73,74],sys.argv[1:],strict=True):
 for count in range(3):
    rows=[r for p in json.load(open(f'{prefix}-{count}.json'))['parts'] for r in p['rows']]
    first=rows[0]
    sig=[first[k] for k in 'time fuel kg cg wind altFt gs ias vsFpm pitch track heading flapAct gear course alongNm crossNm mcpIAS ap at'.split()]
    if base is None:base=sig
    assert sig==base
    hit,=[r for r in rows if r['event']=='CONTACT']
    rows=rows[:rows.index(hit)+1]
    if batch==74:
        assert [r['event'] for r in rows if r['event'].startswith('GA STEP')]==['GA STEP '+str(n) for n in range(1,8)]*count
        assert sum(r['event']=='GA ACCEL READY' for r in rows)==count
    dist=t=nm=burn=ff=n1=0
    for a,b in zip(rows,rows[1:]):
        dt=b['time']-a['time']
        leg=dt*(a['gs']+b['gs'])/7200
        dist+=leg
        if a['ga']:
            t+=dt
            nm+=leg
            burn+=a['fuel']-b['fuel']
            for x in (a,b):
                for e in x['engines']:
                    ff+=dt*e['ffKgH']/2
                    n1+=dt*e['n1']/4
    total=first['fuel']-hit['fuel']
    if not count:direct=total
    ga=[r for r in rows if r['ga']]
    data=[hit['time']-first['time'],dist,total,total-direct,hit['fuel'],t,nm,burn]
    more=[ff/t,n1/t,min(r['flapAct'] for r in ga),min(r['gear'] for r in ga)] if t else []
    out.writerow([batch,count]+[round(v,3) for v in data+more]+([] if t else ['']*4)+[round(hit['impactFpm'],2)])
