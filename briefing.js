// Pilot-side training packet. Dispatch figures always come from the flight ledger.
const Bag=(()=>{
 const titles={OPS:'Airline Operations & Flight Dispatch Center',DATA:'Data Source Manager',TECH:'Technical Log · MEL/CDL',SCENARIO:'Training Scenario',HOME:'Flight Briefing',ASSIGN:'Flight Assignment',OFP:'Operational Flight Plan',LOAD:'Loadsheet',FUEL:'Fuel Planning',WX:'Weather Briefing',NOTAM:'NOTAMs',CHART:'Airport Charts',TO:'Takeoff Performance',LDG:'Landing Performance',DOCS:'Flight Documents',LIST:'Checklists',MAIL:'Dispatch Inbox',EDIT:'Request Revision',RELEASE:'Flight Release'};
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
 function snapshot(f){
  return {'PAX':f.pax,'Cargo KG':f.cargo,'ZFW KG':f.loadsheet.zfw,'TOW KG':f.loadsheet.tow,
   'Extra KG':f.disp.extra,'Block KG':f.ofp.block,'Center KG':f.centerOrder||0,
   'Departure RWY':f.plan.departure,'Arrival RWY':f.plan.arrival,'Alternate':f.ofp.alt,'Wind':windCode(f,'')};
 }
 function operationsDesk(f){
  const b=f.packet,owners={ASSIGN:'Operations',OFP:'Dispatch',LOAD:'Load Control',FUEL:'Fueling Team',WX:'Dispatch · WX'};
  const stamp=t=>Number.isFinite(t)?new Date(t).toISOString().slice(0,19)+'Z':'—';
  const rows=comparisons(f);
  const verified=docs.filter(k=>reviewed(f,k)).length;
  const accepted=f.disp.status==='accepted';
  const state=!b.received?'AWAITING RECEIPT':accepted?'ACCEPTED':locked(f)?'LOCKED':ready(f)?'READY FOR CREW':'HOLD';
  const revisions=b.mail.filter(m=>['Revision changes','Discrepancy report','OFP Revision','Operational Message'].includes(m.title));
  return `<section id="opsDesk"><strong dir="ltr">REV ${b.rev} · ${state} · ${verified}/5</strong>
   ${Ops.requestView(f)}
   <p>ملف تدريب افتراضي · وقت إصدار الحزمة <bdi>${stamp(b.release?.issued)}</bdi></p>
   ${!b.received?'<button class="primary" onclick="Bag.receive()">استلام ملف العمليات</button>':`
   <p dir="ltr">ALTN ${esc(f.ofp.alt)} · ${f.pax} PAX · BLOCK ${f.ofp.block} KG · TOW ${f.loadsheet.tow} KG</p>
   ${docs.map(k=>{
     const conflicts=rows[k].filter(([,a,,b])=>a!==b);
     const status=reviewed(f,k)?'VERIFIED':!exam(f)&&conflicts.length?'MISMATCH':'REVIEW';
     return `<article data-owner="${k}" dir="ltr"><small>${owners[k]} · ${status}</small>${btn(k)}
      ${exam(f)?'':conflicts.map(([label,a,source,b])=>`<p class="bad">${esc(label)} ${esc(a)} ≠ ${esc(source)} ${esc(b)}</p>`).join('')}</article>`;
   }).join('')}
   ${pending(f).map(k=>btn(k,'HOLD · '+titles[k])).join('')}
   ${!accepted&&!exam(f)?issues(f).map(x=>'<p class="bad">'+esc(x)+'</p>').join(''):''}
   ${btn('RELEASE')}${locked(f)?'':btn('EDIT')}${btn('MAIL')}
   <details><summary>سجل التعديلات والاعتماد</summary>
   ${revisions.map(m=>`<p dir="ltr">REV ${m.rev} · ${stamp(m.time)}<br>${esc(m.title)} · ${esc(m.body)}</p>`).join('')}</details>`}
   </section>`;
 }
 function issue(f){
  f.fmc.n1=f.fmc.to=false;
  f.packet={rev:1,received:false,mail:[],draft:{}};
  f.packet.release=references(f);
  if(document.getElementById('staleLoad')?.checked)f.packet.release.tow-=500;
  dispState(f);
  send(f,titles.ASSIGN,`${f.no} / ${f.reg} / ${f.dep} - ${f.arr}`,'ASSIGN');
 }
 function receive(){
  const f=f0(),b=f.packet;
  if(b.received)return;
  b.release??=references(f);
  b.received=true;
  send(f,'Operational Message',summary(b.release),'DOCS');
  send(f,'Updated Loadsheet','TOW '+f.packet.release.tow+' KG','LOAD');
  weather(f);saveF(f);open('ASSIGN');
 }
 function weather(f){send(f,'Weather Update',f.dep+' / SIM WIND '+windCode(f,'')+' / NO LIVE WX','WX')}
 function timing(f){
  const start=f.office?.minutes??60*(6+parseInt(f.no.replace(/\D/g,''),10)%12)+30;
  const utc=n=>{
   const day=Math.floor(n/1440);
   const midnight=Date.parse(f.office?.date+'T00:00Z');
   const date=Number.isFinite(midnight)?new Date(midnight+day*86400000).toISOString().slice(0,10):'D+'+day;
   return date+' '+pad2(Math.floor(n/60)%24)+':'+pad2(n%60)+'Z';
  };
  return [['STD UTC',utc(start)+(f.office?' / Ops schedule':' / SIM callsign slot')],
   ['ETE MIN',f.ofp.ete+(f.plan?(f.ofp.short?' / SIM short profile, ceil':' / SIM profile incl wind, rounded'):' / SIM 450 kt, rounded')],
   ['ETA UTC',utc(start+f.ofp.ete)+' / STD + ETE']];
 }
 function pages(f){
  const o=f.ofp,l=f.loadsheet,F=o.fuel,w=f.plan;
  const reports=(f.packet?.reports||[]).filter(r=>[f.dep,f.arr,o.alt].includes(r.station));
  const mass=n=>n+' KG',pair=f.dep+' / '+f.arr;
  const route=[f.dep,...w.via,f.arr];
  const start=f.office?.minutes??60*(6+parseInt(f.no.replace(/\D/g,''),10)%12)+30;
  const utc=n=>pad2(Math.floor(n/60)%24)+':'+pad2(n%60)+'Z';
  const {a:zoneA,b:zoneB,front:forward,zCG,ldCG,cg,trim}=classroomLoad(l,!!w.wxModel,f.centerOrder||0);
  const markers=DWPS.map((id,i)=>{
   const nm=Math.round(f.nm*(i+1)/5);
   return [id,nm+' NM / ~'+Math.round(o.ete*nm/f.nm)+' min / '+Air.phase(f,nm)+' / '+mass(fuelAt(f,nm))];
  });
  const data={
   ASSIGN:[[['CREW ASSIGNMENT',''],['Flight',f.no],['Registration',f.reg],['Equipment','B737-800 NG / CFM56-7B (SIM)'],['Ground Ops / stand',standLabel(f)],['Maintenance / tech log / MEL-CDL','Not supplied'],['Origin / Destination',pair],['Scenario STD / ETA',utc(start)+' / '+utc(start+o.ete)],['Source','Virtual Dispatch'],...(f.office?[[ 'SIM date / crew',f.office.date+' / '+f.office.crew],['SIM gate / stand',f.office.gate+' / '+f.office.stand],['Dispatch revision',String(f.office.rev)]]:[])]],
   OFP:[[['FLIGHT PLAN',''],['Ground Ops / stand',standLabel(f)],['Departure',f.dep+' RWY '+w.departure+' / '+Air.runwayLength(f)+' m'],['Arrival',f.arr+' RWY '+w.arrival+' / '+Air.end(f).length+' m'],['Alternate',o.alt+' / '+o.altNm+' NM'],['Cruise','FL'+o.fl],['Training cost index',planCI(f)],['SIM ENERGY',EnergyPlan.label(f,true)],['LAND ALT (SIM FT)',Air.end(f).elev],['Procedural exercise only · initial / descent FT','5000 / 3000'],['Distance',f.nm+' NM'],['Basis',w.source==='entered'?'Manual exercise':w.via.length?'Estimated airport legs':'Great-circle estimate'],['ETE',o.ete+' MIN'],['Block',mass(F.block)],...[[f.dep,w.departure],[f.arr,w.arrival]].map(([code,rwy])=>[code+' '+rwy+' WIND °T',Air.windText(Air.wind({plan:stationWind(f,code)},Fields[code].ends[rwy].heading))]),['Profile',o.short?'Procedural only':'Training projection']],
    [['ROUTE SUMMARY',''],...route.slice(1).map((c,i)=>[route[i]+' - '+c,altDistance(route[i],c,true)+' NM direct']),['TOC / TOD',o.toc.toFixed(1)+' / '+o.tod.toFixed(1)+' NM'],['SID / STAR / AIRAC','Unavailable'],['Track','Local training axis only'],['SYNTHETIC MARKERS / EST. FUEL',''],...markers,[f.arr,f.nm+' NM / '+mass(F.land)]]],
   FUEL:[[['FUEL ORDER / SIM',''],...(Number.isInteger(f.office?.costIndex)?[['FMC reserves SIM',mass(reservePlan(f))]]:[]),['Additional','Not specified'],...Object.entries({Taxi:F.taxi,Trip:F.trip,Contingency:F.cont,Alternate:F.alt,'Final reserve':F.fr,Extra:F.extra,'BLOCK':F.block,Takeoff:F.tof,'Est. landing':F.land,Capacity:FUEL_CAP}).map(([k,v])=>[k,mass(v)])]],
   LOAD:[[['LOAD CONTROL',f.disp.status==='accepted'?'FINAL LOADSHEET · SIM':'PRELIMINARY · SIM'],['LAB TO %MAC / TRIM',cg+' / '+trim],['DOW','N/A · OEW used in LAB'],['LAB CG envelope','15–35 %MAC · fictional'],['Bags FWD / AFT KG',w.wxModel?(5*l.pax)+' / '+(5*l.pax):'N/A'],['Passengers',l.pax],['PAX allowance',mass(l.pax*AC.PAX_KG)],['Bags within PAX / DOW',w.wxModel?mass(10*l.pax)+' · split 50/50 / DOW N/A':'Not supplied'],['Zones A / B / C (sim)',[zoneA,zoneB,l.pax-zoneA-zoneB].join(' / ')],['Fwd / aft KG (sim)',forward+' / '+(l.cargo-forward)],['Cargo',mass(l.cargo)],['OEW',mass(AC.OEW)],['Payload',mass(o.payload)],['Ramp fuel',mass(l.fuel)],...(w.wxModel?[['SIM fuel L / C / R KG',[(l.fuel-(f.centerOrder||0))/2,f.centerOrder||0,(l.fuel-(f.centerOrder||0))/2].join(' / ')]]:[]),['Ramp weight',mass(l.ramp)],['WEIGHT / LIMIT (KG)',''],['ZFW',l.zfw+' / '+l.mzfw],['TOW',l.tow+' / '+l.mtow],['LDW',l.ldw+' / '+l.mlw],['Status',l.ok?'Within weight limits':'LIMIT EXCEEDED'],['CLASSROOM ONLY · ZFW / LDG %MAC',zCG+' / '+ldCG],['TO CG / TRIM',efbAccepted(f)&&balanceOK(f)?f.efb.external.cg+' %MAC / '+f.efb.external.trim+ ' units · '+f.efb.external.source:'Weight review only - pending balance']]],
   WX:[[['SIMULATED CONDITIONS',''],['Wind from (true)',windCode(f,'')],...[[f.dep,w.departure],[f.arr,w.arrival]].map(([code,rwy])=>{
    const vec=Air.wind({plan:stationWind(f,code)},Fields[code].ends[rwy].heading);
    return [code+' '+rwy+' SIM °T',Air.windText(vec)];
   }),['OAT / QNH',weatherCard.oat+' C / '+weatherCard.qnh+' hPa'],['Surface (scenario only)',weatherCard.cond],['Arrival '+f.arr+' SIM',windLabel(f,f.arr)],['Alternate '+o.alt+' SIM',windLabel(f,o.alt)],['METAR / TAF',reports.length?'Imported / comparison only':'Unavailable'],['NOTAM','Unavailable'],['Restrictions','Weight, fuel & EFB training limits only']]]
  };
  if(w.version===3&&w.source==='geometry'){
   const legs=Ops.legs(f);
   const log=legs.map(l=>{
    const ratio=l.total/legs.at(-1).total;
    return [l.to+' '+l.b.map(n=>n.toFixed(4)).join(' '),l.nm.toFixed(1)+' NM '+l.track.toFixed(1)+'T / '+l.total.toFixed(1)+' NM / '+Math.round(o.ete*ratio)+' min / '+mass(fuelAt(f,f.nm*ratio))];
   });
   data.OFP.push([['ARP NAVLOG / SIM ONLY',''],['Source','OurAirports / geometry, no AIRAC'],['Field elevation FT',f.dep+' '+Fields[f.dep].elev+' / '+f.arr+' '+Fields[f.arr].elev],['ICAO LAT LON','Leg / initial true / total / ETE / fuel'],...log]);
  }
  for(const key of docs)data[key][0].push(...timing(f));
  if(reports.length){
   const now=Date.now();
   data.WX.push([['IMPORTED / NOT FOR GUIDANCE',''],['Checked',stamp(now)],
    ...reports.flatMap(r=>[
     [r.station+' '+r.type,stamp(r.time)],
     ['Status',weatherStatus(r,now)],
     ...(r.type==='TAF'?[['Forecast window',forecastWindow(f,r)]]:[])
    ])]);
  }
  data.OFP[1].push(['Marker MIN','ETE x cumulative NM / route NM, rounded']);
  // Keep the paper reader and the fixed-height PDF generator on the same pages.
  for(const key of docs)data[key]=data[key].flatMap(rows=>
   rows.length<=22?[rows]:[rows.slice(0,17),rows.slice(17)]);
  return data;
 }
 // Freeze the received references independently of the editable simulator state.
 function summary(r){
  return [r.flight,r.route,'RWY '+r.runways,'ALTN '+r.alt,r.level,r.wind,r.surface].join(' · ');
 }
 function references(f){
  const o=f.ofp,w=f.plan;
  return {issued:Date.now(),flight:f.no+' / '+f.reg,route:f.dep+' → '+f.arr,
   runways:w.departure+' / '+w.arrival,alt:o.alt,level:'FL'+o.fl,
   tow:f.loadsheet.tow,wind:windCode(f,''),surface:weatherCard.cond};
 }
 function comparisons(f){
  const o=f.ofp,l=f.loadsheet,w=f.plan,F=o.fuel,r=f.packet.release||references(f);
  return {
   ASSIGN:[['Assignment · Flight / Reg',f.no+' / '+f.reg,'Dispatch',r.flight],
           ['Assignment · Route',f.dep+' → '+f.arr,'Dispatch',r.route]],
   OFP:[['OFP · RWY',w.departure+' / '+w.arrival,'Dispatch',r.runways],
        ['OFP · ALTN',o.alt,'Dispatch',r.alt],['OFP · Cruise','FL'+o.fl,'Dispatch',r.level]],
   FUEL:[['Fuel · Block',F.block,'OFP',o.block],['Fuel · Block',F.block,'Loadsheet · Ramp fuel',l.fuel],
         ['Block − Taxi',F.block-F.taxi,'Fuel · Takeoff',F.tof]],
   LOAD:[['Loadsheet · ZFW',l.zfw,'OEW + Payload',AC.OEW+o.payload],
         ['Loadsheet · TOW',l.tow,'ZFW + Takeoff fuel',l.zfw+F.tof],
         ['Loadsheet · TOW',l.tow,'Load control message',r.tow]],
   WX:[['WX · Wind',windCode(f,''),'Dispatch',r.wind],['WX · Surface',weatherCard.cond,'Dispatch',r.surface],
       ['WX · NOTAM','Unavailable','NOTAMs','Unavailable']]
  };
 }
 function reviewed(f,k){
  return f.disp.seen[k]===f.packet.rev&&comparisons(f)[k].every(([,a,,b])=>a===b);
 }
 function crossView(f,k){
  const rows=comparisons(f)[k];
  return `<section class="cross"><h4>مطابقة المستندات · Cross-check</h4>
   <p>قارن المصدرين. عند وجود فرق اختر السطر المختلف لإبلاغ العمليات. الأوزان بالكيلوغرام.</p>
   ${rows.map(([name,a,ref,b],i)=>`<button dir="ltr" onclick="Bag.check(${i})"><span>${name}<b>${esc(a)}</b></span><span>${ref}<b>${esc(b)}</b></span><small>إبلاغ عن اختلاف</small></button>`).join('')}
   <p id="reviewError" class="bad" role="alert"></p>
   <button class="primary" onclick="Bag.check()">${k==='WX'?'المصادر متوافقة والنشرات غير متاحة':'المصادر متطابقة'}</button></section>`;
 }

 const extras=['NOTAM','TECH'];
 const binding=(f,type)=>({type,flight:f.no,registration:f.reg,departure:f.dep,destination:f.arr,alternate:f.ofp.alt,revision:f.packet.rev});
 function validExtra(f,type,r){
  return extras.includes(type)&&r&&Object.entries(binding(f,type)).every(([k,v])=>r[k]===v)&&
   ['source','issuedUTC','text'].every(k=>typeof r[k]==='string'&&r[k].trim()&&r[k].length<=8000)&&
   /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(r.issuedUTC)&&Number.isFinite(Date.parse(r.issuedUTC))&&
   new Date(r.issuedUTC).toISOString()===r.issuedUTC.replace('Z','.000Z')&&['REVIEW','HOLD'].includes(r.status);
 }
 const pending=f=>extras.filter(k=>f.packet.extra?.[k]&&(!validExtra(f,k,f.packet.extra[k])||f.packet.extra[k].checked!==true||f.packet.extra[k].status==='HOLD'));
 const editable=f=>f.packet.received&&!locked(f)&&f.disp.status!=='accepted';
 async function supplement(type,file){
  const f=f0(),rev=f.packet.rev;
  if(!file||!editable(f))return;
  let r;
  try{if(file.size<=40000)r=JSON.parse(await file.text())}catch{}
  if(f0()!==f||f.packet.rev!==rev||!editable(f))return;
  if(!validExtra(f,type,r))return note('تحقق من المصدر والتاريخ والمراجعة والتسجيل والمطارات وحالة القيد.');
  const {source,issuedUTC,text,status}=r;
  f.packet.extra??={};
  f.packet.extra[type]={...binding(f,type),source,issuedUTC,text,status,checked:false};
  send(f,titles[type],status+' • '+issuedUTC,type);
  saveF(f);open(type);
 }
 function reviewExtra(type){
  const f=f0(),r=f.packet.extra?.[type];
  if(!editable(f)||!validExtra(f,type,r)||r.status!=='REVIEW')return;
  r.checked=true;saveF(f);open(type);
 }
 function extraPanel(f,k){
  const r=f.packet.extra?.[k];
  const sample={...binding(f,k),source:'',issuedUTC:'',text:'',status:'REVIEW'};
  return `<p>${k==='TECH'?'طابق تسجيل الطائرة مع التكليف وراجع ملاحظات الصيانة وقيود MEL/CDL مع العمليات.':'راجع المطارات والمدارج وفترة سريان النشرة مقابل وقت الرحلة.'} الملف لا يثبت صلاحية الطائرة أو خلو المسار من القيود.</p>
   ${r?`<section class="letter" dir="ltr" style="overflow-wrap:anywhere"><b>SIM • ${esc(r.source)} · REV ${esc(r.revision)}</b><p>${esc(r.issuedUTC)} · ${esc(r.status)}</p><div dir="auto" style="white-space:pre-wrap">${esc(r.text)}</div></section>
   ${r.revision!==f.packet.rev?'أعد الاستيراد للمراجعة الحالية':r.status==='HOLD'?'الاعتماد معلّق حتى استلام ملحق مصحح من المصدر':r.checked?'✓ تمت المراجعة':`<button onclick="Bag.reviewExtra('${k}')">راجعت القيود وتوافقها مع التكليف</button>`}`:'لا توجد بيانات مستوردة.'}
   ${editable(f)?`<p>ملف JSON تدريبي مأذون قبل الاعتماد. التوقيت بصيغة YYYY-MM-DDTHH:mm:ssZ. استخدم HOLD لأي قيد غير محلول. لا يتحقق التطبيق من صحة المصدر أو السريان.</p><input type="file" id="extraFile" accept=".json" onchange="Bag.supplement('${k}',this.files[0])"><pre dir="ltr" style="white-space:pre-wrap">${esc(JSON.stringify(sample,null,2))}</pre>`:''}`;
 }
 function issues(f){
  const i={...weatherCard,wdir:String(f.plan.direction),wspd:String(f.plan.wind),rwyDes:f.plan.departure,
   rwyLen:String(Air.runwayLength(f)),tow:String(f.loadsheet.tow)};
  return [...(FaultLab.held(f)?['MAINT HOLD']:[]),...pending(f).map(k=>titles[k]+' • REVIEW / HOLD'),...f.loadsheet.violations,...efbValidate(f,i)];
 }
 function ready(f){
  return f.packet.received&&docs.every(k=>reviewed(f,k))&&!issues(f).length&&validDerived(f);
 }
 function check(index){
  const f=f0(),k=UI.dispTab,b=f.packet;
  if(!docs.includes(k)||!b.received||locked(f)||reviewed(f,k))return;
  const rows=comparisons(f)[k],box=document.querySelector('#reviewError');
  if(index!==undefined){
   const row=rows[index];
   if(!row||row[1]===row[3]){
    box.textContent=exam(f)?'راجع المقارنة.':'القيمتان في هذا السطر متساويتان. راجع بقية المستند.';return;
   }
   if(!validDerived(f)){box.textContent='بيانات الحساب غير متسقة، تعذر إعادة الإصدار.';return}
   send(f,'Discrepancy report',row[0]+' / '+row[1]+' vs '+row[3],k);
   b.rev++;b.release=references(f);b.draft={};
   invalidate(f.disp,DT);
   send(f,'OFP Revision',summary(b.release),'OFP');
   send(f,'Updated Loadsheet','TOW '+f.loadsheet.tow+' KG','LOAD');
   saveF(f);return open('MAIL');
  }
  if(rows.some(([,a,,b])=>a!==b)){
   box.textContent=exam(f)?'لم تكتمل المطابقة.':'يوجد تعارض. اختر سطر الاختلاف لإرسال طلب تصحيح.';return;
  }
  f.disp.seen[k]=b.rev;saveF(f);open(docs.find(x=>!reviewed(f,x))||'RELEASE');
 }

 function accept(){
  const f=f0();
  if(locked(f)||!ready(f))return note('راجع المستندات الخمسة وحدود الحمولة أولاً.');
  if(f.disp.status==='accepted')return;
  f.disp.status='accepted';f.disp.reason='';
  if(!f.missionStep){Training.finish(f);f.missionStep=1;f.checks.confirmed_0=true;Training.begin(f)}
  send(f,'Operational Message',f.no+' / RELEASE ACCEPTED / '+f.ofp.block+' KG','RELEASE');
  saveF(f);if(f.missionStep===1)StageRetry.capture(f);open('RELEASE');
 }
 function revise(){
  const f=f0(),b=f.packet;
  if(locked(f)||!b.received)return;
  const el=id=>document.getElementById(id).value;
  const departure=el('bagDep'),arrival=el('bagArr');
  const alt=el('bagAlt'),extra=+el('extra'),direction=+el('dir'),wind=+el('kt');
  const fail=msg=>document.getElementById('requestError').textContent=msg;
  if(['extra','dir','kt'].some(id=>!/^\d+$/.test(el(id)))||extra>FUEL_CAP||direction>360||wind>30||alt&&!altChoices(f).includes(alt))return fail('تحقق من الوقود والرياح والبديل ضمن حدود التمرين.');
  const previous=snapshot(f);
  const trial=structuredClone(f);
  if(!/^\d+$/.test(el('revPax'))||!/^\d+$/.test(el('revCargo'))||+el('revPax')>AC.MAX_PAX||+el('revCargo')>10000)return fail('تحقق من أعداد الركاب والشحن.');
  trial.pax=+el('revPax');trial.cargo=+el('revCargo');
  trial.disp.extra=extra;
  if(alt)trial.alternate=alt;else delete trial.alternate;
  Object.assign(trial.plan,{direction,wind,departure,arrival});
  if(!Air.valid(trial))return fail('تعذّر التحقق من الخطة.');
  computeOFP(trial);
  if(!trial.loadsheet.ok)return fail(trial.loadsheet.violations.join(' • '));
  const center=f.plan.wxModel?+el('centerOrder'):0;
  if(f.plan.wxModel&&(!/^\d+$/.test(el('centerOrder'))||center>trial.ofp.block||center!==(f.centerOrder||0)&&(f.groundBurn||f.sys.apuRun||f.sys.starts)))return fail('راجع كمية الخزان الأوسط. التعديل قبل التشغيل فقط.');
  if(center===(f.centerOrder||0)&&trial.pax===f.pax&&trial.cargo===f.cargo&&departure===f.plan.departure&&arrival===f.plan.arrival&&extra===f.disp.extra&&alt===(f.alternate||'')&&direction===f.plan.direction&&wind===f.plan.wind){
   send(f,'Operational Message','Rechecked / '+f.no+' / no change / TOW '+f.loadsheet.tow+' KG','LOAD');
   saveF(f);return open('MAIL');
  }
  const wx=direction!==f.plan.direction||wind!==f.plan.wind,old=f.ofp.block;
  if(alt)f.alternate=alt;else delete f.alternate;
  if(center!==(f.centerOrder||0)){
   f.centerOrder=center;
   f.sys.distribution={center,delta:0,emptyL:center===trial.ofp.block,emptyR:center===trial.ofp.block};
  }
  if(arrival!==f.plan.arrival){delete f.fmc.v.arrivalRwy;delete f.fmc.p.arrivalRwy}
  delete f.fmc.refMod;delete f.fmc.refAct;delete f.fmc.refPage;
  if(departure!==f.plan.departure&&f.fmc.dep)f.fmc.dep=false;
  f.pax=trial.pax;f.cargo=trial.cargo;f.plan=trial.plan;f.disp.extra=extra;f.ofp=trial.ofp;f.loadsheet=trial.loadsheet;
  invalidateFlight(f);resetEfbTrust(f);invalidate(f.disp,DT);
  if(['load','cabin','dispatch'].includes(f.company?.role)){
   logCrew(f,'REVISION','Expired '+f.company.role+' REV '+b.rev);
   delete f.company;
  }
  b.rev++;b.draft={};b.release=references(f);
  send(f,'OFP Revision',summary(b.release),'OFP');
  send(f,'Updated Loadsheet','TOW '+f.loadsheet.tow+' KG','LOAD');
  send(f,'Fuel Amendment',`BLOCK ${old} -> ${f.ofp.block} KG`,'FUEL');
  const changes=Object.entries(snapshot(f)).filter(([k,v])=>previous[k]!==v);
  if(changes.length)send(f,'Revision changes',changes.map(([k,v])=>k+' '+previous[k]+' → '+v).join(' · '),'DOCS');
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
  return `<div class="bagbar" dir="ltr">
  <button onclick="Bag.page(-1)" ${!i?'disabled':''}>‹</button>${i+1}/${sheets.length}<button onclick="Bag.page(1)" ${i===sheets.length-1?'disabled':''}>›</button>
  <button onclick="Bag.zoom(-1)">−</button>${Math.round(zoom*100)}%<button onclick="Bag.zoom(1)">+</button>
  <button onclick="Bag.downloadDoc()">↓ PDF</button></div>
  <div class="paperport" dir="ltr"><article style="zoom:${zoom}"><small>VIRTUAL AIRWAYS / REV ${f.packet.rev} · ${({FUEL:'Fueling Team',LOAD:'Load Control',ASSIGN:'Ground Ops / Dispatch'})[k]||'Dispatch'} · ${stamp(f.packet.release.issued)} · ${reviewed(f,k)?'VERIFIED':'REVIEW'}</small>
  <h3>${titles[k]}</h3><strong>${f.no} · ${f.reg}</strong>
  ${sheets[i].map(([a,b])=>b===''?`<h4>${a}</h4>`:`<div><span>${a}</span><b>${esc(b)}</b></div>`).join('')}
  <footer>TRAINING ONLY · ${i+1} / ${sheets.length}</footer></article></div>
  ${k==='OFP'?alternateReason(f):''}
  ${k==='WX'?'غياب النشرات لا يعني عدم وجود قيود. معلومات الطقس افتراضية فقط.':''}
  ${exam(f)||task(f).page===k&&(f.missionStep||0)===0?'':`<p>${help[k]}</p>`}
  ${reviewed(f,k)?'✓ تمت المطابقة':locked(f)?'':crossView(f,k)}
  ${k==='WX'?weatherView(f):''}`;
 }
 function page(d){UI.sheet=Math.max(0,(UI.sheet||0)+d);render()}
 function zoom(d){UI.mag=Air.clamp((UI.mag||1)+d*.25,.75,2.5);render()}
 function runwayOptions(f,code,key){
  return Air.ranked(code,stationWind(f,code)).map(r=>`<option value="${r.name}" ${r.name===f.plan[key]?'selected':''}>${r.name} · ${r.heading}°T · ${r.length} m</option>`).join('');
 }
 // Local user-supplied evidence. Never promotes imported values to active guidance.
 const schemas={
  AIRPORT:{units:'DEG/FT',latitude:[-90,90],longitude:[-180,180],elevation:[-2000,30000]},
  RUNWAY:{units:'DEG/M',trueHeading:[0,360],length:[1,20000],tora:[1,20000],toda:[1,30000],asda:[1,30000],lda:[1,20000]},
  APPROACH:{units:'DEG/MHZ',latitude:[-90,90],longitude:[-180,180],courseTrue:[0,360],glideAngle:[0.1,10],frequency:[108,112]},
  BALANCE:{units:'KG/%MAC',zfw:[1,100000],tow:[1,100000],cg:[0,100]},
  PROFILE:{units:'KG',mtow:[1,100000],mlw:[1,100000],mzfw:[1,100000]}
 };
 function sourceKey(f,k){
  const meta={type:k,units:schemas[k].units,flight:f.no,registration:f.reg,revision:f.packet.rev};
  if(['AIRPORT','RUNWAY','APPROACH'].includes(k))meta.airport=f.arr;
  if(['RUNWAY','APPROACH'].includes(k))meta.runway=f.plan.arrival;
  return meta;
 }
 function checkSource(f,k,r){
  if(!Object.hasOwn(schemas,k)||!r||!['source','edition','from','until'].every(x=>typeof r[x]==='string'&&r[x].trim()&&r[x].length<=120))return 'METADATA';
  if(!Object.entries(sourceKey(f,k)).every(([x,v])=>r[x]===v))return 'FLIGHT / UNITS';
  const date=x=>/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
  if(!date(r.from)||!date(r.until)||r.from>=r.until)return 'DATES';
  for(const [x,range] of Object.entries(schemas[k])){
   if(x!=='units'&&(!Number.isFinite(r[x])||r[x]<range[0]||r[x]>range[1]))return 'FIELD '+x;
  }
  if(k==='RUNWAY'&&(r.tora>r.length||r.lda>r.length||r.toda<r.tora||r.asda<r.tora))return 'DISTANCES';
  if(k==='BALANCE'&&(r.zfw!==f.loadsheet.zfw||r.tow!==f.loadsheet.tow))return 'WEIGHT';
  if(k==='PROFILE'&&(r.mzfw>r.mlw||r.mlw>r.mtow||f.loadsheet.tow>r.mtow||f.loadsheet.zfw>r.mzfw||f.loadsheet.ldw>r.mlw))return 'LIMITS';
  if(Date.now()<Date.parse(r.from)||Date.now()>=Date.parse(r.until))return 'OUT OF DATE';
  return '';
 }
 // Syrian GACA A0164/25, OSAP AD 2.2. Keep legacy flight and FMC IDs intact.
 function declaredKey(f,arrival=false){
  const airport=arrival?f.arr:f.dep,sim=arrival?f.plan.arrival:f.plan.departure;
  const published=airport==='OSAP'&&(sim==='09'?'09R':sim==='27'?'27L':null);
  return {type:arrival?'ARRIVAL_LDA':'DECLARED',units:'M',flight:f.no,registration:f.reg,
   revision:f.packet.rev,airport,runway:published||sim,...(published?{simRunway:sim}:{})};
 }
 function runwayNote(f,arrival=false){
  const k=declaredKey(f,arrival);
  return k.simRunway?`<p dir="ltr">OSAP · SIM ${k.simRunway} → AIP ${k.runway} · A0164/25 · ID ONLY</p>`:'';
 }
 function spanIssue(f,lda,arrival){
  const end=Air.end(f,arrival),span=Air.landingSpan(f,arrival);
  if(!Number.isFinite(lda)||lda<=span)return '';
  return 'LDA BEYOND SIM THRESHOLD SPAN · '+lda+' M > ('+end.length+' − '+end.displaced+') M · EXCESS '+Number((lda-span).toFixed(6))+' M';
 }
 function declaredIssue(f,r,arrival=false){
  if(!r||!Object.entries(declaredKey(f,arrival)).every(([k,v])=>r[k]===v))return 'FLIGHT / RUNWAY / REV / UNITS';
  if(r.simRunway!==declaredKey(f,arrival).simRunway)return 'SIM RUNWAY';
  if(!['source','edition','section'].every(x=>typeof r[x]==='string'&&r[x].trim()&&r[x].length<=120))return 'METADATA';
  const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
  if(!date(r.from)||!date(r.until)||r.from>=r.until)return 'DATES';
  const valid=t=>Date.parse(r.from)<=t&&t<Date.parse(r.until);
  if(!valid(Date.now())||f.office&&!valid(Date.parse(f.office.date+'T00:00Z')+f.office.minutes*60000))return 'OUT OF DATE';
  if(arrival){
   if(f.office&&!valid(Date.parse(f.office.date+'T00:00Z')+(f.office.minutes+f.ofp.ete)*60000))return 'OUT OF DATE AT ETA';
   if(!Number.isFinite(r.length)||r.length!==Air.end(f,true).length)return 'GEOMETRY CONFLICT · '+(Number.isFinite(r.length)?r.length:'?')+' M / SIM '+Air.end(f,arrival).length+' M';
   if(r.lda!=='NOT USED'&&!(Number.isFinite(r.lda)&&r.lda>0&&r.lda<=r.length))return 'LDA';
   return spanIssue(f,r.lda,true);
  }
  if(!Array.isArray(r.entries)||!r.entries.length||r.entries.length>64)return 'ENTRIES';
  const full=r.entries.find(x=>x?.entry==='FULL'),seen=new Set();
  if(!full||full.lda!=='NOT USED'&&!(full.lda>0&&Number.isFinite(full.lda)&&full.lda<=r.length))return 'FULL / LDA';
  if(!Number.isFinite(r.length)||r.length!==Air.end(f,false).length)return 'GEOMETRY CONFLICT · '+(Number.isFinite(r.length)?r.length:'?')+' M / SIM '+Air.end(f,arrival).length+' M';
  const conflict=spanIssue(f,full.lda,false);
  if(conflict)return conflict;
  for(const x of r.entries){
   if(typeof x?.entry!=='string'||!/^[A-Z0-9]{1,12}$/.test(x.entry)||seen.has(x.entry))return 'ENTRY';
   seen.add(x.entry);
   if(x!==full&&x.lda!=null)return 'INTERSECTION LDA';
   const unavailable=['tora','toda','asda'].every(k=>x[k]==='NOT USED');
   if(unavailable)continue;
   if(full.tora==='NOT USED')return 'DEPARTURE NOT USED';
   if(!['tora','toda','asda'].every(k=>Number.isFinite(x[k])&&x[k]>0&&x[k]<=full[k]&&x[k]<=30000)||
      x.tora>Math.min(x.toda,x.asda,r.length))return 'DISTANCES';
  }
  return '';
 }
 function arrivalDistance(f){
  const r=f.packet?.arrivalLda;
  if(!r)return '';
  const why=declaredIssue(f,r,true);
  if(why)return '<p data-arrival-lda>LDA · CHECK · '+why+'</p>';
  const report=f.landing?.report;
  const mismatch=report&&report.lda!==r.lda;
  return `<section data-arrival-lda dir="ltr" style="overflow-wrap:anywhere">REFERENCE ONLY · ${esc(r.airport)} ${esc(r.runway)} · LDA ${r.lda==='NOT USED'?'NOT USED':r.lda+' M'}
   ${mismatch?' · CHECK LDG REPORT':''}<br>${esc(r.source)} · ${esc(r.edition)} · ${esc(r.section)} · ${r.from} ≤ UTC &lt; ${r.until}<br><span dir="rtl">تغيير المرجع يتطلب مراجعة تقرير الهبوط مجدداً. التعارض أو انتهاء الصلاحية يمنع اعتماد التقرير.</span></section>`;
 }
 function declaredView(f){
  const r=f.packet?.declared;
  if(!r)return '';
  const why=declaredIssue(f,r);
  if(why)return '<p data-declared>DECLARED · CHECK · '+why+'</p>';
  return `<section data-declared dir="ltr" style="overflow-wrap:anywhere"><b>REFERENCE ONLY · ${esc(r.airport)} ${esc(r.runway)} · M</b>
   <p>${esc(r.source)} · ${esc(r.edition)} · ${esc(r.section)} · ${r.from} ≤ UTC &lt; ${r.until}</p>
   ${r.entries.map(x=>`<div>${x.entry} · TORA ${x.tora} · TODA ${x.toda} · ASDA ${x.asda} · LDA ${x.lda??'—'}</div>`).join('')}
   <p dir="rtl">للمقارنة فقط. لا تثبت إتاحة التقاطع ولا تغيّر حسابات الأداء التدريبية.</p></section>`;
 }
 // Compare only validated declaration fields. JSON and entry order are immaterial.
 function declarationIdentity(r){
  if(!r)return '';
  const entries=Array.isArray(r.entries)?r.entries.map(x=>[x?.entry,x?.tora,x?.toda,x?.asda,x?.lda])
   .sort((a,b)=>String(a[0]).localeCompare(String(b[0]))):null;
  return JSON.stringify([r.type,r.units,r.flight,r.registration,r.revision,r.airport,r.runway,r.simRunway,
   r.source,r.edition,r.section,r.from,r.until,r.length,r.lda,entries]);
 }
 async function addSource(el){
  const f=f0(),file=el.files[0],rev=f.packet.rev;
  if(!file)return;
  let r;
  try{if(file.size<=10000)r=JSON.parse(await file.text())}catch{}
  if(f!==f0()||rev!==f.packet.rev)return;
  if(r?.type==='DECLARED'||r?.type==='ARRIVAL_LDA'){
   const arrival=r.type==='ARRIVAL_LDA',problem=declaredIssue(f,r,arrival);
   if(problem){el.value='';return note('DECLARED · '+problem)}
   const old=arrival?f.packet.arrivalLda:f.packet.declared;
   if(declarationIdentity(old)===declarationIdentity(r)){el.value='';return open('DATA')}
   if(!arrival){
    const d=f.motion;
    if(d?.air||d?.gs||d?.runwayMetres||d?.takeoffPower||(f.missionStep||0)>=9){
     el.value='';return note('DECLARED • GROUND STOP BEFORE ROLL REQUIRED');
    }
    if(f.efb)delete f.efb.acceptedSig;
    f.efbDone=false;
    if(f.fmc){
     clearSpeedEntries(f);
     f.fmc.to=f.fmc.n1=false;
     delete f.fmc.heightReview;
    }
   }else if(f.landing?.report)f.landing.accepted=false;
   f.packet[arrival?'arrivalLda':'declared']=r;saveF(f);return open('DATA');
  }
  const why=checkSource(f,r?.type,r);
  if(why){el.value='';return note('ملف غير متوافق • '+why)}
  f.packet.sources??={};f.packet.sources[r.type]=r;
  saveF(f);open('DATA');
 }
 function sources(f){
  const b=f.packet,plan=f.referencePlan;
  const item=(title,info)=>`<article class="letter" dir="ltr" style="overflow-wrap:anywhere"><strong>${esc(title)}</strong><p>${esc(info)}</p></article>`;
  const evidence=[['OFP',plan&&(plan.officeARP?'Dispatch ARP SIM · ':'SimBrief · ')+plan.cycle+' · '+plan.units+(plan.rev===b.rev?' · REV MATCH':' · STALE')],
   ['TO',f.efb?.external&&f.efb.external.source+' · KG/M/KT · '+(perfValid(f,f.efb.external)?'MATCH':'CHECK')],
   ['LDG',f.landing?.report&&f.landing.report.source+' · KG/M/KT · '+(Arrival.valid(f,f.landing.report)?'MATCH':'CHECK')],
   ...extras.map(k=>[k,b.extra?.[k]&&b.extra[k].source+' · '+b.extra[k].issuedUTC+' · '+(pending(f).includes(k)?'CHECK':'REVIEWED')])];
  return `<p>مراجع محلية للمقارنة فقط. لا يتحقق المحاكي من الترخيص أو أصالة المصدر. لا يُنسخ شيء إلى FMC أو أوضاع التوجيه. ملفات المطار والمدرج والاقتراب تخص الوصول. التواريخ UTC بصيغة YYYY-MM-DD حتى بداية يوم الانتهاء.</p>
   <input id="sourceFile" type="file" accept=".json" onchange="Bag.addSource(this)">
   ${Object.keys(schemas).map(k=>{
    const r=b.sources?.[k],example={...sourceKey(f,k),source:'',edition:'',from:'',until:''};
    for(const field of Object.keys(schemas[k]))if(field!=='units')example[field]=null;
    return `<details dir="ltr"><summary>${k} · ${r?esc(checkSource(f,k,r)||'MATCH · REFERENCE ONLY'):'JSON TEMPLATE'}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(r||example,null,2))}</pre></details>`;
   }).join('')}
   ${runwayNote(f)}
   ${declaredView(f)}
   <details dir="ltr"><summary>DECLARED · Departure · JSON</summary>
   <p dir="rtl">عند منع الإقلاع صراحة في المرجع استخدم NOT USED في TORA وTODA وASDA معاً. لا تستخدمها للبيانات المجهولة. منع FULL يستبعد كل التقاطعات.</p><pre id="declaredTemplate" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify({...declaredKey(f),source:'',edition:'',section:'',from:'',until:'',length:Air.end(f,false).length,entries:[{entry:'FULL',tora:null,toda:null,asda:null,lda:null},{entry:'A1',tora:null,toda:null,asda:null}]},null,2))}</pre></details>
   ${runwayNote(f,true)}
   ${arrivalDistance(f)}
   <details dir="ltr"><summary>ARRIVAL_LDA · M or NOT USED · JSON</summary><pre id="arrivalLdaTemplate" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify({...declaredKey(f,true),source:'',edition:'',section:'',from:'',until:'',length:Air.end(f,true).length,lda:null},null,2))}</pre></details>
   ${evidence.map(([k,v])=>btn(k)+item(titles[k],v||'NO FILE')).join('')}
   ${btn('WX')}${(b.reports||[]).map(r=>item(r.station+' '+r.type,[stamp(r.time),weatherStatus(r,Date.now()),forecastWindow(f,r),r.raw].filter(Boolean).join(' · '))).join('')}`;
 }
 function panel(f,k){
  const b=f.packet,l=f.loadsheet;
  const links=keys=>`<div class="tiles" dir="ltr">${keys.map(id=>btn(id,`<small>${docs.includes(id)?reviewed(f,id)?'✓ VERIFIED':'REVIEW':id==='LDG'?(Arrival.active(f)?'REVIEWED':'IMPORT'):extras.includes(id)?(pending(f).includes(id)?'REVIEW / HOLD':b.extra?.[id]?'REVIEWED':'IMPORT'):id==='CHART'?'DATA UNAVAILABLE':'TRAINING'}</small>${titles[id]}`)).join('')}</div>`;
  if(k==='OPS')return operationsDesk(f);
  if(k==='MAIL')return Company.view(f)+(!b.received?btn('HOME','استلام الملف'):'')+b.mail.map(m=>`<section class="letter" dir="ltr"><small>REV ${m.rev} · ${new Date(m.time).toISOString().slice(0,16)}Z</small><h4>${esc(m.title)}</h4>${esc(m.body)} ${b.received&&m.rev===b.rev?btn(m.key,'Open ›'):''}</section>`).join('');
  if(!b.received)return `<h3>ملف الرحلة جاهز للاستلام</h3><p>أرسلت العمليات الافتراضية التكليف وخطة التشغيل وبيان الحمولة والوقود ونشرة التمرين.</p><button class="primary" onclick="Bag.receive()">استلام المستندات</button>`;
  if(k==='DATA')return sources(f);
  if(k==='SCENARIO')return scenarioCard();
  if(docs.includes(k))return reader(f,k)+(k==='OFP'?`<button class="primary" onclick="Ops.flightMap()">Flight Planning Map</button><div id="flightMap"></div>`+refPlanView(f):'');
  if(k==='TO')return shortcuts(f)+efbView(f);
  if(k==='DOCS')return links(docs)+'<button onclick="Bag.downloadDoc()">↓ كامل الملف PDF</button>';
  if(k==='EDIT'){
   if(locked(f))return 'انتهت فترة التعديل.';
   return `<p>اطلب من العمليات إعادة الحساب. أدخل إجمالي الوقود الإضافي المطلوب بالكيلوغرام. تغيير رياح التمرين لا يغيّر المدرج المختار. راجع ملاءمته مجدداً.</p>
   <div class="fields" dir="ltr"><label>Request LMC · PAX<input type="number" min="0" id="revPax" value="${f.pax}"></label><label>Request LMC · Cargo KG<input type="number" min="0" id="revCargo" value="${f.cargo}"></label><label>Extra KG<input type="number" id="extra" min="0" value="${f.disp.extra}"></label>
   ${f.plan.wxModel?`<label>Fuel order · SIM Center KG<input type="number" min="0" id="centerOrder" value="${f.centerOrder||0}"></label>`:''}
   <label>Alternate<select id="bagAlt"><option value="">AUTO</option>${altChoices(f).map(c=>`<option ${f.alternate===c?'selected':''} value="${c}">${c} · ${altDistance(f.arr,c,true)} NM</option>`).join('')}</select></label>
   <label>DEP RWY<select id="bagDep">${runwayOptions(f,f.dep,'departure')}</select></label>
   <label>ARR RWY<select id="bagArr">${runwayOptions(f,f.arr,'arrival')}</select></label>
   <label>Wind °T (0–360)<input type="number" id="dir" value="${f.plan.direction}"></label>
   <label>Wind KT (0–30)<input type="number" id="kt" value="${f.plan.wind}"></label></div>
   <p id="requestError" role="alert" class="bad"></p><button class="primary" onclick="Bag.revise()">إرسال طلب إعادة التخطيط</button>`;
  }
  if(k==='RELEASE'){
   if(f.disp.status==='accepted')return `<h3>✓ اعتُمدت خطة التمرين</h3><p>لم تُنقل أي بيانات إلى أجهزة الطائرة. ابدأ تجهيز القمرة وفق قائمة المرحلة.</p>${btn('LIST')}`;
   return `${links([...docs,...pending(f)])}<p class="bad">${issues(f).map(esc).join(' • ')}</p>
    <p>عند وجود مخالفة، اطلب تعديل الخطة ثم راجع الإصدار الجديد. الاعتماد داخل حدود النموذج فقط. لا تتوفر نشرات تشغيلية حية أو تحقق من صلاحية المدرج.</p>
    <button class="primary" onclick="Bag.accept()" ${ready(f)?'':'disabled'}>اعتماد خطة التمرين</button>
    <button onclick="dispAct('reject')">رفض الخطة</button>`;
  }
  if(extras.includes(k))return extraPanel(f,k);
  if(k==='CHART')return `لا تتوفر خرائط AIP أو إجراءات منشورة. المتاح أطوال هندسية من OurAirports فقط.<p dir="ltr">${f.dep} RWY ${f.plan.departure} · ${Air.runwayLength(f)} m<br>${f.arr} RWY ${f.plan.arrival} · ${Air.end(f).length} m</p>`;
  if(k==='LDG')return Arrival.view(f);
  return links([...docs,'DATA','SCENARIO','TECH','NOTAM','CHART','TO','LDG','DOCS','LIST','RELEASE']);
 }
 function view(f,k){
  const b=f.packet;
  if(!Object.hasOwn(titles,k))k='HOME';
  return `<section class="bag"><div class="bagbar" dir="ltr">${btn('HOME','▦ EFB')} ${btn('OPS','Operations Center')} ${btn('MAIL','Inbox · '+b.mail.length)}<button onclick="FlightDeck.open('home')">Cockpit</button></div>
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
  if(k)return t(k,'.cross button',help[k]);
  if(pending(f).length)return t(pending(f)[0],'.letter','راجع الملحق أو اطلب نسخة مصححة من المصدر عند وجود قيد.');
  return t('RELEASE',!issues(f).length?'[onclick="Bag.accept()"]':'[data-app="EDIT"]','قارن رقم الإصدار وحدود الوزن قبل القبول أو اطلب تصحيحاً من العمليات.');
 }
 function reference(k){
  const f=f0();
  if(!f?.packet?.received||!docs.includes(k))return;
  const sheets=pages(f)[k],dialog=document.createElement('dialog');
  dialog.className='bag ref';dialog.dir='rtl';
  dialog.innerHTML=`<form method="dialog"><button autofocus>إغلاق والعودة</button> ${titles[k]} · REV ${f.packet.rev}</form>
    ${sheets.map(rows=>`<article dir="ltr"><b>${f.no} · ${f.reg}</b>${rows.map(([a,b])=>b===''?`<h4>${a}</h4>`:`<div><span>${a}</span><b>${esc(b)}</b></div>`).join('')}</article>`).join('')}`;
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
 function shortcuts(f){
  return f.packet?.received?`<div class="refKeys" dir="ltr">${['OFP','LOAD','WX'].map(k=>`<button class="btn" onclick="Bag.reference('${k}')">${k==='LOAD'?'Loadsheet':k}</button>`).join('')}</div>`:'';
 }
 const stamp=ms=>new Date(ms).toISOString().slice(0,16).replace('T',' ')+' UTC';
 // D+n callsign slots have no calendar anchor. Destination ETA is not alternate ETA.
 function forecastWindow(f,r){
  if(r.type!=='TAF')return '';
  const departure=r.station===f.dep;
  if(!departure&&r.station!==f.arr)return 'ALTERNATE ETA UNKNOWN';
  const label=departure?'STD':'ETA';
  if(!f.office)return label+' DATE UNKNOWN';
  const t=Date.parse(f.office.date+'T00:00Z')+(f.office.minutes+(departure?0:f.ofp.ete))*60000;
  if(!Number.isFinite(t))return label+' UNKNOWN';
  const state=t<r.time?'ISSUED AFTER':t<r.start||t>=r.end?'OUTSIDE PERIOD AT':'PERIOD COVERS';
  return state+' '+label+' '+stamp(t);
 }
 function weatherStatus(r,now){
  if(r.time>now)return 'FUTURE ISSUE';
  if(r.type==='METAR')return 'AGE '+Math.floor((now-r.time)/60000)+' MIN · OBSERVATION ONLY';
  if(now>=r.end)return 'EXPIRED';
  return now<r.start?'BEFORE FORECAST PERIOD':'IN FORECAST PERIOD';
 }
 function weatherView(f){
  const stations=[f.dep,f.arr,f.ofp.alt],ids=stations.join(',');
  const links=['metar','taf'].map(type=>`<a target="_blank" rel="noopener noreferrer" href="https://aviationweather.gov/api/data/${type}?ids=${ids}&format=json">NOAA ${type.toUpperCase()} ↗</a>`).join(' · ');
  const reports=(f.packet.reports||[]).filter(r=>stations.includes(r.station));
  return `<section class="weather"><b>المصدر التشغيلي للتمرين · بيانات افتراضية</b>
   <div dir="ltr">${stamp(f.packet.release?.issued||f.createdAt||f.packet.mail.at(-1).time)} · SIM WX · ${windCode(f,'')}</div>
   <p dir="ltr">${stations.map(c=>c+' '+windLabel(f,c)).join(' · ')} · ${f.plan.wxModel?'STATION SIM':'LEGACY UNIFORM SIM'}</p>
   <p>تعمل البطاقة دون اتصال. النشرات الخارجية للمقارنة فقط ولا تغيّر الرياح أو إعدادات الأداء.</p>
   <div dir="ltr">${links}</div>
   <p>احفظ استجابة JSON من مركز طقس الطيران الأمريكي ثم اختر الملف هنا. الملفات المستوردة غير مصادق عليها ولا تُحدّث تلقائياً.</p>
   <input aria-label="NOAA JSON" type="file" accept=".json,application/json" multiple onchange="Bag.importWx(this)">
   <div id="wxError" class="bad" role="alert"></div>
   ${reports.map(r=>`<section class="letter" dir="ltr"><b>${esc(r.station)} · ${esc(r.type)} · Imported JSON</b>
    <div>${r.type==='TAF'?'Issued':'Observed'} ${stamp(r.time)}</div>
    ${r.end?`<div>Valid ${stamp(r.start)} – ${stamp(r.end)} </div>`:''}
    <div data-wx-status>${weatherStatus(r,Date.now())}</div>
    ${r.type==='TAF'?`<div data-wx-window>${forecastWindow(f,r)}</div>`:''}
    <div>Imported ${stamp(r.loaded)}</div><code>${esc(r.raw)}</code></section>`).join('')}
   </section>`;
 }
 async function importWx(input){
  const f=f0(),rev=f.packet.rev,records=new Map();
  try{
   const now=Date.now(),seen=new Map();
   const merge=r=>{
    const key=r.station+r.type,id=key+':'+r.time;
    const signature=JSON.stringify([r.raw.trim().replace(/\s+/g,' '),r.start,r.end]);
    if(seen.has(id)&&seen.get(id)!==signature)throw Error('CONFLICT');
    seen.set(id,signature);
    if(!records.has(key)||records.get(key).time<r.time)records.set(key,r);
   };
   for(const file of input.files){
    if(file.size>500000)throw Error();
    const data=JSON.parse(await file.text());
    if(!Array.isArray(data))throw Error();
    for(const r of data){
     const station=r.icaoId;
     if(![f.dep,f.arr,f.ofp.alt].includes(station))continue;
     const type=r.rawTAF?'TAF':'METAR',raw=r.rawTAF||r.rawOb;
     const time=type==='TAF'?Date.parse(r.issueTime):r.obsTime*1000;
     const start=type==='TAF'?r.validTimeFrom*1000:0,end=type==='TAF'?r.validTimeTo*1000:0;
     if(typeof raw!=='string'||raw.length>5000||!raw.split(/\s+/).includes(station)||!Number.isFinite(time)||time<=0||
       !Number.isFinite(start+end)||type==='TAF'&&!(end>start&&start>0))throw Error();
     if(time>now||end>=8.64e15||type==='TAF'&&(end<=now||time>=end))throw Error('TIME');
     const parts=raw.trim().split(/\s+/);
     if(type==='TAF'&&parts[0]==='TAF'||type==='METAR'&&['METAR','SPECI'].includes(parts[0]))parts.shift();
     if(['AMD','COR'].includes(parts[0]))parts.shift();
     const iso=new Date(time).toISOString();
     if(parts[0]!==station||parts[1]!==iso.slice(8,10)+iso.slice(11,16).replace(':','')+'Z')throw Error('HEADER');
     if(type==='TAF'){
      // UTC day/hour groups. Midnight may be written as 24 on the preceding day.
      const group=t=>new Date(t).toISOString().slice(8,13).replace('T','');
      const finish=group(end);
      const midnight=finish.endsWith('00')?group(end-3600000).slice(0,2)+'24':null;
      const period=parts[2]?.split('/');
      if(!period||period.length!==2||period[0]!==group(start)||
         !(period[1]===finish||period[1]===midnight)||end%3600000||start%3600000)throw Error('PERIOD');
     }
     merge({station,type,raw,time,start,end,loaded:now});
    }
   }
   if(!records.size)throw Error();
   if(f!==f0()||rev!==f.packet.rev||!input.isConnected)return;
   for(const r of records.values()){
    const window=forecastWindow(f,r);
    if(window.startsWith('OUTSIDE')||window.startsWith('ISSUED AFTER'))throw Error('SCHEDULE');
   }
   for(const r of f.packet.reports||[]){
    const incoming=records.get(r.station+r.type);
    if(incoming&&incoming.time<r.time)throw Error('OLDER');
    merge(r);
   }
   f.packet.reports=Array.from(records.values()).filter(r=>[f.dep,f.arr,f.ofp.alt].includes(r.station));
   saveF(f);render();
  }catch(error){
   input.value='';
   const reason={SCHEDULE:'TAF / STD OR ETA OUTSIDE COVERAGE',PERIOD:'TAF PERIOD',TIME:'EXPIRED / FUTURE',CONFLICT:'CONFLICT',OLDER:'OLDER REPORT',HEADER:'STATION / UTC'}[error.message];
   if(input.isConnected)document.querySelector('#wxError').textContent=(reason?reason+' · ':'')+'تعذر قراءة نشرة مطار من هذه الرحلة. بقيت بيانات التمرين كما هي.';
  }
 }


 function valid(f){
  const b=f.packet;
  if(b.sources&&(typeof b.sources!=="object"||Array.isArray(b.sources)||Object.keys(b.sources).some(k=>!Object.hasOwn(schemas,k))))return false;
  if(f.referencePlan&&(!Array.isArray(f.referencePlan.rows)||f.referencePlan.rows.length>400||!f.referencePlan.rows.every(r=>Array.isArray(r)&&r.length===7)))return false;
  if(b.release&&(!Number.isFinite(b.release.issued)||!Number.isFinite(new Date(b.release.issued).getTime())||
    !Number.isFinite(b.release.tow)||!['flight','route','runways','alt','level','wind','surface'].every(k=>typeof b.release[k]==='string')))return false;
  if(b.reports&&(!Array.isArray(b.reports)||!b.reports.every(r=>r&&typeof r.raw==='string'&&typeof r.station==='string'&&['TAF','METAR'].includes(r.type)&&
   [r.time,r.loaded,r.start,r.end].every(x=>Number.isFinite(x)&&Math.abs(x)<8.64e15))))return false;
  return f.plan?.version===3&&f.disp&&typeof b.received==='boolean'&&Number.isSafeInteger(b.rev)&&b.rev>0&&
   b.draft&&typeof b.draft==='object'&&Object.values(b.draft).every(v=>typeof v==='string')&&
   Array.isArray(b.mail)&&b.mail.every(m=>m&&docs.concat(extras,['RELEASE','DOCS']).includes(m.key)&&
    Number.isInteger(m.rev)&&Number.isFinite(new Date(m.time).getTime())&&typeof m.body==='string'&&typeof m.title==='string');
 }
 return {forecastWindow,spanIssue,arrivalDistance,declaredView,declaredIssue,timing,techBlocked:f=>pending(f).includes('TECH'),snapshot,officePages:pages,addSource,checkSource,supplement,reviewExtra,valid,issue,view,task,receive,check,accept,revise,reference,shortcuts,importWx,ready,page,zoom,pdf,downloadDoc,
  open:k=>k==='LIST'?go('mission'):open(k)};
})();
