"""Match recorded ticks up to 29k, compare crossing at altitude and common time."""
import sys,json
def read(path):
 with open(path) as fp:
  return [r for p in json.load(fp)['parts'] for r in p['rows'] if r['event']=='TICK' and r['forces']]
a,b=map(read,sys.argv[1:])
n=min(len(a),len(b))
assert n>0
keys='time kg fuel ias altFt wind stick pitch vsFpm ap at lat vert'.split()
same=[(x,y) for x,y in zip(a,b) if x['altFt']<28999]
assert same and all(x[k]==y[k] for x,y in same for k in keys)
print('Identical pre-band ticks',len(same),'paired',n)
for rows in [a,b]:
 print('s ft kt FPM pitch fuel kg thrust N')
 for h in [26818,29000,30000,31000,31500]:
  r=next(x for x in rows if x['altFt']>=h)
  print(*[round(r[k],3) for k in ['time','altFt','ias','vsFpm','pitch','fuel']],round(r['forces']['thrustN'],2))
 print('Largest force step N',max(abs(y['forces']['thrustN']-x['forces']['thrustN']) for x,y in zip(rows,rows[1:]) if 29990<x['altFt']<30010))
assert a[n-1]['time']==b[n-1]['time']
print('Matched end delta', {k:round(b[n-1][k]-a[n-1][k],5) for k in ['altFt','fuel','pitch','vsFpm','ias']})
