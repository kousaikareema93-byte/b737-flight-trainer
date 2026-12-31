// Frozen-condition force sweep. No trajectory or acceptance credit.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const [i,dir] of process.argv.slice(2).entries()){
 const air=vm.runInNewContext(fs.readFileSync(dir+'/physics.js','utf8')+';Air');
 let flat=0,total=0;
 for(const h of [0,920,1350,1840,3000,15000,29000,30000,31000,35000])
 for(const speed of [154,210,250])for(const vs of [0,1800,3000]){
  const a=air.atmosphere(h),v=air.tas(speed,a);
  const force=n=>air.scheduledForce(a,v,n,{air:h>0,alt:h,vs,reduceCue:920,accelCue:1840},0);
  assert.equal(force(20),0);
  assert(force(100)<=air.maxThrust(a.rho)+1e-6);
  for(let n=21;n<=100;n++){
   const delta=force(n)-force(n-1);
   assert(delta>=-1e-6);
   if(delta<1e-6)flat++;
   total++;
  }
  if(h===3000&&speed===250&&vs===1800)console.log('N at 75/85/95/100',...[75,85,95,100].map(n=>Math.round(force(n))));
 }
 console.log('flat',flat,'/',total);
 assert(i===0?flat>0:flat===0);
}
