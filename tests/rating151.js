// Fixed-state counterfactual only. Never write a card or flight to storage.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function load(dir){
 const read=k=>fs.readFileSync(dir+'/'+k,'utf8');
 const rating=read('operations.js').match(/const issuedRating='([^']+)'/)[1];
 const lib=vm.runInNewContext(read('index.html').match(/const AC = .*?;/)[0]+read('airports.js')+read('physics.js')+';({Air,EnergyPlan})',
  {planCI:f=>f.office?.costIndex??30,fuelNow:f=>f.motion.fuel});
 return {rating,...lib};
}
const [old,lab]=process.argv.slice(2,4).map(load);
assert.equal(old.rating,'LAB-NET148');assert.equal(lab.rating,'LAB-CAP151');
const source=process.argv[4],b=JSON.parse(fs.readFileSync(source)),plan=b.flights[b.active];
const rec=JSON.parse(fs.readFileSync(source+'.fdr.json'));
assert.equal(rec.id,plan.id);assert.equal(plan.efb.external.ratingVersion,old.rating);
const budget={baseLimited:0,accelLimited:0};
const stats=[old,lab].map(()=>({limited:0,peak:0,count:0,shortfall:0}));
for(const part of rec.parts)for(const r of part.rows){
 if(r.event!=='TICK'||r.stage!==10||!r.air||r.flapAct||!r.ap||!r.at||r.vert!=='VNAV'||r.altFt<6000||r.altFt>32500)continue;
 const d={air:true,fuel:r.fuel,tas:r.tas,alt:r.altFt,vs:r.vsFpm,reduceCue:r.reduceFtAGL,accelCue:r.accelFtAGL};
 const result=[old,lab].map(({rating,Air:A,EnergyPlan:E},i)=>{
  const f={...plan,motion:d,efb:{external:{ratingVersion:rating}}},s=E.schedule(f);
  const a=A.atmosphere(d.alt),force=n=>A.scheduledForce(a,d.tas,n,d,A.end(f,false).elev);
  const trade=s.ci/(100+s.ci),mps=d.tas*A.kt;
  const demand=A.polar(s.kg,a.rho,d.tas,0,0,0).drag+s.kg*(A.g*(2000*.3048/60)/mps+.65+.4*trade);
  if(i){
   const climbOnly=demand-s.kg*(.65+.4*trade);
   if(climbOnly>force(100))budget.baseLimited++;
   else if(demand>force(100))budget.accelLimited++;
  }
  const required=Math.min(demand,force(100)),err=required-force(s.n1);
  const st=stats[i];st.count++;st.limited+=Number(s.limited);
  st.peak=Math.max(st.peak,Math.abs(err));st.shortfall+=Math.max(0,err);
  if(i)assert(Math.abs(err)<=force(100)*.05/80+1e-6);
  return {...s,demand};
 });
 assert(result[0].demand===result[1].demand&&result[0].climb===result[1].climb);
}
for(const st of stats){assert(st.count>100);console.log(st.count,'ticks limited',st.limited,'peak absolute N',st.peak.toFixed(1),'mean shortfall N',(st.shortfall/st.count).toFixed(1))}
console.log('insufficient for 2000 fpm alone',budget.baseLimited,'only with acceleration allowance',budget.accelLimited);
