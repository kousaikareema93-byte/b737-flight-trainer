// Virtual dispatcher. Drafts never enter the pilot's flight collection.
const Ops=(()=>{
 let mode='dispatch',editing=-1,draft=null,msg='';
 const codes=Object.keys(Fields), esc=escCdu;
 const rows=()=>S.officeSchedule||[];
 function open(role='dispatch'){
  Sim.stop();mode=role;editing=-1;draft=null;msg='';go('office');
 }
 function past(r){
  return (r.previousRequests||[]).map(q=>`<p>${stamp(q.at)} · ${esc(q.reason)} · Declined · ${esc(q.reply)}</p>`).join('');
 }
 function requestView(f){
  const r=rows().find(row=>row.issued===f.id);
  if(!r||!f.packet.received)return '';
  const q=r.request;
  return `<div style="overflow-wrap:anywhere">Dispatch REV ${r.history.length} · EFB REV ${f.packet.rev}
   ${r.reconciliation?summary(r.reconciliation)+esc(r.reconciliation.reason):""}
   ${past(r)}${q?`<p>${stamp(q.at)} · ${esc(q.reason)} · ${esc(q.state)} ${esc(q.reply)}</p>`:''}
   ${(!q||q.state==='Declined')&&!f.completed?`<p>يُرسل الطلب إلى المكتب. إعادة الإصدار تنشئ تكليفاً مستقلاً من البداية وتحفظ تقدم الرحلة الأصلية.</p>
   <input id="pilotReason" maxlength="200" placeholder="سبب طلب التعديل">
   <button class="primary" onclick="Ops.request()">Request Dispatch REV</button><span id="requestError" role="alert"></span>`:''}</div>`;
 }
 function request(){
  const f=f0(),r=rows().find(row=>row.issued===f.id);
  if(!r||(r.request&&r.request.state!=='Declined')||!f.packet.received||f.completed)return;
  const reason=document.querySelector('#pilotReason').value.trim();
  if(!reason){document.querySelector('#requestError').textContent='أدخل سبب الطلب';return}
  const prior=r.request;
  if(prior)(r.previousRequests??=[]).push(prior);
  r.request={at:Date.now(),reason,state:'Requested',efbRev:f.packet.rev};
  if(!save(true)){if(prior)r.request=r.previousRequests.pop();else delete r.request}
  render();
 }
 function respond(reject){
  const r=rows()[editing],q=r?.request;
  if(mode==='pilot'||q?.state!=='Requested')return;
  if(reject){
   const reply=document.querySelector('#replyReason').value.trim();
   if(!reply){document.querySelector('#officeError').textContent='أدخل سبب الرفض';return}
   Object.assign(q,{reply,state:'Declined',answered:Date.now()});
   persist();return;
  }
  edit(editing);
 }
 function ticket(r){
  const q=r.request;
  if(!q)return '';
  return `${past(r)}<p style="overflow-wrap:anywhere">Pilot · EFB REV ${q.efbRev} · ${stamp(q.at)} · ${esc(q.reason)} · ${esc(q.state)} ${esc(q.reply)}</p>
  ${q.state==='Requested'?`<button class="btn" onclick="Ops.respond(false)">Prepare revision</button>
  <input id="replyReason" maxlength="200" placeholder="سبب الرفض">
  <button class="btn" onclick="Ops.respond(true)">Decline</button>`:''}`;
 }
 function edit(i=-1){
  if(mode==='pilot'||(rows()[i]?.issued&&rows()[i].request?.state!=='Requested'))return;
  editing=i;msg='';
  draft=i<0?{no:VAW_no(),reg:'A6-VAW52',date:new Date().toISOString().slice(0,10),time:'08:30',crew:'TEAM1',gate:'G1',stand:'S1',dep:'OSAP',arr:'HECA',via:'',alt:'',pax:135,cargo:800,extra:0,direction:90,wind:10}:structuredClone(rows()[i].input);
  render();
 }
 const labels={no:'Flight',reg:'B738 registration',date:'UTC date',time:'STD UTC',crew:'Crew team',gate:'SIM gate',stand:'SIM stand',dep:'Origin',arr:'Destination',via:'Via · ICAO',alt:'Alternate',pax:'Passengers',cargo:'Cargo kg',extra:'Extra fuel kg',direction:'Wind °T',wind:'Wind kt',departure:'DEP RWY',arrival:'ARR RWY'};
 function form(){
  return `<form id="opsForm" dir="ltr" onsubmit="return false" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px">${Object.entries(labels).map(([k,label])=>{
   const type=['date','time'].includes(k)?k:typeof draft[k]==='number'?'number':'text';
   const choices=k==='alt'?['',...codes.filter(c=>c!==draft.dep&&c!==draft.arr)]:['dep','arr'].includes(k)?codes:null;
   const options=choices?choices.map(c=>`<option value="${c}" ${c===draft[k]?'selected':''}>${c||'Auto'}</option>`).join(''):['departure','arrival'].includes(k)?k==='departure'?Air.options(draft.dep,draft):Air.options(draft.arr,stationWind({dep:draft.dep,plan:{wxModel:1}},draft.arr)):'';
   return `<label style="min-width:0">${label}${options?`<select style="width:100%" name="${k}">${options}</select>`:`<input style="width:100%;box-sizing:border-box" name="${k}" type="${type}" value="${esc(draft[k])}">`}</label>`
  }).join('')}</form>`;
 }
 function build(){
  const form=document.querySelector('#opsForm');
  const x=Object.fromEntries(new FormData(form));
  for(const k of Object.keys(x)){
   if(k!=='via'&&k!=='alt'&&!x[k].trim())throw Error(labels[k]+' مطلوب');
   x[k]=typeof draft[k]==='number'?Number(x[k]):x[k].trim().toUpperCase();
  }
  const {dep,arr,departure,arrival,direction,wind}=x;
  const via=x.via.split(/\s+/).filter(Boolean);
  if(new Set([dep,...via,arr]).size!==via.length+2||via.some(c=>!codes.includes(c))||via.length>12)throw Error('راجع رموز المطارات وتكرار النقاط');
  if(!['crew','gate','stand'].every(k=>/^[A-Z0-9-]{1,16}$/.test(x[k])))throw Error('استخدم حروفاً إنجليزية وأرقاماً للطاقم والبوابة والموقف');
  if(![x.pax,x.cargo,x.extra].every(Number.isSafeInteger)||x.extra<0)throw Error('راجع الحمولة والوقود');
  const plan={version:3,wxModel:1,fields15:true,source:'geometry',departure,arrival,direction,wind,via};
  const f=genFlight({dep,arr,nm:Air.routeNm(dep,arr,via),plan});
  for(const k of ['no','reg','pax','cargo'])f[k]=x[k];
  if(x.alt)f.alternate=x.alt;
  dispState(f).extra=x.extra;
  f.trainingVersion=18;f.gearExercise=true;
  const [h,m]=x.time.split(':').map(Number);
  f.office={date:x.date,minutes:h*60+m,crew:x.crew,gate:x.gate,stand:x.stand};
  computeOFP(f);
  const error=validateFlight(f);
  if(error||!f.loadsheet.ok||!validDerived(f))throw Error(error||f.loadsheet.violations.join(' ')||'راجع البيانات');
  const start=Date.parse(x.date+'T'+x.time+'Z'),end=start+f.ofp.ete*60000;
  if(!Number.isFinite(start))throw Error('UTC');
  for(const [i,r] of rows().entries()){
   const base=rows()[editing];
   const parent=base?.issued||base?.parent;
   if(parent&&['no','dep','arr','date'].some(k=>x[k]!==base.input[k]))throw Error('حافظ على رقم الرحلة والتاريخ والمطارين');
   if(i===editing||r.request?.state==='Reissued'||(parent&&r.issued===parent)||end<=r.start||start>=r.end)continue;
   const key=['no','reg','crew',...(x.dep===r.input.dep?['gate','stand']:[])].find(k=>r.input[k]===x[k]);
   if(key)throw Error('تعارض زمني · '+labels[key]+' / '+r.input.no);
  }
  const pages=Bag.officePages(f);
  pages.NOTAM=[[['NOTAM','Unavailable · SIM only / لا توجد نشرة مستوردة، لا يمكن التحقق من القيود']]];
  const signatures=Object.fromEntries(Object.entries(pages).map(([k,v])=>[k,JSON.stringify([x.no,x.reg,dep,arr,x.date,x.time,v])]));
  return {input:x,f,start,end,pages,signatures};
 }
 function attempt(fn){
  try{msg='';fn()}catch(e){document.querySelector('#officeError').textContent=e.message}
 }
 function persist(){
  if(!save(true))throw Error('تعذر الحفظ الدائم');
  render();
 }
 function schedule(){
  attempt(()=>{
   const {input,f,start,end,signatures}=build(),old=rows()[editing];
   if(old?.issued&&old.request?.state!=='Requested')throw Error('تم التسليم');
   const reason=document.querySelector('#whyRev').value.trim();
   if(old&&!reason)throw Error('أدخل سبب المراجعة');
   if(old&&JSON.stringify(input)===JSON.stringify(old.input))throw Error('لا يوجد تغيير');
   const approvals={};
   const changed=Object.keys(signatures).filter(k=>old?.signatures[k]!==signatures[k]);
   for(const [k,a] of Object.entries(old?.approvals||{}))if(!changed.includes(k))approvals[k]=a;
   const history=[...(old?.history||[]),{at:Date.now(),reason:reason||'INITIAL',changed,input,
    previous:old&&Object.fromEntries(changed.map(k=>[k,{snapshot:old.signatures[k],approval:old.approvals[k]}]))}];
   const r={input,start,end,signatures,history,approvals,f};
   S.officeSchedule??=[];
   if(old?.issued){
    r.parent=old.issued;
    old.request.state='In review';
    editing=S.officeSchedule.push(r)-1;
   }else if(old){
    if(old.decisions||old.reconciliation)r.decisions=[...(old.decisions||[]),...(old.reconciliation?[old.reconciliation]:[])];
    if(old.parent)r.parent=old.parent;
    S.officeSchedule[editing]=r;
   }else editing=S.officeSchedule.push(r)-1;
   draft=null;persist();
  });
 }
 function approve(key){
  const r=rows()[editing];
  if(!r||r.issued||!Object.hasOwn(r.signatures,key))return;
  r.approvals[key]={rev:r.history.length,at:Date.now()};
  persist();
 }
 // Compare planning values, never changing fuel remaining or the live flight.
 function compare(r){
  if(!r?.parent||r.issued)return null;
  const source=rows().find(x=>x.issued===r.parent),f=S.flights[r.parent];
  if(!source||!f)return {missing:true};
  const current=Bag.snapshot(f),proposed=Bag.snapshot(r.f),rev=f.packet.rev;
  const original=source.baseline;
  const fields=Object.keys(current);
  const amended=original?fields.some(k=>current[k]!==original[k]):rev>1;
  if(!amended&&rev===source.request?.efbRev)return null;
  const keys=fields.filter(k=>!original||current[k]!==original[k]||proposed[k]!==original[k]);
  const data={rev,requested:source.request?.efbRev,original,current,proposed,keys};
  return {...data,signature:JSON.stringify(data)};
 }
 function cleared(r,c){
  return !c||(!c.missing&&r.reconciliation?.signature===c.signature);
 }
 function summary(c){
  return `<div class="reconcile" style="overflow-wrap:anywhere">EFB REV ${esc(c.requested)} → ${esc(c.rev)}
   <p>الإصدار الأصلي ← تعديلات الطيار الحالية ← المقترح. القيم تخص التخطيط فقط.</p>
   ${!c.original?'<p>الحزمة القديمة لا تحتوي لقطة أصلية. راجع المستندات المؤرشفة.</p>':''}
   ${c.keys.map(k=>`<p dir="ltr">${esc(k)} · ${esc(c.original?.[k]??'—')} → ${esc(c.current[k])} → ${esc(c.proposed[k])}</p>`).join('')}</div>`;
 }
 function reconciliationPanel(r,c){
  if(r.issued&&r.reconciliation)return summary(r.reconciliation)+'<p>'+esc(r.reconciliation.reason)+'</p>';
  if(!c)return '';
  if(c.missing)return '<p>تعذرت المقارنة لغياب الرحلة الأصلية. أعد استيرادها.</p>';
  return summary(c)+(cleared(r,c)?`<p>تمت مراجعة الفروق · ${esc(r.reconciliation.reason)}</p>`:
   `<p>استخدم Revise لتعديل المقترح يدوياً أو وضّح سبب الإبقاء عليه. لا تُنقل تعديلات الطيار تلقائياً.</p>
    <input id="resolution" maxlength="200" placeholder="قرار المراجعة وسببه">
    <button class="btn" onclick="Ops.reconcile()">Review differences</button>`);
 }
 function reconcile(){
  attempt(()=>{
   const r=rows()[editing],c=compare(r);
   if(mode==='pilot'||!c||c.missing)return;
   const reason=document.querySelector('#resolution').value.trim();
   if(!reason)throw Error('أدخل سبب القرار');
   if(r.reconciliation)(r.decisions??=[]).push(r.reconciliation);
   r.reconciliation={...c,reason,at:Date.now()};
   persist();
  });
 }
 function issue(){
  attempt(()=>{
   const r=rows()[editing];
   if(!r||r.issued||Object.keys(r.signatures).some(k=>!r.approvals[k]))throw Error('راجع كل المستندات');
   if(!cleared(r,compare(r)))throw Error('راجع فروق الحزمة قبل الإرسال');
   const f=structuredClone(r.f);
   if(S.flights[f.id])throw Error('Duplicate ID');
   Object.assign(f.office,{rev:r.history.length,approvals:r.approvals,history:r.history.map(({previous,...h})=>h)});
   Bag.issue(f);
   if(validateFlight(f)||!validDerived(f))throw Error('تحتاج الخطة إلى مراجعة');
   if(r.parent){
    const source=rows().find(row=>row.issued===r.parent);
    if(source?.request?.state!=='In review')throw Error('راجع طلب التعديل');
    Object.assign(source.request,{state:'Reissued',reply:'Dispatch REV '+r.history.length,answered:Date.now(),replacement:f.id});
    f.office.parent=r.parent;
   }
   r.baseline=Bag.snapshot(f);
   S.flights[f.id]=f;r.issued=f.id;delete r.f;editing=-1;
   msg='أُرسلت إلى Pilot Inbox';persist();
  })
 }
 function pickup(id){
  if(mode!=='dispatch'&&S.flights[id]?.office){activate(id);Bag.open('HOME')}
 }
 const stamp=t=>new Date(t).toISOString().slice(0,16)+'Z';
 function status(r){
  if(r.request)return r.request.state;
  const f=S.flights[r.issued];
  return !f?'Archived':f.completed?'Closed':f.packet?.received?'Received':'Sent';
 }
 function review(r){
  const c=compare(r);
  return `${ticket(r)}${(r.decisions||[]).map(d=>`<p>قرار سابق غير ساري · EFB REV ${esc(d.rev)} · ${stamp(d.at)} · ${esc(d.reason)}</p>`).join('')}${reconciliationPanel(r,c)}<h3>${esc(r.input.no)} · REV ${r.history.length}</h3>${r.history.map(h=>`<p>${stamp(h.at)} · ${esc(h.reason)} · ${h.changed.join(' / ')}</p>`).join('')}
   ${Object.entries(r.signatures).map(([k,s])=>`<details><summary style="padding:12px">${k} · ${r.approvals[k]?'Reviewed REV '+r.approvals[k].rev:'Pending'}</summary>
   <div dir="ltr">${r.approvals[k]?stamp(r.approvals[k].at):""}${JSON.parse(s).at(-1).flat().map(([a,b])=>`<p>${esc(a)} · ${esc(b)}</p>`).join('')}</div>
   ${r.approvals[k]?'':`<button class="btn" onclick="Ops.approve('${k}')">Reviewed · ${k}</button>`}</details>`).join('')}
   ${r.issued?status(r):`<button class="btn" onclick="Ops.edit(${editing})">Revise</button>
   <button class="btn pri" onclick="Ops.issue()" ${Object.keys(r.signatures).every(k=>r.approvals[k])&&cleared(r,c)?'':'disabled'}>Send to Pilot EFB</button>`}`
 }
 function view(){
  const inbox=Object.values(S.flights).filter(f=>f.office).map(f=>`<button class="btn" onclick="Ops.pickup('${f.id}')">${esc(f.no)} · REV ${esc(f.office.rev)} · ${f.dep} → ${f.arr} · ${f.completed?'Closed':f.packet?.received?'Resume':'Receive'}</button>`).join('');
  return `<section class="card"><h2>Flight Dispatch Center</h2>
  ${[['dispatch','Dispatcher'],['pilot','Pilot'],['full','Full Operation']].map(([id,name])=>`<button class="btn ${mode===id?'pri':''}" onclick="Ops.open('${id}')">${name}</button>`).join('')}
  <p>تدريب محلي على هذا الجهاز · البوابات والمواقف رموز تمرين دون إحداثيات.</p>
  <div id="officeError" role="alert" style="color:#ffc875">${esc(msg)}</div>
  ${mode==='dispatch'?'':`<h3>Pilot Inbox</h3>${inbox||'لا توجد حزم'}`}
  ${mode==='pilot'?'':draft?`${form()}<div id="preview"></div><input id="whyRev" placeholder="سبب المراجعة"><button class="btn pri" onclick="Ops.schedule()">Save schedule</button>`:editing>=0?review(rows()[editing]):`<h3>Flight Schedule · UTC</h3><button class="btn pri" onclick="Ops.edit()">New schedule · OSAP → HECA</button>
  ${rows().map((r,i)=>`<p dir="ltr">${esc(r.input.date+' '+r.input.time+' '+r.input.no+' '+r.input.dep+' → '+r.input.arr+' '+r.input.reg+' '+r.input.crew)} <button class="btn" onclick="Ops.select(${i})">${r.issued?status(r):'Review'}</button></p>`).join('')}`}</section>`
 }
 function select(i){editing=i;render()}
 function bind(){
  const form=document.querySelector('#opsForm');
  if(!form)return;
  const el=form.elements;
  for(const k of ['departure','arrival'])if(draft[k])el[k].value=draft[k];
  function refresh(e){
   const preview=document.querySelector('#preview');
   try{
    if(['direction','wind'].includes(e?.target.name)){
     const selected=el.departure.value;
     el.departure.innerHTML=Air.options(el.dep.value,{direction:+el.direction.value,wind:+el.wind.value});
     el.departure.value=selected;
    }
    if(['dep','arr'].includes(e?.target.name)){
     const k=e.target.name;
     el[k==='dep'?'departure':'arrival'].innerHTML=Air.options(el[k].value,stationWind({dep:el.dep.value,plan:{wxModel:1,direction:+el.direction.value,wind:+el.wind.value}},el[k].value));
     el.alt.innerHTML='<option value="">Auto</option>'+codes.filter(c=>c!==el.dep.value&&c!==el.arr.value).map(c=>`<option>${c}</option>`).join('');
    }
    const {f}=build();
    const o=f.ofp;
    preview.innerHTML=`<p dir="ltr">SIM WX · ${[f.dep,f.arr,o.alt].map(c=>c+" "+windLabel(f,c)).join(" / ")}</p><h3 dir="ltr">${f.nm} NM · ${o.ete} MIN · BLOCK ${o.block} KG</h3>${alternateReason(f)}<p>مقاطع هندسية بين مراكز المطارات من OurAirports وليست ممرات جوية. اضغط مطاراً لإضافة نقطة أو حذفها.</p><div id="opsMap"></div>`;
    draw(f,c=>{const list=f.plan.via;el.via.value=(list.includes(c)?list.filter(a=>a!==c):[...list,c]).join(' ');refresh()});
   }catch(err){preview.textContent=err.message}
  }
  form.onchange=refresh;refresh();
 }
 function draw(f,add){
  const root=document.querySelector('#opsMap');
  const xy=c=>{const [lat,lon]=Fields[c].coords;return [(lon-29)*19,30+(37-lat)*22]};
  const route=[f.dep,...f.plan.via,f.arr];
  root.innerHTML=`<svg viewBox="0 0 550 410" style="width:100%;touch-action:none;background:#071827">
   <g><polyline points="${route.map(xy).join(' ')}" fill="none" stroke="#48ebbc" stroke-width="3"/>
   ${codes.map(c=>`<g data-code="${c}" transform="translate(${xy(c)})" fill="${route.includes(c)?'#48ebbc':'#daeafa'}"><circle r="7"/><text y="${c==='OMDB'||c==='OBBI'?21:-10}" text-anchor="middle" font-size="14">${c}</text></g>`).join('')}</g></svg>
   <button class="btn">+</button><button class="btn">−</button><button class="btn">Fit</button>`;
  const svg=root.querySelector('svg'),group=svg.firstElementChild,points=new Map();
  let zoom=1,x=0,y=0,hit=null,start;
  const paint=()=>group.setAttribute('transform',`translate(${x} ${y}) scale(${zoom})`);
  function scale(k,a=275,b=205){
   const z=Math.min(12,Math.max(1,zoom*k));
   x=a-(a-x)*z/zoom;y=b-(b-y)*z/zoom;zoom=z;paint();
  }
  root.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(i===2){x=y=0;zoom=1;paint()}else scale(i?0.7:1.4)});
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  svg.onwheel=e=>{e.preventDefault();const p=point(e);scale(e.deltaY>0?.85:1.18,p.x,p.y)};
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  svg.onpointerdown=e=>{
   hit=points.size?null:e.target.closest('[data-code]')?.dataset.code;
   svg.setPointerCapture(e.pointerId);start=point(e);points.set(e.pointerId,start);
  };
  svg.onpointermove=e=>{
   const prev=points.get(e.pointerId);if(!prev)return;
   const p=point(e);points.set(e.pointerId,p);
   if(dist(start,p)>6)hit=null;
   if(points.size===1){x+=p.x-prev.x;y+=p.y-prev.y;paint()}
   else{const q=[...points.values()].find(v=>v!==p);scale(dist(p,q)/Math.max(1,dist(prev,q)),q.x,q.y)}
  };
  svg.onpointerup=e=>{points.delete(e.pointerId);if(hit&&hit!==f.dep&&hit!==f.arr)add(hit);hit=null};
  svg.onpointercancel=e=>{points.delete(e.pointerId);hit=null};
 }
 return {reconcile,requestView,request,respond,open,view,edit,select,schedule,approve,issue,pickup,bind};
})();
