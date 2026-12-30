"""Read-only force comparison. Not an operational thrust or N1 schedule."""
import json, math, sys
from pathlib import Path
# Bartel & Young (2008) climb ratios as used by OpenAP 2.6.2.
# B738 11000 m / Mach .789. CFM56-7B26E has no cruise row.
# Reference force is the documented fallback (0.2 static + 890 N per engine).
def pressure(h):
 return (1-.0065*h/288.15)**(9.80665/(287.05*.0065))
def cas(m,p):
 return math.sqrt(5*((1+p*((1+.2*m*m)**3.5-1))**(2/7)-1))
def reference(ft,mach,rate):
 p,pc,pt=map(pressure,[ft*.3048,11000,3048])
 ratio=cas(mach,p)/cas(.789,pc)
 roc=abs(rate)
 if ft>30000:
  m=mach/.789
  scale=(1.0824-.4204*m)*math.log(p/pc)+m**(-.11)
 else:
  power=.8633+2.667e-5*roc-.355*ratio
  scale=ratio**(-.1)*(min(pt,p)/pc)**power
  if ft<10000:
   scale+=(.47379-.12043*ratio-8.8889e-9*roc**2+2.4444e-5*roc)*(p-pt)/pc
 return scale*2*(.2*117000+890)
assert abs(reference(11000/.3048,.789,0)-48580)<1e-6
for arg in sys.argv[1:]:
 rec=json.loads(Path(arg).read_bytes())
 rows=[x for part in rec['parts'] for x in part['rows'] if x['event']=='TICK' and x['air'] and x['stage']==10 and x['forces']]
 print(rec['flight'],len(rows),'climb ticks, initial kg',round(rows[0]['kg']))
 print('ft elapsed s IAS VS N1 delivered kN drag kN reference kN')
 for ft in [1500,5000,10000,15000,20000,25000,30000,32000,34000]:
  x=next((x for x in rows if x['altFt']>=ft),None)
  if not x:break
  z=x['forces']
  print(ft,*[round(v,2) for v in (x['time']-rows[0]['time'],x['ias'],x['vsFpm'],x['engines'][0]['n1'],z['thrustN']/1000,z['dragN']/1000,reference(x['altFt'],x['mach'],x['vsFpm'])/1000)])
