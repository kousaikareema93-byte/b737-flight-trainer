"""Build only in a disposable archive. No flight or approved report changes."""
import version112
from envelope109 import replace,subprocess
replace('physics.js',' const maxThrust=rho=>',''' // OpenAP 2.6.2 B738 climb approximation, see tests/climb115.py.
 function climbEnvelope(a,tas,vs){
  const cr=atmosphere(11000/.3048),p10=atmosphere(10000).p;
  const m=tas/a.a/.789,u=ias(tas,a)/ias(.789*cr.a,cr);
  const r=Math.abs(vs);
  const low=()=>{
   const exponent=.8633+2.667e-5*r-.355*u;
   const slope=.47379-.12043*u-8.8889e-9*r*r+2.4444e-5*r;
   return u**(-.1)*(Math.min(a.p,p10)/cr.p)**exponent+slope*Math.max(0,a.p-p10)/cr.p;
  };
  return 48580*(a.p<atmosphere(30000).p?(1.0824-.4204*m)*Math.log(a.p/cr.p)+m**(-.11):low());
 }
 function scheduledForce(a,tas,n1,d,elevation){
  const initial=pilotForce(a,tas,n1);
  if(!d.air||tas<10||!(d.accelCue>d.reduceCue))return initial;
  const u=clamp((d.alt-elevation-d.reduceCue)/(d.accelCue-d.reduceCue),0,1);
  if(!u)return initial;
  const ceiling=climbEnvelope(a,tas,d.vs);
  // Do not extrapolate a negative thrust limit outside the model.
  if(!(ceiling>0))return initial;
  const available=Math.min(netThrust(a.rho,n1),ceiling);
  return initial+(available-initial)*u*u*(3-2*u);
 }
 const maxThrust=rho=>''')
replace('physics.js','return {pilotForce,','return {scheduledForce,climbEnvelope,pilotForce,')
for rpm in ("d['n'+i]",'d[n]'):
 replace('motion.js',f'Air.pilotForce(a,d.tas,{rpm})',f'Air.scheduledForce(a,d.tas,{rpm},d,Air.end(f,false).elev)')
# Never silently run a 112 experiment card under a 115 model.
from pathlib import Path
for file in ('operations.js','motion.js'):
 p=Path(file).read_text()
 Path(file).write_text(p.replace('LAB-LAPSE1','LAB-LAPSE2'))
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
