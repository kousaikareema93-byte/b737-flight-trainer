"""VAW559 UI export. Check true heading, turn direction, XTK and course drift."""
import json,sys,re
from pathlib import Path
f=json.loads(Path(sys.argv[1]).read_bytes())
rows=[x for part in f['parts'] for x in part['rows']]
assert any(x['event']=='LIFTOFF' for x in rows)
nav=[x for x in rows if x['stage']==10 and x.get('geoDeparture') and x['lat']=='LNAV' and x['ap']]
assert nav and all(x['position'] for x in nav)
start=next(x for x in nav if x['geoTurn'])
archive=json.loads(Path(sys.argv[2]).read_bytes())
flight=archive['flights'][archive['active']]
assert f['id']==flight['id']
tower=next(x for x in flight['motion']['clearanceHistory'] if x['index']==3)
gate=int(re.search(r'until (\d+) feet',tower['text'])[1])
assert tower['text'] in tower['answer']
assert abs(start['altFt']-gate)<12
print(f['flight'],'tower',gate,'first release',start['altFt'])
assert max(abs(x['heading']-121) for x in nav if not x['geoTurn'])<1
print('ft HDG_T course_T XTK_nm lat lon')
for alt in (100,950,gate,3000,5000,10000,20000,34980):
 x=next(x for x in nav if x['altFt']>=alt)
 print(*[round(x[k],3) for k in ('altFt','heading','course','crossNm')],*[round(n,6) for n in x['position']])
 if alt==3000:assert 121<x['heading']<260
 if alt>=10000:assert abs(x['crossNm'])<.1
assert abs(nav[-1]['course']-start['course'])>.5
print('max departure XTK',max(abs(x['crossNm']) for x in nav))
for x in rows:
 if x['event']=='CONTACT':print('contact',x['impactFpm'],x['heading'],x['fuel'])
