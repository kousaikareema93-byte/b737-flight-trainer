// Opt-in diagnostics only. Neither flight saves nor checkpoints contain recorder state.
const FDR=(()=>{
 let active=null,db,failed=false,queue=Promise.resolve();
 function open(){
  return db??=new Promise((resolve,reject)=>{
   const req=indexedDB.open('trainer-fdr-v1',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('segments',{keyPath:['id','run','part']});
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>resolve(req.result);
  });
 }
 function show(){
  const el=document.querySelector('#fdrStatus');
  if(el)el.textContent=failed?'FDR · STORAGE ERROR · تحقق من مساحة التخزين':active?'FDR REC · '+active.count:'FDR OFF';
 }
 function fail(){failed=true;active=null;show()}
 function flush(){
  if(!active?.rows.length)return;
  const {id,run,rows}=active,part=active.part++;
  active.rows=[];
  queue=queue.then(async()=>{
   const conn=await open();
   await new Promise((resolve,reject)=>{
    const tx=conn.transaction('segments','readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    tx.objectStore('segments').add({id,run,part,rows});
   });
  }).catch(fail);
 }
 function stop(){flush();active=null;show()}
 function toggle(){
  if(active){stop();return}
  const f=f0();
  if(!f?.motion||UI.inspect||f.completed)return;
  failed=false;
  active={id:f.id,run:Date.now(),rows:[],part:0,count:0,last:-Infinity};
  sample(f,'START');flush();show();
 }
 function frame(f,event,forces){
   const d=f.motion,q=f.tq,s=f.sys;
   const h=d.alt-Air.end(f,d.along>f.nm/2).elev;
   const engines=[1,2].map(i=>{
    const {phase,n1,n2,egt,ff}=engineData(f,i);
    return {phase,n1,n2,egt,ffKgH:ff,lever:q['thrust'+i]};
   });
   // Flight path from kinematics, not commanded pitch. No measured AoA or terrain.
   const tas=forces?.preContact?.tas??d.tas;
   const vs=forces?.preContact?.vsFpm??d.vs;
   const ratio=vs*.3048/60/(tas*1852/3600);
   const path=(d.air||forces?.preContact)&&Math.abs(ratio)<=1?Math.asin(ratio)*180/Math.PI:null;
   const t=d.air&&f.fmc?.v?Motion.target(f):null;
   const fms=t?{phase:Motion.phase(f),release:Motion.descentRelease(f)??undefined,descent:t.descent,mode:t.mode,ias:t.ias,alt:t.alt,mcpAlt:f.mcp?.altitude,
    crzFL:f.fmc.v.crzFL,mach:f.fmc.v.crzMach??null,level:d.vnavLevel??null,restriction:t.limit?.name,legLimit:t.limit?.raw,constraintIssue:t.path?.issue,
    speedIntervention:!!d.speedInt,leg:d.leg,fix:d.fixIndex,clbIAS:f.fmc.v.clbIAS,desIAS:f.fmc.v.desIAS}:null;
   return {fms,ilsExercise:!!s.ilsExercise,ils:d.air&&s.ilsExercise?Crew.deviations(f):null,
    tankKg:tanks(f),apuState:s.apuSelector,apuPhase:s.apuPhase,apuSeconds:s.apuTicks,buses:grid(s).ac,leverN1:d.takeoffPower?[1,2].map(i=>Motion.takeoffDemand(f,i)):null,atArmed:!!d.atArm,takeoffPower:!!d.takeoffPower,thrustHold:Motion.thrustHold(d),n1Limit:f.fmc?.n1?+f.fmc.v.n1to:null,pitchRate:d.longitudinal?.rate,cg:d.longitudinal?.cg,energyJkg:9.80665*h*.3048+.5*(tas*1852/3600)**2,aoaDeg:d.forceModel&&path!==null?d.pitch-path:null,pathDeg:path,pitchMinusPathDeg:path===null?null:d.pitch-path,
    pitchTerms:event?undefined:d.longitudinal?.terms,reduceFtAGL:d.reduceCue??null,accelFtAGL:d.accelCue??null,
    energyApproved:!!(f.fmc?.energy&&EnergyPlan.active(f)),manualClb:!!d.manualClb,
    elevator:d.longitudinal?.elevator,moment:d.longitudinal?.moment,time:d.time,systems:f.sysTime||0,stage:f.missionStep+1,event:event||'TICK',
    air:d.air,ias:d.speed,tas:d.tas,gs:d.gs,mach:d.mach,altFt:d.alt,fieldHeightFt:h,vsFpm:d.vs,
    apuRun:!!s.apuRun,apuKgH:apuFlowKgH(f),totalFlowKgH:d.ff1+d.ff2+apuFlowKgH(f),
    simFlareContinuation:Motion.flareContinuation(f),arrivalStep:d.arrStep,arrivalRwy:d.arrStep!=null?f.plan.arrival:undefined,
    pitch:d.pitch,bank:d.bank,stick:d.stick,trim:q.labTrim,heading:d.heading,track:d.trackT,
    lnavArmed:!!d.armNav,vector:d.vector?.phase,vectorHeading:d.vector?.heading,geoDeparture:!!d.geoDeparture,geoTurn:!!d.geoTurn,position:d.dr?.slice(),course:d.course,crossNm:d.cross,alongNm:d.along,wind:Air.flightWind(f,d.course),
    kg:f.loadsheet.zfw+d.fuel,fuel:d.fuel,burn:d.burn,engines,forces,
    ap:d.ap,at:d.at,lat:d.lat,vert:d.vert,fdL:f.mcp?.fdL,fdR:f.mcp?.fdR,mcpIAS:f.mcp?.ias,
    flapSel:q.flaps,flapAct:d.flapActual,hydB:hydPressure(s,'B'),gear:d.gearTravel,
    ga:d.ga,gaStep:d.gaFlow?.step,flare:!!d.flare,rollout:!!d.rollout,spoiler:q.speedBrake,reverse:!!d.reverse,
    ground:d.inbound?{...d.inbound}:null,tiller:d.tiller,rudder:d.rudder,park:q.parkingBrake,lock:d.brake,pedal:Sim.holdingBrake(d),
    autoBrake:!!d.autoStop,brakeL:d.toeL,brakeR:d.toeR,
    impactFpm:event==='CONTACT'?d.impact:null};
 }
 function sample(f,event='',forces=null){
  if(!active||!f?.motion)return;
  if(active.id!==f.id){stop();return}
  try{
   const d=f.motion,q=f.tq,s=f.sys;
   const h=d.alt-Air.end(f,d.along>f.nm/2).elev;
   const state=[f.missionStep,d.air,d.ap,d.at,d.lat,d.vert,d.vnavLevel,d.speedInt,d.ga,d.flare,d.rollout,d.gearSel,q.flaps,q.speedBrake,d.reverse,d.autoStop].join('/');
   // Preserve every 100 ms physics tick on the ground after contact,
   // including an off-pavement miss and the final low-speed brake sample.
   const landingRoll=!d.air&&f.missionStep===13&&(d.touch||d.miss);
   if(!event&&!landingRoll&&!(Motion.engineering(f)&&[8,9].includes(f.missionStep))&&!d.ga&&!d.inbound&&active.state===state&&!(d.air&&h<1000)&&d.time-active.last<.99999)return;
   const row=frame(f,event,forces);
   active.state=state;active.last=d.time;active.rows.push(row);active.count++;
   if(active.rows.length>=64||event==='CONTACT')flush();
  }catch{fail()}
 }
 async function save(){
  const f=f0(),id=f.id;
  flush();await queue;
  try{
   const conn=await open(),store=conn.transaction('segments').objectStore('segments');
   // Serialize one IndexedDB segment at a time. Avoid materializing an
   // entire multi-hour flight twice (object graph plus indented JSON).
   const header=JSON.stringify({type:'trainer-fdr',schema:1,build:APP_BUILD,id,flight:f.no});
   const chunks=[header.slice(0,-1)+',"parts":['];
   await new Promise((resolve,reject)=>{
    const req=store.openCursor(IDBKeyRange.bound([id],[id,[]]));
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
     const cursor=req.result;
     if(!cursor)return resolve();
     try{
      chunks.push(new Blob([chunks.length>1?',':'',JSON.stringify(cursor.value)]));
      cursor.continue();
     }catch(err){reject(err)}
    };
   });
   if(chunks.length===1)return note('FDR · لا تسجيل لهذه الرحلة');
   chunks.push(']}');
   const link=document.createElement('a');
   const url=URL.createObjectURL(new Blob(chunks,{type:'application/json'}));
   link.href=url;link.download=f.no+'-FDR.json';
   try{link.click()}finally{setTimeout(()=>URL.revokeObjectURL(url),60000)}
  }catch{note('FDR · فشل التصدير. تحقق من مساحة التخزين ثم أعد المحاولة.')}
 }
 let started;
 function panel(f){
  if(active&&active.id!==f.id)stop();
  if(Motion.engineering(f)&&started!==f.id&&!active&&!f.completed&&!UI.inspect){started=f.id;toggle()}
  return (Motion.engineering(f)?'<b>ENGINEERING • EXPERIMENTAL</b>':'')+'<section class="card"><b id="fdrStatus">FDR '+(failed?'STORAGE ERROR':active?'REC · '+active.count:'OFF')+'</b> · Flight Data Recorder · مسجّل بيانات الرحلة'+
   '<p>محلي لهذا المعرّف على دفعات حسب مساحة التخزين المتاحة. صدّر قبل حذف بيانات المتصفح. يبدأ التسجيل يدوياً بعد إعادة التحميل.</p>'+
   (f.completed?'':'<button class="btn" onclick="FDR.toggle()">REC / STOP</button>')+
   '<button class="btn" onclick="FDR.save()">FDR JSON</button></section>';
 }
 addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
 return {frame,sample,panel,save,toggle,flush,show};
})();
