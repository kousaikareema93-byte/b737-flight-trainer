const Assessment=(()=>{
 function init(d){
  d.stats??={air:0,cmd:0,at:0,lnav:0,vnav:0,radio:0,modes:0,mcp:0,throttle:0,pedestal:0};
  if(d.trace)return;
  d.trace=[];d.findings=[];d.ga=0;d.attempts=0;
  const a=Air.atmosphere(d.alt);
  d.gs=d.speed;d.tas=Air.tas(d.speed,a);d.mach=d.tas/a.a;d.margin=0;
 }
 function valid(d){
  if(!Object.hasOwn(d,'trace'))return !Object.hasOwn(d,'stats')&&!Object.hasOwn(d,'wheelTrack');
  if(d.contactLda!==undefined&&!['NOT USED','UNVERIFIED'].includes(d.contactLda)&&
     !(Number.isFinite(d.contactLda)&&d.contactLda>0))return false;
  if(d.wheelTrack!=null&&(!Number.isFinite(d.wheelTrack)||d.wheelTrack<0||d.wheelTrack>=360))return false;
  if(d.stats!=null&&!['air','cmd','at','lnav','vnav','radio','modes','mcp','throttle','pedestal'].every(k=>Number.isFinite(d.stats[k])&&d.stats[k]>=0))return false;
  return [d.gs,d.tas,d.mach,d.margin,d.attempts].every(x=>Number.isFinite(x)&&x>=0)&&d.gs<1000&&d.tas<1000&&d.mach<=1.1&&
   [0,1,2].includes(d.ga)&&Array.isArray(d.trace)&&d.trace.length<=1500&&
   d.trace.every(r=>Array.isArray(r)&&r.length===8&&r.every(Number.isFinite))&&
   Array.isArray(d.findings)&&d.findings.every(x=>typeof x==='string')&&
   ['offset','lateral','stop','contactTime','contactGS'].every(k=>d[k]==null||Number.isFinite(d[k]));
 }
 function flag(d,label){
  if(!d.findings.includes(label)){d.findings.push(label);d.errors++;Motion.record(d,label)}
 }
 // Local training corridor. Distances are straight segments, excluding turn arcs.
 function missed(f){
  const d=f.motion,axis=f.nm-d.along,out=d.ga===1,turn=23;
  const left=out?Math.max(0,turn-axis):0;
  const path=left+Math.hypot(axis+left,d.cross);
  const label=out?'GA OUTBOUND · '+left.toFixed(2)+' NM TO TURN AT '+turn+' NM':
   'GA INBOUND · XTK '+Math.abs(d.cross).toFixed(3)+' NM';
  return {axis,left,path,turn,label};
 }
 function approach(f,track){
  const d=f.motion,r=Air.end(f),agl=d.alt-r.elev,q=tqState(f);
  if(d.ga===1&&missed(f).left===0){d.ga=2;Motion.record(d,'GA INBOUND • INTERCEPT')}
  if(d.ga===2&&Math.abs(track)<3&&Math.abs(d.cross)<.05){d.ga=0;Motion.record(d,'GA FINAL • AXIS CAPTURED')}
  if(d.ga||f.missionStep<12||agl>1000||agl<50)return;
  d.checked=true;
  if(d.speed<130||d.speed>175)Training.mark(f,'SPEED');
  if(Math.abs(track)>5||Math.abs(agl-318*(f.nm+.22-d.along))>150)Training.mark(f,'PATH');
  if(![30,40].includes(d.flapActual??q.flaps)||q.speedBrake!=='ARMED')Training.mark(f,'CONFIG');
  if(d.speed<130||d.speed>175)flag(d,'APP SPEED');
  if(Math.abs(track)>5||Math.abs(d.cross)*1852>r.width/2&&r.width)flag(d,'APP ALIGNMENT');
  if(d.vs< -1100||d.vs> -300)flag(d,'APP RATE');
  if(Math.abs(agl-318*(f.nm+.22-d.along))>150)flag(d,'APP PATH');
  if(![30,40].includes(d.flapActual??q.flaps)||q.speedBrake!=='ARMED')flag(d,'APP CONFIG');
 }
 function checkLda(d,metres){
  if(d.contactLda==='NOT USED')flag(d,'LANDING NOT USED');
  // Threshold-relative position, not distance rolled since touchdown.
  if(Number.isFinite(d.contactLda)&&metres-d.contactLda>1e-6)flag(d,'LDA EXCEEDED');
 }
 function touchdown(f){
  const d=f.motion,r=Air.end(f);
  d.offset=(d.along-f.nm)*1852;d.lateral=d.cross*1852;
  d.contactFuel=d.fuel;d.contactTime=d.time;d.contactGS=d.gs;
  d.touch=f.missionStep===13&&!d.ga&&(f.plan?
   d.offset>=0&&d.offset<=r.length-r.displaced&&Math.abs(d.lateral)<=r.width/2:
   Math.hypot(f.nm-d.along,d.cross)<=5);
  d.miss=!d.touch;
  const ref=f.packet?.arrivalLda;
  if(d.touch&&f.plan&&ref){
   d.contactLda=Bag.declaredIssue(f,ref,true)?'UNVERIFIED':ref.lda;
   checkLda(d,d.offset);
  }
  if(d.miss){flag(d,'RWY MISS');Training.mark(f,'MISS');Training.finish(f)}
  if(d.impact>900)flag(d,'TOUCHDOWN RATE');
  Motion.record(d,'CONTACT '+Math.round(d.impact)+' FPM');
 }
 function sample(f,h){
  const d=f.motion,r=Air.end(f);
  if(d.air){
   const u=d.stats;
   u.air+=h;
   if(d.ap){
    u.cmd+=h;
    if(d.lat==='LNAV')u.lnav+=h;
    if(d.vert==='VNAV')u.vnav+=h;
   }
   if(d.at)u.at+=h;
  }
  if(d.touch&&d.stop==null&&d.offset!=null){
   const x=(d.along-f.nm)*1852,y=d.cross*1852;
   checkLda(d,x);
   const over=x>r.length-r.displaced,side=Math.abs(y)>r.width/2;
   if(f.plan&&(over||side)&&!d.findings.includes('RWY EXCURSION')){
    d.excursion={x,y,time:d.time,over,side};
    flag(d,'RWY EXCURSION');
    Motion.record(d,'RWY EXCURSION '+(over?'END ':'')+(side?'SIDE ':'')+Math.round(x)+'m XTK '+Math.round(y)+'m');
   }
   if(d.gs<1){delete d.rollout;d.stop=x-d.offset}
  }
  if(d.mach>=.94||d.speed>399)flag(d,'SPEED LIMIT');
  const last=d.trace.at(-1);
  if(!last||d.time-last[0]>=60||last[5]!==f.missionStep||last[6]!==+d.ap||last[7]!==+d.air){
   d.trace.push([Math.floor(d.time),Math.round(d.speed),Math.round(d.gs),Math.round(d.alt),Math.round(d.fuel),f.missionStep||0,+d.ap,+d.air]);
   if(d.trace.length>1500)d.trace.shift();
  }
 }
 function landing(f){
  const d=f.motion;
  if(!d||(!d.touch&&!d.miss))return '';
  const r=Air.end(f),e=d.excursion;
  const failed=d.miss||d.findings?.some(x=>['RWY MISS','RWY EXCURSION','TOUCHDOWN RATE','LDA EXCEEDED','LANDING NOT USED'].includes(x));
  const cause=d.findings?.includes('RWY EXCURSION')?
   'RWY EXCURSION · '+(e&&[e.x,e.y].every(Number.isFinite)?
   (e.over?'RUNWAY END ':'')+(e.side?'SIDE ':'')+' · '+Math.round(e.x)+' m FROM THR · XTK '+Math.round(e.y)+' m':'موقع الخروج غير مسجل'):'';
  return `<section data-landing class="card"><b>SIM LANDING · ${failed?'FAILED':d.stop==null?'ROLLING':'NOT FULLY EVALUATED'}</b>
   ${d.contactLda===undefined?'':`<div data-contact-lda dir="ltr">LDA · ${Number.isFinite(d.contactLda)?d.contactLda+' m FROM THR':escCdu(d.contactLda)}
    ${d.findings?.includes('LDA EXCEEDED')?' · LDA EXCEEDED':''}
    ${Number.isFinite(d.stop)&&Number.isFinite(d.contactLda)?' · STOP FROM THR '+Math.round(d.offset+d.stop)+' m':''}</div>`}
   <div dir="ltr">${cause} · TD ${Math.round(d.impact)} FPM · ${d.impact>900?'TOUCHDOWN RATE > 900 FPM · SIM':''}
   ${f.plan?'RWY '+(r.length-r.displaced)+' × '+r.width+' m':''} · STOP ${d.stop==null?'—':Math.round(d.stop)+' m'}</div>
   ${!failed&&d.stop!=null?'التقييم جزئي. فُحصت حدود المدرج ومعدل الملامسة التدريبي. لا يشمل الحكم الكامل ثبات الاقتراب وسرعة المرجع وجودة التسوية.':''}
   ${d.gs<1&&Math.max(f.tq.thrust1,f.tq.thrust2)>0?'<strong dir="ltr">⚠ THRUST ABOVE IDLE · '+(f.tq.parkingBrake?'PARK SET':d.brake?'SIM BRAKE LOCK':Sim.holdingBrake(d)?'PEDAL HOLD':'CHECK PEDALS')+' · CHECK BOTH THRUST</strong>':''}
   إتمام المراحل مستقل عن تقييم الهبوط. مسافة التوقف من موضع اللمس حتى انخفاض السرعة الأرضية دون عقدة.</section>`;
 }
 function report(f){
  const d=f.motion;
  const skipped=reviewItems.flatMap((rows,i)=>i<f.missionStep?rows.filter((x,j)=>!f.checks?.['review_'+i+'_'+j]):[]);
  const skills=new Set(d.findings.map(x=>x.startsWith('APP')?'ضبط الاقتراب':x.startsWith('RWY')?'محاذاة المدرج والتوقف':'إدارة الطاقة'));
  if(d.stats.radio)skills.add('إعادة القراءة');
  if(d.stats.modes)skills.add('اختيار الأوضاع والأهداف');
  if(skipped.length)skills.add('مراجعة القوائم');
  const u=d.stats;
  const share=k=>u.air?Math.round(100*u[k]/u.air)+'%':'—';
  return `${f.office?`<p dir="ltr">Operations · ${escCdu(f.no)} · REV ${escCdu(f.office.rev)} · ${escCdu(f.office.date)} · ${escCdu(f.office.crew)} · SIM stand ${escCdu(f.office.stand)}</p>`:""}<p>نسب زمن الطيران المسجّل · CMD ${share('cmd')} · A/T ${share('at')} · LNAV ${share('lnav')} · VNAV ${share('vnav')}</p>
  <p>تعديلات MCP ${u.mcp} · الدفع والتهيئة ${u.throttle} · Pedestal ${u.pedestal} · أخطاء الأوضاع ${u.modes} · أخطاء الاتصال ${u.radio}</p>
  <p>مراجعات غير مؤشرة (لا تثبت إغفال الإجراء) · ${skipped.join('، ')||'—'}</p>
  <p>إعادة التدريب · ${[...skills].join('، ')||'—'}</p>
  <p>الاقتراب · ${!d.checked?'لم يُقَيّم':d.findings.some(x=>x.startsWith('APP'))?'رُصد عدم استقرار':'ضمن نافذة التدريب'} · Go-around ×${d.attempts} · ${d.findings.map(escCdu).join(' / ')}</p>
  ${d.offset==null?'':`<p>موضع اللمس من العتبة ${Math.round(d.offset)} م · انحراف ${Math.round(d.lateral)} م · سرعة أرضية ${Math.round(d.contactGS)} عقدة · مسافة التوقف الطولية ${d.stop==null?'—':Math.round(d.stop)+' م'} · وقود الملامسة ${Number.isFinite(d.contactFuel)?d.contactFuel.toFixed(1):"—"} · الوقود الحالي ${Math.round(d.fuel)} / مخطط ${f.ofp.block-f.ofp.trip-f.ofp.taxi} كغ</p>`}
  <details><summary>سجل القياسات والأجهزة</summary><pre dir="ltr" style="overflow:auto;max-height:18em">s IAS GS ft kg phase CMD AIR\n${d.trace.map(r=>r.join(' ')).join('\n')}</pre></details>`;
 }
 return {landing,missed,init,valid,approach,touchdown,sample,report};
})();

// Local practice snapshots stay outside the normal save and cannot replace its source.
const StageRetry=(()=>{
 let db,failed=false;
 function open(){
  return db??=new Promise((resolve,reject)=>{
   const req=indexedDB.open(KEY+'-practice',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('points');
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
  });
 }
 async function capture(f,kind='start'){
  if(!f||f.completed||!validId(f.id))return;
  const stage=f.missionStep||0;
  try{
   const snap=structuredClone(f);
   const store=(await open()).transaction('points','readwrite');
   store.onabort=()=>{failed=true};
   const points=store.objectStore('points');
   const write=k=>{
    const point={snap,kind:k,stage,at:Date.now()};
    // Never overwrite earlier attempts, including untimed legacy points.
    if(k!=='start')point.timed=true;
    points.add(point,pointKey(point));
   };
   // Re-entering a stage after a ground reset must not replace its original start.
   if(kind==='start'){
    const prior=points.getKey([snap.id,stage,kind]);
    prior.onsuccess=()=>write(prior.result?'retry':'start');
   }else write(kind);
  }catch{failed=true}
 }
 function panel(f){
  const back=f.retryOf&&validId(f.retryOf)&&Object.hasOwn(S.flights,f.retryOf);
  return `<section class="card"><b>Stage Retry · تدريب مستقل</b>
  <p>تُنسخ الحالة المسجّلة فقط. لنقل النقاط صدّر كل الرحلات JSON من الحفظ والاستكمال. لا يمكن استرجاع مرحلة قديمة لم تُحفظ.</p>
  ${failed?'تعذر حفظ بعض النقاط. راجع مساحة التخزين.':''}
  <button class="btn" onclick="StageRetry.list()">Select Stage</button>
  ${back?`<button class="btn" onclick="activate('${f.retryOf}')">Resume Original Flight</button>`:''}
  <div id="stagePoints"></div></section>`;
 }
 async function list(){
  const f=f0(),el=document.getElementById('stagePoints');
  if(!el)return;
  try{
   const tx=(await open()).transaction('points');
   const req=tx.objectStore('points').getAll(IDBKeyRange.bound([f.id,0],[f.id,16]));
   req.onsuccess=()=>{
    if(!el.isConnected||f!==f0())return;
    el.textContent=req.result.length?'':'لا توجد نقطة محفوظة لهذه الرحلة.';
    for(const point of req.result){
     const {stage,kind,at}=point;
     const b=document.createElement('button');
     b.className='btn';b.dataset.retry=stage+1;
     const name=kind==='mid'?'Intermediate':kind==='ga'?'Go Around':stage===13?'Retry Landing':stage===12?'Retry Final Approach':
      stage===f.missionStep?'Retry Stage':stage===f.missionStep-1?'Retry Previous Stage':'Retry';
     b.textContent=(stage+1)+'/16 · '+name+' · '+Training.stageName(stage)+' · '+(kind==='start'?'Retry Entire Stage':'Resume Checkpoint')+' · '+new Date(at).toLocaleString();
     b.onclick=()=>retry(f,point);
     el.append(b);
    }
   };
   req.onerror=()=>{el.textContent='تعذر تحميل النقاط'};
  }catch{el.textContent='تخزين نقاط الاستعادة غير متاح'}
 }
 function retry(source,{snap,stage,at}){
  if(f0()!==source||snap.id!==source.id||snap.completed||(snap.missionStep||0)!==stage||
     validateFlight(snap)||!validDerived(snap))return note('تعذر التحقق من نقطة الاستعادة');
  if(Sim.running(source)||clockId)return note('أوقف الزمن قبل بدء محاولة مستقلة');
  const f=structuredClone(snap);
  f.id='R'+crypto.randomUUID();f.retryOf=source.retryOf||source.id;
  f.retryStage=stage;f.retryPoint=at;f.createdAt=Date.now();f.pauseSys=true;
  delete f.grades;Training.begin(f);
  if(Object.hasOwn(S.flights,f.id))return;
  S.flights[f.id]=f;
  if(!save(true)){delete S.flights[f.id];return note('تعذر حفظ المحاولة المستقلة')}
  capture(f,'retry');
  activate(f.id);
 }
 function request(req){
  return new Promise((resolve,reject)=>{
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error);
  });
 }
 function pointKey(p){
  const key=[p.snap.id,p.stage,p.kind];
  if(p.timed===true)key.push(p.at);
  return key;
 }
 function checkPoint(p,flights){
  const x=p?.snap;
  if(!x||!validId(x.id)||!Object.hasOwn(flights,x.id)||x.completed||
     !Number.isInteger(p.stage)||p.stage<0||p.stage>15||p.stage!==(x.missionStep??0)||
     !['start','retry','mid','ga'].includes(p.kind)||!Number.isSafeInteger(p.at)||p.at<0||
     x.reg!==flights[x.id].reg||x.no!==flights[x.id].no||x.dep!==flights[x.id].dep||x.arr!==flights[x.id].arr||
     validateFlight(x)||!validDerived(x))throw Error('نقطة استعادة غير متوافقة مع الرحلة');
  if(Object.hasOwn(p,'timed')&&(p.kind==='start'||p.timed!==true))throw Error('توقيت نقطة غير صالح');
  return pointKey(p);
 }
 async function backup(){
  const copy=structuredClone(S);
  const store=(await open()).transaction('points').objectStore('points');
  const rows=await request(store.getAll());
  const points=rows.filter(p=>Object.hasOwn(copy.flights,p.snap.id));
  for(const p of points)checkPoint(p,copy.flights);
  return {...copy,practice:{version:1,points}};
 }
 async function restore(data){
  if(!Object.hasOwn(data,'practice')){mergeImport(data);return 0}
  const pack=data.practice;
  if(pack?.version!==1||!Array.isArray(pack.points)||!data.flights||data.type)throw Error('صيغة نقاط غير مدعومة');
  const known=new Set();
  const keys=pack.points.map(p=>{
   const k=checkPoint(p,data.flights),id=JSON.stringify(k);
   if(known.has(id))throw Error('نقطة مكررة');
   known.add(id);return k;
  });
  if(!keys.length){mergeImport(data);return 0}
  const connection=await open();
  const tx=connection.transaction('points','readwrite'),store=tx.objectStore('points');
  let reason,before,previous,merged,written;
  const complete=new Promise((resolve,reject)=>{
   tx.oncomplete=()=>resolve(keys.length);
   tx.onabort=()=>{
    // A request can succeed before IndexedDB aborts at commit time.
    // Undo only this import, never overwrite a subsequent save.
    if(merged){
     try{
      if(S!==merged||localStorage.getItem(KEY)!==written)throw Error();
      if(previous===null)localStorage.removeItem(KEY);
      else localStorage.setItem(KEY,previous);
      S=before;
     }catch{
      reject(Error('تعذر التراجع عن الدمج. تحقق من الرحلات قبل المتابعة.'));
      return;
     }
    }
    reject(reason||Error('تعذر حفظ نقاط الاستعادة'));
   };
  });
  // Check and insert in one transaction. Abort every insert on merge failure.
  keys.forEach((k,i)=>{
   const req=store.get(k);
   req.onsuccess=()=>{
    const p=pack.points[i];
    if(req.result&&JSON.stringify(req.result)!==JSON.stringify(p)){
     reason=Error('تعارض نقطة مع نسخة محلية');tx.abort();return;
    }
    if(!req.result)store.add(p,k);
    if(i===keys.length-1)store.count().onsuccess=()=>{
     try{
      before=S;
      previous=localStorage.getItem(KEY);
      written=mergeImport(data);
      merged=S;
     }catch(e){reason=e;tx.abort()}
    };
   };
  });
  return complete;
 }
 // Read only the active attempt. A retry inherits fuel history up to its
 // snapshot, so its first measured amount is not the OFP block amount.
 async function fuelReview(){
  const f=f0(),out=document.getElementById('fuelReview');
  if(!f?.motion||!out)return;
  out.textContent='جارٍ قراءة نقاط الرحلة…';
  try{
   const store=(await open()).transaction('points').objectStore('points');
   const points=await request(store.getAll(IDBKeyRange.bound([f.id,0],[f.id,16])));
   if(!out.isConnected||f!==f0())return;
   const d=f.motion,plan=f.ofp?.fuel||{},finite=Number.isFinite;
   const kg=v=>finite(v)?v.toFixed(2)+' kg':'—';
   const delta=(a,b)=>finite(a)&&finite(b)?a-b:null;
   const retry=!!f.retryOf;
   const timeline=[];
   for(const p of points){
    const m=p.snap?.motion;
    if(p.snap?.id!==f.id||!m||!finite(m.time)||!finite(m.fuel)||m.time>d.time)continue;
    const kind=p.kind==='ga'?'GO AROUND':p.kind==='retry'?'RETRY':p.kind==='mid'?'MID':'START';
    timeline.push({label:kind+' · '+(p.stage+1),time:m.time,fuel:m.fuel,at:p.at});
   }
   timeline.sort((a,b)=>a.at-b.at);
   const start=timeline.find(x=>x.label.startsWith('RETRY'));
   const base=retry?start?.fuel:plan.block;
   const hasContact=finite(d.contactTime)&&finite(d.contactFuel)&&d.contactTime<=d.time&&
      (!retry||start&&d.contactTime>=start.time);
   if(hasContact)timeline.push({label:'CONTACT',time:d.contactTime,fuel:d.contactFuel});
   if(finite(d.time)&&finite(d.fuel))timeline.push({label:f.completed?'CLOSURE':'NOW',time:d.time,fuel:d.fuel});
   timeline.sort((a,b)=>a.time-b.time);
   const lines=[
    f.no+' · '+f.id,
    (retry?'RETRY':'BLOCK')+' → '+(f.completed?'CLOSURE':'NOW')+' · '+kg(base)+' → '+kg(d.fuel),
    'BURN · '+kg(delta(base,d.fuel)),
    'OFP LAND · '+kg(plan.land),
    'CONTACT · '+kg(hasContact?d.contactFuel:null),
    'CONTACT − OFP · '+kg(hasContact?delta(d.contactFuel,plan.land):null),
    'POST CONTACT BURN · '+kg(hasContact?delta(d.contactFuel,d.fuel):null),
    'FINAL RESERVE · '+kg(plan.fr),
    'NOW − RESERVE · '+kg(delta(d.fuel,plan.fr))
   ];
   let previous=base,ga=null;
   const table=document.createElement('table');
   table.dir='ltr';
   const row=values=>{
    const tr=table.insertRow();
    for(const v of values)tr.insertCell().textContent=v;
   };
   row(['EVENT','SIM s','KG','BURN kg']);
   for(const item of timeline){
    if(item.label.startsWith('GO AROUND'))ga=item;
    else if(ga&&item.label==='START · 14'){
     lines.push('GA → STAGE 14 · '+kg(delta(ga.fuel,item.fuel))+' / '+(item.time-ga.time).toFixed(1)+' s');
     ga=null;
    }
    const burn=delta(previous,item.fuel);
    row([item.label,item.time.toFixed(1),item.fuel.toFixed(2),burn===null?'—':burn<-.005?'⚠ +'+(-burn).toFixed(2):Math.abs(burn).toFixed(2)]);
    previous=item.fuel;
   }
   const summary=document.createElement('div');
   summary.dir='ltr';
   summary.style.cssText='white-space:pre-line;overflow-wrap:anywhere';
   summary.textContent=lines.join('\n');
   if(d.fuel<plan.fr)summary.className='warn';
   const help=document.createElement('p');
   help.textContent='لقطة عند الطلب. الاستهلاك بين نقاط الحفظ لنفس المعرّف فقط. زمن الحركة لا يشمل ساعة الأنظمة المستقلة. فرق الملامسة عن الخطة يشمل تاريخ الرحلة قبل الإعادة. فترة إعادة الاقتراب تشمل العودة إلى المرحلة 14 ولا تقيس كلفتها الإضافية مقارنة برحلة مباشرة. الشرطـة تعني غياب القياس.';
   out.replaceChildren(summary,help,table);
  }catch{out.textContent='تعذرت قراءة نقاط الرحلة. لم تتغير البيانات المحفوظة.'}
 }
 return {capture,panel,list,backup,restore,fuelReview};
})();

// Rubric 1 evaluates observed actions only. A phase gate is a prerequisite.
const Training=(()=>{
 const rules={
  GEAR:[10,'محاولة رفع العجلات على الأرض. راجع مؤشر الصعود قبل اختيار UP.'],
  TOW:[15,'طلب سحب مع مانع أرضي. راجع الكابل وحالة الفريق قبل الطلب.'],
  CONFIG:[10,'تهيئة الاقتراب غير مستقرة. تحقق من Flaps ACT وSpeed Brake.'],
  SPEED:[10,'سرعة خارج نافذة الاقتراب التدريبية. راجع IAS قبل المتابعة.'],
  PATH:[10,'انحراف عن مسار الاقتراب. راجع المحور ومعدل النزول وقيّم إعادة الاقتراب.'],
  TAXI:[100,'تجاوز حدود الحركة الأرضية. راجع ALPHA ونقطة التوقف.'],
  MISS:[100,'الملامسة خارج منطقة المدرج. راجع المحاذاة وقرار إعادة الاقتراب.'],
  EXCURSION:[100,'خروج عن المدرج. راجع موضع اللمس والاتجاه والكبح.'],
  RATE:[100,'معدل الملامسة تجاوز 900 قدم/دقيقة في النموذج. راجع التسوية.'],
  GEAR_UP:[100,'ملامسة دون اكتمال نزول العجلات. تحقق من DOWN قبل المتابعة.']
 };
 const names=['Dispatch','Electrical','IRS','Route','Performance','Before Start','Engine Start','Taxi','Takeoff','Climb','Cruise','Descent','Approach','Landing','Shutdown','Secure'];
 const critical=code=>rules[code][0]===100;
 const valid=r=>r&&Number.isInteger(r.i)&&r.i>=0&&r.i<16&&Array.isArray(r.codes)&&
  r.codes.every(k=>typeof k==='string'&&Object.hasOwn(rules,k))&&Number.isSafeInteger(r.at)&&
  ['guided','exam','assisted'].includes(r.mode)&&[r.help,r.seconds,r.used].every(x=>x==null||Number.isFinite(x))&&
  ['gate','reset','ga','blocked'].includes(r.end);
 function validate(f){
  return (f.grades==null||Array.isArray(f.grades)&&f.grades.every(valid))&&
   (f.lesson==null||Number.isInteger(f.lesson.i)&&Array.isArray(f.lesson.codes)&&f.lesson.codes.every(k=>typeof k==='string'&&Object.hasOwn(rules,k))&&
    [f.lesson.fuel,f.lesson.time,f.lesson.help].every(Number.isFinite));
 }
 function begin(f){
  if(f.completed){delete f.lesson;return}
  f.lesson={i:f.missionStep||0,help:f.helpCount||0,time:f.motion?.time||0,fuel:fuelNow(f),codes:[]};
 }
 function mark(f,code){
  if(!f||f.completed)return;
  if(f.lesson?.i!==(f.missionStep||0)){begin(f);f.lesson.partial=true}
  if(code==='blocked')f.lesson.blocked=true;
  else if(Object.hasOwn(rules,code)&&!f.lesson.codes.includes(code))f.lesson.codes.push(code);
 }
 function result(r){
  const fail=r.codes.some(critical);
  if(!fail&&r.i===13&&r.ldaReview===true)return {score:null,label:'مراجعة LDA مطلوبة · غير مقيّم',fail};
  if(r.end==='gate'&&r.i===8&&(r.dynamic===false||!r.seconds)&&!fail)return {score:null,label:'مراجعة إجرائية أو حركة غير موثقة · غير مقيّم',fail};
  if(r.end==='blocked'||r.end==='ga'&&!fail)return {score:null,label:r.end==='blocked'?'خلل محاكي · بلا خصم':'إعادة اقتراب · غير مقيّم',fail};
  const score=Math.max(0,100-r.codes.reduce((s,k)=>s+rules[k][0],0));
  const label=fail||score<80?'فاشل':r.codes.length?'ناجح مع ملاحظات':'ناجح';
  return {score,label,fail};
 }
 function finish(f,end='gate'){
  const d=f.motion,i=f.missionStep||0;
  if(i===13&&d){
   if(d.miss)mark(f,'MISS');
   if(d.findings?.includes('RWY EXCURSION'))mark(f,'EXCURSION');
   if(d.impact>900)mark(f,'RATE');
  }
  const a=f.lesson?.i===i?f.lesson:null;
  const r={i,dynamic:!!(d?.air&&d.rollVerified&&d.runwayMetres>0&&a&&d.time>a.time),at:Date.now(),mode:exam(f)?'exam':f.trainingMode==='assisted'?'assisted':'guided',
   codes:a?.codes.slice()||[],end:a?.blocked?'blocked':end,
   help:a?Math.max(0,(f.helpCount||0)-a.help):null,
   seconds:a?Math.round((d?.time||0)-a.time):null,
   used:a?Math.round((a.fuel-fuelNow(f))*100)/100:null,partial:!a||!!a.partial};
  // Imported references are not verified performance data. Avoid an automatic
  // pass or a new point penalty. Keep older grade-code dictionaries readable.
  if(i===13&&d&&(d.contactLda==='UNVERIFIED'||d.findings?.some(x=>x==='LDA EXCEEDED'||x==='LANDING NOT USED')))r.ldaReview=true;
  (f.grades??=[]).push(r);
  delete f.lesson;
 }
 function line(r){
  const {score,label,fail}=result(r);
  const level=score===null?'':score>=95?'Excellent':score>=90?'Very Good':score>=80?'Passed':score>=60?'Needs Improvement':'Failed';
  return `<p data-grade="${r.i+1}"><b>${r.i+1} · ${names[r.i]} · ${label} <bdi>${score===null?'—':score+'/100 '+level}</bdi></b>
   ${fail?' · مخالفة حرجة':''} ${r.partial?' · سجل جزئي':''}
   ${r.codes.map(k=>'<br>'+rules[k][1]+(score===null?'':' −'+rules[k][0])).join('')}
   <br><small>${new Date(r.at).toLocaleString('ar')} · ${r.mode} · مساعدة ${r.help??'—'} · زمن حركة ${r.seconds??'—'} ث · وقود ${r.used??'—'} كغ</small></p>`;
 }
 function last(f){
  const r=f.grades?.at(-1);
  return r?'<section class="card">آخر تقييم تدريبي'+line(r)+'</section>':'';
 }
 function view(){
  const rows=Object.values(S.flights).flatMap(f=>(f.grades||[]).map(r=>({r,f}))).sort((a,b)=>a.r.at-b.r.at);
  const scored=rows.filter(x=>result(x.r).score!==null);
  const passes=scored.filter(x=>result(x.r).score>=80&&!result(x.r).fail).length;
  return `<section class="card"><h2>Training Progress · سجل التدريب</h2>
   <p>نسبة النجاح للمحاولات المقيّمة ${scored.length?Math.round(100*passes/scored.length)+'%':'—'} · ${passes} / ${scored.length}</p>
   <p>تقييم تعليمي محدود بالشروط المرصودة. يبدأ من 100 عند تحقق المرحلة. تخصم كل فئة مرة واحدة. النجاح من 80، والمخالفة الحرجة تُفشل المرحلة. لا خصم على ضغطات مكررة أو رفض عام أو أخطاء تشغيل البرنامج. لا تُستنتج نتائج المراحل التاريخية.</p>
   ${names.map((name,i)=>{
    const a=rows.filter(x=>x.r.i===i),scores=a.map(x=>result(x.r).score).filter(Number.isFinite);
    const best=scores.length?Math.max(...scores):'—',diff=scores.length>1?scores.at(-1)-scores.at(-2):'—';
    return `<details class="card"><summary>${i+1} · ${name} · ${a.length} محاولة · أفضل ${best} · آخر تقييم ${scores.at(-1)??'—'} · التغير ${diff}</summary>
     ${a.map(({r,f},j)=>`<bdi>#${j+1} ${escCdu(f.no)} · ${escCdu(f.dep)} → ${escCdu(f.arr)}</bdi>${line(r)}
     <button class="btn" onclick="activate('${f.id}');go('mission');StageRetry.list()">فتح الرحلة ونقاط الإعادة</button>`).reverse().join('')}</details>`
   }).join('')}</section>`;
 }
 const stageName=i=>names[i]+' · '+['التكليف','الكهرباء','المحاذاة','المسار','الأداء','قبل التشغيل','تشغيل المحركات','التحرك الأرضي','الإقلاع','الصعود','الطيران المستوي','النزول','الاقتراب','الهبوط','الإطفاء','التأمين'][i];
 return {stageName,validate,begin,finish,mark,last,view,result};
})();
