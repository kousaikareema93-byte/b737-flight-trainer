"""Separate copy of NET148. Preserve legacy and preflight schedules."""
from pathlib import Path
import subprocess
if Path('.git').exists() or not Path('.lab147').exists():raise SystemExit('archive only')
for name in ['operations.js','motion.js']:
 p=Path(name)
 s=p.read_text()
 assert 'LAB-NET148' in s
 p.write_text(s.replace('LAB-NET148','LAB-CAP151'))
p=Path('physics.js')
s=p.read_text()
key='  const available=Air.maxThrust(a.rho);'
assert s.count(key)==1
p.write_text(s.replace(key,"""  const available=d?.air&&f.efb?.external?.ratingVersion==='LAB-CAP151'?
   Air.scheduledForce(a,speed,100,d,Air.end(f,false).elev):Air.maxThrust(a.rho);"""))
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
