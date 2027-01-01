// Run on isolated copies after engine start, without changing the browser flight.
options => {
 const {airOnly=false}=options??{};
 const sample=()=>structuredClone(f0());
 const advance=(f,n)=>{for(let i=0;i<n;i++)Motion.tick(f,.1)};
 const check=(condition,label)=>{if(!condition)throw Error(label)};
 const before=sample();
 if(labCard(before)){
  const fly=(offset,speed,flaps=5,n=15)=>{
   const f=sample(),d=f.motion;
   f.missionStep=9;f.tq.parkingBrake=false;f.tq.flaps=flaps;
   f.tq.labTrim=f.efb.external.trim+offset;
   Object.assign(d,{time:120,air:true,flapActual:flaps,alt:5000,stick:3,speed,tas:Air.tas(speed,Air.atmosphere(5000))});
   advance(f,n);return d;
  };
  const down=fly(-1,180),neutral=fly(0,180),up=fly(1,180);
  check(up.pitch>neutral.pitch&&neutral.pitch>down.pitch&&up.vs>down.vs,'trim direction');
  if(before.engineeringRun){
   // The pitch moment, not the trim wheel, varies with dynamic pressure.
   const response=v=>fly(1,v,5,1).longitudinal.moment-fly(0,v,5,1).longitudinal.moment;
   check(response(140)>0&&response(180)>response(140),'dynamic pressure moment');
  }else check(fly(1,140).longitudinal.trim<up.longitudinal.trim,'dynamic pressure');
  check(fly(0,180,15).longitudinal.neutral!==neutral.longitudinal.neutral,'flap moment');
 }
 const high=Air.atmosphere(35000),sea=Air.atmosphere(0);
 check(Math.abs(high.p-23842)<100&&Math.abs(sea.rho-1.225)<.001,"ISA");
 check(Math.abs(Air.ias(Air.tas(250,high),high)-250)<.001&&Air.tas(250,high)>410,"pitot");
 const wind=sample();wind.plan.direction=90;wind.plan.wind=20;
 check(Air.wind(wind,90).along===-20&&Air.wind(wind,270).along===20,"wind");
 check(Air.polar(75000,1.225,140,0,5,0).limit<Air.polar(60000,1.225,140,0,5,0).limit,"mass");
 const wrong=sample();wrong.plan.arrival="XX";check(!Air.valid(wrong),"unknown end");
 wrong.plan=structuredClone(before.plan);wrong.plan.wind=-1;check(!Air.valid(wrong),"negative wind");
 wrong.ofp.tod=-1;check(!validDerived(wrong),"invalid profile");
 const unstable=sample();unstable.missionStep=13;unstable.motion.alt=Air.end(unstable).elev+500;
 Assessment.approach(unstable,25);check(unstable.motion.findings.includes("APP ALIGNMENT"),"unstable");
 unstable.motion.cross=.2;unstable.motion.along=unstable.nm+.2;Assessment.touchdown(unstable);check(unstable.motion.miss,"off runway");
 // Same sign error as a direct post-rotation engagement. Test on copies.
 const energy=(mode,altitude,speed)=>{
  const f=sample(),d=f.motion;
  f.fmc.v.desAlt=3000; // Remove the scenario intercept floor for this isolated descent target.
  f.missionStep=9;
  Object.assign(f.mcp,{altitude,ias:250,fdL:true});
  Object.assign(f.tq,{parkingBrake:false,thrust1:100,thrust2:100,flaps:5});
  Object.assign(d,{time:10,air:true,alt:5000,speed,tas:Air.tas(speed,Air.atmosphere(5000)),ap:true,at:true,
    vert:mode,margin:Air.polar(f.loadsheet.zfw+d.fuel,Air.atmosphere(5000).rho,Air.tas(speed,Air.atmosphere(5000)),0,5,0).limit,flapActual:5});
  const eq=Motion.engineering(f)?Air.polar(f.loadsheet.zfw+d.fuel,Air.atmosphere(d.alt).rho,d.tas,0,5,0).equilibriumDeg:0;
  advance(f,1);
  check(d.ap&&d.at&&d.director,'guidance availability');
  return {path:d.director.pitch-eq,vs:d.vs};
 };
 for(const mode of ['VNAV','LVL CHG']){
  check(energy(mode,15000,180).path===0,mode+' accelerate without commanding descent');
  check(energy(mode,15000,255).path>0,mode+' resume climb');
  check(energy(mode,3000,180).path<0,mode+' descent preserved');
  check(energy(mode,15000,95).vs<0,mode+' insufficient lift');
 }
 if(airOnly)return JSON.stringify(f0())===JSON.stringify(before);
 const vs=sample();
 Object.assign(vs.motion,{time:10,air:true,alt:12000,speed:230,tas:270,ap:true,vert:'V/S'});
 Object.assign(vs.mcp,{altitude:16000,vs:-1500});
 advance(vs,1);
 check(vs.motion.vert==='ALT HOLD'&&vs.motion.hold===12000,'reversed V/S');
 vs.mcp.altitude=22000;
 check(Motion.target(vs).alt===12000,'hold latched');
 const corrupt=sample();corrupt.motion.tas=-2;
 check(!Motion.valid(corrupt),'negative TAS');
 const ground=sample();
 ground.tq.thrust1=ground.tq.thrust2=100;
 advance(ground,100);
 check(ground.motion.gs===0,'parking brake');
 const dry=sample();
 dry.motion.time=10;
 dry.motion.fuel=.001;
 advance(dry,3);
 check(!dry.motion.fuel&&dry.sys.eng1==='off'&&!dry.sys.gen1&&dry.motion.ff1===0,'exhaustion');
 check(Motion.warnings(dry).includes('FUEL EMPTY'),'empty caution');
 const lost=sample();
 lost.motion.ap=lost.motion.at=true;
 lost.sys.gen1=lost.sys.gen2=lost.sys.gpu=lost.sys.apuGen=false;
 settle(lost.sys);
 check(lost.sys.irsAligned&&inertial(lost.sys,'L').power==='DC','DC backup');
 lost.sys.bat=false;settle(lost.sys);
 advance(lost,1);
 check(!lost.motion.ap&&!lost.motion.at&&!lost.sys.irsAligned,'AC failure');
 const single=sample();
 single.sys.pumpR=false;single.sys.xfeed=false;
 advance(single,20);
 check(single.motion.ff1>0&&!single.motion.ff2,'feed loss');
 single.sys.xfeed=true;
 advance(single,1);
 check(single.motion.ff2>0,'crossfeed');
 const clean=sample();
 clean.tq.parkingBrake=false;
 clean.tq.flaps=0;
 clean.motion.gs=clean.motion.tas=150;
 const flaps=structuredClone(clean);
 flaps.tq.flaps=30;
 advance(clean,25);advance(flaps,25);
 check(clean.motion.speed>flaps.motion.speed,'flap drag');
 check(flaps.motion.flapActual>0&&flaps.motion.flapActual<30,'in transit');
 const stop=flaps.motion.flapActual;
 flaps.sys.hyd={B:{empty:true}};advance(flaps,10);
 check(flaps.motion.flapActual===stop,'no B pressure');
 const bad=sample();
 bad.motion.alt=-1;
 check(!Motion.valid(bad),'invalid altitude');
 bad.motion.alt=0;bad.motion.rate=999999;
 check(!Motion.valid(bad),'invalid multiplier');
 check(JSON.stringify(f0())===JSON.stringify(before),'isolation');
 return true;
}
