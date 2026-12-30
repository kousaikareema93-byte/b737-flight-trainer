// Re-evaluate recorded states, not a closed-loop flight or fuel prediction.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const models=process.argv.slice(2,4).map(dir=>vm.runInNewContext(fs.readFileSync(dir+'/physics.js','utf8')+';Air'));
assert.equal(models.length,2);
for(const file of process.argv.slice(4)){
 const rec=JSON.parse(fs.readFileSync(file));
 let changed=0,n=0,max=0,min=0;
 for(const part of rec.parts)for(const x of part.rows){
  if(x.stage!==10||!x.air||x.event!=='TICK'||!x.forces)continue;
  // Public Air API uses kt. FDR fieldHeightFt is height ABOVE the reference field.
  const forces=models.map(model=>{
   const a=model.atmosphere(x.altFt);
   return x.engines.reduce((sum,e)=>sum+model.scheduledForce(a,x.tas,e.n1,
    {air:true,alt:x.altFt,vs:x.vsFpm,reduceCue:x.reduceFtAGL,accelCue:x.accelFtAGL},x.altFt-x.fieldHeightFt)/2,0);
  });
  const delta=forces[1]-forces[0];
  assert(Number.isFinite(delta)&&x.kg>0&&x.accelFtAGL>x.reduceFtAGL);
  if(Math.abs(delta)>1e-6){
   assert(x.altFt>29000&&x.altFt<31000);
   changed++;
  }
  min=Math.min(min,delta/x.kg);max=Math.max(max,delta/x.kg);n++;
 }
 assert(changed>0);
 console.log(rec.flight,n,'climb ticks',changed,'changed only within interpolation band, delta acceleration m/s²',min,max);
}
