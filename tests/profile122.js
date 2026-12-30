// Clean, steady IAS climb bench. No writes to approved OFP or flight records.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=process.argv[2];
const ac=fs.readFileSync(dir+'/index.html','utf8').match(/const AC = .*?;/)[0];
const A=vm.runInNewContext(ac+fs.readFileSync(dir+'/physics.js','utf8')+';Air');
function step(h,kg,ias,n1){
 const a=A.atmosphere(h),speed=z=>A.tas(ias,A.atmosphere(z))*A.kt,v=speed(h);
 // d(gh + V²/2)/dh, h in metres at constant IAS.
 const slope=A.g+v*(speed(h+1)-speed(h-1))/(2*.3048);
 const drag=A.polar(kg,a.rho,v/A.kt,0,0,0).drag;
 const residual=vs=>{
  const thrust=A.scheduledForce(a,v/A.kt,n1,{air:true,alt:h,reduceCue:920,accelCue:1840,vs},11);
  return (thrust-drag)*v/kg-vs*.3048/60*slope;
 };
 if(residual(0)<=0)return null;
 let lo=0,hi=2000;
 if(residual(hi)<0)for(let i=0;i<40;i++){
  const mid=(lo+hi)/2;
  if(residual(mid)>0)lo=mid;else hi=mid;
 }
 assert(Math.abs(residual(hi))<1e-6||hi===2000);
 return hi;
}
for(const kg of [60000,66785,74000]){
 let mass=kg,min=0;
 for(let h=20250;h<35000;h+=500){
  const vs=step(h,mass,250,100);
  assert(vs>0);
  const dt=500/vs;
  mass-=2*A.flow(A.netThrust(A.atmosphere(h).rho,100)/2,{plan:{version:3}})*dt/60;
  min+=dt;
 }
 console.log(kg,'kg FL200–350 fixed 250 KIAS, full N1, maximum planned 2000 fpm. minutes',min.toFixed(3),'vs plan 7.5, engine kg',(kg-mass).toFixed(2));
}
assert.equal(step(34000,66785,250,20),null);
assert(step(34000,60000,250,100)>step(34000,74000,250,100));
