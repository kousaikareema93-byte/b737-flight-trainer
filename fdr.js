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
    pitchTerms:event?undefined:d.longitudinal?.terms,reduceFtAGL:d.redAFE??d.reduceCue??null,accelFtAGL:Motion.accelerationHeight(f)??null,eoAccelFtAFE:d.eoCue??null,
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
    rtoActive:!!d.rtoActive,rtoArmed:!!d.rtoArmed,autoBrake:!!d.autoStop,autoLevel:Motion.autoSetting(d),brakeL:d.toeL,brakeR:d.toeR,
    runwayMargin:Motion.runwayMargin(f),
    runwayContact:event==='CONTACT'&&f.plan?{runway:f.plan.arrival,arr:f.arr,alongM:d.offset,crossM:d.lateral,
     lengthM:Air.end(f).length-Air.end(f).displaced,widthM:Air.end(f).width,arrivalStep:d.arrStep}:undefined,
    impactFpm:event==='CONTACT'?d.impact:null};
 }
 function sample(f,event='',forces=null){
  if(!active||!f?.motion)return;
  if(active.id!==f.id){stop();return}
  try{
   const d=f.motion,q=f.tq,s=f.sys;
   const h=d.alt-Air.end(f,d.along>f.nm/2).elev;
   const state=[f.missionStep,d.air,d.ap,d.at,d.lat,d.vert,d.vnavLevel,d.speedInt,d.ga,d.flare,d.rollout,d.gearSel,q.flaps,q.speedBrake,d.reverse,d.autoStop,d.rtoArmed,d.rtoActive].join('/');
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
 // Detached, local replay. Never feed imported rows into Motion or persistence.
 // Last observed downward crossings, not interpolated radio-altimeter data.
 function landingSamples(rows){
  const hits=rows.filter(r=>r.event==='CONTACT');
  if(hits.length!==1)return [];
  const td=hits[0],result=[td];
  let gate=0,next=td;
  const gates=[10,20,30,50,100,200,500];
  if(!Number.isFinite(td.fieldHeightFt))return result;
  for(let i=rows.indexOf(td)-1;i>=0&&gate<gates.length;i--){
   const r=rows[i];
   if(r.event!=='TICK')continue;
   if(!r.air||next.time-r.time>1.01||!Number.isFinite(r.fieldHeightFt))break;
   if(r.fieldHeightFt>=gates[gate]&&next.fieldHeightFt<gates[gate]){
    result.push(r);
    while(gate<gates.length&&r.fieldHeightFt>=gates[gate])gate++;
   }
   next=r;
  }
  return result.reverse();
 }
 async function readRecording(file){
   const log=JSON.parse(await file.text());
   if(log?.type!=='trainer-fdr'||log.schema!==1||typeof log.id!=='string'||!Array.isArray(log.parts)||!log.parts.length)throw Error();
   const runs=new Map();
   for(const part of log.parts){
    if(part.id!==log.id||!Number.isSafeInteger(part.run)||!Array.isArray(part.rows)||!part.rows.length)throw Error();
    if(!runs.has(part.run))runs.set(part.run,{next:0,rows:[]});
    const run=runs.get(part.run);
    if(part.part!==run.next++)throw Error();
    for(const r of part.rows){
     if(!Number.isFinite(r?.time)||r.time<0||r.time<run.rows.at(-1)?.time||typeof r.event!=='string')throw Error();
     if(r.engines!=null&&(!Array.isArray(r.engines)||r.engines.some(e=>!e||typeof e!=='object')))throw Error();
     run.rows.push(r);
    }
   }
   return {log,runs};
 }
 async function replay(input){
  const file=input.files[0],root=document.getElementById('flightReplay');
  if(!file||!root)return;
  input.value='';
  const pane=document.createElement('div');root.replaceChildren(pane);
  pane.textContent='جارٍ فحص التسجيل…';
  try{
   const {log,runs}=await readRecording(file);
   if(!pane.isConnected)return;
   pane.dir='ltr';
   pane.innerHTML=`<strong></strong>
    <label>Run <select data-run></select></label>
    <label>Compare <select data-compare style="max-width:100%"><option value="">Off</option></select></label>
    <label>ملف مقارنة FDR <input type="file" accept=".json" data-second style="max-width:100%"></label>
    <span data-notice role="status"></span>
    <label>Align <select data-anchor><option value="">Run start</option><option>CONTACT</option><option>LIFTOFF</option></select></label>
    <label>Event <select data-event style="max-width:100%"></select></label>
    <label>Trace <select data-channel></select></label>
    <div data-scale style="color:#ffe2a3"></div>
    <svg viewBox="0 0 320 104" style="background:#102637;width:100%;display:block" aria-label="FDR time series">
     <path fill="none" stroke="#6fe5cd" stroke-width="1.25"/>
     <path fill="none" stroke="#ffa5c5" stroke-width="1.25" stroke-dasharray="4 2"/>
     <path stroke="#ffd385" d="M0 0V104"/>
    </svg>
    <input aria-label="FDR sample" type="range" min="0" style="width:100%;height:38px">
    <button class="btn" data-back>−1</button><button class="btn" data-play>▶ 1×</button><button class="btn" data-next>+1</button>
    <details data-analysis><summary>Final approach · SIM field height</summary>
    <p>عينات قبل عبور الارتفاع فوق مستوى المدرج التدريبي. اضغط صفاً للانتقال إلى العينة. التوقيت بالثواني نسبةً للملامسة.</p>
    <p>تغيّر الطاقة النوعية من عينة عبور 50 قدماً إلى آخر عينة جوية متصلة. يشمل الارتفاع والسرعة الجوية الحقيقية.</p>
    <div data-energy style="white-space:pre-wrap;color:#ffe2a3"></div>
    <div data-gates></div></details>
    <output style="display:block;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.6 monospace;color:#bceae6"></output>`;
   const get=s=>pane.querySelector(s),run=get('[data-run]'),events=get('[data-event]'),metric=get('[data-channel]'),seek=get('input[type=range]'),play=get('[data-play]');
   const traces={ias:'IAS kt',altFt:'ALT ft',fieldHeightFt:'SIM FIELD ft',vsFpm:'VS fpm',pitch:'Pitch °',pitchRate:'Pitch rate °/s',stick:'Yoke',fuel:'Fuel kg',flapAct:'Flaps',crossNm:'XTK NM',gs:'GS kt',
    wheel:'Wheel decel m/s²',reverseDecel:'Reverse decel m/s²',autoActive:'SIM autobrake active 0/1',
    energyJkg:'Specific energy J/kg',thrustN:'Net thrust N',dragN:'Drag N',totalFlowKgH:'Fuel incl. APU kg/h',n1L:'L N1 %',n1R:'R N1 %',
    flowL:'L fuel kg/h',flowR:'R fuel kg/h',elevator:'Elevator °',aoaDeg:'AOA °',pathDeg:'Flight path °',targetIAS:'FMS IAS kt'};
   // CONTACT includes a pre-impact snapshot. Use the same sample on chart and readout.
   function value(r){
    const dv=r.forces?.rolloutDelta;
    switch(metric.value){
     case 'autoActive':return typeof dv?.auto==='boolean'?Number(dv.auto):null;
     case 'wheel':case 'reverseDecel':{
      const loss=metric.value==='wheel'?dv?.wheel:dv?.reverse;
      return Number.isFinite(loss)&&Number.isFinite(dv.dt)&&dv.dt>0?loss/dv.dt:null;
     }
     case 'vsFpm':case 'stick':return r.forces?.preContact?.[metric.value]??r[metric.value];
     case 'thrustN':case 'dragN':return r.forces?.[metric.value];
     case 'n1L':case 'n1R':return r.engines?.[metric.value==='n1L'?0:1]?.n1;
     case 'flowL':case 'flowR':return r.engines?.[metric.value==='flowL'?0:1]?.ffKgH;
     case 'targetIAS':return r.fms?.ias;
     default:return r[metric.value];
    }
   }
   for(const [k,label] of Object.entries(traces))metric.add(new Option(label,k));
   get('strong').textContent=[log.flight,log.build,log.id].join(' · ');
   const groups=Array.from(runs.values());
   groups.forEach((g,i)=>run.add(new Option((i+1)+' · '+g.rows.length+' samples',i)));
   const compare=get('[data-compare]');
   groups.forEach((g,i)=>compare.add(new Option('Pink · '+(i+1),i)));
   const anchor=get('[data-anchor]'),second=get('[data-second]'),notice=get('[data-notice]');
   const primaryCount=groups.length;
   let rows,frame,position=0,other,offset=0,primaryEvent,otherEvent;
   second.onchange=async()=>{
    const file=second.files[0];
    if(!file)return;
    second.value='';second.disabled=true;stop();
    notice.textContent='جارٍ التحقق…';
    try{
     const extra=await readRecording(file);
     if(!pane.isConnected)return;
     groups.length=primaryCount;
     compare.options.length=primaryCount+1;
     let i=0;
     for(const g of extra.runs.values()){
      compare.add(new Option('Pink · '+extra.log.flight+' · '+(++i),groups.length));
      groups.push(g);
     }
     compare.value=String(primaryCount);
     notice.textContent=[extra.log.flight,extra.log.build].join(' · ');
     chart();
    }catch{notice.textContent='ملف المقارنة غير صالح'}
    finally{second.disabled=false}
   };
   const elapsedAt=(series,r)=>r.time-series[0].time+(series===other?offset:0);
   function nearest(elapsed){
    if(!other)return;
    const t=other[0].time+elapsed-offset;
    if(otherEvent&&rows[position]===primaryEvent)return otherEvent;
    if(t<other[0].time||t>other.at(-1).time)return;
    let l=0,h=other.length-1;
    while(l<h){
     const m=(l+h)>>1;
     if(other[m].time<t)l=m+1;else h=m;
    }
    return l&&t-other[l-1].time<other[l].time-t?other[l-1]:other[l];
   }
   const number=n=>Number.isFinite(n)?Number(n.toFixed(2)):'—';
   const x=t=>320*(t-rows[0].time)/(rows.at(-1).time-rows[0].time||1);
   function stop(){cancelAnimationFrame(frame);frame=0;play.textContent='▶ 1×'}
   function show(i){
    position=Math.min(rows.length-1,Math.max(0,i));seek.value=position;
    const r=rows[position],c=r.forces?.preContact;
    get('path:last-child').setAttribute('transform','translate('+x(r.time)+' 0)');
    events.value=r.event==='TICK'?'':String(position);
    const match=nearest(r.time-rows[0].time);
    const engine=(r.engines||[]).map(e=>number(e.n1)+'%').join('/');
    get('output').textContent=[
     '#'+(position+1)+' · '+number(r.time)+' s · '+r.event,
     traces[metric.value]+' '+number(value(r))+(other?(match?' · Pink '+number(value(match))+' @ '+number(match.time-other[0].time)+' s elapsed':' · Pink —'):''),

     match?.event==='CONTACT'?'Pink TD '+number(match.impactFpm)+' fpm · AP '+(match.forces?.preContact?.ap??'—')+' AT '+(match.forces?.preContact?.at??'—')+' FLARE '+(match.forces?.preContact?.flare??'—'):'',
     'IAS '+number(r.ias)+' · GS '+number(r.gs)+' kt · VS '+number(c?.vsFpm??r.vsFpm)+' fpm',
     'PITCH '+number(r.pitch)+'° · YOKE '+number(c?.stick??r.stick)+' · N1 '+engine,
     'FUEL '+number(r.fuel)+' kg · FLAPS '+number(r.flapAct)+' · '+(r.lat||'—')+' / '+(r.vert||'—'),
     'BRAKE '+number(r.forces?.braking)+' · LOCK '+(r.lock??'—')+' · PARK '+(r.park??'—'),
     r.event==='CONTACT'?'TD '+number(r.impactFpm)+' fpm · pre-contact AP '+(c?.ap??'—')+' AT '+(c?.at??'—')+' FLARE '+(c?.flare??'—'):''
    ].join('\n');
   }
   function chart(){
    other=compare.value===''?null:groups[+compare.value].rows;
    offset=0;primaryEvent=otherEvent=null;
    anchor.disabled=!other;
    let unavailable=false;
    if(other&&anchor.value){
     const events=series=>series.filter(r=>r.event===anchor.value);
     const a=events(rows),b=events(other);
     if(a.length!==1||b.length!==1){
      other=null;
      unavailable=true;
     }else{
     primaryEvent=a[0];otherEvent=b[0];
     offset=(primaryEvent.time-rows[0].time)-(otherEvent.time-other[0].time);
    }
    }
    get('[data-energy]').textContent=[energySummary(rows,'Primary'),other?energySummary(other,'Pink'):''].filter(Boolean).join('\n');
    const duration=rows.at(-1).time-rows[0].time;
    let lo=Infinity,hi=-Infinity;
    const tracesToDraw=[rows,other||[]];
    for(const series of tracesToDraw)for(const r of series){
     if(elapsedAt(series,r)<0)continue;
     if(elapsedAt(series,r)>duration)break;
     const z=value(r);
     if(Number.isFinite(z)){lo=Math.min(lo,z);hi=Math.max(hi,z)}
    }
    get('[data-scale]').textContent=unavailable?'يلزم حدث واحد في كل تسجيل · '+anchor.value:hi>=lo?traces[metric.value]+' · MIN '+number(lo)+' · MAX '+number(hi)+' · '+number(duration)+' s':'No recorded samples';
    tracesToDraw.forEach((series,i)=>{
     let path='',pen='M';
     for(const r of series){
      const elapsed=elapsedAt(series,r);
      if(elapsed<0)continue;
      if(elapsed>duration)break;
      const z=value(r);
      if(!Number.isFinite(z)){pen='M';continue}
      path+=pen+(320*elapsed/(duration||1)).toFixed(2)+' '+(hi===lo?52:98-92*(z-lo)/(hi-lo)).toFixed(2);
      pen='L';
     }
     pane.querySelectorAll('path')[i].setAttribute('d',path);
    });
    show(position);
   }
   anchor.onchange=compare.onchange=chart;
   // Independent speed integral. Along-axis displacement determines runway remaining.
   function rolloutSummary(series,td){
    let last=td,distance=0,complete=true;
    const loss={wheel:0,rolling:0,drag:0,spoiler:0,reverse:0,forward:0,gravity:0};
    let autoWheel=0,autoSeconds=0,unloaded=0;
    for(let i=series.indexOf(td)+1;i<series.length;i++){
     const r=series[i];
     if(r.event!=='TICK')continue;
     const dt=r.time-last.time;
     if(r.air||dt<=0||dt>.11||![r.gs,last.gs].every(v=>Number.isFinite(v)&&v>=0))break;
     const dv=r.forces?.rolloutDelta;
     const validStep=dv&&Number.isFinite(dv.dt)&&dv.dt>0&&dv.dt<=dt+1e-7;
     if(!validStep||typeof dv.auto!=='boolean'||!Object.keys(loss).every(k=>Number.isFinite(dv[k])))complete=false;
     if(complete){
      for(const key of Object.keys(loss))loss[key]+=dv[key];
      if(dv.auto){
       autoWheel+=dv.wheel;
       autoSeconds+=dv.dt;
       if(dv.wheel===0)unloaded+=dv.dt;
      }
     }
     distance+=(last.gs+r.gs)*1852/7200*(validStep&&r.gs===0?dv.dt:dt);
     if(r.gs<1){
      const elapsed=r.time-td.time;
      const lines=['GS <1 kt · '+number(elapsed)+' s · path '+number(distance)+' m · avg decel '+number((td.gs-r.gs)*1852/3600/elapsed)+' m/s²'];
      if(complete){
       const residual=(td.gs-r.gs)*1852/3600-Object.values(loss).reduce((a,b)=>a+b,0);
       if(Math.abs(residual)<.001){
        if(autoSeconds>0)lines.push('SIM AUTOBRAKE '+number(autoSeconds)+' s · zero wheel demand '+number(unloaded)+' s',
         'قد يكفي السحب والدفع العكسي لتحقيق التباطؤ دون ضغط فرامل العجلات.');
        lines.push('SIM Δspeed m/s · positive slows aircraft',
         'Wheel '+number(loss.wheel)+' (auto '+number(autoWheel)+') · Rolling '+number(loss.rolling),
         'Aero '+number(loss.drag)+' · Spoilers '+number(loss.spoiler),
         'Reverse '+number(loss.reverse)+' · Forward '+number(loss.forward)+' · Gravity '+number(loss.gravity));
       }else lines.push('Δspeed mismatch · check FDR continuity');
      }
      const rw=td.runwayContact;
      if(rw&&[td.alongNm,r.alongNm,rw.lengthM,rw.alongM].every(Number.isFinite)){
       const along=(r.alongNm-td.alongNm)*1852;
       lines.push('Roll along axis '+number(along)+' m · SIM remaining '+number(rw.lengthM-rw.alongM-along)+' m');
      }
      return lines.join('\n');
     }
     last=r;
    }
    return 'Roll incomplete · requires continuous samples through GS <1 kt';
   }
   function energySummary(series,label){
    const samples=landingSamples(series),td=samples.at(-1);
    if(!td)return '';
    const lines=[label+' · SIM CONTACT'];
    const rw=td.runwayContact;
    if(rw&&[rw.alongM,rw.crossM,rw.widthM,rw.lengthM].every(Number.isFinite)){
     lines.push(rw.arr+' '+rw.runway+' · SIM THR '+number(rw.alongM)+' m · XTK '+number(rw.crossM)+' m · remaining '+number(rw.lengthM-rw.alongM)+' m');
    }else if(Number.isFinite(td.crossNm)){
     lines.push('Recorded XTK '+number(td.crossNm*1852)+' m · runway frame unconfirmed');
    }
    lines.push(rolloutSummary(series,td));
    const start=samples.findLast(r=>r!==td&&r.fieldHeightFt>=50);
    if(!start)return lines.join('\n');
    const seg=series.slice(series.indexOf(start),series.indexOf(td)).filter(r=>r.air&&r.event==='TICK');
    const end=seg.at(-1);
    if(seg.length<2||seg.some((r,i)=>i&&r.time-seg[i-1].time>.11)||td.time-end.time>.11)return lines.join('\n');
    const diff=k=>[start[k],end[k]].every(Number.isFinite)?number(end[k]-start[k]):'—';
    lines.push(number(start.fieldHeightFt)+' → '+number(end.fieldHeightFt)+' ft · '+number(end.time-start.time)+' s',
     'ΔIAS '+diff('ias')+' kt · ΔVS '+diff('vsFpm')+' fpm · ΔE '+diff('energyJkg')+' J/kg');
    return lines.join('\n');
   }
   function finalSamples(){
    const panel=get('[data-gates]'),samples=landingSamples(rows);
    panel.replaceChildren();
    if(!samples.length){panel.textContent='يلزم تسجيل ملامسة واحدة';return}
    const td=samples.at(-1);
    for(const r of samples){
     const button=document.createElement('button'),pre=r.forces?.preContact;
     button.className='btn';
     button.style.cssText='display:block;width:100%;white-space:normal;text-align:left;margin:4px 0';
     button.textContent=[
      r===td?'CONTACT':number(r.fieldHeightFt)+' ft',
      number(r.time-td.time)+' s',number(r.ias)+' kt',number(pre?.vsFpm??r.vsFpm)+' fpm',
      'Pitch '+number(pre?.pitch??r.pitch)+'°','Yoke '+number(pre?.stick??r.stick),
      'N1 '+(r.engines||[]).map(e=>number(e.n1)).join('/')+'%',
      'AP '+(pre?.ap??r.ap??'—'),'AT '+(pre?.at??r.at??'—'),'SIM FLARE '+(pre?.flare??r.flare??'—')
     ].join(' · ');
     button.onclick=()=>{stop();show(rows.indexOf(r));get('[data-analysis]').open=false;seek.scrollIntoView({block:'center'})};
     panel.append(button);
    }
   }
   run.onchange=()=>{
    compare.value='';
    for(const opt of compare.options)opt.disabled=opt.value===run.value;
    stop();position=0;rows=groups[+run.value].rows;seek.max=rows.length-1;
    finalSamples();
    events.replaceChildren(new Option('Select event',''));
    rows.forEach((r,i)=>{if(r.event!=='TICK')events.add(new Option(number(r.time)+' s · '+r.event,i))});
    chart();
   };
   metric.onchange=chart;
   events.onchange=()=>{stop();if(events.value!=='')show(+events.value)};
   seek.oninput=()=>{stop();show(+seek.value)};
   get('[data-next]').onclick=()=>{stop();show(position+1)};
   get('[data-back]').onclick=()=>{stop();show(position-1)};
   play.onclick=()=>{
    if(frame)return stop();
    if(position===rows.length-1)show(0);
    const t=performance.now(),start=rows[position].time;
    play.textContent='Ⅱ';
    function advance(now){
     if(!pane.isConnected)return stop();
     let next=position;
     while(next+1<rows.length&&rows[next+1].time<=start+(now-t)/1000)next++;
     if(next!==position)show(next);
     if(position===rows.length-1)return stop();
     frame=requestAnimationFrame(advance);
    }
    frame=requestAnimationFrame(advance);
   };
   run.onchange();
  }catch{pane.textContent='تعذّر قراءة تسجيل FDR كامل ومتسلسل. تحقق من الملف والأجزاء.'}
 }
 return {replay,frame,sample,panel,save,toggle,flush,show};
})();
