// Same air state, same net force requirement. Invert each engine map separately.
// No inference of trajectory, APU consumption or observed aircraft calibration.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2];
const A=vm.runInNewContext(fs.readFileSync(root+'/physics.js','utf8')+';Air');
for(const path of process.argv.slice(3)){
 const rec=JSON.parse(fs.readFileSync(path)),bins={};
 let prev;
 for(const part of rec.parts)for(const r of part.rows){
  if(r.event!=='TICK')continue;
  const dt=r.time-prev?.time,old=prev;prev=r;
  if(!r.air||!old?.air||r.stage!==old.stage||!r.forces||!(dt>0&&dt<=2))continue;
  const d={air:true,vs:r.vsFpm,alt:r.altFt,reduceCue:r.reduceFtAGL,accelCue:r.accelFtAGL};
  if(!(d.accelCue>d.reduceCue)||r.fieldHeightFt<d.accelCue)continue;
  const a=A.atmosphere(d.alt),max=A.scheduledForce(a,r.tas,100,d,0),actual=r.forces.thrustN;
  const b=bins[r.stage]??={seconds:0,excluded:0,oldKg:0,netKg:0,ffKg:0};
  if(!(actual>0&&actual<=max&&r.engines.every(e=>e.ffKgH>0))){b.excluded+=dt;continue}
  const rpm=20+80*actual/max;
  assert(Math.abs(A.scheduledForce(a,r.tas,rpm,d,0)-actual)<1e-5);
  const f={plan:{version:3}};
  b.seconds+=dt;
  b.oldKg+=2*A.flow(A.netThrust(a.rho,rpm)/2,f)*dt/3600;
  b.netKg+=2*A.flow(actual/2,f)*dt/3600;
  b.ffKg+=r.engines.reduce((s,e)=>s+e.ffKgH,0)*dt/3600;
 }
 assert(bins[11]?.seconds>60);
 for(const [stage,b] of Object.entries(bins))console.log(rec.flight,stage,...Object.values(b).map(v=>v.toFixed(2)));
}
