// Independent clean VNAV forecast. Only initial FDR state is available to the predictor.
// No level restrictions, turns, APU load, capture, weather or terminal maneuvers.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=process.argv[2],read=k=>fs.readFileSync(dir+'/'+k,'utf8');
const {A,E}=vm.runInNewContext(read('index.html').match(/const AC = .*?;/)[0]+read('airports.js')+read('physics.js')+';({A:Air,E:EnergyPlan})',
 {planCI:f=>f.office?.costIndex??30,fuelNow:f=>f.motion.fuel});
const issued=read("operations.js").match(/const issuedRating='([^']+)'/)[1];
function forecast(plan,start,end,dt){
 const d={air:true,alt:start.altFt,tas:start.tas,vs:start.vsFpm,fuel:start.fuel,reduceCue:start.reduceFtAGL,accelCue:start.accelFtAGL};
 const model=plan.efb.external?.ratingVersion??'STATIC1';
 const scaled=['LAB-AUTH147','LAB-NET148','LAB-PWR152'].includes(model);
 assert(['STATIC1','LAB-LAPSE1','LAB-LAPSE2'].includes(model)||scaled);
 // A mixed archive otherwise silently applies a different thrust law.
 if(model!=='STATIC1')assert(issued===model||(model==='LAB-LAPSE1'&&issued==='LAB-LAPSE2'),'wrong lab archive');
 const f={...plan,missionStep:9,motion:d},v=f.fmc.v,managed=E.active(f);
 let rpm=start.engines[0].n1,time=0;
 assert(Math.abs(f.loadsheet.zfw+d.fuel-start.kg)<1);
 const approach=(x,y,limit)=>x+A.clamp(y-x,-limit,limit);
 while(d.alt<end){
  assert(time<3600&&d.tas>0);
  const econ=E.schedule(f),a=A.atmosphere(d.alt),speed=A.ias(d.tas,a);
  const target=d.alt<(+v.clbAlt||10000)?(+v.clbIAS||250):managed?econ.climb:270;
  const drag=A.polar(econ.kg,a.rho,d.tas,0,0,0).drag;
  const mps=d.tas*A.kt;
  const force=drag+econ.kg*(A.g*2000*.3048/60/mps+(managed ? .065*A.kt*Math.max(0,A.tas(target,a)-d.tas):0));
  const available=scaled?A.scheduledForce(a,d.tas,100,d,A.end(f,false).elev):A.maxThrust(a.rho);
  rpm=approach(rpm,Math.min(managed?econ.n1:100,20+80*force/available),dt*A.spoolRate);
  const net=model==='STATIC1'?A.netThrust(a.rho,rpm):
    model==='LAB-LAPSE1'?A.pilotForce(a,d.tas,rpm):A.scheduledForce(a,d.tas,rpm,d,A.end(f,false).elev);
  const acc=(net-drag)/econ.kg-A.g*d.vs*.3048/60/mps;
  const next=approach(d.vs,A.clamp(Math.min(2000,econ.powerRate??2000)+60*(speed-target),0,3200),900*dt);
  const h=next>0?Math.min(dt,(end-d.alt)*60/next):dt;
  d.tas+=acc*h/A.kt;
  d.vs=next;d.alt+=h*next/60;
  d.fuel-=2*A.flow(Math.max(1,(["LAB-NET148","LAB-PWR152"].includes(model)?net:A.netThrust(a.rho,rpm))/2),f)*h/3600;
  time+=h;
 }
 return [time,start.fuel-d.fuel,A.ias(d.tas,A.atmosphere(d.alt)),rpm];
}
for(const path of process.argv.slice(3)){
 const b=JSON.parse(fs.readFileSync(path)),f=b.flights[b.active];
 const rec=JSON.parse(fs.readFileSync(path+'.fdr.json'));
 assert(rec.id===f.id);
 const rows=rec.parts.flatMap(p=>p.rows).filter(r=>r.event==='TICK'&&r.stage===10);
 console.log(f.no,'s engine kg exit IAS N1');
 for(const [lo,hi] of [[6000,9500],[9500,12500],[12500,20000],[20000,27000],[27000,32500],[6000,32500]]){
  const seg=rows.filter(x=>x.altFt>=lo&&x.altFt<=hi);
  assert(seg.every(x=>x.ap&&x.at&&x.vert==='VNAV'&&!x.flapAct));
  const x=seg[0],y=seg.at(-1);
  assert(seg.length>1&&x.altFt-lo<100&&hi-y.altFt<100,'incomplete altitude interval');
  // Integrate recorded engine flow even on older exports without an APU channel.
  let integrated=0,apu=0;
  for(let i=1;i<seg.length;i++){
   const r=seg[i],dt=r.time-seg[i-1].time;
   assert(dt>0&&dt<=2,'recording discontinuity '+dt);
   integrated+=r.engines.reduce((sum,e)=>sum+e.ffKgH,0)*dt/3600;
   apu+=dt*r.apuKgH/3600;
  }
  assert(Number.isFinite(integrated));
  const balance=Number.isFinite(apu)?x.fuel-y.fuel-apu:null;
  if(balance!==null)assert(Math.abs(balance-integrated)<2,'check flow vs fuel balance');
  if(lo===6000&&hi===32500)console.log('kg source',balance===null?'integrated FF only':'balance checked against FF',integrated.toFixed(2));
  const measured=[y.time-x.time,balance??integrated,y.ias,y.engines[0].n1];
  const bench=process.env.POWER152_BENCH==='1';
  if(bench)assert(issued==='LAB-PWR152'&&f.efb.external.ratingVersion==='LAB-NET148');
  // Hypothetical input only, never imported or persisted. Keep the source intact.
  const scenario=bench?{...f,efb:{external:{ratingVersion:issued}}}:f;
  const estimate=forecast(scenario,x,y.altFt,.2),fine=forecast(scenario,x,y.altFt,.1);
  const fmt=v=>v.map(n=>n.toFixed(2)).join(' ');
  console.log(lo,hi,bench?'hypothesis':'forecast',fmt(fine),bench?'NET148 recorded':'actual',fmt(measured),'dt sensitivity',fmt(estimate.map((v,i)=>v-fine[i])));
 }
}
