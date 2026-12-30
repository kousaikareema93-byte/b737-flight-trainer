"""Phase reconciliation for a single uninterrupted engineering run; no flight writes."""
from pathlib import Path
import sys,json
bundle,rec=(json.loads(Path(arg).read_bytes()) for arg in sys.argv[1:])
f=bundle['flights'][bundle['active']]
assert rec['id']==f['id'] and f['completed']
r=[x for p in rec['parts'] for x in p['rows']]
contact,=[i for i,x in enumerate(r) if x['event']=='CONTACT']
lift,=[i for i,x in enumerate(r) if x['event']=='LIFTOFF']
assert 0<lift<contact and not any(x['ga'] for x in r)
assert all(x['time']<=y['time'] and x['fuel']+.001>=y['fuel'] for x,y in zip(r,r[1:]))
ofp=f['ofp']
def start(n):return next(i for i,x in enumerate(r) if x['stage']==n)
def bucket(a,b,label,budget=None):
    x,y=r[a],r[b]
    kg=x['fuel']-y['fuel']
    assert b>a
    values=[label,round(y['time']-x['time'],1),round(kg,3)]
    if budget!=None:values.extend(['plan',round(budget,3),'burn variance',round(kg-budget,3)])
    if x['systems']==y['systems'] and all('apuKgH' in row for row in r[a:b+1]):
        flow=lambda k:sum((v['time']-u['time'])*(u[k]+v[k])/7200 for u,v in zip(r[a:b],r[a+1:b+1]))
        values.extend(['APU',round(flow('apuKgH'),3),'tank minus total flow',round(kg-flow('totalFlowKgH'),3)])
    print(*values)
    return kg
print(f['no'],'motion seconds and kg; OFP phase boundaries are approximate')
assert abs(r[0]['fuel']-ofp['block'])<.01
pre=bucket(0,lift,'before liftoff',ofp['taxi'])
up=bucket(lift,start(11),'liftoff to cruise',ofp['upFuel'])
crz=bucket(start(11),start(12),'cruise',ofp['trip']-ofp['upFuel']-ofp['downFuel'])
des=bucket(start(12),contact,'descent through contact',ofp['downFuel'])
arrival=sum(bucket(start(n),b,k) for n,b,k in [(12,start(13),'descent'),(13,start(14),'configuration'),(14,contact,'final')])
assert abs(arrival-des)<.001
assert abs(pre+up+crz+des+r[contact]['fuel']-ofp['block'])<.01
bucket(lift,contact,'all airborne',ofp['trip'])
bucket(contact,len(r)-1,'roll to end of FDR')
print('touchdown minus planned landing',round(r[contact]['fuel']-ofp['fuel']['land'],3))
