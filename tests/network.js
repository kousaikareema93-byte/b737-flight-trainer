const assert=require('node:assert/strict');
eval(require('fs').readFileSync('systems.js','utf8')+'\nObject.assign(globalThis,{grid})');
const s={bat:true,eng1:'run',gen1:true};
assert.deepEqual(grid(s).ac,['IDG 1','IDG 1']);
assert.deepEqual(grid({...s,tie:false}).ac,['IDG 1',null]);
assert.deepEqual(grid({...s,gpu:true}).ac,['IDG 1','EXT']);
assert.deepEqual(grid({gpu:true,external:false}).ac,[null,null]);
assert.ok(grid({bat:true}).inverter);
console.log('B1 OK');
eval(require('fs').readFileSync('systems.js','utf8')+'\nObject.assign(globalThis,{alignUnits,inertial})');
globalThis.validIRS=(f,p)=>p==='VALID';
const f={sys:{gpu:true,irsL:'NAV',irsR:'ALIGN'},fmc:{}};
alignUnits(f,1,'VALID');assert.equal(f.sys.units.L.progress,1);
f.motion={gs:4};alignUnits(f,4);assert.equal(f.sys.units.L.progress,0);
f.motion.gs=0;alignUnits(f,4);assert.ok(inertial(f.sys,'L').nav&&!f.sys.irsAligned);
f.sys.irsR='NAV';alignUnits(f);assert.ok(f.sys.irsAligned);
f.sys.gpu=false;f.sys.gen1=true;f.sys.eng1='run';f.sys.tie=false;alignUnits(f);
assert.ok(inertial(f.sys,'L').nav&&!inertial(f.sys,'R').nav);
console.log('B2 OK')
eval(require('fs').readFileSync('systems.js','utf8')+'\nObject.assign(globalThis,{starter,advanceStarts,leverAction})');
globalThis.bleedSupply=globalThis.fuelFeed=()=>true;
globalThis.airPath=()=>({L:true,R:true,open:true});
for(const fault of ['NORMAL','HOT START','HUNG START','OIL PRESSURE','NO LIGHT-OFF']){
 const x={sys:{bat:true,gpu:true,apuRun:true,apuBleed:true,startFault:{1:fault}}};
 starter(x.sys,1);assert.ok(leverAction(x,1));
 advanceStarts(x,4);assert.equal(x.sys.starts[1].step,1);
 leverAction(x,1);advanceStarts(x,4);
 if(fault==='NORMAL')assert.equal(x.sys.eng1,'run');
 else assert.equal(x.sys.starts[1].error,fault);
}
console.log('B3 OK')
eval(require('fs').readFileSync('systems.js','utf8')+'\nObject.assign(globalThis,{hydraulic,loads})');
const h={eng1:'run',hydEngA:true,gpu:true,hydElecB:true};
assert.equal(loads(h).spoilers,'FULL');
h.hyd={B:{hot:true}};assert.equal(loads(h).brakes,'A');
assert.equal(loads(h).spoilers,'PARTIAL');
h.hyd.A={empty:true};h.hyd.STBY={request:true};
assert.ok(!loads(h).controls&&loads(h).rudder);
console.log('B4 OK')
eval(require('fs').readFileSync('systems.js','utf8')+'\nObject.assign(globalThis,{fcc,guidance,fmcStatus})');
const af={...h,irsAligned:true,hyd:{B:{hot:true}}};
assert.ok(fcc(af,'A')&&!fcc(af,'B'));
const g={motion:{lat:'LNAV',vert:'PITCH',ap:false}};
assert.deepEqual(guidance(g).armed,['LNAV']);assert.equal(guidance(g).cmd,null);
g.motion.ap=true;g.motion.channel='B';assert.equal(guidance(g).cmd,'B');
assert.match(fmcStatus({sys:{}}),/OFFLINE/);
console.log('B5 OK')
// Exhaustive combinations of sources and tie. A bus cannot have two selected feeds.
for(let m=0;m<256;m++){
 const bit=n=>!!(m&(1<<n));
 const z={eng1:bit(0)?'run':'off',eng2:bit(1)?'run':'off',gen1:bit(2),gen2:bit(3),
  apuRun:bit(4),apuGen:bit(5),gpu:bit(6),tie:bit(7)};
 const p=grid(z);
 for(const i of [0,1]){
  const source=p.ac[i];
  if(p.local[i])assert.equal(source,p.local[i]);
  if(!z.tie)assert.equal(source,p.local[i]);
  if(source==='APU')assert.ok(z.apuRun&&z.apuGen&&!z.gpu);
  if(source==='EXT')assert.ok(z.gpu);
  if(source?.startsWith('IDG'))assert.ok(p.local.includes(source));
  if(z.tie&&p.any)assert.ok(source);
 }
}
assert.equal(grid({bat:true,batteryAvailable:false}).inverter,false);
console.log('256 source/tie combinations OK');

// The same step must reject and later allow fuel. Verify both paths on each side.
eval(require('fs').readFileSync('systems.js','utf8')+'\nObject.assign(globalThis,{spool,fuelGate,duct,pendingSystems})');
for(const i of [1,2]){
 const f={sys:{bat:true,gpu:true,apuRun:true,apuBleed:true}};
 starter(f.sys,i);
 const u=f.sys.starts[i];
 for(const expected of [7,14,21,27]){
  advanceStarts(f,1);
  assert.equal(spool(u).n2,expected);
  assert.equal(u.step,1);
  assert.ok(pendingSystems(f));
  if(expected<25)assert.ok(leverAction(f,i));
  assert.equal(u.lever,false);
 }
 assert.equal(leverAction(f,i),undefined);
 advanceStarts(f,3);
 assert.ok(u.cutout);
 assert.deepEqual(duct(f.sys,'L').starters,[]);
 assert.notEqual(f.sys['eng'+i],'run');
 f.sys.apuBleed=false;
 advanceStarts(f,1);
 assert.equal(f.sys['eng'+i],'run');
 const old={sys:{bat:true,gpu:true,apuRun:true,apuBleed:true,packL:true,
  starts:{[i]:{starter:true,lever:false,step:1}}}};
 assert.equal(spool(old.sys.starts[i]).n2,18);
 advanceStarts(old,5);
 assert.ok(fuelGate(old,i));
 advanceStarts(old,1);
 assert.equal(fuelGate(old,i),'');
 old.sys.apuBleed=false;
 assert.ok(leverAction(old,i));
 advanceStarts(old,1);
 assert.equal(old.sys.starts[i].error,'START INTERRUPTED');
}
console.log('Both engines, legacy motoring, plateau gate and pneumatic cutout passed');
