// Compare unmodified snapshots and guard all fields used by the controller.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),cp=require('child_process');
const read=x=>fs.readFileSync(x,'utf8');
const compile=src=>vm.runInNewContext(read('index.html').match(/const AC = .*?;/)[0]+read('airports.js')+src+read('index.html').match(/function planCI.*$/m)[0]+read('operations.js').match(/function fuelNow.*$/m)[0]+';EnergyPlan');
const prior=compile(cp.execFileSync('git',['show','03cf7bc:physics.js'],{encoding:'utf8'})),now=compile(read('physics.js'));
for(const file of process.argv.slice(2)){
 const b=JSON.parse(read(file)),pts=b.practice.points;
 let checked=0,diff=0;
 for(const {snap:f} of pts){
  if(!f?.plan||!f.loadsheet)continue;
  const a=now.schedule(f),p=now.schedule(f,true);
  assert.equal(JSON.stringify(a),JSON.stringify(prior.schedule(f)));
  assert.equal(p.kg,f.loadsheet.zfw+f.ofp.block);
  assert.equal(a.kg,f.loadsheet.zfw+(f.motion?.fuel??Math.max(0,f.ofp.block-(f.groundBurn||0))));
  checked++;
  if(a.climb!==p.climb||a.mach!==p.mach)diff++;
 }
 assert(checked>0);
 console.log(b.flights[b.active].no,checked,'unchanged live schedules;',diff,'different from plan');
}
