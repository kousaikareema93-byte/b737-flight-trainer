"""Reconcile downloaded recorder and simulator exports without updating a flight."""
import json,sys,math
from pathlib import Path

def audit(bundle,record):
    f=bundle['flights'][bundle['active']]
    assert f['id']==record['id'] and f['completed']
    plan=f['ofp']['fuel']
    d=f['motion']
    ticks=[r for part in record['parts'] for r in part['rows']]
    liftoff,=[r for r in ticks if r['event']=='LIFTOFF']
    contact,=[r for r in ticks if r['event']=='CONTACT']
    assert contact['time']>liftoff['time']
    assert math.isclose(contact['fuel'],d['contactFuel'],abs_tol=.01)
    assert abs(d['fuel']+d['burn']-plan['block'])<.01
    residual=max(abs(t['fuel']+t['burn']-plan['block']) for t in ticks)
    assert residual<.01
    assert all(a['fuel']+.01>=b['fuel'] for a,b in zip(ticks,ticks[1:]))
    pre=plan['block']-liftoff['fuel']
    air=liftoff['fuel']-contact['fuel']
    inbound=d['inbound']['fuel']
    assert contact['fuel']>=inbound>=d['fuel']
    assert abs(contact['fuel']-plan['land']-(plan['taxi']+plan['trip']-pre-air))<.01
    result=dict(block=plan['block'],plannedTaxi=plan['taxi'],plannedTrip=plan['trip'],
                beforeLiftoff=pre,airborne=air,plannedLand=plan['land'],touchdown=contact['fuel'],
                variation=contact['fuel']-plan['land'],roll=contact['fuel']-inbound,
                taxiAndServices=inbound-d['fuel'],closure=d['fuel'],maxResidual=residual)
    return {k:round(v,3) for k,v in result.items()}

if __name__=='__main__':
    print(audit(*(json.loads(Path(path).read_bytes()) for path in sys.argv[1:])))
