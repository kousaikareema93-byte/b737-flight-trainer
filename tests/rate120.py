"""Compare actual flight response tick by tick, independent of browser wall-clock jitter."""
import json,sys
def ticks(path):
 with open(path) as f:
  return [r for p in json.load(f)['parts'] for r in p['rows'] if r['event']=='TICK' and r['forces']]
a,b=map(ticks,sys.argv[1:])
n=min(len(a),len(b))
assert n>=3100 and min(a[n-1]['altFt'],b[n-1]['altFt'])>=31500
for rows in [a,b]:
 assert all(abs(y['time']-x['time']-.1)<1e-7 for x,y in zip(rows,rows[1:]))
print(n,'common ticks at 10 Hz',a[0]['time'],a[n-1]['time'])
for key in 'time kg fuel ias tas gs altFt pitch pitchRate vsFpm heading stick'.split():
 delta=max(abs(x[key]-y[key]) for x,y in zip(a,b))
 print(key,delta)
 assert delta<1e-7,key
for key in 'engines forces ap at lat vert wind'.split():
 assert all(x[key]==y[key] for x,y in zip(a,b)),key
print('engine, force, guidance and wind records identical')
