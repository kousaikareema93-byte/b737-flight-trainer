// Virtual dispatcher. Drafts never enter the pilot's flight collection.
const Ops=(()=>{
 let mode='dispatch',editing=-1,draft=null,msg='';
 const codes=Object.keys(Fields), esc=escCdu;
 const rows=()=>S.officeSchedule||[];
 function open(role='dispatch'){
  Sim.stop();mode=role;editing=-1;draft=null;msg='';go('office');
 }
 function withdraw(){
  const f=f0(),source=rows().find(r=>r.issued===f.id),q=source?.request;
  if(!q||!['Requested','In review'].includes(q.state))return;
  if(!confirm('سحب الطلب وإيقاف إصدار المسودة المرتبطة؟ تبقى الرحلة الأصلية محفوظة.'))return;
  const at=Date.now();
  for(const r of rows())if(r.parent===f.id&&!r.issued&&!r.withdrawn)r.withdrawn=at;
  Object.assign(q,{state:'Withdrawn',answered:at});
  persist();
 }
 function timeline(r){
  const log=[],seen=new Set();
  const add=(at,owner,detail)=>{
   if(Number.isFinite(at))log.push({at,owner,detail});
  };
  let item=r;
  while(item&&!seen.has(item)){
   seen.add(item);
   const f=S.flights[item.issued],rev=item.history.length;
   const parent=item.parent&&rows().find(x=>x.issued===item.parent);
   item.history.forEach((h,i)=>{if(i>=(parent?.history.length||0))add(h.at,'Dispatch REV '+(i+1),h.reason)});
   for(const [key,a] of Object.entries(item.approvals))if(a.rev>(parent?.history.length||0))add(a.at,'Desk review',key+' REV '+a.rev);
   add(item.sentAt,'Dispatch','Sent REV '+rev);
   for(const m of f?.packet?.mail||[])add(m.time,'EFB REV '+m.rev,m.title+' · '+m.body);
   for(const q of [...(item.previousRequests||[]),item.request].filter(Boolean)){
    add(q.at,'Pilot',q.reason);
    add(q.answered,q.state==='Withdrawn'?'Pilot':'Dispatch',q.state+' '+(q.reply||''));
   }
   for(const d of [...(item.decisions||[]),item.reconciliation].filter(Boolean))add(d.at,'Dispatch review',d.reason);
   item=parent;
  }
  return `<details class="officeAudit"><summary>سجل العمليات · UTC</summary><ol style="overflow-wrap:anywhere">${log.sort((a,b)=>a.at-b.at).map(e=>`<li dir="auto">${stamp(e.at)} · ${esc(e.owner)} · ${esc(e.detail)}</li>`).join('')}</ol></details>`;
 }
 function past(r){
  return (r.previousRequests||[]).map(q=>`<p>${stamp(q.at)} · ${esc(q.reason)} · ${esc(q.state)} · ${esc(q.reply)}</p>`).join('');
 }
 function requestView(f){
  const r=rows().find(row=>row.issued===f.id);
  if(!r||!f.packet.received)return '';
  const q=r.request;
  return `<div style="overflow-wrap:anywhere">Dispatch REV ${r.history.length} · EFB REV ${f.packet.rev}
   ${r.reconciliation?summary(r.reconciliation)+esc(r.reconciliation.reason):""}
   ${past(r)}${q?`<p>${stamp(q.at)} · ${esc(q.reason)} · ${esc(q.state)} ${esc(q.reply)}</p>`:''}
   ${timeline(r)}
   ${['Requested','In review'].includes(q?.state)?'<button class="primary" onclick="Ops.withdraw()">Withdraw request</button>':''}
   ${(!q||['Declined','Withdrawn'].includes(q.state))&&!f.completed?`<p>يُرسل الطلب إلى المكتب. إعادة الإصدار تنشئ تكليفاً مستقلاً من البداية وتحفظ تقدم الرحلة الأصلية.</p>
   <input id="pilotReason" maxlength="200" placeholder="سبب طلب التعديل">
   <button class="primary" onclick="Ops.request()">Request Dispatch REV</button><span id="requestError" role="alert"></span>`:''}</div>`;
 }
 function request(){
  const f=f0(),r=rows().find(row=>row.issued===f.id);
  if(!r||(r.request&&!['Declined','Withdrawn'].includes(r.request.state))||!f.packet.received||f.completed)return;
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
  if(mode==='pilot'||rows()[i]?.withdrawn||(rows()[i]?.issued&&rows()[i].request?.state!=='Requested'))return;
  editing=i;msg='';
  draft=i<0?{no:VAW_no(),reg:'A6-VAW52',date:new Date().toISOString().slice(0,10),time:'08:30',crew:'TEAM1',ci:30,gate:'G1',stand:'S1',dep:'OSAP',arr:'HECA',via:'',alt:'',pax:135,cargo:800,extra:0,direction:90,wind:10}:{ci:30,...structuredClone(rows()[i].input)};
  render();
 }
 const labels={no:'Flight',reg:'B738 registration',date:'UTC date',time:'STD UTC',crew:'Crew team',ci:'Cost Index · SIM',gate:'SIM gate',stand:'SIM stand',dep:'Origin',arr:'Destination',via:'Via · ICAO',alt:'Alternate',pax:'Passengers',cargo:'Cargo kg',extra:'Extra fuel kg',direction:'Wind °T',wind:'Wind kt',departure:'DEP RWY',arrival:'ARR RWY'};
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
  if(!Number.isInteger(x.ci)||x.ci<0||x.ci>500)throw Error('CI SIM 0–500');
  f.office={costIndex:x.ci,date:x.date,minutes:h*60+m,crew:x.crew,gate:x.gate,stand:x.stand};
  computeOFP(f);
  const error=validateFlight(f);
  if(error||!f.loadsheet.ok||!validDerived(f))throw Error(error||f.loadsheet.violations.join(' ')||'راجع البيانات');
  const start=Date.parse(x.date+'T'+x.time+'Z'),end=start+f.ofp.ete*60000;
  if(!Number.isFinite(start))throw Error('UTC');
  for(const [i,r] of rows().entries()){
   const base=rows()[editing];
   const parent=base?.issued||base?.parent;
   if(parent&&['no','dep','arr','date'].some(k=>x[k]!==base.input[k]))throw Error('حافظ على رقم الرحلة والتاريخ والمطارين');
   if(i===editing||r.withdrawn||r.request?.state==='Reissued'||(parent&&r.issued===parent)||end<=r.start||start>=r.end)continue;
   const key=['no','reg','crew',...(x.dep===r.input.dep?['gate','stand']:[])].find(k=>r.input[k]===x[k]);
   if(key)throw Error('تعارض زمني · '+labels[key]+' / '+r.input.no);
  }
  const pages=Bag.officePages(f);
  pages.NOTAM=[[['NOTAM','Unavailable · SIM only / لا توجد نشرة مستوردة، لا يمكن التحقق من القيود'],...Bag.timing(f)]];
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
  if(!r||r.withdrawn||r.issued||!Object.hasOwn(r.signatures,key))return;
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
   if(!r||r.withdrawn||r.issued||Object.keys(r.signatures).some(k=>!r.approvals[k]))throw Error('راجع كل المستندات');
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
   r.sentAt=Date.now();
   r.baseline=Bag.snapshot(f);
   Training.begin(f);S.flights[f.id]=f;r.issued=f.id;delete r.f;editing=-1;
   msg='أُرسلت إلى Pilot Inbox';persist();StageRetry.capture(f);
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
  if(r.withdrawn)return `<h3>Withdrawn</h3>${timeline(r)}`;
  const c=compare(r);
  return `${ticket(r)}${timeline(r)}${(r.decisions||[]).map(d=>`<p>قرار سابق غير ساري · EFB REV ${esc(d.rev)} · ${stamp(d.at)} · ${esc(d.reason)}</p>`).join('')}${reconciliationPanel(r,c)}<h3>${esc(r.input.no)} · REV ${r.history.length}</h3>${r.history.map(h=>`<p>${stamp(h.at)} · ${esc(h.reason)} · ${h.changed.join(' / ')}</p>`).join('')}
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
  ${rows().map((r,i)=>`<p dir="ltr">${esc(r.input.date+' '+r.input.time+' '+r.input.no+' '+r.input.dep+' → '+r.input.arr+' '+r.input.reg+' '+r.input.crew)} <button class="btn" onclick="Ops.select(${i})">${r.withdrawn?'Withdrawn':r.issued?status(r):'Review'}</button></p>`).join('')}`}</section>`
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
 function legs(f){
  const path=[f.dep,...f.plan.via,f.arr];
  let total=0;
  return path.slice(1).map((to,i)=>{
   const from=path[i],a=Fields[from].coords,b=Fields[to].coords;
   const g=sphereLeg(a,b,a);
   total+=g.length;
   return {from,to,a,b,nm:g.length,total,track:g.bearing};
  });
 }
 // Spherical interpolation for regional great-circle legs.
 function arc(a,b,t){
  const r=Math.PI/180;
  const xyz=([lat,lon])=>[Math.cos(lat*r)*Math.cos(lon*r),Math.cos(lat*r)*Math.sin(lon*r),Math.sin(lat*r)];
  const u=xyz(a),v=xyz(b),d=Math.acos(Math.max(-1,Math.min(1,u.reduce((s,n,i)=>s+n*v[i],0))));
  if(d<1e-9)return b;
  const [x,y,z]=u.map((n,i)=>n*Math.sin((1-t)*d)+v[i]*Math.sin(t*d));
  return [Math.atan2(z,Math.hypot(x,y))/r,Math.atan2(y,x)/r];
 }
 function flightMap(){
  const f=f0(),root=document.querySelector('#flightMap');
  if(!root||!f?.packet?.received)return;
  draw(f,null,root);
 }
 function draw(f,add,root=document.querySelector('#opsMap')){
  const route=[f.dep,...f.plan.via,f.arr],log=legs(f),total=log.at(-1).total;
  const alt=f.ofp.alt,refs=navRows(f),pts=f.referencePlan?.points;
  const imported=!add&&refs.length&&pts?.length===refs.length&&pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
  const pointsToFit=codes.map(k=>Fields[k].coords).concat(imported?pts:[]);
  const bounds=i=>[Math.min(...pointsToFit.map(p=>p[i])),Math.max(...pointsToFit.map(p=>p[i]))];
  const [south,north]=bounds(0),[west,east]=bounds(1);
  const project=([lat,lon])=>[32+486*(lon-west)/(east-west),34+340*(north-lat)/(north-south)];
  const xy=c=>project(Fields[c].coords);
  const curve=log.flatMap(l=>Array.from({length:25},(_,j)=>project(arc(l.a,l.b,j/24))));
  function marker(name,nm){
   if(!(nm>0&&nm<f.nm)||f.plan.source!=='geometry')return '';
   const distance=nm*total/f.nm,l=log.find(x=>x.total>=distance);
   return pin(name,arc(l.a,l.b,1-(l.total-distance)/l.nm),'#ffda75');
  }
  function pin(label,p,color){
   return `<g transform="translate(${project(p)})" fill="${color}"><circle r="5"/><text font-size="13" y="18" text-anchor="middle">${esc(label)}</text></g>`;
  }

  const matches=refs.length&&validSegments(f,f.fmc.refAct);
  const extra=add?'':marker('TOC',f.ofp.toc)+marker('TOD',f.ofp.tod)+
   (imported?`<polyline points="${[Fields[f.dep].coords,...pts,Fields[f.arr].coords].map(project).join(' ')}" stroke="#ff94ff" stroke-dasharray="7 5" stroke-width="2" fill="none"/>`+pts.map((p,i)=>pin(refs[i][0],p,'#ff94ff')).join(''):'')+
   `<polyline data-direct fill="none" stroke="#ffbe51" stroke-width="3" pointer-events="none"/><g data-aircraft fill="white" visibility="hidden"><path data-nose d="M0 -10 L7 7 L0 4 L-7 7 Z" stroke="#071827"/><text y="-12" text-anchor="middle">AC SIM</text></g>`;
  root.innerHTML=`<svg viewBox="0 0 550 410" style="width:100%;touch-action:none;background:#071827">
   <g><polyline points="${curve.join(' ')}" fill="none" stroke="#48ebbc" stroke-width="3"/>
   ${codes.map(c=>`<g data-code="${c}" transform="translate(${xy(c)})" fill="${route.includes(c)?'#48ebbc':c===alt?'#ffbf60':'#daeafa'}"><circle r="7"/><text y="${c==='OMDB'||c==='OBBI'?21:-10}" text-anchor="middle" font-size="14">${c}</text></g>`).join('')}${extra}</g></svg>
   <button class="btn" aria-label="تكبير الخريطة">+</button><button class="btn" aria-label="تصغير الخريطة">−</button><output dir="ltr" data-map-zoom>100%</output>${add?'':'<button class="btn" data-follow aria-pressed="false" disabled>Follow</button><button class="btn" data-center disabled>Recenter</button>'}<button class="btn" data-fit>Fit</button>
   ${add?'':`<div dir="ltr">OFP · ${f.plan.source==='geometry'?'ARP SIM':'DIRECT REFERENCE ONLY'} · ALTN ${esc(alt)}
   <p>FMC · ${f.fmc.refMod?'MOD':matches?'ACT VIA MATCH':refs.length?'VIA NOT ACTIVE':'NO GEO NAVLOG'}</p><p data-flight-status></p>
   ${log.map(l=>`<p>${l.from} → ${l.to} · ${l.nm.toFixed(1)} NM · ${l.track.toFixed(1)}°T · Σ ${l.total.toFixed(1)} NM</p>`).join('')}</div>
   <p>الأخضر مقاطع مراكز المطارات. البنفسجي نقاط السجل إن توفرت. TOC وTOD تقدير من الخطة. التطابق يخص إدخال المقاطع فقط. يتحدث الموقع تلقائياً عند توفر الملاحة الجغرافية.</p>`}`;
  const svg=root.querySelector('svg'),group=svg.firstElementChild,points=new Map();
  let zoom=1,x=0,y=0,hit=null,start,following=false,position=null;
  const readout=root.querySelector('[data-map-zoom]');
  const paint=()=>{
   group.setAttribute('transform',`translate(${x} ${y}) scale(${zoom})`);
   const label=Math.round(zoom*100)+'%';
   if(readout.textContent!==label)readout.textContent=label;
  };
  const follow=root.querySelector('[data-follow]'),center=root.querySelector('[data-center]');
  function setFollow(on){
   following=on;
   if(follow){
    follow.setAttribute('aria-pressed',String(on));
    follow.textContent=on?'Follow ON':'Follow';
   }
  }
  function recenter(){
   if(!position)return;
   x=275-position[0]*zoom;y=205-position[1]*zoom;paint();
  }
  if(!add){
   const plane=svg.querySelector('[data-aircraft]'),nose=plane.querySelector('[data-nose]'),status=root.querySelector('[data-flight-status]');
   follow.onclick=()=>{setFollow(!following);if(following)recenter()};
   center.onclick=recenter;
   const degrees=n=>Number.isFinite(n)?(Math.round(n)%360)+'°T':'—';
   function refresh(){
    const active=f0();
    if(!svg.isConnected||active?.id!==f.id)return;
    const m=active.motion,last=m?.geo29&&m.useImport&&m.dr,dr=m?.air&&last;
    position=dr?project(dr):null;
    follow.disabled=center.disabled=!position;
    plane.setAttribute('visibility',dr?'visible':'hidden');
    let pos=last&&!m.air?'LAST AIR POS · '+last.map(v=>v.toFixed(4)).join(' / ')+' · GROUND MAP للتوجيه الأرضي':'NO GEO POSITION';
    const direct=svg.querySelector('[data-direct]');
    direct.removeAttribute('points');
    if(dr){
     plane.setAttribute('transform','translate('+position+')');
     nose.setAttribute('transform','rotate('+m.heading+')');
     if(following)recenter();
     pos='NORTH UP · AC SIM '+dr.map(v=>v.toFixed(4)).join(' / ')+
      ' · HDG '+degrees(m.heading)+' · TRK '+degrees(m.trackT);
     const c=routeCue(active);
     if(m.ga){
      const frame=geoFrame(active,dr);
      pos+=' · SIM GA '+(m.ga===1?'OUTBOUND':'INBOUND')+
       ' · DEST ARP '+frame.dist.toFixed(1)+' NM · AXIS XTK '+Math.abs(frame.y).toFixed(2)+' NM';
     }else if(c?.geo){
      const mod=active.fmc.directMod;
      const pending=mod&&mod.index>=c.next&&c.list[mod.index]?.name===mod.name;
      if(pending||m.direct29?.index===c.next){
       const target=pending?c.list[mod.index]:c.b;
       direct.setAttribute('points',[pending?dr:m.direct29.pos,target.pos].map(project).join(' '));
       direct.setAttribute('stroke-dasharray',pending?'5 5':'none');
       pos+=pending?' · MOD DIRECT '+target.name+' · NOT ACTIVE':' · ACT DIRECT '+target.name;
      }else if(mod)pos+=' · RECHECK ACTIVE LEG';
      let remaining=c.dist;
      for(let i=c.next+1;i<c.list.length;i++){
       const a=c.list[i-1].pos,b=c.list[i].pos;
       remaining+=sphereLeg(a,b,a).dist;
      }
      pos+=' · NEXT '+c.b.name+' '+c.dist.toFixed(1)+' NM · XTK '+Math.abs(c.error).toFixed(2)+' NM'+
       (c.corridor?' SIM FINAL':'')+' · ROUTE LEFT '+remaining.toFixed(1)+' NM';
     }else pos+=' · NO ACTIVE LEG';
    }else if(following)setFollow(false);
    if(m?.ga)pos+=" · SIM AXIS · "+Assessment.missed(active).label;
    status.textContent=pos+(m?' · GS '+m.gs.toFixed(1)+' KT · SIM '+Math.floor(m.time)+' s':'');
    setTimeout(refresh,500);
   }
   refresh();
  }
  function scale(k,a=275,b=205){
   const z=Math.min(12,Math.max(1,zoom*k));
   x=a-(a-x)*z/zoom;y=b-(b-y)*z/zoom;zoom=z;if(following)recenter();else paint();
  }
  const [plus,minus]=root.querySelectorAll('button');
  plus.onclick=()=>scale(1.4);
  minus.onclick=()=>scale(1/1.4);
  root.querySelector('[data-fit]').onclick=()=>{setFollow(false);x=y=0;zoom=1;paint()};
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  svg.onwheel=e=>{e.preventDefault();const p=point(e);scale(e.deltaY>0?1/1.18:1.18,p.x,p.y)};
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  svg.onpointerdown=e=>{
   hit=points.size?null:e.target.closest('[data-code]')?.dataset.code;
   svg.setPointerCapture(e.pointerId);start=point(e);points.set(e.pointerId,start);
  };
  svg.onpointermove=e=>{
   const prev=points.get(e.pointerId);if(!prev)return;
   const p=point(e);points.set(e.pointerId,p);
   if(dist(start,p)>6)hit=null;
   if(points.size===1){setFollow(false);x+=p.x-prev.x;y+=p.y-prev.y;paint()}
   else{const q=[...points.values()].find(v=>v!==p);scale(dist(p,q)/Math.max(1,dist(prev,q)),q.x,q.y)}
  };
  svg.onpointerup=e=>{points.delete(e.pointerId);if(add&&hit&&hit!==f.dep&&hit!==f.arr)add(hit);hit=null};
  svg.onpointercancel=e=>{points.delete(e.pointerId);hit=null};
 }
 return {withdraw,legs,flightMap,reconcile,requestView,request,respond,open,view,edit,select,schedule,approve,issue,pickup,bind};
})();
