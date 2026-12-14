// Local, still-air point mass exercise. See DYNAMICS.md for units and assumptions.
const Motion=(()=>{
 const rates=[1,2,4,8,16,32,64,256,1024];
 const rad=Math.PI/180, knot=1852/3600, g=9.80665, ft=.3048;
 const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
 const wrap=x=>(x%360+360)%360;
 const delta=(target,current)=>wrap(target-current+180)-180;
 const approach=(x,y,step)=>x+clip(y-x,-step,step);
 const lateral=['ROLL','HDG SEL','LNAV'],vertical=['PITCH','ALT HOLD','V/S','VNAV'];
 function initial(f){
  const course=f.fmc?.v?.rwy==='27'?270:90;
  return {v:1,time:0,speed:0,alt:0,vs:0,heading:course,course,along:0,cross:0,
   bank:0,pitch:0,stick:0,roll:0,brake:false,air:false,n1:0,n2:0,ff1:0,ff2:0,
   fuel:f.ofp.block,burn:0,ap:false,at:false,lat:'ROLL',vert:'PITCH',hold:0,
   peak:0,level:0,taxi:0,touch:false,impact:0,miss:false,leg:0,
   events:[],radio:0,requested:false,errors:0,issue:'',rate:1};
 }
 function valid(f){
  const d=f.motion;
  if(!d||d.v!==1||!lateral.includes(d.lat)||!vertical.includes(d.vert))return false;
  const defaults=initial(f);
  if(!f.sys||!f.fmc?.v||!f.mcp||!f.tq||!Array.isArray(d.events)||
     d.events.length>32||!d.events.every(a=>typeof a==='string'&&a.length<150))return false;
  return Object.keys(defaults).every(k=>typeof d[k]===typeof defaults[k]&&
   (typeof d[k]!=='number'||Number.isFinite(d[k])&&Math.abs(d[k])<1e9))&&
   rates.includes(d.rate)&&d.speed>=0&&d.speed<=500&&d.alt>=0&&d.alt<=45000&&
   d.fuel>=0&&d.burn>=0&&Math.abs(d.fuel+d.burn-f.ofp?.block)<.02&&
   Math.abs(d.stick)<=15&&Math.abs(d.roll)<=30&&d.n1>=0&&d.n1<=100&&d.n2>=0&&d.n2<=100&&Number.isInteger(d.leg)&&d.leg>=0&&d.leg<=5&&
   Number.isInteger(d.radio)&&d.radio>=0&&d.radio<=10&&[90,270].includes(d.course);
 }
 function target(f){
  const d=f.motion,m=mcpState(f),v=f.fmc.v;
  const descent=m.altitude<d.alt-5;
  let alt=m.altitude,ias=m.ias;
  if(d.ap&&d.vert==='VNAV'){
   alt=descent?Math.max(alt,+v.desAlt||0):Math.min(alt,+v.crzFL*100);
   if(descent)ias=+v.desIAS||ias;
   else if(d.alt<(+v.clbAlt||+v.crzFL*100)-10)ias=+v.clbIAS||ias;
  }
  return {alt:d.vert==='ALT HOLD'?d.hold:alt,ias:clip(ias,100,399)};
 }
 function navReady(f){return f.sys?.irsAligned&&f.fmc?.rte&&f.fmc.pos}
 function disconnect(d){
  d.ap=false; d.at=false; d.lat='ROLL';d.vert='PITCH';
 }
 function sync(f){
  const d=f.motion,s=f.sys||sysDefault();
  if(!d)return;
  if(!d.time){d.fuel=f.ofp.block;d.course=d.heading=f.fmc?.v?.rwy==='27'?270:90}
  if(!busPower(s)){disconnect(d);return}
  if(!navReady(f)&&d.lat==='LNAV')d.lat='ROLL';
  if(!f.fmc?.perf&&d.vert==='VNAV')d.vert='PITCH';
  if(![1,2].some(i=>s['eng'+i]==='run'&&fuelFeed(s,String(i)))||d.fuel<=0)d.at=false;
  if(d.ap&&!s.irsAligned)disconnect(d);
 }
 function select(f,k){
  const d=f.motion,s=f.sys||sysDefault(),m=mcpState(f);
  if(!busPower(s))return 'AC BUS OFF';
  if(k==='CMD'){
   if(d.ap){d.ap=false;d.lat='ROLL';d.vert='PITCH';return}
   if(!d.air||!s.irsAligned)return 'CMD • AIRBORNE + IRS REQUIRED';
   d.ap=true;
  }else if(k==='A/T'){
   if(!d.at&&!(d.fuel>0&&[1,2].some(n=>s['eng'+n]==='run'&&fuelFeed(s,String(n)))))return 'A/T • NO POWERED ENGINE';
   d.at=!d.at;
  }else if(lateral.includes(k)){
   if(k==='LNAV'&&!navReady(f))return 'LNAV • RTE / IRS REQUIRED';
   d.lat=d.lat===k?'ROLL':k;
  }else if(vertical.includes(k)){
   if(k==='VNAV'&&(!f.fmc.perf||!+f.fmc.v.crzFL))return 'VNAV • PERF INIT REQUIRED';
   if(k==='V/S'&&(!m.vs||Math.sign(m.vs)!==Math.sign(m.altitude-d.alt)))return 'V/S • CHECK SIGN AND ALTITUDE';
   if(k==='ALT HOLD'){
    if(!d.air)return 'ALT HOLD • AIRBORNE ONLY';
    d.hold=d.alt;
   }
   d.vert=k;
  }else return 'INVALID MODE';
 }
 function record(d,message){
  d.events.push(Math.floor(d.time)+' s • '+message);
  if(d.events.length>32)d.events.shift();
 }
 function warnings(f){
  const d=f.motion,s=f.sys||sysDefault(),q=tqState(f),a=[];
  if(!busPower(s))a.push('AC BUS OFF');
  if(d.fuel<=0)a.push('FUEL EMPTY');
  else if(d.fuel<f.ofp.reserve)a.push('BELOW OFP RESERVE');
  if(d.air&&!s.irsAligned)a.push('IRS LOST');
  if(d.air&&q.parkingBrake)a.push('PARK BRAKE IN FLIGHT');
  if(d.air&&d.speed<115)a.push('LOW SPEED');
  if(d.air&&Math.abs(d.cross)>3)a.push('OFF ROUTE');
  if(d.air&&d.alt<1000&&d.vs< -1200)a.push('SINK RATE');
  if(!d.air&&f.missionStep===7&&d.speed>30)a.push('TAXI SPEED');
  if(d.miss)a.push('OUTSIDE ARRIVAL ZONE');
  if(d.impact>900)a.push('HARD TOUCHDOWN');
  for(const n of [1,2])if(s['eng'+n]==='run'&&!fuelFeed(s,String(n)))a.push('ENG '+n+' NO FEED');
  return a;
 }
 function tick(f,h){
  const d=f.motion,s=f.sys,m=mcpState(f),q=tqState(f);
  sync(f);
  const t=target(f),mass=f.loadsheet.zfw+d.fuel;
  const ang=delta(d.heading,d.course)*rad;
  const drag=(.16+.000009*d.speed**2+.009*q.flaps+
   (q.speedBrake==='UP'?1.2:q.speedBrake==='FLIGHT DETENT'?.65:0))*65000/mass;
  const gravity=g*d.vs*ft/60/Math.max(30,d.speed*knot);
  const demand=clip((drag+gravity+(t.ias-d.speed)*.06)/3.2*mass/65000,0,1);
  let net=0;
  for(const i of [1,2]){
   const run=s['eng'+i]==='run'&&d.fuel>0&&fuelFeed(s,String(i));
   const lever=d.at?demand:q['thrust'+i]/100;
   const n='n'+i;
   d[n]=approach(d[n],run?20+80*lever:0,h*18);
   const power=run?clip((d[n]-20)/80,0,1):0;
   net+=power*1.6*65000/mass;
   d['ff'+i]=run?230+950*power:0;
  }
  const used=Math.min(d.fuel,(d.ff1+d.ff2)*h/3600);
  d.fuel-=used;d.burn+=used;
  if(d.fuel<=0){
   s.eng1=s.eng2='off';s.gen1=s.gen2=s.apuRun=false;s.apuSelector='OFF';d.at=false;d.ff1=d.ff2=0;
   settle(s);sync(f);
  }
  const braking=!d.air&&(q.parkingBrake||d.brake);
  d.speed=clip(d.speed+(net-drag-gravity-(braking?5:0))*h/knot,0,500);
  let bank=d.roll, pitch=d.stick;
  if(d.air&&d.ap){
   if(d.lat!=='ROLL'){
    const wanted=d.lat==='LNAV'?d.course-clip(Math.atan2(d.cross,Math.max(2,d.speed/60))/rad,-45,45):m.heading;
    bank=clip(delta(wanted,d.heading)*1.3,-25,25);
   }
   if(d.vert!=='PITCH'){
    const err=t.alt-d.alt;
    let cmd=d.vert==='V/S'?m.vs:Math.sign(err)*1800;
    if(cmd*err<0)cmd=0;
    if(t.alt>0)cmd=clip(cmd,-Math.abs(err)*6,Math.abs(err)*6);
    if(Math.abs(err)<4&&d.vert!=='ALT HOLD'&&t.alt>0){
     d.hold=t.alt;d.vert='ALT HOLD';
    }
    pitch=Math.asin(clip(cmd*ft/60/Math.max(30,d.speed*knot),-.26,.26))/rad;
   }
  }
  d.bank=approach(d.bank,d.air?bank:0,12*h);
  d.pitch=approach(d.pitch,pitch,5*h);
  const turn=d.air?g*Math.tan(d.bank*rad)/Math.max(30,d.speed*knot)/rad:clip(d.roll,-15,15)*Math.min(1,d.speed/15);
  d.heading=wrap(d.heading+turn*h);
  const distance=d.speed*h/3600;
  d.along+=distance*Math.cos(ang);d.cross+=distance*Math.sin(ang);
  if(!d.air&&d.speed<=30&&f.missionStep===7)d.taxi+=distance;
  if(!d.air&&d.speed>=Math.max(110,150-q.flaps*1.4)&&d.pitch>2&&!braking){
   record(d,'AIR • '+Math.round(d.speed)+' KT');
   d.air=true;d.touch=false;d.miss=false;
  }
  if(d.air){
   const sink=Math.max(0,115-d.speed)*55;
   const verticalSpeed=d.speed*knot*Math.sin(d.pitch*rad)*60/ft-sink;
   d.vs=approach(d.vs,clip(verticalSpeed,-6000,6000),h*900);
   d.alt=clip(d.alt+d.vs*h/60,0,45000);
   if(d.alt>=45000)d.vs=Math.min(d.vs,0);
   d.peak=Math.max(d.peak,d.alt);
   if(f.missionStep===10)d.level=Math.abs(d.alt-m.altitude)<100&&Math.abs(d.vs)<150?d.level+h:0;
   if(d.alt===0&&d.vs<=0){
    d.air=false;d.impact=-d.vs;d.vs=0;d.stick=d.roll=0;
    d.touch=f.missionStep===13&&Math.hypot(f.nm-d.along,d.cross)<=5;
    d.miss=!d.touch;disconnect(d);
    record(d,(d.touch?'TOUCHDOWN':'MISSED ZONE')+' • '+Math.round(d.impact)+' FPM');
   }
  }
  while(d.leg<5&&d.along>=f.nm*(d.leg+1)/5&&Math.abs(d.cross)<=3)d.leg++;
  d.time+=h;
 }
 return {record,rates,initial,valid,select,sync,target,warnings,tick};
})();
