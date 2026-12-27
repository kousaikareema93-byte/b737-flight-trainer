"""Compare FDR downloads from paired73.py in ascending order of GA count."""
import json, sys
from pathlib import Path
assert len(sys.argv)==4
print('go_arounds,seconds,burn_kg,extra_vs_direct_kg,added_vs_previous_kg,contact_fuel_kg,gs_kt,impact_fpm,samples,ga_flaps,ga_gear')
for count,path in enumerate(sys.argv[1:]):
    data=json.loads(Path(path).read_bytes())
    rows=[r for part in data['parts'] for r in part['rows']]
    first=rows[0]
    assert first['event']=='START' and first['stage']==14
    if not count:baseline=first
    for k in ('time','fuel','kg','cg','wind','altFt','gs','ias','vsFpm','pitch','track','heading','flapAct','gear','course','alongNm','crossNm','mcpIAS','ap','at'):
        assert first[k]==baseline[k],k
    assert all(b['time']>=a['time'] and b['fuel']<=a['fuel']+.001 for a,b in zip(rows,rows[1:]))
    assert all(abs(r['fuel']+r['burn']-first['fuel']-first['burn'])<.01 for r in rows)
    sequence=[r['ga'] for i,r in enumerate(rows) if i==0 or r['ga']!=rows[i-1]['ga']]
    assert sequence==[0]+[1,2,0]*count,sequence
    contact,=[r for r in rows if r['event']=='CONTACT']
    assert contact['flapAct']==30 and any(r['flare'] for r in rows)
    burn=first['fuel']-contact['fuel']
    if not count:direct=previous=burn
    def modes(k):return '/'.join(str(x) for x in sorted(set(r[k] for r in rows if r['ga']))) or '-'
    print(count,*(round(x,3) for x in (contact['time']-first['time'],burn,burn-direct,burn-previous,contact['fuel'],contact['gs'],contact['impactFpm'])),len(rows),modes('flapAct'),modes('gear'),sep=',')
    previous=burn
