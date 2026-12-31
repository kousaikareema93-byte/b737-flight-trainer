"""Disposable only. Apply after blend117 in a clean archive, never to user cards."""
from pathlib import Path
import subprocess
if Path('.git').exists() or not Path('.lab147').exists():
    raise SystemExit('requires marked disposable archive')
def edit(name,changes):
    p=Path(name)
    code=p.read_text()
    for old,new in changes:
        if code.count(old)!=1:raise ValueError(old)
        code=code.replace(old,new)
    p.write_text(code)
# Lab 117 clips the static demand at the flight envelope. Instead scale
# available force by the trainer's normalized spool command. Not an engine deck.
edit('physics.js',[
 ('const densityForce=netThrust(a.rho,n1);','const densityForce=maxThrust(a.rho);'),
 ('return Math.min(densityForce,takeoffEnvelope(a,tas*a0/a.a));',
  'return Math.min(densityForce,takeoffEnvelope(a,tas*a0/a.a))*clamp((n1-20)/80,0,1);'),
 ('const available=Math.min(netThrust(a.rho,n1),ceiling);',
  'const available=Math.min(maxThrust(a.rho),ceiling)*clamp((n1-20)/80,0,1);')])
# Invert the very same net force map in the A/T demand calculation.
edit('motion.js',[
 ('const max=Air.maxThrust(a.rho);',"""const max=f.efb?.external?.ratingVersion==='LAB-AUTH147'?
   Air.scheduledForce(a,d.tas,100,d,Air.end(f,false).elev):Air.maxThrust(a.rho);""")])
for name in ('motion.js','operations.js'):
    p=Path(name)
    assert 'LAB-LAPSE2' in p.read_text()
    p.write_text(p.read_text().replace('LAB-LAPSE2','LAB-AUTH147'))
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
