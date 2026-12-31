"""Disposable 147 archive only. One change: airborne fuel-flow force reference."""
from pathlib import Path
import subprocess
if Path('.git').exists() or not Path('.lab147').exists():raise SystemExit('archive only')
p=Path('motion.js')
s=p.read_text()
old='const equivalent=run?Math.max(1,Air.netThrust(a.rho,d[n])/2):0;'
assert s.count(old)==1 and 'LAB-AUTH147' in s
# Both mappings are classroom hypotheses, not an installed engine fuel deck.
s=s.replace(old,"const equivalent=d.air&&f.efb?.external?.ratingVersion==='LAB-AUTH147'?force:run?Math.max(1,Air.netThrust(a.rho,d[n])/2):0;")
p.write_text(s)
for p in map(Path,['motion.js','operations.js']):
 p.write_text(p.read_text().replace('LAB-AUTH147','LAB-NET148'))
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
