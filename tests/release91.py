import json,sys
def samples(path):
 rows=[x for part in json.load(open(path))['parts'] for x in part['rows']]
 t=next(x['time'] for x in rows if x['event']=='YOKE RELEASE stick')
 v={round((x['time']-t)*10):x for x in rows if t<=x['time']<t+10.05}
 assert len(v)==101 and all(not x['ap'] and x['stick']==0 and x['air'] for x in v.values())
 print('seconds pitch_deg vs_fpm rate_deg_s IAS_kt')
 for i in (0,5,10,20,40,60,80,100):
  print(i/10,*[round(v[i][k],3) for k in ('pitch','vsFpm','pitchRate','ias')])
 print('max abs rate',max(abs(x['pitchRate']) for x in v.values()))
for path in sys.argv[1:]:samples(path)
