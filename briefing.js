// Pilot-side training packet. Dispatch figures always come from the flight ledger.
const Bag=(()=>{
 const titles={HOME:'Flight Briefing',ASSIGN:'Flight Assignment',OFP:'Operational Flight Plan',LOAD:'Loadsheet',FUEL:'Fuel Planning',WX:'Weather Briefing',NOTAM:'NOTAMs',CHART:'Airport Charts',TO:'Takeoff Performance',LDG:'Landing Performance',DOCS:'Flight Documents',LIST:'Checklists',MAIL:'Dispatch Inbox',EDIT:'Request Revision',RELEASE:'Flight Release'};
 // Scenario inputs belong to the briefing, never to the pilot's EFB form.
 const weatherCard={cond:'DRY',oat:'20',qnh:'1013',flaps:'5',packs:'ON',aice:'OFF',thrust:'TO'};
 const docs=['ASSIGN','OFP','FUEL','LOAD','WX'];
 const help={
 ASSIGN:'تُرسل العمليات التكليف لتحديد الرحلة والطائرة. طابق النداء والتسجيل والمطارين مع غلاف الملف قبل نقل رمزي المطارين إلى RTE في CDU. أي اختلاف قد يعني أن الملف لطائرة أخرى.',
 OFP:'يعدّ المرحّل خطة التشغيل. قارن المطارين بالتكليف، وراجع المدرجين والبديل والمسافة. انقل مدرج المغادرة إلى DEP/ARR ومستوى الرحلة إلى PERF INIT. لا تضبط ارتفاع MCP إلا وفق تصريح التمرين.',
 FUEL:'يحسب المرحّل الوقود ويراجعه الطيار. اجمع البنود الستة وقارن الإجمالي بوقود الساحة في ورقة الحمولة ومؤشر الوقود بعد تغذية الطائرة. اطلب تعديلاً إذا لم تتطابق القيم.',
 LOAD:'تعدّ مراقبة الحمولة بيان الوزن. قارن وزن الإقلاع بمجموع الوزن دون الوقود ووقود الإقلاع وراجع الحدود. انقل TOW يدوياً إلى أداء الإقلاع وPERF INIT وفق نموذج هذا المحاكي.',
 WX:'تجمع العمليات تقارير الأرصاد والقيود للمراجعة. قارن الرياح باتجاه المدرج وانقل الاتجاه والسرعة والحرارة والضغط إلى أداء الإقلاع. غياب النشرات لا يعني عدم وجود قيود.'
 };
 const esc=v=>escCdu(String(v));
 const btn=(key,label=titles[key])=>`<button ${UI.screen==='dispatch'&&UI.dispTab===key?'aria-current="page"':''} data-app="${key}" onclick="Bag.open('${key}')">${label}</button>`;
 const locked=f=>!!(f.motion?.time||f.completed);
 function send(f,title,body,key){
  const b=f.packet;
  b.mail.unshift({title,body,key,rev:b.rev,time:Date.now()});
 }
 function issue(f){
  f.fmc.n1=f.fmc.to=false;
  f.packet={rev:1,received:false,mail:[],draft:{}};
  dispState(f);
  send(f,titles.ASSIGN,`${f.no} / ${f.reg} / ${f.dep} - ${f.arr}`,'ASSIGN');
 }
 function receive(){
  const f=f0(),b=f.packet;
  if(b.received)return;
  b.received=true;
  send(f,'Operational Message','Package received / '+f.no+' / '+f.ofp.alt+' alternate','DOCS');
  send(f,'Updated Loadsheet','TOW '+f.loadsheet.tow+' KG','LOAD');
  weather(f);saveF(f);open('ASSIGN');
 }
 function weather(f){send(f,'Weather Update',f.dep+' / SIM WIND '+windCode(f,'')+' / NO LIVE WX','WX')}
 function pages(f){
  const o=f.ofp,l=f.loadsheet,F=o.fuel,w=f.plan;
  const mass=n=>n+' KG',pair=f.dep+' / '+f.arr;
  const route=[f.dep,...w.via,f.arr];
  const start=60*(6+parseInt(f.no.replace(/\D/g,''),10)%12)+30;
  const utc=n=>pad2(Math.floor(n/60)%24)+':'+pad2(n%60)+'Z';
  const zoneA=Math.round(l.pax*.25),zoneB=Math.round(l.pax*.4),forward=Math.round(l.cargo*.6);
  const markers=DWPS.map((id,i)=>{
   const nm=Math.round(f.nm*(i+1)/5);
   return [id,nm+' NM / '+Air.phase(f,nm)+' / '+mass(fuelAt(f,nm))];
  });
  const data={
   ASSIGN:[[['CREW ASSIGNMENT',''],['Flight',f.no],['Registration',f.reg],['Equipment','B737-800 NG'],['Origin / Destination',pair],['Scenario STD / ETA',utc(start)+' / '+utc(start+o.ete)],['Source','Virtual Dispatch']]],
   OFP:[[['FLIGHT PLAN',''],['Departure',f.dep+' RWY '+w.departure+' / '+Air.runwayLength(f)+' m'],['Arrival',f.arr+' RWY '+w.arrival+' / '+Air.end(f).length+' m'],['Alternate',o.alt+' / '+o.altNm+' NM'],['Cruise','FL'+o.fl],['Training cost index',30],['Distance',f.nm+' NM'],['Basis',w.source==='entered'?'Manual exercise':w.via.length?'Estimated airport legs':'Great-circle estimate'],['ETE',o.ete+' MIN'],['Block',mass(F.block)],['Profile',o.short?'Procedural only':'Training projection']],
    [['ROUTE SUMMARY',''],...route.slice(1).map((c,i)=>[route[i]+' - '+c,altDistance(route[i],c,true)+' NM direct']),['TOC / TOD',o.toc.toFixed(1)+' / '+o.tod.toFixed(1)+' NM'],['SID / STAR / AIRAC','Unavailable'],['Track','Local training axis only'],['SYNTHETIC MARKERS / EST. FUEL',''],...markers,[f.arr,f.nm+' NM / '+mass(F.land)]]],
   FUEL:[[['FUEL RELEASE',''],...Object.entries({Taxi:F.taxi,Trip:F.trip,Contingency:F.cont,Alternate:F.alt,'Final reserve':F.fr,Extra:F.extra,'BLOCK':F.block,Takeoff:F.tof,'Est. landing':F.land,Capacity:FUEL_CAP}).map(([k,v])=>[k,mass(v)])]],
   LOAD:[[['LOAD CONTROL',''],['Passengers',l.pax],['Zones A / B / C (sim)',[zoneA,zoneB,l.pax-zoneA-zoneB].join(' / ')],['Fwd / aft KG (sim)',forward+' / '+(l.cargo-forward)],['Cargo',mass(l.cargo)],['OEW',mass(AC.OEW)],['Payload',mass(o.payload)],['Ramp fuel',mass(l.fuel)],['Ramp weight',mass(l.ramp)],['WEIGHT / LIMIT (KG)',''],['ZFW',l.zfw+' / '+l.mzfw],['TOW',l.tow+' / '+l.mtow],['LDW',l.ldw+' / '+l.mlw],['Status',l.ok?'Within weight limits':'LIMIT EXCEEDED'],['FIXED EXERCISE VALUES ONLY',''],['ZFW / TOW CG','24 / 25 % MAC'],['Trim','4.5 units - not calculated']]],
   WX:[[['SIMULATED CONDITIONS',''],['Wind from (true)',windCode(f,'')],['OAT / QNH',weatherCard.oat+' C / '+weatherCard.qnh+' hPa'],['Surface',weatherCard.cond],['Exercise only',`Flaps ${weatherCard.flaps} / Packs ${weatherCard.packs} / A-I ${weatherCard.aice} / ${weatherCard.thrust}`],['METAR / TAF','Unavailable'],['NOTAM','Unavailable'],['Restrictions','Weight, fuel & EFB training limits only']]]
  };
  // Keep the paper reader and the fixed-height PDF generator on the same pages.
  for(const key of docs)data[key]=data[key].flatMap(rows=>
   rows.length<=22?[rows]:[rows.slice(0,17),rows.slice(17)]);
  return data;
 }
 function questions(f){
  return {ASSIGN:{Flight:f.no,Registration:f.reg,Origin:f.dep,Destination:f.arr},
   OFP:{'DEP RWY':f.plan.departure,'ARR RWY':f.plan.arrival,Alternate:f.ofp.alt,'Cruise FL':f.ofp.fl},
   FUEL:{'Block KG':f.ofp.block},LOAD:{'ZFW KG':f.loadsheet.zfw,'TOW KG':f.loadsheet.tow},
   WX:{'Wind °T':f.plan.direction,'Wind KT':f.plan.wind,'OAT °C':+weatherCard.oat,'QNH hPa':+weatherCard.qnh,'NOTAM status':'Unavailable'}};
 }
 function reviewed(f,k){
  return f.disp.seen[k]===f.packet.rev&&!mismatches(f,k).length;
 }
 function mismatches(f,k){
  return Object.entries(questions(f)[k]).filter(([name,v])=>{
   const x=(f.packet.draft[name]||'').trim().toUpperCase();
   return typeof v==='number'?!/^\d+$/.test(x)||+x!==v:x!==String(v).toUpperCase();
  });
 }
 function issues(f){
  const i={...weatherCard,wdir:String(f.plan.direction),wspd:String(f.plan.wind),rwyDes:f.plan.departure,
   rwyLen:String(Air.runwayLength(f)),tow:String(f.loadsheet.tow)};
  return [...f.loadsheet.violations,...efbValidate(f,i)];
 }
 function ready(f){
  return f.packet.received&&docs.every(k=>reviewed(f,k))&&!issues(f).length&&validDerived(f);
 }
 function draft(el){
  const f=f0();f.packet.draft[el.dataset.field]=el.value;saveF(f);
 }
 function check(){
  const f=f0(),k=UI.dispTab,b=f.packet;
  if(!docs.includes(k)||!b.received||locked(f))return;
  const bad=mismatches(f,k);
  const box=document.querySelector('#reviewError');
  if(bad.length){
   box.textContent=exam(f)?'لم تتطابق المراجعة.':'راجع الحقول التالية في المستند الحالي، وتأكد من الوحدة والإصدار. '+bad.map(x=>x[0]).join(' • ');
   return;
  }
  f.disp.seen[k]=b.rev;saveF(f);open(docs.find(x=>!reviewed(f,x))||'RELEASE');
 }
 function accept(){
  const f=f0();
  if(locked(f)||!ready(f))return note('راجع المستندات الخمسة وحدود الحمولة أولاً.');
  f.disp.status='accepted';f.disp.reason='';
  send(f,'Operational Message',f.no+' / RELEASE ACCEPTED / '+f.ofp.block+' KG','RELEASE');
  saveF(f);open('RELEASE');
 }
 function revise(){
  const f=f0(),b=f.packet;
  if(locked(f)||!b.received)return;
  const el=id=>document.getElementById(id).value;
  const departure=el('bagDep'),arrival=el('bagArr');
  const alt=el('bagAlt'),extra=+el('extra'),direction=+el('dir'),wind=+el('kt');
  const fail=msg=>document.getElementById('requestError').textContent=msg;
  if(['extra','dir','kt'].some(id=>!/^\d+$/.test(el(id)))||extra>FUEL_CAP||direction>360||wind>30||alt&&!altChoices(f).includes(alt))return fail('تحقق من الوقود والرياح والبديل ضمن حدود التمرين.');
  const trial=structuredClone(f);
  trial.disp.extra=extra;
  if(alt)trial.alternate=alt;else delete trial.alternate;
  Object.assign(trial.plan,{direction,wind,departure,arrival});
  if(!Air.valid(trial))return fail('تعذّر التحقق من الخطة.');
  computeOFP(trial);
  if(!trial.loadsheet.ok)return fail(trial.loadsheet.violations.join(' • '));
  if(departure===f.plan.departure&&arrival===f.plan.arrival&&extra===f.disp.extra&&alt===(f.alternate||'')&&direction===f.plan.direction&&wind===f.plan.wind){
   send(f,'Operational Message','Rechecked / '+f.no+' / no change / TOW '+f.loadsheet.tow+' KG','LOAD');
   saveF(f);return open('MAIL');
  }
  const wx=direction!==f.plan.direction||wind!==f.plan.wind,old=f.ofp.block;
  if(alt)f.alternate=alt;else delete f.alternate;
  if(departure!==f.plan.departure&&f.fmc.dep)f.fmc.dep=false;
  f.plan=trial.plan;f.disp.extra=extra;f.ofp=trial.ofp;f.loadsheet=trial.loadsheet;
  invalidateFlight(f);resetEfbTrust(f);invalidate(f.disp,DT);
  b.rev++;b.draft={};
  send(f,'OFP Revision',`${f.dep} ${departure} - ${f.arr} ${arrival} / ALTN ${f.ofp.alt} / FL${f.ofp.fl}`,'OFP');
  send(f,'Updated Loadsheet','TOW '+f.loadsheet.tow+' KG','LOAD');
  send(f,'Fuel Amendment',`BLOCK ${old} -> ${f.ofp.block} KG`,'FUEL');
  if(wx)weather(f);
  saveF(f);open('MAIL');
 }
 function open(k){
  UI.dispTab=k;UI.sheet=0;UI.mag=1;UI.msg='';
  UI.bagTarget=true;go(k==='HOME'?'efb':'dispatch');
  document.querySelector('.bag')?.scrollIntoView({block:'start'});
 }
 function pdf(f,k){
  const data=pages(f),list=k?[k]:docs;
  const rows=list.flatMap(id=>data[id].map(page=>[[titles[id].toUpperCase()+' / REV '+f.packet.rev,''],['Aircraft',f.reg],...page]));
  return makePDF(f,rows);
 }
 function downloadDoc(){
  const f=f0(),k=docs.includes(UI.dispTab)?UI.dispTab:null;
  downloadOFP(k);
 }

 function reader(f,k){
  const sheets=pages(f)[k],i=Math.min(UI.sheet||0,sheets.length-1),zoom=UI.mag||1;
  const input=key=>{
   const val=f.packet.draft[key]||'';
   const attr=`data-field="${key}" onchange="Bag.draft(this)"`;
   return `<label>${key}${key==='NOTAM status'?`<select ${attr}><option value="">—</option>${['Available','Unavailable','No restrictions'].map(x=>`<option ${val===x?'selected':''}>${x}</option>`).join('')}</select>`:`<input ${attr} oninput="Bag.draft(this)" maxlength="20" autocomplete="off" value="${esc(val)}">`}</label>`;
  };
  return `<div class="bagbar" dir="ltr">
  <button onclick="Bag.page(-1)" ${!i?'disabled':''}>‹</button>${i+1}/${sheets.length}<button onclick="Bag.page(1)" ${i===sheets.length-1?'disabled':''}>›</button>
  <button onclick="Bag.zoom(-1)">−</button>${Math.round(zoom*100)}%<button onclick="Bag.zoom(1)">+</button>
  <button onclick="Bag.downloadDoc()">↓ PDF</button></div>
  <div class="paperport" dir="ltr"><article style="zoom:${zoom}"><small>VIRTUAL AIRWAYS / REV ${f.packet.rev}</small>
  <h3>${titles[k]}</h3><strong>${f.no} · ${f.reg}</strong>
  ${sheets[i].map(([a,b])=>b===''?`<h4>${a}</h4>`:`<div><span>${a}</span><b>${esc(b)}</b></div>`).join('')}
  <footer>TRAINING ONLY · ${i+1} / ${sheets.length}</footer></article></div>
  ${k==='OFP'?alternateReason(f):''}
  ${k==='WX'?'غياب النشرات لا يعني عدم وجود قيود. معلومات الطقس افتراضية فقط.':''}
  ${exam(f)?'':`<p>${help[k]}</p>`}
  ${reviewed(f,k)?'✓ تمت المطابقة':locked(f)?'':`<h4>أدخل القيم للتحقق من المستند</h4><div class="fields" dir="ltr">${Object.keys(questions(f)[k]).map(input).join('')}</div><p class="bad" role="alert" id="reviewError"></p><button class="primary" onclick="Bag.check()">تحقق وتابع</button>`}`;
 }
 function page(d){UI.sheet=Math.max(0,(UI.sheet||0)+d);render()}
 function zoom(d){UI.mag=Air.clamp((UI.mag||1)+d*.25,.75,2.5);render()}
 function runwayOptions(f,code,key){
  return Air.ranked(code,f.plan).map(r=>`<option value="${r.name}" ${r.name===f.plan[key]?'selected':''}>${r.name} · ${r.heading}°T · ${r.length} m</option>`).join('');
 }
 function panel(f,k){
  const b=f.packet,l=f.loadsheet;
  const links=keys=>`<div class="tiles" dir="ltr">${keys.map(id=>btn(id,`<small>${docs.includes(id)?reviewed(f,id)?'✓ VERIFIED':'REVIEW':['LDG','CHART','NOTAM'].includes(id)?'DATA UNAVAILABLE':'TRAINING'}</small>${titles[id]}`)).join('')}</div>`;
  if(k==='MAIL')return (!b.received?btn('HOME','استلام الملف'):'')+b.mail.map(m=>`<section class="letter" dir="ltr"><small>REV ${m.rev} · ${new Date(m.time).toISOString().slice(0,16)}Z</small><h4>${esc(m.title)}</h4>${esc(m.body)} ${b.received&&m.rev===b.rev?btn(m.key,'Open ›'):''}</section>`).join('');
  if(!b.received)return `<h3>ملف الرحلة جاهز للاستلام</h3><p>أرسلت العمليات الافتراضية التكليف وخطة التشغيل وبيان الحمولة والوقود ونشرة التمرين.</p><button class="primary" onclick="Bag.receive()">استلام المستندات</button>`;
  if(docs.includes(k))return reader(f,k);
  if(k==='TO')return efbView(f);
  if(k==='DOCS')return links(docs)+'<button onclick="Bag.downloadDoc()">↓ كامل الملف PDF</button>';
  if(k==='EDIT'){
   if(locked(f))return 'انتهت فترة التعديل.';
   return `<p>اطلب من العمليات إعادة الحساب. أدخل إجمالي الوقود الإضافي المطلوب بالكيلوغرام. تغيير رياح التمرين لا يغيّر المدرج المختار. راجع ملاءمته مجدداً.</p>
   <div class="fields" dir="ltr"><label>Extra KG<input type="number" id="extra" min="0" value="${f.disp.extra}"></label>
   <label>Alternate<select id="bagAlt"><option value="">AUTO</option>${altChoices(f).map(c=>`<option ${f.alternate===c?'selected':''} value="${c}">${c} · ${altDistance(f.arr,c,true)} NM</option>`).join('')}</select></label>
   <label>DEP RWY<select id="bagDep">${runwayOptions(f,f.dep,'departure')}</select></label>
   <label>ARR RWY<select id="bagArr">${runwayOptions(f,f.arr,'arrival')}</select></label>
   <label>Wind °T (0–360)<input type="number" id="dir" value="${f.plan.direction}"></label>
   <label>Wind KT (0–30)<input type="number" id="kt" value="${f.plan.wind}"></label></div>
   <p id="requestError" role="alert" class="bad"></p><button class="primary" onclick="Bag.revise()">إرسال طلب إعادة التخطيط</button>`;
  }
  if(k==='RELEASE'){
   if(f.disp.status==='accepted')return `<h3>✓ اعتُمدت خطة التمرين</h3><p>لم تُنقل أي بيانات إلى أجهزة الطائرة. أكمل قائمة المرحلة ثم ابدأ تجهيز القمرة.</p>${btn('LIST')}`;
   return `${links(docs)}<p class="bad">${issues(f).map(esc).join(' • ')}</p>
    <p>عند وجود مخالفة، اطلب تعديل الخطة ثم راجع الإصدار الجديد. الاعتماد داخل حدود النموذج فقط. لا تتوفر نشرات تشغيلية حية أو تحقق من صلاحية المدرج.</p>
    <button class="primary" onclick="Bag.accept()" ${ready(f)?'':'disabled'}>اعتماد خطة التمرين</button>
    <button onclick="dispAct('reject')">رفض الخطة</button>`;
  }
  if(k==='NOTAM')return 'لا توجد نشرات موثّقة لهذه الرحلة. يلزم مصدر NOTAM ساري المفعول. لا يمكن تأكيد خلو المطار من القيود.';
  if(k==='CHART')return `لا تتوفر خرائط AIP أو إجراءات منشورة. المتاح أطوال هندسية من OurAirports فقط.<p dir="ltr">${f.dep} RWY ${f.plan.departure} · ${Air.runwayLength(f)} m<br>${f.arr} RWY ${f.plan.arrival} · ${Air.end(f).length} m</p>`;
  if(k==='LDG')return `وزن الهبوط المخطط <bdi>${l.ldw} / ${l.mlw} kg</bdi>. لا تتوفر جداول أداء معتمدة لحساب مسافة الهبوط أو سرعاته.`;
  return links([...docs,'NOTAM','CHART','TO','LDG','DOCS','LIST','RELEASE']);
 }
 function view(f,k){
  const b=f.packet;
  if(!Object.hasOwn(titles,k))k='HOME';
  return `<section class="bag"><div class="bagbar" dir="ltr">${btn('HOME','▦ EFB')} ${btn('MAIL','Inbox · '+b.mail.length)}<button onclick="FlightDeck.open('home')">Cockpit</button></div>
   <div class="identity" dir="ltr"><small>VIRTUAL AIRWAYS · CREW EFB · SIM ONLY</small>
   <h2>${f.dep} → ${f.arr}</h2><span>${f.no} · ${f.reg} · REV ${b.rev}</span><small class="status">${f.disp.status.toUpperCase()}</small></div>
   <div class="bagbar" dir="ltr"><b>${titles[k]}</b><span>${docs.filter(x=>reviewed(f,x)).length}/5 ✓</span></div>
   ${panel(f,k)}
   ${b.received?`<div class="bagbar">${btn('DOCS')}${btn('RELEASE')}${locked(f)?'':btn('EDIT')}</div>`:''}
   <p class="muted">واجهة تدريبية افتراضية تختلف عن تطبيقات المشغلين.</p></section>`;
 }
 function task(f){
  const k=docs.find(id=>!reviewed(f,id));
  const t=(page,selector,why)=>({screen:'dispatch',page,label:'EFB • '+titles[page],selector,why});
  if(!f.packet.received)return t('HOME','[onclick="Bag.receive()"]','استلم ملف العمليات على جهاز الطيار وتحقق من أن التكليف يخص رحلتك.');
  if(k)return t(k,'[data-field]',help[k]);
  return t('RELEASE',!issues(f).length?'[onclick="Bag.accept()"]':'[data-app="EDIT"]','قارن رقم الإصدار وحدود الوزن قبل القبول أو اطلب تصحيحاً من العمليات.');
 }
 function valid(f){
  const b=f.packet;
  return f.plan?.version===3&&f.disp&&typeof b.received==='boolean'&&Number.isSafeInteger(b.rev)&&b.rev>0&&
   b.draft&&typeof b.draft==='object'&&Object.values(b.draft).every(v=>typeof v==='string')&&
   Array.isArray(b.mail)&&b.mail.every(m=>m&&docs.concat(['RELEASE','DOCS']).includes(m.key)&&
    Number.isInteger(m.rev)&&Number.isFinite(new Date(m.time).getTime())&&typeof m.body==='string'&&typeof m.title==='string');
 }
 return {valid,issue,view,task,receive,check,accept,revise,draft,ready,page,zoom,pdf,downloadDoc,
  open:k=>k==='LIST'?go('mission'):open(k)};
})();
