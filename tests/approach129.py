"""Independent local projection and specific work in the last 50 SIM ft.
Use pairs of full flight archive and corresponding FDR. No state writes.
"""
import json,sys,math
from pathlib import Path
from math import sin,cos,radians
assert len(sys.argv)>1 and len(sys.argv)%2==1
for src,log in zip(sys.argv[1::2],sys.argv[2::2]):
    b=json.loads(Path(src).read_bytes())
    rec=json.loads(Path(log).read_bytes())
    f=b['flights'][rec['id']]
    d=f['motion']
    assert f['arr']=='OEJN' and f['plan']['arrival']=='34C' and d['arrStep']==2
    parts=rec['parts']
    run,=[p['run'] for p in parts if any(r['event']=='CONTACT' for r in p['rows'])]
    rows=[r for p in parts if p['run']==run for r in p['rows']]
    td,=[r for r in rows if r['event']=='CONTACT']
    ticks=[r for r in rows if r['air'] and r['event']=='TICK' and r['time']<td['time']]
    start=max(i for i,r in enumerate(ticks) if r['fieldHeightFt']>=50)
    seg=ticks[start:]
    # Equirectangular approximation near SIM reference point, not surveyed threshold.
    field=json.loads(next(line for line in Path('airports.js').read_text().splitlines() if line.startswith(' OEJN:')).split(':',1)[1].rstrip(','))
    lat,lon=field['coords']
    theta=radians(field['ends']['34C']['heading'])
    def project(r):
        y,x=r['position']
        north=radians(y-lat)*6371000
        east=radians(x-lon)*6371000*cos(radians(lat))
        return north*cos(theta)+east*sin(theta),east*cos(theta)-north*sin(theta)
    along,across=project(td)
    print(rec['flight'],'local m',round(along,3),round(across,3),'saved',round(d['offset'],3),round(d['lateral'],3))
    assert abs(along-d['offset'])<.1 and abs(across-d['lateral'])<.1
    work=0
    for a,c in zip(seg,seg[1:]):
        dt=c['time']-a['time']
        assert abs(dt-.1)<1e-6
        z=c['forces']
        work+=(z['thrustN']*cos(radians(z['forceAoA']))-z['dragN'])*dt*(a['tas']+c['tas'])*1852/7200/a['kg']
    delta=seg[-1]['energyJkg']-seg[0]['energyJkg']
    print('airborne only J/kg work, delta, residual',*[round(v,3) for v in [work,delta,delta-work]])
    assert abs(delta-work)<1
    print('s to TD, height ft, VS, IAS, yoke, pitch, lever L, lateral m')
    for r in [*seg[::10],seg[-1]]:
        print(*[round(k,3) for k in [td['time']-r['time'],r['fieldHeightFt'],r['vsFpm'],r['ias'],r['stick'],r['pitch'],r['engines'][0]['lever'],project(r)[1]]])
