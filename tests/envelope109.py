"""Build a disposable experiment only. Refuse a tracked worktree."""
from pathlib import Path
import subprocess
assert not Path('.git').exists()
subprocess.run(['git','apply','tests/takeoff107.patch'],check=True)
def replace(file,old,new):
 p=Path(file);s=p.read_text();assert s.count(old)==1,old;p.write_text(s.replace(old,new))
replace('physics.js',' const maxThrust=rho=>',''' function pilotForce(a,tas,n1){
  const densityForce=netThrust(a.rho,n1);
  return Math.min(densityForce,takeoffEnvelope(a,tas*a0/a.a));
 }
 const maxThrust=rho=>''')
replace('physics.js','return {takeoffEnvelope,','return {pilotForce,takeoffEnvelope,')
for rpm in ("d['n'+i]",'d[n]'):
 replace('motion.js',f'Math.min(Air.netThrust(a.rho,{rpm}),Air.takeoffEnvelope(a,d.tas))',f'Air.pilotForce(a,d.tas,{rpm})')
replace('operations.js','const acc=(Air.netThrust(air.rho,rpm)-polar','const acc=(Air.pilotForce(air,Math.hypot(forward,wind.cross),rpm)-polar')
# Separate the original static-equivalent flow proxy from net force loss.
replace('motion.js',"d['ff'+i]=roll&&d.ltoGround?Air.rollFlow(force,f):Air.flow(force,f);","""const equivalent=run?Math.max(1,Air.netThrust(a.rho,d[n])/2):0;
   d['ff'+i]=roll&&d.ltoGround?Air.rollFlow(equivalent,f):Air.flow(equivalent,f);""")
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
