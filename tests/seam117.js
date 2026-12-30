const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const dir of process.argv.slice(2)){
 const air=vm.runInNewContext(fs.readFileSync(dir+'/physics.js','utf8')+';Air');
 let max=0,count=0;
 for(const speed of [210,250,285])for(const vs of [500,1800,3000]){
  let last;
  for(let h=28999;h<=31001;h++){
   const a=air.atmosphere(h),f=air.climbEnvelope(a,air.tas(speed,a),vs);
   assert(Number.isFinite(f)&&f>0);
   if(last!==undefined) max=Math.max(max,Math.abs(last-f));
   last=f;count++;
  }
 }
 console.log(count,'samples, max adjacent difference N/ft',max);
 if(dir===process.argv[3])assert(max<20);
}
