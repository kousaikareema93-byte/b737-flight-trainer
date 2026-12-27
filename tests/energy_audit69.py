"""Integrate work along the air path. Keep contact clipping separate."""
import sys,gzip,json,math,csv
from pathlib import Path

def audit(file):
    with gzip.open(file) as g:
        samples=json.load(g)
    return audit_samples(file,samples)

def audit_samples(file,samples):
    onset=next(i for i,r in enumerate(samples) if r['engines'][0]['lever']==0)
    rows=samples[onset:]
    induced=parasite=thrust=0
    for a,b in zip(rows,rows[1:]):
        forces=b['forces']
        ds=(b['time']-a['time'])*(a['tas']+b['tas'])*.5*1852/3600
        drag=forces['dragN']*ds/a['kg']
        share=forces['inducedCd']/forces['cd']
        assert 0<=share<=1
        induced+=share*drag
        parasite+=(1-share)*drag
        thrust+=forces['thrustN']*math.cos(math.radians(forces['forceAoA']))*ds/a['kg']
    change=rows[0]['energyJkg']-rows[-1]['energyJkg']
    result=dict(loss=change,induced=induced,other_drag=parasite,thrust=thrust,
                residual=change-induced-parasite+thrust,
                seconds=rows[-1]['time']-rows[0]['time'])
    assert all(math.isfinite(v) for v in result.values())
    return dict(case=file.name.split('.json')[0],**{k:round(v,3) for k,v in result.items()})

if __name__=='__main__':
    for i,file in enumerate(sorted(Path(sys.argv[1]).glob('*.json.gz'))):
        data=audit(file)
        if not i:
            writer=csv.DictWriter(sys.stdout,fieldnames=data,lineterminator='\n')
            writer.writeheader()
        writer.writerow(data)
