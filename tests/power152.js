// Frozen VAW215 snapshots. Central-difference check against the forward gradient.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=k=>fs.readFileSync(process.argv[2]+'/'+k,'utf8');
const {A,E}=vm.runInNewContext(read('index.html').match(/const AC = .*?;/)[0]+read('airports.js')+read('physics.js')+';({A:Air,E:EnergyPlan})',
 {planCI:f=>f.office?.costIndex??30,fuelNow:f=>f.motion.fuel});
const src=process.argv[3],b=JSON.parse(fs.readFileSync(src)),plan=b.flights[b.active];
const rec=JSON.parse(fs.readFileSync(src+'.fdr.json'));
assert.equal(rec.id,plan.id);
let n=0,limited=0,negative=0,maxError=0,actual=0,predicted=0;
for(const part of rec.parts)for(const r of part.rows){
 if(r.event!=='TICK'||r.stage!==10||!r.air||r.flapAct||!r.ap||!r.at||r.vert!=='VNAV'||r.altFt<6000||r.altFt>32500)continue;
 const d={air:true,fuel:r.fuel,tas:r.tas,alt:r.altFt,vs:r.vsFpm,reduceCue:r.reduceFtAGL,accelCue:r.accelFtAGL};
 const f={...plan,missionStep:9,motion:d,efb:{external:{ratingVersion:'LAB-PWR152'}}};
 const s=E.schedule(f),a=A.atmosphere(d.alt),max=A.scheduledForce(a,d.tas,100,d,A.end(f,false).elev);
 assert(Number.isFinite(s.powerRate));
 const v=d.tas*A.kt,drag=A.polar(s.kg,a.rho,d.tas,0,0,0).drag;
 const delta=(A.tas(r.ias,A.atmosphere(d.alt+1))-A.tas(r.ias,A.atmosphere(d.alt-1)))*A.kt/.6096;

 const err=Math.abs(max-drag-s.kg*(s.powerRate*.3048/60*(A.g/v+delta)));
 assert(err<2,'N residual '+err);
 maxError=Math.max(err,maxError);n++;limited+=Number(s.limited);
 negative+=Number(s.powerRate<0);actual+=r.vsFpm;predicted+=s.powerRate;
 if(n%100===1){
  assert.equal(E.schedule({...f,missionStep:11}).powerRate,null);
  assert.equal(E.schedule({...f,motion:{...d,ga:1}}).powerRate,null);
  assert.equal(E.schedule({...f,efb:plan.efb}).powerRate,null);
 }
}
assert(n>100);
console.log(n,'ticks',limited,'limited',negative,'negative budget','peak residual N',maxError.toFixed(4));
console.log('observed mean VS',Math.round(actual/n),'calculated available FPM',Math.round(predicted/n));
