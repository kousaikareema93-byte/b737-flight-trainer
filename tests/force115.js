// Offline bench on the disposable 115 model only. SI except ft, kt and fpm.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const air=vm.runInNewContext(fs.readFileSync(process.argv[2]+'/physics.js','utf8')+';Air');
const plan={air:true,reduceCue:920,accelCue:1840,vs:1800};
let n=0;
for(const kg of [60000,66785,74000])for(const rpm of [40,75,98.4])for(const ias of [165,210,250]){
 const sample=h=>{
  const a=air.atmosphere(h),v=air.tas(ias,a);
  const f=air.scheduledForce(a,v,rpm,{...plan,alt:h},0);
  assert(Number.isFinite(f)&&f>=0&&f<=air.netThrust(a.rho,rpm)+1e-6);
  if(h<=920)assert.equal(f,air.pilotForce(a,v,rpm));
  return f/kg;
 };
 for(const gate of [920,1840])assert(Math.abs(sample(gate-.001)-sample(gate+.001))<1e-5);
 for(let h=0;h<=35000;h+=250){sample(h);n++}
}
console.log(n,'force/mass samples, RED/ACC continuity, no increase above density rating');
for(const h of [1500,5000,10000,20000,25000,30000,30001,34000,35000]){
 const a=air.atmosphere(h),v=air.tas(250,a);
 console.log(h,...[air.pilotForce(a,v,100),air.climbEnvelope(a,v,1800),air.scheduledForce(a,v,100,{...plan,alt:h},0)].map(x=>(x/1000).toFixed(3)));
}
