"""Disposable archive only. Blend two empirical fits around their 30k ft seam."""
import version115
from envelope109 import replace
replace('physics.js','return 48580*(a.p<atmosphere(30000).p?(1.0824-.4204*m)*Math.log(a.p/cr.p)+m**(-.11):low());','''const top=(1.0824-.4204*m)*Math.log(a.p/cr.p)+m**(-.11);
  const start=atmosphere(29000).p,end=atmosphere(31000).p;
  const t=clamp((start-a.p)/(start-end),0,1);
  return 48580*(low()+(top-low())*t*t*(3-2*t));''')
from envelope109 import subprocess
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
