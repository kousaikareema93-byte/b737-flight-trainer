// Independent clean VNAV forecast. Only initial FDR state is available to the predictor.
// No level restrictions, turns, APU load, capture, weather or terminal maneuvers.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=process.argv[2],read=k=>fs.readFileSync(dir+'/'+k,'utf8');
const {A,E}=vm.runInNewContext(read('index.html').match(/const AC = .*?;/)[0]+read('airports.js')+read('physics.js')+';({A:Air,E:EnergyPlan})',
 {planCI:f=>f.office?.costIndex??30,fuelNow:f=>f.motion.fuel});
function forecast(plan,start,end,dt){
 const d={air:true,alt:start.altFt,tas:start.tas,vs:start.vsFpm,fuel:start.fuel,reduceCue:start.reduceFtAGL,accelCue:start.accelFtAGL};
 const model=plan.efb.external?.ratingVersion??'STATIC1';
 assert(['STATIC1','LAB-LAPSE1','LAB-LAPSE2'].includes(model));
 const f={...plan,motion:d},v=f.fmc.v;
 let rpm=start.engines[0].n1,time=0;
 assert(Math.abs(f.loadsheet.zfw+d.fuel-start.kg)<1);
 const approach=(x,y,limit)=>x+A.clamp(y-x,-limit,limit);
 while(d.alt<end){
  assert(time<3600&&d.tas>0);
  const econ=E.schedule(f),a=A.atmosphere(d.alt),speed=A.ias(d.tas,a);
  const target=d.alt<(+v.clbAlt||10000)?(+v.clbIAS||250):econ.climb;
  const drag=A.polar(econ.kg,a.rho,d.tas,0,0,0).drag;
  const mps=d.tas*A.kt;
  const force=drag+econ.kg*(A.g*2000*.3048/60/mps+.065*A.kt*Math.max(0,A.tas(target,a)-d.tas));
  rpm=approach(rpm,Math.min(econ.n1,20+80*force/A.maxThrust(a.rho)),dt*A.spoolRate);
  const net=model==='STATIC1'?A.netThrust(a.rho,rpm):
    model==='LAB-LAPSE1'?A.pilotForce(a,d.tas,rpm):A.scheduledForce(a,d.tas,rpm,d,A.end(f,false).elev);
  const acc=(net-drag)/econ.kg-A.g*d.vs*.3048/60/mps;
  const next=approach(d.vs,A.clamp(2000+60*(speed-target),0,3200),900*dt);
  const h=next>0?Math.min(dt,(end-d.alt)*60/next):dt;
  d.tas+=acc*h/A.kt;
  d.vs=next;d.alt+=h*next/60;
  d.fuel-=2*A.flow(A.netThrust(a.rho,rpm)/2,f)*h/3600;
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
  const apu=seg.slice(1).reduce((s,r,i)=>s+(r.time-seg[i].time)*r.apuKgH/3600,0);
  const measured=[y.time-x.time,x.fuel-y.fuel-apu,y.ias,y.engines[0].n1];
  const estimate=forecast(f,x,y.altFt,.2),fine=forecast(f,x,y.altFt,.1);
  const fmt=v=>v.map(n=>n.toFixed(2)).join(' ');
  console.log(lo,hi,'forecast',fmt(fine),'actual',fmt(measured),'dt sensitivity',fmt(estimate.map((v,i)=>v-fine[i])));
 }
}
