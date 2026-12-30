"""In a disposable archive only. Retain the legacy card and force as a pair."""
from envelope109 import replace,subprocess
replace('operations.js',"const issuedRating='STATIC1'","const issuedRating='LAB-LAPSE1'")
replace('operations.js','const acc=(Air.pilotForce(air,Math.hypot(forward,wind.cross),rpm)-polar',"""const available=rating==='LAB-LAPSE1'?Air.pilotForce(air,Math.hypot(forward,wind.cross),rpm):Air.netThrust(air.rho,rpm);
  const acc=(available-polar""")
for rpm in ("d['n'+i]",'d[n]'):
 replace('motion.js',f'Air.pilotForce(a,d.tas,{rpm})',f"(f.efb?.external?.ratingVersion==='LAB-LAPSE1'?Air.pilotForce(a,d.tas,{rpm}):Air.netThrust(a.rho,{rpm}))")
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
