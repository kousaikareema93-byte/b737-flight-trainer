// Starter and displays read the same rotor state. Thermal/pressure curves are illustrative.
function engineData(f,i){
 const s=f.sys,u=startUnit(s,i),d=f.motion,run=s['eng'+i]==='run';
 const error=u.error;
 let {n1,n2,burn}=spool(u);
 const phase=error?'ABORTED':run?'RUN':!u.starter?'OFF':u.cutout?'STABILIZING':
  !u.lever?(n2?'MOTORING':'ENGAGEMENT'):burn<1?'FUEL INTRO':burn<2?'LIGHT-OFF':'ACCEL';
 const valve=u.starter&&!u.cutout;
 const flow=fuelFeed(s,String(i))&&!error&&(run||u.starter&&u.lever);
 const thermal=[20,340,460,420,390,390],k=Math.floor(burn);
 let egt=Math.round(thermal[k]+(thermal[k+1]-thermal[k])*(burn-k));
 let oil=Math.round(n2*38/60);
 if(run){
  n1=d?.time?d['n'+i]:20;n2=Math.min(100,60+(n1-20)*.45);
  egt=390+Math.max(0,n1-20)*4;oil=38;
 }
 if(error==='HOT START')egt=790;
 if(error==='NO LIGHT-OFF')egt=20;
 if(error==='OIL PRESSURE')oil=0;
 const ff=flow?(run&&d?.time?d['ff'+i]:Air.flow(1,f)*(run?1:Math.min(1,(1+burn)/4))):0;
 return {phase,run,error,n1,n2,egt,oil,ff,valve:valve?'OPEN':run||u.cutout?'CUTOUT':'CLOSED',ign:valve&&u.lever};
}
function engineStrip(f,i){
 const e=engineData(f,i);
 return `<section class="motor" dir="ltr"><strong>ENG ${i} · ${e.phase}</strong>
 <div>SW ${e.valve==='OPEN'?'GRD':'OFF'} · LEVER ${startUnit(f.sys,i).lever?'IDLE':'CUTOFF'}<br>STARTER ${e.valve} · IGN ${e.ign?'ON':'OFF'}</div>
 ${[['N1',e.n1,'%'],['N2',e.n2,'%'],['EGT',e.egt,'°C'],['FF',e.ff,'KG/H'],['OIL',e.oil,'PSI']].map(([k,v,unit])=>`<div><span>${k}</span> <b>${v.toFixed(k[0]==='N'?1:0)}</b> ${unit}</div>`).join('')}
 ${e.error?`<strong class="bad">${escCdu(e.error)}</strong>`:''}</section>`;
}
function engines(f){
 return `<svg viewBox="0 0 300 270" aria-label="ENG" class="dynamic"><text x="150" y="14">SIM · SYNTHETIC / N1 %</text>
 ${[1,2].map(i=>{
  const e=engineData(f,i),a=i===1?'A':'B';
  return `<g transform="translate(${i===1?75:225} 0)">
  <circle cy="60" r="36" fill="#0a161d" stroke="#465465" stroke-width="4"/>
  <circle cy="60" r="36" fill="none" pathLength="100" stroke="#80f0bd" stroke-width="4" transform="rotate(135 0 60)" stroke-dasharray="${e.n1*.75} 101"/>
  <path d="M0 60h32" transform="rotate(${135+Math.min(100,e.n1)*2.7} 0 60)" stroke="#9fffe8" stroke-width="2"/>
  <circle cy="60" r="21" fill="#07101b"/>
  <text y="66" font-size="19">${e.n1.toFixed(1)}</text>
  ${[e.phase,'N2 '+e.n2.toFixed(1)+' %','EGT '+Math.round(e.egt)+' °C','FF '+Math.round(e.ff)+' KG/H','OIL '+e.oil+' PSI','GEN '+(onlineGen(f.sys,i)?'ON':'OFF'),'HYD '+a+(hydPressure(f.sys,a)?' PRESS':' LOW')].map((x,j)=>`<text y="${113+j*18}" fill="${e.error?'#ffb248':'#bdffdf'}">${x}</text>${j>0&&j<5?`<path stroke="#3f515c" stroke-width="2" d="M-47 ${117+j*18}h94"/><path stroke="${e.error?'#ffaa54':'#83fcd1'}" stroke-width="2" d="M-47 ${117+j*18}h${94*Air.clamp([0,e.n2/100,e.egt/1000,e.ff/4000,e.oil/100][j],0,1)}"/>`:''}`).join('')}</g>`;
 }).join('')}
 <text x="150" y="245">FUEL ${fuelNow(f).toFixed(1)} KG</text>
 <text x="150" y="262">FLAPS SEL ${f.tq?.flaps||0}${Number.isFinite(f.motion?.flapActual)?" ACT "+f.motion.flapActual.toFixed(1):""} · LEVER ${f.tq?.thrust1||0}% / ${f.tq?.thrust2||0}%</text></svg>`;
}
function motorPanel(f){
 return `<div class="motors">${engineStrip(f,1)+engineStrip(f,2)}</div><small>قراءات تمثيلية لمراقبة الاتجاه فقط، لا حدود تشغيلية أو بيانات محرك معتمدة.</small>`;
}
function logCrew(f,kind,message){
 const log=f.crewLog??=[];
 log.push({stage:f.missionStep||0,kind,message,at:Date.now()});
 if(log.length>250)log.shift();
}
function fuelNow(f){return f.motion?.fuel??Math.max(0,f.ofp.block-(f.groundBurn||0))}
function apuBlock(f,v){
 const s=f.sys;
 if(s.apuTicks>0)return (s.apuPhase==='COOLDOWN'?'COOLDOWN':'STARTING')+' · '+s.apuTicks+' s SIM · '+(f.pauseSys?'استأنف ساعة الأنظمة أو قدّمها':'انتظر انتهاء العد');
 if(v==='START'){
  const missing=[];
  if(s.apuRun)return 'AVAILABLE · الوحدة تعمل بالفعل، راجع APU GEN';
  if(s.apuSelector!=='ON')missing.push('APU → ON');
  if(!(grid(s).switched||grid(s).ac.includes('EXT')))missing.push('BAT / EXT POWER');
  if(!(tanks(f)[0]>0))missing.push('LEFT TANK EMPTY');
  return missing.join(' · ');
 }
 return v==='ON'?'':'CHECK SELECTOR';
}
function apuSelect(f,v){
 const s=f.sys;
 if(v==='OFF'){
  if(s.apuPhase==='COOLDOWN'&&s.apuTicks>0)return true;
  if(s.apuRun&&((s.apuGen&&grid(s).ac.includes('APU'))||s.apuBleed)){
   logCrew(f,'SOURCE','APU OFF under load');UI.msg='فصل APU أثناء تغذية الشبكة أو الهواء. راقب الحافلات ومصدر هواء البدء.';
  }
  s.apuPhase=s.apuRun?'COOLDOWN':'OFF';s.apuTicks=s.apuRun?2:0;
  s.apuRun=false;s.apuSelector='OFF';
 }else if(apuBlock(f,v))return false;
 else if(v==='ON')s.apuSelector='ON';
 else if(v==='START'){
  s.apuPhase='STARTING';s.apuTicks=3;s.apuSelector='ON';
 }else return false;
 return true;
}
function advanceApu(f,n){
 const s=f.sys;
 if(!s.apuTicks)return;
 if(s.apuPhase==='STARTING'&&(!(grid(s).switched||grid(s).ac.includes('EXT'))||tanks(f)[0]<=0)){
  s.apuPhase='FAULT';s.apuTicks=0;s.apuSelector='OFF';return;
 }
 s.apuTicks=Math.max(0,s.apuTicks-n);
 if(!s.apuTicks){s.apuRun=s.apuPhase==='STARTING';s.apuPhase=s.apuRun?'AVAILABLE':'OFF'}
}
function apuRead(s){
 const n=s.apuRun?100:s.apuPhase==='STARTING'?(3-s.apuTicks)*33:s.apuPhase==='COOLDOWN'?s.apuTicks*30:0;
 return `<b dir="ltr">APU ${s.apuRun?'AVAILABLE':escCdu(s.apuPhase||'OFF')} · SIM ${n}% · EGT ${20+4*n}°C</b>`;
}
function airPath(s){
 const left=!!(s.apuRun&&s.apuBleed||s.eng1==='run'&&s.bleed1);
 const right=!!(s.cart||s.eng2==='run'&&s.bleed2);
 const open=s.isoMode==='AUTO'?!(s.bleed1&&s.bleed2&&s.packL&&s.packR):!!s.isolation;
 return {open,L:!s.loss?.ductL&&(left||open&&right&&!s.loss?.ductR),R:!s.loss?.ductR&&(right||open&&left&&!s.loss?.ductL)};
}
function isolationSelect(value){
 const f=f0(),s=f.sys;
 s.isoMode=value;s.isolation=value==='OPEN';saveF(f);render();
}
function busImpact(s,g){
 return ['L','R'].map((side,i)=>{
  const n=i+1,ch=i?'B':'A',r=inertial(s,side);
  const pump=i?'A':'B';
  return `<span data-bus-impact="${n}" class="${g.ac[i]?'ok':'warn'}">
   IDG ${n} ${g.idg[i]?'AVAILABLE':'UNAVAILABLE'} · GEN SEL ${s['gen'+n]?'ON':'OFF'} · GCB ${g.local[i]?'CLOSED':'OPEN'}
   · DC ${n} ${g.dc[i]?'ON':'OFF'} · IRS ${side} ${r.power||'OFF'}
   · FCC ${ch} ${fcc(s,ch)?'READY':'NOT READY'} · HYD ELEC ${pump} ${hydraulic(s,pump).electric?'RUN':'OFF'}
   </span>`;
 }).join('');
}
function sourcePanel(f){
 const s=f.sys,g=grid(s),a=airPath(s);
 const preview=grid({...s,gpu:false}).ac.map(v=>v||'OFF').join(' / ');
 const aux=!s.apuRun?'OFF':!s.apuGen?'AVAILABLE':g.ac.includes('APU')?'SUPPLY':'SELECTED · NO LOAD';
 return `<div class="systemsLine" dir="ltr" data-buses><b>GPU ${!g.available?'UNAVAILABLE':g.ac.includes('EXT')?'SUPPLY':'AVAILABLE'} · APU GEN ${aux}</b>
 ${s.tie===false&&!exam(f)&&UI.screen==='mission'?`<button class="btn" onclick="scenario('tie')">SIM BUS TIE OFF · RESTORE</button>`:''}
 ${s.gpu?`<b>AFTER GRD OFF · BUS 1 / 2 → ${preview}</b>`:''}
 ${g.ac.map((src,i)=>`<b>${src||'OFF'} → BUS ${i+1} AC</b>`).join('')}
 <b>DC 1/2 · ${g.dc.map(on=>on?'ON':'OFF').join('/')} · BAT BUS ${g.tr[2]?'TR3':g.switched?'BAT':'OFF'}</b>
 <b>STBY AC · ${g.inverter?'BAT → INV':g.standby[0]?'BUS 1':'OFF'} · STBY DC · ${g.dc[0]?'DC 1':g.standby[1]?'BAT':'OFF'}</b>
 ${g.switched&&!g.any?'<span dir="rtl">بطارية فقط · في هذا التمرين تغذّي البطارية الدوائر الاحتياطية وتتيح بدء APU عند توفر وقود يسار. لتشغيل مضخات الوقود وصّل مصدراً للتيار المتردد عبر GRD PWR أو APU GEN بعد الجاهزية.</span>':''}
 ${apuRead(s)}${s.apuTicks?'<b dir="rtl">'+apuBlock(f,"START")+'</b>':''}
 ${s.tie===false||s.loss?.idg1||s.loss?.idg2?busImpact(s,g):''}
 <b>AIR L ${a.L?'SUPPLY':'LOW'} · ISO ${a.open?'OPEN':'CLOSED'} · R ${a.R?'SUPPLY':'LOW'}</b></div>`;
}
function rateClock(v){
 const f=f0();clearInterval(clockId);clockId=null;f.rateSys=Number(v);f.pauseSys=false;saveF(f);render();
}
function groundFlaps(f){
 const d=f.motion;
 return d&&!d.air&&!Sim.running(f)&&!f.completed&&
  (d.touch&&d.gs<1&&f.missionStep===13||d.gs===0&&[7,8].includes(f.missionStep))&&
  Number.isFinite(d.flapActual)&&d.flapActual!==f.tq?.flaps&&hydPressure(f.sys,'B');
}
function stepGroundFlaps(){
 const f=f0();
 if(!f||UI.inspect||!groundFlaps(f))return;
 pulse(1);render();
}
function pulse(n=1){
 if(n>1){for(let i=0;i<n;i++)pulse(1);return}
 const f=f0();if(!f?.sys)return;
 f.sysTime=(f.sysTime||0)+n;
 Tug.tick(f);
 const changing=pendingSystems(f);
 const parkedFlaps=groundFlaps(f);
 if(parkedFlaps){
  const d=f.motion;d.flapActual+=Air.clamp(f.tq.flaps-d.flapActual,-3*n,3*n);
 }
 if(!f.motion?.time&&!Sim.running(f))drawFuel(f,n,engineData(f,1).ff,engineData(f,2).ff);
 advanceApu(f,n);alignUnits(f,n);advanceStarts(f,n);
 if(!Sim.running(f))FDR.sample(f,"SYSTEM");
 saveF(f);
 if(!changing&&!parkedFlaps){refreshMeters(f);return}
 if(['cockpit','mission','cdu','sim'].includes(UI.screen)&&!document.activeElement.matches('input,select,textarea'))render();
}
function recoveryBrief(f){
 const s=f.sys,i=f.missionStep;
 if(exam(f)||i<2||i>8||!f.plan||!f.ofp)return '';
 const ac=grid(s).ac,r=f.efb?.external,rows=[];
 function row(phase,device,actual,target,source,ok,due){
  const flag=ok?'OK':i>=due?'CHECK':'LATER';
  rows.push(`<p class="${ok?'ok':'warn'}">${phase} · ${flag} · ${device}<br>${escCdu(String(actual))} → ${escCdu(String(target))} · ${source}</p>`);
 }
 row('PREP','BUS 1 / 2',ac.map(v=>v||'OFF').join(' / '),'AC / AC','Electrical',ac.every(Boolean),2);
 row('PREP','IRS',s.irsAligned?'NAV':'NO NAV','NAV L + R','AFT / POS INIT',s.irsAligned,2);
 row('AFTER START','ASU',s.cart?'CONNECTED':'CLEAR','CLEAR','Ground Crew',!s.cart,6);
 for(const k of ['A','B']){
  const h=hydraulic(s,k);
  row('BEFORE TAXI','HYD '+k,(h.hot?'SIM HOT ':'')+(h.press?'PRESS':'LOW'),'PRESS','Overhead',h.press&&!h.hot,7);
 }
 row('TAXI','XPDR',f.ped?.xpdr||'STBY','ALT ON / TA ONLY / TA/RA','Pedestal',['ALT ON','TA ONLY','TA/RA'].includes(f.ped?.xpdr),7);
 row('BEFORE T/O','FLT ALT',s.fltAlt||0,f.ofp.fl*100,'OFP ft',s.fltAlt===f.ofp.fl*100,8);
 const elev=Air.end(f).elev;
 row('BEFORE T/O','LAND ALT',s.landAlt||0,elev,'SIM airport ft',Math.abs(s.landAlt-elev)<=25,8);
 row('BEFORE T/O','MCP ALT',f.mcp?.altitude||0,f.ofp.intercept,'OFP SIM ft · advisory',f.mcp?.altitude===f.ofp.intercept,8);
 if(r&&efbAccepted(f)){
  row('BEFORE T/O','IAS',f.mcp?.ias||0,r.v2,'V2 kt · EFB',f.mcp?.ias===r.v2,8);
  row('BEFORE T/O','FLAPS ACT',f.motion?.flapActual??f.tq?.flaps,f.efb.inputs.flaps,'EFB',+(f.motion?.flapActual??f.tq?.flaps)===+f.efb.inputs.flaps,8);
 }
 return `<details data-recovery><summary>مراجعة الاستعادة والتهيئة حسب المرحلة · SIM</summary>
 <p>الحالي ← المطلوب. CHECK للمراجعة، وLATER يخص مرحلة لاحقة. راجع موانع المرحلة قبل التأكيد. GPU كهرباء، ASU هواء بدء، PCA هواء مكيّف. المضخة تغذّي مسار الوقود والذراع يسمح بدخوله للمحرك.</p>
 <div dir="ltr">${rows.join('')}</div></details>`;
}
function clockView(f){
 const s=f.sys;
 return `<div class="card chronos"><div class="bad" data-alerts dir="ltr">${Crew.alertState(f).join(" · ")}</div>ساعة الأنظمة · نبضات تدريبية <span id="ticks">${f.sysTime||0}</span>
 <button class="btn" onclick="runClock()">${f.pauseSys?'استئناف':'إيقاف مؤقت'}</button>
 ${[1,4].map(x=>`<button class="btn" aria-pressed="${!f.pauseSys&&(f.rateSys||1)===x}" onclick="rateClock(${x})">×${x}</button>`).join('')}
 <button class="btn" onclick="pulse(1)">+1</button><button class="btn" onclick="pulse(4)">+4</button>
 ${UI.screen==="mission"?recoveryBrief(f):""}${rampView(f)}${sourcePanel(f)}${exam(f)?'':airDiagram(s)}${irsPanel(s,!exam(f))}
 ${exam(f)?'':['A','B'].filter(k=>s.hyd?.[k]?.hot).map(k=>`<button class="btn" onclick="hydScenario('${k}','hot')">CLEAR SIM HYD ${k} OVERHEAT</button>`).join('')}
 ${[1,2].some(i=>startUnit(s,i).starter||startUnit(s,i).error)?motorPanel(f):''}</div>`;
}
let clockId,clockOwner;
function runClock(){
 const f=f0();f.pauseSys=!f.pauseSys;saveF(f);render();
}
function ticking(f){
 const s=f.sys;
 return groundFlaps(f)||(f.systemsOnly&&(f.missionStep||0)<7)||f.motion?.tug?.state==="moving"||pendingSystems(f)||!f.motion?.time&&(s.apuRun||s.eng1==='run'||s.eng2==='run');
}
function syncClock(f){
 if(clockOwner!==f||!f?.sys||f.pauseSys||!ticking(f)){
  clearInterval(clockId);clockId=null;clockOwner=f;
 }
 if(f?.sys&&!f.pauseSys&&!clockId&&ticking(f)){
  clockId=setInterval(()=>{if(f0()===f)pulse(1);else syncClock(f0())},1000/(f.rateSys===4?4:1));
 }
}


function scenarioCard(){
 return '<article dir="ltr" class="letter"><h3>Training Scenario · SIM ONLY</h3>Virtual SOP · FULL · DRY · FLAPS 5 · PACKS ON · ANTI-ICE OFF · TO<p dir="rtl">هذا إعداد الشركة الافتراضية للمقارنة. زيادة الرفارف تغيّر الرفع والمقاومة. سحب الهواء للتكييف أو مكافحة الجليد يقلل الدفع المتاح في التمرين. TO دفع التمرين الكامل وTO-1 وTO-2 تخفيضان افتراضيان. الحرارة المفترضة طريقة أخرى غير مدعومة. لا توقف الحماية لمجرد تحسين نتيجة المسافة.</p></article>';
}
// Each release applies only to the matching exercise.
function balanceOK(f,r=f.efb?.external){
 return !!r&&['cg','trim','minCG','maxCG','minTrim','maxTrim','zfw','block'].every(k=>Number.isFinite(r[k]))&&
  r.zfw===f.loadsheet.zfw&&r.block===f.ofp.block&&r.minCG>=0&&r.maxCG<=100&&r.minCG<r.maxCG&&
  r.cg>=r.minCG&&r.cg<=r.maxCG&&r.minTrim<r.maxTrim&&r.trim>=r.minTrim&&r.trim<=r.maxTrim;
}
function manualReport(f){
 const names={source:'Report source & edition',v1:'V1 KT',vr:'VR KT',v2:'V2 KT',n1:'N1 %',required:'Required m',tora:'TORA m',toda:'TODA m',asda:'ASDA m',zfw:'ZFW KG',block:'Block KG',minCG:'Min CG %MAC',cg:'T/O CG %MAC',maxCG:'Max CG %MAC',minTrim:'Min trim units',trim:'Stab trim units',maxTrim:'Max trim units'};
 return `<details id="reportEntry"><summary>نقل تقرير أداء واتزان خارجي دون JSON</summary>
 <p>انقل القيم وحدود الوزن الحالي من تقرير تدريبي مأذون يطابق هذه الرحلة والطقس والتهيئة. لا يمكن إثبات صحة المصدر هنا. لا تخمّن القيم. تتوفر مراجعة التهيئة وحدها للتدريب الأرضي.</p>
 <b dir="ltr">${escCdu(f.no)} · REV ${f.packet?.rev||1} · ${escCdu(f.dep)} ${escCdu(efbInputs(f).intersection||'FULL')} · ${escCdu(efbInputs(f).rwyDes)}</b>
 <form dir="ltr" onsubmit="event.preventDefault();enterPerformance(this)">
 ${Object.entries(names).map(([k,l])=>`<label>${l}<input required maxlength="100" name="${k}" ${k==='source'?'':'type="number" step="any"'}></label>`).join('')}
 <button class="btn">Review report</button><p role="alert"></p></form></details>`;
}
function enterPerformance(form){
 const f=f0(),r=perfTemplate(f);
 for(const [k,v] of new FormData(form))r[k]=k==='source'?v.trim():Number(v);
 if(!perfValid(f,r)||!balanceOK(f,r)){
  form.querySelector('[role=alert]').textContent='راجع الأوزان وحدود الاتزان والسرعات والمسافات ومدخلات الطقس والتهيئة.';return;
 }
 storePerformance(f,r);
}
function storePerformance(f,r){
 const i=efbInputs(f);
 clearSpeedEntries(f);
 f.efb={inputs:i,external:r,resSig:efbSig(f,i)};
 f.efb.result=efbCalc(f,i);
 f.fmc.to=f.fmc.n1=f.efbDone=false;
 UI.msg='راجع المصدر والأرقام والحدود قبل الاعتماد. بعد الاعتماد استخدم TAKEOFF REF ← EFB 4R ثم راجع MOD قبل EXEC أو أدخل السرعات يدوياً.';
 saveF(f);render();
}
function releaseKey(f){
 return JSON.stringify([f.no,f.reg,f.packet?.rev,f.ofp.block,f.loadsheet.zfw,f.loadsheet.tow,f.pax,f.plan?.departure]);
}
function takeoffN1Ready(f){
 const n=+f.fmc?.v?.n1to;
 return f.fmc?.n1&&!f.fmc?.p?.n1to&&n>20&&n<=100&&n===f.efb?.external?.n1&&efbAccepted(f);
}
// Ground correction only. All takeoff callers retain the full checks.
function correctionAllowed(f){
 const d=f.motion,q=f.tq;
 return f.missionStep===8&&!d.air&&!d.touch&&!d.rto&&!d.at&&!d.takeoffPower&&
  ((Math.max(q.thrust1,q.thrust2)<=10&&d.gs<=6&&Math.max(d.n1,d.n2)<=32)||
   (!q.thrust1&&!q.thrust2&&(q.parkingBrake||d.brake||d.toeL===100&&d.toeR===100)))&&
  !staleTaxiAxis(f)&&!holdIssues(f,true).length&&!departureIssues(f,false,true).length;
}
function departureIssues(f,pm=true,groundOnly=false){
 const s=f.sys||{},q=f.tq||{},m=f.fmc||{},v=m.v||{},d=f.motion,i=efbInputs(f),r=f.efb?.external,out=[];
 const need=(ok,msg)=>{if(!ok)out.push(msg)};
 need(f.disp?.status==='accepted'&&f.loadsheet.ok&&(!f.packet||Bag.ready(f)),'Dispatch / Loadsheet');
 need(!s.cart,'GROUND AIR • DISCONNECT');
 need(efbAccepted(f),'EFB • ACCEPT PERFORMANCE');
 if(f.missionStep===8&&d&&!d.air&&!d.gs&&!d.takeoffPower&&!d.runwayMetres&&!d.rto&&f.plan?.version===3)
  need(heightReady(f),'CDU • TAKEOFF REF 2 · REVIEW HEIGHTS / EXEC');
 const referenceIssue=departureReferenceIssue(f,r);
 if(referenceIssue)out.push('DECLARED • '+referenceIssue);
 need(balanceOK(f,r),'T/O CG + TRIM • تقرير الاتزان وحدوده');
 if(labCard(f))need(cgMatches(f,v.toCG)&&!cduPendingTo(m),'CDU • CG / EXEC ← FINAL LOAD');
 if(labCard(f))need(q.labTrim===r.trim,'STAB TRIM • Quadrant ← TAKEOFF REF');
 need(r?.n1>0,'N1 • تقرير الدفع');
 need(m.rte&&m.dep&&m.perf&&m.pos&&m.to&&v.rwy===i.rwyDes&&+v.towGW===f.loadsheet.tow&&+v.crzFL===f.ofp.fl,'CDU • RTE / PERF INIT / TAKEOFF REF');
 need(r&&['v1','vr','v2'].every(k=>+v[k]===r[k]),'CDU • V1 / VR / V2');
 need(s.irsAligned&&validIRS(f,v.irsPos)&&grid(s).ac.every(Boolean),'IRS / AC BUS');
 for(const n of [1,2]){
  need(s['eng'+n]==='run'&&!startUnit(s,n).starter&&onlineGen(s,n)&&fuelFeed(s,n),'ENG '+n+' / GEN / FUEL');
  need(!!s['ice'+n]===(i.aice==='ON'),'ENG '+n+' ANTI-ICE');
 }
 if(f.plan){
  need(s.fltAlt===f.ofp.fl*100,'PRESS FLT ALT • OFP');
  need(Math.abs(s.landAlt-Air.end(f).elev)<=25,'PRESS LAND ALT • arrival elevation');
 }
 need(hydPressure(s,'A')&&hydPressure(s,'B'),'HYD A / B');
 need(['packL','packR'].every(k=>packActive(s,k)===(i.packs==='ON')),'PACK FLOW / EFB');
 if(!groundOnly)need(q.flaps===+i.flaps&&+v.flaps===q.flaps&&(!d||d.flapActual===q.flaps),'FLAPS SEL / ACT / CDU');
 need(!d||Crew.gear(f)===1&&d.gearSel!=='UP','GEAR DOWN');
 need(q.speedBrake==='DOWN'&&(groundOnly||!q.parkingBrake&&!d?.brake&&!d?.toeL&&!d?.toeR),'BRAKES / SPEED BRAKE');
 need(['TA ONLY','TA/RA','ALT ON'].includes(f.ped?.xpdr),'ATC • XPDR');
 need(f.cabinKey===releaseKey(f),'Cabin crew • PAX');
 need(f.mcp?.altitude>0&&f.mcp.altitude<=f.ofp.fl*100&&f.mcp.ias===r?.v2,'MCP • ALT / IAS = V2 (SIM)');
 need(!s.fireSim&&!s.fireTest,'FIRE');
 if(d){
  if(d.initialClear)need(f.mcp.altitude===d.initialClear,'MCP ALT • TOWER '+d.initialClear+' FT');
  need(!gpuBlocked(s),'GPU CABLE');need(tugClear(f),'TUG • DISCONNECT');
  if(Sim.runwayIssue(f))need(false,Sim.runwayIssue(f));
  need(d.radio>=4&&!d.requested,'TOWER • takeoff clearance');
  const missing=holdIssues(f,groundOnly);
  if(missing.length)out.push('SIM HOLD / RWY ALIGN · '+missing.join(' / '));
 }
 if(pm&&!crewReady(f,8))out.push('PM • Before takeoff · '+(out.length?'عالج الشروط أعلاه أولاً':'Mission → '+pendingReviews(f,8)));
 return out;
}
// Legacy saves may still use the arrival axis during a departure taxi.
function staleTaxiAxis(f){
 return f.plan?.version===3&&Math.abs((f.motion.course-Air.end(f,false).heading+540)%360-180)>.001;
}
function holdIssues(f,ignoreHeading=false){
 const d=f.motion,a=Motion.alpha(d),issues=[];
 const angle=Math.abs((d.heading-Air.end(f,false).heading+540)%360-180);
 if(staleTaxiAxis(f))issues.push('ALPHA AXIS '+d.course.toFixed(1)+'° → DEP '+Air.end(f,false).heading+'°T');
 if(d.taxiViolation)issues.push('ALPHA LIMIT');
 if(!a.ready)issues.push('A1 STOP');
 if(!Motion.holdZone(d))issues.push('HOLD '+Math.round(d.taxi*1852)+' m → '+Math.ceil(a.start)+'–'+Math.floor(a.end)+' m');
 if(!d.atHold)issues.push('STOP NOT VERIFIED');
 if(d.air)issues.push('AIR');
 if(!(Math.abs(d.taxiOffset||0)<=.005))issues.push('XTK > 9.26 m');
 if(!ignoreHeading&&!(angle<=3))issues.push('HDG Δ '+angle.toFixed(2)+'° > 3°');
 return issues;
}
function requiresGroundReset(f){
 const d=f.motion;
 if(!d||d.air||![7,8].includes(f.missionStep))return false;
 // atHold records the completed taxi exercise even after roll has started.
 return !!d.taxiViolation||(!d.gs&&!d.runwayMetres&&staleTaxiAxis(f))||f.missionStep===8&&(!d.atHold||
  !d.gs&&!d.runwayMetres&&holdIssues(f,true).length>0||
  d.runwayMetres>0&&(d.radio<4||!!Sim.runwayIssue(f)));
}
function taxiRecovery(f){
 const d=f.motion,q=f.tq;
 if(!requiresGroundReset(f))return null;
 const task=(selector,label,why)=>({screen:'sim',selector,label,why});
 if(Sim.running(f))return task('#clock','PAUSE','أوقف زمن الحركة قبل إعادة التمرين.');
 if(q.thrust1||q.thrust2)return task('[data-axis=both]','BOTH THRUST → 0%','اخفض ذراعي الدفع للصفر حتى لا تتحرك الطائرة فور إعادة التمرين.');
 if(!q.parkingBrake)return task('.axisDeck button[onclick*=parkingBrake]','PARK BRAKE → SET','ثبّت فرامل الوقوف قبل إعادة الطائرة إلى بداية مسار التدريب.');
 return task('#retryTaxi','RESET ALPHA','أعد التمرين مع بقاء المحركات والوقود وحالة الملاحة. اطلب تصريحاً جديداً من Ground قبل تحرير الفرامل.');
}
function retryTaxi(){
 const f=f0(),d=f.motion;
 if(!requiresGroundReset(f)||Sim.running(f)||f.tq.thrust1||f.tq.thrust2||!f.tq.parkingBrake)return note('SIM • أوقف الزمن وصفّر الدفع وثبّت فرامل الوقوف');
 if(staleTaxiAxis(f)){
  Training.finish(f,'blocked');
  Motion.record(d,'SIM • RESET DEPARTURE AXIS '+d.course+' → '+Air.end(f,false).heading);
 }else{Training.mark(f,'TAXI');Training.finish(f,'reset')}
 if(f.plan?.version===3){
  const runway=Air.end(f,false);
  d.course=runway.heading;d.alt=runway.elev;d.trackT=d.course;
 }
 for(const key of ['draft','pendingCall','awaitingTower','speedEvent','wheelTrack'])delete d[key];
 d.issue='';d.rudder=d.tiller=0;
 if(!d.atHold&&d.taxiAlong===undefined){d.along=d.cross=0}
 Object.assign(d,{alphaStop:false,rto:false,rollCalls:[],takeoffPower:false,atArm:false,at:false,taxiViolation:false,taxi:0,taxiAlong:0,taxiOffset:0,runwayMetres:0,rollVerified:false,groundStop:'',rollStop:'',gs:0,atHold:false,heading:d.course,radio:2,requested:false});
 Motion.groundAir(f,d,Air.atmosphere(d.alt));
 f.checks??={};delete f.checks.confirmed_7;delete f.checks.confirmed_8;f.missionStep=7;for(const i of [7,8])for(const j of [0,1])delete f.checks['review_'+i+'_'+j];
 Training.begin(f);logCrew(f,'RETRY','ALPHA');saveF(f);render();
}
function departureCard(f){
 const issues=departureIssues(f);
 return `<section class="card" id="departure"><b>SIM · BEFORE TAKEOFF</b>
 ${issues.length?'<ul>'+issues.map(v=>'<li>'+escCdu(v)+'</li>').join('')+'</ul>':'<p>تم التحقق من متطلبات التمرين المحدودة</p>'}
 <button class="btn" onclick="Bag.open('TO')">EFB</button><button class="btn" onclick="go('sim')">Controls / Cabin / ATC</button></section>`;
}

// Unmarked historical cards always use the original density-only rating.
const issuedRating='STATIC1';
function departureEntries(f){
 const ref=f.packet?.declared;
 if(!ref)return ['FULL','SIM-500'];
 if(Bag.declaredIssue(f,ref))return [];
 return ref.entries.filter(row=>row.tora!=='NOT USED').map(row=>row.entry);
}
function departureReferenceIssue(f,r){
 const ref=f.packet?.declared;
 if(!ref)return !r||['FULL','SIM-500'].includes(r.intersection)?'':'ENTRY NOT DECLARED';
 const issue=Bag.declaredIssue(f,ref);
 if(issue)return issue;
 if(ref.entries.some(x=>x.entry==='FULL'&&x.tora==='NOT USED'))return 'DEPARTURE NOT USED';
 const row=ref.entries.find(x=>x.entry===(r?r.intersection:efbInputs(f).intersection||'FULL'));
 if(!row)return 'ENTRY NOT DECLARED';
 if(row.tora==='NOT USED')return 'ENTRY NOT USED';
 if(!r)return '';
 return ['tora','toda','asda'].filter(k=>r[k]!==row[k]).join(' / ').toUpperCase();
}
function perfValid(f,r){
 const rating=r?.ratingVersion===undefined?'STATIC1':r.ratingVersion;
 if(rating!=='STATIC1'&&rating!==issuedRating)return false;
 if(rating!=='STATIC1'&&r?.model!=='LAB2')return false;
 if(['LAB1','LAB2'].includes(r?.model)){
  const expected=classroomReport(f,efbInputs(f),r.model,rating);
  if(!expected||Object.keys(expected).some(k=>k!=='inputs'&&expected[k]!==r[k]))return false;
 }
 const i=efbInputs(f);
 return !!(r&&typeof r.source==='string'&&r.source.trim()&&r.source.length<=100&&r.airport===f.dep&&r.registration===f.reg&&r.flight===f.no&&r.revision===(f.packet?.rev||1)&&
 r.units==='KG/M/KT'&&r.windReference==='TRUE'&&r.intersection===(i.intersection||'FULL')&&
 Object.keys(EFB_BLANK).every(k=>String(r.inputs?.[k])===String(i[k]))&&
 ['v1','vr','v2','required','tora','toda','asda'].every(k=>Number.isFinite(r[k])&&r[k]>0)&&
 ['v1','vr','v2'].every(k=>Number.isInteger(r[k])&&r[k]<1000)&&r.v1<=r.vr&&r.vr<=r.v2&&r.tora<=+i.rwyLen&&r.toda>=r.tora&&r.asda>=r.tora&&r.required<=r.tora&&
 (r.n1===undefined||Number.isFinite(r.n1)&&r.n1>0&&r.n1<=100)&&!efbValidate(f,i).length&&f.loadsheet.ok);
}
function perfTemplate(f){
 return {source:'',flight:f.no,registration:f.reg,airport:f.dep,revision:f.packet?.rev||1,units:'KG/M/KT',windReference:'TRUE',intersection:efbInputs(f).intersection||'FULL',inputs:efbInputs(f),v1:null,vr:null,v2:null,required:null,tora:null,toda:null,asda:null};
}
async function readPerformance(el){
 const f=f0(),file=el.files[0];if(!file)return;
 try{
  if(file.size>50000)throw Error();
  const r=JSON.parse(await file.text());
  if(f!==f0())return;
  if(!perfValid(f,r))throw Error();
  storePerformance(f,r);
 }catch{if(f===f0())note('ملف غير متوافق. تحقق من المصدر والرحلة والمراجعة والوحدات والمدخلات وتسلسل السرعات والمسافات.')}
}
function configMatch(i){
 return i.cond==='DRY'&&i.flaps==='5'&&i.packs==='ON'&&i.aice==='OFF'&&i.thrust==='TO'&&+i.oat===20&&+i.qnh===1013;
}
function configReady(f){
 return efbAccepted(f)||!!(f.efb?.reviewed&&f.efb.reviewed===efbSig(f,efbInputs(f))&&configMatch(efbInputs(f))&&!efbValidate(f,efbInputs(f)).length&&f.loadsheet.ok);
}
function reviewSetup(){
 const f=f0(),i=efbInputs(f);
 if(!f.efb?.result||f.efb.resSig!==efbSig(f,i)||!configMatch(i)||efbValidate(f,i).length||!f.loadsheet.ok||f.efb.external)return note('راجع إعدادات السيناريو والوزن أولًا');
 f.efb.reviewed=f.efb.resSig;saveF(f);render();
}
function perfView(f){
 const e=f.efb||{},i=efbInputs(f),r=efbCalc(f,i),x=e.external;
 if(!e.result||e.resSig!==efbSig(f,i))return '';
 return `<div class="letter" dir="ltr">RWY ${escCdu(i.rwyDes)} · ${Air.end(f,false).heading}°T · ${i.rwyLen} m physical · THR ${Air.end(f,false).elev} ft
 <p>${+r.headwind<0?'Tailwind':'Headwind'} ${Math.abs(+r.headwind)} KT · Crosswind ${Math.abs(+r.cross)} KT ${Air.windSide(-r.cross)||'NONE'}</p>
 ${perfValid(f,x)?`<strong>SIM · ${escCdu(x.source)}</strong><p>V1 ${x.v1} · VR ${x.vr} · V2 ${x.v2} KT</p>N1 ${x.n1??'—'}% · ${balanceOK(f,x)?'CG '+x.cg+' %MAC / TRIM '+x.trim:'CG / TRIM MISSING'}<br>${x.model?'SIM STRIP · '+escCdu(x.intersection)+' · ':'ENTRY · '+escCdu(x.intersection)+' · '}Required ${x.required} m · TORA ${x.tora} / TODA ${x.toda} / ASDA ${x.asda} m`:'<p dir="rtl">اطلب بطاقة CLASSROOM أو استورد تقريراً مطابقاً. طول المدرج الفيزيائي لا يثبت المسافات المعلنة.</p>'}</div>`;
}
function efbCalc(f,i){
 const w=Air.wind({plan:{direction:+i.wdir,wind:+i.wspd}},Air.end(f,false).heading);
 return {headwind:(-w.along).toFixed(1),cross:(-w.cross).toFixed(1),
 ok:perfValid(f,f.efb?.external),reasons:['اطلب بطاقة CLASSROOM أو استورد تقريراً مطابقاً.']};
}


function importedRoute(f,json){
 if(json?.origin?.icao_code!==f.dep||json?.destination?.icao_code!==f.arr||!Array.isArray(json.navlog?.fix))throw Error('ROUTE');
 const fixes=json.navlog.fix;
 if(!fixes.length||fixes.length>400)throw Error('SIZE');
 let total=0;
 const number=(v,min,max)=>{
  if(!['number','string'].includes(typeof v)||!String(v).trim()||!Number.isFinite(+v)||+v<min||+v>max)throw Error('FIELD');
  return +v;
 };
 const points=fixes.map(p=>p.pos_lat==null||p.pos_long==null?null:[number(p.pos_lat,-90,90),number(p.pos_long,-180,180)]);
 const summary={};
 for(const [key,value] of Object.entries({departure:json.origin.plan_rwy,arrival:json.destination.plan_rwy,alternate:json.alternate?.icao_code,flight:json.general?.flight_number,registration:json.aircraft?.reg,altitude:json.general?.initial_altitude,block:json.fuel?.plan_ramp,zfw:json.weights?.est_zfw,tow:json.weights?.est_tow})){
  if(['number','string'].includes(typeof value)&&String(value).trim())summary[key]=String(value).trim().slice(0,32);
 }
 return {summary,points,loaded:Date.now(),cycle:String(json.params?.airac||'N/A').slice(0,16),
 route:String(json.general?.route||'').slice(0,2000),rows:fixes.map(p=>{
  if(typeof p.ident!=='string'||!/^[A-Z0-9_-]{1,16}$/i.test(p.ident))throw Error('FIX');
  total+=number(p.distance,0,20000);
  const opt=(v,max)=>v==null||v===''?'—':number(v,0,max);
  return [p.ident,String(p.via_airway||'').slice(0,16),total,opt(p.track_true,360),opt(p.track_mag,360),opt(p.time_total,864000),opt(p.fuel_plan_onboard,1000000)];
 }),units:String(json.params?.units||'?').slice(0,8)};
}
async function readNavlog(el){
 const f=f0(),rev=f.packet.rev,file=el.files[0];if(!file)return;
 try{
  if(file.size>5000000)throw Error();
  const r=importedRoute(f,JSON.parse(await file.text()));
  if(f!==f0()||f.packet.rev!==rev)return;
  if(f.motion?.useImport)return note('ألغِ تمرين المسار قبل استبدال الملف');
  r.rev=rev;f.referencePlan=r;delete f.fmc.coMod;delete f.fmc.companyId;delete f.fmc.refMod;delete f.fmc.refAct;f.fmc.refPage=0;saveF(f);render();
 }catch{note('راجع مطاري ملف SimBrief وبيانات المقاطع الرقمية. لم تتغير خطة المحاكي.')}
}
// Office ICAOs are training points at published airport reference positions.
function officeNavAvailable(f){
 return !!(f.office&&f.packet?.received&&f.plan?.via?.length&&
  !f.referencePlan&&!f.fmc.coMod&&!f.fmc.refAct&&!f.fmc.refMod&&!f.motion?.time&&!f.motion?.useImport);
}
function reviewOfficeNav(){
 const f=f0();
 if(!officeNavAvailable(f))return;
 let prev=f.dep;
 const fix=f.plan.via.map(ident=>{
  const [pos_lat,pos_long]=Fields[ident].coords;
  const distance=altDistance(prev,ident,true);
  const track_true=+sphereLeg(Fields[prev].coords,[pos_lat,pos_long],Fields[prev].coords).bearing.toFixed(1);
  prev=ident;
  return {ident,pos_lat,pos_long,distance,track_true,via_airway:'DCT'};
 });
 const plan=importedRoute(f,{origin:{icao_code:f.dep},destination:{icao_code:f.arr},
  general:{route:[f.dep,...f.plan.via,f.arr].join(' DCT ')},navlog:{fix}});
 Object.assign(plan,{officeARP:true,rev:f.packet.rev});
 f.referencePlan=plan;
 delete f.fmc.companyId;f.fmc.refPage=0;
 saveF(f);render();
}
function refPlanView(f){
 const r=f.referencePlan;
 const office=officeNavAvailable(f)?`<section class="card"><b>Dispatch · ARP SIM</b>
 <p dir="ltr">${[f.dep,...f.plan.via,f.arr].map(escCdu).join(' DCT ')}</p>
 <p>راجع المسار مع OFP. تستخدم النقاط مراكز المطارات من OurAirports للتدريب فقط. بعد المراجعة أدخل DCT واسم كل مطار وسيط في RTE 2 ثم EXEC. لا تُحمّل المراجعة أي إدخالات في CDU.</p>
 <button class="btn" onclick="reviewOfficeNav()">Review Dispatch VIA</button></section>`:'';
 return office+`<details ${r&&r.rev===f.packet.rev?'open':''}><summary>${r?.officeARP?'Dispatch · ARP SIM / OurAirports':'SimBrief · مقارنة مسار مستورد'}</summary>
 <p>اختر JSON مصرحًا لك باستخدامه. المقارنة لا تغيّر الخطة. يمكن تفعيل إسقاط تدريبي منفصل بعد إدخال المقاطع يدوياً في RTE REF، ولا تتحقق من صلاحية AIRAC.</p>
 <input id="navlogFile" type="file" accept=".json" onchange="readNavlog(this)">
 ${r&&r.rev===f.packet.rev?`<div dir="ltr" style="overflow:auto"><p>REV ${r.rev} · AIRAC ${escCdu(r.cycle)} · ${escCdu(r.route)}</p>
 ${compareBrief(f,r)}${routeSketch(r)}<table><tr><th>FIX</th><th>VIA</th><th>Σ NM</th><th>°T</th><th>°M</th><th>ETE s</th><th>Fuel ${escCdu(r.units)}</th></tr>
 ${r.rows.map(row=>'<tr>'+row.map((v,i)=>'<td>'+escCdu(i===2&&Number.isFinite(v)?+v.toFixed(3):v)+'</td>').join('')+'</tr>').join('')}</table></div>`:''}</details>`;
}


function crewReady(f,i){
 return f.trainingVersion!==18||!i||[0,1].every(j=>f.checks?.['review_'+i+'_'+j]);
}
function trainingReport(f){
 const logs=Array.isArray(f.crewLog)?f.crewLog:[],done=f.missionStep||0;
 const mistakes=logs.filter(x=>['CDU','EFB','SYSTEM','CHECK'].includes(x.kind));
 return `<details class="card"><summary>تقرير التدريب · ${done}/16</summary>
 <p>وقت الحركة ${Math.round(f.motion?.time||0)} ثانية · نبضات الأنظمة ${f.sysTime||0} · طلبات المساعدة ${f.helpCount||0}</p>
 <p>المحاولات المرفوضة ${mistakes.length} · اختلافات ترتيب التمرين ${logs.filter(e=>e.kind==='FLOW').length}</p>
 ${Object.entries({CDU:'راجع مصادر القيم ووحداتها قبل EXEC.',EFB:'طابق بيانات التهيئة مع المراجعة الحالية للوثائق.',SYSTEM:'تدرّب على التحقق من مصدر الطاقة والهواء قبل نقل المفتاح.',CHECK:'نفّذ التجهيز أولاً ثم تحقق من حالة الأجهزة.'}).filter(([k])=>mistakes.some(x=>x.kind===k)).map(([,t])=>`<p>${t}</p>`).join('')}
 ${Practice.retry(f)}<ol>${logs.map(e=>`<li>${Number(e.stage)+1} · ${escCdu(e.kind)} · <bdi>${escCdu(e.message)}</bdi></li>`).join('')}</ol></details>`;
}
function dashboard(list){
 const f=f0();
 return `<section class="logHead"><strong dir="ltr">737 NG · TRAINING / ${APP_BUILD}</strong>
 ${ambience.settings()}${progressLedger(list)}
 <p>الرحلات ${list.length} · مكتملة ${list.filter(x=>x.completed).length} · ساعات المحاكاة الحركية ${(list.reduce((a,x)=>a+(x.motion?.time||0),0)/3600).toFixed(2)}</p>
 ${f?`<bdi>${f.no} · ${f.dep} → ${f.arr} · ${f.missionStep||0}/16</bdi><progress value="${f.missionStep||0}" max="16"></progress>
 ${f.sys?sourcePanel(f):''}<button class="btn" onclick="resumeDeck()">استئناف آخر لوحة</button>${trainingReport(f)}`:''}
 </section>`;
}
function saveDesk(f){
 if(f?.trainingVersion!==18)return;
 f.desk={sp:UI.sp||'',page:UI.cduPage,activate:UI.routeActivate===f.id};
}
function loadDesk(f){
 UI.sp=f?.desk?.sp||'';UI.cduPage=f?.desk?.page||'IDENT';UI.routeActivate=f?.desk?.activate?f.id:false;
}
function resumeDeck(){
 const f=f0();if(!f)return;
 loadDesk(f);
 FlightDeck.open(f.lastPanel||'home');
}
function challenge(f,i){
 if(!f.sys||!f.ofp)return "";
 const s=f.sys||{},q=f.tq||{};
 const state=['',grid(s).ac.join(' / '),s.irsAligned?'NAV':'ALIGN',f.fmc?.v?.rwy,
  efbAccepted(f)?'IMPORTED':'CONFIG ONLY',s.apuRun?'APU AVAILABLE':'APU OFF',
  'ENG 1 '+engineData(f,1).phase+' / ENG 2 '+engineData(f,2).phase,
  f.ped?.xpdr,'FLAPS '+q.flaps,'ALT '+f.mcp?.altitude,'FUEL '+Math.round(fuelNow(f))+' KG',
  'ALT '+f.mcp?.altitude,'FLAPS '+q.flaps,q.speedBrake,q.parkingBrake?'BRAKE SET':'RELEASED',grid(s).any?'AC':'AC OFF'];
 if(i===8&&!f.motion?.air)return '<p>PM · '+(departureIssues(f,false).length?'HOLD':crewReady(f,i)?'CHECKED':'CHALLENGE')+'</p>';
 return i?`<p dir="ltr">PF · ${escCdu(state[i]||'—')} / PM · ${missionSteps(f)[i][2]()?'CHECKED STATE':'NOT READY'}</p>`:'';
}


// Fuel is accounted once, in Motion when enabled, otherwise in the ground ledger.
// The distribution is a synthetic loading exercise, not a 737 tank capacity model.
function tanks(f){
 const q=fuelNow(f),s=f.sys,b=s.distribution||{};
 const c=Math.min(q,b.center||0),l=Air.clamp((q-c+(b.delta||0))/2,0,q-c);
 return [l,c,q-c-l];
}
function fillCenter(v){
 const f=f0(),n=Number(v);
 if(!v.trim()||!Number.isFinite(n)||n<0||n>fuelNow(f)||f.motion?.time||f.sys.apuRun||f.sys.starts)return note('توزيع التدريب متاح قبل التشغيل فقط');
 if(f.plan?.wxModel&&f.packet){
  if(!f.packet.received||f.groundBurn||f.completed)return note('راجع طلب الوقود قبل التشغيل');
  Bag.open('EDIT');const order=document.querySelector('#centerOrder');
  if(order){order.value=n;order.focus()}
  return;
 }
 f.sys.distribution={center:n,delta:0,emptyL:n===fuelNow(f),emptyR:n===fuelNow(f)};saveF(f);render();
}
function pumpPath(s,i){
 const g=grid(s),left=+i===1,k=left?'L':'R',b=s.distribution||{};
 if(!g.ac[i-1]||s.loss?.['feed'+k])return null;
 const p=s.fuelSwitches;
 if(p?.['C'+k]&&b.center>0)return 1;
 if(s['pump'+k]&&!b['empty'+k]&&(!p||p[k+'F']||p[k+'A']))return left?0:2;
 return null;
}
function apuFlowKgH(f){return f.sys.apuRun?Air.flow(1,f)/2:0}
function drawFuel(f,h,a,b){
 const s=f.sys,t=tanks(f),d=f.motion;
 if(!h||!(a||b||s.apuRun))return 0;
 const initial=t.reduce((x,y)=>x+y,0);
 function drain(j,amount){
  if(j==null||!amount)return;
  t[j]=Math.max(0,t[j]-amount*h/3600);
 }
 // APU is an illustrative scenario load of one half of a simulated idle engine.
 if(s.apuRun)drain(0,apuFlowKgH(f));
 drain(pumpPath(s,1)??(s.xfeed?pumpPath(s,2):null),a);
 drain(pumpPath(s,2)??(s.xfeed?pumpPath(s,1):null),b);
 const used=Math.max(0,initial-t.reduce((x,y)=>x+y,0));
 s.distribution={center:t[1],delta:t[0]-t[2],emptyL:!t[0],emptyR:!t[2]};
 if(d){d.fuel=Math.max(0,d.fuel-used);d.burn+=used}
 else f.groundBurn=(f.groundBurn||0)+used;
 if(!t[0]&&s.apuRun){s.apuRun=s.apuGen=false;s.apuPhase='FUEL LOST';s.apuSelector='OFF'}
 for(const i of [1,2])if(!fuelFeed(s,String(i))&&s['eng'+i]==='run'&&(!t[i===1?0:2]||!fuelNow(f))){
  s['eng'+i]='off';s['gen'+i]=false;
  if(s.starts)delete s.starts[i];
 }
 return used;
}
function fuelPanel(f){
 const [l,c,r]=tanks(f);
 return `<div dir="ltr" class="systemsLine"><b>1 · ${l.toFixed(1)} kg</b><b>CTR · ${c.toFixed(1)} kg</b><b>2 · ${r.toFixed(1)} kg</b><b>Δ ${(l-r).toFixed(1)} kg</b><b>GW ${Math.round(f.loadsheet.zfw+fuelNow(f))} kg</b></div>`;
}
function cabinTick(f,h){
 const d=f.motion,s=f.sys;
 if(!s||!d)return;
 const c=d.cabin??={alt:d.alt,rate:0,diff:0,valve:1};
 const air=!s.loss?.leak&&(packActive(s,'packL')||packActive(s,'packR'));
 const aim=s.fltAlt>0?Air.clamp((d.alt-s.landAlt)/Math.max(1,s.fltAlt-s.landAlt),0,1):0;
 const target=!d.air||!air||!s.fltAlt?d.alt:Math.min(d.alt,s.landAlt+aim*(8000-s.landAlt));
 // First-order educational controller. No operational limits or warning thresholds.
 const prev=c.alt;
 c.valve=!air||!d.air?1:s.pressMode==='MAN'?(s.outflow??1):Air.clamp(.5+(target-c.alt)/3000,0,1);
 c.alt+=(!d.air||!air?d.alt-c.alt:s.pressMode==='MAN'?(c.valve-.5)*3000:target-c.alt)*(1-Math.exp(-h/60));
 c.alt=Air.clamp(c.alt,-1000,Math.max(d.alt,prev));c.rate=60*(c.alt-prev)/h;
 c.diff=(Air.atmosphere(c.alt).p-Air.atmosphere(d.alt).p)/6894.757;
}
function cabinText(f){
 const c=f.motion?.cabin;
 return c?`SIM CABIN ${Math.round(c.alt)} FT · ${Math.round(c.rate)} FPM · Δ ${c.diff.toFixed(2)} PSI · OUTFLOW ${Math.round(c.valve*100)}%`:'SIM CABIN · DYNAMIC MODE';
}
function servicePanels(f){
 const s=f.sys;
 return `<div data-fuel>${fuelPanel(f)}</div><div data-cabin dir="ltr">${cabinText(f)}</div>
 ${s.pressMode==='MAN'?`<label>SIM OUTFLOW<input type="range" value="${(s.outflow??1)*100}" onchange="f0().sys.outflow=Number(this.value)/100;saveF(f0())"></label>`:''}
 ${exam(f)||ovMode==='pilot'?'':`<label>توزيع فقط قبل التشغيل · SIM CENTER KG<input id="centerLoad" type="number" min="0" onchange="fillCenter(this.value)"></label>`}`;
}
function refreshMeters(f){
 document.querySelectorAll('details[open] [data-duct]').forEach(el=>el.innerHTML=ductMap(f.sys));
 const ready=document.querySelector('[data-ready]');
 if(ready)ready.outerHTML=readinessView(f);
 Crew.refresh(f);
 if(document.querySelector('#paths'))FlightDeck.live(f);
 const upper=document.querySelector('[data-upper]');
 if(upper)upper.innerHTML=grid(f.sys).any?engines(f):'';
 const tick=document.getElementById('ticks');if(tick)tick.textContent=f.sysTime||0;
 document.querySelectorAll('[data-fuel]').forEach(el=>el.innerHTML=fuelPanel(f));
 document.querySelectorAll('[data-cabin]').forEach(el=>el.textContent=cabinText(f));
 document.querySelectorAll('[data-motors]').forEach(el=>el.innerHTML=motorPanel(f));
}

 // User-initiated Web Audio. Tones are generated, never recordings of alerts.
const ambience=(()=>{
 const levels={controls:30,apu:15,engines:20,starter:20,air:10,pumps:10,alerts:20,voice:0};
 let ctx,timer,previous;
 const loops={};
 const labels=['المفاتيح','APU','المحركات','Starter','التهوية','المضخات','تنبيه تدريبي','صوت محلي للمدرب والقائمة'];
 function settings(){
  return `<details class="card"><summary>الإضاءة والصوت · مؤثرات تدريبية</summary>
   <button class="btn" onclick="document.body.classList.toggle('night')">Day / Night</button>
   <button class="btn" id="audioMode" aria-pressed="${!!ctx}" onclick="ambience.toggle(this)">Audio ON / OFF</button>
   <div class="fields">${Object.keys(levels).map((k,i)=>`<label>${labels[i]}<input type="range" min="0" max="100" value="${levels[k]}" oninput="ambience.volume('${k}',this.value)"></label>`).join('')}</div>
   الأصوات مولدة للتدريب. تتطلب القراءة الصوتية توفر صوت محلي باللغة المطلوبة.</details>`;
 }
 function tone(k,hz,vol,length){
  if(!ctx)return;
  const t=ctx.currentTime;
  if(!loops[k]){
   const o=ctx.createOscillator(),g=ctx.createGain();
   o.connect(g);g.connect(ctx.destination);g.gain.value=0;o.start();
   loops[k]={o,g};
  }
  const {o,g}=loops[k];
  o.frequency.setTargetAtTime(hz,t,.06);
  g.gain.cancelScheduledValues(t);
  g.gain.setTargetAtTime(vol*levels[k]/100,t,length?.003:.12);
  if(length)g.gain.setTargetAtTime(0,t+length,.012);
 }
 function update(){
  const f=f0(),s=f?.sys;
  const on=s&&!f.pauseSys&&!f.completed;
  const n=on?[engineData(f,1),engineData(f,2)]:[];
  const rpm=Math.max(0,...n.filter(e=>e.run).map(e=>e.n1));
  tone('engines',45+rpm, rpm?.13:0);
  tone('starter',340,n.some(e=>e.valve==='OPEN')?.08:0);
  tone('apu',207,on&&s.apuRun?.07:0);
  tone('pumps',116,on&&(pumpPath(s,1)!=null||pumpPath(s,2)!=null)?.06:0);
  tone('air',88,on&&(packActive(s,'packL')||packActive(s,'packR'))?.06:0);
  const faults=(s?.warn?.length||0)+(s?Crew.alertState(f).length:0),ap=f?.motion?.ap;
  if(previous?.f===f&&f&&(previous.ap&&!ap||faults>previous.faults))tone('alerts',previous.ap&&!ap?582:764,.14,.16);
  previous={f,ap,faults};
 }
 function toggle(el){
  if(ctx){
   clearInterval(timer);ctx.close();ctx=null;previous=null;
   for(const k in loops)delete loops[k];
   window.speechSynthesis?.cancel();
  }else{
   if(!window.AudioContext)return note('Web Audio غير متاح');
   ctx=new AudioContext();ctx.resume();update();timer=setInterval(update,250);
  }
  el.setAttribute('aria-pressed',String(!!ctx));
 }
 let transmission;
 function stopRadio(){
  if(transmission){transmission.onerror=null;transmission=null;window.speechSynthesis?.cancel()}
 }
 function radio(entry,fail){
  const synth=window.speechSynthesis;
  const voices=synth?.getVoices().filter(v=>v.localService&&/^en(-|$)/i.test(v.lang));
  if(!voices?.length||!entry?.text)return fail();
  const station=String(entry.station||'ATC');
  // Rotate by English locale, independent of device order and duplicate voices.
  const locales=new Map();
  for(const voice of voices){
   const key=voice.lang.toLowerCase(),old=locales.get(key);
   if(!old||String(voice.voiceURI||voice.name)<String(old.voiceURI||old.name))locales.set(key,voice);
  }
  const choices=[...locales.keys()].sort();
  const slot=['Clearance Delivery','Ground','Tower','Departure','Center','Arrival','Approach','Arrival Ground'].indexOf(station);
  const selected=locales.get(choices[Math.max(0,slot)%choices.length]);
  const phrase=[station,entry.callsign,entry.text].join(', ').replace(/\d+/g,n=>' '+n.split('').join(' ')+' ').replace(/runway ([\d ]+)([LRC])\b/gi,(_,n,k)=>'runway '+n+({L:'left',R:'right',C:'center'})[k.toUpperCase()]);
  stopRadio();
  const a=transmission=new SpeechSynthesisUtterance(phrase);
  a.voice=selected;a.lang=a.voice.lang;
  a.onend=()=>{if(transmission===a)transmission=null};
  a.onerror=()=>{if(transmission===a){transmission=null;fail()}};
  synth.speak(a);
 }
 function speak(text){
  if(transmission)return false;
  if(!ctx||!levels.voice||!text||!window.speechSynthesis)return false;
  const lang=/[ء-ي]/.test(text)?'ar':'en';
  const v=speechSynthesis.getVoices().find(x=>x.localService&&x.lang.startsWith(lang));
  if(!v)return false;
  const a=new SpeechSynthesisUtterance(text);a.voice=v;a.lang=v.lang;a.volume=levels.voice/100;
  speechSynthesis.cancel();speechSynthesis.speak(a);return true;
 }
 document.addEventListener('click',e=>{
  if(!ctx)return;
  const b=e.target.closest('button');
  if(b?.closest('.flightdeck'))tone('controls',930,.1,.016);
  if(b?.classList.contains('review'))speak(b.innerText);
 });
 return {radio,stopRadio,settings,toggle,speak,volume(k,v){levels[k]=+v;if(k==='voice'&&!+v)window.speechSynthesis?.cancel()}};
})();

// V-speeds are a crew cross-check, not a command to the MCP or autothrottle.
function clearSpeedEntries(f){
 for(const table of [f.fmc?.v,f.fmc?.p]){
  if(table)for(const key of ['v1','vr','v2','n1to','toCG'])delete table[key];
 }
}
function speedStrip(f,y){
 const r=Arrival.entered(f);
 if(r&&f.missionStep>=11&&f.missionStep<=13)return `<text x="144" y="${y}" fill="#8df6c3" style="font-size:10px">VREF ${r.vref} KT · F${r.flaps}${r.sim?' · SIM APP '+r.vapp:''}</text>`;
 if(!f.fmc?.to||!efbAccepted(f)||(f.missionStep||0)>8)return '';
 const e=f.efb.external;
 if(['v1','vr','v2'].some(k=>+f.fmc.v[k]!==e[k]))return '';
 return `<text x="144" y="${y}" fill="#8df6c3" style="font-size:10px">V1 ${e.v1} · VR ${e.vr} · V2 ${e.v2}</text>`;
}

// Rebuild derived wind and performance fields on import. Never trust serialized results alone.
function restoreRelease(f){
 const e=f.efb;
 if(!e||!f.packet||!f.plan){resetEfbTrust(f);return}
 const input=efbInputs(f),signature=efbSig(f,input);
 if(e.resSig!==signature||efbValidate(f,input).length||!f.loadsheet.ok){
  resetEfbTrust(f);return;
 }
 if(e.external&&!perfValid(f,e.external)){resetEfbTrust(f);return}
 e.result=efbCalc(f,input);
 if(!e.external||e.acceptedSig!==signature||!f.efbDone){
  delete e.acceptedSig;f.efbDone=false;
 }
 if(e.external||e.reviewed!==signature||!configMatch(input))delete e.reviewed;
 const m=f.fmc;
 if(!m)return;
 const valid=configReady(f)&&m.dep&&m.perf&&m.rte&&m.v?.rwy===input.rwyDes&&
  efbMatchFmc(f,m.v.flaps,m.v.towGW)&&(!e.external||['v1','vr','v2'].every(k=>+m.v[k]===e.external[k]));
 if(!valid)m.to=false;
 if(!efbAccepted(f)||!e.external?.n1||+m.v?.n1to!==e.external.n1)m.n1=false;
}
// Optional synthetic straight push from an exercise stand. Distances are local only.
const Tug=(()=>{
 function panel(f){
  const d=f.motion,t=d?.tug;
  if(!d||f.missionStep!==6||(!t&&d.radio!==1)||t?.state==='clear')return '';
  const action=(k,v)=>`<button class="btn" onclick="Tug.act('${k}')">${v}</button>`;
  if(!t)return `<section class="card">SIM · الموقف الافتراضي يسمح بالخروج المباشر. لتجربة سحب مستقيم قبل التشغيل اختر موقف السحب بعد ضبط Ground. ${action('request','Request pushback')}</section>`;
  const q=tqState(f);
  return `<section class="card" id="tug"><b>SIM ONLY • Ground / Tug</b>
   <p dir="ltr">${escCdu(f.no)} · ${t.state.toUpperCase()} · BRAKE ${q.parkingBrake?'SET':'RELEASED'} · <span id="metres">${t.m}</span> m / 30 m</p>
   ${t.state==='approval'?`<p dir="ltr">Pushback approved, face training axis.</p><input value="${escCdu(t.draft||'')}" id="pushReply" dir="ltr" placeholder="Read back + callsign">${action('read','Read back')}`:
    t.state==='attached'?'افصل الطاقة الخارجية وتحقق من المصدر البديل. الطاقم يطلب تحرير الفرامل.'+action('move','Brakes released, commence push'):
    t.state==='moving'?'سحب مستقيم على محور محلي. راقب العدّاد ثم ثبّت الفرامل.':
    'توقف الجرار. ثبّت الفرامل قبل تأكيد فصل معدات السحب.'+action('disconnect','Brakes set, disconnect tug')}
   ${t.state==='moving'&&d.radio===1&&!t.startOK?action('crew','Ground crew · Confirm clear for start'):''}
   ${t.startOK?'<p>CREW CLEAR · '+(d.radio>=2?'START APPROVED':'اطلب تصريح التشغيل من Ground وأعد قراءته')+'</p>':''}
   ${t.state!=='approval'&&t.state!=='stopped'?action('pause',f.pauseSys?'Resume':'Pause'):''}
  </section>`;
 }
 function act(k){
  const f=f0(),s=f.sys,d=f.motion,t=d?.tug,q=tqState(f);
  if(!d||f.missionStep!==6||(!t&&d.radio!==1)||d.air)return;
  const fail=()=>note('SIM TUG • راجع النداء وACTIVE والتغذية والفرامل ومرحلة السحب.');
  if(k==='pause'){runClock();return}
  if(k==='move'&&(gpuBlocked(s)||rampIssues(f).length)){Training.mark(f,'TOW');examFault(f,'TOW • GPU / CREW');saveF(f);return note('TOW • '+(gpuBlocked(s)?'GPU CABLE':rampIssues(f).join(' / ')))}
  if(!t&&k==='request'&&q.parkingBrake&&busPower(s)&&f.ped?.com1===Sim.assignment(f)?.frequency&&!d.requested)d.tug={state:'approval',m:0};
  else if(k==='read'&&t?.state==='approval'&&busPower(s)&&f.ped?.com1===Sim.assignment(f)?.frequency){
   t.draft=document.querySelector('#pushReply').value;
   const issue=checkReply(f.no,t.draft,['PUSHBACK APPROVED','APPROVED PUSHBACK']);
   if(issue){logCrew(f,'CHECK',issue);saveF(f);return note(issue)}
   delete t.draft;
   t.state='attached';
  }else if(k==='move'&&t?.state==='attached'&&!s.cart&&!q.parkingBrake&&!gpuBlocked(s)&&busPower(s)&&!q.thrust1&&!q.thrust2){t.state='moving';f.pauseSys=false}
  else if(k==='crew'&&t?.state==='moving'&&d.radio===1&&!gpuBlocked(s)&&busPower(s))t.startOK=true;
  else if(k==='disconnect'&&t?.state==='stopped'&&q.parkingBrake)t.state='clear';
  else return fail();
  logCrew(f,'TUG',d.tug.state);saveF(f);render();
 }
 function tick(f){
  const t=f.motion?.tug;
  if(t?.state!=='moving')return;
  if(f.tq.parkingBrake||gpuBlocked(f.sys)||!busPower(f.sys)||f.tq.thrust1||f.tq.thrust2){t.state='attached';delete t.startOK;render();return}
  t.m=Math.min(30,t.m+1);
  const el=document.querySelector('#metres');if(el)el.textContent=t.m;
  if(t.m===30){delete t.startOK;t.state='stopped';logCrew(f,'TUG','STOP');render()}
 }
 return {panel,act,tick};
})();

// Virtual classroom airframe. See CLASSROOM.md for units and assumptions.
function classroomLoad(l,distributed=false,centerKg=0){
 const a=Math.round(l.pax*.25),b=Math.round(l.pax*.4),c=l.pax-a-b,front=Math.round(l.cargo*.6);
 const bags=distributed?10*l.pax:0;
 const moment=AC.OEW*25+(AC.PAX_KG-(distributed?10:0))*(-80*a+20*b+110*c)-60*front+120*(l.cargo-front)+30*bags;
 const cgAt=m=>{
  const fuel=m-l.zfw,center=distributed?Math.min(fuel,centerKg):0;
  return +((moment+(fuel-center)*24+center*18)/m).toFixed(2);
 };
 const cg=cgAt(l.tow);
 return {a,b,c,front,cg,zCG:cgAt(l.zfw),ldCG:cgAt(l.ldw),trim:labTrimFor(cg)};
}
function classroomReport(f,i=efbInputs(f),model='LAB2',rating=issuedRating){
 const l=f.loadsheet,b=classroomLoad(l,model==='LAB2'&&!!f.plan?.wxModel,f.centerOrder||0);
 const entry=i.intersection||'FULL';
 if(!f.plan||!['FULL','SIM-500'].includes(entry)||model==='LAB1'&&(!configMatch(i)||entry!=='FULL'))return null;
 if(!['5','10','15'].includes(i.flaps)||i.cond!=='DRY'||+i.oat!==20||+i.qnh!==1013||efbValidate(f,i).length||!l.ok||+i.tow!==l.tow||i.rwyDes!==f.plan?.departure||
    f.disp.status!=='accepted'||![b.zCG,b.cg,b.ldCG].every(x=>x>=15&&x<=35))return null;
 const solution=stripRun(f,i,l.tow,model,20,false,rating);
 if(!solution)return null;
 const {v1,vr,v2,n1,required,strip}=solution;
 return {...perfTemplate(f),...(rating==='STATIC1'?{}:{ratingVersion:rating}),inputs:i,intersection:entry,source:'CLASSROOM '+(model==='LAB1'?1:2)+' · fictional strip / virtual aircraft · NOT BOEING',model,
   zfw:l.zfw,block:f.ofp.block,...b,minCG:15,maxCG:35,minTrim:3,maxTrim:7,
   v1,vr,v2,n1,required,tora:strip,toda:strip,asda:strip};
}
function stripRun(f,i,weight,model,comparisonOAT=20,measure=false,rating=issuedRating){
 const entry=i.intersection||'FULL';
 if(!['FULL','SIM-500'].includes(entry))return null;
 const end=Air.end(f,false),air=Air.atmosphere(end.elev),wind=Air.wind(f,end.heading);
 // Compare to LAB2 baseline at constant pressure. The flight itself retains the original ISA profile.
 const ratio=(273.15+comparisonOAT)/293.15;
 air.rho/=ratio;air.a*=Math.sqrt(ratio);
 const polar=tas=>Air.polar(weight,air.rho,tas,0,+i.flaps,0,1);
 const stall=polar(0).stall;
 const vr=Math.ceil(Air.ias(stall*1.1,air)),v2=Math.ceil(Air.ias(stall*1.2,air));
 const strip=+i.rwyLen-(entry==='FULL'?0:500),n1=+Air.spoolTarget(model==='LAB1'?1:ratingLever(i)).toFixed(1),dt=.1;
 let burn=0,gs=0,dist=0,rpm=Air.spoolTarget(0),v1=0,stop=0;
 for(let n=0;n<1200;n++){
  const forward=gs/Air.kt-wind.along;
  const speed=Air.ias(Math.max(0,forward),air);
  if(speed>=v2)break;
  if(speed<vr&&dist+gs*2+gs*gs/10<=strip){
   v1=Math.floor(speed);stop=dist+gs*2+gs*gs/10;
  }
  rpm=Math.min(n1,rpm+Air.spoolRate*dt);
  if(measure)burn+=2*Air.flow(Math.max(1,Air.netThrust(air.rho,rpm)/2),f)*dt/3600;
  const acc=(Air.netThrust(air.rho,rpm)-polar(Math.hypot(forward,wind.cross)).drag)/weight-.12;
  gs=Math.max(0,gs+acc*dt);dist+=gs*dt;
  if(dist>strip||n===1199)return null;
 }
 const required=Math.ceil(Math.max(dist,stop));
 if(!v1||!(v1<vr&&vr<v2)||required>strip)return null;
 return {v1,vr,v2,n1,required,strip,burn,accelerate:Math.ceil(dist),stop:Math.ceil(stop)};
}
function stripLimit(f,i){
 const limits=[['MTOW',AC.MTOW],['MZFW + T/O fuel',AC.MZFW+f.ofp.fuel.tof],['MLW + trip',AC.MLW+f.ofp.trip]];
 const [factor,cap]=limits.sort((a,b)=>a[1]-b[1])[0];
 let lo=f.loadsheet.tow,hi=cap;
 while(lo<hi){
  const mid=Math.ceil((lo+hi)/2);
  if(stripRun(f,i,mid,'LAB2'))lo=mid;else hi=mid-1;
 }
 return {kg:lo,factor:lo===cap?factor:'SIM STRIP'};

}
// Keep historical reports readable. Gate new offers against the live declaration.
function classroomIssue(f,i=efbInputs(f)){
 if(!f.packet?.declared)return '';
 const intersection=i.intersection||'FULL';
 if(intersection!=='FULL')return 'EXTERNAL REPORT REQUIRED';
 const strip=+i.rwyLen;
 return departureReferenceIssue(f,{intersection,tora:strip,toda:strip,asda:strip});
}
function requestClassroom(){
 const f=f0(),issue=classroomIssue(f);
 if(issue)return note('CLASSROOM · CHECK DECLARED · '+issue);
 const r=classroomReport(f);
 if(!r||!perfValid(f,r)||!balanceOK(f,r))return note('راجع قبول الخطة ومدرج المغادرة والوزن الدقيق وتهيئة التمرين. قد تكون المسافة أو حدود الاتزان غير كافية.');
 storePerformance(f,{...r,ratingVersion:issuedRating});
}
// Dispatch forecast. Until the roll, reserve only the unspent taxi allowance.
// Steady-state scenario estimate only. Integrate the remaining vector
// segments and final independently, without altering the OFP or controls.
function vectorBurn(f,arrival){
 const d=f.motion,rw=Air.end(f),left=Math.max(0,arrival.remaining);
 if(!left)return 0;
 const flap=Arrival.entered(f)?.flaps??(f.tq.flaps===40?40:30);
 const {app,kg}=Arrival.speeds(f,flap);
 const gate=Math.min(left,9.6),level=Math.min(left,22)-gate;
 let burn=0;
 function segment(nm,course,ias,alt,angle,flaps,gear){
  if(nm<=0)return;
  const a=Air.atmosphere(alt),tas=Air.tas(ias,a),wind=Air.flightWind(f,course);
  const horizontal=tas*Math.cos(angle);
  const gs=Math.sqrt(Math.max(0,horizontal**2-wind.cross**2))+wind.along;
  if(Math.abs(wind.cross)>=horizontal||gs<=0){burn=NaN;return}
  const drag=Air.polar(kg,a.rho,tas,0,flaps,0,gear).drag;
  const thrust=Math.max(1,(drag-kg*Air.g*Math.sin(angle))/2);
  burn+=nm*(2*Air.flow(thrust,f)+apuFlowKgH(f))/gs;
 }
 const alt=f.ofp.intercept||3000;
 const vectorIAS=d.speedInt?mcpState(f).ias:d.speed;
 if(arrival.step===0)segment(arrival.leg.dist,arrival.leg.bearing,vectorIAS,alt,0,d.flapActual,Crew.gear(f));
 if(arrival.step<2)segment(arrival.step===0?16:arrival.leg.dist,
    sphereLeg(arrival.base,arrival.join,arrival.base).bearing,vectorIAS,alt,0,d.flapActual,Crew.gear(f));
 // Configuration planned from approach handover to the 9.6 NM gate.
 segment(level,rw.heading,app,alt,0,flap,1);
 segment(gate,rw.heading,app,(Math.min(alt,d.alt)+rw.elev)/2,3*Math.PI/180,flap,1);
 return Number.isFinite(burn)?burn:null;
}
function arrivalFuel(f){
 const d=f.motion,pre=!d?.air&&!d?.touch&&(f.missionStep||0)<8;
 const allowance=pre?Math.max(0,f.ofp.taxi-(f.ofp.block-fuelNow(f))):0;
 const arrival=d?.air&&Motion.activeArrival(f);
 if(arrival){
  const left=Math.max(0,arrival.remaining);
  if(d.alt<=(f.ofp.intercept||3000)+100&&f.sys.eng1==='run'&&f.sys.eng2==='run'){
   const burn=vectorBurn(f,arrival);
   if(burn!==null)return Math.round(fuelNow(f)-burn);
  }
  return Math.round(fuelNow(f)-Air.remaining(f,f.nm-left));
 }
 // Estimate extra track at current flow and GS. No turn or wind forecast.
 if(d?.air&&(d.ga||d.attempts&&f.missionStep===12)&&d.gs>0){
  const gate=Math.min(9.6,Math.max(0,f.nm-d.along));
  const extra=Math.max(0,Assessment.missed(f).path-gate);
  return Math.round(fuelNow(f)-extra*(d.ff1+d.ff2)/d.gs-Air.remaining(f,f.nm-gate));
 }
 return Math.round(fuelNow(f)-allowance-Air.remaining(f,d?.along||0));
}
function massCheck(f,tow,zfw=f.loadsheet.zfw){
 const l=f.loadsheet,F=f.ofp.fuel||fuelOf(f);
 return Number.isInteger(tow)&&tow>zfw&&tow===l.tow&&zfw===l.zfw&&
   zfw+F.tof===tow&&F.tof===F.block-F.taxi&&l.ramp===zfw+F.block&&l.ramp-F.taxi===tow&&l.ok;
}
function fieldAdvice(f,m,pg){
 if(exam(f))return '';
 const w=fmcVal(m,'towGW'),l=f.loadsheet,F=f.ofp.fuel;
 if(pg==='TAKEOFF REF'){
  if(!m.perf)return '<p>أكمل PERF INIT أولاً من LOAD وFUEL وOFP. لا تنقل سرعات الإقلاع الآن.</p>';
  if(!efbAccepted(f))return '<p>لا توجد بطاقة أداء مقبولة. راجع تهيئة EFB. تأكيد الرفارف للتدريب الأرضي لا يسمح بالإقلاع.</p>';
  return '<p>طابق FLAPS وV1 وVR وV2 مع بطاقة EFB المقبولة. راجع CG من LOAD وضبط الموازن الفعلي في التمرين.</p>';
 }
 if(pg==='PERF INIT'&&F)return `<div class="letter" dir="ltr">LOAD · ZFW ${l.zfw} + T/O FUEL ${F.tof} = TOW ${l.tow} KG<br>RAMP ${l.ramp} − TAXI ${F.taxi} · GW NOW ${Math.round(l.zfw+fuelNow(f))} KG
 ${w!==undefined&&!massCheck(f,+w)?`<p class="bad">CHECK TOW · ${escCdu(w)} → ${l.tow} KG ${+w===F.tof?' · FUEL ONLY':''}</p>`:''}
 <p dir="rtl">طابق وزن الإقلاع المخطط مع LOAD. الوزن الحالي يتغير مع الاستهلاك. ${Number.isInteger(f.office?.costIndex)?'أدخل ZFW في 3L أو GW الحالي في 1L. نستخدم كغ كاملة للتدريب. اقرأ RSV من FUEL. سياسة التمرين تجمع Alternate وFinal. أدخل CI من OFP.':'خانة FINAL هي احتياطي الخطة النهائي في التمارين القديمة.'}</p></div>`;
 if(pg==='RTE REF')return '<p>أدخل VIA يساراً وTO يميناً من '+(navRows(f).length?'سجل المسار المستورد':'علامات OFP التدريبية مع DCT')+'. استخدم DEL ثم مفتاح السطر للحذف. يمنع الانقطاع تنفيذ MOD. يُبقي ERASE المسار السابق.</p>';
 if(simGate(f)&&!f.groundStand&&pg==='POS INIT'&&!UI.cduError)return '<p>أدخل Gate من ASSIGN في 3L بعد REF AIRPORT. رقم البوابة مختلف عن الموقف. الإحداثيات المعروضة مرجع المطار التدريبي فقط.</p>';
 if(f.groundStand&&['POS REF','POS INIT'].includes(pg)&&!UI.cduError)return '<p>الموقف من Ground Operations في التكليف. أدخل المطار في 2L والموقف في 3L. قارن 3R بموقع GPS التدريبي ثم انسخ الموقع إلى 4R. لا تستخدم مرجع المطار بدلاً من الموقف.</p>';
 if(pg==='POS REF')return '<p>إحداثيات ARP من سجل المطار في التمرين. انسخ من 4L أو 5L ثم PREV أو 6L. قارن Scratchpad قبل الإدخال في 4R. هذه ليست قراءة GPS حقيقية.</p>';
 if(pg==='POS INIT'&&UI.cduError==='ENTER IRS POS')return '<p>'+(!UI.sp?'لا يوجد موقع في Scratchpad.':!/^([NS]\d{4}\.\d[EW]\d{5}\.\d)$/.test(UI.sp.replace(/\s/g,''))?'صيغة الإحداثيات غير صحيحة.':'الموقع لا يطابق مرجع مطار المغادرة في التمرين.')+' اضغط CLR ثم NEXT وانسخ من 4L. ارجع عبر PREV وأدخل في 4R.</p>';
 if(pg==='POS INIT')return '<p>الموقع من GPS POS التدريبي. 11.40.9–12 · مطار المرجع اختياري في 2L. استخدم NEXT ثم 4L للنسخ وPREV ثم 4R لإدخال الموقع دون EXEC. راقب اكتمال المحاذاة للطرفين.</p>';
 if(f.missionStep===3&&m.rte&&m.dep)return '<p>اكتمل إدخال المسار والمدرج. راجع بندي PM وأكد المرحلة الرابعة في Checklists قبل متابعة التدريب.</p>';
 return '';
}

// Dimensionless exercise controls only. These ratios are not engine ratings.
function ratingLever(i){
 const percent={TO:100,'TO-1':92,'TO-2':84}[i.thrust]-(i.aice==='ON'?4:0)-(i.packs==='ON'?2:0);
 return percent/100;
}
function compareLab(f,i){
 if(!f.plan||efbValidate(f,i).length||f.disp.status!=='accepted')return '';
 const end=Air.end(f,false);
 if(!['FULL','SIM-500'].includes(i.intersection||'FULL')){
  return Bag.declaredView(f)+'<p>التقاطع المحدد يتطلب تقريراً خارجياً مطابقاً. لا توجد هندسة موثقة لنقل موقع الطائرة إلى التقاطع.</p>';
 }
 if(classroomIssue(f,i))return Bag.declaredView(f);
 const chosen=classroomReport(f,i);
 const limit=chosen?stripLimit(f,i):null;
 const run=chosen?stripRun(f,i,f.loadsheet.tow,'LAB2'):null;
 return `${limit?`<p dir="ltr">SIM · acceleration ${run.accelerate} m · stop case ${run.stop} m · weight ceiling ${limit.kg} KG · ${limit.factor}</p><p>حد للكتلة والأرض فقط مع وقود الخطة الحالي. أي تعديل للحمولة يتطلب إعادة حساب التوازن والوقود.</p>`:''}<details><summary>مقارنة الرفارف والدفع · SIM ONLY</summary>
 ${Bag.declaredView(f)}
 <p dir="ltr">737-800 NG · CFM56-7B virtual · ${end.elev} FT THR · level strip · ${i.intersection||'FULL'} · LDA unknown</p>
 <p>مصدر الطول الهندسي OurAirports وفق لقطة المشروع. مسافات التمرين متساوية على شريط مستوٍ افتراضي. SIM-500 يخصم 500 م من بدايته. لا تتوفر بيانات عوائق أو أعطال محرك أو قيود تشغيلية. المقارنة لا تعدّل الأجهزة.</p>
 ${chosen?`<p>تأثير الحرارة وحدها عند ضغط ثابت مقارنة ببطاقة 20°C. للتجربة فقط، لا تتغير النشرة أو البطاقة أو أجواء الرحلة.</p><p dir="ltr">${[0,20,40].map(t=>{
   const r=stripRun(f,i,f.loadsheet.tow,'LAB2',t);
   return t+'°C → '+(r?r.required+' m':'OUTSIDE STRIP');
 }).join(' · ')}</p>`:''}
 <button class="btn" aria-expanded="false" onclick="compareOptions(this)">Optimization · 36 / Manual</button><div class="labOptions"></div></details>`;
}

function navRows(f){
 const p=f.referencePlan;
 return p&&p.rev===f.packet?.rev?p.rows:[];
}
// Local training catalogue. A saved entry cannot supply coordinates or replace the current OFP.
function routeRows(f){
 const rows=navRows(f);
 return rows.length?rows:DWPS.map((name,j)=>[name,'DCT',Math.round(f.nm*(j+1)/5),'—']);
}
function routeSignature(f){
 return JSON.stringify([f.dep,f.arr,f.plan?.departure,f.plan?.arrival,f.plan?.via,f.nm,routeRows(f).map(r=>r.slice(0,3)),navRows(f).length?[f.referencePlan.cycle,f.referencePlan.points]:null]);
}
function routeBook(){
 try{
  const items=JSON.parse(localStorage.getItem(KEY+'_company')||'[]');
  return Array.isArray(items)?items.filter(x=>x&&/^[A-Z0-9]{1,10}$/.test(x.id)&&typeof x.sig==='string'):[];
 }catch{return []}
}
function validRouteDistances(rows){
 return rows.every((r,j)=>Number.isFinite(r[2])&&(j?r[2]>rows[j-1][2]:r[2]>=0));
}
function validSegments(f,segments){
 return !!segments&&validRouteDistances(routeRows(f))&&routeRows(f).every((r,j)=>segments[j]?.to===r[0].toUpperCase()&&segments[j]?.via===String(r[1]||'DCT').toUpperCase());
}
function storeCompany(){
 const f=f0(),m=fmc(f),list=routeBook(),id=document.getElementById('companyId').value.trim().toUpperCase();
 if(!/^[A-Z0-9]{1,10}$/.test(id)||list.some(x=>x.id===id))return note('CHECK NAME · 1–10 A–Z / 0–9 · UNIQUE');
 if(!m.rte||m.refMod||cduPending(f)||!validSegments(f,m.refAct))return note('CHECK ACTIVE VIA / TO');
 try{
  list.push({id,sig:routeSignature(f),segments:m.refAct});
  localStorage.setItem(KEY+'_company',JSON.stringify(list));
 }catch{return note('ROUTE STORAGE UNAVAILABLE')}
 note('SAVED · '+id);
}
function companyView(f){
 const names=routeBook().filter(x=>x.sig===routeSignature(f)).map(x=>escCdu(x.id));
 return `<details id="coLibrary"><summary>CO ROUTE · مكتبة التدريب المحلية</summary>
 <p>أدخل VIA وTO من الخطة في NEXT ثم EXEC. احفظ المسار المنفّذ باسم فريد في هذا المتصفح. للاستدعاء أدخل الاسم في RTE 2L وراجع المسار قبل EXEC. أدخل رقم الرحلة يدوياً. لا توجد قاعدة ملاحة تشغيلية.</p>
 <p dir="ltr">MATCHING · ${names.join(' · ')||'—'}</p>
 <input id="companyId" maxlength="10" aria-label="Company route name" dir="ltr">
 <button class="btn" onclick="storeCompany()">حفظ المسار النشط</button></details>`;
}
function recallCompany(f,m){
 if(f.motion?.air||f.motion?.useImport)return 'SIM ROUTE LOCKED';
 if(!UI.sp){UI.sp=m.coMod?.id||m.companyId||'';return ''}
 const x=routeBook().find(item=>item.id===UI.sp);
 if(!x)return 'NOT IN DATA BASE';
 if(x.sig!==routeSignature(f)||!validSegments(f,x.segments))return 'CHECK ROUTE / OFP';
 if(m.refMod)return 'EXEC OR ERASE MOD';
 m.coMod=x;
 m.p.rteO=f.dep;m.p.rteD=f.arr;
 UI.routeActivate=false;UI.sp='';return '';
}
function routeSheet(f,m,put,legs){
 const rows=routeRows(f),first=(m.refPage||0)*4;
 put(1,legs?'LEG NM / °T':m.refMod?'<ERASE':'VIA',legs?(navRows(f).length?'NAVLOG':'TDX SIM'):(navRows(f).length?'NAVLOG · TO':'TDX SIM · TO'));
 if(!rows.length){put(2,'NO NAVLOG');put(3,'EFB OFP / SIMBRIEF');return}
 for(let n=0;n<4;n++){
  const j=first+n,row=rows[j];if(!row)break;
  const distance=row[2]-(rows[j-1]?.[2]||0);
  if(legs)put(n+2,row[0],distance>0?(distance<.01?'<0.01':+distance.toFixed(2))+' NM '+(row[3]==='—'?'—':row[3]+'T'):j===0&&row[0].toUpperCase()===f.dep&&distance===0?'ORIGIN':'CHECK GAP');
  else{
   const segment=m.refMod?.[j]??m.coMod?.segments?.[j]??m.refAct?.[j];
   put(n+2,segment?.via||'□□□□',segment?.to||'□□□□');
  }
 }
 if(rows.length>4)put(6,first?'< PREV':'',first+4<rows.length?'NEXT >':'');
}
function routeSheetKey(f,m,id){
 const rows=routeRows(f),page=m.refPage||0;
 if(id==='6L'||id==='6R'){
  m.refPage=Math.max(0,Math.min(Math.ceil(rows.length/4)-1,page+(id==='6R'?1:-1)));return;
 }
 if(id==='1L'&&m.refMod&&UI.cduPage==='RTE REF'){delete m.refMod;UI.sp='';return}
 if(m.coMod){UI.cduError='EXEC OR ERASE RTE';return}
 const j=page*4+Number(id[0])-2;
 if(UI.cduPage!=='RTE REF'||!rows[j]||+id[0]<2)return;
 if(f.motion?.useImport){UI.cduError='SIM ROUTE LOCKED';return}
 const k=id[1]==='L'?'via':'to',expected=String(rows[j][k==='via'?1:0]||'DCT').toUpperCase();
 if(!UI.sp){UI.sp=(m.refMod?.[j]??m.coMod?.segments?.[j]??m.refAct?.[j])?.[k]||'';return}
 if(UI.sp!==expected&&UI.sp!=='DELETE'){UI.cduError='CHECK NAVLOG '+k.toUpperCase();return}
 m.refMod??=structuredClone(m.refAct||{});
 (m.refMod[j]??={})[k]=UI.sp==='DELETE'?'':UI.sp;
 UI.sp='';
}
function routeSheetExec(f,m){
 if(!m.refMod)return 'NO MOD';
 if(f.motion?.useImport)return 'SIM ROUTE LOCKED';
 const rows=routeRows(f);
 if(!m.rte||!rows.length)return 'CHECK RTE / NAVLOG';
 if(navRows(f).length&&!validRouteDistances(rows))return 'CHECK LEG DISTANCE';
 if(rows.some((r,j)=>m.refMod[j]?.to!==r[0].toUpperCase()||m.refMod[j]?.via!==String(r[1]||'DCT').toUpperCase()||r[2]<(rows[j-1]?.[2]||0)))return 'ROUTE DISCONTINUITY';
 delete m.companyId;m.refAct=m.refMod;delete m.refMod;return '';
}

function tugClear(f){
 const t=f.motion?.tug;
 return !t||t.state==='clear';
}
function crewStartWindow(f){
 const t=f.motion?.tug;
 return tugClear(f)||t.state==='moving'&&t.startOK===true&&!f.tq.parkingBrake&&!gpuBlocked(f.sys);
}
function startPermit(f){
 return !f.motion||f.motion.radio>=2&&crewStartWindow(f)&&(!tugClear(f)||f.tq.parkingBrake);
}
function readiness(f){
 const s=f.sys,d=f.motion,q=f.tq,g=grid(s),stage=f.missionStep||0;
 const ground=!d?.air&&!d?.gs&&g.any&&g.switched&&f.disp?.status==='accepted'&&f.loadsheet.ok;
 const both=[1,2].every(n=>s['eng'+n]==='run'&&onlineGen(s,n)&&fuelFeed(s,String(n)));
 const push=ground&&!rampIssues(f).length&&stage===6&&d?.tug?.state==='attached'&&!s.cart&&!gpuBlocked(s)&&!q.parkingBrake&&!q.thrust1&&!q.thrust2;
 const start=ground&&!rampIssues(f).length&&(d||s.startOK)&&stage===6&&startPermit(f)&&[1,2].some(n=>s['eng'+n]!=='run'&&!startUnit(s,n).starter&&!startUnit(s,n).error&&g.ac[n-1]&&startAir(s,n)&&fuelFeed(s,String(n)));
 const taxi=stage===7&&groundReasons(f).length===0;
 const takeoff=stage===8&&!d?.air&&!departureIssues(f).length;
 return {'Ground Operations':ground,Pushback:push,'Engine Start':start,Taxi:taxi,Takeoff:takeoff};
}
function groundReasons(f){
 const recovery=taxiRecovery(f);
 if(recovery&&exam(f))return ['ALPHA · BLOCKED'];
 if(recovery)return [recovery.label+' · '+recovery.why];
 const d=f.motion,q=f.tq,s=f.sys,h=loads(s);
 return [
  gpuBlocked(s)&&'Ground crew · GPU cable → CLEAR',
  s.cart&&'Ground crew · AIR CART → DISCONNECT',
  !tugClear(f)&&'Ground crew · TUG → DISCONNECT',
  ...[1,2].map(i=>(s['eng'+i]!=='run'||!onlineGen(s,i)||!fuelFeed(s,i))&&('Overhead · ENG '+i+' → RUN / GEN / FEED')),
  q.parkingBrake&&(!d||d.radio>=3)&&'Throttle · PARK BRAKE SET → RELEASE عند السماح بالحركة',
  !['TA ONLY','TA/RA','ALT ON'].includes(f.ped?.xpdr)&&'Pedestal · XPDR → ALT ON / TA ONLY / TA/RA',
  d&&Sim.runwayIssue(f),
  d&&d.radio<3&&'ATC · Ground → TAXI READBACK',
  d&&!h.gear&&'Overhead · HYD A → PRESS',
  d&&!h.brakes&&'Overhead · BRAKES → HYD A / B',
  d?.taxiViolation&&'ALPHA → RESET EXERCISE'
 ].filter(Boolean);
}
function approachBoard(f){
 const rows=Sim.approachRows(f);
 return '<div data-approach dir="ltr">SIM · PM Pilot Monitoring / الطيار المراقب<br>VS = الارتفاع فوق المدرج × السرعة الأرضية ÷ (60 × المسافة لنقطة اللمس) · SIM<br>'+rows.map(r=>escCdu((r.ok?'✓ ':'□ ')+r.label+' '+r.actual+' → '+r.need+' · '+r.where)).join('<br>')+'</div>';
}
function phaseReason(f,i,ready){
 if(ready&&crewReady(f,i))return '';
 if(exam(f))return 'المراجعة غير مكتملة. تحقق من حالة الطائرة واستجابات الطاقم.';
 if(!ready){
  if(i===8&&!f.motion?.air){
   const issues=departureIssues(f,false);
   const recovery=taxiRecovery(f);
   if(recovery)issues.unshift(recovery.label+' · '+recovery.why);
   if(issues.length)return escCdu(issues.join(' • '));
   if(!crewReady(f,i))return pendingReviews(f,i);
  }
  return phaseBlock(f,i);
 }
 return pendingReviews(f,i);
}
function pendingReviews(f,i){
 const labels=i===8?['V SPEEDS / CG / TRIM','FLAPS / CLEARANCE / BRAKES']:
  i===4&&f.packet?['PERF INIT','EFB / TAKEOFF REF']:reviewItems[i];
 return 'PM · راجع الحالة ثم أكّد الاستجابة المتبقية — '+labels.filter((_,j)=>!f.checks?.['review_'+i+'_'+j]).join(' • ');
}
function phaseBlock(f,i){
 if(FaultLab.held(f))return "SIM MAINT HOLD · راجع تسليم الصيانة في قائمة المرحلة";
 if(i===12&&!exam(f)){
  const failed=Sim.approachRows(f).filter(r=>!r.ok);
  if(failed.length)return failed.map(r=>escCdu(r.label+' '+r.actual+' → '+r.need+' · '+r.where)).join(' • ');
 }
 const recovery=taxiRecovery(f);
 if(recovery&&!exam(f))return escCdu(recovery.label+' · '+recovery.why);
 if(i===7){
  const reasons=groundReasons(f);
  if(reasons.length)return escCdu(reasons.join(' • '));
  if(f.motion&&!f.motion.atHold)return 'ALPHA · توقف في المنطقة الخضراء بمحاذاة المحور وقبل الخط الأصفر.';
 }
 if([5,6].includes(i)&&rampIssues(f).length)return 'BEFORE START · '+rampIssues(f).join(' / ');
 if(!exam(f)){
  const task=nextTask(f);
  if(task)return escCdu(task.label+' · '+task.why);
 }
 return 'راجع حالة الأجهزة واستجابة PF / PM لهذه المرحلة.';
}
function readinessView(f){
 if(!f.sys||!f.tq||f.missionStep>8||f.motion?.air)return '';
 const i=f.missionStep||0,d=f.motion,s=f.sys;
 const status=(name,ready)=>{
  if(name==='Ground Operations'&&i>=6)return 'COMPLETED';
  if(name==='Pushback'){
   if(d?.tug?.state==='clear')return 'COMPLETED';
   if(!d||!d.tug&&i>6)return 'NOT APPLICABLE';
   if(d.tug?.state==='moving')return 'IN PROGRESS';
   if(!d.tug)return 'NOT STARTED';
  }
  if(name==='Engine Start'){
   if(s.eng1==='run'&&s.eng2==='run')return 'COMPLETED';
   if([1,2].some(n=>startUnit(s,n).starter))return 'IN PROGRESS';
   if(i<6)return 'NOT STARTED';
  }
  if(name==='Taxi'){
   if(requiresGroundReset(f))return 'BLOCKED';
   if(d?.atHold||!d&&i>7)return 'COMPLETED';
   if(i<7)return 'NOT STARTED';
   if(ready&&d?.gs>0)return 'IN PROGRESS';
  }
  if(name==='Takeoff'&&i<8)return 'NOT STARTED';
  return ready?'READY':'BLOCKED';
 };
 return `<section dir="ltr" class="systemsLine" data-ready>${Object.entries(readiness(f)).map(([name,ok])=>{
  const state=status(name,ok);
  return `<b class="${state==='BLOCKED'?'warn':ok||state==='COMPLETED'?'ok':'muted'}">${name} · ${state}</b>`;
 }).join('')}${i===7?'<span>'+groundReasons(f).join(' • ')+'</span>':''}</section>`;
}
function ductMap(s){
 const active='#69e6c0',off='#6e7d8a',path=airPath(s);
 const pipe=(line,on)=>`<path d="${line}" stroke="${on?active:off}" fill="none" stroke-width="4" stroke-dasharray="${on?'none':'5 5'}"/>`;
 return `<svg viewBox="0 0 400 200" style="background:#10202d;width:100%;max-width:590px" aria-label="SIM air paths" dir="ltr" fill="white" font-size="13" text-anchor="middle">
 ${pipe('M130 97H270',path.open&&!s.loss?.ductL&&!s.loss?.ductR)}
 <text x="200" y="83">ISO ${path.open?'OPEN':'CLOSED'}</text>
 ${['L','R'].map((k,j)=>{
  const a=duct(s,k),n=j+1,x=100+j*200,src=j?'CART SIM':'APU';
  return `<g transform="translate(${x},0)">
  <text x="-46" y="24">${src}</text><text x="46" y="24">ENG ${n}</text>
  ${pipe('M-46 33V58H0V76',a.feeds.includes(src))}
  ${pipe('M46 33V58H0',a.feeds.includes('ENG '+n))}
  ${pipe('M0 58V76',path[k])}
  <rect x="-45" y="76" width="90" height="42" rx="6" fill="#10202d" stroke="${path[k]?active:off}"/>
  <text y="94">${k} DUCT</text><text y="110">${a.free} / ${a.capacity}</text>
  ${pipe('M-20 118V145H-46V163',a.packs.includes(k))}
  ${pipe('M20 118V145H46V163',a.starters.includes(n)&&path[k])}
  <text x="-46" y="182">PACK ${k}</text><text x="46" y="182">START ${n}</text></g>`;
 }).join('')}</svg>`;
}
function airDiagram(s){
 const rows=['L','R'].map(side=>{
  const a=duct(s,side);
  const mode=!a.capacity?'NO SOURCE':a.free<0?'LOW':a.free===0?'LOADED':'SUPPLY';
  return `<p dir="ltr">${a.feeds.join(' + ')||'—'} → DUCT ${side} · ${mode} <meter min="0" max="${a.capacity||1}" value="${Math.max(0,a.free)}"></meter> ${a.free}/${a.capacity} SIM → PACK ${a.packs.join('/')||'—'} · STARTER ${a.starters.join('/')||'—'}</p>`;
 });
 return `<details class="card"><summary>AIR · مسار الهواء واستهلاكه</summary><button class="btn" onclick="groundAirCart()">GROUND CREW · SIM AIR CART · ${s.cart?'DISCONNECT':'CONNECT'}</button><div data-duct>${ductMap(s)}</div>${rows.join('')}<p>العربة التدريبية تغذي المجرى الأيمن في الموقف. العداد يعرض الهامش المتبقي من السعة. افصلها قبل السحب أو الحركة.</p><p>صمام العزل ${airPath(s).open?'مفتوح، الجانبان يتشاركان الحمل':'مغلق، كل جانب مستقل'}. المؤشر نسبي ولا يقيس PSI. ضغط المقصورة يعتمد أيضاً على تدفق الحزم وصمام التصريف.</p>
 <p>يوفّر GPU الكهرباء فقط. مولد APU يغذي الشبكة عند اتصاله واختياره فعلياً. صمام APU BLEED يوصل الهواء عندما يعمل APU حتى مع فصل مولده. راقب DUCT وSTART AIR قبل طلب البادئ. عند فقد الهواء أثناء الدوران يتوقف تمرين البدء.</p></details>`;
}

// Virtual airframe mapping shared by Load Control and the manual CDU exercise.
function labTrimFor(cg){return +(5+(25-cg)/5).toFixed(1)}
function labCard(f){return ['LAB1','LAB2'].includes(f.efb?.external?.model)}
function cgMatches(f,value){
 return /^\d{1,2}(?:\.\d{1,2})?$/.test(String(value))&&+value===f.efb?.external?.cg;
}
function trimLine(f,m){
 if(!efbAccepted(f)||!balanceOK(f))return 'CG/TRIM N/A';
 const r=f.efb.external;
 if(!labCard(f))return 'REF '+r.cg+'% / '+r.trim;
 const cg=fmcVal(m,'toCG');
 return cgMatches(f,cg)?'CG '+cg+'% / '+labTrimFor(+cg).toFixed(1):'CG □□.□□ / ---';
}
function trimMove(step){
 const f=f0();if(!f||!Number.isFinite(step))return;
 const q=tqState(f);
 q.labTrim=Air.clamp(Math.round((q.labTrim??4)*10)+Math.round(step),30,70)/10;
 saveF(f);render();
}
function trimGrip(e){
 if(e.button!==0)return;
 const node=e.currentTarget,y=e.clientY;
 node.setPointerCapture(e.pointerId);
 node.onpointerup=end=>{
  if(end.pointerId!==e.pointerId)return;
  const dy=end.clientY-y;
  trimMove(Math.round(dy/10)|| (end.clientY<node.getBoundingClientRect().top+node.clientHeight/2?-1:1));
 };
 node.onpointercancel=()=>node.onpointerup=null;
}
// Same advisory as the approach coach. Never write trim, thrust or FMC.
function approachBalance(f){
 const sel=f.tq.flaps,entry=Arrival.entered(f);
 const final=entry?.flaps??(sel===40?40:30),v=Arrival.speeds(f,final);
 const conflict=sel>final;
 const ref=!conflict&&Motion.engineering(f)&&!exam(f)?Motion.balance(f,final,v.app):null;
 return {entry,final,v,ref,conflict};
}
function trimConsole(f){
 const actual=f.tq?.labTrim,pos=actual??4,m=f.fmc;
 const target=labCard(f)&&efbAccepted(f)&&m?.to&&cgMatches(f,m.v.toCG)&&!cduPendingTo(m)?labTrimFor(+m.v.toCG):null;
 const wheel=side=>`<button type="button" aria-label="STAB TRIM ${side}" class="trimWheel" style="--turn:${Math.round(pos*100)}px" onpointerdown="trimGrip(event)" onclick="if(event.detail===0)trimMove(1)"></button>`;
 const air=f.motion?.air;
 const landing=air&&!f.motion.ga&&[12,13].includes(f.missionStep)?approachBalance(f):null;
 const advice=landing?.ref;
 const display=advice?'SIM F'+landing.final+' · '+advice.trim.toFixed(1):air?'AIR':'FMC '+(target?.toFixed(1)??'—');
 const guidance=landing?.conflict?'CHECK APPROACH REF':advice?
  (f.motion.flapActual!==landing.final||f.tq.flaps!==landing.final?'WAIT FLAPS · ':'')+
  'SIM −3° · VAPP '+landing.v.app+' KT · LEVERS '+advice.lever.toFixed(1)+'% · تقدير للاتزان بعد الاستقرار، لا للتسوية':'TAKEOFF REF INACTIVE';
 return `<section id="labTrim" dir="ltr">${wheel('L')}<div><b>STAB TRIM · SIM</b>
 <div class="trimScale"><i style="left:${(pos-3)*25}%"></i></div>
 <div style="display:flex;justify-content:space-between">${[3,4,5,6,7].map(n=>'<span>'+n+'</span>').join('')}</div>
 <output>ACT ${pos.toFixed(1)} · ${display}</output>
 <div><button class="btn" onclick="trimMove(-1)">− 0.1</button> <button class="btn" onclick="trimMove(1)">+ 0.1</button></div>
 <strong class="${!air&&target&&actual===target?'ok':'warn'}">${air?guidance:target?(actual===target?'MATCH':'CHECK TRIM'):labCard(f)?'CHECK CDU CG':'NO LAB TARGET'}</strong>
 </div>${wheel('R')}</section><p dir="rtl">اسحب إحدى العجلتين لأعلى أو أسفل. المجال الأخضر افتراضي، والمطابقة تتطلب ضبط القيمة المحسوبة بدقة.</p>`;
}
function cduPendingTo(m){return Object.values(FIELD['TAKEOFF REF']).some(k=>m.p?.[k]!==undefined)}

// Compare only virtual strip margins. Fixed system loads protect the pilot's
// current ice and air selections from being optimized away.
function compareOptions(button){
 const host=button.parentElement.querySelector('.labOptions');
 if(host.childElementCount){host.replaceChildren();button.setAttribute('aria-expanded','false');return}
 const f=f0(),i=efbInputs(f),rows=[];
 if(classroomIssue(f,i))return note('CLASSROOM · CHECK DECLARED · '+classroomIssue(f,i));
 for(const flaps of ['5','10','15'])for(const thrust of ['TO','TO-1','TO-2'])
 for(const packs of ['ON','OFF'])for(const aice of ['OFF','ON']){
  const cfg={...i,flaps,thrust,packs,aice},r=classroomReport(f,cfg);
  const locked=packs===i.packs&&aice===i.aice;
  const reason=i.cond!=='DRY'||+i.oat!==20||+i.qnh!==1013?'خارج نطاق الجو والسطح':
   !f.loadsheet.ok||+i.tow!==f.loadsheet.tow?'راجع الوزن':'تعذر إثبات الاتزان أو كفاية الشريط';
  rows.push({cfg,r,locked,reason,margin:r?r.tora-r.required:-Infinity});
 }
 const candidates=rows.filter(x=>x.locked&&x.r);
 for(const x of candidates){
  const run=stripRun(f,x.cfg,f.loadsheet.tow,'LAB2',20,true);
  x.burn=run.burn;x.limit=stripLimit(f,x.cfg);
 }
 // Pareto comparison. Never trade an unknown climb/obstacle clearance for a shorter roll.
 for(const x of candidates){
  x.dominated=candidates.find(y=>y.margin>=x.margin&&y.r.n1<=x.r.n1&&y.burn<=x.burn&&y.limit.kg>=x.limit.kg&&
   (y.margin>x.margin||y.r.n1<x.r.n1||y.burn<x.burn||y.limit.kg>x.limit.kg));
 }
 host.innerHTML=`<p>مقارنة تدريبية فقط. ثبّت التكييف ومكافحة الجليد حسب السيناريو أولاً. لا تُغيّرهما بحثاً عن مسافة أقصر. نقارن هامش المسافة وحد الوزن ووقود التسارع حتى V2 وهدف N1. انخفاض N1 لا يقيس إجهاد المحرك أو عمره.</p>
 <p>لا يمكن ترشيح إعداد تشغيلي دون بيانات الصعود والعوائق وتعطل محرك. TO-1 وTO-2 تخفيض ثابت افتراضي. SEL TEMP حرارة مفترضة تتطلب جداول دفع مستقلة غير متوفرة. لا يغطي النموذج سطحاً مبتلاً.</p>
 <b>SIM · ${candidates.filter(x=>!x.dominated).length} بدائل للمراجعة دون تفوق شامل لأحدها</b>
 ${rows.map(({cfg,r,locked,reason,margin,burn,limit,dominated})=>{
  const l=r&&(limit||stripLimit(f,cfg));
  const why=!locked?'مستبعد من المفاضلة لاختلاف أحمال الهواء':dominated?'يتفوق عليه أو يعادله في جميع المقاييس F'+dominated.cfg.flaps+' '+dominated.cfg.thrust:'للمراجعة · لا يوجد بديل أفضل في مقياس دون خسارة في آخر';
  return `<article class="card"><b dir="ltr">F${cfg.flaps} · ${cfg.thrust} · PACKS ${cfg.packs} · ICE ${cfg.aice}</b>
  ${r?`<p dir="ltr">V1 ${r.v1} · VR ${r.vr} · V2 ${r.v2} KT · N1 ${r.n1}%<br>REQ ${r.required} / ${r.tora} m · +${margin} m<br>LIMIT ${l.factor} · ${l.kg} KG${locked?'<br>SIM FUEL '+burn.toFixed(2)+' KG':''}</p>${why}`:reason}</article>`;
 }).join('')}`;
 button.setAttribute('aria-expanded','true');
}

// Optional ground equipment for the virtual stand. No cockpit switch implied.
function groundAirCart(){
 const f=f0(),s=f.sys;
 if(!s.cart&&(f.missionStep>6||f.motion?.air||f.motion?.gs||!f.tq?.parkingBrake||!tugClear(f)))return note('SIM AIR · PARK AT STAND');
 if(!confirm(s.cart?"GROUND CREW · تأكيد فصل عربة هواء البدء ASU وإبعادها؟":"GROUND CREW · توصيل ASU لهواء البدء؟ GPU للكهرباء وPCA لتكييف المقصورة. لا تلزم العربة إذا توفر هواء مناسب."))return;
 s.cart=!s.cart;
 advanceStarts(f,0);
 logCrew(f,'GROUND',s.cart?'AIR CART CONNECTED':'AIR CART REMOVED');
 saveF(f);render();
}
function trimElectric(direction){
 const f=f0();
 if(f.tq.trimIsolated||!grid(f.sys).ac[0])return note('SIM TRIM · CHECK POWER / CUTOUT');
 trimMove(direction);
}
function trimCut(){
 const f=f0();f.tq.trimIsolated=!f.tq.trimIsolated;saveF(f);render();
}
function electricTrainer(f){
 const q=tqState(f);
 return `<section class="card" dir="ltr"><b>SIM · ELECTRIC TRIM · ${grid(f.sys).ac[0]?'AC 1':'NO AC'}</b>
 <p><button class="btn" onclick="trimElectric(-1)">− TRIM</button> <output>${(q.labTrim??4).toFixed(1)}</output> <button class="btn" onclick="trimElectric(1)">+ TRIM</button>
 <button class="btn" aria-pressed="${!!q.trimIsolated}" onclick="trimCut()">SIM CUTOUT · ${q.trimIsolated?'ISOLATED':'NORMAL'}</button></p>
 <small dir="rtl">تجربة فصل المحرك الكهربائي فقط. تبقى العجلة اليدوية متاحة. ربط AC 1 افتراض تدريبي، وتوزيع مفاتيح الطائرة الحقيقية غير ممثل.</small></section>`;
}

// Spherical inverse and signed distance to a great-circle leg, nautical miles.
function sphereLeg(a,b,p){
 const r=Math.PI/180,R=3440.065;
 function inverse([lat,lon],[y,x]){
  const u=lat*r,v=y*r,l=(x-lon)*r;
  const east=Math.sin(l)*Math.cos(v);
  const north=Math.cos(u)*Math.sin(v)-Math.sin(u)*Math.cos(v)*Math.cos(l);
  return {angle:Math.atan2(east,north),arc:Math.atan2(Math.hypot(east,north),Math.sin(u)*Math.sin(v)+Math.cos(u)*Math.cos(v)*Math.cos(l))};
 }
 const ab=inverse(a,b),ap=inverse(a,p),pb=inverse(p,b),diff=ap.angle-ab.angle;
 const cross=R*Math.asin(Math.max(-1,Math.min(1,Math.sin(ap.arc)*Math.sin(diff))));
 const along=R*Math.atan2(Math.sin(ap.arc)*Math.cos(diff),Math.cos(ap.arc));
 const remaining=R*ab.arc-along;
 const direction=remaining>0.01?pb.angle:inverse(b,a).angle+Math.PI;
 // The oriented great-circle tangent remains continuous past the endpoint.
 // Project the path normal onto local east/north at the aircraft.
 const lat=a[0]*r,lon=(p[1]-a[1])*r,phi=p[0]*r;
 const east=Math.sin(ab.angle),north=Math.cos(ab.angle);
 const normalEast=east*Math.sin(lat)*Math.sin(lon)-north*Math.cos(lon);
 const normalNorth=(east*Math.sin(lat)*Math.cos(lon)+north*Math.sin(lon))*Math.sin(phi)+east*Math.cos(lat)*Math.cos(phi);
 const tangent=(Math.atan2(normalNorth,-normalEast)/r+360)%360;
 return {tangent,along,cross,remaining,length:R*ab.arc,dist:R*pb.arc,bearing:(direction/r+360)%360};
}
function geoFrame(f,p){
 const g=sphereLeg(Fields[f.dep].coords,Fields[f.arr].coords,p);
 return {...g,bearing:g.tangent,x:g.along*f.nm/g.length,y:g.cross};
}
// Opt-in local path exercise. Project imported coordinates onto the existing
// simulator frame. Never fly a raw coordinate or infer an airway procedure.
function projectedRoute(f,geo=f.motion?.geo29){
 const rows=navRows(f),p=f.referencePlan,m=f.fmc;
 if(!rows.length||!m?.rte||!m.refAct||p.points?.length!==rows.length||!Fields[f.dep]||!Fields[f.arr])return null;
 const [lat,lon]=Fields[f.dep].coords,[lat2,lon2]=Fields[f.arr].coords;
 const scale=Math.cos((lat+lat2)*Math.PI/360),north=lat2-lat,east=(lon2-lon)*scale;
 const length2=east*east+north*north;
 if(!length2||Math.abs(lon2-lon)>90)return null;
 const list=[{x:0,y:0,name:f.dep,pos:Fields[f.dep].coords}];
 for(const [j,row] of rows.entries()){
  const pt=p.points[j],seg=m.refAct[j];
  if(!Array.isArray(pt)||pt.length!==2||!pt.every(Number.isFinite)||Math.abs(pt[0])>90||Math.abs(pt[1])>180||
    seg?.to!==String(row[0]).toUpperCase()||seg.via!==String(row[1]||'DCT').toUpperCase()||
    !Number.isFinite(row[2])||j&&row[2]<=rows[j-1][2])return null;
  const n=pt[0]-lat,e=(pt[1]-lon)*scale;
  const {x,y}=geo?geoFrame(f,pt):{x:f.nm*(n*north+e*east)/length2,y:f.nm*(e*north-n*east)/length2};
  if(!j&&seg.to===f.dep&&Math.hypot(x,y)<1)continue;
  if(j===rows.length-1&&seg.to===f.arr&&Math.hypot(x-f.nm,y)<1)continue;
  list.push({x,y,name:seg.to,pos:pt});
 }
 list.push({x:f.nm,y:0,name:f.arr,pos:Fields[f.arr].coords});
 if(list.length<3||list.some((b,i)=>i&&(b.x-list[i-1].x<1||Math.abs(b.y-list[i-1].y)>.6*(b.x-list[i-1].x))))return null;
 return list;
}
// Great-circle cumulative distances from the current position, bypasses excluded.
function geoDistances(c){
 const nm={[c.next]:c.dist};
 for(let i=c.next+1;i<c.list.length;i++){
  const a=c.list[i-1].pos;
  nm[i]=nm[i-1]+sphereLeg(a,c.list[i].pos,a).length;
 }
 return nm;
}
function turnLead(f,c){
 const d=f.motion;
 if(!c?.geo||d.lat!=='LNAV'||!d.ap||!d.air||!d.gs||f.fmc.geoLimits?.[c.next])return 0;
 const next=c.list[c.next+1];
 if(!next)return 0;
 const a=c.list[c.next-1].pos,b=c.b.pos;
 const inbound=sphereLeg(b,a,b).bearing+180,out=sphereLeg(b,next.pos,b);
 const change=Math.abs((out.bearing-inbound+900)%360-180);
 if(change<1||change>=120)return 0;
 const radius=(d.gs*1852/3600)**2/(9.80665*Math.tan(25*Math.PI/180))/1852;
 return Math.min(radius*Math.tan(change*Math.PI/360),out.length/3,c.geo.length/3);
}
function routeCue(f){
 const d=f.motion;
 if(!d?.useImport||d.ga)return null;
 const list=projectedRoute(f);
 if(!list||d.fixIndex>=list.length-1)return null;
 const next=Math.min(list.length-1,(d.fixIndex||0)+1),a=list[next-1],b=list[next];
 if(!d.geo29&&next<list.length-1&&d.along>b.x+3)return null;
 const slope=(b.y-a.y)/(b.x-a.x),y=a.y+slope*Air.clamp(d.along-a.x,0,b.x-a.x);
 if(d.geo29){
  const start=d.direct29?.index===next?d.direct29.pos:a.pos;
  const pos=d.dr||list[0].pos,g=sphereLeg(start,b.pos,pos);
  if(start!==a.pos)list[next-1]={...geoFrame(f,start),pos:start,name:'DIR'};
  if(g.remaining< -3&&next<list.length-1)return null;
  // Classroom transition only, never a localizer or an airport procedure.
  const corridor=next===list.length-1&&f.missionStep>=12&&f.nm-d.along<=20;
  return {list,next,b,slope,geo:g,corridor,error:corridor?d.cross:g.cross,dist:g.dist};
 }
 return {list,next,b,slope,error:d.cross-y,dist:Math.hypot(b.x-d.along,b.y-d.cross)};
}
function useNavlog(geo=false){
 const f=f0(),d=f.motion;
 if(!d||d.time||d.air)return note('SIM • اختر المسار قبل الحركة');
 if(!d.useImport&&(!projectedRoute(f,geo)||f.fmc.refMod))return note('راجع RTE REF وEXEC والإحداثيات واستمرارية المقاطع');
 delete f.fmc.geoLimits;delete f.fmc.geoMod;delete f.fmc.directMod;
 d.useImport=!d.useImport;d.geo29=d.useImport&&geo;d.fixIndex=0;saveF(f);render();
}
function pathPanel(f){
 if(!f.motion||!f.referencePlan)return '';
 const ready=projectedRoute(f)&&!f.fmc.refMod;
 const rows=navRows(f);
 const cause=!rows.length?'راجع إصدار OFP وأعد استيراد الخطة المطابقة.':
  !validRouteDistances(rows)?'المسافة التراكمية لا تزيد بين نقطتين. راجع المسافات في الملف وأعد استيراده إذا حفظه إصدار قديم بالتقريب.':
  f.fmc.refMod||!validSegments(f,f.fmc.refAct)?'راجع VIA وTO في RTE ثم نفّذ التعديل بواسطة EXEC.':
  rows.some((_,j)=>!Array.isArray(f.referencePlan.points?.[j]))?'الإحداثيات ناقصة. يمكن مراجعة المسار دون تفعيل التوجيه.':
  'الهندسة خارج حدود الإسقاط التعليمي. يتطلب كل مقطع تقدماً بميل بحري على المحور وميلًا جانبياً لا يتجاوز 0.6. هذه حدود المحاكي فقط.';
 return `<section class="card"><b>SIM · ${f.motion.geo29?'SPHERICAL NAV':f.motion.useImport?'NAVLOG SHAPE':'TRAINING AXIS'}</b>
 <p>خيار SPHERICAL يوجّه بين إحداثيات الملف على كرة ويستخدم موضع المحاكاة من الإقلاع. في مرحلة الاقتراب وعلى المقطع الأخير ضمن 20 NM من نهاية محور التمرين يتحول LNAV إلى محور الهبوط التدريبي SIM FINAL. لا يمثّل إجراء اقتراب أو إشارة ILS. الخيار القديم يختلف عنه.</p>
 ${!f.motion.time&&!f.motion.useImport&&ready&&projectedRoute(f,true)?'<button class="btn" onclick="useNavlog(true)">SPHERICAL · SIM</button>':''}
 <p>هذا إسقاط محلي لشكل المسار على محور المحاكي. تبقى مسافات الخطة والوقود وTOC وTOD على المحور الأصلي. لا توجد حماية عوائق أو قيود إجراءات. راقب NEXT والانحراف على ND.</p>
 <p>${ready?'راجع الشكل قبل اختيار تمرين LNAV.':cause}</p>
 <button class="btn" onclick="useNavlog()" ${f.motion.time||!ready&&!f.motion.useImport?'disabled':''}>${f.motion.useImport?'Return to training axis':'Use projected route · SIM'}</button></section>`;
}
function airControl(s,k){
 const iso=k==='isolation',m=iso?s.isoMode||(s.isolation?'OPEN':'CLOSE'):!s[k]?'OFF':s[k+'High']?'HIGH':'AUTO';
 const actual=iso?airPath(s).open:packActive(s,k);
 return `<div class="ov-selector"><button class="ov-control ${actual?'is-on':''}" onclick="ovAction('${k}')"><span class="ov-label">${iso?'ISOLATION VALVE':k.at(-1)+' PACK'}</span><span class="ov-mech"><i></i></span><span>${m}</span></button>
 <div>${(iso?['CLOSE','AUTO','OPEN']:['OFF','AUTO','HIGH']).map(v=>`<button aria-pressed="${v===m}" onclick="airSet('${k}','${v}')">${v}</button>`).join('')}</div>
 <b>${iso?(actual?'OPEN':'CLOSED'):(actual?'FLOW':'NO FLOW')}</b></div>`;
}
function airSet(k,v){
 if(UI.inspect)return;
 if(k==='isolation')return isolationSelect(v);
 if(!['packL','packR'].includes(k)||!['OFF','AUTO','HIGH'].includes(v))return;
 const f=f0();f.sys[k]=v!=='OFF';f.sys[k+'High']=v==='HIGH';saveF(f);render();
}
