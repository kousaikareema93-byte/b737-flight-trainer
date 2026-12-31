"""Apply to disposable CAP151. Airborne ECON climb only, unchanged published simulator."""
from pathlib import Path
import subprocess
if Path('.git').exists() or not Path('.lab147').exists():raise SystemExit('archive only')
p=Path('physics.js')
s=p.read_text()
key='  const demand=drag+kg*(Air.g*vs/v+.65+.4*trade);'
assert s.count(key)==1 and 'LAB-CAP151' in s
s=s.replace(key,'''  let demand=drag+kg*(Air.g*vs/v+.65+.4*trade);
  let powerRate=null;
  if(d?.air&&f.efb?.external?.ratingVersion==='LAB-CAP151'&&f.missionStep===9&&
     d.alt-Air.end(f,false).elev>=d.accelCue&&!d.ga){
   // dV/dz at constant indicated speed. SI: (m/s)/m.
   const ias=Air.ias(speed,a);
   const gradient=(Air.tas(ias,Air.atmosphere(alt+1))-speed)*Air.kt/.3048;
   const cost=Air.g/v+gradient;
   const target=alt<(+f.fmc.v.clbAlt||10000)?+f.fmc.v.clbIAS||250:climb;
   // Same speed feedback as the simulated thrust controller, not a fixed allowance.
   const accel=Math.max(0,Air.tas(target,a)-speed)*Air.kt*.065;
   demand=drag+kg*(cost*vs+accel);
   // Constant-IAS feedforward only. The existing pitch loop already
   // trades altitude for speed error. Subtracting the A/T request here
   // would spend the same excess power twice.
   powerRate=(available-drag)/kg/cost*60/.3048;
  }''').replace('return {kg,ci,fl,climb,descent,mach,n1,red,acc,limited:', 'return {kg,ci,fl,climb,descent,mach,n1,red,acc,powerRate,limited:')
p.write_text(s)
p=Path('motion.js')
s=p.read_text()
key="    if(t.mode==='VNAV SPD')cmd=clip((err>0?2000:-1800)+(d.speed-t.ias)*60,-3200,3200);"
assert s.count(key)==1
s=s.replace(key,key+'''
    if(f.efb?.external?.ratingVersion==='LAB-CAP151'&&t.mode==='VNAV SPD'&&
       err>0&&d.at&&!d.speedInt&&!t.path&&EnergyPlan.active(f)){
     const econ=EnergyPlan.schedule(f);
     if(econ?.powerRate!=null&&t.ias===(d.alt<(+f.fmc.v.clbAlt||10000)?+f.fmc.v.clbIAS||250:econ.climb)){
      // Follow positive excess power up to the existing scenario request.
      // Only excess IAS may fund additional climb. Actual sink remains possible.
      cmd=Math.min(cmd,econ.powerRate+(d.speed-t.ias)*60);
     }
    }''')
p.write_text(s)
for name in ['physics.js','operations.js','motion.js']:
 p=Path(name)
 p.write_text(p.read_text().replace('LAB-CAP151','LAB-PWR152'))
subprocess.run(['python','tests/build_shell.py','v32.36'],check=True)
