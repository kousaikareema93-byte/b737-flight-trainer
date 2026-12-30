"""Independent velocity integral for straight manual-pedal training rollouts."""
import json,sys
for path in (arg for arg in sys.argv[1:] if arg!="--verify"):
 rows=[x for part in json.load(open(path))['parts'] for x in part['rows']]
 hit,=[x for x in rows if x['event']=='CONTACT']
 prior=hit
 distance=peak=brake=other=0
 kt=1852/3600
 for row in rows:
  if row['time']<=hit['time'] or row['event']!='TICK':continue
  dt=row['time']-prior['time']
  f=row['forces']
  assert abs(dt-.1)<1e-5 and f['braking'] in (1,.5) and not row['reverse'] and not row['autoBrake']
  v=prior['gs']*kt
  w=row['gs']*kt
  distance+=dt*(v+w)/2
  brake+=dt*(.12+4.88*f['braking'])
  other-=dt*f['accelBeforeBrakes']
  peak=max(peak,abs(w-v-(f["accelBeforeBrakes"]-.12-4.88*f["braking"])*dt))
  prior=row
  if w<kt:break
 assert prior['gs']<1
 measured=(prior['alongNm']-hit['alongNm'])*1852
 print('touchdown kt',round(hit['gs'],3),'stop kt',round(prior['gs'],3),'trapezoid m',round(distance,3),'along m',round(measured,3),'brake+rolling delta m/s',round(brake,3),'other delta m/s',round(other,3),'peak speed residual m/s',round(peak,6))
 if '--verify' in sys.argv:assert abs(distance-measured)<.01 and peak<1e-5
