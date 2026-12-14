// The clock belongs to the active browser session, never to a saved flight.
const Sim=(()=>{
 let owner=null,last=0,checkpoint=0,carry=0;
 const radio=[
  [5,'Clearance Delivery','راجع المسار التدريبي إلى الوجهة وأكّد مطار الوصول.',f=>f.arr],
  [6,'Ground','تدريب بدء المحركين. أكّد رقم الرحلة.',f=>f.no],
  [7,'Ground','تحرك إلى نقطة الانتظار. أعد رقم مدرج التمرين.',f=>f.fmc.v.rwy],
  [8,'Tower','إقلاع افتراضي من مدرج التمرين. أعد رقم المدرج.',f=>f.fmc.v.rwy],
  [9,'Departure','تسلّق إلى ارتفاع التدريب المحدد على MCP. أعد الارتفاع بالقدم.',f=>mcpState(f).altitude>=10000?mcpState(f).altitude:null],
  [10,'Center','حافظ على ارتفاع الرحلة المختار. أعد الارتفاع بالقدم.',f=>mcpState(f).altitude],
  [11,'Arrival','انزل في السيناريو إلى 3000 قدم. أعد الارتفاع.',()=>3000],
  [12,'Approach','اقتراب تدريبي نحو مطار الوصول. أكّد رمز المطار.',f=>f.arr],
  [13,'Tower','هبوط افتراضي في منطقة الوصول. أكّد رقم الرحلة.',f=>f.no],
  [14,'Ground','بعد التوقف، أكّد مطار الوقوف.',f=>f.arr]
 ];
 function call(f){const r=radio[f.motion.radio];return r&&r[0]<=f.missionStep?r:null}
 function readback(){
  const f=f0(),d=f.motion,r=call(f);
  if(!r)return;
  if(!d.requested){d.requested=true;d.issue='';saveF(f);render();return}
  const answer=document.getElementById('reply').value.trim().toUpperCase();
  const expected=r[3](f);
  if(!expected){d.issue='راجع إعداد الارتفاع على MCP قبل الرد.'}
  else if(answer===String(expected)){
   Motion.record(d,r[1]+' • READBACK OK');d.radio++;d.requested=false;d.issue='';
  }else{d.errors++;Motion.record(d,'ATC • READBACK ERROR');d.issue='قراءة غير مطابقة. راجع رسالة المراقب.'}
  saveF(f);render();
 }
 function atc(f){
  const d=f.motion,r=call(f);
  return `<section id="radioBox"><b>ATC • سيناريو افتراضي فقط، لا اتصال حي</b>
  <div>${escCdu(f.no)} · ${d.radio}/${radio.length} · ${r?r[1]:d.radio===radio.length?'انتهى الاتصال':'انتظر المرحلة التالية'}</div>
  ${r?`${d.requested?`<span>${r[2]}</span><input id="reply" dir="ltr" maxlength="16" aria-label="ATC readback" autocomplete="off">`:''}
  <button class="btn" onclick="Sim.readback()">${d.requested?'إرسال الرد':'طلب الاتصال'}</button>`:''}
  <span class="warn">${escCdu(d.issue)}</span></section>`;
 }
 function physical(f,i){
  const d=f.motion,m=mcpState(f),q=tqState(f);
  switch(i){
   case 7:return !d.air&&d.taxi>=.02&&d.speed>=3&&d.speed<=30;
   case 8:return d.air&&d.alt>=50&&d.vs>0;
   case 9:return d.air&&d.alt>=9900&&Math.abs(d.alt-m.altitude)<100;
   case 10:return d.air&&d.level>=20&&d.leg>=1&&Math.abs(d.cross)<3&&
    f.nm-d.along<=Math.max(25,d.alt*d.speed/108000+15);
   case 11:return d.air&&d.peak-d.alt>500&&Math.abs(d.alt-3000)<100&&Math.abs(m.altitude-3000)<1;
   case 12:return d.air&&d.alt<=3100&&Math.hypot(f.nm-d.along,d.cross)<=12&&d.speed<=190;
   case 13:return d.touch&&!d.air&&d.speed<1;
   case 14:case 15:return d.touch&&!d.air&&d.speed<1&&q.parkingBrake;
   default:return true;
  }
 }
 const hints={
  7:'حرّك الطائرة بالدفع بعد تحرير الفرامل. راقب السرعة الأرضية والمسافة. نافذة التمرين 3–30 عقدة لمسافة 0.02 ميل بحري.',
  8:'طابق الرفارف مع EFB وارفع الدفع. حرّك أمر الميل للأعلى عند سرعة الإقلاع التدريبية. يلزم تجاوز 50 قدمًا أثناء الصعود.',
  9:'اضبط ارتفاع MCP من 10000 قدم فأعلى. راقب التقاط الارتفاع، وأعد الرفارف إلى الصفر. يمكن تفعيل CMD بعد الإقلاع.',
  10:'ثبّت الارتفاع 20 ثانية وتابع التقدم حتى نافذة النزول. قارن وقود الخطة بالمتبقي في النموذج.',
  11:'اختر 3000 قدم ومعدل نزول سالب أو VNAV. راقب تناقص الارتفاع الفعلي حتى التقاط المستوى.',
  12:'راقب المسافة إلى الوجهة والسرعة. يلزم دخول نطاق 12 ميلًا بسرعة لا تتجاوز 190 عقدة مع إعدادات الاقتراب.',
  13:'وجّه النزول نحو سطح التمرين عند صفر قدم. نافذة اللمس 5 أميال من الوجهة. خفّض الدفع واستخدم المكابح الأرضية وأعد التهيئة بعد التوقف.',
  14:'تحقق من التوقف وفرامل الوقوف قبل إنهاء تشغيل المحركين.',
  15:'افصل المصادر وفق قائمة التأمين.'
 };
 function gate(f,i){return !f.motion||(!call(f)&&physical(f,i))}
 function task(f){
  const i=f.missionStep||0;
  if(!f.motion||i>=16)return null;
  if(call(f))return {screen:'sim',selector:'#radioBox',label:'ATC • '+call(f)[1],why:'اطلب رسالة التمرين ثم أعد المعلومة المطلوبة من وثائق الرحلة أو إعدادات الأجهزة.'};
  if(!physical(f,i))return {screen:'sim',selector:'#controls',label:'PFD / ND • '+Math.round(f.motion.alt)+' ft',why:hints[i]};
  return null;
 }
 function enable(){
  const f=f0();if(!f||f.motion||(f.missionStep||0)>7)return;
  f.motion=Motion.initial(f);f.sys??=sysDefault();overheadState(f.sys);fmc(f);tqState(f);mcpState(f);
  saveF(f);go('sim');
 }
 function running(f){return !!owner&&owner===f?.id}
 function stop(){owner=null;carry=0}
 function pause(){stop();save(true);render()}
 function start(){
  const f=f0(),d=f?.motion;
  if(!d||f.completed)return;
  if(running(f)){pause();return}
  if((f.missionStep||0)<7||call(f))return note('أنهِ التحضير واتصال المرحلة قبل تحريك النموذج.');
  owner=f.id;last=checkpoint=performance.now();carry=0;render();
 }
 function control(k,v){
  const f=f0(),d=f?.motion;
  if(!d||UI.inspect)return;
  if(k==='rate'){
   if(!Motion.rates.includes(+v))return;
   d.rate=+v;
  }else if(['stick','roll'].includes(k)){
   const limit=k==='stick'?15:30;
   if(!String(v).trim()||!Number.isFinite(+v)||Math.abs(+v)>limit)return note('INVALID CONTROL');
   d[k]=+v;
  }else if(k==='brake')d.brake=!d.brake;
  else{
   const error=Motion.select(f,k);
   if(error){d.errors++;Motion.record(d,error);saveF(f);return note(error)}
  }
  saveF(f);render();
 }
 function panel(f){
  const d=f.motion;
  if(!d)return `<div class="card">${(f.missionStep||0)<=7?'<button class="btn pri" onclick="Sim.enable()">تفعيل المحاكاة الديناميكية لهذه الرحلة</button>':'احتُفظ بالرحلة الإجرائية الجارية. اختر رحلة جديدة لتجربة الحركة.'}
  <p>تدريب تقريبي غير معتمد. يبدأ الزمن قبل التاكسي بعد التحضير. يستمر اختيار النمط الديناميكي في هذه الرحلة ويضيف شروط الحركة والاتصال.</p></div>`;
  return `<div class="simbar">
  <button class="btn pri" id="clock" onclick="Sim.start()" ${f.completed?'disabled':''}>${running(f)?'إيقاف مؤقت':'تشغيل الزمن'}</button>
  <select id="rate" aria-label="Simulation rate" onchange="Sim.control('rate',this.value)">${Motion.rates.map(v=>`<option value="${v}" ${d.rate===v?'selected':''}>×${v}</option>`).join('')}</select>
  <button class="btn" onclick="go('mission')">قائمة المرحلة</button>
  <button class="btn" onclick="go('cockpit')">الأجهزة</button>
  <button class="btn" onclick="go('sim')">الطيران</button>
  <div id="telemetry">${status(f)}</div></div>`;
 }
 function controls(f){
  const d=f.motion;
  const active=k=>k==='CMD'?d.ap:k==='A/T'?d.at:k===d.vert||k===d.lat;
  const slider=(k,label,limit)=>`<label>${label} ${d[k]}°<input aria-label="${label}" type="range" min="-${limit}" max="${limit}" value="${d[k]}" onchange="Sim.control('${k}',this.value)"></label>`;
  return `<section id="controls" dir="ltr">
   ${['CMD','A/T','HDG SEL','LNAV','ALT HOLD','V/S','VNAV'].map(k=>`<button class="btn" aria-pressed="${active(k)}" onclick="Sim.control('${k}')">${k}</button>`).join('')}
   ${slider('stick','PITCH',15)}${slider('roll','BANK / STEER',30)}
   <button class="btn" aria-pressed="${d.brake}" onclick="Sim.control('brake')">BRAKES</button>
  </section>`;
 }
 function status(f){
  const d=f.motion;
  const alerts=Motion.warnings(f);
  return `<div dir="ltr">${running(f)?'▶':'Ⅱ'} ${Math.floor(d.time/3600)}:${String(Math.floor(d.time/60)%60).padStart(2,'0')}:${String(Math.floor(d.time)%60).padStart(2,'0')} · ${d.air?'AIR':'GROUND'} · ${d.speed.toFixed(1)} KT · ${Math.round(d.alt)} FT · ${Math.round(d.vs)} FPM · ${Math.round(d.heading)%360}° · ${Math.hypot(f.nm-d.along,d.cross).toFixed(1)} NM TO GO · ${d.fuel.toFixed(1)} KG FUEL · ${(f.loadsheet.zfw+d.fuel).toFixed(1)} KG GW</div>
  <div class="warn" dir="ltr">${alerts.join(' • ')}</div>
  ${exam(f)?'':`<small>${d.errors} أخطاء في الأوضاع والردود · ${d.air?(d.vs>150?'صعود • يزداد الارتفاع مع الميل الموجب':d.vs< -150?'نزول • قارن معدل الهبوط بالمسافة':'الارتفاع مستقر تقريبًا'):'على الأرض • راقب الدفع والفرامل'} · ${d.at?'الدفع يتبع هدف السرعة':'الدفع يدوي'} · ${d.ap?'التوجيه يتبع FMA':'تحكم يدوي'}</small>`}`;
 }
 function review(f){
  const d=f.motion;
  if(!d||exam(f)&&!f.completed)return '';
  return `<details class="reviewSim" ${f.completed?'open':''}><summary>سجل التدريب · ${d.errors} أخطاء · ${d.radio}/10 اتصالات</summary>
  <p>أقصى ارتفاع ${Math.round(d.peak)} قدم · الوقود المستهلك ${d.burn.toFixed(1)} كغ · معدل التلامس ${d.touch?Math.round(d.impact)+' قدم/دقيقة':'—'}</p>
  <ol dir="ltr">${d.events.map(e=>`<li>${escCdu(e)}</li>`).join('')}</ol></details>`;
 }
 function view(f){
  if(!f.motion)return panel(f);
  return atc(f)+controls(f)+mainPanel(f)+tqView(f)+review(f)+
   '<p class="muted">نموذج تدريبي تقريبي • سطح مستوٍ ورياح ساكنة • NM محلية • لا تستخدمه للطيران. يتوقف الزمن تلقائيًا عند أهداف الحركة. اختر سرعة زمن منخفضة قرب الأرض.</p>';
 }
 function update(f){
  const info=document.getElementById('telemetry');
  if(info)info.innerHTML=status(f);
  for(const [id,draw] of [['pfd',motionPFD],['nd',motionND],['eng',motionEng]]){
   const screen=document.querySelector('#'+id+' .glass');
   if(screen)screen.innerHTML=busPower(f.sys)?draw(f):'';
  }
  const b=document.querySelector('[onclick="missionAdvance()"]');
  if(b)b.disabled=!missionSteps(f)[f.missionStep][2]();
 }
 function frame(){
  if(!owner)return;
  const f=f0();
  if(!running(f)||!f.motion||document.hidden){stop();save(true);return}
  const d=f.motion,i=f.missionStep||0,now=performance.now();
  carry+=Math.min(.25,(now-last)/1000)*d.rate;last=now;
  let met=physical(f,i);
  while(carry>=.1){
   const warnings=Motion.warnings(f);
   const wasAir=d.air,wasFuel=d.fuel,wasAP=d.ap;
   Motion.tick(f,.1);carry-=.1;
   for(const a of Motion.warnings(f))if(!warnings.includes(a)){
    Motion.record(d,a);
    if(['OFF ROUTE','LOW SPEED','TAXI SPEED','SINK RATE','HARD TOUCHDOWN','OUTSIDE ARRIVAL ZONE'].includes(a))d.errors++;
   }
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
 return {review,enable,running,stop,start,control,panel,controls,view,gate,task,readback,atc};
})();
