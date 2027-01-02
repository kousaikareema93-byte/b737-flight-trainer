const rejectedMode=new WeakMap();
// The clock belongs to the active browser session, never to a saved flight.
const Sim=(()=>{
 let owner=null,last=0,checkpoint=0,carryMs=0;
 const cruise=f=>f.plan?f.ofp.fl*100:mcpState(f).altitude;
 const intercept=f=>f.ofp.intercept||3000;
 const radio=[
  [5,'Clearance Delivery','Cleared to','وجهة التصريح التدريبي',f=>f.arr],
  [6,'Ground','Start approved, confirm callsign','تأكيد نداء الرحلة لبدء التشغيل',f=>f.no],
  [7,'Ground','Taxi to holding point runway','التحرك إلى نقطة الانتظار للمدرج',f=>f.fmc.v.rwy],
  [8,'Tower','Cleared for takeoff runway','السماح بالإقلاع من المدرج',f=>f.fmc.v.rwy],
  [9,'Departure','Climb to','الصعود إلى الارتفاع بالقدم',cruise],
  [10,'Center','Maintain','تثبيت ارتفاع الرحلة',cruise],
  [11,'Arrival','Descend to','النزول إلى ارتفاع الاعتراض بالقدم',intercept],
  [12,'Approach','Expect approach at','توقّع الاقتراب في مطار الوصول',f=>f.arr],
  [13,'Tower','Cleared to land runway','الهبوط على مدرج الوصول',f=>f.plan?.arrival||f.no],
  [14,'Ground','Parking approved at','موافقة الوقوف في المطار',f=>f.arr]
 ];
 function instruction(f,r){
  const v=String(r[4](f)),a=r[0]===5?assignment(f):null;
  if(r[0]===12&&f.motion.gaFlow&&f.motion.ga)return 'Going around runway '+f.plan.arrival+', maintain '+f.motion.gaFlow.alt+', expect approach at '+v;
  if(r[0]===5)return 'Cleared to '+v+(a?.code?', squawk '+a.code:'');
  if(r[0]===6)return 'Start approved';
  if(r[0]===7)return 'Taxi via Alpha, hold short runway '+v;
  if(r[0]===8&&Motion.departure(f)){
   const dep=Motion.departure(f);
   return 'Runway '+v+', cleared for takeoff, climb to '+f.motion.initialClear+
    ', maintain heading '+dep.heading+' true until '+dep.turnAt+' feet then turn '+dep.side+' intercept SIM DCT '+f.arr;
  }
  if(r[0]===8)return 'Runway '+v+', cleared for takeoff'+(f.motion.initialClear?', climb to '+f.motion.initialClear:'');
  return r[2]+' '+v;
 }
 function replyError(f,r,answer){
  const v=String(r[4](f)),i=r[0],options=[instruction(f,r)];
  if(i===5&&assignment(f)?.code)options.push('squawk '+assignment(f).code+' cleared to '+v);
  if(i===6)options.push('approved to start','approved start');
  if(i===7)for(const via of ['via Alpha','Alpha'])for(const hold of ['hold short','hold short of'])options.push('taxi '+via+' '+hold+' runway '+v);
  if(i===8&&!Motion.departure(f))options.push('cleared for takeoff runway '+v+(f.motion.initialClear?' climb to '+f.motion.initialClear:''));
  if((i===9||i===10)&&Number(v)%100===0)options.push(r[2]+' FL'+Number(v)/100);
  if(i===13)options.push('runway '+v+' cleared to land');
  if([7,8,13].includes(i))options.push(...options.map(x=>x.replace(/runway /i,'')));
  return checkReply(f.no,answer,options);
 }
 function match(f,r,answer){return !replyError(f,r,answer)}
 function available(f,i){
  const d=f.motion;
  if(i===7&&(gpuBlocked(f.sys)||f.sys.cart||!tugClear(f)))return false;
  if(i===6)return crewStartWindow(f)&&!d.air&&f.sys.eng1!=='run'&&f.sys.eng2!=='run';
  if(i===8)return !!d.atHold&&!d.air&&!d.gs&&!requiresGroundReset(f);
  if(i>=9&&i<=13)return d.air;
  if(i===14)return !d.air&&d.touch&&d.gs<1;
  return !d.air&&(i!==7||f.sys.eng1==='run'&&f.sys.eng2==='run');
 }
 // Local classroom circuit. Gate observed positions, never move a control here.
 function gaSpeed(f){
  const d=f.motion;
  return Math.ceil(1.2*Air.polar(f.loadsheet.zfw+d.fuel,1.225,0,0,5,0).stall);
 }
 function gaStep(f){
  const d=f.motion,g=d.gaFlow;
  if(!g||g.done)return '';
  if(!d.ga&&g.step<3)return 'MISSED';
  if(g.step===0)return 'F15 OUT';
  if(g.step===1)return 'GEAR UP';
  if(g.step===2)return g.ready?'F5':'ACCEL';
  if(g.step===3)return d.ga===1?'OUTBOUND':'F15 IN';
  if(g.step===4)return 'GEAR DOWN';
  if(g.step===5)return 'F25';
  return 'F'+g.final;
 }
 function gaObserve(f){
  const d=f.motion,g=d.gaFlow;
  if(!g||g.done||f.missionStep!==12)return false;
  const flap=n=>f.tq.flaps===n&&d.flapActual===n&&d.speed<=Motion.flapLimit({flapActual:n});
  const gear=pos=>d.gearSel===pos&&Crew.gear(f)===(pos==='UP'?0:1);
  const level=g.level&&Math.abs(d.alt-g.alt)<=100&&d.vs>=-100;
  if(!g.level&&d.vs>0&&d.alt>g.startAlt&&d.gearSel!=='UP')g.positive=true;
  if(g.step===2&&!g.ready&&d.ga===1&&gear('UP')&&flap(15)&&d.speed>=gaSpeed(f)&&d.alt>=g.accel){
   g.ready=true;
   FDR.sample(f,'GA ACCEL READY');
   return !exam(f);
  }
  const ok=[
   d.ga===1&&flap(15),
   d.ga===1&&(level||g.positive)&&gear('UP')&&flap(15),
   d.ga===1&&g.ready===true&&gear('UP')&&flap(5)&&d.alt>=g.accel&&d.speed>=gaSpeed(f),
   d.ga!==1&&flap(15),
   gear('DOWN')&&flap(15),
   gear('DOWN')&&flap(25),
   gear('DOWN')&&flap(g.final)
  ][g.step];
  if(ok){
   Motion.record(d,'SIM GA '+d.attempts+' • '+gaStep(f)+' VERIFIED');
   g.step++;
   g.done=g.step===7;
   FDR.sample(f,'GA STEP '+g.step);
   return !exam(f)&&g.step!==3;
  }
  return false;
 }
 function gaAction(f){
  const d=f.motion,g=d.gaFlow,k=gaStep(f);
  if(!k)return '';
  if(k==='MISSED')return 'لم تُسجّل تهيئة المغادرة كاملة. أعد المناورة من GO AROUND، أو أعد المرحلة من نقطة الحفظ.';
  if(k==='OUTBOUND')return 'تابع LNAV إلى الانعطاف وراقب الوقود.';
  if(k==='GEAR UP'&&!g.level&&!g.positive)return 'تحقق من صعود موجب على PFD قبل رفع العجلات. إذا رفعتها مبكراً أعد المناورة.';
  if(k.startsWith('GEAR'))return 'LANDING GEAR · '+(k==='GEAR UP'?'اختر UP لتقليل السحب بعد '+(g.level?'الدخول المستوي عند ارتفاع الاعتراض (تمرين فقط)':'صعود موجب'):'اختر DOWN استعداداً للهبوط')+' · الحالي '+Crew.gearText(f)+' · راقب اكتمال الحركة مع RUN.';
  if(k==='ACCEL'&&f.tq.flaps!==15)return 'أعد اختيار FLAPS 15 وانتظر اكتمال الحركة والتسارع قبل اختيار 5.';
  if(k==='ACCEL'||k==='F5'&&(d.speed<gaSpeed(f)||d.alt<g.accel))return 'انتظر التسارع · IAS '+Math.round(d.speed)+' / '+gaSpeed(f)+' KT (1.2 × سرعة الانهيار التدريبية F5) · ALT '+Math.round(d.alt)+' / '+Math.round(g.accel)+' FT.';
  const target=parseInt(k.slice(1)),limit=Motion.flapLimit({flapActual:target});
  return 'FLAPS SEL · '+f.tq.flaps+' / ACT '+d.flapActual.toFixed(1)+' · '+(d.speed>limit-5?'خفّض السرعة إلى '+(limit-5)+' KT أو أقل قبل التمديد':f.tq.flaps===target?'شغّل الزمن حتى اكتمال الحركة':'اختر '+target+' من لوحة الدفع ثم RUN')+' · حد التمرين '+limit+' KT.';
 }
 function goAround(){
  const f=f0(),d=f.motion;
  const missing=[!d.air&&'AIR',![12,13].includes(f.missionStep)&&'APPROACH / LANDING',d.ga&&'GA ACTIVE',!d.ap&&'CMD OFF',!d.at&&'A/T OFF',!MotionNav(f)&&'RTE / NAV',!f.fmc.perf&&'PERF INIT'].filter(Boolean);
  if(missing.length)return note('GA • '+missing.join(' / '));
  stop();delete d.autoStop;delete d.autoLevel;delete d.reverse;delete d.flareArm;delete d.flare;Motion.resetIntervention(d);d.armNav=false;d.app=false;d.ga=1;d.attempts++;d.lat='LNAV';d.vert='VNAV';d.checked=false;
  const alt=intercept(f),level=Math.abs(d.alt-alt)<=100&&d.vs>=-100;
  d.gaFlow={step:0,done:false,positive:false,level,startAlt:d.alt,alt,
   accel:Math.min(alt-100,Air.end(f).elev+(d.accelCue||1000)),
   final:f.tq.flaps===40?40:30};
  FDR.sample(f,'SIM GO AROUND');
  Training.finish(f,'ga');f.missionStep=12;Training.begin(f);
  for(const i of [12,13]){
   delete f.checks['confirmed_'+i];
   for(const j of [0,1])delete f.checks['review_'+i+'_'+j];
  }
  delete d.pendingCall;delete d.draft;
  d.radio=7;d.requested=false;d.issue='';
  Motion.record(d,'GO AROUND • outbound / inbound');saveF(f);StageRetry.capture(f,'ga');render();
 }
 function call(f){
  if(TaxiIn.active(f)&&f.motion.radio===9&&f.motion.inbound.phase!=='DOCKED')return TaxiIn.call(f)||null;
  if(requiresGroundReset(f)||f.motion.radio===4&&f.motion.initialClear&&!f.motion.initialReached)return null;const r=radio[f.motion.radio];return r&&r[0]<=f.missionStep?r:null}
 // Generated exercise channels only. No airport frequency database.
 function assignment(f){
  if(f.plan?.version!==3||!f.motion||!call(f))return null;
  const n=Number(f.no.replace(/\D/g,'')),i=f.motion.radio;
  // A saved exercise can retain an earlier assignment after a callsign revision.
  const delivery=i&&f.motion.clearanceHistory?.findLast(x=>x.index===0&&x.callsign===f.no&&x.station===radio[0][1]);
  const assigned=delivery&&delivery.text.match(/\bsquawk ([0-7]{4})$/i)?.[1];
  return {frequency:(123+((n%32+[0,1,1,2,3,4,5,6,7,8][TaxiIn.call(f)?.[1]==='Tower'?8:i]*3)%40)/40).toFixed(3),
   code:i||f.motion.requested?assigned||'2'+(n%512).toString(8).padStart(3,'0'):''};
 }
 function channel(f){
  const a=assignment(f);
  if(!a)return '';
  const ped=pedState(f),task=tuneTask(f);
  return `<div dir="ltr">SIM ONLY · ${call(f)[1]} · COM1 ${a.frequency} MHz ${a.code?' · SQUAWK '+a.code:''}</div>
  <div dir="ltr" data-com-status>ACTIVE ${escCdu(ped.com1)} · STBY ${escCdu(ped.com1Standby)} · XPDR ${escCdu(ped.squawk||'----')}
  <b>${task?escCdu(task.label):'COM1 / CODE MATCH'}</b></div>`;
 }
 function tuneTask(f){
  const a=assignment(f);if(!a)return null;
  const p=pedState(f);
  const guide=(selector,label,why)=>({selector,label,why,screen:'cockpit'});
  if(!busPower(f.sys))return guide(`[onclick^="ovAction('gpu'"]`,'Overhead • POWER','راجع مصدر الكهرباء. لا اتصال قبل تغذية الحافلة.');
  if(p.com1!==a.frequency)return p.com1Standby===a.frequency?
   guide('[onclick*="swap1"]','Pedestal • VHF 1 TRANSFER','انقل تردد التمرين إلى ACTIVE حتى يصل الطلب إلى المحطة. بقاء التردد في STBY لا يكفي.'):
   guide('[onchange*="com1Standby"]','Pedestal • VHF 1 STBY '+a.frequency,'أدخل تردد المحطة من بطاقة ATC الافتراضية على شبكة 25 kHz. تحقق من STBY قبل النقل، التردد الخطأ يمنع الاتصال.');
  if(a.code&&p.squawk!==a.code)return guide('[onchange*="squawk"]','Pedestal • ATC','أدخل رمز المراقب الافتراضي يدوياً لتعريف الرحلة. طابق الخانات الأربع من 0 إلى 7، وإلا لن يقبل الرد.');
  return null;
 }
 function callRecord(f,r){
  return {station:r[1],index:f.motion.radio,text:instruction(f,r),frequency:assignment(f)?.frequency,callsign:f.no};
 }
 function readback(){
  const f=f0(),d=f.motion,r=call(f);
  if(!r)return;
  if(requiresGroundReset(f))return note("SIM • RESET ALPHA");
  if(runwayIssue(f))return note(runwayIssue(f));
  if(d.radio===1&&['eng1','eng2'].some(k=>f.sys[k]==='run')){
   d.radio=2;d.requested=false;d.issue='';logCrew(f,'FLOW','START ALREADY PERFORMED • NO RETROACTIVE CLEARANCE');saveF(f);render();return;
  }
  if(tuneTask(f)){
   const input=document.getElementById('reply');if(input)d.draft=input.value;
   return note(tuneTask(f).why);
  }
  if(!available(f,r[0]))return note('ATC • راجع حالة الحركة والمحركات');
  if(!d.requested){d.requested=true;d.pendingCall=callRecord(f,r);delete d.draft;d.issue='';saveF(f);render();if(radioVoice)radioPlay();return}
  const answer=d.draft=document.getElementById('reply').value;
  const expected=r[4](f);
  const now=callRecord(f,r);
  if(d.pendingCall&&Object.keys(now).some(k=>!(k==='callsign'&&d.pendingCall[k]===undefined)&&d.pendingCall[k]!==now[k])){
   delete d.pendingCall;delete d.draft;ambience.stopRadio();d.requested=false;d.issue='تغيرت بيانات التصريح. اطلب تصريحاً جديداً.';
  }else if(!expected){d.issue='راجع إعداد الارتفاع على MCP قبل الرد.'}
  else if(match(f,r,answer)){
   const entry={...now,answer};delete d.awaitingTower;
   (d.clearanceHistory??=[]).push(entry);
   if(d.clearanceHistory.length>100)d.clearanceHistory.shift();
   delete d.pendingCall;
   // The motion history is compact. clearanceHistory and crewLog keep the complete readback.
   Motion.record(d,r[1]+' • '+(answer.length>105?'ACK • '+f.no+' • ATC LOG':answer));logCrew(f,'ATC',r[1]+' • '+answer);delete d.draft;const arrival=TaxiIn.ack(f);if(!arrival)d.radio++;
   if(Motion.startArrival(f))FDR.sample(f,'ATC SIM ARRIVAL');
   d.requested=false;d.issue='';if(arrival)StageRetry.capture(f,'mid');
  }else{d.stats.radio++;d.errors++;Motion.record(d,'ATC • READBACK ERROR');d.issue=replyError(f,r,answer)}
  saveF(f);render();
 }
 function clearance(f){
  const d=f.motion,i=d.radio-1,r=radio[i];
  if(!r)return null;
  const stored=d.clearanceHistory?.at(-1);
  if(stored?.index===9&&TaxiIn.active(f)&&d.radio===9&&TaxiIn.call(f)?.[1]===stored.station)return null;
  if(stored?.index===i||TaxiIn.active(f)&&stored?.index===9)return stored;
  // v30.1 saves carry an acknowledged radio cursor. Never advance it on load.
  if(!d.clearanceHistory&&i===2&&d.radio===3&&f.missionStep===7){
   const runway=f.fmc?.v?.rwy||f.plan?.departure;
   if(runway)return {index:i,station:r[1],text:'Taxi via Alpha, hold short runway '+runway,legacy:true};
  }
  return null;
 }
 // Training interlock. Historic messages are immutable even after a runway revision.
 function inboundRevision(f){
  const a=TaxiIn.active(f),d=f.motion;
  if(!a||d.radio!==9)return null;
  const phase=a.phase==='EXIT'?'EXIT REQUEST':a.phase==='TAXI'?'VACATED':null;
  if(!phase)return null;
  const r=TaxiIn.call(f,phase),ack=d.clearanceHistory?.at(-1);
  if(ack?.index===9&&ack.station===r[1]&&ack.text===instruction(f,r)&&
     (ack.callsign===undefined||ack.callsign===f.no))return null;
  return {phase,station:r[1]};
 }
 function runwayIssue(f){
  const d=f.motion;
  const revised=d&&inboundRevision(f);
  if(revised)return 'تصريح الحركة لا يطابق المدرج أو الموقف. توقف وثبّت PARK BRAKE واطلب إعادة الإصدار من '+revised.station;
  if(!d||d.air||d.touch||![7,8].includes(f.missionStep)||d.radio<2||d.radio>4)return '';
  const selected=f.fmc?.v?.rwy,planned=f.plan?.departure;
  if(planned&&planned!==selected)return 'راجع CDU وDispatch. المدرج المختار '+(selected||'—')+' والمخطط '+planned;
  const ack=clearance(f);
  if(!ack&&d.clearanceHistory&&d.radio>=3&&!(d.radio===3&&d.atHold&&f.missionStep===8&&d.awaitingTower))
   return 'سجل التصريح لا يطابق مرحلة الاتصال. توقف وثبّت PARK BRAKE واطلب إعادة الإصدار.';
  if(ack&&[2,3].includes(ack.index)&&(ack.text!==instruction(f,radio[ack.index])||ack.station!==radio[ack.index][1]||
     (ack.callsign!==undefined&&ack.callsign!==f.no)))
   return 'تغيّر المدرج إلى '+(selected||'—')+'. التصريح السابق غير صالح. أوقف الحركة وثبّت PARK BRAKE واطلب تصريحاً جديداً.';
  return '';
 }
 function renew(){
  const f=f0(),d=f.motion;
  const revised=inboundRevision(f);
  if(revised){
   // Use the same stopped-arrival threshold as available(f,14).
   if(running(f)||d.gs>=1||!f.tq.parkingBrake)return note('STOP · PARK BRAKE SET');
   d.inbound.phase=revised.phase;
   d.requested=false;d.issue='';delete d.pendingCall;delete d.draft;
   ambience.stopRadio();
   Motion.record(d,'ATC • REISSUE '+revised.station);
   saveF(f);render();return;
  }
  if(requiresGroundReset(f)||!runwayIssue(f)||![2,3].includes(d.radio-1)||!f.fmc.v.rwy||
     (f.plan?.departure&&f.plan.departure!==f.fmc.v.rwy))return;
  if(running(f)||d.gs||!f.tq.parkingBrake)return note('STOP · PARK BRAKE SET');
  d.awaitingTower=d.radio===4;d.radio--;d.requested=false;d.issue='';
  delete d.draft;delete d.pendingCall;
  if(d.groundStop==='RUNWAY CLEARANCE')d.groundStop='';
  if(d.rollStop==='RUNWAY CLEARANCE')d.rollStop='';
  Motion.record(d,'ATC • REISSUE RWY '+f.fmc.v.rwy);
  saveF(f);render();
 }
 function clearanceBar(f){
  const d=f.motion,last=clearance(f),taxi=last?.index===2,issue=runwayIssue(f);
  const station=call(f)?.[1]||last?.station||'—';
  if(taxiRecovery(f))return '<article class="clearance31" dir="ltr">SIM · CLEARANCE CANCELLED · RESET ALPHA</article>';
  return `<article class="clearance31" dir="ltr">
   <b>SIM · ${station} · COM1 ${escCdu(f.ped?.com1||'—')}</b>
   ${last?`<div>${issue?(TaxiIn.active(f)?'CHECK ATC':'CHECK RWY'):taxi&&d.atHold?'FULFILLED':last.index+5<f.missionStep?'LAST':'ACTIVE'} · ${escCdu(last.station)} · ACK ${last.legacy?'(v30 cursor)':''}</div><strong>${escCdu(last.text)}</strong>`:''}
   ${issue?'<div dir="rtl" class="warn">'+escCdu(issue)+'</div>':''}
   ${!issue&&taxi&&!d.atHold?`<div dir="rtl">${f.tq.parkingBrake?'فرامل الوقوف مثبتة. راجع الجاهزية قبل تحريرها.':'اتبع ALPHA وتوقف داخل المنطقة الخضراء قبل الخط الأصفر.'}</div>`:''}
  </article>`;
 }
 // Optional Center exercise, distinct from the sequential clearance cursor.
 function vectorStation(f){
  const d=f.motion,c=clearance(f);
  return d.geoTurn&&d.air&&f.missionStep===10&&d.radio===6&&c?.index===5&&
   c.station==='Center'&&c.callsign===f.no&&c.frequency?c:null;
 }
 function vectorText(v){
  return v.phase==='return'?'Resume own navigation, intercept SIM DCT':
   'Turn '+v.side+' heading '+String(v.heading).padStart(3,'0')+' true';
 }
 function vectorPanel(f){
  const d=f.motion,c=vectorStation(f),v=d.vector;
  if(!c&&!v)return '';
  const pending=v&&v.phase!=='active';
  return `<div data-vector><bdi>SIM Center · ${escCdu(c?.frequency||'CHECK COM1')} · TRUE</bdi>
   ${!v?`<label>تمرين توجيه اختياري قبل النزول · اختر اتجاه التمرين الحقيقي بالدرجات
   <input id="vectorHeading" type="number" min="0" max="359"></label>
   <button class="btn" onclick="Sim.vector('request')">Request vector</button>`:
   `<bdi>${escCdu(f.no)} · ${vectorText(v)}</bdi>
   ${pending?`<input id="vectorRead" aria-label="Center readback" maxlength="150">
    <button class="btn" onclick="Sim.vector('ack')">Center readback</button>`:
   `<button class="btn" onclick="Sim.vector('resume')">Request own navigation</button>`}
   <button class="btn" onclick="Sim.vector('cancel')">Cancel SIM exercise</button>`}
  </div>`;
 }
 function vector(action){
  const f=f0(),d=f?.motion;
  if(!d||UI.inspect)return;
  const c=vectorStation(f),v=d.vector;
  const reject=why=>{
   Motion.record(d,'VECTOR REJECT '+why);FDR.sample(f,'VECTOR REJECT '+why);saveF(f);note(why);
  };
  let event;
  if(action==='cancel'&&v){
   delete d.vector;event='SIM VECTOR CANCELLED';
  }else{
   if(!c)return;
   if(!busPower(f.sys)||pedState(f).com1!==c.frequency)return reject('CHECK CENTER COM1 '+c.frequency);
   if(action==='request'&&!v){
    const raw=document.getElementById('vectorHeading')?.value;
    if(!raw||!Number.isInteger(+raw)||+raw<0||+raw>359)return reject('HEADING 000–359 TRUE');
    const angle=((+raw-d.heading+540)%360)-180;
    if(Math.abs(angle)<1)return reject('ALREADY ON HEADING');
    d.vector={heading:+raw,side:angle>0?'right':'left',phase:'issue'};
    event=vectorText(d.vector);
   }else if(action==='resume'&&v?.phase==='active'){
    v.phase='return';event=vectorText(v);
   }else if(action==='ack'&&v&&v.phase!=='active'){
    const answer=document.getElementById('vectorRead')?.value||'';
    const text=vectorText(v);
    if(checkReply(f.no,answer,[text]))return reject('CHECK CALLSIGN / '+text);
    if(v.phase==='return')delete d.vector;
    else v.phase='active';
    event='ACK '+text;
   }else return;
  }
  Motion.record(d,'CENTER '+event);logCrew(f,'ATC','SIM CENTER '+event);
  FDR.sample(f,'CENTER '+event);saveF(f);render();
 }
 let radioVoice=false,radioText=true;
 function radioPlay(){
  if(inboundRevision(f0()))return note(runwayIssue(f0()));
  const d=f0().motion,entry=d.pendingCall||clearance(f0());
  if(!entry)return note('ATC · لا توجد رسالة سابقة');
  const failed=()=>{
   if(f0()?.motion!==d)return;
   note('ATC · تعذر النطق المحلي بالإنجليزية. تحقق من أصوات الجهاز.'+
    (radioText?'':' اضغط ATC TEXT لعرض الرسالة.'));
  };
  try{ambience.radio(entry,failed)}catch{ambience.stopRadio();failed()}
 }
 function radioOption(btn,key){
  if(key==='voice'){
   radioVoice=!radioVoice;
   if(!radioVoice)ambience.stopRadio();
   btn.textContent='ATC VOICE '+(radioVoice?'ON':'OFF');
  }else{
   radioText=!radioText;
   btn.textContent='ATC TEXT '+(radioText?'ON':'OFF');
   const line=btn.closest('section').querySelector('[data-transmission]');
   if(line)line.hidden=!radioText;
  }
 }
 function atc(f){
  const d=f.motion,r=call(f);
  if(d.radio===1&&['eng1','eng2'].some(k=>f.sys[k]==='run'))return `<section id="radioBox">بدأ التشغيل مسبقاً دون تسجيل التصريح. <button class="btn" onclick="Sim.readback()">سجّل الإجراء الفائت دون تصريح رجعي</button></section>`;
  return `<section id="radioBox"><b>ATC • SIM ONLY · سيناريو افتراضي فقط، لا اتصال حي</b>${clearanceBar(f)}${channel(f)}
  <button class="btn" onclick="Sim.radioOption(this,'voice')">ATC VOICE ${radioVoice?'ON':'OFF'}</button>
  <button class="btn" data-text onclick="Sim.radioOption(this,'text')">ATC TEXT ${radioText?'ON':'OFF'}</button>
  <button class="btn" onclick="Sim.radioPlay()" ${!inboundRevision(f)&&(d.pendingCall||clearance(f))?'':'disabled'}>REPLAY ATC</button>
  <div>${escCdu(f.no)} · ${d.radio}/${radio.length} · ${r?r[1]:d.radio===radio.length?'انتهى الاتصال':clearance(f)?'تم تأكيد الرد':'انتظر المرحلة التالية'}</div>
  ${d.radio===3&&!d.requested&&f.missionStep===8?`<label>تمرين اختياري · حدّد ارتفاعاً أولياً بالقدم قبل طلب Tower. المصدر إعداد التمرين. بدونه يكون الصعود مباشراً.<input id="initialSIM" type="number" step="100" value="${d.initialClear||''}"></label>
  <button class="btn" onclick="Sim.control('ENERGY')">LOAD SIM ENERGY · ${EnergyPlan.label(f)}</button>
  <details data-energy-source><summary>مصدر سرعات الصعود · OFP / LIVE</summary>
  <p dir="ltr">${EnergyPlan.label(f,true)}</p>
  <p>الخطة تستخدم الوزن دون الوقود مع وقود المغادرة المخطط (BLOCK). الحساب الحي يستخدم الوقود المتبقي. تُحسب السرعة قبل تقريب العقدة والماخ، وقد تتغير مع الوزن. تحقق من مؤشر التكلفة ومستوى التحليق في PERF INIT قبل الاعتماد.</p></details>
  <details><summary>توقفات الصعود الاختيارية · SIM ONLY</summary>
  ارتفاعات تدريبية يحددها المتدرب فوق مطار المغادرة، وليست قيماً معتمدة. يتوقف الزمن للمراجعة دون تحريك أدوات التحكم.
  <label>Thrust Reduction · مراجعة خفض الدفع (ft)<input type="number" id="reduceSIM" value="${d.redAFE??d.reduceCue??''}"></label>
  <label>Acceleration · بدء التسارع (ft)<input type="number" id="accelSIM" value="${d.accAFE??d.accelCue??''}"></label></details>
  ${!d.useImport&&Fields[f.dep]&&Fields[f.arr]&&f.nm>100?`<label><input id="geoDeparture" type="checkbox" ${d.geoDeparture?'checked':''}> SIM DCT · مسار جغرافي تدريبي. اختر ارتفاع التسارع ثم اعتمد Staged climb. يحافظ LNAV على اتجاه المدرج حتى ارتفاع الانعطاف.</label>`:''}
  <button class="btn" onclick="Sim.control('STEP CLIMB')">Staged climb</button>`:''}
  ${inboundRevision(f)||!requiresGroundReset(f)&&runwayIssue(f)&&d.radio>=3&&f.fmc.v.rwy===f.plan?.departure?'<button class="btn" onclick="Sim.renew()">طلب إعادة إصدار التصريح</button>':''}
  ${r?`${d.requested?`<div data-transmission ${radioText?'':'hidden'} dir="ltr">${escCdu(f.no)}, ${escCdu(d.pendingCall?.text||instruction(f,r))}</div>${exam(f)?'':r[3]}<input value="${escCdu(d.draft||'')}" id="reply" oninput="f0().motion.draft=this.value" dir="ltr" maxlength="180" aria-label="ATC readback" autocomplete="off">`:''}
  <button class="btn" onclick="Sim.readback()">${d.requested?'إرسال الرد':'طلب الاتصال'}</button>`:''}
  ${vectorPanel(f)}
  <span class="warn">${escCdu(d.issue)}</span>
  <div dir="ltr">${d.requested?'READBACK REQUIRED':r?available(f,r[0])?'REQUEST · '+r[1]:'PENDING · CHECK AIRCRAFT / GROUND CREW':'NO PENDING READBACK'}</div>
  <details><summary>سجل التصاريح</summary>${(d.clearanceHistory||[]).map(x=>`<p dir="ltr">${escCdu(x.station)} · ${escCdu(x.frequency||'—')} · ${escCdu(x.text)} → ${escCdu(x.answer)}</p>`).join('')}</details></section>`;
 }
 // Approach PM checks and motion gate share the same readings. OFF holds travel.
 function finalDemand(f){
  const d=f.motion;
  // Nominal path ends 0.22 NM past threshold in Motion.guide.
  return Math.max(0,d.alt-Air.end(f).elev)*d.gs/(60*Math.max(.001,f.nm+.22-d.along));
 }
 function approachRows(f){
  const d=f.motion,q=tqState(f),rows=[];
  const add=(ok,label,actual,need,where)=>rows.push({ok:!!ok,label,actual,need,where});
  if(d){
   const nm=Math.hypot(f.nm-d.along,d.cross);
   if(f.gearExercise){
    add(d.gearSel==='DOWN','GEAR SEL',d.gearSel??'—','DOWN','Center → LANDING GEAR');
    add(Crew.gear(f)===1,'GEAR ACT',Crew.gear(f)===1?'DOWN & LOCKED':Crew.gearText(f),'DOWN & LOCKED','HYD A / CLOCK');
   }
   if(d.gaFlow)add(d.gaFlow.done,'GA CONFIG',gaStep(f)||'COMPLETE','7 / 7','SIM · '+gaAction(f));
   add(d.air&&!d.ga,'FINAL',d.ga?'GA':d.air?'AIR':'GROUND','AIR / NO GA','ND');
   add(d.along<f.nm&&nm<=9.6,'DIST',nm.toFixed(2),'≤ 9.6 NM / BEFORE RWY','ND');
   const required=finalDemand(f);
   add(required<=1500,'SIM VS',Math.ceil(required),'≤ 1500 FPM',required>1500?'GO AROUND':'FINAL');
   add(d.alt<=intercept(f)+100,'ALT',Math.round(d.alt),'≤ '+(intercept(f)+100)+' FT','PFD');
   const max=Math.min(175,Motion.flapLimit(d));
   add(d.speed<=max,'IAS',d.speed.toFixed(1),'≤ '+max+' KT','MCP / PFD');
  }
  add([30,40].includes(q.flaps),'FLAPS SEL',q.flaps,'30 / 40','Throttle → FLAPS');
  if(d)add(d.flapActual===q.flaps,'FLAPS ACT',d.flapActual?.toFixed(1)??'—','SEL '+q.flaps,'HYD B / CLOCK');
  add(q.speedBrake==='ARMED','SPEED BRAKE',q.speedBrake,'ARMED','Throttle');
  if(d)add(!call(f)&&!runwayIssue(f),'ATC',d.radio+'/10','APPROACH ACK','Radio');
  return rows;
 }
 function approachTask(f){
  const d=f.motion,q=tqState(f);
  const at=(selector,label,why)=>({screen:'sim',selector,label,why});
  if(gaStep(f))return at('#telemetry','GA · '+gaStep(f),gaAction(f));
  if(finalDemand(f)>1500||d.along>=f.nm)return at('[onclick="Sim.goAround()"]','GO AROUND · إعادة الاقتراب','المسافة لا تكفي عند السرعة الأرضية الحالية. معدل النزول المطلوب يتجاوز حد التوجيه الافتراضي أو تم تجاوز العتبة. راجع الوقود قبل إعادة الاقتراب ثم راقب OUTBOUND وطلب الاتصال الجديد.');
  if(d.speed>175)return at('#controls','IAS '+d.speed.toFixed(1)+' KT','راجع سرعة الاقتراب في EFB ثم اضبط MCP IAS. خفّض السرعة تدريجياً قبل تمديد الرفارف. بوابة التمرين تتطلب 175 عقدة أو أقل.');
  if(f.gearExercise&&d.gearSel!=='DOWN')return at("[onclick=\"Crew.selectGear('DOWN')\"]",'GEAR SEL '+(d.gearSel??'—')+' → DOWN','اختر DOWN في LANDING GEAR. وضع OFF يوقف الحركة حتى لو أظهر المؤشر DOWN & LOCKED. يتطلب التمرين تطابق الذراع والقفل.');
  if(f.gearExercise&&Crew.gear(f)!==1)return at('.gearUnit','GEAR TRANSIT',loads(f.sys).gear?'شغّل الساعة حتى يكتمل القفل DOWN & LOCKED.':'راجع ضغط النظام الهيدروليكي A.');
  if(d.flapActual!==q.flaps)return at('.axisDeck select','FLAPS ACT '+(d.flapActual??0).toFixed(1)+' → '+q.flaps,hydraulic(f.sys,'B').press?'شغّل الساعة وراقب الحركة حتى تطابق ACT مع SEL قبل تأكيد PM.':'تحقق من ضغط النظام الهيدروليكي B.');
  if(![30,40].includes(q.flaps)){
   const next=[1,2,5,10,15,25,30].find(x=>x>q.flaps);
   return at('.axisDeck select','FLAPS SEL '+q.flaps+' → '+next,'من FLAPS SEL مدّد تدريجياً وفق تمرين الاقتراب. تحقق من الحركة الفعلية. حد الدرجة التالية '+Motion.flapLimit({flapActual:next})+' عقدة وليس سرعة مستهدفة.');
  }
  if(q.speedBrake!=='ARMED')return {screen:'cockpit',selector:"[onchange*=\"'speedBrake'\"]",label:'SPEED BRAKE → ARMED',why:'سلّح مكابح الهواء من Throttle استعداداً للهبوط وتحقق من ARMED.'};
 }
 function physical(f,i){
  const d=f.motion,m=mcpState(f),q=tqState(f);
  switch(i){
   case 7:return d.gs===0&&!holdIssues(f).length;
   case 8:return d.rollVerified&&d.air&&d.speed>=f.efb?.external?.v2&&d.alt>=Air.end(f,false).elev+50&&d.vs>0;
   case 9:return q.flaps===0&&d.flapActual===0&&(!f.gearExercise||Crew.gear(f)===0)&&d.air&&m.altitude===cruise(f)&&(!f.plan||+f.fmc.v.crzFL===f.ofp.fl)&&d.alt>=9900&&Math.abs(d.alt-m.altitude)<50&&Math.abs(d.vs)<150;
   case 10:return !d.vector&&d.air&&(m.altitude===cruise(f)||Motion.cruisePreselect(f))&&d.level>=20&&d.leg>=1&&Math.abs(routeCue(f)?.error??d.cross)<3&&
    (f.plan?d.along>=Motion.tod(f):f.nm-d.along<=Math.max(25,d.alt*d.tas/108000+15));
   case 11:return (d.arrStep==null||d.arrStep===2&&Math.abs(d.cross)<.3&&Math.abs(((d.trackT-d.course+540)%360)-180)<5)&&d.along<f.nm&&(d.vert!=='VNAV'||!d.ap||Number.isFinite(d.vnavLevel))&&d.air&&d.peak-d.alt>500&&Math.abs(d.alt-intercept(f))<20&&Math.abs(d.vs)<150&&Math.abs(m.altitude-intercept(f))<1;
   case 12:return approachRows(f).every(row=>row.ok);
   case 13:return d.touch&&!d.air&&d.gs<1;
   case 14:if(TaxiIn.active(f)&&TaxiIn.shutdown(f))return false;
   case 15:return d.touch&&!d.air&&d.gs<1&&q.parkingBrake;
   default:return true;
  }
 }
 const hints={
  7:'مسار ALPHA تدريبي قصير. تبدأ منطقة التوقف بعد 111 م وتنتهي عند 185 م. حرّك الطائرة بالدفع بعد تحرير الفرامل. راقب السرعة الأرضية والمسافة. راجع مسار ALPHA وتوقّف داخل منطقة الانتظار. خفّض الدفع واستخدم الفرامل.',
  8:'طابق الرفارف مع EFB وارفع الدفع. حرّك أمر الميل للأعلى عند سرعة الإقلاع التدريبية. يلزم بلوغ V2 من بطاقة EFB وتجاوز 50 قدمًا بمعدل صعود موجب.',
  9:'اضبط MCP وفق التصريح بعد الرد. راقب سرعة التهيئة قبل سحب الرفارف تدريجياً. يمكن تفعيل CMD بعد الإقلاع.',
  10:'ثبّت الارتفاع 20 ثانية وتابع التقدم حتى نافذة النزول. قارن وقود الخطة بالمتبقي في النموذج.',
  11:'اختر ارتفاع الاعتراض المعروض ومعدل نزول سالب أو VNAV. راقب تناقص الارتفاع الفعلي حتى التقاط المستوى.',
  12:'راجع GEAR DOWN من Center وتحقق من DOWN & LOCKED. راقب المسافة إلى الوجهة والسرعة. يلزم دخول نطاق 9.6 ميلًا بسرعة لا تتجاوز 175 عقدة مع إعدادات الاقتراب.',
  13:'وجّه النزول نحو سطح التمرين باختيار صفر على MCP ثم VNAV لمسار تمرين 3 درجات. تحقق من المحاذاة والسرعة ومعدل النزول قبل اللمس. خفّض الدفع واستخدم المكابح الأرضية وأعد التهيئة بعد التوقف.',
  14:'تحقق من التوقف وفرامل الوقوف قبل إنهاء تشغيل المحركين.',
  15:'افصل المصادر وفق قائمة التأمين.'
 };
 function gate(f,i){return !f.motion||(!runwayIssue(f)&&!call(f)&&physical(f,i))}
 function gaHint(f){
  const d=f.motion;
  if(!d.ap)return 'CMD غير نشط. راجع شروط الطيار الآلي قبل الاعتماد على التوجيه.';
  if(d.lat!=='LNAV')return 'تحقق من LNAV على FMA. لا يوجّه HDG SEL الطائرة تلقائياً إلى محور العودة.';
  if(!d.at)return 'الدفع يدوي. راقب السرعة وافحص A/T في MCP.';
  const action=d.ga===1?'الابتعاد مقصود حتى نقطة الدوران.':'انتظر انخفاض XTK دون 0.05 ميل وخطأ المسار دون 3 درجات.';
  return action+' '+(!running(f)?'استأنف الزمن من ▶. ':'')+
   'تابع LNAV دون تعديل LEGS أو ضغط APP. '+(f.sys.ilsExercise?'APP متاح فقط بعد العودة ضمن 10 أميال.':'تمرين ILS غير مفعّل.')+
   (d.vert==='VNAV'&&!d.speedInt?' هدف السرعة من VNAV التدريبي.':' راجع IAS على MCP.')+
   ' بعد التقاط المحور تحقق من GEAR DOWN وسرعة لا تتجاوز 175 عقدة عند 9.6 ميل.';
 }
 function task(f){
  const i=f.missionStep||0;
  if(!f.motion||i>=16)return null;
  if(!tugClear(f)&&(!crewStartWindow(f)||[1,2].every(i=>f.sys['eng'+i]==='run')))return {screen:'sim',selector:'#tug',label:'GROUND CREW',why:'أثناء السحب يمكنك تأكيد خلو المنطقة مع الطاقم ثم طلب تصريح التشغيل، أو الانتظار حتى التوقف وتثبيت الفرامل وفصل الجرار.'};
  if(f.motion.radio===1&&['eng1','eng2'].some(k=>f.sys[k]==='run'))return {screen:'sim',selector:'#radioBox',label:'ATC',why:'بدأ المحرك مسبقاً. سجّل فوات تصريح التشغيل دون إصدار تصريح رجعي.'};
  if(runwayIssue(f))return {screen:"sim",selector:"#radioBox",label:"ATC • RWY",why:runwayIssue(f)};
  if(call(f))return tuneTask(f)||{screen:'sim',selector:'#radioBox',label:'ATC • '+call(f)[1],why:'اطلب رسالة التمرين ثم أعد المعلومة المطلوبة من وثائق الرحلة أو إعدادات الأجهزة.'};
  if(TaxiIn.active(f)&&!physical(f,i))return {screen:'sim',selector:'#taxiIn',label:'TAXI IN · '+f.motion.inbound.phase,why:TaxiIn.guide(f)};
  if(gaStep(f)&&!exam(f))return {screen:'sim',selector:'#telemetry',label:'GA · '+gaStep(f),why:gaAction(f)};
  if(f.motion.ga&&!exam(f))return {screen:"sim",selector:"#telemetry",label:Assessment.missed(f).label,why:gaHint(f)};
  if(i===7&&f.tq.parkingBrake&&!f.motion.atHold)return {screen:'cockpit',selector:"[onclick*=parkingBrake]",label:'PARKING BRAKE · SET',why:'راجع تصريح التحرك ومسار ALPHA وخلو المعدات الأرضية. حرر فرامل الوقوف من Throttle Quadrant فقط عندما تكون مستعداً.'};
  if(i===9&&f.motion.air){
   const d=f.motion,q=tqState(f);
   if(f.gearExercise&&Crew.gear(f)>0){
    const moving=d.gearSel==='UP';
    return {screen:'sim',selector:'.gearUnit',label:'LANDING GEAR · '+Crew.gearText(f),why:!loads(f.sys).gear?'لا يتحرك جهاز الهبوط دون ضغط HYD A. افحص المضخات.':moving?'راقب انتهاء حركة العجلات مع تشغيل الساعة حتى يظهر UP.':d.vs>0?'معدل الصعود موجب على PFD. اختر UP من LANDING GEAR لتقليل السحب في التمرين.':'تحقق أولاً من صعود موجب على مؤشر السرعة الرأسية.'};
   }
   if(q.flaps||d.flapActual>0)return {screen:'sim',selector:'.axisDeck select',label:'FLAPS · SEL '+q.flaps+' / ACT '+(d.flapActual??q.flaps).toFixed(1),why:!hydraulic(f.sys,'B').press?'راجع ضغط HYD B لحركة الرفارف.':q.flaps?'راقب سرعة IAS واتجاه التسارع قبل السحب التدريجي من FLAPS SEL. وضع الصعود النظيف في التمرين 0. لا تتوفر سرعات سحب معتمدة.':'اترك الساعة تعمل وتحقق من وصول ACT إلى 0.'};
  }
  if(i===12){
   const step=approachTask(f);
   if(step)return step;
  }
  if(!physical(f,i))return {screen:'sim',selector:'#controls',label:'PFD / ND • '+Math.round(f.motion.alt)+' ft',why:hints[i]};
  return null;
 }
 function enable(){
  const f=f0();if(!f||f.motion||(f.missionStep||0)>7)return;
  if(f.ofp.short)return note('المسافة قصيرة لمنحنى الحركة. يتاح التدريب الإجرائي فقط.');
  f.motion=Motion.initial(f);if(f.fmc?.heightReview)applyHeights(f);f.sys??=sysDefault();overheadState(f.sys);fmc(f);tqState(f);mcpState(f);
  saveF(f);go('sim');
 }
 // SIM-only straight apron exercise, a separate local coordinate system in NM.
 function taxiSvg(f){
  const d=f.motion;
  const a=Motion.alpha(d);
  const svg=ground(f).match(/<svg[\s\S]*?<\/svg>/)?.[0];
  if(!svg)return '';
  return `<svg viewBox="0 0 320 260" class="dynamic" dir="ltr" aria-label="ND ALPHA SIM">
  <text x="160" y="32">SIM • ALPHA → RWY ${escCdu(f.plan?.departure)}</text>
  <text x="160" y="65">GS ${d.gs.toFixed(1)} KT · ${Math.max(0,Math.round(a.end-d.taxi*1852))} m TO LIMIT</text>
  ${svg.replace('<svg ','<svg y="80" height="81" text-anchor="start" ')}
  <text x="160" y="179">SIM ALPHA · ${Math.max(0,Math.ceil((a.ready?a.start:130)-d.taxi*1852))} m TO HOLD ZONE</text>
  <text x="160" y="194">${d.taxiViolation?'RESET ALPHA':d.atHold?'HOLD POSITION':d.radio>=3&&!runwayIssue(f)?'STOP IN GREEN':'AWAIT TAXI CLEARANCE'}</text>
  <text x="160" y="225">SIM ONLY · NOT AIRPORT DATA</text></svg>`;
 }
 function lineupHelp(f){
  const d=f.motion,q=tqState(f),err=(d.heading-Air.end(f,false).heading+540)%360-180;
  const sel=efbInputs(f).flaps;
  return `<div data-lineup dir="rtl">FLAPS SEL ${q.flaps} / ACT ${d.flapActual?.toFixed(1)} · EFB ${escCdu(String(sel))}
  ${d.flapActual!==q.flaps?(!hydPressure(f.sys,'B')?'راجع ضغط HYD B في لوحة الهيدروليك':d.gs?'توقف بالفرامل لتشغيل الأنظمة منفردة':'أوقف زمن الحركة ثم اضغط +1 حتى تتطابق الرفارف'):''}
  <br>HDG Δ ${Math.abs(err).toFixed(2)}° / 3° · ${Math.abs(err)>3?'محاذاة فقط بعد تصريح البرج. افصل A/T، خفّض الذراعين إلى 10% أو أقل وشغّل الزمن. حرّك TILLER في لوحة التحكم نحو '+(err>0?'اليسار':'اليمين')+' ثم وسّطه وأوقف الطائرة بالفرامل. لا تستخدم TO/GA قبل اكتمال الشروط.':'راقب محور المدرج'}</div>`;
 }
 function ground(f){
  if(TaxiIn.active(f))return TaxiIn.view(f);
  const d=f.motion;
  if(!d||d.air||![7,8].includes(f.missionStep))return '';
  const roll=f.missionStep===8;
  const offset=(d.taxiOffset||0)*1852,angle=((d.heading-d.course+540)%360)-180;
  const side=v=>Math.abs(v)<.05?'CENTER':v>0?'RIGHT':'LEFT';
  const {name:limitName,metres:available}=Motion.rollLimit(f);
  const a=Motion.alpha(d),m=d.taxi*1852;
  const long=!roll&&d.alphaLong;
  const slope=Math.tan(angle*Math.PI/180);
  const edge=(Math.sign(slope)*.005*1852-offset)/slope;
  const drift=(roll||m>=a.start)&&Math.abs(angle)<90&&edge>0&&edge<available-(d.runwayMetres||0);
  const progress=roll?(available>0?(d.runwayMetres||0)/available:0):m/a.end;
  const x=20+Math.min(260,Math.max(0,progress*260)),y=long?23+(a.offset(m)+offset)*1.3:42+Math.max(-28,Math.min(28,(d.taxiOffset||0)*2600));
  return `<section id="groundMap" dir="ltr"><b>SIM • ${roll?"ROLL":"ALPHA → HOLD"} · RWY ${escCdu(f.plan?.departure||'—')}</b>
  ${f.groundStand||simGate(f)?'<small>START · '+escCdu(standLabel(f))+'</small>':''}
  <div>${roll?Math.round(d.runwayMetres||0)+' m ROLL':Math.max(0,Math.round(a.end-m))+' m TO LIMIT'} · GS ${d.gs.toFixed(1)} KT · TILLER ${d.tiller||0}%</div>
  ${roll?lineupHelp(f):''}
  <small data-taxi-live>${roll?'SIM RWY':'SIM LIMIT '+Motion.taxiLimit(d)+' KT'} · XTK ${Math.abs(offset).toFixed(1)} m ${side(offset)} · HDG Δ ${Math.abs(angle).toFixed(1)}° ${side(angle)} · BRAKES L ${d.toeL||0}% / R ${d.toeR||0}%</small>
  ${drift?`<div class="warn" dir="rtl">إذا ثبت الاتجاه، يصل المسار إلى الحد الجانبي التدريبي بعد ${Math.round(edge)} م باتجاه ${angle>0?'اليمين':'اليسار'}. راجع فرق الاتجاه HDG Δ والانحراف XTK وصحّح تدريجياً أثناء الحركة. هذا إسقاط مستقيم، وليس مسافة الإقلاع.</div>`:''}
  <svg viewBox="0 0 320 81" width="100%" aria-label="Synthetic ground exercise">
  ${roll?`<path d="M20 42H280" stroke="#475463" stroke-width="28"/>
  <path d="M20 29H280V55H20Z" stroke="white" fill="none"/>
  <path d="M20 42H280" stroke="white" stroke-dasharray="10 6"/>
  <g fill="white" font-size="11"><text x="10" y="15">SIM · RWY ${escCdu(f.plan?.departure)}</text>
  <text x="190" y="15">${limitName} ${available>0?available+' m':'—'}</text>
  <text x="10" y="77">${available>0?Math.max(0,Math.round(available-(d.runwayMetres||0)))+' m LEFT':'NO DISTANCE'} · HDG ${Math.round(d.heading)%360}°T</text></g>`:`
  ${long?`<path d="M20 23L128 50L237 23H282" stroke="#435569" stroke-width="24" fill="none"/>
  <path d="M20 23L128 50L237 23H282" fill="none" stroke="gold" stroke-dasharray="6 3"/>
  <path d="M114 47L143 47M244 23H280" stroke="#66f7a9" stroke-width="20" opacity=".4"/>
  <path d="M281 4V43M285 4V43" stroke="gold" stroke-width="2"/>
  <g fill="white" font-size="10"><text x="6" y="10">STAND</text><text x="95" y="76">A1 130–170 m</text><text x="224" y="60">HOLD 310–360</text></g>`: `
  <path d="M285 3H316V78H285Z" fill="#576372" stroke="white"/><path d="M302 4V77" stroke="white" stroke-dasharray="5 3"/>
  <path d="M20 42H284" stroke="#424e58" stroke-width="32"/><path d="M20 42H284" stroke="#ecc75c" stroke-dasharray="9 4"/>
  <path d="M176 42H280" stroke="#6adeb3" stroke-width="24" opacity=".35"/>
  <path d="M278 23V60M282 23V60" stroke="#ffce55" stroke-width="3"/>
  <g fill="white" font-size="11"><text x="6" y="15">STAND · ALPHA</text><text x="174" y="15">STOP 111–185 m</text><text x="15" y="77">${Math.round(d.taxi*1852)} m · XTK ${Math.round((d.taxiOffset||0)*1852)} m · HDG ${Math.round(d.heading)}°T</text></g>
`}`}
  <path transform="translate(${x} ${y}) rotate(${d.heading-d.course})" d="M11 0L-8 -7 -4 0 -8 7Z" fill="cyan"/></svg>
  ${long?`<div data-alpha>SIM · ${m.toFixed(1)} m · A1 ${a.ready?'STOP VERIFIED':'STOP REQUIRED'} · TARGET Δ ${m<150?'+8':m<300?'-8':'0'}°</div>
  <p dir="rtl">مسار تدريبي افتراضي. استخدم TILLER لضبط فرق الاتجاه HDG Δ ثم أعده للوسط. ${a.ready?'انعطف يساراً ثم حاذِ المدرج وتوقف في المنطقة الأخيرة.':'اتجه يميناً وتوقف تماماً عند A1 قبل متابعة الحركة.'}</p>`:''}
  ${!roll&&!m&&!d.gs&&!running(f)?`<button class="btn" onclick="Sim.control('ALPHA')">${long?'SHORT ALPHA':'ALPHA TURNS · 360 m'}</button>`:''}
  ${long?'':`<p dir="rtl">${roll?'مدرج تدريب افتراضي. راقب الانحراف الجانبي وفرق الاتجاه أثناء التسارع. عودة Tiller إلى المنتصف لا تعيد الطائرة إلى المحور.':'محور تمرين مستقيم، لا يمثل مخطط المطار. توقّف داخل الأخضر قبل الخط الأصفر. حد التمرين 20 عقدة و10 عند التوجيه الحاد، بما فيه الكبح التفاضلي. طابق الاتجاه ضمن 3 درجات عند التوقف. عند التجميد اخفض الدفع وطبّق الفرامل ثم استأنف.'}</p>`}
  ${(d.rollStop||d.groundStop)?'<strong class="warn">'+escCdu(d.rollStop||d.groundStop)+'</strong>':''}</section>`;
 }
 function clockLabel(f){return !f.pauseSys&&ticking(f)?'Ⅱ SYSTEMS':'▶ SYSTEMS'}
 function running(f){return !!owner&&owner===f?.id}
 function stop(){FDR.flush();releaseBrake();owner=null;carryMs=0}
 function pause(){
  const f=f0();
  if(f?.motion&&running(f))clockEvent(f,'PAUSE');
  stop();
  if(f)f.pauseSys=true;
  save(true);
  // Keep the live OFP viewport on automatic pause. Its timer reads the stopped model.
  if(document.querySelector('#flightMap [data-aircraft]'))return;
  // A held pointer defers render until release. Publish the last frame now.
  if(f?.motion&&FlightDeck.defer()){
   update(f);
   const clock=document.querySelector('#clock');
   if(clock)clock.textContent='تشغيل الزمن';
   const quick=document.querySelector('.axisDeck button[onclick="Sim.start()"]');
   if(quick)quick.textContent='▶ RUN';
   return;
  }
  render();
 }
 function clockEvent(f,msg){
  // Keep the full diagnostic in FDR, bound the short history to its import schema.
  Motion.record(f.motion,msg.length>130?msg.slice(0,129)+'…':msg);
  FDR.sample(f,msg);
 }
 function start(){
  const f=f0(),d=f?.motion;
  if(!d||f.completed)return;
  if(running(f)){pause();return}
  const reject=reason=>{clockEvent(f,"RUN REJECT • "+reason);saveF(f);note(reason)};
  if(FaultLab.held(f))return reject("SIM MAINT HOLD");
  if(TaxiIn.active(f)?.stopMode)return reject(TaxiIn.shutdown(f));
  if(handoff(f))return reject("SIM HOLD · CMD OFF / SIM FLARE");
  if((f.missionStep||0)<7){
   f.pauseSys=!!(!f.pauseSys&&ticking(f));f.systemsOnly=!f.pauseSys;saveF(f);render();return
  }
  if(TaxiIn.active(f)){
   if(!['EXIT','TAXI'].includes(d.inbound.phase))return reject(TaxiIn.guide(f));
   const missing=[f.sys.cart&&'AIR CART',!tugClear(f)&&'TUG',!loads(f.sys).brakes&&'BRAKES',!loads(f.sys).gear&&'HYD A',...[1,2].map(n=>f.sys['eng'+n]!=='run'&&'ENG '+n)].filter(Boolean);
   if(missing.length)return reject(missing.join(' / '));
  }
  if(!d.air&&gpuBlocked(f.sys))return reject('GPU CABLE • Ground crew');
  if(runwayIssue(f))return reject(runwayIssue(f));
  if(call(f))return reject('أنهِ التحضير واتصال المرحلة قبل تحريك النموذج.');
  if(requiresGroundReset(f))return reject('SIM • أعد تمرين ALPHA من شاشة الطيران');
  if(f.missionStep===7){
   const blocked=groundReasons(f);if(blocked.length)return reject(blocked.join(' • '));

   if(!tugClear(f))return reject('TUG • DISCONNECT BEFORE TAXI');
   if(![1,2].every(n=>f.sys['eng'+n]==='run'&&onlineGen(f.sys,n)&&fuelFeed(f.sys,n)))return reject('SIM TAXI • ENG / GEN / FUEL');
   if(!loads(f.sys).brakes||!loads(f.sys).gear)return reject('SIM TAXI • HYD A / BRAKES');
   if(d.groundStop&&!d.brake&&!d.toeL&&!d.toeR)return reject('SIM • اخفض الدفع واستخدم الفرامل للاستئناف');
  }
  if(f.missionStep===8&&!d.air&&!d.rto){
   const issues=departureIssues(f);
   if(issues.length&&!correctionAllowed(f))return reject(issues.join(' • '))
  }
  if(f.missionStep===9&&d.initialClear&&d.radio===4&&mcpState(f).altitude!==d.initialClear)return reject('MCP ALT • TOWER '+d.initialClear+' FT');
  clockEvent(f,'RUN');
  owner=f.id;last=checkpoint=performance.now();carryMs=0;render();
 }
 // Legacy saves can have an acknowledged initial altitude without the later
 // optional energy schedule. Never infer a past action or overwrite a cue.
 function canReviewEnergy(f){
  const d=f.motion;
  return !!(f.plan?.version===3&&d.radio===4&&d.initialClear&&!d.rto&&!d.ga&&
   !d.redAFE&&!d.reduceCue&&!d.accelCue&&!d.cueStep&&!d.initialReached&&!d.touch&&
   ((f.missionStep===8&&!d.air)||(f.missionStep===9&&d.air&&d.takeoffPower)));
 }
 function control(k,v,drag=false){
  const f=f0(),d=f?.motion;
  if(!d||UI.inspect)return;
  if(k==='REJOIN'){
   if(running(f)||d.along<f.nm||!Motion.startArrival(f))return note('SIM REJOIN • PAUSE / DESCENT ATC / PAST RWY');
   FDR.sample(f,'ATC SIM REJOIN');saveF(f);render();return;
  }
  if(k==='TO/GA'||k==='A/T'&&!d.air){
   const reason=Motion.select(f,k);
   FDR.sample(f,reason?'MODE REJECT '+reason:'MODE SELECT '+k+(Motion.thrustHold(d)?' THR HLD':' ' + (d.takeoffPower?'N1':d.atArm?'ARM':'OFF')));
   if(reason)return note(reason);
   Motion.record(d,d.takeoffPower?'SIM N1':d.atArm?'A/T ARM':'A/T OFF');
   saveF(f);render();return;
  }
  if(k==='ROLL FLOW'&&f.missionStep===8&&!d.air&&!d.runwayMetres&&!d.gs&&!running(f)){
   d.ltoGround=!d.ltoGround;saveF(f);render();return;
  }
  const review=k==='REVIEW CLB';
  if(review){
   if(!canReviewEnergy(f)||running(f))return note('PAUSE • CHECK INITIAL CLEARANCE / EXISTING CUES');
   if(!takeoffN1Ready(f))return note('CHECK ACT N1 / EXEC');
  }
  if(k==='ENERGY'&&d.eoCue)return note('EDIT TAKEOFF REF 2');
  if(review||k==='ENERGY'&&d.radio===3&&!d.requested&&f.missionStep===8&&!d.air&&!d.gs){
   const p=EnergyPlan.schedule(f);
   if(!p||!f.fmc.perf||+f.fmc.v.ci!==p.ci||+f.fmc.v.crzFL!==p.fl||p.red<=50||p.acc<=p.red)return note('CHECK PERF INIT / CI / FL');
   if(review){
    const field=Air.end(f,false).elev;
    if(p.acc+field>=d.initialClear-4||d.alt-field>=p.red)return note('CHECK INITIAL ALT / RED ALREADY PASSED • لا يُعاد تطبيق خفض الدفع بأثر رجعي');
   }
   if(!confirm(EnergyPlan.label(f)+' · تطبيق نموذج التمرين؟ تبقى قيود FMC المدخلة يدوياً مقدّمة.'))return;
   f.fmc.energy=1;d.reduceCue=p.red;d.accelCue=p.acc;delete d.cueStep;
   if(review){
    Motion.record(d,'SIM ENERGY APPROVED • RED '+p.red+' ACC '+p.acc);
    FDR.sample(f,'SIM ENERGY APPROVED');
   }
   saveF(f);render();return;
  }
  if(k==='STEP CLIMB'&&d.radio===3&&!d.requested&&f.missionStep===8&&!d.air){
   const alt=Number(document.querySelector('#initialSIM').value);
   if(!Number.isInteger(alt)||alt%100||alt<=Air.end(f,false).elev+50||alt>=cruise(f))return note('SIM • 100 FT STEPS ABOVE FIELD + 50 AND BELOW CRUISE');
   const red=Number(document.querySelector('#reduceSIM').value),acc=Number(document.querySelector('#accelSIM').value);
   const geo=!!document.getElementById('geoDeparture')?.checked;
   if(geo&&(!red||!acc||d.gs||d.useImport||!f.fmc.rte))return note('SIM DCT • STOP / RTE ACT / RED + ACCEL');
   if(red||acc){
    if(!Number.isInteger(red)||!Number.isInteger(acc)||red<=50||(!d.eoCue&&(red>=acc||acc>=alt-Air.end(f,false).elev-4)))return note('SIM • 50 FT < REDUCTION < ACCELERATION < INITIAL ABOVE FIELD');
    if(d.eoCue&&(red!==d.redAFE||acc!==d.accAFE))return note('EDIT TAKEOFF REF 2');
    if(!d.eoCue){d.reduceCue=red;d.accelCue=acc}
   }else if(d.eoCue)return note('EDIT TAKEOFF REF 2');
   else{delete f.fmc.energy;delete d.reduceCue;delete d.accelCue}
   delete d.cueStep;
   if(geo)d.geoDeparture=true;else delete d.geoDeparture;
   delete d.geoTurn;
   d.initialClear=alt;delete d.initialReached;saveF(f);render();return;
  }
  if(k==='ALPHA'&&f.missionStep===7&&!d.gs&&!d.taxi&&!running(f)){
   d.alphaLong=!d.alphaLong;d.alphaStop=false;saveF(f);render();return;
  }
  if(k==='ARM RTO'){
   if(f.missionStep!==8||d.air||d.gs||d.rto)return note('SIM RTO · STOP BEFORE ROLL');
   if(!d.rtoArmed&&!loads(f.sys).brakes)return note('SIM RTO · BRAKE POWER REQUIRED');
   d.rtoArmed=!d.rtoArmed;
   Motion.record(d,d.rtoArmed?'SIM RTO ARM':'SIM RTO OFF');saveF(f);render();return;
  }
  if(k==='RTO'){
   if(f.missionStep!==8||d.air||!d.gs||d.rto)return note('RTO • ROLL ONLY');
   d.at=d.atArm=d.takeoffPower=false;d.rto=true;
   f.tq.thrust1=f.tq.thrust2=0;
   if(d.rtoArmed&&d.rollCalls?.includes('80 KNOTS')&&loads(f.sys).brakes&&!f.tq.parkingBrake&&!d.brake&&!d.toeL&&!d.toeR&&!holdingBrake(d))d.rtoActive=true;
   delete d.rtoArmed;
   Motion.record(d,d.rtoActive?'SIM RTO ACTIVE':'RTO • MANUAL BRAKES REQUIRED');saveF(f);render();return;
  }
  if(d.rto&&['A/T','TO/GA'].includes(k))return note('RTO • RESET ALPHA');
  if(k==='VOICE ROLL'){f.voiceRoll=!f.voiceRoll;saveF(f);render();return}
  if(k==='rate'){
   if(!Motion.rates.includes(+v))return;
   d.rate=+v;
  }else if(['stick','roll'].includes(k)){
   const limit=k==='stick'?15:30;
   if(!String(v).trim()||!Number.isFinite(+v)||Math.abs(+v)>limit)return note('INVALID CONTROL');
   d[k]=+v;FlightDeck.syncYoke(d);
   if(drag)return;
   saveF(f);return;
  }else if(k==='PEDALS OFF'){
   releaseBrake();d.brake=false;d.toeL=d.toeR=0;
  }else if(k==='AUTO STOP'||k==='REV PAIR'){
   const q=tqState(f),auto=k==='AUTO STOP',key=auto?'autoStop':'reverse';
   if(auto&&v!==undefined&&v!=='OFF'&&!Object.hasOwn(Motion.autoRates,v))return note('SIM • INVALID AUTOBRAKE');
   const reject=reason=>{FDR.sample(f,k+' REJECT • '+reason);note(reason)};
   if(auto?(v==='OFF'||v===undefined&&d.autoStop):d[key]){
    delete d[key];
    if(auto)delete d.autoLevel;
   }
   else{
    if((f.missionStep!==13&&!(auto&&d.air&&f.missionStep===12))||d.ga||(!d.air&&(!d.touch||d.gs<1||d.stop!=null)))return reject('SIM • LANDING ONLY');
    if(!auto&&d.air)return reject('SIM • TOUCHDOWN REQUIRED');
    if(!d.air&&(q.thrust1||q.thrust2||d.at))return reject('SIM • A/T OFF + IDLE BOTH');
    if(auto&&!loads(f.sys).brakes)return reject('SIM • HYD A/B PRESSURE REQUIRED');
    if(auto&&q.parkingBrake)return reject('SIM • PARKING BRAKE SET');
    if(auto&&(d.brake||d.toeL||d.toeR||holdingBrake(d)))return reject('SIM • RELEASE PEDALS • L '+(d.toeL||0)+'% R '+(d.toeR||0)+'% • تحقق من BRAKE LOCK');
    if(!auto&&(!d.fuel||f.sys.eng1!=='run'||f.sys.eng2!=='run'))return reject('SIM • BOTH ENGINES REQUIRED');
    if(auto)d.autoLevel=v??'3';
    d[key]=true;
   }
   if(auto)FDR.sample(f,'AUTOBRAKE SELECT '+Motion.autoSetting(d));
   const change=k+(d[key]?' ON':' OFF');
   Motion.record(d,change);FDR.sample(f,change);
  }else if(k==='brake'){releaseBrake();d.brake=!d.brake;d.toeL=d.toeR=0;}
  else{
   if(k==='ALT INTV'||k==='SPD INTV')FDR.sample(f,'MODE REQUEST '+k);
   const error=Motion.select(f,k);
   if(!error)rejectedMode.delete(d);
   FDR.sample(f,error?'MODE REJECT '+error:'MODE SELECT '+k);
   if(!error)Motion.record(d,k+" • "+d.lat+" / "+d.vert+" CMD "+(+d.ap)+" AT "+(+d.at));
   if(error){
    const sig=JSON.stringify([k,error,d.time,f.missionStep,d.lat,d.vert,d.ap,d.app,d.vnavLevel,f.sys.ilsExercise,f.mcp?.altitude,f.mcp?.ias]);
    if(rejectedMode.get(d)!==sig){
     rejectedMode.set(d,sig);
     d.stats.modes++;d.errors++;Motion.record(d,error);examFault(f,error);saveF(f);
    }
    if(error.startsWith('APP • SIM ILS OFF'))return note(error+' · للتمرين الاختياري اختر Cockpit → MCP → SIM LOC / GS ثم تحقق من شروط الالتقاط.');
    if(error.includes('VNAV ALT REQUIRED'))return note(error+' · لا يوجد قيد تثبيت نشط لتحريره. راجع FMA وتصريح الارتفاع وMCP قبل إعادة المحاولة.');
    return note(error);
   }
  }
  saveF(f);render();
 }
 function panel(f){
  const d=f.motion;
  if(!d)return `<div class="card">${(f.missionStep||0)<=7?'<button class="btn pri" onclick="Sim.enable()">تفعيل المحاكاة الديناميكية لهذه الرحلة</button>':'احتُفظ بالرحلة الإجرائية الجارية. اختر رحلة جديدة لتجربة الحركة.'}
  <p>تدريب تقريبي غير معتمد. يبدأ الزمن قبل التاكسي بعد التحضير. يستمر اختيار النمط الديناميكي في هذه الرحلة ويضيف شروط الحركة والاتصال.</p></div>`;
  return `${requiresGroundReset(f)?(staleTaxiAxis(f)?'<p>محور التاكسي المحفوظ لا يطابق مدرج المغادرة. أوقف الزمن، صفّر الدفع وثبّت PARK BRAKE ثم أعد ALPHA واطلب تصريحي Ground وTower من جديد. تبقى بيانات الرحلة والمحركات محفوظة.</p>':'')+'<button class="btn" id="retryTaxi" onclick="retryTaxi()">إعادة تمرين ALPHA من الموقف التدريبي</button>':''}<div class="simbar">
  ${[7,8].includes(f.missionStep)&&!d.air?'<button class="btn" id="flapStep" onclick="stepGroundFlaps()" '+(groundFlaps(f)?'':'disabled')+'>FLAPS · SYSTEMS +1</button>':''}
  <button class="btn pri" id="clock"  onclick="Sim.start()" ${f.completed?'disabled':''}>${(f.missionStep||0)<7?clockLabel(f):running(f)?'إيقاف مؤقت':'تشغيل الزمن'}</button>
  <select id="rate" aria-label="Simulation rate" onchange="Sim.control('rate',this.value)">${Motion.rates.map(v=>`<option value="${v}" ${d.rate===v?'selected':''}>×${v}</option>`).join('')}</select>
  <button class="btn" onclick="go('mission')">قائمة المرحلة</button>
  <button class="btn" onclick="go('cockpit')">الأجهزة</button>
  <button class="btn" onclick="go('sim')">الطيران</button>
  <div dir="ltr" data-runtime>TRAINER ${APP_BUILD}</div><div id="telemetry">${status(f)}</div></div>`;
 }
 function monitor(f){
  const m=mcpState(f);
  return `<div class="watch" dir="ltr"><div data-clearance>${clearanceBar(f)}</div>
   ${['pfd','nd'].map(id=>`<button type="button" aria-label="Zoom ${id}" onclick="this.classList.toggle('wide')" data-watch="${id}">${displayData(f,id,'L',id==='pfd'?motionPFD:motionND)||'NO AC'}</button>`).join('')}
   <details dir="rtl" style="grid-column:1/-1"><summary>الارتفاع البنفسجي · PFD</summary>شاشة الطيران الأساسية (Primary Flight Display) تعرض الهدف بالقدم فوق مستوى البحر. SIM RWY هو ارتفاع عتبة المدرج في بيانات التمرين عند التوجيه النهائي، وليس ارتفاعك فوق الأرض أو إعداد لوحة التحكم MCP. HOLD هو ارتفاع التثبيت، وVNAV هدف الملاحة الرأسية.</details>
   <output id="quickEng">${quickEngine(f)}</output>
   ${['ias','heading','altitude','vs'].map(k=>`<label>MCP ${k.toUpperCase()}<input type="number" value="${m[k]}" onchange="return mcpSet('${k}',this.value)"></label>`).join('')}
   <button class="btn" onclick="document.getElementById('radioBox').scrollIntoView({block:'center'})">ATC · ${f.motion.radio}</button>
   </div>`;
 }
 function quickEngine(f){
  if(!grid(f.sys).any)return 'ENGINE DISPLAY OFF';
  return [1,2].map(n=>{
   const e=engineData(f,n);
   return 'E'+n+' N1 '+Math.round(e.n1)+' N2 '+Math.round(e.n2)+' EGT '+Math.round(e.egt);
  }).join(' / ');
 }
 // Four synthetic slope lights relative to the same threshold plane as SIM G/S.
 // Outer bands are display choices, not airport PAPI calibration.
 function slopeLights(angle){
  const white=angle<2.5?0:angle<2.8?1:angle<=3.2?2:angle<3.5?3:4;
  return '<g data-sim-papi="'+white+'" aria-label="SIM PAPI '+white+' white">'+
   [0,1,2,3].map(i=>'<circle cx="'+(15+i*12)+'" cy="108" r="5" stroke="#101820" fill="'+(i<white?'white':'#ff4949')+'"/>').join('')+
   '<text x="8" y="125" fill="white" font-size="10">SIM PAPI</text></g>';
 }
 function runwayAvailable(f){return !!f.plan&&[8,9,11,12,13].includes(f.missionStep)}
 // Runway coordinates only. No terrain or antenna simulation.
 function runwayView(f){
  const d=f.motion,landing=f.missionStep>=11;
  if(!runwayAvailable(f))return '';
  const rw=Air.end(f,landing),length=landing?rw.length-(rw.displaced||0):f.efb?.external?.tora||rw.length;
  const h=Math.max(0,d.alt-rw.elev);
  // DR starts at separation in the training frame. Project onto the departure axis.
  const leg=!landing&&d.air&&d.dr&&!d.relativeDR?sphereLeg(Fields[f.dep].coords,Fields[f.arr].coords,d.dr):null;
  const turn=leg?(leg.bearing-rw.heading)*Math.PI/180:0;
  const east=leg?leg.along*Math.sin(turn)+leg.cross*Math.cos(turn):0;
  const forward=leg?leg.along*Math.cos(turn)-leg.cross*Math.sin(turn):0;
  const x=landing?(d.along-f.nm)*1852:(d.runwayMetres||0)+1852*forward;
  const y=1852*(landing?d.cross:(d.taxiOffset||0)+east);
  const path=landing&&(!d.air||d.arrStep===2||!Motion.departure(f))&&!d.ga;
  const valid=landing?path:!d.air||!!leg&&x<length&&x>=0;
  const fmt=n=>Number.isFinite(n)?Math.round(n):'—';
  const perf=f.efb?.external,flap=Arrival.entered(f)?.flaps??(f.tq.flaps===40?40:30);
  const v=landing?Arrival.speeds(f,flap):null;
  const margin=Motion.runwayMargin(f);
  const label=landing?'LANDING VIEW':'TAKEOFF VIEW';
  const mode=UI.runwayMode||'TOP';
  const bank=d.bank||0,err=((d.heading-rw.heading+540)%360)-180;
  let art='';
  if(!valid)art='<text x="160" y="70" text-anchor="middle" fill="white">SIM · OUTSIDE RUNWAY FRAME</text>';
  else if(mode==='TOP'){
   const scale=260/(length+Math.max(0,-x)+Math.max(0,x-length)),left=30-Math.min(0,x)*scale;
   art=`<rect x="${left}" y="46" width="${length*scale}" height="40" fill="#49566a" stroke="white"/>
   <path d="M${left} 66h${length*scale}" stroke="white" stroke-dasharray="7 4"/>
   <path transform="translate(${left+x*scale} ${66+y*40/rw.width}) rotate(${err})" fill="#5afada" d="M12 0L0 -3L-4 -12L-6 -12L-4 -2L-11 -4V4L-4 2L-6 12L-4 12L0 3Z"/>
   <text x="10" y="119" fill="white">SIM · lateral scale enlarged</text>`;
  }else if(mode==='SIDE'){
   const scale=265/(length+Math.max(0,-x)),left=25-Math.min(0,x)*scale;
   const vert=90/Math.max(100,h*.3048,-x*Math.tan(Math.PI/60));
   art=`<path stroke="#eee" stroke-width="5" d="M${left} 108h${length*scale}"/>
   <path stroke="#fc8" stroke-dasharray="5 3" d="M${left} 108L25 ${108+Math.min(0,x)*Math.tan(Math.PI/60)*vert}"/>
   <path transform="translate(${left+x*scale} ${104-h*.3048*vert}) rotate(${-d.pitch})" fill="#5afada" d="M14 0L-10 -3L-14 -10L-16 1L10 2Z"/>`;
  }else{
   const horizon=56+3*d.pitch,near=Math.max(4,-x),far=length-x;
   const project=(a,z)=>[160+180*(a-y)/z-3*err,horizon+180*(h*.3048+4)/z].join(',');
   const w=rw.width/2;
   const edges=[];
   // Project individual fixed pavement marks, not screen-space dashes.
   for(let i=0;i<32;i++){
    const start=Math.max(near,length*i/32-x),end=length*(i+.5)/32-x;
    if(end>start)edges.push('<path stroke="white" d="M'+project(0,start)+'L'+project(0,end)+'"/>');
   }
   for(const [z,color] of [[-x,'#59ffac'],[far,'#ff645e']]){
    if(z<near)continue;
    for(let i=-4;i<=4;i++)edges.push('<circle r="1.5" fill="'+color+'" transform="translate('+project(w*i/4,z)+')"/>');
   }
   // Equal-spaced, illustrative edge markers. Clip every point behind the eye.
   for(let i=0;i<=32;i++){
    const z=length*i/32-x;
    if(z<near)continue;
    for(const side of [-w,w])edges.push('<circle r="1.1" fill="white" transform="translate('+project(side,z)+')"/>');
   }
   art=`<g transform="rotate(${-bank} 160 65)"><rect x="-300" y="-400" width="920" height="${400+horizon}" fill="#27638d"/>
   ${far>near?`<polygon points="${project(-w,near)} ${project(w,near)} ${project(w,far)} ${project(-w,far)}" stroke="white" fill="#454b57"/>
   ${edges.join('')}`:''}</g>`;
  }
  const monitor=landing&&d.air&&f.sys.ilsExercise;
  const issue=monitor&&(Crew.signalIssue(f)||(!path?'WAIT SIM FINAL':''));
  const station=monitor&&Crew.navStation(f);
  const ils=path&&Crew.deviations(f);
  const gate=ils&&Motion.approachGate(d,ils);
  const loc=d.lat==='LOC'?'CAP':!d.app?'RAW':'ARM '+gate?.loc;
  const gs=d.vert==='G/S'?'CAP':!d.app?'RAW':d.lat!=='LOC'?'WAIT LOC':'ARM '+(gate?.loc==='READY'?gate.gs:gate?.loc);

  const angle=Math.atan2(h*.3048,-x)*180/Math.PI;
  const trend=path&&!exam(f)&&Motion.finalTrend(f);
  if(path&&d.air&&x<0&&x>=-10*1852&&Math.abs(err)<90&&mode==='FWD')art+=slopeLights(angle);
  return `<b>${label} · SIM ${landing?f.plan.arrival:f.plan.departure} · ${rw.heading}°T</b>
  <svg viewBox="0 0 320 130" style="width:100%;height:19vh;background:#183632">${art}</svg>
  ${valid?`RWY ${length}×${rw.width} m · ${x<0?'THR '+fmt(-x):'USED '+fmt(x)} m · ${margin?'FRAME ':''}LEFT ${fmt(Math.max(0,length-Math.max(0,x)))} m · XTK ${y.toFixed(1)} m<br>`:''}
  ${margin?`<b data-runway-margin>${margin.name} · ${margin.leftM==null?escCdu(margin.status):margin.limitM+' m · '+(margin.leftM < -1e-6?'EXCEEDED ':'LEFT ')+fmt(Math.abs(margin.leftM))+' m'}</b><br>`:''}
  ${path&&x<0?`SIM 3° · ${angle.toFixed(2)}° · ${angle>3.2?'HIGH':angle<2.8?'LOW':'ON PATH'}<br>`:''}
  ${monitor?'<span data-ils-status>SIM ILS · NAV'+(d.channel==='B'?2:1)+' · '+(issue?escCdu(issue):station?escCdu(station.id)+' · '+(f.sys.navSim?.manual?(station.freq/100).toFixed(2)+' MHz':'AUTO SIM'):'SIM AXIS')+'</span><br>':''}
  ${ils?'SIM LOC '+ils.loc.toFixed(2)+'° '+loc+' · G/S '+ils.gs.toFixed(2)+'° '+gs+'<br>':''}
  IAS ${fmt(d.speed)} GS ${fmt(d.gs)} kt · N1 ${fmt(d.n1)}/${fmt(d.n2)}% · VS ${fmt(d.vs)} fpm<br>
  ALT ${fmt(d.alt)} MSL · SIM RWY +${fmt(h)} ft · HDG ${fmt(d.heading)%360}°T<br>PITCH ${d.pitch.toFixed(1)}° · q ${d.longitudinal?.rate?.toFixed(2)??'—'}°/s<br>
  ${landing?`SIM F${flap} VREF ${v.ref} VAPP ${v.app} kt · TD ${fmt(d.offset)} STOP ${fmt(d.stop)} m`:`V1/VR/V2 ${fmt(perf?.v1)}/${fmt(perf?.vr)}/${fmt(perf?.v2)} kt · RED/ACC ${fmt(d.reduceCue)}/${fmt(d.accelCue)} ft`}
  · GEAR ${Crew.gearText(f)} · F ${f.tq.flaps}/${fmt(d.flapActual)}
  ${trend?'<br>SIM PROJ · NO FLARE · '+fmt(trend.offset)+' m · XTK '+fmt(trend.lateral)+' m':''}`;
 }
 function runwayPanel(f){
  const fmtDatum=v=>Number.isFinite(v)?v:"—";
  if(!runwayAvailable(f))return '';
  return `<div id="runway109" dir="ltr" class="rw109">
   <button type="button" onclick="Sim.focusRunway(this)">⤢ VIEW</button>
   ${['TOP','SIDE','FWD'].map(k=>`<button type="button" data-scene="${k}" aria-pressed="${k===(UI.runwayMode||'TOP')}" onclick="Sim.runwayMode('${k}')">${k}</button>`).join('')}
   <details class="datum144"><summary>FT · مرجع الارتفاع</summary>APT ${fmtDatum(Fields[f.missionStep>=11?f.arr:f.dep].elev)} ft MSL · RWY ${fmtDatum(Air.end(f,f.missionStep>=11).elev)} ft MSL<br><span dir="rtl">الارتفاع فوق مستوى البحر ناقص ارتفاع طرف المدرج في النموذج. لا يقيس التضاريس أو ارتفاع الهوائي.</span></details>
   <div id="rwLive">${runwayView(f)}</div></div>`;
 }
 function focusRunway(button){
  UI.flightFocus=button.closest('#controls').classList.toggle('fly109')?f0().id:null;
 }
 function runwayMode(k){
  UI.runwayMode=k;
  document.querySelectorAll('#runway109 [data-scene]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.scene===k));
  document.getElementById('rwLive').innerHTML=runwayView(f0());
 }
 function axes(f){
  const d=f.motion,q=tqState(f);
  const axis=(k,name,v,min=0)=>`<label>${name} <output>${v}</output><input type="range" data-axis="${k}" aria-label="${name}" min="${min}" max="100" value="${v}" oninput="Sim.axis(this)" onchange="Sim.axis(this,true)"></label>`;
  return `<div class="axisDeck" dir="ltr">
   ${TaxiIn.active(f)?'<div class="groundSwitch"><button class="btn" onclick="Sim.focusGround()">GROUND · خريطة / رجوع</button><button class="btn" onclick="Sim.zoomGround()">⤢ 1× / 2× / 3×</button></div>':''}
   <strong id="quickGS">${readings(f)}</strong>
   ${axis('both','BOTH THRUST %',Math.round((q.thrust1+q.thrust2)/2))}
   ${axis('tiller','TILLER',d.tiller||0,-100)}${axis('rudder','RUDDER',d.rudder||0,-100)}
   ${axis('toes','BRAKE BOTH %',Math.min(d.toeL||0,d.toeR||0))}
   ${axis('toeL','LEFT %',d.toeL||0)}${axis('toeR','RIGHT %',d.toeR||0)}
   <button class="btn" onclick="tqSet('parkingBrake')">PARK ${q.parkingBrake?'SET':'OFF'}</button>
   <label>FLAPS SEL<select onchange="tqSet('flaps',Number(this.value))">${[0,1,2,5,10,15,25,30,40].map(x=>`<option ${x===q.flaps?'selected':''}>${x}</option>`).join('')}</select></label>
   <button class="btn" onclick="Sim.start()">${(f.missionStep||0)<7?clockLabel(f):running(f)?'Ⅱ PAUSE':'▶ RUN'}</button>
  </div>`;
 }
 function readings(f){
  const d=f.motion;
  const l=d.longitudinal;
  const trim=l?` · SIM CG ${l.cg}% · TRIM ${f.tq.labTrim} · YOKE ${Math.round(d.stick/15*100)}% · ELEV ${l.elevator.toFixed(1)}° · PITCH ${d.pitch.toFixed(1)}° · RATE ${l.rate.toFixed(2)}°/s · ${d.forceModel?'ACCEL °/s²':'M REL'} ${l.moment.toFixed(2)}`:'';
  return `GS ${d.gs.toFixed(1)} · IAS ${Math.round(d.speed)} KT · HDG ${Math.round(d.heading)}°T · N1 ${Math.round(engineData(f,1).n1)}/${Math.round(engineData(f,2).n1)}% · FLAPS ACT ${(d.flapActual??0).toFixed(1)}${trim}`;
 }
 function axis(el,commit=false,source="RANGE"){
  const f=f0(),d=f.motion,q=tqState(f),k=el.dataset.axis;
  if(!d||UI.inspect)return;
  const v=Number(el.value);
  if(k==='both'){
   if(d.at&&!Motion.thrustHold(d)){el.value=(q.thrust1+q.thrust2)/2;return}
   q.thrust1=q.thrust2=v;
   document.querySelectorAll('#quadrant input[type=range]').forEach(x=>{x.value=v;x.nextElementSibling.textContent=v+'% lever travel'});
   if(commit){
    d.stats.throttle++;
    FDR.sample(f,'BOTH THRUST '+source+' '+v+'%');
   }
  }else if(k==='toes'||k==='toeL'||k==='toeR'){
   d.brake=false;
   if(k!=='toeR')d.toeL=v;
   if(k!=='toeL')d.toeR=v;
   for(const [name,val] of Object.entries({toeL:d.toeL||0,toeR:d.toeR||0,toes:Math.min(d.toeL||0,d.toeR||0)})){
    const x=document.querySelector('[data-axis='+name+']');if(x){x.value=val;x.previousElementSibling.value=val}
   }
   document.querySelector('[onclick*="Sim.control(\'brake\')"]')?.setAttribute('aria-pressed','false');
  }else d[k]=Math.abs(v)<4?0:v;
  el.previousElementSibling.value=el.value;
  if(d.autoStop)refreshAuto(f);
  if(commit)saveF(f);
 }
 // Each touch owns its range. Ignore browser focus changes from another finger.
 const axisPointers=new Map();
 // A held pedal is a live gesture, never part of the saved aircraft state.
 let heldBrake=null;
 function holdingBrake(d){return heldBrake?.motion===d}
 function releaseBrake(e){
  if(!heldBrake||e?.pointerId!=null&&e.pointerId!==heldBrake.id)return;
  heldBrake=null;
  if(f0()?.motion?.autoStop)refreshAuto(f0());
  document.querySelectorAll('[data-pedal]').forEach(b=>b.setAttribute('aria-pressed','false'));
 }
 document.addEventListener('pointerdown',e=>{
  const el=e.target.closest?.('[data-pedal]'),d=f0()?.motion;
  if(!el||!d||UI.inspect||heldBrake||e.button!==0)return;
  e.preventDefault();el.setPointerCapture(e.pointerId);
  heldBrake={motion:d,id:e.pointerId};
  if(d.autoStop)refreshAuto(f0());
  if(TaxiIn.active(f0())){document.querySelectorAll('[data-pedal]').forEach(b=>b.setAttribute('aria-pressed','true'));return}
  d.brake=false;d.toeL=d.toeR=0;
  document.querySelectorAll('[data-axis^=toe]').forEach(x=>{x.value=0;x.previousElementSibling.value=0});
  document.querySelectorAll('[data-brake-lock]').forEach(b=>b.setAttribute('aria-pressed','false'));
  document.querySelectorAll('[data-pedal]').forEach(b=>b.setAttribute('aria-pressed','true'));
 },true);
 for(const k of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(k,releaseBrake,true);
 window.addEventListener('blur',()=>releaseBrake());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseBrake()});
 function dragAxis(e){
  const el=axisPointers.get(e.pointerId);
  if(!el)return;
  const r=el.getBoundingClientRect(),lo=Number(el.min),hi=Number(el.max);
  const u=Math.max(0,Math.min(1,(e.clientX-r.left-8)/Math.max(1,r.width-16)));
  el.value=Math.round(lo+u*(hi-lo));
  axis(el);
 }
 document.addEventListener('pointerdown',e=>{
  const el=e.target;
  if(e.pointerType!=='touch'||!el.matches?.('.axisDeck input[data-axis]'))return;
  e.preventDefault();
  if(UI.inspect||Array.from(axisPointers.values()).includes(el))return;
  el.setPointerCapture(e.pointerId);
  axisPointers.set(e.pointerId,el);
  dragAxis(e);
 },true);
 document.addEventListener('pointermove',dragAxis,true);
 function center(e){
  const held=axisPointers.get(e.pointerId);
  if(held){
   axisPointers.delete(e.pointerId);
   if(held.dataset.axis.startsWith('toe')){if(!TaxiIn.active(f0()))held.value=0;axis(held,true);return}
   if(!['tiller','rudder'].includes(held.dataset.axis)){axis(held,true,'TOUCH');return}
  }
  if(Array.from(axisPointers.values()).includes(e.target))return;
  const el=e.target;
  if(!el.matches?.('[data-axis=tiller],[data-axis=rudder],#controls input[data-yoke],#controls input[aria-label=ROLL]'))return;
  if(!f0()?.motion)return;
  el.value=0;
  if(el.dataset.axis)axis(el,true);
  else {
   const key=el.hasAttribute('data-yoke')?'stick':'roll',f=f0(),changed=!!f.motion[key];
   control(key,0,true);el.previousElementSibling.value=0;
   if(changed)FDR.sample(f,'YOKE RELEASE '+key);
   saveF(f);
  }
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture','keyup','focusout'])document.addEventListener(type,center,true);
 // Preview the same inhibits as Motion.tick without advancing paused physics.
 function autoMode(f){
  const d=f.motion,q=f.tq;
  if(!d.autoStop)return 'OFF';
  if(!loads(f.sys).brakes)return 'NO BRAKE POWER';
  if(q.parkingBrake||d.brake||d.toeL||d.toeR||holdingBrake(d))return 'MANUAL BRAKE';
  if(d.air)return 'ARM';
  if(f.missionStep!==13||!d.touch||d.stop!=null||d.gs<1)return 'DISARM';
  return q.thrust1||q.thrust2||d.at?'WAIT IDLE':'ON';
 }
 function autoState(f){
  const level=Motion.autoSetting(f.motion),mode=autoMode(f);
  if(mode==='OFF')return level==='OFF'?'OFF':'DISARM · SELECTED '+level;
  return level+' · '+(mode==='ON'?'ACTIVE':mode)+' · TARGET '+Motion.autoRates[level]+' m/s² SIM';
 }
 function refreshAuto(f){
  for(const el of document.querySelectorAll('[data-auto-state]'))el.textContent=autoState(f);
  for(const el of document.querySelectorAll('[data-auto-mode]'))el.textContent='AB '+autoMode(f);
 }
 function controls(f,area="all"){
  const d=f.motion;
  const g=guidance(f),active=k=>k==='SPD INTV'?!!d.speedInt:k==='APP'?!!d.app:k==='CMD'?g.cmd==='A':k==='CMD B'?g.cmd==='B':k==='A/T'?g.at||d.atArm:g.active.includes(k);
  const slider=(k,label,limit)=>`<label>${label} <output>${d[k]}</output>${k==='stick'?'/15':'°'}<input ${k==='stick'?'data-yoke':''} aria-label="${label}" type="range" min="-${limit}" max="${limit}" value="${d[k]}" oninput="this.previousElementSibling.value=this.value;Sim.control('${k}',this.value,true)" onchange="Sim.control('${k}',this.value)"></label>`;
  return `<section id="controls" dir="ltr" class="${area==='all'&&UI.screen==='sim'&&UI.flightFocus===f.id&&runwayAvailable(f)?'fly109':''}">
   ${area==='all'&&UI.screen==='sim'&&[8,9,11,12,13].includes(f.missionStep)?'<div class="rwGear"><button class="btn" onclick="Crew.selectGear(\'UP\')">GEAR UP</button><button class="btn" onclick="Crew.selectGear(\'DOWN\')">GEAR DOWN</button></div>':''}
   ${canReviewEnergy(f)?`<div dir="rtl">لا يوجد جدول خفض دفع في هذا الحفظ. عند THR HLD يبقى الدفع تحت تحكمك. أوقف الزمن قبل مراجعة التمرين.
   <button class="btn" onclick="Sim.control('REVIEW CLB')">Review SIM CLB · ${EnergyPlan.label(f)}</button></div>`:''}
   ${area==='all'&&UI.screen==='sim'?(TaxiIn.active(f)?axes(f)+monitor(f):monitor(f)+runwayPanel(f)+axes(f))+FlightDeck.column(d)+slider('stick','YOKE INPUT',15)+slider('roll','ROLL',30):''}
   ${f.missionStep===8&&!d.air?`<button class="btn pri" aria-pressed="${!!d.takeoffPower}" onclick="Sim.control('TO/GA')">TO/GA · SIM N1</button><button class="btn" onclick="Sim.control('RTO')">REJECT TAKEOFF · IDLE</button>
   <button class="btn" data-rto-switch onclick="Sim.control('ARM RTO')" aria-pressed="${!!d.rtoArmed}" ${d.gs||d.rto?'disabled':''}>SIM RTO · ${d.rtoActive?'ACTIVE':d.rtoArmed?'ARMED':'OFF'}</button>
   ${!d.runwayMetres&&!d.gs&&!running(f)?`<button class="btn" onclick="Sim.control('ROLL FLOW')" aria-pressed="${!!d.ltoGround}">FF · ${d.ltoGround?'SIM LTO':'LEGACY'} · ROLL ONLY</button>`:''}
   <button class="btn" aria-pressed="${!!f.voiceRoll}" onclick="Sim.control('VOICE ROLL')">VOICE · ${f.voiceRoll?'ON':'OFF'}</button>
   <p dir="rtl">${takeoffN1Ready(f)?'ACT N1 '+f.fmc.v.n1to+'%':'للدفع الآلي راجع EFB ثم CDU → N1 LIMIT → 1L مرتين ثم EXEC'} · A/T للتسليح ثم TO/GA للدفع. ارفع المقدمة عند ROTATE.</p>`:''}
   ${f.missionStep===13&&d.air?'<button class="btn" aria-pressed="'+!!d.flareArm+'" onclick="Sim.control(\'SIM FLARE\')">SIM FLARE + ROLLOUT</button>':''}
   ${[12,13].includes(f.missionStep)&&d.air&&!d.ga?'<button class="btn" onclick="Sim.goAround()">SIM TO/GA · GO AROUND · CMD + A/T</button>':''}
   ${area==='flight'?'':['A/T','LVL CHG','APP','HDG SEL','LNAV','VNAV','SPD INTV','ALT INTV','ALT HOLD','V/S','CMD','CMD B'].map(k=>`<button class="btn deckSwitch" aria-pressed="${active(k)}" onclick="Sim.control('${k}')">${k==='CMD'?'CMD A':k}${g.armed.includes(k)?' ARM':''}</button>`).join('')}
   ${area==='mcp'?'':`${area==='all'&&UI.screen==='sim'?'':slider('stick','YOKE INPUT',15)+slider('roll','ROLL',30)}
   ${[12,13].includes(f.missionStep)&&!d.ga&&(d.air||d.touch&&d.gs>=1)?`<label dir="ltr">AUTO BRAKE · SIM <select data-auto-level onchange="Sim.control('AUTO STOP',this.value)">
   ${['OFF',...Object.keys(Motion.autoRates)].map(v=>`<option ${v===Motion.autoSetting(d)?'selected':''}>${v}</option>`).join('')}</select>
   <output data-auto-state>${autoState(f)}</output></label>`:''}
   ${f.missionStep===13&&(d.air||d.touch&&d.gs>=1)?`
   <button class="btn" data-stop-mode="reverse" aria-pressed="${!!d.reverse}" onclick="Sim.control('REV PAIR')">SIM REVERSE</button>
   <p dir="rtl">بعد الملامسة اخفض الذراعين إلى IDLE قبل تشغيل الزمن. ترفع الهيدروليك المتاحة Speed Brake من ARMED إلى UP. الكبح اليدوي يلغي الآلي. العكس للمحركين معاً على الأرض فقط. نموذج تدريبي.</p>`:''}
   <button class="btn" onclick="Sim.control('PEDALS OFF')">RELEASE PEDALS + LOCK</button>
   <button class="btn" data-pedal style="touch-action:none;user-select:none;min-height:48px" aria-pressed="${holdingBrake(d)}">BRAKES · HOLD</button>
   <button class="btn" data-brake-lock aria-pressed="${d.brake}" onclick="Sim.control('brake')">BRAKE LOCK · SIM</button>`}
  </section>`;
 }
 function pathEnergy(f,path,ias){
  if(!(path?.vs<0&&path.speed&&f.motion.at&&!f.motion.speedInt&&ias===path.speed))return '';
  const idle=Motion.idleRate(f,ias);
  if(path.vs>=idle)return '';
  const cue=f.tq.speedBrake==='DOWN'?'راجع SPEED BRAKE على لوحة الدفع، واستخدم FLIGHT DETENT عند الحاجة ثم أعد الذراع إلى DOWN عند زوال الحاجة.':'راقب تباطؤ الطائرة والمسافة المتبقية. قد يتعذر تحقيق المسار بالتهيئة الحالية.';
  return `<div data-path-energy dir="ltr">SIM DRAG REQUIRED · ${ias} KT · REQ ${Math.round(path.vs)} / IDLE ${Math.round(idle)} FPM<br><span dir="rtl">معدل النزول المطلوب يتجاوز المتاح عند الدفع الخامل مع استهداف السرعة. ${cue}</span></div>`;
 }
 function gatePreview(f){
  const release=Motion.descentRelease(f);
  if(release&&!exam(f)){
   const {toGo,mcp,ack,lower,ready}=release;
   const next=[];
   if(toGo>0)next.push('تابع التحليق إلى نقطة النزول المحسوبة في OFP.');
   if(!ack)next.push(call(f)?.[1]==='Arrival'?'من ATC راجع تصريح Arrival وأكّد القراءة قبل النزول.':'انتظر تصريح النزول من Arrival.');
   if(ack&&lower&&mcp<release.floor)next.push('BLOCKING · MCP ALT '+mcp+' FT أدنى من تصريح Arrival. اضبط ALTITUDE على '+release.floor+' FT ثم راجع VNAV.');
   if(lower&&!ack)next.push('اختيار ارتفاع أدنى مسبقاً لا يمنح تصريح النزول.');
   if(lower&&f.missionStep===10&&!Motion.cruisePreselect(f))next.push('راجع ارتفاع الاعتراض في OFP. الحد الأدنى للاختيار المسبق '+intercept(f)+' FT.');
   if(!lower)next.push('بعد التصريح، اضبط ALTITUDE على لوحة MCP إلى الارتفاع المصرح به.');
   if(ready)next.push('شغّل الزمن وتحقق من بدء النزول على مؤشر السرعة الرأسية.');
   // Show the route forecast without releasing the cruise latch before tick.
   const released=ready&&f.motion.lat==='LNAV'?Motion.target(f,true):null;
   const forecast=released?.path;
   const preview=forecast?.gates?`<div data-gates dir="ltr">SIM LEGS PREVIEW · ${forecast.gates.slice(0,2).map(g=>escCdu(g.name)+' · '+escCdu(g.raw)).join(' → ')} · ${forecast.issue?escCdu(forecast.issue):Math.round(forecast.vs)+' FPM'}</div>`:'';
   const energy=forecast?.speed?pathEnergy(f,forecast,released.ias):'';
   return `<div data-tod-release dir="ltr">SIM VNAV · T/D ${toGo>0?toGo.toFixed(1)+' NM':'REACHED'} · ARRIVAL ${ack?'ACK':'PENDING'} · MCP ${mcp} FT · ${ready?'DES READY':'CRZ HOLD'}<br><span dir="rtl">${next.join(' ')}</span></div>${preview}${energy}`;
  }
  const plan=f.motion.air&&Motion.target(f).descent;
  if(plan&&!exam(f)){
   const cue=plan.need===null?'تجاوزت مسافة التجهيز. راجع إمكان إعادة الاقتراب.':
    plan.drag?(f.tq.speedBrake==='DOWN'?'راجع SPEED BRAKE في لوحة الدفع واستخدم FLIGHT DETENT إذا لزم. راقب السرعة.':'السحب المطلوب أكبر من المتاح. راجع المسار والسرعة.'):'راقب المسار والسرعة وأعد ذراع مكابح الهواء إلى DOWN عند انتفاء الحاجة.';
   return `<div data-sim-des dir="ltr">SIM DES · REQ ${plan.need===null?'—':Math.round(plan.need)} FPM · IDLE ${Math.round(plan.idle)} FPM · CMD ${Math.round(plan.vs)} FPM · GATE ${plan.reserve.toFixed(1)} NM<br><span dir="rtl">فرق الارتفاع ÷ الدقائق إلى نقطة التجهيز التدريبية. ${cue}</span></div>`;
  }
  const d=f.motion;
  if(exam(f)||!d.air||!d.ap||d.vert!=='VNAV'||d.lat!=='LNAV')return '';
  const t=Motion.target(f),path=t.path;
  if(!path&&t.limit&&t.mode==='VNAV ALT'&&f.missionStep===9)return `<div data-gates dir="ltr">SIM LEGS · ${escCdu(t.limit.name)} · ${escCdu(t.limit.raw)} · ${t.mode} · ${t.alt} FT<br><span dir="rtl">يبقى القيد مسجلاً في LEGS. راجع تصريح الصعود وارتفاع MCP قبل استخدام ALT INTV.</span></div>`;
  if(path?.issue&&t.limit)return `<div data-gates dir="ltr">SIM · ${escCdu(path.issue)} · ${escCdu(t.limit.raw)} · MCP ${mcpState(f).altitude} FT<br><span dir="rtl">لا يمكن تحقيق قيد الارتفاع ضمن اختيار MCP الحالي. راجع LEGS وتصريح ATC قبل تعديل الارتفاع. يبقى قيد السرعة مستقلاً.</span></div>`;
  if(!path||path.issue)return '';
  const rows=path.gates.slice(0,2).map(g=>escCdu(g.name)+' · '+Math.ceil(g.min*60)+' s · '+escCdu(g.raw));
  return `${pathEnergy(f,path,t.ias)}<div data-gates dir="ltr">SIM LEGS · ${rows.join(' → ')}<br>${path.mcpStop?"MCP":"PATH"} ${Math.round(path.alt)} FT · ${path.mcpStop?"VNAV SPD":Math.round(path.vs)+" FPM"} · IAS TGT ${Math.round(t.ias)} KT · ${d.speedInt?'MCP': 'VNAV'}</div><small>الوقت تقديري حتى كل نقطة. قارن السرعة والارتفاع الفعليين بقيود LEGS. يشير A إلى حد أدنى وB إلى حد أعلى.</small>`;
 }
 function departureFrame(f){
  const d=f.motion,a=Fields[f.dep]?.coords,b=Fields[f.arr]?.coords;
  if(!a||!b||d.useImport||![8,9].includes(f.missionStep)||d.rto)return '';
  const dep=Motion.departure(f);
  if(dep)return `<div data-departure-frame dir="ltr">SIM DCT · NO SID · ${d.geoTurn?'INTERCEPT '+d.course.toFixed(1)+'°T · XTK '+d.cross.toFixed(2)+' NM':'HDG '+dep.heading+'°T UNTIL '+dep.turnAt+' FT → '+dep.side+' '+dep.bearing.toFixed(1)+'°T'} · ${d.radio<4?'AWAIT TOWER':d.lat==='LNAV'?'LNAV':'MANUAL / CHECK FMA'}</div>`;
  const g=sphereLeg(a,b,a);
  if(!g.length)return '';
  return `<div data-departure-frame dir="rtl"><bdi>RWY ${Air.end(f,false).heading}°T · SIM AXIS ${Air.end(f).heading}°T · DCT ${escCdu(f.dep)}–${escCdu(f.arr)} ${g.bearing.toFixed(1)}°T / ${g.length.toFixed(1)} NM</bdi><br>المحور التدريبي يتبع اتجاه مدرج الوصول. الاتجاه المباشر محسوب بين إحداثيات المطارين للمقارنة فقط. لا تستخدمه كتصريح انعطاف أو إجراء مغادرة.</div>`;
 }
 function departureGuide(f){
  const d=f.motion,m=mcpState(f),leg=routeCue(f);
  const target=leg?.geo?.bearing??d.course+Math.atan(leg?.slope||0)*180/Math.PI;
  const error=leg?.error??d.cross;
  const diff=((target-d.heading+540)%360)-180;
  const aim=Motion.interceptHeading(f,leg,Math.sqrt(Math.max(0,d.tas**2-(d.vs*.3048/60*3600/1852)**2)),Air.flightWind(f,d.course));
  const correction=((aim-d.heading+540)%360)-180;
  const turn=Math.abs(correction)<2?'راقب ثبات الاتجاه':correction>0?'يميناً':'يساراً';
  const steering=d.ap?'CMD · '+escCdu(d.lat)+' / '+escCdu(d.vert):'Pilot Flying · الطيار المتحكم · ROLL للميل الجانبي ثم أعد الأجنحة للمستوى';
  const fd=m.fdL||m.fdR?'Flight Director · مؤشرات التوجيه مفعّلة ولا تحرّك الطائرة وحدها':'Flight Director · مؤشرات التوجيه متوقفة';
  const q=tqState(f),next=[30,25,15,10,5,1,0].find(x=>x<q.flaps);
  const review=!(d.redAFE??d.reduceCue)?'SIM · لا توجد ارتفاعات معتمدة في الحفظ. راجع سرعة MCP وFMA.':`SIM · ${Math.round(d.alt-(d.eoCue?Fields[f.dep].elev:Air.end(f,false).elev))} FT فوق المغادرة · THR RED ${(d.redAFE??d.reduceCue)} / ACCEL ${Motion.accelerationHeight(f)} FT · ${!(d.stepAFE??d.cueStep)?'راقب الصعود حتى مراجعة الدفع':(d.stepAFE??d.cueStep)===1?
    (EnergyPlan.active(f)?'THR REVIEW · SIM CLB N1 '+EnergyPlan.schedule(f).n1+'% · من الوزن والارتفاع والسرعة ومؤشر التكلفة. '+(Motion.manualCap(f)?'حد الدفع الآلي. تحكم بالميل يدوياً وراقب السرعة.':'حد تدريبي للصعود الموجّه، راقب N1 الفعلي ووضع الدفع.'):'THR REVIEW · لم تُعتمد بطاقة SIM ENERGY. تحقق من وضع الدفع على FMA وقارن N1 ببطاقة التمرين.'):
    Motion.flapCue(f)||'ACCEL REVIEW · راجع سرعة MCP حسب التمرين. '+(d.flapActual!==q.flaps?'انتظر تطابق الموضع الفعلي مع المطلوب':!q.flaps?'FLAPS UP':!hydraulic(f.sys,'B').press?'تحقق من الضغط الهيدروليكي B':d.speed<Number(f.fmc.v.v2)||d.vs<=0?'تحقق من سرعة V2 ومعدل الصعود':'بعد التحقق من سرعة السحب المناسبة للتمرين، الدرجة التالية على FLAPS SEL هي '+next+'، ولا يكفي تجاوز V2 لتحديد سرعة السحب.')}`;
  const gear=Crew.gear(f),rate=d.vs>0?'POSITIVE RATE':'CHECK RATE';
  const step=!f.gearExercise?'تحقق من التهيئة':!gear?'GEAR UP · راقب السرعة والارتفاع قبل تغيير الرفارف':
    !loads(f.sys).gear?'HYD A · افحص ضغط النظام الهيدروليكي قبل حركة العجلات':
    d.gearSel==='UP'?'TRANSIT · اترك الساعة تعمل وتحقق من UP':
    d.vs>0?'LANDING GEAR → UP · اختر الرفع بعد تأكيد الصعود الموجب على شاشة الطيران لتقليل السحب':'لا ترفع العجلات حتى يظهر صعود موجب';
  const bars=(m.fdL||m.fdR)&&d.director?[
    d.lat==='ROLL'?'ROLL · ميل يدوي بلا أمر اعتراض':'BANK '+d.director.bank.toFixed(1)+'° / ACT '+d.bank.toFixed(1)+'°',
    d.vert==='PITCH'?'PITCH · تحكم يدوي':'PITCH '+d.director.pitch.toFixed(1)+'° / ACT '+d.pitch.toFixed(1)+'°'
  ].join(' · '):'';
  const limit=Motion.flapLimit(d);
  const protection=Number.isFinite(limit)?`FLAPS ACT ${d.flapActual?.toFixed(1)??"—"} · MAX IAS ${limit} KT · SIM TARGET ≤ ${limit-5} KT · ${d.speed>=limit-5?'تحذير هامش السرعة. في THR HLD راجع ذراعي الدفع قبل استئناف الزمن. راقب السرعة وخفّضها قبل تغيير التهيئة. حد الرفارف ليس سرعة السحب.':''}<br>`:'';
  const deviation=Math.abs(error)>1&&d.lat==='ROLL'?'XTK · انحراف عن المسار. '+(d.ap?'ROLL لا يعترض المسار. راجع تصريحك واضبط HDG SEL لاعتراضه ثم تحقق من LNAV على FMA.':'وجّه الطائرة وفق التصريح وراقب تناقص الانحراف قبل الاعتماد على LNAV.'):'';
  const action=Number.isFinite(d.vnavLevel)&&d.initialReached&&d.radio>4?
   (m.altitude===cruise(f)?'بعد التحقق من تصريح الصعود اضغط ALT INTV في MCP لتحرير VNAV ALT.':'طابق ارتفاع MCP مع تصريح Departure قبل ALT INTV.'):
   d.armNav?'LNAV ARM · اضبط HDG SEL لاعتراض المسار وتحقق من تناقص XTK.':
   d.ap?'راقب الوضع النشط على FMA.':'إذا سمح التمرين بالانعطاف راقب فرق الاتجاه والانحراف، ولا تعتمد على محور التدريب كإجراء مغادرة.';
  return `<div data-climb>${protection}${deviation}<br><bdi>${rate} · Vertical Speed · معدل الصعود ${Math.round(d.vs)} ft/min</bdi> · ${step}<br>${review}<br><bdi>${bars}</bdi><br><bdi>${leg?.geo?'GEO':d.geoDeparture?'SIM DCT':'SIM AXIS'} · LEG ${((target+360)%360).toFixed(1)}° · Δ ${diff.toFixed(1)}° · XTK ${error.toFixed(2)} NM · GEAR ${Crew.gearText(f)}</bdi><br>SIM INTERCEPT ${aim.toFixed(1)}° · من المسار والانحراف والرياح في نموذج التدريب، وليس تصريحاً أو إجراء مغادرة منشوراً.<br>${steering} · ${d.ap?'':turn+' · '+fd} · ${action}</div>`;
 }
 function missedFuel(f){
  const d=f.motion,flow=d.ff1+d.ff2,reserve=f.ofp?.fuel?.fr;
  if(![12,13].includes(f.missionStep)||!d.air||d.ga)return '';
  if(!(d.gs>0&&flow>0&&Number.isFinite(reserve)))return 'SIM GA · FUEL EST UNAVAILABLE';
  const {turn,axis}=Assessment.missed(f);
  const outbound=Math.max(0,turn-axis);
  const distance=outbound+Math.hypot(axis+outbound,d.cross);
  const estimate=d.fuel-flow*distance/d.gs;
  return `<div data-ga-fuel dir="ltr">SIM GA · ${distance.toFixed(1)} NM · EST LAND ${Math.round(estimate)} KG · OFP FINAL RESERVE ${reserve} KG ${estimate<reserve?'⚠ BELOW RESERVE':''}
   <small dir="rtl">تقدير عند ثبات السرعة الأرضية وتدفق الوقود الحاليين، دون أقواس الانعطاف أو تغير الدفع أثناء الصعود.</small></div>`;
 }
 // Training intervention height only. Do not disconnect controls or alter VS.
 function handoff(f){
  const d=f.motion;
  return f.missionStep===13&&d.air&&!d.ga&&d.ap&&!d.flareArm&&d.vs<0&&d.alt-Air.end(f).elev<=100;
 }
 function landingCoach(f){
  const d=f.motion;
  if(!d.air||d.ga||![12,13].includes(f.missionStep))return '';
  const sel=f.tq.flaps,{entry,final,v,ref,conflict}=approachBalance(f);
  const next=[1,2,5,10,15,25,30,40].find(x=>x>sel&&x<=final);
  const limit=Motion.flapLimit({flapActual:next??sel}),margin=limit-5;
  const cue=conflict?'CHECK APPROACH REF · اختيار الرفارف أكبر من المرجع المعتمد. راجع FMC قبل متابعة الاقتراب.':d.flapActual!==sel?'انتظر تطابق ACT وSEL وراقب سرعة الرفارف.':
   next?(d.speed>margin?'انتظر التباطؤ قبل اختيار الدرجة التالية. اضبط IAS في MCP وتحقق من وضع السرعة الفعلي.':'من FLAPS SEL اختر الدرجة التالية وراقب ACT.'):
   'قارن السرعة الفعلية بسرعة الاقتراب، وتحقق من استقرار المسار.';
  return `<div data-arrival-speed><bdi>SIM F${final} · VREF ${v.ref} · VAPP ${v.app} KT · GW ${Math.round(v.kg)} KG</bdi>
   <bdi>MCP IAS ${mcpState(f).ias} · ${mcpState(f).ias===v.app?'MATCH':'CHECK SPEED'} · ${entry?.sim?'CDU SIM':entry?'CDU FILE VREF '+entry.vref:f.landing?.sim?'RECHECK VREF':'CDU —'}</bdi>
   <br><bdi>IAS ${d.speed.toFixed(1)} · FLAPS ACT ${d.flapActual?.toFixed(1)??"—"} · ${conflict?'CHECK APPROACH REF':next?'NEXT '+next:'FINAL'} · ${d.speed>margin?'CAUTION':'MARGIN OK'} ≤ ${margin} KT</bdi>
   ${ref?`<p data-balance>تقدير اتزان تدريبي لمسار هوائي −3° عند VAPP مع العجلات منخفضة ومحركين وجناحين مستويين. يعتمد على الوزن والكثافة والرفع والسحب خارج تأثير الأرض. قارن بعد استقرار السرعة، واضبط يدوياً من لوحة الدفع وعجلة الاتزان. لا يُستخدم للتسوية.<br><bdi>SIM F${final} · PITCH ${ref.pitch.toFixed(1)}° · AOA ${ref.alpha.toFixed(1)}° · TRIM ${f.tq.labTrim??'—'} → ${ref.trim.toFixed(1)} · LEVERS ${ref.lever.toFixed(1)}% · VS ${Math.round(ref.vs)} FPM</bdi></p>`:''}
   ${exam(f)?'':cue+' مرجع EFB التدريبي من الوزن الحالي والرفارف. سرعة الاقتراب VAPP تساوي السرعة المرجعية VREF + '+v.add+' عقد حسب الرياح التدريبية. هامش التمديد 5 عقد تحت حد النموذج.'}</div>`;
 }
 function arrivalHint(f){
  const d=f.motion;
  if(f.missionStep<11||f.missionStep>13)return '';
  const p=Motion.arrivalPlan(f);
  if(!p)return '';
  if(d.arrStep==null)return d.along>=f.nm&&d.radio===7?
    `<button class="btn" onclick="Sim.control('REJOIN')">ATC SIM REJOIN · RWY ${escCdu(f.plan.arrival)}</button> أوقف الزمن ثم اطلب توجيه العودة. حافظ على الارتفاع المصرح به وراقب LNAV ثم شغّل الزمن.`:'';
  return `<div data-sim-arrival dir="ltr">ATC SIM · NO AIRAC · ${p.name} ${p.leg.dist.toFixed(1)} NM · CRS ${(p.step===2?p.line.tangent:p.leg.bearing).toFixed(1)}°T → RWY ${escCdu(f.plan.arrival)} ${Air.end(f).heading}°T · PATH ${p.remaining.toFixed(1)} NM</div>
  ${f.missionStep===11&&!exam(f)?'راقب LNAV على FMA. اضبط MCP ALT وفق تصريح النزول '+intercept(f)+' FT. انتظر اعتراض المحور والتقاط الارتفاع قبل تأكيد المرحلة. راجع سرعة VAPP في EFB ثم جهّز الرفارف تدريجياً والعجلات في الاقتراب.':''}`;
 }
 function finalHint(f){
  if(exam(f))return '';
  const p=Motion.finalTrend(f);
  if(!p)return '';
  const side=x=>Math.abs(x)<.05?'0.0':(x<0?'L ':'R ')+Math.abs(x).toFixed(1);
  const d=f.motion;
  const cue=p.outside||p.zone!=='FIRST THIRD'?'WARNING':'ADVISORY';
  return `<div data-final-trend dir="ltr">${cue} · SIM AXIS ${d.course.toFixed(1)}°T · TRK ${d.trackT.toFixed(2)}°T · XTK ${side(p.cross)} m · DRIFT ${side(p.drift)} m/s<br>SIM PROJECTED · ${side(p.lateral)} m ${p.outside?'OUTSIDE':''} · ${Math.round(p.offset)} m · ${p.zone}</div>
   <small dir="rtl">تقدير على محور التمرين بثبات المسار الأرضي والسرعة ومعدل النزول، قبل التسوية. ${cue==='WARNING'?'راجع المحاذاة ومسار النزول. أعد الاقتراب إذا تعذّر الاستقرار.':''}</small>`;
 }
 function status(f){
  const d=f.motion,arr=Motion.activeArrival(f);
  const alerts=Motion.warnings(f);
  return `<div dir="ltr">${running(f)?'▶':'Ⅱ'} ${Math.floor(d.time/3600)}:${String(Math.floor(d.time/60)%60).padStart(2,'0')}:${String(Math.floor(d.time)%60).padStart(2,'0')} · ${d.air?'AIR':'GROUND'} · HDG °T ${Air.windText(Air.flightWind(f,d.heading))} · IAS ${d.speed.toFixed(1)} · TAS ${d.tas.toFixed(1)} · GS ${d.touch&&d.gs<1&&d.gs>=.95?(d.gs>=.995?"&lt;1":d.gs.toFixed(2)):d.gs.toFixed(1)} KT${d.touch&&d.stop!=null&&f.missionStep===13?" · ROLL END · GS &lt;1 KT":""} · M ${d.mach.toFixed(3)} · ${Math.round(d.alt)} FT · ${Math.round(d.vs)} FPM · ${Math.round(d.heading)%360}°T · ${(d.touch?0:arr?Math.abs(arr.remaining):Math.hypot(f.nm-d.along,d.cross)).toFixed(1)} NM ${d.ga?'DIRECT':d.air&&(arr?arr.remaining<0:d.along>f.nm)?'PAST SIM THRESHOLD':'TO GO'} · ${d.fuel.toFixed(1)} KG FUEL · ${(f.loadsheet.zfw+d.fuel).toFixed(1)} KG GW · EST LAND ${arrivalFuel(f)} KG · INT ${intercept(f)} FT · ${d.touch?'ARRIVED':d.ga?Assessment.missed(f).label+' · SIM PATH ≈ '+Assessment.missed(f).path.toFixed(1)+' NM · EXCL TURNS':f.plan&&d.along<Motion.tod(f)?'FL'+f.ofp.fl+' · TOD IN '+(Motion.tod(f)-d.along).toFixed(1)+' NM':''}</div>
  <small dir="ltr" data-energy>${f.missionStep===13?'<span data-auto-mode>AB '+autoMode(f)+'</span>'+' · REV '+(d.reverse?'ON':'OFF')+' · SB '+escCdu(f.tq.speedBrake)+' · PEDALS '+(d.toeL||0)+'/'+(d.toeR||0)+'%'+' · ':''}SIM · LEVERS ${f.tq.thrust1.toFixed(1)}/${f.tq.thrust2.toFixed(1)}% · N1 ${d.n1.toFixed(1)}/${d.n2.toFixed(1)}% · ENG FF ${Math.round(d.ff1+d.ff2)} KG/H${f.sys.apuRun?` + APU ${Math.round(apuFlowKgH(f))} KG/H`:''} · IAS TGT ${Math.round(Motion.target(f).ias)} KT · ${d.at?'A/T':'MANUAL'} · ${d.ap?'CMD '+(d.channel||'A'):'CMD OFF'}</small>
  ${f.missionStep===8||f.missionStep===9?`<div dir="ltr" data-departure>${Motion.thrustHold(d)?'THR HLD':d.takeoffPower&&d.at?'SIM N1 '+f.fmc.v.n1to+'%':d.atArm?'A/T ARM':d.at?'A/T ACTIVE':'MANUAL'} · ${(d.rollCalls||[]).join(' · ')} · TORA LEFT ${Math.max(0,Math.round((f.efb?.external?.tora||0)-(d.runwayMetres||0)))} m</div>`:''}
  ${d.vector?`<div data-vector-state>SIM CENTER · ${d.vector.phase==='active'?`MCP HDG ${mcpState(f).heading}° → ${d.vector.heading}°T · ${d.lat==='HDG SEL'?'HDG SEL':'اختر HDG SEL'} · ACT ${d.heading.toFixed(1)}°T · اطلب العودة من ATC قبل النزول`:'أكّد التصريح عبر Center readback في ATC'} · XTK ${d.cross.toFixed(2)} NM</div>`:''}
  ${arrivalHint(f)}${departureFrame(f)}${finalHint(f)}
  ${Motion.manualCap(f)?`<div dir="ltr">SIM CLB N1 ${Motion.manualCap(f).n1}% · A/T ACTIVE · MANUAL PITCH · CHECK IAS</div>`:''}
  ${d.takeoffPower?`<div dir="ltr">SIM N1 LIMIT ${f.fmc.v.n1to}% · LEVER DEMAND ${[1,2].map(i=>Motion.takeoffDemand(f,i).toFixed(1)).join('/')}%</div>`:''}
  ${Motion.thrustHold(d)?'<div>SIM THR HLD · بعد نداء 80 عقدة لا يحرّك TO/GA الذراعين. راقب N1 الفعلي لكل محرك وقارن الطلب بالحد. التحكم بالذراعين يدوي.</div>':f.missionStep===8&&d.atArm?'<div>A/T ARM · التسليح وحده لا يزيد الدفع. '+(d.rollCalls?.includes('80 KNOTS')?'اختيار TO/GA الآن يثبّت موضع الذراعين.':'للدفع الآلي اختر TO/GA في لوحة التحكم قبل التسارع وتحقق من ارتفاع N1.')+'</div>':''}
  ${d.rto||f.missionStep!==9||!d.air||exam(f)?'':departureGuide(f)}
  ${d.initialClear&&[8,9].includes(f.missionStep)?`<div dir="ltr">TOWER ${d.radio<4?'PLANNED':'INITIAL'} ${d.initialClear} FT · MCP ${mcpState(f).altitude} FT · OFP FL${f.ofp.fl} · ${d.radio>4?'CLIMB CLEARED':d.initialReached?'CONTACT DEPARTURE':'INITIAL ONLY'}</div>`:''}
  ${d.rto?'<strong data-rto-info>'+rtoInfo(d)+'</strong>':''}
  ${d.air&&f.missionStep===13?'<p data-final>'+(d.flareArm?(d.flare?'SIM FLARE ACTIVE':'SIM FLARE ARMED'):'MANUAL FLARE · استلم التحكم للتسوية قبل الملامسة. VNAV وAPP لا ينفذان الهبوط الآلي.')+(d.forceModel&&d.flareArm&&d.at?' · SIM A/T عند التسوية بمحركين يمنع زيادة الدفع ويطلب الخمول عندما يتبقى نحو ثانيتين للملامسة حسب الارتفاع ومعدل النزول. راقب N1.':'')+' عند اللمس ينفصل CMD وA/T. اخفض الدفع واستخدم الفرامل. المساعدة التدريبية لا تكبح الطائرة.</p>':''}
  ${d.rollout?'SIM ROLLOUT · STEERING ONLY':''}
  ${EnergyPlan.active(f)&&[9,10,11].includes(f.missionStep)?`<p data-econ dir="ltr">${EnergyPlan.label(f)} · ${Motion.climbIndication(f,Motion.target(f))} · IAS TGT ${Math.round(Motion.target(f).ias)}<br>سرعات تدريبية من الوزن ومؤشر التكلفة والارتفاع. حد الدفع من مقاومة الهواء وطاقة الصعود. راقب N1 الفعلي مع VNAV أو LVL CHG والدفع الآلي. تخفيض الدفع والتسارع فوق المطار عند ${(d.redAFE??d.reduceCue)} و${d.accelCue} قدم.</p>`:''}
  ${landingCoach(f)}
  ${handoff(f)?'<strong data-handoff>SIM HOLD · 100 FT AGL · أوقفنا الزمن للتدريب قبل الملامسة. افصل CMD للتحكم بالميل والدفع أو سلّح SIM FLARE ثم استأنف. لا ينفذ VNAV أو G/S التسوية تلقائياً.</strong>':''}
  ${missedFuel(f)}
  ${Assessment.landing(f)}
  ${d.air&&!running(f)&&alerts.includes('SIM GLIDE • NO THRUST')?'<p>الزمن متوقف والدفع مفقود. استأنف الساعة لمراقبة الانزلاق وفقد الارتفاع. افحص الوقود وتغذية المحركين.</p>':''}
  ${gaStep(f)&&!exam(f)?'<p data-ga-step dir="rtl"><bdi>SIM GA · '+gaStep(f)+' · '+d.gaFlow.step+'/7</bdi> '+gaAction(f)+'</p>':''}
  ${d.ga&&!exam(f)?"<p data-ga>"+gaHint(f)+"</p>":""}
  ${d.armNav&&!exam(f)?'<p>LNAV مسلّح. راقب XTK في ND واضبط HDG SEL لاعتراض المقطع قبل النقطة التالية. تأكد من ظهور LNAV نشطاً على FMA.</p>':''}
  ${f.missionStep===12&&!exam(f)?approachBoard(f):''}
  ${gatePreview(f)}<div class="warn" dir="ltr">${alerts.join(' • ')}</div>
  ${exam(f)?'':`<small>${d.errors} ملاحظات تدريبية · ${d.air?(d.vs>150?'صعود • يزداد الارتفاع مع الميل الموجب':d.vs< -150?'نزول • قارن معدل الهبوط بالمسافة':'الارتفاع مستقر تقريبًا'):'على الأرض • راقب الدفع والفرامل'} · ${Motion.thrustHold(d)?'الأذرع يدوية تحت حد N1':d.at&&d.takeoffPower?'الدفع يتبع N1 من EFB وCDU':d.atArm?'الدفع يدوي حتى اختيار TO/GA':d.at?'راجع نمط الدفع على FMA':'الدفع يدوي'} · ${d.ap?'التوجيه يتبع FMA':'تحكم يدوي'}</small>`}`;
 }
 function review(f){
  const d=f.motion;
  if(!d||exam(f)&&!f.completed)return '';
  const history=f.completed?d.navHistory||[]:[];
  const recent=history.length?d.events.filter(e=>!history.includes(e)):d.events;
  return `<details class="reviewSim" ${f.completed?'open':''}><summary>سجل التدريب · ${d.errors} أخطاء · ${d.radio}/10 اتصالات</summary>
  <p>أقصى ارتفاع ${Math.round(d.peak)} قدم · الوقود المستهلك ${d.burn.toFixed(1)} كغ · معدل التلامس ${d.touch?Math.round(d.impact)+' قدم/دقيقة':'—'}</p>
  ${history.length?`<h4>سجل نقاط المسار · SIM</h4><ol class="navHistory" dir="ltr">${history.map(e=>`<li>${escCdu(e)}</li>`).join('')}</ol>`:''}
  ${history.length||d.events.some(e=>e.includes(' NM · LEAD ')||e.includes(' NM · PAST '))?'<p>عند انتقال التوجيه للنقطة التالية يعرض XTK مقدار الانحراف الجانبي عن المقطع السابق. LEAD مسافة التقديم قبل خط النقطة للانعطاف، وPAST المسافة بعده. الانتقال وحده لا يثبت المرور فوق النقطة.</p>':''}
  ${[...history,...recent].some(e=>e.includes('SIM CROSS '))?'<p>عند عبور خط النقطة المقيّدة، قارن الارتفاع والسرعة مع قيد LEGS. يوضح LOW أو HIGH فرق الارتفاع بالقدم، وOVER مقدار تجاوز السرعة بالعقد. راجع XTK لمعرفة البعد الجانبي عن المسار. المقارنة تدريبية بعد التقريب ولا تغيّر التقييم.</p>':''}
  ${Assessment.report(f)}<ol dir="ltr">${recent.map(e=>`<li>${escCdu(e)}</li>`).join('')}</ol></details>`;
 }
 function zoomGround(){
  UI.taxiZoom=(UI.taxiZoom||1)%3+1;
  document.querySelector('#surface').innerHTML=ground(f0());
 }
 function focusGround(){
  UI.groundFocus=!UI.groundFocus;
  document.querySelector('#arrivalPanel')?.classList.toggle('focused',UI.groundFocus);
 }
 function view(f){
  if(!f.motion)return panel(f)+Company.view(f);
  return readinessView(f)+pathPanel(f)+'<div id="arrivalPanel" class="'+(TaxiIn.active(f)&&UI.groundFocus?'focused':'')+'"><div id="surface">'+ground(f)+'</div>'+controls(f)+'</div>'+Tug.panel(f)+atc(f)+Company.view(f)+(f.missionStep===8&&!f.motion.air?departureCard(f):'')+Crew.gearView(f)+mainPanel(f)+tqView(f)+review(f)+FDR.panel(f)+
   '<p class="muted">نموذج تدريبي تقريبي • محور افتراضي بمحاذاة مدرج الوصول وريـاح تدريبية • NM محلية • لا تستخدمه للطيران. يتوقف الزمن تلقائيًا عند أهداف الحركة. اختر سرعة زمن منخفضة قرب الأرض.</p>';
 }
 function rtoInfo(d){
  if(!d.gs)return 'RTO STOP · ثبّت فرامل الوقوف قبل إعادة التمرين';
  return d.rtoActive?'SIM RTO ACTIVE · كبح كامل بعد REJECT ونداء 80. ضغط الدواسات ينقل الكبح إليك.':'RTO · الدفع إلى الخمول. استخدم BRAKES يدوياً حتى التوقف ثم ثبّت فرامل الوقوف.';
 }
 function update(f){
  for(const el of document.querySelectorAll('[data-rto-info]'))el.textContent=rtoInfo(f.motion);
  for(const el of document.querySelectorAll('[data-rto-switch]')){
   const d=f.motion;
   el.disabled=!!(d.gs||d.rto||d.air);
   el.textContent='SIM RTO · '+(d.rtoActive?'ACTIVE':d.rtoArmed?'ARMED':'OFF');
   el.setAttribute('aria-pressed',String(!!d.rtoArmed));
  }
  const infoFms=document.querySelector('[data-fms-values]');
  if(infoFms&&f.motion.air){
   if(infoFms.parentElement.open)infoFms.textContent=fmsValues(f);
   if(['CLB','CRZ','DES','PROG','N1 LIMIT','APPROACH REF'].includes(UI.cduPage)){
    const tmp=document.createElement('template');
    tmp.innerHTML=cduView(f);
    const screen=tmp.content.querySelector('.cdu-display');
    if(screen)document.querySelector('.cdu-display').innerHTML=screen.innerHTML;
   }
  }
  const live=document.getElementById('rwLive');
  if(live)live.innerHTML=runwayView(f);
  FDR.show();FlightDeck.live(f);FlightDeck.syncYoke(f.motion);refreshMeters(f);
  if(f.motion.at){
   const q=f.tq;
   document.querySelectorAll('#quadrant input[type=range]').forEach((x,i)=>{x.value=q['thrust'+(i+1)];x.nextElementSibling.textContent=x.value+'% lever travel'});
   const both=document.querySelector('[data-axis=both]');
   if(both){both.value=q.thrust1;both.previousElementSibling.value=q.thrust1}
  }
  const quick=document.querySelector('#quickEng');
  if(quick){
   quick.textContent=quickEngine(f);
   for(const el of document.querySelectorAll('[data-watch]')){
    const id=el.dataset.watch;
    el.innerHTML=displayData(f,id,'L',id==='pfd'?motionPFD:motionND)||'NO AC';
   }
  }
  const gs=document.querySelector('#quickGS');if(gs)gs.textContent=readings(f);
  const active=document.querySelector('[data-clearance]');if(active&&active.innerHTML!==clearanceBar(f))active.innerHTML=clearanceBar(f);
  const surface=document.querySelector('#surface');if(surface)surface.innerHTML=ground(f);
  const info=document.getElementById('telemetry');
  if(info)info.innerHTML=status(f);
  refreshAuto(f);
  for(const button of document.querySelectorAll('[data-stop-mode]'))button.setAttribute('aria-pressed',!!f.motion[button.dataset.stopMode]);
  for(const [id,draw] of [['pfd',motionPFD],['nd',motionND],['eng',motionEng]]){
   const screen=document.querySelector('#'+id+' .glass');
   if(screen)screen.innerHTML=displayData(f,id,screen.closest('[data-page=officer]')?'R':'L',draw);
  }
  const b=document.querySelector('[onclick="missionAdvance()"]');
  if(b){
   const i=f.missionStep,ready=missionSteps(f)[i][2]();
   b.disabled=!ready||!crewReady(f,i);
   const reason=document.querySelector('#phaseReason');
   if(reason)reason.innerHTML=phaseReason(f,i,ready);
   if(i===8&&f.motion.air)document.querySelectorAll('.review').forEach(el=>el.disabled=true);
  }
 }
 function frame(){
  if(!owner)return;
  const f=f0();
  if(!running(f)||!f.motion||document.hidden){stop();save(true);return}
  if(inboundRevision(f)){pause();return}
  const d=f.motion,i=f.missionStep||0,now=performance.now();
  carryMs+=Math.min(250,now-last)*d.rate;last=now;
  let met=physical(f,i);
  while(carryMs>=100){
   const warnings=Motion.warnings(f);
   const beforeIAS=d.speed;
   const wasAir=d.air,wasFuel=d.fuel,wasAP=d.ap;
   const slot=Math.floor(d.time/300);
   const legBefore=d.ga;
   const held=d.vnavLevel,vertical=d.vert;
   const forces=Motion.tick(f,.1);carryMs-=100;
   if(vertical==='VNAV'&&d.vert!=='VNAV')FDR.sample(f,'VNAV EXIT '+d.vert+' '+(d.events.at(-1)||'UNKNOWN'));
   else if(d.vert==='VNAV'&&held!==d.vnavLevel&&Number.isFinite(d.vnavLevel))FDR.sample(f,'VNAV CAPTURE '+d.vnavLevel);
   if(forces)FDR.sample(f,wasAir&&!d.air?'CONTACT':!wasAir&&d.air?'LIFTOFF':'',forces);
   if(forces?.autoDisarm)FDR.sample(f,'SIM AUTOBRAKE OFF • '+forces.autoDisarm);
   if(d.gaFlow&&(gaObserve(f)||(!exam(f)&&legBefore!==d.ga&&d.gaFlow.step<7))){
    Motion.record(d,'SIM GA REVIEW • '+gaStep(f));pause();return;
   }
   if(handoff(f)){pause();return}
   if(i===14&&TaxiIn.tick(f,.1)){
    pause();if(!d.gs)StageRetry.capture(f,'mid');return;
   }
   // Stop at the first upward crossing, never edit imported speeds or levers.
   const caution=Motion.flapLimit(d)-5;
   if(i===9&&d.air&&Motion.thrustHold(d)&&beforeIAS<caution&&d.speed>=caution){
    Motion.record(d,'SIM FLAP MARGIN • THR HLD');pause();return;
   }
   if(i===9&&d.air&&(d.redAFE??d.reduceCue)&&d.vs>0&&((d.stepAFE??d.cueStep)||0)<2){
    const index=(d.stepAFE??d.cueStep)||0;
    if(d.alt-(d.eoCue?Fields[f.dep].elev:Air.end(f,false).elev)>=(index?Motion.accelerationHeight(f):(d.redAFE??d.reduceCue))){
     d[d.eoCue?"stepAFE":"cueStep"]=index+1;Motion.record(d,index?'SIM ACCEL REVIEW':'SIM THR REDUCTION REVIEW');pause();return;
    }
   }
   if(i===9&&d.radio===4&&d.initialClear&&!d.initialReached&&d.air&&Math.abs(d.alt-d.initialClear)<4&&Math.abs(d.vs)<150){
    d.initialReached=true;Motion.record(d,'INITIAL ALT CAPTURED • CONTACT DEPARTURE');pause();return;
   }
   if(d.air&&Math.floor(d.time/300)>slot)StageRetry.capture(f,'mid');
   for(const a of Motion.warnings(f))if(!warnings.includes(a)){
    if(a==='TAXI SPEED')continue; // counted once in the taxi interlock
    Motion.record(d,a);
    if(['OFF ROUTE','LOW SPEED','SINK RATE','BELOW OFP RESERVE'].includes(a))d.errors++;
   }
   if((i===7&&d.groundStop)||(i===8&&d.rollStop)){pause();return}
   const ready=physical(f,i);
   if((!met&&ready)||(wasAir&&!d.air)||(wasAP&&!d.ap)||(wasFuel>0&&!d.fuel)){
    pause();return;
   }
   met=ready;
  }
  if(now-checkpoint>=1000){save(true);checkpoint=now}
  update(f);
 }
 setInterval(frame,100);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&owner)pause()});
 return {runwayView,radioPlay,radioOption,focusRunway,runwayMode,vector,zoomGround,focusGround,approachRows,holdingBrake,renew,runwayIssue,taxiSvg,ground,clearance,axis,match,assignment,channel,goAround,review,enable,running,stop,start,control,panel,controls,view,gate,task,readback,atc};
})();
