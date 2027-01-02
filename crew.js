
// Ground and company calls are voluntary SIM exercises, not ATC clearances.
const Company=(()=>{
 function challenge(f,role){
  const s=f.sys,q=f.tq||{parkingBrake:true},rev=f.packet?.rev||1;
  if(role==='load'){
   if(!f.packet?.received||f.completed||f.motion?.time||!f.loadsheet?.ok)return null;
   const l=f.loadsheet,{a,b,c,front}=classroomLoad(l);
   const body='REV '+rev+' PAX '+l.pax+' A '+a+' B '+b+' C '+c+' FWD '+front+' AFT '+(l.cargo-front)+' ZFW '+l.zfw+' TOW '+l.tow;
   return ['Load Control',f.no+', confirm load in kg · '+body,f.no+' '+body];
  }
  if(role==='cabin'){
   if(!f.packet?.received||f.completed)return null;
   return ['Cabin crew',`${f.no}, confirm passenger count ${f.pax}`,`${f.no} PAX ${f.pax}`];
  }
  if(role==='dispatch')return f.packet?.received?['Dispatch',`${f.no}, confirm release revision ${rev}, block ${f.ofp.block} kilograms`,`${f.no} REV ${rev} BLOCK ${f.ofp.block}`]:null;
  if(role!=='ground'||!s||!q||f.motion?.air||f.motion?.gs>0)return null;
  const brake=q.parkingBrake?'SET':'RELEASED';
  return ['Ground crew',`${f.no}, confirm parking brake ${brake}`,`${f.no} BRAKE ${brake}`];
 }
 function send(role){
  const f=f0(),c=challenge(f,role);
  if(!c)return note('راجع استلام الملف أو توقف الطائرة أولاً.');
  if(f.company&&!f.company.ok&&!confirm('هناك طلب معلّق. هل تريد استبداله ومسح الرد السابق؟'))return;
  f.company={role,draft:"",call:c[1],stamp:Date.now()};
  saveF(f);render();ambience.speak(c[1]);
 }
 function reply(){
  const f=f0(),m=f.company;
  if(!m||m.ok)return;
  const c=challenge(f,m.role);
  if(!c||c[1]!==m.call){delete f.company;saveF(f);return note('تغيّرت حالة الرحلة. اطلب رسالة محدثة.')}
  const value=m.draft=document.getElementById('companyReply').value;
  const words=c[2].split(' ').slice(1),forms=[words.join(' ')];
  if(m.role==='dispatch')forms.push(words.slice(2).concat(words.slice(0,2)).join(' '));
  if(m.role==='cabin')forms.push(f.pax+' passengers');
  m.issue=m.role==='load'&&/[-−]\s*\d/u.test(value)?'CHECK LOAD':checkReply(f.no,value,forms);m.ok=!m.issue;
  if(m.ok)delete m.draft;
  m.retry=!m.ok;
  if(m.role==='cabin'&&m.ok)f.cabinKey=releaseKey(f);
  logCrew(f,m.ok?'READBACK':'CHECK',c[0]+' / '+(m.ok?'OK':'RETRY'));
  saveF(f);render();
 }
 function view(f){
  const m=f.company;
  return `<section class="card" id="company"><b>SIM · Ground Crew / Dispatch</b>
  <button class="btn" onclick="Company.send('cabin')">Cabin crew</button>
  ${challenge(f,'load')?'<button class="btn" onclick="Company.send(\'load\')">Load Control</button>':''}
  <button class="btn" onclick="Company.send('ground')">Brake check</button>
  <button class="btn" onclick="Company.send('dispatch')">Fuel order</button>
  ${m?`<p dir="ltr">${escCdu(m.call)}</p>${m.ok?'READBACK OK':`${exam(f)?'':m.role==='load'?'أعد النداء ثم رقم المراجعة وأعداد الركاب في المناطق الثلاث والشحن الأمامي والخلفي والوزنين كما في الرسالة.':m.role==='cabin'?'راجع عدد الركاب في Loadsheet ثم أعد النداء و PAX والعدد.':m.role==='ground'?'راجع ذراع فرامل الوقوف. أعد النداء ثم BRAKE والحالة.':'راجع رقم النسخة في OFP والكمية في Fuel Order. أعد النداء ثم REV ورقم النسخة ثم BLOCK والكمية.'}
  <input value="${escCdu(m.draft||'')}" id="companyReply" dir="ltr" aria-label="Company readback" maxlength="90"><button class="btn" onclick="Company.reply()">Read back</button>${m.retry?escCdu(m.issue||'CHECK'):''}`}`:''}</section>`;
 }
 return {view,send,reply};
})();

// Plot authorized coordinates as a separate briefing sketch, never as active guidance.
function routeSketch(r){
 if(!Array.isArray(r.points)||r.points.length<2||r.points.some(p=>!Array.isArray(p)||!p.every(Number.isFinite)))return '';
 const a=r.points.map(([lat,lon])=>[lon,lat]);
 for(let i=1;i<a.length;i++)a[i][0]+=360*Math.round((a[i-1][0]-a[i][0])/360);
 const mean=a.reduce((v,p)=>v+p[1],0)/a.length;
 const xs=a.map(p=>p[0]*Math.cos(mean*Math.PI/180)),ys=a.map(p=>-p[1]);
 const left=Math.min(...xs),top=Math.min(...ys);
 const scale=Math.min(300/Math.max(.001,Math.max(...xs)-left),120/Math.max(.001,Math.max(...ys)-top));
 const points=xs.map((x,i)=>[20+(x-left)*scale,20+(ys[i]-top)*scale]);
 return `<svg viewBox="0 0 340 168" aria-label="Imported route sketch" style="background:#112332;width:100%"><polyline fill="none" stroke="#65ded5" stroke-width="2" points="${points.join(' ')}"/>
 ${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="3" fill="#ffd492"><title>${escCdu(r.rows[i][0])}</title></circle>`).join('')}
 <text x="12" y="161" fill="white" font-size="10">N ↑ · IMPORT / NOT FOR NAVIGATION</text></svg>`;
}

const Crew=(()=>{
 const levels=['Beginner','Intermediate','Advanced','Independent Pilot','Abnormal Procedures'];
 const level=f=>exam(f)?3:[0,1,2,4].includes(f.level)?f.level:0;
 function choose(n){
  if(!levels[n])return;
  f0().level=n;chooseMode(n===3?'exam':'guided');
 }
 function menu(f){
  return `<label>مستوى التدريب <select id="crewLevel" dir="ltr" onchange="Crew.choose(+this.value)">${levels.map((l,i)=>`<option value="${i}" ${level(f)===i?'selected':''}>${l}</option>`).join('')}</select></label>
   <p>${['شرح وموقع ومصدر المعلومة','حاول أولاً ثم افتح الشرح','قيّم الحالة قبل طلب التلميح','تسجيل الأخطاء دون تلميحات','تدريب تشخيص من لوحة المحركات. اختر العطل قبل التشغيل.'][level(f)]}</p>`;
 }
 function coach(f,t,body){
  const n=level(f);
  if(n===0)return body;
  const status=`<bdi>${escCdu(missionSteps(f)[f.missionStep||0][0])}</bdi> · ${levels[n]}`;
  if(n===4)return `<aside class="coach">${status}<p>${f.sys?[1,2].map(i=>engineData(f,i).error?`ENG ${i} · راجع اتجاه N2 وEGT وضغط الزيت ومصدر الهواء والوقود قبل إعادة المحاولة.`:'').join(' '):''}</p><button class="btn" onclick="FlightDeck.open('center')">مراقبة المحركات</button><details><summary>شرح الإجراء</summary>${body}</details></aside>`;
  return `<aside class="coach">${status}<details><summary>${n===1?escCdu(t.label):'طلب تلميح'}</summary>${n===2?`<details><summary>${escCdu(t.label)}</summary>${body}</details>`:body}</details></aside>`;
 }
 const gear=f=>f.motion?.gearTravel??1;
 function selectGear(pos){
  const f=f0(),d=f.motion;
  if(!d||!['UP','OFF','DOWN'].includes(pos))return;
  if(!d.air&&pos==='UP'){Training.mark(f,'GEAR');examFault(f,'GEAR · GROUND');saveF(f);return note('GEAR · GROUND LOCK')}
  d.gearSel=pos;saveF(f);render();
 }
 function tick(f,h){
  const d=f.motion,old=gear(f);
  if(loads(f.sys).gear&&d.gearSel!=='OFF'){
   const goal=d.gearSel==='UP'&&d.air?0:1;
   d.gearTravel=Air.clamp(old+Air.clamp(goal-old,-h/6,h/6),0,1);
  }
  const z=gear(f);
  if(old!==z&&(z===0||z===1))Motion.record(d,z?'SIM GEAR DOWN':'SIM GEAR UP');
 }
 function gearView(f){
  if(!f.motion)return '';
  const p=f.motion.gearSel||'DOWN';
  return `<section class="gearUnit metal gearRack" dir="ltr"><div>LANDING GEAR · SIM<br>
   <strong data-gear>${gearText(f)}</strong></div>
   ${['UP','OFF','DOWN'].map(k=>`<button class="btn" aria-pressed="${p===k}" onclick="Crew.selectGear('${k}')">${k}</button>`).join('')}</section>`;
 }
 function gearText(f){
  const z=gear(f);
  return !grid(f.sys).any?'':z===1?'● DOWN & LOCKED':!z?'UP':'TRANSIT '+Math.round(z*100)+'%';
 }
 function alertState(f){
  const s=f.sys,d=f.motion,faults=[];
  if(!s)return faults;
  if(f.fmc?.to&&f.missionStep===8&&+(d?.flapActual??f.tq?.flaps)!==+f.fmc.v.flaps)faults.push('SIM · FLAPS ≠ TAKEOFF REF');
  if(f.missionStep===8&&!d?.air&&labCard(f)&&efbAccepted(f)){
   if(!cgMatches(f,f.fmc?.v?.toCG)||cduPendingTo(f.fmc))faults.push('SIM · CHECK CG / EXEC');
   else if(f.tq?.labTrim!==f.efb.external.trim)faults.push('SIM · STAB TRIM ≠ FMC');
  }
  if(s.loss?.leak&&d?.air)faults.push('SIM CABIN · PRESSURE LOSS');
  if(s.fireTest&&grid(s).switched)faults.push('FIRE WARN · TEST');
  if(s.fireSim&&grid(s).switched)faults.push('ENG 2 FIRE · SIM');
  for(const i of [1,2])if(s['ice'+i]&&!heated(s,i))faults.push('ENG '+i+' ANTI-ICE · NO SUPPLY');
  if(d&&d.gearSel&&d.gearSel!=='OFF'&&!loads(s).gear&&gear(f)!==(d.gearSel==='UP'?0:1))faults.push('GEAR · NO HYD A');
  if(d?.air&&gear(f)!==1&&f.missionStep>=12&&!d.ga)faults.push('SIM · CHECK GEAR');
  return faults;
 }
 function heated(s,i){return !!(s['ice'+i]&&s['eng'+i]==='run'&&grid(s).ac[i-1])}
 function set(k){
  const f=f0(),s=f.sys;
  if(!['ice1','ice2','fireTest','fireSim','ilsExercise'].includes(k))return;
  if(k==='fireSim'&&level(f)!==4&&!s.fireSim)return;
  s[k]=!s[k];
  logCrew(f,'EXERCISE',k+' '+s[k]);saveF(f);render();
 }
 const button=(k,l,on)=>`<button class="switch" aria-pressed="${!!on}" onclick="Crew.set('${k}')">${l}<br>${on?'ON':'OFF'}</button>`;
 function fire(f){
  return `<section class="metal fireUnit" dir="ltr">FIRE PROTECTION · SIM
   <div class="fireLenses">${['1','APU','2'].map(k=>`<span class="${grid(f.sys).switched&&(f.sys.fireTest||k==='2'&&f.sys.fireSim)?'alarm':''}">${k}</span>`).join('')}</div>
   ${button('fireTest','TEST',f.sys.fireTest)}
   ${level(f)===4||f.sys.fireSim?button('fireSim','SIM ENG 2 FIRE',f.sys.fireSim):''}
   <output>${alertState(f).filter(x=>x.includes('FIRE')).join(' · ')}</output></section>`;
 }
 function anti(s){
  return [1,2].map(i=>`<div>${button('ice'+i,'ENG '+i,s['ice'+i])}<small>${heated(s,i)?'SUPPLY':s['ice'+i]?'NO AIR':'OFF'}</small></div>`).join('');
 }
 // Fictional odd-tenth ILS channels. Never use these for navigation.
 function navStation(f){
  if(!f.plan?.arrival)return null;
  const id=f.arr+' '+f.plan.arrival;
  const i=Array.from(id).reduce((n,c)=>(n*31+c.charCodeAt(0))%40,0);
  return {id,freq:10810+20*Math.floor(i/2)+5*(i%2),course:Math.round(Air.end(f).heading)%360};
 }
 function navReason(f,i=f.motion?.channel==='B'?1:0){
  const nav=f.sys.navSim;
  if(!nav?.manual)return '';
  const r=navStation(f);
  if(!r)return 'SIM ILS • NO RUNWAY';
  if(nav.active[i]!==r.freq)return 'NAV'+(i+1)+' ACTIVE '+(nav.active[i]/100).toFixed(2)+' → '+(r.freq/100).toFixed(2)+' MHz';
  const side=i?'R':'L',actual=f.mcp?.['course'+side]??0;
  return actual===r.course?'':'MCP COURSE '+side+' '+actual+' → '+r.course+'°T';
 }
 function navSet(action,i,v){
  const f=f0();
  if(!navStation(f)||!['manual','standby','swap'].includes(action)||![0,1].includes(i))return;
  const n=f.sys.navSim||{manual:false,active:[10810,10810],standby:[10815,10815]};
  if(action==='manual')n.manual=!n.manual;
  if(action==='standby'){
   if(!/^(10[89]|11[01])\.[13579][05]$/.test(v)){render();return note('SIM ILS • 108.10–111.95 · .10 / .15 / .30 / .35 / .50 / .55 / .70 / .75 / .90 / .95')}
   n.standby[i]=Math.round(Number(v)*100);
  }
  if(action==='swap')[n.active[i],n.standby[i]]=[n.standby[i],n.active[i]];
  f.sys.navSim=n;
  let event;
  if(f.motion){
   event='SIM NAV'+(i+1)+' '+action+' '+n.active[i]+'/'+n.standby[i]+' manual='+n.manual;
   Motion.record(f.motion,event);
  }
  saveF(f); // Sync APP loss before sampling the new receiver setting.
  if(event)FDR.sample(f,event);
  render();
 }
 function navPanel(f){
  const r=navStation(f),n=f.sys.navSim;
  if(!r)return '';
  return `<section class="ov-panel" data-sim-nav><b>SIM ILS · ${escCdu(r.id)} · ${(r.freq/100).toFixed(2)} MHz · ${r.course}°T</b>
   <p dir="rtl">تردد افتراضي للتدريب فقط. فعّل SIM LOC / GS للتمرين. الضبط اليدوي يربط CMD A بالمستقبل 1 وCMD B بالمستقبل 2. طابق COURSE على MCP قبل APP.</p>
   <button class="btn" aria-pressed="${!!n?.manual}" onclick="Crew.navSet('manual',0)">NAV TUNING · ${n?.manual?'MANUAL':'AUTO SIM'}</button>
   ${n?.manual?[0,1].map(i=>`<div>NAV${i+1} ACT ${(n.active[i]/100).toFixed(2)}
   <label>STBY <input aria-label="NAV${i+1} STBY" inputmode="decimal" maxlength="6" value="${(n.standby[i]/100).toFixed(2)}" onchange="Crew.navSet('standby',${i},this.value)"></label>
   <button class="btn" onclick="Crew.navSet('swap',${i})">TRANSFER ${i+1}</button>
   <output>${escCdu(navReason(f,i)||'TUNED · CHECK SIGNAL')}</output></div>`).join(''):''}</section>`;
 }
 function signalIssue(f,receiver){
  const d=f.motion,remaining=f.nm-d.along;
  if(!f.sys.ilsExercise)return 'SIM ILS OFF';
  if(!d.air)return 'ON GROUND';
  if(d.ga)return 'GO AROUND';
  if(!f.sys.irsAligned)return 'IRS NO NAV';
  if(!grid(f.sys).any)return 'AC OFF';
  const tuning=navReason(f,receiver);
  if(tuning)return tuning;
  if(d.arrStep!=null&&d.arrStep<2)return 'WAIT SIM FINAL';
  if(!Number.isFinite(remaining)||!Number.isFinite(d.cross)||!Number.isFinite(d.alt))return 'POSITION UNAVAILABLE';
  if(remaining<=0)return 'PAST THRESHOLD';
  return remaining>10?'RANGE '+remaining.toFixed(1)+' NM > 10 NM':'';
 }
 function deviations(f,receiver){
  if(signalIssue(f,receiver))return null;
  const d=f.motion,remaining=f.nm-d.along;
  return {loc:Math.atan2(d.cross,remaining)*180/Math.PI,gs:Math.atan2(d.alt-Air.end(f).elev,remaining*6076.11549)*180/Math.PI-3};
 }
 function bars(f,side){
  const d=f.motion,m=mcpState(f),x=deviations(f,side==='R'?1:0),lim=v=>Air.clamp(v,-54,54);
  const fd=m[side==='R'?'fdR':'fdL']&&d.air&&d.director&&loads(f.sys).controls;
  return `${fd?`<path stroke="#ff59f8" stroke-width="3" d="M${142+lim(d.director.bank-d.bank)} 94v72 M105 ${130-lim((d.director.pitch-d.pitch)*3)}h74"/>`:''}
  ${x?`<g fill="none" stroke="#fff"><path d="M84 197h116 M221 72v116"/><path stroke="#fa6fff" stroke-width="3" d="M${142-lim(x.loc*22)} 190l6 7 -6 7 -6 -7Z M214 ${130+lim(x.gs*60)}l7 -6 7 6 -7 6Z"/></g><text x="143" y="183">SIM LOC / GS</text>`:''}`;
 }
 function refresh(f){
  document.querySelectorAll('[data-gear]').forEach(x=>x.textContent=gearText(f));
  document.querySelectorAll('[data-alerts]').forEach(x=>x.textContent=alertState(f).join(' · '));
 }
 return {signalIssue,navStation,navSet,navPanel,navReason,level,choose,menu,coach,gear,selectGear,tick,gearText,gearView,alertState,fire,anti,set,button,deviations,bars,refresh};
})();

// Optional retrieval practice. Never sets an aircraft control or unlocks a phase.
const Practice=(()=>{
 const items=[
 ['هل يبقى قبول الحمولة صالحاً بعد تغيير عدد الركاب؟',false,'راجع أحدث Loadsheet ثم طابق ZFW وTOW والمراجعة في EFB.'],
 ['هل يثبت GRD PWR AVAIL أن المصدر يغذي الحافلتين؟',false,'راقب مصدر كل TRANSFER BUS. قد تكون الكهرباء متاحة من دون توصيلها.'],
 ['هل يكفي اختيار NAV قبل اكتمال المحاذاة؟',false,'قارن GPS POS التدريبي مع POS INIT وتحقق من انتهاء ALIGN لكل جانب.'],
 ['هل يثبت تطابق المطارين أن SID صالح؟',false,'لا يثبت ذلك مساراً منشوراً. يلزم إصدار ملاحي وإجراء صالح للمدرج.'],
 ['هل يكفي طول المدرج الفيزيائي لإثبات ASDA؟',false,'راجع المسافات المعلنة في نتيجة الأداء الخارجية، ولا تستنتجها من الطول.'],
 ['هل يمكن أن يعمل مولد APU دون توفر هواء البدء؟',true,'الكهرباء والهواء مساران منفصلان. راقب APU BLEED وصمام العزل.'],
 ['هل يدل CUTOUT وحده على ثبات المحرك؟',false,'هذه حالة البادئ. راقب N2 وEGT وتدفق الوقود وضغط الزيت وحالة RUN.'],
 ['هل قراءة GS أنسب لمتابعة حركة التاكسي من IAS؟',true,'تعكس GS الحركة فوق الأرض، وقد تؤثر الرياح في قراءة السرعة الجوية أثناء الوقوف.'],
 ['هل يمكن أن يختلف موضع الرفارف عن المحدد أثناء الانتقال؟',true,'قارن SEL وACT مع TAKEOFF REF وراجع ضغط B في نموذج الحركة.'],
 ['هل يكفي اختيار ارتفاع MCP لإثبات بدء الصعود؟',false,'راقب FMA ومعدل الصعود والارتفاع الفعلي على PFD.'],
 ['هل تراجع الوقود الفعلي مقابل المتوقع في نفس الموضع؟',true,'قارن الوقود المتبقي مع OFP عند المسافة نفسها وراجع أي فرق.'],
 ['هل تعتبر TOD تصريحاً بالنزول؟',false,'هي نقطة تخطيط. راجع رسالة ATC التدريبية والهدف على MCP.'],
 ['هل إشارات SIM LOC / GS تثبت استقبال محطة فعلية؟',false,'يقيس التمرين الانحراف عن محور افتراضي فقط. راجع حالة معدات الهبوط والتهيئة.'],
 ['هل ظهور GS منخفضة يثبت توقف الطائرة؟',false,'راقب السرعة الأرضية حتى التوقف وراجع الفرامل وحالة التلامس.'],
 ['هل ينبغي التحقق من مصدر الكهرباء قبل فصل مولد؟',true,'راجع مسار الحافلتين للتأكد من استمرار التغذية المطلوبة في السيناريو.'],
 ['هل يكفي إطفاء شاشات القمرة لإثبات اكتمال التأمين؟',false,'تحقق من حالة المحركات والبادئ والبطارية وAPU والمضخات في قائمة التمرين.']
 ];
 function answer(i,v){
  const f=f0();
  if(exam(f)||!items[i])return;
  f.quiz??={};
  const q=f.quiz[i]??={attempts:0,miss:0};
  q.attempts++;q.correct=items[i][1]===v;
  if(!q.correct)q.miss++;
  saveF(f);render();
 }
 function view(f,i){
  if(exam(f)||!items[i])return '';
  const q=f.quiz?.[i];
  return `<section class="card"><small>اختبار فهم اختياري · ${i+1}</small><p>${items[i][0]}</p>
  ${[true,false].map(v=>`<button class="btn" onclick="Practice.answer(${i},${v})">${v?'نعم':'لا'}</button>`).join('')}
  ${q?`<p role="status">${q.correct?'صحيح':'راجع السبب ثم حاول مجدداً'} · ${items[i][2]}</p>`:''}</section>`;
 }
 function retry(f){
  if(exam(f)||!f.quiz)return '';
  return items.map((_,i)=>!(UI.screen==='mission'&&i===(f.missionStep||0))&&f.quiz[i]?.miss&&!f.quiz[i].correct?view(f,i):'').join('');
 }
 return {answer,view,retry};
})();

function compareBrief(f,r){
 if(!r.summary)return '';
 const kg=['KG','KGS'].includes(String(r.units).toUpperCase());
 const plan={departure:f.plan.departure,arrival:f.plan.arrival,alternate:f.ofp.alt,registration:f.reg,
  altitude:f.ofp.fl*100,block:f.ofp.block,zfw:f.loadsheet.zfw,tow:f.loadsheet.tow};
 const rows=Object.keys(plan).filter(k=>r.summary[k]!=null).map(k=>{
  const mass=['block','zfw','tow'].includes(k);
  const v=String(r.summary[k]);
  const state=mass&&!kg?'UNITS':String(plan[k])===v?'MATCH':'CHECK';
  return `<tr><td>${k}</td><td>${escCdu(v)}${mass?' '+escCdu(r.units):''}</td><td>${escCdu(String(plan[k]))}${mass?' KG':''}</td><td>${state}</td></tr>`;
 });
 return rows.length?`<table id="briefCompare"><tr><th>Field</th><th>File</th><th>Dispatch</th><th>Review</th></tr>${rows.join('')}</table><p dir="rtl">المقارنة لا تغير وثائق الرحلة. راجع الوحدات واطلب تعديلاً من العمليات عند الحاجة.</p>`:'';
}

// Combined training view reuses the same aircraft actions and indications as the individual panels.
function startStation(f){
 const s=f.sys,air=airPath(s);
 const key=(k,label,active)=>`<button class="startKey" aria-pressed="${!!active}" onclick="ovAction('${k}')"><i></i>${label}</button>`;
 return `<div class="startBay" dir="ltr"><header>SIM / ENGINE START <b>${grid(s).ac.map(x=>x||'OFF').join(' · ')}</b></header>
 <div class="pair">${[1,2].map(i=>`<div>${key('eng'+i,'START '+i,starterOpen(s,i))}${key('gen'+i,'GEN '+i,onlineGen(s,i))}
 <p>AIR ${startAir(s,i)?'✓':'—'} · FEED ${fuelFeed(s,String(i))?'✓':'—'}</p></div>`).join('')}</div>
 <div class="upper" data-upper>${grid(s).any?engines(f):''}</div>
 <div class="startLevers">${leverView(s)}</div>
 <div class="pair">${[1,2].map(i=>`<b>SW ${starterOpen(s,i)?"GRD":"OFF"} · STARTER ${engineData(f,i).valve}</b>`).join('')}</div>
 ${exam(f)?'':airDiagram(s)}<p dir="rtl">تجميع للتدريب. المفاتيح الفعلية موزعة بين اللوحة العلوية ومجموعة الدفع. القراءات تمثيلية.</p></div>`;
}

const Arrival=(()=>{
 function speeds(f,flaps){
  const kg=f.loadsheet.zfw+fuelNow(f);
  const stall=Air.polar(kg,1.225,0,0,flaps,0,1).stall;
  const ref=Math.ceil(1.3*stall);
  // Scenario wind only, steady state. No gust observations or certified additives.
  const wind=stationWind(f,f.arr);
  const head=wind?-Air.wind({plan:wind},Air.end(f).heading).along:0;
  const add=Math.max(5,Math.min(15,Math.round(head/2)));
  return {kg,ref,app:ref+add,head,add};
 }
 function summary(f){
  return [30,40].map(n=>{
   const v=speeds(f,n);
   return n+' / '+v.ref+' / '+v.app;
  }).join(' · ');
 }
 function template(f){
  return {flight:f.no,registration:f.reg,revision:f.packet.rev,airport:f.arr,runway:f.plan.arrival,
   landingKg:f.loadsheet.ldw,units:'KG/M/KT',source:'',condition:'',flaps:null,vref:null,lda:null,required:null};
 }
 function valid(f,r){
  const ref=f.packet?.arrivalLda;
  return matchesReport(f,r)&&r.lda<=Air.landingSpan(f)&&(!ref||(!Bag.declaredIssue(f,ref,true)&&ref.lda===r.lda));
 }
 function matchesReport(f,r){
  if(!f.packet||!f.plan||!r||!f.loadsheet.ok)return false;
  const a=template(f);
  return ['flight','registration','revision','airport','runway','landingKg','units'].every(k=>r[k]===a[k])&&
   typeof r.source==='string'&&r.source.trim().length>0&&r.source.length<=100&&
   ['DRY','WET'].includes(r.condition)&&[30,40].includes(r.flaps)&&Number.isInteger(r.vref)&&r.vref>0&&r.vref<1000&&
   Number.isFinite(r.required)&&Number.isFinite(r.lda)&&r.required>0&&r.required<=r.lda&&r.lda<=Air.end(f).length;
 }
 async function read(el){
  const f=f0(),file=el.files[0];if(!file)return;
  try{
   if(file.size>40000)throw Error();
   const r=JSON.parse(await file.text());
   if(f!==f0())return;
   if(matchesReport(f,r)){
    const conflict=Bag.spanIssue(f,r.lda,true);
    if(conflict){el.value='';return note(conflict)}
   }
   if(!valid(f,r))throw Error();
   f.landing={report:r,accepted:false};
   saveF(f);render();
  }catch{if(f===f0())note('لم يُستبدل الملف. تحقق من المصدر والوزن والمراجعة والمدرج والمسافة وVREF.')}
 }
 function accept(){
  const f=f0();
  if(!valid(f,f.landing?.report))return;
  f.landing.accepted=true;saveF(f);render();
 }
 function active(f){
  const a=f.landing,r=a?.report;
  return a?.accepted&&valid(f,r)?r:null;
 }
 function view(f){
  const r=f.landing?.report;
  return `<section class="letter"><h3>Landing Performance / SIM</h3>
   <p dir="ltr">${f.arr} / ${f.plan.arrival} · LDW ${f.loadsheet.ldw} KG · REV ${f.packet.rev}</p>
   <p dir="ltr" data-ldg>SIM ONLY · GW ${Math.round(speeds(f,30).kg)} KG · FLAPS / VREF / VAPP KT<br>${summary(f)}</p>
   <p>الوزن الحالي من وزن الطائرة دون وقود ZFW والوقود المتبقي. سرعة الهبوط المرجعية VREF تساوي 1.3 من سرعة الانهيار النظرية لنموذج الرفع في مستوى البحر، بالتقريب للأعلى. تضاف نصف الرياح الأمامية التدريبية بالتقريب لأقرب عقدة ضمن 5–15 عقدة. مركبة الريح الأمامية على محور الوصول ${speeds(f,30).head.toFixed(1)} عقدة، والإضافة ${speeds(f,30).add}. أدخل الرفارف والسرعة المرجعية فقط في 4R بصيغة 30/${speeds(f,30).ref} أو 40/${speeds(f,40).ref} عند عدم اختيار ملف خارجي. لا تشمل هبات الرياح أو مسافة التوقف. ليست بيانات Boeing. قارن مع APPROACH REF واضبط السرعة بنفسك.</p>
   <p>استورد نتيجة خارجية مصرحاً بها للمراجعة فقط. يقارن التطبيق هوية الرحلة والمسافة والوزن المخطط. لا يتحقق من صلاحية الأداء أو الطقس الفعلي. لا يملأ CDU.</p>
   <details><summary>قالب JSON</summary><pre dir="ltr" style="white-space:pre-wrap">${escCdu(JSON.stringify(template(f),null,2))}</pre></details>
   ${Bag.arrivalDistance(f)}
   <input type="file" id="arrivalFile" accept=".json" onchange="Arrival.read(this)">
   ${valid(f,r)?`<p dir="ltr">${escCdu(r.source)} · ${r.condition} · FLAPS ${r.flaps} / VREF ${r.vref} KT · REQUIRED ${r.required} / LDA ${r.lda} M</p>
   ${active(f)?'تمت مراجعة الملف. أدخل FLAPS/VREF يدوياً من INIT REF → APPROACH REF.':'<button onclick="Arrival.accept()">مراجعة النتيجة الخارجية واعتمادها للتمرين</button>'}`:'لا تتوفر نتيجة متطابقة.'}</section>`;
 }
 function entered(f){
  const a=f.landing;
  // UTC expiry blocks new reviews and transfers, never erases an entered speed.
  const r=a?.accepted&&matchesReport(f,a.report)&&
   (!f.packet.arrivalLda||f.packet.arrivalLda.lda===a.report.lda)?a.report:null;
  if(r)return a.entry===r.flaps+'/'+r.vref?r:null;
  if(a?.report||!a?.sim||a.airport!==f.arr||a.runway!==f.plan?.arrival||a.rev!==f.packet?.rev)return null;
  if(![30,40].includes(a.flaps))return null;
  const v=speeds(f,a.flaps);
  return a.entry===a.flaps+'/'+v.ref?{flaps:a.flaps,vref:v.ref,vapp:v.app,sim:true}:null;
 }
 function transfer(f){
  const r=active(f);
  if(!busPower(f.sys||{}))return 'AC BUS OFF';
  if(r){
   if(UI.sp!==r.flaps+'/'+r.vref)return 'CHECK FLAPS/VREF';
   f.landing.entry=UI.sp;
  }else{
   if(f.landing?.report)return valid(f,f.landing.report)?'REVIEW EFB LDG FILE':'STALE LDG FILE';
   if(!f.plan?.arrival||!f.loadsheet?.ok)return 'CHECK RWY / LOAD';
   const match=/^(30|40)\/(\d{3})$/.exec(UI.sp);
   if(!match)return 'USE 30 OR 40 / VREF';
   const flaps=+match[1],v=speeds(f,flaps);
   if(+match[2]!==v.ref)return 'CHECK SIM VREF F'+flaps;
   f.landing={sim:true,entry:UI.sp,flaps,airport:f.arr,runway:f.plan.arrival,rev:f.packet?.rev};
  }
  UI.sp='';return '';
 }
 return {speeds,summary,template,valid,active,entered,read,accept,view,transfer};
})();

// Faults are persistent instructor overrides, distinct from the pilot's selectors.
const FaultLab=(()=>{
 const cases={
  idg1:['IDG 1','راقب مصدر TRANSFER 1. قد يتولى مصدر آخر التغذية.'],
  idg2:['IDG 2','قارن GEN مع مصدر TRANSFER 2 وحالة الربط.'],
  hydA:['HYD A','راقب الحمل على معدات الهبوط وتوفر FCC A.'],
  hydB:['HYD B','قارن حركة الرفارف وتغذية الفرامل وحالة FCC B.'],
  ductL:['L DUCT','راقب توفر الهواء الأيسر واستجابة البادئ والحزمة.'],
  ductR:['R DUCT','قارن مسار الهواء عبر العزل مع قدرة بدء المحرك الثاني.'],
  feedL:['L PUMP PATH','قارن التغذية المتاحة مع وضع المضخة والصمام المتقاطع.'],
  feedR:['R PUMP PATH','راقب FF وتوفر المسار البديل في التمرين.'],
  packL:['L PACK','افحص توفر الهواء والتدفق على اليسار.'],
  packR:['R PACK','قارن حالة الحزمة اليمنى مع ضغط المقصورة.'],
  leak:['CABIN LEAK','راقب تقارب ارتفاع المقصورة من ارتفاع الطائرة في المحاكاة الحركية.'],
  irsR:['IRS R','قارن بيانات اليمين باليسار وراقب أثرها على FCC B.']
 };
 // Training handover only. Never replace or release an imported TECH restriction.
 const codes=f=>Object.keys(cases).filter(k=>f.sys?.loss?.[k]);
 const held=f=>!!f.maintenance&&f.maintenance.state!=='RETURNED';
 const eligible=f=>f.packet?.received&&!f.completed&&!f.drill&&!f.motion?.air&&
  !f.motion?.gs&&!Sim.running(f)&&f.tq?.parkingBrake&&(f.missionStep||0)<=7;
 function validReport(r){
  return r===undefined||!!r&&['REPORTED','REJECTED','RELEASED','RETURNED'].includes(r.state)&&
   Array.isArray(r.faults)&&r.faults.length>0&&r.faults.length<=Object.keys(cases).length&&
   r.faults.every(k=>typeof k==='string'&&Object.hasOwn(cases,k))&&
   typeof r.reg==='string'&&Number.isSafeInteger(r.rev)&&r.rev>0;
 }
 function handover(action){
  const f=f0(),keys=codes(f);
  if(!eligible(f)||UI.inspect)return;
  let r=f.maintenance;
  const reject=()=>keys.length||r.reg!==f.reg||r.rev!==f.packet.rev||Bag.techBlocked(f);
  if(action==='report'&&(!r||r.state==='RETURNED'||r.state==='REJECTED')&&(keys.length||held(f))){
   r=f.maintenance={reg:f.reg,rev:f.packet.rev,faults:keys.length?keys:r.faults,state:'REPORTED'};
  }else if(action==='review'&&r?.state==='REPORTED'){
   r.state=reject()?'REJECTED':'RELEASED';
  }else if(action==='accept'&&r?.state==='RELEASED'){
   r.state=reject()?'REJECTED':'RETURNED';
  }else return;
  const text=[r.reg,'REV',r.rev,...r.faults,r.state].join(' ');
  logCrew(f,'MAINT',text);
  f.packet.mail.unshift({title:'SIM Maintenance',body:text,key:'TECH',rev:f.packet.rev,time:Date.now()});
  saveF(f);render();
 }
 function maintenance(f){
  const r=f.maintenance;
  if(!held(f)&&!eligible(f))return '';
  if(!r&&!codes(f).length)return '';
  const action=r?.state==='REPORTED'?'review':r?.state==='RELEASED'?'accept':'report';
  const labels={review:'Maintenance · Check',accept:'Crew · Accept return',report:'Crew · Report to maintenance'};
  return `<div class="card" id="maintenance">SIM MAINT · ${r?escCdu(r.reg)+' REV '+r.rev+' · '+r.faults.map(k=>cases[k][0]).join(' / ')+' · '+r.state:''}
  ${held(f)?'<b>HOLD</b>':''}
  ${!eligible(f)?'PARK BRAKE · STOP':held(f)||codes(f).length?`<button class="btn" onclick="FaultLab.handover('${action}')">${labels[action]}</button>`:''}
  ${r?.state==='REJECTED'?'راجع الأعطال النشطة وقيود TECH والمراجعة ثم أعد التسليم.':''}</div>`;
 }
 function set(k){
  const f=f0(),s=f.sys;
  if(!s||!Object.hasOwn(cases,k)||Crew.level(f)!==4&&!s.loss?.[k])return;
  const buses=()=>grid(s).ac.map(x=>x||'OFF').join('/');
  const before=buses();
  s.loss??={};s.loss[k]=!s.loss[k];
  if(k==='idg1'||k==='idg2')logCrew(f,'POWER',cases[k][0]+(s.loss[k]?' LOSS ':' RESET ')+before+' → '+buses());
  if(s.loss[k]&&k==='irsR')alignUnits(f);
  logCrew(f,'SCENARIO',cases[k][0]+(s.loss[k]?' LOST':' RESET'));
  settle(s);saveF(f);render();
 }
 // Only draw from observable, initially healthy systems; an exercise never resets the aircraft.
 function challenge(hard=false){
  const f=f0(),s=f.sys;
  if(held(f)||Crew.level(f)!==4||f.drill||Object.values(s.loss||{}).some(Boolean))return;
  const ok={idg1:onlineGen(s,1),idg2:onlineGen(s,2),hydA:hydPressure(s,'A'),hydB:hydPressure(s,'B'),
   ductL:startAir(s,1),ductR:startAir(s,2),feedL:pumpPath(s,1)!=null,feedR:pumpPath(s,2)!=null,
   packL:packActive(s,'packL'),packR:packActive(s,'packR'),irsR:inertial(s,'R').nav};
  const pool=Object.keys(ok).filter(k=>ok[k]);
  if(!pool.length)return note('جهّز مصدراً عاملاً أولاً. لا يمكن قياس فقد مورد غير متاح.');
  const key=pool[Math.floor(Math.random()*pool.length)];
  f.drill={key,hard,stage:f.missionStep||0};
  set(key);
 }
 function answer(k){
  const f=f0(),d=f.drill;
  if(!d||!Object.hasOwn(cases,d.key)||!Object.hasOwn(cases,k)||d.answer)return;
  d.answer=k;
  logCrew(f,'DIAGNOSIS',cases[k][0]+' / '+(k===d.key?'MATCH':'REVIEW'));
  saveF(f);render();
 }
 function finish(){
  const f=f0(),k=f.drill?.key;
  if(!Object.hasOwn(cases,k))return;
  delete f.drill;
  if(f.sys.loss?.[k])set(k);
  else {saveF(f);render()}
 }
 function exercise(d){
  const [name,reason]=cases[d.key],done=Object.hasOwn(cases,d.answer);
  return `<section class="card" id="diagnosis"><strong>تشخيص فقد مورد · SIM</strong>
  ${done?`<p>${d.key===d.answer?'تشخيص صحيح':'راجع المؤشرات'} · ${name} — ${reason}</p>`:
  `<p>راقب تغيّر المؤشرات في القمرة، ثم اختر المورد المتأثر. ${d.hard?'':reason}</p>
   <div class="faultGrid">${Object.keys(cases).filter(k=>k!=='leak').map(k=>`<button class="btn" onclick="FaultLab.answer('${k}')">${cases[k][0]}</button>`).join('')}</div>`}
  <button class="btn" onclick="FaultLab.finish()">إنهاء التمرين ورفع العطل فقط</button></section>`;
 }
 function view(f){
  const s=f.sys;
  if(!s)return '';
  if(f.drill&&Object.hasOwn(cases,f.drill.key))return exercise(f.drill);
  const present=Object.keys(cases).filter(k=>s.loss?.[k]);
  if(Crew.level(f)!==4&&!present.length)return maintenance(f);
  return `${maintenance(f)}<section class="card"><b>SIM · أعطال الأنظمة</b>
   ${!present.length?`<button class="btn" onclick="FaultLab.challenge()">تشخيص مع تلميح</button><button class="btn" onclick="FaultLab.challenge(true)">عطل مفاجئ دون تلميح</button>`:''}
   <p>التفعيل يسحب المورد من النموذج ولا يحرّك مفتاح الطيار. إعادة المورد لا تعيد المحاذاة المفقودة. في نموذج الكهرباء يعود المولد المتاح للتغذية إذا بقي GEN محدداً. هذا تمرين تشخيص دون إجراءات طوارئ.</p>
   <div class="faultGrid" dir="ltr">${Object.entries(cases).filter(([k])=>Crew.level(f)===4||s.loss?.[k]).map(([k,[label]])=>`<button class="btn" aria-pressed="${!!s.loss?.[k]}" onclick="FaultLab.set('${k}')">${label} · ${s.loss?.[k]?'RESET':'FAIL'}</button>`).join('')}</div>
   ${present.map(k=>`<p>${cases[k][0]} · ${exam(f)?'SIM':cases[k][1]}</p>`).join('')}</section>`;
 }
 return {set,view,challenge,answer,finish,held,handover,validReport};
})();

function progressLedger(list){
 const counts=new Map();
 for(const f of list)for(const e of f.crewLog||[]){
  if(!['CHECK','CDU','EFB','SYSTEM','FLOW'].includes(e.kind))continue;
  const key=e.kind+' · '+e.message;
  counts.set(key,(counts.get(key)||0)+1);
 }
 const weak=[...counts].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]).slice(0,6);
 return `<details class="card"><summary>سجل التدريب · ${list.length} رحلات</summary>
 <table><tr><th>الرحلة</th><th>المراحل</th><th>أسئلة صحيحة</th><th>مساعدة</th></tr>
 ${list.map(f=>`<tr><td>${escCdu(f.no)}</td><td>${f.missionStep||0}/16</td><td>${Object.values(f.quiz||{}).filter(x=>x.correct).length}/${Object.keys(f.quiz||{}).length}</td><td>${Number(f.helpCount)||0}</td></tr>`).join('')}</table>
 <h4>محاولات متكررة ضمن السجلات المحفوظة</h4>
 ${weak.map(([key,n])=>`<p>${n} × ${escCdu(key)}</p>`).join('')||'لا توجد محاولات مكررة.'}
 </details>`;
}

// These are classroom prompts, not operator or manufacturer callouts.
function virtualBrief(f,i){
 if(exam(f))return '';
 const lessons=[
 ['EFB / Dispatch','استلم التكليف وقارن رقم المراجعة والوجهة في الوثائق. أوقف الاعتماد إذا اختلفت البيانات.','Documents checked'],
 ['Forward Overhead','تحقق من مصدر التغذية الفعلي على الحافلتين قبل الاعتماد على الشاشات.','Power checked'],
 ['Aft Overhead / POS INIT','OFF يوقف الوحدة. ALIGN يحاذي دون ملاحة. NAV يبدأ المحاذاة ثم يتيح الملاحة. ATT للاتجاه الوضعي المبسط فقط. طابق GPS POS ولا تتحرك حتى جاهزية الجانبين.','Position checked'],
 ['CDU / RTE','انقل المطارين والنداء من ASSIGN والمدرج من OFP. افحص ACT والمدرج قبل الرد. فتح PERF INIT وحده لا يغلق المرحلة.','Route checked'],
 ['LOAD / EFB / PERF INIT','طابق وزن الإقلاع مع ZFW ووقود الإقلاع. راجع نتيجة الأداء وCG وTrim ثم أدخل السرعات من البطاقة المعتمدة.','Performance checked'],
 ['Overhead / Ground','تحقق من طاقة المضخات وتغذية الوقود وهواء البدء. في الحركة راجع طلب السحب إن لزم وتصريح البدء قبل تشغيل المحرك.','Before start checked'],
 ['Start levers / Engine display','راقب دوران البادئ ثم استقرار N2 وEGT والتدفق وضغط الزيت وحالة المولد. ترتيب المحركين اختيار للتمرين.','Engines stable'],
 ['Ground / Taxi','راجع تصريح الحركة في الديناميكي ونقطة التوقف. تابع GS والمسار لا IAS وحدها.','Holding point'],
 ['EFB / MCP / Tower','طابق Trim والسرعات والرفارف الفعلية. راجع تصريح التمرين ومؤشرات المحرك وانتظر جاهزية PM قبل الدفع.','Configuration checked'],
 ['MCP / PFD','راجع هدف الصعود من التكليف أو التصريح ثم تحقق من FMA والارتفاع والاتجاه الرأسي.','Climb checked'],
 ['OFP / PROG','قارن وقود الوصول المخطط مع التقدير المحدث. الاستهلاك الفعلي بعد التاكسي قد يغير الفرق.','Fuel checked'],
 ['MCP / ATC','راجع التصريح قبل تغيير الهدف. TOD علامة تخطيط فقط. راقب تغير الارتفاع.','Descent checked'],
 ['DEP ARR / PFD','طابق مدرج الوصول مع OFP. راجع الاستقرار. لا يوجد استقبال ILS حقيقي في هذا النموذج.','Approach checked'],
 ['Throttle / Brakes','راجع التلامس والسرعة الأرضية والتباطؤ قبل إعادة تهيئة الرفارف.','Rollout checked'],
 ['Ground / Pedestal','تأكد من التوقف وتثبيت فرامل الوقوف. راقب إيقاف المحركين ومصدر تغذية الأنظمة.','Parking checked'],
 ['Overhead / Review','راجع توقف المصادر والأحمال ثم افتح تقرير التدريب. انطفاء الشاشة وحده لا يكفي.','Secure checked']
 ];
 const item=lessons[i];if(!item)return '';
 return `<details class="card"><summary>Virtual SOP · ${item[0]}</summary><p>PF ينفّذ، وPM يراجع الحالة ويطلب الرد. في هذا التمرين تؤدي الدورين.</p><p>${item[1]}</p><p dir="ltr">SIM response · ${item[2]}</p><small>عبارة تعليمية افتراضية. لا تُستخدم للتشغيل الحقيقي.</small></details>`;
}

// Offline controlled vocabulary. Never autocorrect identifiers, quantities or negations.
function readTokens(raw){
 const digits='ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE'.split(' ');
 const synonyms={NINER:'9',TREE:'3',FIFE:'5',FOWER:'4',ALFA:'ALPHA',RWY:'RUNWAY',PASSENGERS:'PAX',REVISION:'REV',STARTUP:'START'};
 const vocab=['APPROVED','CLEARED','SQUAWK','RUNWAY','TAKEOFF','APPROACH','MAINTAIN','DESCEND','PUSHBACK','PASSENGERS','REVISION','CLIMB'];
 const near=(a,b)=>{
  if(a.length>b.length)return near(b,a);
  if(b.length-a.length>1)return false;
  let i=0;while(i<a.length&&a[i]===b[i])i++;
  return a.slice(i+Number(a.length===b.length))===b.slice(i+1)||
   a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
 };
 return raw.toUpperCase().replace(/\bFLIGHT\s+LEVEL\b/g,'FL').replace(/\b(TAKE OFF|PUSH BACK|START UP)\b/g,x=>x.replace(' ',''))
 .replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/([A-Z])(\d)/g,'$1 $2').replace(/(\d)([A-Z])/g,'$1 $2')
 .split(/[\s,.:;!?–—-]+/).filter(Boolean).map(x=>{
  if(digits.includes(x))return String(digits.indexOf(x));
  const word=x.length>=5&&/^[A-Z]+$/.test(x)?vocab.find(w=>near(x,w))||x:x;
  return Object.hasOwn(synonyms,word)?synonyms[word]:word;
 }).join(' ').replace(/\b(\d)(?: \d\b)+/g,x=>x.replaceAll(' ',''))
 .replace(/\b(\d+) THOUSAND\b/g,'$1000').replace(/\b(\d{1,2}) (LEFT|RIGHT|CENTER)\b/g,(_,r,l)=>r+' '+l[0]);
}
function checkReply(id,raw,forms){
 const call=readTokens(id),tokens=readTokens(raw);
 if(!call||!(' '+tokens+' ').includes(' '+call+' '))return 'راجع نداء الرحلة · CALLSIGN';
 const body=(' '+tokens+' ').replace(' '+call+' ',' ').trim();
 const clean=x=>{
  let text=x.replace(/\b(PLEASE|ROGER)\b/g,'').replace(/\s+/g,' ').trim();
  if(forms.some(v=>/BLOCK/i.test(v)))text=text.replace(/(BLOCK \d+) (KG|KILOGRAMS)\b/,'$1');
  if(forms.some(v=>/BRAKE/i.test(v)))text=text.replace(/\bPARKING BRAKE\b/,'BRAKE');
  if(/^(CLIMB TO|MAINTAIN|DESCEND TO) \d+ FEET$/.test(text))text=text.slice(0,-5);
  return text;
 };
 const options=forms.map(x=>clean(readTokens(x)));
 if(options.includes(clean(body)))return '';
 const label=options[0];
 for(const key of ['SQUAWK','BLOCK','REV','PAX','RUNWAY','FL']){
  const value=label.match(new RegExp('\\b'+key+' (\\d+(?: [LRC]\\b)?)'))?.[1];
  if(value&&!(' '+body+' ').includes(' '+key+' '+value+' '))return 'راجع '+key+' والقيمة المطلوبة';
 }
 return /CLIMB|MAINTAIN|DESCEND/.test(label)?'راجع اتجاه التغيير والارتفاع ووحدة FL أو القدم':'راجع التعليمة وتأكد من عدم وجود قيم إضافية أو متعارضة · '+label.split(' ')[0];
}
