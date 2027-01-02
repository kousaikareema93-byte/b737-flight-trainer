// Local, wind-aware point mass exercise. See ENGINEERING.md for units and assumptions.
const Motion=(()=>{
 const engineering=f=>f.engineeringRun===true||f.motion?.forceModel===1||(/^R/.test(f.id)&&typeof location!=='undefined'&&new URLSearchParams(location.search).get('engineering')==='1');
 const gamma=d=>Math.asin(clip(d.vs*ft/60/Math.max(.1,d.tas*knot),-1,1));
 // SIM-only total deceleration targets (m/s²). Legacy AUTO STOP used 2.5.
 const autoRates=Object.freeze({'1':1.25,'2':1.75,'3':2.5,'MAX AUTO':3.5});
 const autoSetting=d=>d.autoLevel??(d.autoStop?'3':'OFF');
 const rates=[1,2,4,8,16,32,64,256,1024];
 const rad=Math.PI/180, knot=1852/3600, g=9.80665, ft=.3048;
 const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
 const wrap=x=>(x%360+360)%360;
 const delta=(target,current)=>wrap(target-current+180)-180;
 const approach=(x,y,step)=>x+clip(y-x,-step,step);
 const lateral=['ROLL','HDG SEL','LNAV','LOC'],vertical=['PITCH','ALT HOLD','V/S','VNAV','LVL CHG','G/S'];
 function initial(f){
  const course=f.plan?.version===3?Air.end(f,false).heading:f.fmc?.v?.rwy==='27'?270:90;
  return {v:1,time:0,speed:0,alt:0,vs:0,heading:course,course,along:0,cross:0,
   bank:0,pitch:0,stick:0,roll:0,brake:false,air:false,n1:0,n2:0,ff1:0,ff2:0,
   flapActual:f.tq?.flaps||0,fuel:f.ofp.block,burn:0,ap:false,at:false,lat:'ROLL',vert:'PITCH',hold:0,
   peak:0,level:0,taxi:0,touch:false,impact:0,miss:false,leg:0,
   events:[],radio:0,requested:false,errors:0,issue:'',rate:1};
 }
 function valid(f){
  const d=f.motion;
  if(!d||(d.channel&&!['A','B'].includes(d.channel))||d.v!==1||!lateral.includes(d.lat)||!vertical.includes(d.vert))return false;
  if('forceModel' in d&&(d.forceModel!==1||(!/^R/.test(f.id)&&f.engineeringRun!==true)))return false;
  if(d.clearanceHistory!==undefined&&(!Array.isArray(d.clearanceHistory)||d.clearanceHistory.length>100||d.clearanceHistory.some(a=>!a||!Number.isInteger(a.index)||a.index<0||a.index>=10||!['text','station','answer'].every(key=>typeof a[key]==='string'&&a[key].length<=250))))return false;
  if(['toeL','toeR','rudder','tiller'].some(k=>k in d&&(!Number.isFinite(d[k])||d[k]<(k.startsWith('toe')?0:-100)||d[k]>100)))return false;
  if(d.autoLevel!==undefined&&(typeof d.autoLevel!=='string'||!Object.hasOwn(autoRates,d.autoLevel)))return false;
  if(d.inbound!==undefined&&!TaxiIn.valid(d.inbound))return false;
  if(d.tug&&(('startOK' in d.tug&&typeof d.tug.startOK!=='boolean')||!['approval','attached','moving','stopped','clear'].includes(d.tug.state)||!Number.isInteger(d.tug.m)||d.tug.m<0||d.tug.m>30))return false;
  if(d.rollCalls!==undefined&&(!Array.isArray(d.rollCalls)||d.rollCalls.length>4||d.rollCalls.some(k=>!['80 KNOTS','V1','ROTATE','V2'].includes(k))))return false;
  if(['taxiOffset','taxiAlong','runwayMetres'].some(k=>k in d&&!Number.isFinite(d[k])))return false;
  if(['taxiViolation','atHold','rollVerified'].some(k=>k in d&&typeof d[k]!=='boolean'))return false;
  if(d.cabin&&!['alt','rate','valve','diff'].every(k=>Number.isFinite(d.cabin[k])))return false;
  if(d.gearSel!==undefined&&!['UP','OFF','DOWN'].includes(d.gearSel))return false;
  if(d.gearTravel!==undefined&&(!Number.isFinite(d.gearTravel)||d.gearTravel<0||d.gearTravel>1))return false;
  if(d.dr!==undefined&&(!Array.isArray(d.dr)||d.dr.length!==2||!d.dr.every(Number.isFinite)||Math.abs(d.dr[0])>90||Math.abs(d.dr[1])>180||!Number.isFinite(d.trackT)))return false;
  if(d.geoDeparture&&(!d.initialClear||!departure(f)))return false;
  if(d.geoTurn&&!d.geoDeparture)return false;
  if(d.vector!==undefined&&(!d.vector||!d.geoTurn||f.missionStep!==10||d.radio!==6||
     !['issue','active','return'].includes(d.vector.phase)||!['left','right'].includes(d.vector.side)||
     !Number.isInteger(d.vector.heading)||d.vector.heading<0||d.vector.heading>359))return false;
  if(d.geo29!==undefined&&(typeof d.geo29!=="boolean"||d.geo29&&(!d.useImport||!Fields[f.dep]||!Fields[f.arr])))return false;
  if(d.gaFlow!==undefined){
   const g=d.gaFlow;
   if(!g||!Number.isInteger(g.step)||g.step<0||g.step>7||g.done!==(g.step===7)||
      typeof g.positive!=='boolean'||typeof g.level!=='boolean'||![g.alt,g.accel,g.startAlt].every(Number.isFinite)||![30,40].includes(g.final))return false;
  }
  if(('reduceCue' in d||'accelCue' in d||'cueStep' in d)&&
     (!Number.isInteger(d.reduceCue)||!Number.isInteger(d.accelCue)||d.reduceCue<=50||d.reduceCue>=d.accelCue||
      !d.initialClear||d.accelCue>=d.initialClear||![undefined,1,2].includes(d.cueStep)))return false;
  if(['redAFE','accAFE','eoCue','stepAFE'].some(k=>k in d)&&
     (![d.redAFE,d.accAFE,d.eoCue].every(n=>Number.isInteger(n)&&n>=400&&n<=9999)||
      d.redAFE<800||d.redAFE>d.accAFE||![undefined,1,2].includes(d.stepAFE)))return false;
  if(d.initialClear!=null&&(!Number.isInteger(d.initialClear)||d.initialClear<=0||d.initialClear>=45000))return false;
  if(['geoDeparture','geoTurn','manualClb','ltoGround','initialReached','alphaLong','alphaStop','rto','rtoArmed','rtoActive','atArm','takeoffPower','speedInt','spdDescent','autoStop','reverse','revDecay'].some(k=>k in d&&typeof d[k]!=='boolean'))return false;
  if('vnavLevel' in d&&(!Number.isFinite(d.vnavLevel)||d.vnavLevel<0||d.vnavLevel>42000))return false;
  if(d.useImport!==undefined&&typeof d.useImport!=='boolean')return false;
  if(d.navHistory!==undefined&&(!Array.isArray(d.navHistory)||d.navHistory.length>400||
     !d.navHistory.every(e=>typeof e==='string'&&e.length<150)))return false;
  if(d.fixIndex!==undefined&&(!Number.isInteger(d.fixIndex)||d.fixIndex<0||d.fixIndex>401))return false;
  if(d.longitudinal&&!['cg','neutral','trim','elevator','moment','rate'].every(k=>Number.isFinite(d.longitudinal[k])||(d.forceModel===1&&['cg','neutral'].includes(k)&&d.longitudinal[k]===null)))return false;
  if(d.director&&(!Number.isFinite(d.director.pitch)||!Number.isFinite(d.director.bank)))return false;
  if(d.arrStep!=null&&(![0,1,2].includes(d.arrStep)||![-1,1].includes(d.arrSide)||!d.geoDeparture||d.useImport))return false;
  const defaults=initial(f);
  if(!f.sys||!f.fmc?.v||!f.mcp||!f.tq||!Array.isArray(d.events)||
     d.events.length>32||!d.events.every(a=>typeof a==='string'&&(a.length<150||
      // Historical Android exports include the complete parking power prompt.
      (/^\d{1,9} s • RUN REJECT • /.test(a)&&a.slice(a.indexOf(' s •'))===' s • RUN REJECT • '+TaxiIn.powerAdvice)||
      (a.length<=290&&/^\d+ s • Tower • /.test(a)&&d.clearanceHistory?.some(c=>c.station==='Tower'&&a.split(' s • Tower • ').slice(1).join(' s • Tower • ')===c.answer)))))return false;
  return Object.keys(defaults).filter(k=>k!=='flapActual'||k in d).every(k=>typeof d[k]===typeof defaults[k]&&
   (typeof d[k]!=='number'||Number.isFinite(d[k])&&Math.abs(d[k])<1e9))&&
   rates.includes(d.rate)&&d.speed>=0&&d.speed<=650&&d.alt>=0&&d.alt<=45000&&
   d.fuel>=0&&d.burn>=0&&Math.abs(d.fuel+d.burn-f.ofp?.block)<.02&&
   Math.abs(d.stick)<=15&&Math.abs(d.roll)<=30&&d.n1>=0&&d.n1<=100&&d.n2>=0&&d.n2<=100&&Number.isInteger(d.leg)&&d.leg>=0&&d.leg<=5&&
   Number.isInteger(d.radio)&&d.radio>=0&&d.radio<=10&&d.course>=0&&d.course<=360&&Assessment.valid(d);
 }
 // Reachability intervals propagated backwards from each crossing.
 // Rates are the simulator's nominal guide commands, not aircraft limits.
 const speedGain=.065; // simulated A/T speed feedback (1/s)
 // SIM-only, airport reference point as threshold proxy. No published fixes.
 function pointAt([lat,lon],bearing,nm){
  const a=lat*rad,t=bearing*rad,l=nm/3440.065;
  const b=Math.asin(Math.sin(a)*Math.cos(l)+Math.cos(a)*Math.sin(l)*Math.cos(t));
  return [b/rad,wrap(lon+Math.atan2(Math.sin(t)*Math.sin(l)*Math.cos(a),Math.cos(l)-Math.sin(a)*Math.sin(b))/rad+180)-180];
 }
 function arrivalPlan(f){
  const d=f.motion;
  if(!d?.air||!d.dr||!departure(f)||!f.plan||d.ga)return null;
  const end=Fields[f.arr].coords,hdg=Air.end(f).heading;
  const join=pointAt(end,hdg+180,22);
  const line=sphereLeg(join,end,d.dr);
  const side=d.arrSide??(Math.abs(line.cross)>4?Math.sign(line.cross):Math.sign(Math.sin((d.heading-hdg)*rad))||1);
  const inbound=sphereLeg(join,end,join).bearing;
  const base=pointAt(join,inbound+side*90,16);
  const step=d.arrStep??0;
  const leg=step===0?sphereLeg(d.dr,base,d.dr):step===1?sphereLeg(base,join,d.dr):line;
  const remaining=step===0?leg.dist+38:step===1?leg.dist+22:line.remaining;
  const next=step===0?sphereLeg(base,join,base).bearing:inbound;
  const radius=(d.gs*knot)**2/(g*Math.tan(25*rad))/1852;
  const lead=clip(radius*Math.tan(Math.min(120,Math.abs(delta(next,leg.tangent)))*rad/2),.35,5);
  return {side,step,leg,line,remaining,lead,base,join,name:['SIM BASE','SIM JOIN','SIM FINAL'][step]};
 }
 function activeArrival(f){
  return f.motion?.arrStep!=null?arrivalPlan(f):null;
 }
 function startArrival(f){
  const d=f.motion,p=arrivalPlan(f);
  if(!p||d.radio!==7||f.missionStep!==11||d.arrStep!=null)return false;
  d.arrStep=0;d.arrSide=p.side;
  record(d,'ATC SIM VECTOR • BASE → JOIN → RWY '+f.plan.arrival);
  return true;
 }
 function arrivalFrame(f){
  const d=f.motion;
  let p=arrivalPlan(f);
  if(!p||d.arrStep==null)return false;
  if(p.step<2&&p.leg.dist<=p.lead){
   d.arrStep++;
   p=arrivalPlan(f);
   record(d,p.name+' • RWY '+f.plan.arrival);
  }
  d.along=f.nm-p.remaining;
  d.cross=p.step===2?p.line.cross:p.step===1?p.leg.cross:0;
  d.course=p.step===2?p.line.tangent:p.leg.bearing;
  return true;
 }
 function tod(f){
  const d=f.motion,planned=f.ofp.tod;
  if(!d||![10,11].includes(f.missionStep)||!d.air||!d.dr||!f.plan||!departure(f))return planned;
  if(d.arrStep!=null)return planned;
  const p=arrivalPlan(f);
  if(!p)return planned;
  // Distance to level capture plus a turn and idle deceleration budget.
  const gate=Air.atmosphere(f.ofp.intercept||3000),mass=f.loadsheet.zfw+d.fuel;
  const u=Air.tas(+f.fmc.v.desIAS||d.speed,gate),v=Air.tas(175,gate);
  const drag=Air.polar(mass,gate.rho,(u+v)/2,0,0,0).drag/mass;
  const slow=Math.max(0,(u*u-v*v)*knot*knot/(2*drag*1852));
  const extra=p.remaining-(f.nm-d.along);
  return Math.min(planned,planned+extra-22-slow-2*p.lead);
 }
 function profile(f){
  const d=f.motion,limits=d.geo29?f.fmc?.geoLimits:f.fmc?.limits;
  if(!limits||!Object.keys(limits).length||d.ga||d.useImport&&!d.geo29||!d.air||!(d.gs>0))return null;
  const gates=[];
  const c=d.geo29?routeCue(f):null;
  if(d.geo29&&!c)return {issue:'CHECK ROUTE'};
  // Forecast subsequent legs at current TAS in the current wind field.
  // First leg retains measured closure, including cross-track recovery.
  let elapsed=0;
  for(let i=c?c.next:d.leg;i<(c?c.list.length-1:4);i++){
   if(c&&i>c.next){
    const a=c.list[i-1].pos,b=c.list[i].pos;
    const leg=sphereLeg(a,b,a),w=Air.flightWind(f,leg.bearing);
    const speed=d.tas>0?d.tas:d.gs;
    const gs=Math.sqrt(Math.max(0,speed**2-w.cross**2))+w.along;
    if(Math.abs(w.cross)>=speed||gs<=.01)return {issue:c.list[i].name+' WIND / NO CLOSURE'};
    elapsed+=leg.length/gs*60;
   }
   if(!limits[i])continue;
   const l=legLimit(limits[i],f.fmc.v.crzFL),name=c?c.list[i].name:DWPS[i];
   const bearing=c?c.geo.bearing:d.course;
   const closure=d.gs*Math.cos(delta(d.trackT??bearing,bearing)*rad);
   if(closure<=0.01)return {issue:name+' NOT CLOSING'};
   const min=c?(c.dist/closure+elapsed/60)*60:(f.nm*(i+1)/5-d.along)*60/closure;
   if(!l||min<=0)return {issue:name+' CHECK LEG'};
   gates.push({name,min,raw:limits[i],lo:l.type==='B'?-Infinity:l.feet,hi:l.type==='A'?Infinity:l.upper??l.feet,speed:l.speed});
  }
  if(!gates.length)return null;
  for(let i=gates.length-2;i>=0;i--){
   const a=gates[i],b=gates[i+1],dt=b.min-a.min;
   a.lo=Math.max(a.lo,b.lo-2000*dt);
   a.hi=Math.min(a.hi,b.hi+1800*dt);
   if(a.lo>a.hi)return {issue:a.name+'/'+b.name+' RATE CONFLICT'};
  }
  const g=gates[0],m=clip(mcpState(f).altitude,0,Number(f.fmc.v.crzFL)*100);
  const lo=Math.max(g.lo,Math.min(m,d.alt)),hi=Math.min(g.hi,Math.max(m,d.alt));
  if(lo>hi)return {issue:g.name+' MCP LIMIT',gates,speed:g.speed};
  const required=(clip(d.alt,lo,hi)-d.alt)/g.min;
  if(required>2000.01||required< -1800.01)return {issue:g.name+' RATE '+Math.round(required)+' FPM'};
  // A one-sided restriction need not reach the MCP altitude at the fix.
  const alt=clip(clip(m,d.alt-1800*g.min,d.alt+2000*g.min),lo,hi),vs=(alt-d.alt)/g.min;
  // Descent look-ahead: three nominal controller time constants.
  // This is a target preview, not proof of deceleration capability.
  let speed=g.speed,speedFix=g.name;
  if(m<d.alt)for(const gate of gates.slice(1)){
   if(gate.min*60>3/speedGain)break;
   if(gate.speed&&(!speed||gate.speed<speed)){speed=gate.speed;speedFix=gate.name}
  }
  // A selected stop inside the feasible window can be reached before
  // the fix. Keep mandatory AT crossings and the upper boundary on path.
  const mcpStop=f.missionStep===9&&m<Number(f.fmc.v.crzFL)*100&&
   m>=d.alt-4&&m<g.hi&&m>=g.lo;
  return {alt:mcpStop?m:alt,vs:mcpStop?null:vs,mcpStop,min:g.min,name:g.name,speed,speedFix,gates};
 }
 function resetIntervention(d){
  delete d.speedInt;delete d.vnavLevel;delete d.spdDescent;
 }
 // SIM NG, VNAV ALT option. Derive cruise from capture, not checklist advancement.
 // Training scenario: clearance is a separate interlock from the FMC path.
 function descentRelease(f){
  const d=f.motion;
  if(!d?.air||!d.ap||d.vert!=='VNAV'||d.ga||!f.plan||
     d.vnavLevel!==Number(f.fmc.v.crzFL)*100||!Number.isFinite(f.ofp.tod))return null;
  const toGo=d.arrStep!=null?0:tod(f)-d.along,mcp=mcpState(f).altitude;
  const ack=d.radio===7,lower=mcp<d.vnavLevel;
  const floor=f.ofp.intercept||3000;
  return {toGo,mcp,ack,lower,floor,ready:ack&&lower&&mcp>=floor&&toGo<=0};
 }
 function cruisePreselect(f){
  if(!f.motion||f.missionStep!==10)return false;
  const r=descentRelease(f);
  return !!r&&r.lower&&r.mcp>=(f.ofp.intercept||3000)&&f.motion.vnavLevel===f.ofp.fl*100;
 }
 function phase(f){
  const d=f.motion,crz=Number(f.fmc?.v?.crzFL)*100;
  if(!d?.air)return 'GND';
  if(d.ga)return 'GA';
  if(d.touch||f.missionStep>=12)return 'APP';
  if(crz>0&&(d.vnavLevel===crz||Math.abs(d.alt-crz)<4&&Math.abs(d.vs)<150))return 'CRZ';
  return d.peak>=crz-50&&d.alt<crz-50||d.vs< -150?'DES':'CLB';
 }
 function idleRate(f,ias){
  const d=f.motion;
  const mass=f.loadsheet.zfw+d.fuel,a=Air.atmosphere(d.alt);
  const tas=Air.tas(ias,a),slope=(tas-Air.tas(ias,Air.atmosphere(d.alt-1)))*knot/ft;
  const gradient=g/Math.max(30,d.tas*knot)+slope;
  return (-flightPolar(f,mass,a).drag/mass+(d.tas-tas)*knot*speedGain)/gradient*60/ft;
 }
 // Local-axis training intercept, not an AIRAC constraint. Reserve distance for
 // the existing 9.6 NM final, speed-loop settling and altitude capture.
 function descentPlan(f,alt,ias){
  const d=f.motion;
  if(!d.air||!f.plan||d.ga||d.app||(d.speedInt&&d.arrStep==null)||d.radio!==7||
     !(d.gs>0&&alt<d.alt&&alt===(f.ofp.intercept||3000)))return null;
  const remaining=f.nm-d.along,closure=Math.max(0,d.gs*Math.cos(delta(d.trackT??d.heading,d.course)*rad));
  if(!closure)return null;
  // Existing SIM approach check (9.6 NM / 175 kt). Allow space for
  // clean level idle deceleration using midpoint drag, still air estimate.
  const gate=Air.atmosphere(alt),kg=f.loadsheet.zfw+d.fuel;
  const u=Air.tas(ias,gate),v=Air.tas(Math.min(ias,175),gate);
  const decel=Air.polar(kg,gate.rho,(u+v)/2,0,0,0).drag/kg;
  const slowNm=(u*u-v*v)*knot*knot/(2*decel*1852);
  const reserve=(d.arrStep!=null?22:9.6)+slowNm+closure*(3/speedGain+3*60/6)/3600;
  const minutes=(remaining-reserve)*60/closure;
  const need=minutes>0?(alt-d.alt)/minutes:null;
  const idle=idleRate(f,ias);
  const vs=Math.min(0,Math.max(need??idle,idle));
  return {remaining,reserve,need,vs,idle,drag:need===null||need<idle};
 }
 function flapCue(f){
  const d=f.motion,sel=f.tq.flaps;
  if(!d.eoCue||!sel||!d.air||f.missionStep!==9||d.ga)return '';
  if(d.alt-Fields[f.dep].elev<accelerationHeight(f))return 'SIM · WAIT ACCEL HT';
  if(d.flapActual!==sel)return 'SIM · FLAPS TRANSIT';
  if(!hydraulic(f.sys,'B').press)return 'SIM · CHECK HYD B';
  const next=({25:15,15:5,10:5,5:1,1:0})[sel];
  if(next===undefined)return 'SIM · CHECK FLAPS';
  const first=sel===+f.fmc.v.flaps&&sel!==1;
  const min=first?+f.fmc.v.v2+15:Arrival.speeds(f,40).ref+({15:20,5:30,1:50})[sel];
  if(!Number.isFinite(min))return 'SIM · CHECK SPEED DATA';
  return 'SIM · '+(first?'V2 + 15':'EST F'+sel)+' · '+min+' KT · '+
   (d.speed>=min&&d.vs>0&&d.speedRising?'REVIEW FLAPS '+(next||'UP'):'WAIT IAS ↑ / CLIMB');
 }
 function accelerationHeight(f){
  const d=f.motion;
  return d.eoCue&&[1,2].filter(i=>powered(f.sys,d,i)).length===1?d.eoCue:(d.accAFE??d.accelCue);
 }
 function target(f,previewRelease=false){
  const d=f.motion,m=mcpState(f),v=f.fmc.v;
  const econ=EnergyPlan.active(f)&&f.missionStep>=9&&f.missionStep<=11&&!d.ga?EnergyPlan.schedule(f):null;
  const coupled=d.ap&&d.vert==='VNAV',level=coupled&&!previewRelease&&Number.isFinite(d.vnavLevel);
  const final=!level&&f.missionStep===13&&!d.ga&&m.altitude<=Air.end(f).elev;
  let alt=m.altitude,ias=m.ias,restricted=false;
  const fdClimb=!d.ap&&d.air&&(m.fdL||m.fdR)&&f.missionStep===9&&!d.ga&&d.vert==='VNAV';
  if(coupled||fdClimb){
   if(d.ga){alt=f.ofp.intercept||3000;ias=165}
   else if(final){alt=Air.end(f).elev;ias=m.ias}
   else if(alt<d.alt-5&&!(level&&d.vnavLevel===+v.crzFL*100)){
    alt=Math.max(alt,+v.desAlt||0);
    ias=+v.desIAS||econ?.descent||ias;
   }else{
    alt=Math.min(alt,+v.crzFL*100,f.plan?f.ofp.fl*100:42000);
    ias=d.alt<(+v.clbAlt||10000)?+v.clbIAS||250:econ?.climb||270;
    if((econ||+v.crzMach)&&phase(f)==='CRZ')ias=399;
    if(econ&&d.alt-(d.eoCue?Fields[f.dep].elev:Air.end(f,false).elev)<accelerationHeight(f)&&f.efb?.external?.v2)ias=Math.min(ias,+f.efb.external.v2+15);
    if(fdClimb&&!econ)ias=m.ias;
    if(d.eoCue&&d.alt<10000)ias=Math.min(ias,250);
   }
  }
  // A legacy initial clearance is not permission to accelerate to CLB IAS.
  if(f.missionStep===9&&d.radio===4&&d.initialClear&&!d.ga&&!(d.accAFE??d.accelCue)&&
     (coupled||fdClimb)&&m.altitude===d.initialClear)ias=Math.min(ias,m.ias);
  let legSpeed=0;
  if(coupled&&d.lat==='LNAV'&&!d.ga&&!d.useImport&&!d.geo29&&!final){
   const limit=legLimit(f.fmc.limits?.[d.leg]||'',v.crzFL);
   if(limit){
    const original=alt;
    legSpeed=limit.speed;
    if(legSpeed)ias=Math.min(ias,legSpeed);
    if(alt>d.alt&&limit.type!=='A')alt=Math.min(alt,Math.max(d.alt,limit.upper??limit.feet));
    if(alt<d.alt&&limit.type!=='B')alt=Math.max(alt,Math.min(d.alt,limit.feet));
    restricted=alt!==original;
   }
  }
  if(econ&&f.missionStep===10&&d.ap&&d.vert==='ALT HOLD'&&d.econCapture)ias=399;
  if(econ&&coupled&&d.alt<10000)ias=Math.min(250,ias);
  if(d.ga&&d.gaFlow&&d.ap&&d.at&&['VNAV','ALT HOLD'].includes(d.vert)){
   const minimum=Math.ceil(1.2*Air.polar(f.loadsheet.zfw+d.fuel,1.225,0,0,5,0).stall);
   const limit=flapLimit({flapActual:Math.max(d.flapActual,f.tq.flaps)})-5;
   ias=Math.min(limit,d.ga===1?Math.max(165,minimum+3):m.ias);
  }
  const path=d.ap&&d.vert==='VNAV'&&d.lat==='LNAV'&&!final?profile(f):null;
  if(path&&!path.issue){
   alt=path.alt;restricted=!path.mcpStop;
  }
  // A vertical conflict does not invalidate an independent speed constraint.
  if(path?.speed)ias=Math.min(ias,path.speed);
  if(level){
   alt=d.vnavLevel;restricted=true;
   if(alt===+v.crzFL*100&&(econ||+v.crzMach))ias=399;
  }
  if(coupled&&(d.speedInt||level&&f.missionStep>=12))ias=m.ias;
  const descent=coupled&&!level&&!path&&!final?descentPlan(f,alt,ias):null;
  const mode=fdClimb?(Math.abs(alt-d.alt)<4?'VNAV ALT':'VNAV SPD'):!coupled?d.vert:level?(d.vnavLevel===+v.crzFL*100?'VNAV PTH':'VNAV ALT'):final?'VNAV PTH':
   !d.ga&&d.air&&Math.abs(alt-d.alt)>4&&(!path||path.issue||path.mcpStop)&&
    (alt>d.alt||!descent&&d.speedInt)?'VNAV SPD':'VNAV PTH';
  const a=Air.atmosphere(d.alt);
  const speedLimits=[];
  if(coupled&&d.speedInt&&!d.ga){
   if(path?.speed||legSpeed)speedLimits.push(['LEGS',path?.speed||legSpeed]);
   if(econ&&d.alt<10000)speedLimits.push(['SIM TRANS',250]);
   const configured=flapLimit({flapActual:Math.max(d.flapActual,f.tq.flaps)});
   if(Number.isFinite(configured))speedLimits.push(['FLAPS',configured]);
  }
  const conflicts=speedLimits.filter(([,kt])=>m.ias>kt);
  const intervention=conflicts.length?'SPD INTV • MCP '+m.ias+' KT > '+conflicts.map(([src,kt])=>src+' '+kt+' KT').join(' / ')+' • CHECK MCP IAS':'';
  return {mode,descent,intervention,limit:path?.gates?.[0],path:level?null:path,restricted,alt:d.vert==='ALT HOLD'?d.hold:alt,ias:Math.min(d.air&&f.missionStep===9?flapLimit(d)-5:Infinity,clip(ias,100,399),Air.ias(a.a*Math.min(.82,+v.crzMach||econ?.mach||.78),a)),final:final&&d.vert==='VNAV'};
 }
 // LNAV capture envelope for the local training leg (11.31.10).
 function departure(f){
  const d=f.motion,a=Fields[f.dep]?.coords,b=Fields[f.arr]?.coords;
  if(!d?.geoDeparture||d.useImport||!a||!b||!(d.accAFE??d.accelCue))return null;
  const rw=Air.end(f,false),g=sphereLeg(a,b,a);
  const turn=delta(g.bearing,rw.heading);
  return {heading:rw.heading,bearing:g.bearing,side:turn<0?'left':'right',turnAt:rw.elev+(d.accAFE??d.accelCue)};
 }
 function captures(f){
  const d=f.motion,c=routeCue(f),s=c?.slope||0;
  if(d.arrStep!=null&&d.arrStep<2&&!d.ga)return true;
  if(d.geoDeparture&&!d.geoTurn&&departure(f))return true;
  if(c?.geo){
   const g=c.geo;
   if(Math.abs(g.cross)<=3)return true;
   const relative=delta(d.heading,g.bearing)*rad;
   return g.remaining>0&&relative*g.cross<0&&Math.abs(relative)+Math.atan2(Math.abs(g.cross),g.remaining)<=Math.PI/2;
  }
  const offset=(c?.error??d.cross)/Math.hypot(1,s);
  if(Math.abs(offset)<=3)return true;
  const a=delta(d.heading,d.course-Math.atan(-s)/rad)*rad;
  const remaining=((c?.b.x??f.nm*Math.min(5,d.leg+1)/5)-d.along)*Math.hypot(1,s)-offset*s;
  return Math.abs(a)<=Math.PI/2&&offset*Math.sin(a)<0&&-offset/Math.tan(a)<remaining;
 }
 // Dead reckoning, spherical direct solution. No magnetic model.
 function advance(f,vx,vy,h){
  const d=f.motion;
  if(!d.air||!Fields[f.dep]||!Math.hypot(vx,vy))return;
  const [lat,lon]=d.dr||Fields[f.dep].coords;
  const a=lat*rad,t=d.course*rad+Math.atan2(vy,vx),l=Math.hypot(vx,vy)*h/3600/3440.065;
  const b=Math.asin(clip(Math.sin(a)*Math.cos(l)+Math.cos(a)*Math.sin(l)*Math.cos(t),-1,1));
  const dl=Math.atan2(Math.sin(t)*Math.sin(l)*Math.cos(a),Math.cos(l)-Math.sin(a)*Math.sin(b));
  if(!d.dr&&Math.abs(d.along)>0.1)d.relativeDR=true;
  d.dr=[b/rad,wrap(lon+dl/rad+180)-180];d.trackT=wrap(t/rad);
 }
 function transfer(d){delete d.econCapture;d.stick=d.forceModel?0:clip(d.pitch,-15,15);d.roll=d.bank}
 function navReady(f){
  if(f.motion.useImport&&!f.motion.ga&&!routeCue(f))return false;
  const s=f.sys;
  return f.fmc?.rte&&(s?.units&&f.motion.ap?inertial(s,f.motion.channel==='B'?'R':'L').nav:s?.irsAligned&&f.fmc.pos);
 }
 function disconnect(d){
  delete d.flareArm;delete d.flare;
  resetIntervention(d);
  delete d.armNav;
  if(d.ap)transfer(d);
  if(d.app)d.app=false;
  d.ap=false; d.at=false; delete d.atArm;delete d.takeoffPower; d.lat='ROLL';d.vert='PITCH';
 }
 function groundAir(f,d,a){
  const w=Air.flightWind(f,d.heading);
  d.headwind=-w.along;d.crosswind=w.cross;
  const angle=delta(d.wheelTrack??d.heading,d.heading)*rad;
  const forward=d.gs*Math.cos(angle)-w.along;
  d.tas=Math.hypot(forward,d.gs*Math.sin(angle)-w.cross);
  d.speed=Air.ias(Math.max(0,forward),a);
  d.mach=d.tas/a.a;
 }
 function powered(s,d,i){
  return d.fuel>0&&s['eng'+i]==='run'&&fuelFeed(s,String(i));
 }
 function sync(f){
  const d=f.motion,s=f.sys||sysDefault();
  if(!d)return;
  Assessment.init(d);
  if(!d.time){
   for(const i of [1,2]){
    const e=engineData(f,i);
    d['n'+i]=e.n1; // legacy n1/n2 keys hold N1 of engines 1/2
    d['ff'+i]=e.ff;
   }
   d.burn=d.burn||f.groundBurn||0;d.fuel=Math.max(0,f.ofp.block-d.burn);d.course=d.heading=Air.end(f,f.plan?.version!==3).heading;d.alt=Air.end(f,false).elev;
   const a=Air.atmosphere(d.alt);

   if(f.plan?.version===3)groundAir(f,d,a);
   else {d.tas=Math.max(0,d.gs-Air.flightWind(f,d.course).along);d.speed=Air.ias(d.tas,a);d.mach=d.tas/a.a;}
  }
  // A paused integrator retains spool inertia, never stale fuel flow.
  for(const i of ['1','2']){
   if(s['eng'+i]!=='run'||!fuelFeed(s,i)||d.fuel<=0)d['ff'+i]=0;
  }
  if(d.air&&!powered(s,d,1)&&!powered(s,d,2)){
   if(d.at)record(d,'SIM DUAL THRUST LOSS • A/T OFF');
   d.at=false; // CMD availability still depends on the channel, buses and hydraulics.
  }
  if(!busPower(s)){disconnect(d);return}
  if((d.lat==='LOC'||d.vert==='G/S')&&!d.app)cancelApp(d);
  if(d.app&&!Crew.deviations(f)&&!flareContinuation(f)){loseApp(f)}
  if(d.armNav){
   if(!navReady(f)||d.app)d.armNav=false;
   else if(captures(f)){d.armNav=false;d.lat='LNAV';record(d,'LNAV CAPTURE')}
  }
  if(!navReady(f)&&d.lat==='LNAV'){d.roll=d.bank;d.lat='ROLL';record(d,'LNAV LOST')}
  if(!f.fmc?.perf&&d.vert==='VNAV'){if(!engineering(f))d.stick=d.pitch;d.vert='PITCH';record(d,'VNAV LOST')}
  if(![1,2].some(i=>s['eng'+i]==='run'&&fuelFeed(s,String(i)))||d.fuel<=0)d.at=false;
  if(d.vert==='LVL CHG'&&(!d.at||!d.ap&&!f.mcp?.fdL&&!f.mcp?.fdR)){
   if(!engineering(f))d.stick=d.pitch;d.vert='PITCH';record(d,'LVL CHG LOST');
  }
  if(!d.ap||d.vert!=='VNAV')resetIntervention(d);
  if(d.ap&&!fcc(s,d.channel||'A')){record(d,'CMD LOST • FCC / HYD / IRS');disconnect(d)}
 }
 // The virtual beam ends at the threshold. Only an already active,
 // explicitly armed aid can continue its local tangent to contact.
 function flareContinuation(f){
  const d=f.motion;
  if(!(d.app&&d.flareArm&&d.flare&&d.air&&d.ap&&d.lat==='LOC'&&d.vert==='G/S'&&
       d.along>=f.nm&&f.plan&&f.sys.ilsExercise&&f.sys.irsAligned&&grid(f.sys).any))return false;
  const rw=Air.end(f);
  return d.alt-rw.elev<=100&&(d.along-f.nm)*1852<rw.length-rw.displaced&&
   Math.abs(d.cross)*1852<=rw.width/2&&canFlare(f,null);
 }
 function loseApp(f){
  const d=f.motion,reason=Crew.signalIssue(f)||(!d.ap?'CMD OFF':'NO SIGNAL');
  cancelApp(d);
  record(d,'SIM APP LOST • '+reason);
 }
 function cancelApp(d){
  d.app=false;
  if(d.lat==='LOC'){d.lat='ROLL';d.roll=d.bank}
  if(d.vert==='G/S'){d.vert='PITCH';if(!d.forceModel)d.stick=d.pitch}
 }
 // Local navigation exercise, not a radio receiver or a certified approach mode.
 function approachGate(d,e){
  // SIM only. Existing angular window plus actual closing direction.
  const angle=Math.abs(delta(d.course,d.heading));
  const track=Math.abs(delta(d.course,d.trackT??d.heading));
  const loc=track>=90?'NOT CLOSING':angle>=25?'HDG Δ '+angle.toFixed(1)+'° ≥ 25°':
   Math.abs(e.loc)>=1?'OUTSIDE ±1°':'READY';
  const gs=e.gs>.01?'ABOVE PATH':e.gs<-.2?'BELOW WINDOW':'READY';
  return {loc,gs};
 }
 function capture(f){
  const d=f.motion;
  if(!d.app||flareContinuation(f))return;
  const e=Crew.deviations(f);
  if(!e||!d.ap){loseApp(f);return}
  const gate=approachGate(d,e);
  if(d.lat!=='LOC'&&gate.loc==='READY'){
   d.lat='LOC';record(d,'SIM LOC CAPTURE');
  }
  if(d.lat==='LOC'&&d.vert!=='G/S'&&gate.loc==='READY'&&gate.gs==='READY'){
   resetIntervention(d);d.vert='G/S';record(d,'SIM G/S CAPTURE');
  }
 }
 function select(f,k){
  const d=f.motion,s=f.sys||sysDefault(),m=mcpState(f);
  if(!busPower(s))return 'AC BUS OFF';
  if(k==='TO/GA'){
   if(d.takeoffPower)return 'TO/GA • ALREADY SELECTED';
   if(f.missionStep!==8||d.air)return 'SIM TO/GA • TAKEOFF ROLL ONLY';
   if(!d.atArm)return 'TO/GA • A/T ARM';
   const issues=departureIssues(f);
   if(issues.length)return issues.join(' • ');
   if(!takeoffN1Ready(f))return 'CDU N1 LIMIT • EFB → 1L → 1L → EXEC';
   d.takeoffPower=true;d.at=true;delete d.atArm;
   return;
  }
  if(k==='SIM FLARE'){
   if(d.flareArm){delete d.flareArm;delete d.flare;return}
   if(!canFlare(f,target(f)))return 'SIM FLARE • FINAL CMD + LNAV/VNAV PTH or LOC/GS + GEAR DOWN + FLAPS 30/40';
   d.flareArm=true;return;
  }
  if(k==='SPD INTV'||k==='ALT INTV'){
   const missing=[!d.air&&'ON GROUND',!d.ap&&'CMD OFF',d.vert!=='VNAV'&&('SELECT VNAV · NOW '+d.vert),d.ga&&'GO AROUND',d.app&&'APP ACTIVE'].filter(Boolean);
   if(missing.length)return k+' • '+missing.join(' / ');
   if(k==='SPD INTV'){
    if(!d.speedInt&&!(m.ias>=100&&m.ias<=399))return 'CHECK MCP IAS';
    d.speedInt=!d.speedInt;
    if(!d.speedInt)delete d.spdDescent;
    if(d.speedInt&&m.altitude<d.alt-5&&f.missionStep!==13&&!Number.isFinite(d.vnavLevel))d.spdDescent=true;
   }else{
    if(!Number.isFinite(d.vnavLevel))return 'ALT INTV • VNAV ALT REQUIRED';
    if(Math.abs(m.altitude-d.vnavLevel)<5)return 'ALT INTV • MCP '+m.altitude+' FT · HOLD '+d.vnavLevel+' FT · اضبط الارتفاع المصرح به على MCP قبل التحرير';
    if(m.altitude>Number(f.fmc.v.crzFL)*100)return 'ALT INTV • MCP '+m.altitude+' FT ABOVE FMC CRZ FL'+f.fmc.v.crzFL;
    if(d.radio===4&&d.initialClear&&m.altitude>d.initialClear)return 'ALT INTV • TOWER '+d.initialClear+' FT · MCP '+m.altitude+' FT · CONFIRM DEPARTURE';
    const release=descentRelease(f);
    if(release?.lower&&!release.ack)return 'ALT INTV • SIM ARRIVAL ACK REQUIRED · انتظر تصريح النزول وأكّد القراءة في ATC';
    if(d.radio===7&&m.altitude<d.vnavLevel&&m.altitude<(f.ofp.intercept||3000))return 'ALT INTV • MCP '+m.altitude+' FT BELOW ARRIVAL '+(f.ofp.intercept||3000)+' FT';
    record(d,'ALT INTV • RELEASE '+d.vnavLevel+' → '+m.altitude);
    delete d.vnavLevel;
   }
   return;
  }
  if(k==='APP'){
   if(d.app){cancelApp(d);return}
   if(d.ga)return 'APP • '+Assessment.missed(f).label+' · انتظر التقاط المحور عبر LNAV';
   if(!f.sys.ilsExercise)return 'APP • SIM ILS OFF · استخدم مسار التدريب LNAV / VNAV';
   if(!d.ap)return 'APP • CMD OFF';
   const issue=Crew.signalIssue(f);
   if(issue)return 'APP • '+issue;
   d.armNav=false;d.app=true;return;
  }
  if(k==='LOC'||k==='G/S')return 'CAPTURE ONLY';
  if(k==='CMD'||k==='CMD B'){
   const ch=k==='CMD'?'A':'B';
   if(d.ap&&ch!==(d.channel||'A'))return 'CMD ALREADY ENGAGED';
   if(d.ap){const yoke=d.stick;resetIntervention(d);cancelApp(d);d.armNav=false;if(!engineering(f))transfer(d);else {d.stick=yoke;d.roll=d.bank}d.ap=false;d.lat='ROLL';d.vert='PITCH';return}
   if(!d.air||!fcc(s,ch))return 'CMD • AIRBORNE + FCC / IRS / HYD';
   d.channel=ch;
   d.ap=true;
  }else if(k==='A/T'){
   if(!d.at&&!(d.fuel>0&&[1,2].some(n=>s['eng'+n]==='run'&&fuelFeed(s,String(n)))))return 'A/T • NO POWERED ENGINE';
   if(!d.air&&!d.at){
    if(f.missionStep!==8)return 'SIM A/T • ARM AT TAKEOFF';
    d.atArm=!d.atArm;return;
   }
   delete d.atArm;delete d.takeoffPower;delete d.manualClb;d.at=!d.at;
  }else if(lateral.includes(k)){
   if(k==='LNAV'&&!navReady(f))return 'LNAV • RTE / IRS REQUIRED';
   if(d.app)cancelApp(d);
   if(k==='LNAV'&&d.armNav){d.armNav=false;return}
   d.armNav=k==='LNAV'&&d.lat!=='LNAV'&&!captures(f);
   if(d.armNav)return;
   d.lat=d.lat===k?'ROLL':k;
  }else if(vertical.includes(k)){
   if(k==='LVL CHG'){
    const missing=[];
    if(!d.air)missing.push('AIR · الطائرة على الأرض');
    if(!d.ap&&!m.fdL&&!m.fdR)missing.push('CMD OFF · SELECT F/D OR CMD');
    if(!d.at)missing.push('A/T INACTIVE · الدفع الآلي غير نشط');
    if(Math.abs(m.altitude-d.alt)<4)missing.push('ALT · الارتفاع المختار يطابق الحالي ضمن 4 أقدام');
    if(missing.length)return 'LVL CHG • '+missing.join(' / ');
   }
   if(k==='VNAV'&&(!f.fmc.perf||!+f.fmc.v.crzFL))return 'VNAV • PERF INIT REQUIRED';
   // Reselecting active VNAV must not clear the cruise latch before release.
   if(k==='VNAV'){
    const release=descentRelease(f);
    if(release?.lower&&!release.ready)return 'VNAV • SIM CRZ HOLD · راجع تصريح Arrival ونقطة النزول';
    if(release)return; // Keep the latch. Only tick records the automatic T/D transition.
   }
   if(k==='V/S'&&(!m.vs||Math.sign(m.vs)!==Math.sign(m.altitude-d.alt)))return 'V/S • CHECK SIGN AND ALTITUDE';
   if(k==='ALT HOLD'){
    if(!d.air)return 'ALT HOLD • AIRBORNE ONLY';
    d.hold=d.alt;
   }
   if(d.app)cancelApp(d);
   delete d.econCapture;resetIntervention(d);d.vert=k;
  }else return 'INVALID MODE';
 }
 // Residuals use displayed resolution, not a certified crossing tolerance.
 function crossingReport(d,name,limit,xtk){
  const ft=Math.round(d.alt),kt=Math.round(d.speed);
  const lower=limit.type==='B'?-Infinity:limit.feet;
  const upper=limit.type==='A'?Infinity:limit.upper??limit.feet;
  const diff=ft-clip(ft,lower,upper);
  const speed=limit.speed?' / MAX '+limit.speed+' KT'+(kt>limit.speed?' OVER '+(kt-limit.speed):''):'';
  const band=limit.type==='AB'?lower+'–'+upper:limit.type==='A'?'≥'+lower:limit.type==='B'?'≤'+upper:'='+lower;
  return 'SIM CROSS '+name+' · '+ft+' FT '+kt+' KT · '+(diff<0?'LOW '+(-diff):diff>0?'HIGH '+diff:'IN ALT')+speed+' · '+band+' FT · XTK '+Math.abs(xtk).toFixed(2)+' NM';
 }
 function record(d,message){
  d.events.push(Math.floor(d.time)+' s • '+message);
  if(d.events.length>32)d.events.shift();
 }
 // Exercise limits, not aircraft or airport limits. Include differential steering.
 // Synthetic local coordinates. Distances are projected on the runway axis.
 function alpha(d){
  const long=d.alphaLong===true;
  const offset=x=>long?Math.max(0,Math.min(x,300-x))*.14:0;
  return {offset,end:long?360:185.2,start:long?310:111.12,
   ready:!long||d.alphaStop===true};
 }
 function holdZone(d){
  const a=alpha(d),m=d.taxi*1852;
  return a.ready&&m>=a.start-1e-6&&m<=a.end+1e-6;
 }
 function takeoffDemand(f,i){
  return Air.spoolTarget(f.tq['thrust'+i]/100*clip((+f.fmc.v.n1to-20)/80,0,1));
 }
 function manualCap(f){
  const d=f.motion;
  if(!d.manualClb||!d.at||d.ap||!d.air||d.ga||f.missionStep!==9||
     !EnergyPlan.active(f)||d.alt>=mcpState(f).altitude-4||
     ![1,2].every(i=>powered(f.sys,d,i)))return null;
  return EnergyPlan.schedule(f);
 }
 function coupledCap(f,t,count){
  const d=f.motion;
  return EnergyPlan.active(f)&&d.air&&d.ap&&d.at&&!d.ga&&f.missionStep===9&&count===2&&
   ['VNAV','LVL CHG'].includes(d.vert)&&t.alt>d.alt+4&&d.alt-(d.eoCue?Fields[f.dep].elev:Air.end(f,false).elev)>=(d.redAFE??d.reduceCue)?EnergyPlan.schedule(f):null;
 }
 function climbIndication(f,t){
  const d=f.motion;
  if(!EnergyPlan.active(f))return 'CLB REF OFF';
  const ref='CLB REF '+EnergyPlan.schedule(f).n1+'%';
  if(d.takeoffPower)return ref+' · TO POWER / CLB INACTIVE';
  const hand=manualCap(f);
  if(hand)return ref+' · A/T CAP '+hand.n1+'%';
  const cap=coupledCap(f,t,[1,2].filter(i=>powered(f.sys,d,i)).length);
  return ref+(cap?' · A/T CAP '+cap.n1+'%':' · CLB INACTIVE');
 }
 function thrustHold(d){
  // Exercise cue, not a certified transition speed.
  return !!(d.takeoffPower&&d.at&&d.rollCalls?.includes('80 KNOTS'));
 }
 // A clearway (TODA) provides no stopping credit. Only extend a
 // rejected roll for the accepted entry with matching declared distances.
 function rollLimit(f){
  const r=f.efb?.external;
  const asda=!!(f.motion?.rto&&efbAccepted(f)&&!departureReferenceIssue(f,r));
  return {name:asda?'ASDA':'TORA',metres:asda?r.asda:r?.tora};
 }
 // Signed margins retain overruns. Keep the threshold and roll origin distinct.
 function runwayMargin(f){
  const d=f.motion;
  if(!d||!f.plan)return;
  if(f.missionStep===8&&!d.air){
   const {name,metres}=rollLimit(f),used=d.runwayMetres??0;
   if(!Number.isFinite(metres))return;
   return {name,limitM:metres,usedM:used,leftM:metres-used,entry:f.efb.external.intersection,runway:f.plan.departure};
  }
  if(f.missionStep===13&&d.touch&&d.contactLda!==undefined){
   const used=d.stop==null?(d.along-f.nm)*1852:d.offset+d.stop;
   const known=Number.isFinite(d.contactLda);
   return {name:'LDA',limitM:known?d.contactLda:null,status:known?undefined:d.contactLda,
    usedM:used,leftM:known?d.contactLda-used:null,runway:f.plan.arrival};
  }
 }
 function taxiLimit(d){
  const yaw=(d.tiller||0)*.12+(d.rudder||0)*.03+((d.toeR||0)-(d.toeL||0))*.04;
  return Math.abs(d.tiller||0)>20||Math.abs(yaw)>2.4?10:20;
 }
 // Placard IAS, see REFERENCE_MATRIX. During transit use the next larger detent.
 function flapLimit(d){
  if(!(d.flapActual>0))return Infinity;
  return [[5,250],[10,210],[15,200],[25,190],[30,175],[40,162]].find(([pos])=>d.flapActual<=pos)?.[1]??162;
 }
 function warnings(f){
  const d=f.motion,s=f.sys||sysDefault(),q=tqState(f),a=[];
  if(d.speed>flapLimit(d))a.push('FLAP OVERSPEED • MAX '+flapLimit(d)+' KT');
  if(!busPower(s))a.push('AC BUS OFF');
  const plan=target(f);
  if(plan.intervention)a.push(plan.intervention);
  if(plan.descent?.drag&&d.alt-plan.alt>100)a.push('SIM DRAG REQUIRED • CHECK SPEED BRAKE');
  if(d.air&&!d.ga&&d.along>=f.nm&&f.missionStep===11&&!(d.arrStep<2))a.push('PAST THRESHOLD • REVIEW APPROACH');
  const conflict=plan.path?.issue;
  if(conflict)a.push('SIM VNAV '+conflict);
  if(d.air&&!powered(s,d,1)&&!powered(s,d,2))a.push('SIM GLIDE • NO THRUST');
  if(d.fuel<=0)a.push('FUEL EMPTY');
  else if(d.fuel<f.ofp.reserve)a.push('BELOW OFP RESERVE');
  if(d.air&&!s.irsAligned)a.push('IRS LOST');
  if(d.air&&q.parkingBrake)a.push('PARK BRAKE IN FLIGHT');
  if(f.plan&&d.air&&+f.fmc.v.crzFL!==f.ofp.fl)a.push("FMC FL ≠ OFP");
  if(d.air&&d.margin<1.08)a.push('LOW SPEED');
  if(d.air&&Math.abs(routeCue(f)?.error??d.cross)>3)a.push('OFF ROUTE');
  if(d.air&&d.alt-Air.end(f).elev<1000&&d.vs< -1200)a.push('SINK RATE');
  if(!d.air&&f.missionStep===7&&d.gs>taxiLimit(d))a.push('TAXI SPEED');
  if(d.miss)a.push('OUTSIDE ARRIVAL ZONE');
  if(d.impact>900)a.push('HARD TOUCHDOWN');
  for(const n of [1,2])if(s['eng'+n]==='run'&&!fuelFeed(s,String(n)))a.push('ENG '+n+' NO FEED');
  return a;
 }
 // Dimensionless classroom balance. Scale is not stabilizer degrees or a Boeing derivative.
 // q' = k (delta_e + restoring) - damping*q. Integrate a slewing
 // surface, then its stationary remainder. Angles are in degrees.
 function freePitchStep(h,rate,from,to,restoring,k,damping,slew,pathRate=0){
  const moving=Math.min(h,Math.abs(to-from)/slew);
  let q=rate,rotation=0;
  function segment(dt,surface,slope){
   if(!dt)return;
   // Delta alpha = delta pitch minus delta path angle. Re-evaluate
   // restoring acceleration throughout both the ramp and hold.
   const n=Math.ceil(dt*Math.max(Math.sqrt(k),damping)/.01),t=dt/n;
   for(let i=0;i<n;i++){
    const drive=surface+restoring+i*t*slope-rotation;
    const a=k*drive-damping*q;
    const v2=q+t*a/2,b=k*(drive+t*(slope-q)/2)-damping*v2;
    const v3=q+t*b/2,c=k*(drive+t*(slope-v2)/2)-damping*v3;
    const v4=q+t*c,d=k*(drive+t*(slope-v3))-damping*v4;
    rotation+=t*(q+2*v2+2*v3+v4)/6;
    q+=t*(a+2*b+2*c+d)/6;
   }
  }
  segment(moving,from,Math.sign(to-from)*slew+pathRate);
  segment(h-moving,to+pathRate*moving,pathRate);
  return {next:q,rotation,moving};
 }
 function longitudinal(f,h,command){
  const d=f.motion,r=f.efb?.external;
  const rolling=!d.air&&!d.touch&&f.missionStep===8&&!d.rto&&engineering(f)&&d.gs>0;
  if((rolling&&labCard(f)&&Number.isFinite(f.tq.labTrim))||(d.air&&d.forceModel===1)){
   const available=loads(f.sys).controls,auto=d.ap&&d.vert!=='PITCH';
   const cg=labCard(f)&&Number.isFinite(f.tq.labTrim)?classroomLoad({...f.loadsheet,tow:f.loadsheet.zfw+d.fuel},r.model==='LAB2'&&!!f.plan?.wxModel,tanks(f)[1]).cg:null;
   const neutral=cg===null?null:labTrimFor(cg)+.018*(d.flapActual-Number(r.inputs.flaps));
   const trim=cg===null?0:f.tq.labTrim-neutral;
   const aoa=rolling?d.pitch:d.pitch-gamma(d)/rad;
   const rate=d.longitudinal?.rate||0;
   const restoring=4+trim-aoa;
   // Half linear, half cubic. Maintain full authority at either stop.
   const u=clip(command/15,-1,1);
   const target=auto?1.8*(command-d.pitch)-restoring:7.5*u*(1+u*u);
   const prior=d.longitudinal?.elevator||0,slew=20;
   const requested=available?clip(target,-15,15):0;
   const elevator=approach(prior,requested,slew*h);
   // SIM pitch acceleration in deg/s². Dynamic pressure scales static
   // moments, pitch damping scales as qbar / TAS. See PITCH89.md.
   const speed=d.speed/150,pressure=clip(speed*speed,.1,3);
   // Manual free flight: unit damping ratio at reference density.
   // Cm_q term scales with dynamic pressure divided by true speed.
   const free=!rolling&&!auto;
   const damping=auto?3:(free?2*Math.sqrt(3):3)*pressure*150/Math.max(30,d.tas);
   let drive=(elevator+restoring)*3*pressure;
   if(rolling){
    const mass=f.loadsheet.zfw+d.fuel;
    const wing=flightPolar(f,mass,Air.atmosphere(d.alt),aoa);
    const supported=Math.max(0,1-wing.lift/(mass*g));
    // Main wheels form a pivot. Unload the nose as lift builds.
    // The ground reaction disappears at separation. Keep the aerodynamic
    // torque continuous across the last wheel-loaded tick.
    drive-=3*4*supported;
    if(d.pitch<=0&&command<=0)drive=Math.min(0,drive);
   }
   // Predict gamma-dot at the start of the free-flight tick (deg/s).
   // Include normal thrust and projected lift, as in the path integrator.
   let pathRate=0;
   if(free){
    const mass=f.loadsheet.zfw+d.fuel,a=Air.atmosphere(d.alt);
    const lift=flightPolar(f,mass,a,aoa).lift;
    const thrust=[1,2].reduce((sum,i)=>sum+(powered(f.sys,d,i)?Air.netThrust(a.rho,d['n'+i])/2:0),0);
    const normal=(lift+thrust*Math.sin(aoa*rad))*Math.cos(d.bank*rad)/mass-g*Math.cos(gamma(d));
    pathRate=normal/(Math.max(1,d.tas*knot)*rad);
   }
   const step=free?freePitchStep(h,rate,prior,elevator,restoring,3*pressure,damping,slew,pathRate):null;
   const moment=step?(step.next-rate)/h:drive-damping*rate;
   let next=step?.next??rate+h*moment;
   const rotation=step?.rotation??h*next;
   d.pitch=clip(d.pitch+rotation,-45,45);
   if(rolling&&d.pitch<=0){d.pitch=0;next=0}
   d.longitudinal={cg,neutral,trim,elevator,moment,rate:next,
    terms:free?{pathRate,requested,prior,movingSec:step.moving,restoringAccel:restoring*3*pressure,
     dampingStartAccel:-damping*rate,surfaceStartAccel:prior*3*pressure,meanAccel:moment}:undefined};
   return;
  }
  if(!labCard(f)||!Number.isFinite(f.tq.labTrim)||!Number.isFinite(r?.cg)){
   delete d.longitudinal;d.pitch=approach(d.pitch,command,5*h);return;
  }
  const current={...f.loadsheet,tow:f.loadsheet.zfw+d.fuel};
  const cg=classroomLoad(current,r.model==='LAB2'&&!!f.plan?.wxModel,tanks(f)[1]).cg;
  const pressure=clip((d.speed/150)**2,0,2);
  const neutral=labTrimFor(cg)+.018*((d.flapActual||0)-Number(r.inputs.flaps));
  const trim=(f.tq.labTrim-neutral)*pressure;
  const free=d.air||(!d.touch&&f.missionStep===8&&d.gs>0&&command>0);
  const available=loads(f.sys).controls;
  const auto=d.ap&&d.vert!=='PITCH';
  const elevator=available?clip(command-(auto?trim:0),-15,15):0;
  const moment=free&&available?elevator+trim-d.pitch:0;
  const damping=clip(pressure,.25,1);
  const rate=clip(moment*2*damping,-5,5);
  if(free)d.pitch=clip(d.pitch+h*rate,-17,17);
  else d.pitch=approach(d.pitch,0,5*h);
  d.longitudinal={cg,neutral,trim,elevator,moment,rate};
 }
 // Isolated steady flight reference for a 3° air path, never a control command.
 function balance(f,flap,ias){
  const d=f.motion,r=f.efb?.external;
  if(!labCard(f)||![30,40].includes(flap)||!(ias>0)||!d)return null;
  const mass=f.loadsheet.zfw+d.fuel,a=Air.atmosphere(d.alt),tas=Air.tas(ias,a);
  const path=-3*rad;
  const cg=classroomLoad({...f.loadsheet,tow:mass},r.model==='LAB2'&&!!f.plan?.wxModel,tanks(f)[1]).cg;
  const neutral=labTrimFor(cg)+.018*(flap-Number(r.inputs.flaps));
  function residual(alpha){
   const p=Air.polar(mass,a.rho,tas,0,flap,0,1,alpha);
   const thrust=(p.drag+mass*g*Math.sin(path))/Math.cos(alpha*rad);
   return {thrust,error:p.lift+thrust*Math.sin(alpha*rad)-mass*g*Math.cos(path)};
  }
  let low=-5,high=12;
  if(!(residual(low).error<0&&residual(high).error>0))return null;
  for(let i=0;i<26;i++){
   const mid=(low+high)/2;
   if(residual(mid).error>0)high=mid;else low=mid;
  }
  const alpha=(low+high)/2,lever=100*residual(alpha).thrust/Air.maxThrust(a.rho);
  const trim=neutral+alpha-4;
  if(!(lever>=0&&lever<=100&&trim>=3&&trim<=7))return null;
  return {alpha,trim,lever,pitch:alpha-3,tas,vs:tas*knot*Math.sin(path)*60/ft,cg};
 }
 function spoilerDrag(s,q){
  return !loads(s).spoilers?0:q.speedBrake==='UP'?.06:q.speedBrake==='FLIGHT DETENT'?.03:0;
 }
 function flightPolar(f,mass,a,alpha=null){
  const d=f.motion,s=f.sys,q=f.tq;
  return Air.polar(mass,a.rho,d.tas,d.bank,d.flapActual,spoilerDrag(s,q),f.gearExercise?Crew.gear(f):0,alpha,(d.alt-Air.end(f,d.along>f.nm/2).elev)*ft);
 }
 function canFlare(f,t){
  const d=f.motion;
  return f.missionStep===13&&d.air&&!d.ga&&d.ap&&loads(f.sys).controls&&
   ((t?.final&&d.lat==='LNAV')||(d.app&&d.lat==='LOC'&&d.vert==='G/S'))&&
   Crew.gear(f)===1&&[30,40].includes(d.flapActual);
 }
 // Constant ground vector projection in the same local frame as touchdown.
 // No steering command and no assumption of flare duration.
 function finalTrend(f){
  const d=f.motion;
  if(!d.air||d.ga||!f.plan||f.missionStep!==13||!Number.isFinite(d.trackT))return null;
  const r=Air.end(f),height=d.alt-r.elev;
  if(!(height>0&&d.vs<0&&r.width>0&&r.length>r.displaced))return null;
  const t=60*height/-d.vs,angle=delta(d.trackT,d.course)*rad;
  const forward=d.gs*knot*Math.cos(angle);
  if(!(forward>0))return null;
  const cross=d.cross*1852,drift=d.gs*knot*Math.sin(angle);
  const lateral=cross+t*drift,offset=(d.along-f.nm)*1852+t*forward;
  const outside=Math.abs(d.cross+t*drift/1852)>r.width/3704;
  const zone=offset<0?'SHORT':offset>r.length-r.displaced?'BEYOND':offset>(r.length-r.displaced)/3?'LONG':'FIRST THIRD';
  return {cross,drift,lateral,offset,outside,zone};
 }
 function interceptHeading(f,leg,v,w){
    const d=f.motion;
    // Final synthetic corridor uses the same great circle as touchdown scoring.
    // Never skip an intermediate fix or claim an instrument procedure.
    if(!d.ga&&d.geoDeparture&&!d.geoTurn&&departure(f))return Air.end(f,false).heading;
    // BASE and JOIN use direct-to bearings. Apply XTK interception only on FINAL.
    if(!d.ga&&d.arrStep<2)return wrap(d.course+Math.asin(clip(-w.cross/Math.max(1,v),-1,1))/rad);
    const corridor=leg?.corridor;
    const intercept=clip(Math.atan2(leg?leg.error:d.cross,Math.max(.7,v/95))/rad,-45,45);
    // Enter the published training turn before applying large XTK corrections.
    if(d.geoTurn&&!d.ga&&f.missionStep===9&&Math.abs(delta(d.course,d.heading))>90)return d.course;
    const track=leg&&!corridor?Math.atan(leg.slope)/rad:0;
    const crab=Math.asin(clip(-w.cross/Math.max(1,v),-.5,.5))/rad;
    const correction=leg?.geo?Math.asin(clip(-Air.flightWind(f,leg.geo.bearing).cross/Math.max(1,v),-1,1))/rad:0;
    return wrap(leg?.geo&&!corridor?leg.geo.bearing+correction:d.ga===1?d.course+180-crab:d.course+track+crab-intercept);
 }
 function guide(f,h,t,v,w){
  const d=f.motion,m=mcpState(f);
  let bank=d.roll,pitch=d.stick;
  if(d.flareArm&&!canFlare(f,t)){
   delete d.flareArm;delete d.flare;record(d,'SIM FLARE CANCELLED • MANUAL FLARE REQUIRED');
  }
  if(d.air&&(d.ap||m.fdL||m.fdR)){
   if(d.lat!=='ROLL'){
    const leg=d.lat==='LNAV'&&routeCue(f);
    const course=interceptHeading(f,leg,v,w);
    bank=clip(delta((d.lat==='LNAV'||d.lat==='LOC')?course:m.heading,d.heading)*1.3,-25,25);
   }
   if(d.vert!=='PITCH'){
    const err=t.alt-d.alt;
    let cmd=t.path?.vs??t.descent?.vs??(d.vert==='V/S'?m.vs:err>0?2000:-1800);
    // Energy feedback in training mode. Bias pitch to trade excess IAS for height.
    if(t.mode==='VNAV SPD')cmd=clip((err>0?2000:-1800)+(d.speed-t.ias)*60,-3200,3200);
    // Solve the zero-thrust acceleration balance for vertical speed.
    // IAS targeting requires a TAS gradient with height, even at constant IAS.
    if(cmd<0&&d.at&&!d.speedInt&&t.path?.speed&&t.ias===t.path.speed){
     cmd=Math.min(0,Math.max(cmd,idleRate(f,t.ias)));
    }
    if(d.vert==='LVL CHG')cmd=clip((err>0?1800:-1400)+(d.speed-t.ias)*80,-3500,3500);
    // Classroom acceleration segment. When climb energy is available, spend
    // it on acceleration before requesting more climb. A real lift deficit
    // still causes sink in tick(), and a descent target remains unrestricted.
    if(err>0&&(t.mode==='VNAV SPD'||d.vert==='LVL CHG')&&d.margin>=1&&
       d.at&&f.sys.eng1==='run'&&f.sys.eng2==='run')cmd=Math.max(0,cmd);
    if(d.vert==='G/S'){
     const rise=6076.11549*Math.tan(3*rad);
     cmd=clip(-d.gs*rise/60+(Air.end(f).elev+(f.nm-d.along)*rise-d.alt)*4,-1600,0);
    }else if(t.final){
     const path=(f.nm+.22-d.along)*318;
     cmd=clip(-d.gs*5.3+(path+err)*4,-1500,0);
    }else{
     if(d.ap&&d.vert==='V/S'&&cmd*err<=0&&Math.abs(err)>4){
      d.hold=d.alt;d.vert='ALT HOLD';cmd=0;d.errors++;d.stats.modes++;record(d,'V/S INHIBITED • ALT HOLD');
     }
     cmd=clip(cmd,-Math.abs(err)*6,Math.abs(err)*6);
     if((d.ap||d.vert==='LVL CHG')&&!t.restricted&&Math.abs(err)<4&&d.vert!=='ALT HOLD'){
      if(d.vert==='VNAV'&&!d.ga&&d.air&&t.alt===Number(f.fmc.v.crzFL)*100&&t.alt>0&&t.alt<=m.altitude){
       d.vnavLevel=t.alt;delete d.spdDescent;
       record(d,'VNAV CRZ CAPTURE • '+t.alt+' FT • VNAV PTH');
      }else if(d.vert==='VNAV'&&!d.ga&&t.alt===m.altitude&&t.alt<Number(f.fmc.v.crzFL)*100){
       d.vnavLevel=t.alt;delete d.spdDescent;record(d,'VNAV ALT '+t.alt);
      }else{
       d.econCapture=!!(EnergyPlan.active(f)&&d.vert==='VNAV'&&!d.speedInt&&t.alt===f.ofp.fl*100);
       resetIntervention(d);d.hold=t.alt;d.vert='ALT HOLD';record(d,'ALT HOLD '+Math.round(d.hold));
      }
     }
    }
    // Optional classroom pitch aid. Retain live pitch and vertical-rate dynamics.
    const agl=d.alt-Air.end(f).elev;
    // Explicit SIM aid only. Start earlier for higher descent energy.
    const lead=d.forceModel?Math.max(40,-d.vs/60*5):40;
    if(d.flareArm&&(agl<=lead||d.flare)){
     if(!d.flare)record(d,'SIM FLARE ACTIVE');
     d.flare=true;
     if(d.forceModel){
      // Guide toward a shallower angle, leaving the force solver in control.
      const lookAhead=Math.max(0,agl+d.vs/60*1.5);
      const angle=1+2*clip(lookAhead/60,0,1);
      cmd=Math.max(cmd,-d.tas*knot*Math.sin(angle*rad)*60/ft);
     }else cmd=Math.max(cmd,-220-15*Math.max(0,agl));
    }
    pitch=Math.asin(clip(cmd*ft/60/Math.max(30,d.tas*knot),-.25,.25))/rad;
   }
  }
  if(d.air&&d.forceModel&&d.vert!=="PITCH")pitch+=flightPolar(f,f.loadsheet.zfw+d.fuel,Air.atmosphere(d.alt)).equilibriumDeg;
  d.director=d.air&&(m.fdL||m.fdR)?{bank,pitch}:null;
  if(!d.ap){bank=d.roll;pitch=d.stick}
  if(d.air&&!loads(f.sys).controls){bank=d.bank;pitch=d.pitch}
  d.bank=approach(d.bank,d.air?bank:0,12*h);
  longitudinal(f,h,pitch);
  const yaw=(d.rudder||0)/100,steer=(d.tiller||0)/100;
  const differential=loads(f.sys).brakes?((d.toeR||0)-(d.toeL||0))/100:0;
  if(d.rollout&&(d.gs<1||!loads(f.sys).rudder||yaw||steer||differential)){
   delete d.rollout;record(d,'SIM ROLLOUT END • MANUAL');
  }
  const rollRate=d.rollout?clip(delta(d.course,d.wheelTrack)-d.cross*1852*.1,-2,2):0;
  const turn=d.air?g*Math.tan(d.bank*rad)/Math.max(30,d.tas*knot)/rad+(loads(f.sys).rudder?yaw*2:0):
   ((loads(f.sys).gear?steer*12+yaw*3:0)+differential*4+rollRate)*Math.min(1,d.gs/6,15/Math.max(1,d.gs));
  if(!d.air&&d.wheelTrack!=null){
   // Continue along the contact velocity. Body yaw aligns gradually after de-crab.
   d.wheelTrack=wrap(d.wheelTrack+turn*h);
   d.heading=wrap(d.heading+clip(delta(d.wheelTrack,d.heading),-6*h,6*h));
  }else d.heading=wrap(d.heading+turn*h);
 }
 function updateDeparture(f){
  const d=f.motion;
  const dep=departure(f);
  // A level-off terminates takeoff thrust even on old saves without climb cues.
  const left=mcpState(f).altitude-d.alt;
  if(d.air&&!d.ga&&d.at&&d.vs>0&&left<=Math.max(4,d.vs/60*4)&&
     (d.takeoffPower||d.manualClb)&&['VNAV','LVL CHG','ALT HOLD'].includes(d.vert)){
   delete d.takeoffPower;delete d.manualClb;record(d,'SIM MCP LEVEL OFF • SPEED');
  }
  if(dep&&d.air&&!d.geoTurn&&d.alt>=dep.turnAt&&d.radio>=4){
   d.geoTurn=true;
   record(d,'SIM DEPARTURE • '+dep.side+' • INTERCEPT '+dep.bearing.toFixed(1)+' T');
  }
  if(d.takeoffPower&&d.air&&d.eoCue&&[1,2].filter(i=>powered(f.sys,d,i)).length===1&&
     d.alt-Fields[f.dep].elev>=d.eoCue){
   delete d.takeoffPower;record(d,'SIM EO ACCEL • CHECK SPEED');
  }
  if(d.takeoffPower&&d.air&&!d.ap&&d.at&&f.missionStep===9&&
     d.alt-(d.eoCue?Fields[f.dep].elev:Air.end(f,false).elev)>=(d.redAFE??d.reduceCue)&&takeoffN1Ready(f)){
   d.manualClb=true;
   if(manualCap(f)){
    delete d.takeoffPower;
    record(d,'THR HLD → SIM CLB N1 • MANUAL PITCH');
   }else delete d.manualClb;
  }
  if(d.manualClb&&!manualCap(f)){delete d.manualClb;record(d,'SIM CLB N1 END')}
  if(d.takeoffPower&&(!d.at||!takeoffN1Ready(f)||f.missionStep>9||d.air&&d.ap&&['VNAV','LVL CHG'].includes(d.vert)&&(!EnergyPlan.active(f)||d.alt-(d.eoCue?Fields[f.dep].elev:Air.end(f,false).elev)>=(d.redAFE??d.reduceCue)))){
   delete d.takeoffPower;record(d,'SIM TAKEOFF POWER END • '+d.vert);
  }
 }
 function tick(f,h){
  const d=f.motion,s=f.sys,q=tqState(f);
  const beforeSpeed=d.speed;
  const taxi=f.missionStep===7&&!d.air,roll=f.missionStep===8&&!d.air&&!d.touch;
  if((taxi||roll)&&typeof Sim!=='undefined'&&Sim.runwayIssue(f)){if(roll){d.rollStop='RUNWAY CLEARANCE';d.rollVerified=false}else d.groundStop='RUNWAY CLEARANCE';return}
  if(taxi&&s.cart){d.groundStop='GROUND AIR CONNECTED';return}
  if(!d.air&&(f.sys.cable||f.sys.gpuPending)){d.groundStop='GPU CABLE';return}
  if(taxi&&d.tug&&d.tug.state!=='clear'){d.groundStop='TUG CONNECTED';return}
  if(taxi&&d.radio<3){d.groundStop='TAXI CLEARANCE REQUIRED';return}
  if(taxi&&(!loads(s).brakes||!loads(s).gear||![1,2].every(n=>s['eng'+n]==='run'&&onlineGen(s,n)&&fuelFeed(s,n)))){
   d.groundStop='TAXI • ENG / FUEL / GEN / HYD';return;
  }
  if(roll&&d.rto){
   d.at=false;d.takeoffPower=false;q.thrust1=q.thrust2=0;
  }
  if(roll&&d.at&&!d.takeoffPower){d.at=false;d.atArm=true;record(d,'A/T ARM • SELECT TO/GA')}
  if(roll&&d.takeoffPower&&!takeoffN1Ready(f)){d.at=false;delete d.takeoffPower;d.rollStop='CHECK N1 LIMIT';return}
  let correcting=false;
  if(roll&&!d.rto){
   const issues=departureIssues(f);
   correcting=issues.length>0&&correctionAllowed(f);
   if(issues.length&&!correcting){d.rollStop=issues.join(' / ');d.rollVerified=false;return}
   d.rollStop='';
  }
  sync(f);capture(f);
  if(s.units&&!s.irsAligned&&d.gs>0)alignUnits(f);
  updateDeparture(f);
  if(descentRelease(f)?.ready){
   delete d.vnavLevel;
   record(d,'VNAV PTH • OFP T/D • LOWER MCP / ARRIVAL ACK');
   FDR.sample(f,'VNAV DES T/D');
  }
  const t=target(f),mass=f.loadsheet.zfw+d.fuel,a=Air.atmosphere(d.alt);
  const w=Air.flightWind(f,d.course),vertical=d.vs*ft/60;
  const horizontal=()=>Math.sqrt(Math.max(0,d.tas**2-(vertical/knot)**2));
  if(d.air&&!d.forceModel&&engineering(f)){
   // Legacy pitch was trajectory angle. Convert once on an isolated retry.
   d.pitch+=flightPolar(f,mass,a).equilibriumDeg;
   d.forceModel=1;
   delete d.longitudinal;
  }
  guide(f,h,t,horizontal(),w);
  // Synthetic travel rate in selector units per simulated second. No alternate drive.
  Crew.tick(f,h);
  if(!Number.isFinite(d.flapActual))d.flapActual=q.flaps;
  if(hydraulic(s,'B').press)d.flapActual+=clip(q.flaps-d.flapActual,-3*h,3*h);
  const landingRoll=f.missionStep===13&&!d.air&&d.touch&&d.gs>=1&&d.stop==null;
  const idle=!q.thrust1&&!q.thrust2&&!d.at;
  if(d.reverse)d.revDecay=true;
  if(d.revDecay&&!d.reverse&&d.n1<=20&&d.n2<=20)delete d.revDecay;
  const wheelPower=loads(s).brakes;
  const manual=q.parkingBrake||d.brake||d.toeL||d.toeR||(typeof Sim!=='undefined'&&Sim.holdingBrake?.(d));
  // SIM uses explicit REJECT and the exercise speed call, not wheel sensors.
  if(d.rtoArmed&&(!roll||d.air||!wheelPower))delete d.rtoArmed;
  if(d.rtoActive&&(!roll||!d.rto||d.air||!idle||!wheelPower||manual)){
   delete d.rtoActive;record(d,'SIM RTO DISARM • CHECK MANUAL BRAKING');
  }
  let autoDisarm;
  if(d.autoStop&&(!wheelPower||manual||(!d.air&&(!landingRoll||!idle)))){
   autoDisarm=!wheelPower?'BRAKE POWER':manual?'MANUAL BRAKE':!landingRoll?'NOT ROLLING':'THRUST NOT IDLE';
   delete d.autoStop;record(d,'SIM AUTOBRAKE OFF • '+autoDisarm);
  }
  if(d.reverse&&(!landingRoll||!idle||!powered(s,d,1)||!powered(s,d,2))){
   delete d.reverse;record(d,'SIM REVERSE OFF');
  }
  if(landingRoll&&idle&&q.speedBrake==='ARMED'&&loads(s).spoilers){
   q.speedBrake='UP';record(d,'SIM GROUND SPOILERS UP');
  }
  const rotating=roll&&engineering(f)&&!d.rto&&!correcting;
  const dynamic=d.air&&d.forceModel===1;
  const path=gamma(d),aoa=dynamic?d.pitch-path/rad:rotating?d.pitch:null;
  const polar=flightPolar(f,mass,a,aoa);
  d.margin=polar.limit;
  const gravity=g*vertical/Math.max(30,d.tas*knot);
  const max=Air.maxThrust(a.rho);
  // In SPD the pitch loop manages IAS. Feed forward a nominal climb/descent
  // energy rate for the training thrust command, without a certified thrust map.
  const nominalVS=clip((t.alt-d.alt)*6,-1800,2000)*ft/60;
  // Track the TAS change needed for constant indicated speed in denser air.
  const drift=d.air&&d.vs<0&&(t.descent||t.path?.speed&&!d.speedInt&&t.ias===t.path.speed)?
   Air.tas(t.ias,Air.atmosphere(d.alt+d.vs/60))-Air.tas(t.ias,a):0;
  let acceleration=gravity+drift*knot+(Air.tas(t.ias,a)-d.tas)*knot*speedGain;
  if(t.mode==='VNAV SPD'&&d.ap&&!(f.missionStep===9&&Math.abs(t.alt-d.alt)<400))acceleration=g*nominalVS/Math.max(30,d.tas*knot);
  if(d.vert==='LVL CHG'&&d.ap){
   // Match the pitch loop's nominal climb/descent, including the change
   // in target TAS over one simulated second at constant indicated speed.
   // In climb, pitch sheds excess IAS. Preserve nominal climb power.
   const rate=clip((t.alt-d.alt)*6,-1400,1800);
   const target=Air.tas(t.ias,a);
   const change=Air.tas(t.ias,Air.atmosphere(d.alt+rate/60))-target;
   acceleration=g*rate*ft/60/Math.max(30,d.tas*knot)+knot*(change+(rate>0?Math.max(0,target-d.tas):target-d.tas)*speedGain);
  }
  const demand=clip((polar.drag+mass*acceleration)/max,0,1);
  // demand is a fraction of combined thrust. One available engine is
  // limited to its own half of the combined model, even with A/T engaged.
  const count=Number(powered(s,d,1))+Number(powered(s,d,2));
  const handPlan=manualCap(f);
  const climbPlan=coupledCap(f,t,count);
  // Use remaining climb power for acceleration only below the speed target.
  const assist=climbPlan&&t.mode==='VNAV SPD'?mass*Math.max(0,Air.tas(t.ias,a)-d.tas)*knot*speedGain/max:0;
  const command=d.takeoffPower?1:handPlan?Math.min(demand,(handPlan.n1-20)/80):count===1?Math.min(1,2*demand):climbPlan?Math.min(demand+assist,(climbPlan.n1-20)/80):demand;
  // Explicit two-engine SIM FLARE aid. Never move a manual lever.
  const flareAT=!!(dynamic&&d.ap&&d.at&&d.flareArm&&d.flare&&!d.ga&&count===2);
  const retard=flareAT&&d.vs<0&&d.alt-Air.end(f).elev<=-2*d.vs/60;
  let thrust=0;
  for(const i of [1,2]){
   const run=powered(s,d,i);
   const current=q['thrust'+i]/100;
   const requested=retard?0:flareAT?Math.min(current,command):command;
   const lever=d.at&&!thrustHold(d)?approach(current,run?requested:0,h*Air.spoolRate/80):current,n='n'+i;
   const thrustScale=roll&&f.efb?.external?.model==='LAB2'?ratingLever(f.efb.external.inputs):1;
   if(d.at)q['thrust'+i]=Math.round(10000*lever)/100;
   const demand=d.takeoffPower&&!d.reverse&&!d.revDecay?takeoffDemand(f,i):Air.spoolTarget(d.reverse ? .35 : d.revDecay ? 0 : lever*thrustScale);
   d[n]=approach(d[n],run?demand:0,h*Air.spoolRate);
   const force=run?Math.max(1,Air.netThrust(a.rho,d[n])/2):0;
   thrust+=d.reverse?-force:d.revDecay?0:force;d['ff'+i]=roll&&d.ltoGround?Air.rollFlow(force,f):Air.flow(force,f);
  }
  drawFuel(f,h,d.ff1,d.ff2);
  if(!d.fuel){
   s.eng1=s.eng2='off';s.gen1=s.gen2=s.apuRun=s.apuGen=false;s.apuSelector='OFF';d.ff1=d.ff2=0;
   if(s.starts)s.starts={};settle(s);if(s.units)alignUnits(f);sync(f);
  }
  let braking=q.parkingBrake?1:!loads(s).brakes?0:d.brake||typeof Sim!=='undefined'&&Sim.holdingBrake?.(d)?1:((d.toeL||0)+(d.toeR||0))/200;
  const acc=dynamic||rotating?(thrust*Math.cos(aoa*rad)-polar.drag)/mass-g*Math.sin(path):(thrust-polar.drag)/mass-gravity;
  const normal=dynamic||rotating?(polar.lift+thrust*Math.sin(aoa*rad))*Math.cos(d.bank*rad)/mass-g*Math.cos(path):0;
  const nextPath=path+h*normal/Math.max(1,d.tas*knot);
  // Classroom wheel demand uses the same 0.12 + 4.88 * pedal model.
  const rollingAccel=.12,fullWheelAccel=4.88;
  const autoTarget=landingRoll&&d.autoStop?autoRates[autoSetting(d)]:undefined;
  if(autoTarget)braking=clip((acc+autoTarget-rollingAccel)/fullWheelAccel,0,1);
  if(d.rtoActive)braking=1;
  const resistance=rollingAccel+fullWheelAccel*braking;
  let rolloutDelta;
  const ang=delta(d.wheelTrack??d.heading,d.course)*rad;
  const previousGS=d.gs;
  let vx,vy;
  if(d.air){
   d.tas=clip(d.tas+acc*h/knot,0,a.a*.95);
   vx=horizontal()*Math.cos(ang)+w.along;vy=horizontal()*Math.sin(ang)+w.cross;
   d.gs=Math.hypot(vx,vy);
  }else if(d.inbound?.tow&&TaxiIn.towStep(f,h)){
   vx=vy=0;
  }else{
   d.gs=braking&&!d.gs?0:clip(d.gs+(acc-resistance)*h/knot,0,450);
   if(correcting)d.gs=Math.min(d.gs,Math.max(previousGS,6));
   // Integrate path length over the roll, not at end-of-step speed.
   // If braking reaches zero early, travel only until the stop.
   let meanGS=d.gs;
   if(landingRoll||roll&&d.rto){
    const decel=resistance-acc;
    const fraction=d.gs===0&&decel>0?Math.min(1,previousGS*knot/(decel*h)):1;
    meanGS=(previousGS+d.gs)*.5*fraction;
    // Signed contributions to speed loss (m/s) over the actual moving time.
    // Isolate the drag term already included in flightPolar, never add it twice.
    const dt=h*fraction;
    const spoilerCd=spoilerDrag(s,q);
    const spoiler=polar.drag*spoilerCd/polar.cd;
    if(landingRoll)rolloutDelta={wheel:fullWheelAccel*braking*dt,rolling:rollingAccel*dt,
     drag:(polar.drag-spoiler)/mass*dt,spoiler:spoiler/mass*dt,
     reverse:Math.max(0,-thrust)/mass*dt,forward:-Math.max(0,thrust)/mass*dt,
     gravity:gravity*dt,auto:!!d.autoStop,dt};
   }
   vx=meanGS*Math.cos(ang);vy=meanGS*Math.sin(ang);
   groundAir(f,d,a);
  }
  if(taxi){
   const a=alpha(d),old=d.taxiAlong||0,next=old+vx*h/3600;
   d.taxiOffset=(d.taxiOffset||0)+(a.offset(old*1852)-a.offset(next*1852))/1852;
   d.taxiOffset=(d.taxiOffset||0)+vy*h/3600;
   d.taxiAlong=Math.max(0,Math.min(a.end/1852,next));d.taxi=d.taxiAlong;
   const limit=taxiLimit(d);
   const outside=Math.abs(d.taxiOffset)>.005;
   d.groundStop='';
   const unsafeSpeed=d.gs>limit&&!(braking>0&&d.gs<previousGS);
   if(!a.ready&&d.gs===0&&next*1852>=130&&next*1852<=170&&!outside&&!d.taxiViolation){
    d.alphaStop=true;record(d,'ALPHA A1 STOP');
   }
   const missed=!a.ready&&next*1852>170;
   if(next*1852>a.end||missed||outside||unsafeSpeed){
    d.groundStop=outside?'OFF ALPHA':missed?'MISSED A1':next*1852>a.end?'HOLD LIMIT':'TAXI SPEED';
    if(next*1852>a.end||missed||outside){d.gs=0;groundAir(f,d,a);d.taxiViolation=true}
    if(!unsafeSpeed||outside||missed||next*1852>a.end||!d.speedEvent){
     record(d,d.groundStop);d.errors++;
    }
    if(unsafeSpeed)d.speedEvent=true;
   }
   if(d.gs<=limit)delete d.speedEvent;
   d.atHold=!d.taxiViolation&&d.gs===0&&holdZone(d)&&!outside&&Math.abs(delta(d.heading,d.course))<=3;
  }else if(roll){
   d.runwayMetres=(d.runwayMetres||0)+vx*h*1852/3600;
   d.taxiOffset=(d.taxiOffset||0)+vy*h/3600;
   const limit=rollLimit(f);
   const beyond=d.runwayMetres>limit.metres;
   if(!Number.isFinite(limit.metres)||beyond||Math.abs(d.taxiOffset)>.005){
    d.rollStop=beyond&&limit.name==='ASDA'?'SIM ASDA EXCEEDED':'SIM RUNWAY LIMIT';
    if(d.rto){delete d.rtoActive;record(d,d.rollStop)}
    d.gs=0;groundAir(f,d,a);d.taxiViolation=true;d.rollVerified=false;return;
   }
   if(d.rto&&d.gs===0){
    delete d.rtoActive;
    d.rollStop='RTO STOP • RESET ALPHA';d.taxiViolation=true;d.rollVerified=false;record(d,d.rollStop);return;
   }
  }else if(d.inbound&&f.missionStep===14){
   const angle=delta(d.wheelTrack??d.heading,d.inbound.axis)*rad;
   if(!d.inbound.tow)d.inbound.x+=d.gs*knot*Math.cos(angle)*h;
   if(!d.inbound.tow)d.inbound.y+=(d.inbound.left?-1:1)*d.gs*knot*Math.sin(angle)*h;
  }else{advance(f,vx,vy,h);
   if(((d.geo29&&d.useImport)||departure(f))&&d.dr&&d.air){
    if(!arrivalFrame(f)){const frame=geoFrame(f,d.dr);
    d.along=frame.x;d.cross=frame.y;d.course=frame.bearing;}
   }else{d.along+=vx*h/3600;d.cross+=vy*h/3600}}
  let separating=false;
  if((!rotating||normal>0)&&!correcting&&!taxi&&!d.rto&&!d.air&&!d.touch&&!d.miss&&polar.limit>1.08&&d.pitch>2&&!braking&&(!roll||d.speed>=f.efb.external.vr)){
   if(roll){d.rollVerified=true;delete d.atArm;}
   if(rotating){
    d.forceModel=1;
    separating=true;
   }
   record(d,'AIR • '+Math.round(d.speed)+' KT');d.air=true;d.course=(d.geo29&&d.useImport)||departure(f)?geoFrame(f,Fields[f.dep].coords).bearing:Air.end(f).heading;
  }
  let preContact=null;
  if(d.air){
   const floor=d.along>f.nm/2?Air.end(f).elev:Air.end(f,false).elev;
   if(dynamic||separating){
    // First free tick starts at the runway with no inherited vertical speed.
    d.vs=separating?normal*h*60/ft:d.tas*knot*Math.sin(nextPath)*60/ft;
   }else{
   let desired=d.tas*knot*Math.sin(d.pitch*rad)*60/ft;
   // Zero thrust: drag must be paid for by a loss of altitude or speed.
   // Limit the flight path, not the attitude or stored airspeed.
   let sink=polar.limit<1?-6000*(1-polar.limit):6000;
   if(!thrust){
    const v=d.tas*knot;
    const steady=-polar.drag*v/(mass*g)*60/ft;
    // With hydraulic authority, pitch can still trade kinetic for potential energy.
    desired=steady+(loads(s).controls?desired:0);
   }
   d.vs=approach(d.vs,clip(desired,-6000,sink),h*900);
   }
   d.alt=Math.min(45000,d.alt+(dynamic||separating?(vertical*60/ft+d.vs)/2:d.vs)*h/60);
   if(d.alt>=45000)d.vs=Math.min(d.vs,0);
   d.peak=Math.max(d.peak,d.alt);
   if(f.missionStep===10)d.level=Math.abs(d.alt-(f.plan?f.ofp.fl*100:f.missionCruiseAlt))<100&&Math.abs(d.vs)<150?d.level+h:0;
   Assessment.approach(f,Math.atan2(vy,vx)/rad);
   if(d.alt<=floor&&d.vs<=0){
    preContact={vsFpm:d.vs,pitch:d.pitch,ap:d.ap,at:d.at,flare:!!d.flare,stick:d.stick,tas:d.tas};
    const assisted=!!d.flare;
    record(d,d.ap?'CONTACT • CMD OFF / A-T OFF • TAKE CONTROL':'CONTACT • MANUAL');
    d.alt=floor;d.air=false;d.impact=-d.vs;d.vs=0;disconnect(d);d.stick=d.roll=0;
    d.wheelTrack=wrap(d.course+Math.atan2(vy,vx)/rad);
    if(Crew.gear(f)!==1){Training.mark(f,'GEAR_UP');record(d,'SIM GEAR NOT DOWN');d.errors++}
    Assessment.touchdown(f);
    if(assisted&&d.touch&&loads(s).rudder){d.rollout=true;record(d,'SIM ROLLOUT • STEERING ONLY')}
   }
  }
  const next=Air.atmosphere(d.alt);
  if(!d.air)groundAir(f,d,next);
  else {delete d.headwind;delete d.crosswind;d.mach=d.tas/next.a;d.speed=Air.ias(d.tas,next);}
  if(f.missionStep===8&&!d.rto&&f.efb?.external){
   const card=f.efb.external;
   for(const [key,limit] of [['80 KNOTS',80],['V1',card.v1],['ROTATE',card.vr],['V2',card.v2]]){
    if(d.speed>=limit&&!(d.rollCalls||[]).includes(key)){
     (d.rollCalls??=[]).push(key);record(d,key+' • '+Math.round(d.speed)+' KT');
     if(f.voiceRoll&&typeof speechSynthesis!=='undefined'){
      const phrase=new SpeechSynthesisUtterance(key);phrase.lang='en-US';speechSynthesis.speak(phrase);
     }
    }
   }
  }
  const leg=routeCue(f);
  if(leg&&d.air&&leg.next<leg.list.length-1&&(leg.geo?leg.geo.remaining<=turnLead(f,leg)&&Math.abs(leg.error)<=3:d.along>=leg.b.x&&Math.abs(d.cross-leg.b.y)<=3)){
   const constraint=leg.geo&&f.fmc.geoLimits?.[leg.next];
   const limit=constraint&&legLimit(constraint,f.fmc.v.crzFL);
   if(limit)record(d,crossingReport(d,leg.b.name,limit,leg.error));
   const lead=leg.geo?.remaining>0;
   const snapshot=leg.geo?' · XTK '+Math.abs(leg.error).toFixed(2)+' NM · '+(lead?'LEAD ':'PAST ')+Math.abs(leg.geo.remaining).toFixed(2)+' NM':'';
   d.fixIndex=leg.next;
   record(d,(lead?'SIM FLY BY ':'SIM FIX ')+leg.b.name+snapshot);
   // Preserve geographic sequencing after the general event ring rolls over.
   if(leg.geo){
    d.navHistory??=[];
    if(limit)d.navHistory.push(d.events.at(-2));
    d.navHistory.push(d.events.at(-1));
    if(d.navHistory.length>400)d.navHistory.splice(0,d.navHistory.length-400);
   }
  }
  while(d.leg<5&&d.along>=f.nm*(d.leg+1)/5&&Math.abs(leg?.error??d.cross)<=3)d.leg++;
  // Reflect crossings in a paused frame as well as on the next RUN.
  if(f.missionStep===9&&d.air){if(d.eoCue)d.speedRising=d.speed>beforeSpeed;updateDeparture(f)}
  cabinTick(f,h);d.time+=h;Assessment.sample(f,h);
  if(landingRoll&&d.gs<1){if(d.autoStop)autoDisarm='ROLL END';delete d.autoStop;delete d.reverse}
  return {clbCapN1:handPlan?.n1??climbPlan?.n1,commandFraction:command,flareAT,retard,cl:polar.cl,cd:polar.cd,inducedCd:polar.induced,forceAoA:aoa,normal,groundRelief:polar.relief,liftN:polar.lift,dragN:polar.drag,thrustN:thrust,braking,targetIAS:t.ias,preContact,rolloutDelta,autoTarget,autoDisarm,limit:polar.limit,accelBeforeBrakes:acc};
 }
 return {runwayMargin,rollLimit,flapCue,accelerationHeight,pointAt,approachGate,autoRates,autoSetting,flareContinuation,activeArrival,arrivalPlan,startArrival,tod,finalTrend,idleRate,cruisePreselect,descentRelease,phase,balance,engineering,interceptHeading,flapLimit,departure,climbIndication,manualCap,takeoffDemand,thrustHold,alpha,holdZone,groundAir,taxiLimit,resetIntervention,profile,captures,record,rates,initial,valid,select,sync,target,warnings,tick};
})();
