// Training topology. Each transfer bus has a single upstream source.
function grid(s){
 const available=s.external!==false&&s.cable!==false, ground=available&&s.gpu, aux=s.apuRun&&s.apuGen;
 const common=ground?'EXT':aux?'APU':null;
 const idg=[1,2].map(i=>s['eng'+i]==='run'&&!s.loss?.['idg'+i]);
 const local=idg.map((available,i)=>available&&s['gen'+(i+1)]?'IDG '+(i+1):null);
 const tie=s.tie!==false;
 const ac=local.map((x,i)=>x||(tie&&(common||local[1-i]))||null);
 const tr=[!!ac[0],!!ac[1],!!ac[1]];
 const dc=[tr[0],tr[1]||tr[2]];
 const battery=s.batteryAvailable!==false;
 const hot=battery,switched=hot&&s.bat;
 const inverter=!ac[0]&&switched;
 const standby=[!!ac[0]||inverter,dc[0]||switched];
 return {available,idg,local,common,ac,tr,dc,hot,switched,inverter,standby,
  batteryBus:tr[2]||switched,btb:local.map((x,i)=>!!(tie&&ac[i]&&(!x||ac[i]===ac[1-i]))),
  any:!!(ac[0]||ac[1])};
}
// Source selection is a training abstraction. Compare effective buses, not switches.
function busTransition(f,key,change,apply){
 const before=grid(f.sys),after=grid({...f.sys,...change});
 const lost=before.ac.flatMap((src,i)=>src&&!after.ac[i]?[i+1]:[]);
 const irs=['L','R'].filter((k,i)=>inertial(f.sys,k).power&&!after.ac[i]&&!after.switched);
 const bleed=key==='APU OFF'&&f.sys.apuRun&&f.sys.apuBleed;
 if(bleed||lost.length||irs.length){
  const warning=[bleed?'WARNING · Overhead → AIR CONDITIONING · APU BLEED ON. ألغِ الإطفاء وتحقق من مصدر الهواء البديل ثم اختر APU BLEED → OFF قبل إطفاء الوحدة.':'',
   lost.length?'AC BUS OFF '+lost.join('/')+' · تحقق من المضخات والإضاءة والأجهزة.':'',
   irs.length?'IRS '+irs.join('/')+' · ستفقد المحاذاة لانقطاع المصدرين.':'',
   'متابعة الانقطاع التدريبي؟'].filter(Boolean).join(' ');
  if(!confirm(warning)){
   if(bleed)FDR.sample(f,'APU OFF CANCEL • BLEED ON');
   return false;
  }
 }
 apply();
 const describe=g=>g.ac.map(v=>v||'OFF').join('/')+' · BAT '+(g.switched?'ON':'OFF');
 logCrew(f,'POWER',key+' · '+describe(before)+' → '+describe(grid(f.sys)));
 return true;
}
function scenario(k){
 const f=f0(),s=f.sys;
 if(!['external','tie','batteryAvailable'].includes(k))return;
 const change={[k]:s[k]===false};
 if(!busTransition(f,k,change,()=>{
  Object.assign(s,change);
  if(!grid(s).available)s.gpu=false;
 }))return;
 settle(s);saveF(f);render();
}
function tile(label,value){
 return `<span class="${value?'ok':'warn'}">${label} · ${value===true?'ON':value||'OFF'}</span>`;
}
function powerMap(s){
 const g=grid(s);
 return `<section class="card"><b>شبكة تدريبية مبسطة · 6.20</b><div dir="ltr" class="rail">
 ${tile('EXT AVAIL',g.available)}${tile('APU AVAIL',s.apuRun)}${tile('COMMON',g.ac.includes(g.common)&&g.common)}
 ${['external','tie','batteryAvailable'].map((k,i)=>`<button class="btn" onclick="scenario('${k}')">SIM · ${['EXT','BUS TIE','BAT AVAILABLE'][i]} ${s[k]===false?'OFF':'ON'}</button>`).join('')}</div>
 ${[0,1].map(i=>`<div class="rail" dir="ltr">${tile('IDG '+(i+1)+' AVAIL',g.idg[i])}${tile('GCB',!!g.local[i])}${tile('BTB',g.btb[i])} → ${tile('TRANSFER '+(i+1),g.ac[i])} → ${tile('MAIN '+(i+1),g.ac[i])} → ${tile('TR'+(i+1),g.tr[i])} → ${tile('DC '+(i+1),g.dc[i]&&('TR'+(i+1)+' / '+g.ac[i]))}</div>`).join('')}
 <div dir="ltr" class="rail">${[['TR3',g.ac[1]],['BAT BUS',g.tr[2]?'TR3 / '+g.ac[1]:g.switched&&'BAT'],['HOT BAT',g.hot&&'BAT'],['SW HOT BAT',g.switched&&'BAT'],['STATIC INV',g.inverter&&'BAT'],['AC STBY',g.ac[0]||g.inverter&&'INVERTER'],['DC STBY',g.dc[0]?'TR1 / '+g.ac[0]:g.switched&&'BAT']].map(x=>tile(...x)).join('')}</div></section>`;
}

// One pulse advances an illustrative sequence, not a real-world duration.
function inertial(s,side){
 const unit=s.units?.[side],mode=s['irs'+side]||s.irsMode||'OFF',g=grid(s);
 const power=mode==='OFF'?null:g.ac[side==='L'?0:1]?'AC':g.switched?'DC':null;
 const fault=!!unit?.fault||!!s.loss?.['irs'+side];
 const progress=power&&!fault&&['NAV','ALIGN'].includes(mode)?unit?.progress??(s.irsAligned?4:0):0;
 const nav=mode==='NAV'&&progress===4&&!!unit?.position;
 return {power,mode,fault,progress,nav,att:nav||!!power&&!fault&&mode==='ATT'};
}
function alignUnits(f,ticks=0,pos){
 const s=f.sys,legacy=s.irsAligned&&!s.units;
 s.units??={};
 for(const side of ['L','R']){
  const u=s.units[side]??={progress:legacy?4:0,position:legacy?f.fmc?.v?.irsPos:null};
  const r=inertial(s,side);
  if(!r.power||r.fault||!['NAV','ALIGN'].includes(r.mode)){
   u.progress=0;u.position=null;delete u.fast;continue;
  }
  if(pos&&pos!==u.position){
   if(!u.fast)u.progress=0;
   u.position=pos;
  }
  if(u.progress<4&&(f.motion?.gs>0||f.motion?.air)){u.progress=0;delete u.fast;continue}
  if(!u.position||!validIRS(f,u.position)){
   u.position=null;u.progress=u.fast?3:0;
  }else if(u.progress<4)u.progress=Math.min(4,u.progress+ticks);
  if(u.progress===4)delete u.fast;
 }
 // Compatibility projection for v16 mission gates.
 s.irsAligned=['L','R'].every(k=>inertial(s,k).nav);
 if(f.fmc)f.fmc.pos=s.irsAligned;
}
function irsPanel(s,allowFault=true){
 const g=grid(s);
 return ['L','R'].map((k,i)=>{
  const r=inertial(s,k),u=s.units?.[k],src=g.ac[i]||(g.switched?'BAT DC':'NONE');
  const state=r.fault?'SIM FAULT':!r.power?'OFF':r.nav?'NAV':r.att?'ATT':!u?.position?'SET POS':r.progress===4?'ALIGNED':'ALIGN';
  const action=u?.fault?'CLEAR':'INJECT';
  const control=`<button class="btn" onclick="unitFault('${k}')">${action} IRS ${k} SIM FAULT</button>`;
  return `<div dir="ltr" data-irs="${k}">IRS ${k} · SEL ${r.mode} · SUPPLY ${src} · ${state} · POS ${u?.position?'ACCEPTED':'NOT ACCEPTED'} · NAV ${r.nav?'AVAILABLE':'UNAVAILABLE'}
  ${state==='ALIGN'?r.progress*25+'% · '+(4-r.progress)+' SIM TICKS LEFT':''}
  ${s.loss?.['irs'+k]?'SCENARIO LOSS · RESET IN FAILURES':''}
  ${allowFault?(u?.fault?control:'<details><summary>Training faults</summary>'+control+'</details>'):''}</div>`;
 }).join('');
}
function unitFault(k){
 const f=f0();if(!['L','R'].includes(k)||exam(f))return;
 const inject=!f.sys.units?.[k]?.fault;
 if(!confirm('SIM IRS '+k+(inject?' — حقن عطل وفقد المحاذاة؟':' — إزالة العطل فقط؟ أعد إدخال الموقع والمحاذاة.')))return;
 alignUnits(f);f.sys.units[k].fault=inject;
 logCrew(f,'SCENARIO','IRS '+k+(inject?' INJECT':' CLEAR'));
 alignUnits(f);saveF(f);render();
}
function pendingSystems(f){
 return !!f.sys.apuTicks||Object.values(f.sys.units||{}).some(u=>u.position&&u.progress<4)||Object.values(f.sys.starts||{}).some(u=>u.starter&&!u.error);
}

function startUnit(s,i){
 return s.starts?.[i]||{step:s['eng'+i]==='run'?4:0,lever:s['eng'+i]==='run',starter:false};
}
function starterOpen(s,i){
 const u=startUnit(s,i);return u.starter&&!u.cutout;
}
function duct(s,side){
 const path=airPath(s);
 const joined=path.open&&!s.loss?.ductL&&!s.loss?.ductR;
 const sides=joined?['L','R']:[side];
 const feeds=[];
 if(path[side]){
  if(sides.includes('R')&&s.cart)feeds.push('CART SIM');
  if(sides.includes('L')&&s.apuRun&&s.apuBleed)feeds.push('APU');
  for(const k of sides){
   const n=k==='L'?1:2;
   if(s['eng'+n]==='run'&&s['bleed'+n])feeds.push('ENG '+n);
  }
 }
 // Relative classroom loads only. No conversion to real duct pressure.
 const packs=sides.filter(k=>path[k]&&s['pack'+k]&&!s.loss?.['pack'+k]);
 const starters=sides.map(k=>k==='L'?1:2).filter(n=>starterOpen(s,n));
 const capacity=feeds.length*3,free=capacity-packs.reduce((sum,k)=>sum+(s["pack"+k+"High"]?2:1),0)-2*starters.length;
 return {feeds,packs,starters,free,capacity};
}
function startAir(s,i){
 const a=duct(s,+i===1?'L':'R');
 return a.free>=(a.starters.includes(+i)?0:2)&&a.capacity>0;
}
function starter(s,i){
 s.starts??={};
 if(s['eng'+i]==='run'){s.pend='ENG '+i+' • RUN';return}
 if(startUnit(s,i).cutout){s.pend='STARTER CUTOUT';return}
 if(startUnit(s,i).starter){s.starts[i]={step:0,starter:false,lever:false};return}
 const missing=[!grid(s).switched&&'BATTERY',!grid(s).ac[i-1]&&'AC POWER',!startAir(s,i)&&'START AIR',!fuelFeed(s,String(i))&&'FUEL PUMP'].filter(Boolean);
 if(missing.length){s.pend='ENG '+i+' • '+missing.join(' + ');return}
 s.starts[i]={step:0,starter:true,lever:false};
}
function leverAction(f,i){
 if(TaxiIn.active(f)?.stopMode)return TaxiIn.shutdown(f);
 const s=f.sys,u=startUnit(s,i);
 if(u.lever&&f.motion?.touch&&f.missionStep===13)return 'LANDING ROLL · TAXI IN REQUIRED';
 if(u.lever&&f.motion?.inbound&&TaxiIn.shutdown(f))return TaxiIn.shutdown(f);
 if(u.lever||u.error){
  s['eng'+i]='off';s.starts??={};s.starts[i]={step:0,starter:false,lever:false};
  settle(s);return;
 }
 const reason=fuelGate(f,i);if(reason)return reason;
 u.lever=true;
}
function startLever(i){
 const f=f0(),err=leverAction(f,i);
 if(err){examFault(f,err);note(exam(f)?'REJECTED':err);return}
 saveF(f);render();
}
// Classroom pulses, not a CFM performance table. Legacy saves have only step and energy.
function spool(u){
 const burn=u.burn??(Math.max(0,u.step-1)+(u.energy||0));
 const n2=u.n2??[0,18,32,47,60][u.step];
 return {burn,n2,n1:Math.round(Math.max(0,n2-6)*3.7)/10};
}
function fuelGate(f,i){
 const s=f.sys,u=startUnit(s,i),{n1,n2}=spool(u);
 if(!u.starter||u.cutout||u.error)return 'STARTER CLOSED';
 if(!grid(s).switched||!grid(s).ac[i-1]||!startAir(s,i))return 'CHECK POWER / START AIR';
 if(!fuelFeed(s,String(i))||f.motion?.fuel===0)return 'NO FUEL FEED';
 if(!n1)return 'انتظر دوران N1 · CUTOFF';
 if(n2<25&&!(n2>=20&&u.stable>=5))return 'انتظر N2 ≥ 25% أو استقرار أقصى دوران ≥ 20% · SIM';
 return '';
}
function advanceStarts(f,n){
 if(n>1){for(let j=0;j<n;j++)advanceStarts(f,1);return}
 const s=f.sys,supply=[null,duct(s,'L'),duct(s,'R')];
 for(const i of [1,2]){
  const u=startUnit(s,i);
  if(!u.starter)continue;
  const air=supply[i],event=s.startFault?.[i];
  const fail=msg=>{u.error=msg;u.starter=false};
  if(n&&(!u.cutout&&['STARTER FAILURE','INSUFFICIENT AIR'].includes(event)||event==='FUEL FAILURE'))fail(event);
  else if(!grid(s).switched||!grid(s).ac[i-1]||(!u.cutout&&(!air.capacity||air.free<0)))fail('START INTERRUPTED');
  else if(!fuelFeed(s,String(i))||f.motion?.fuel===0)fail('NO FUEL FEED');
  if(!n||!u.starter)continue;
  const {n2,burn}=spool(u);
  if(!u.lever){
   const target=air.free===0?22:27;
   u.n2=Math.min(target,n2+(air.free===0?5:7));
   u.stable=u.n2===n2?(u.stable||0)+1:0;
   u.step=1;
   continue;
  }
  // Ramp through fuel admission, light-off, acceleration, cutout and idle.
  const rate=!u.cutout&&air.free===0?.75:1;
  u.burn=Math.min(4,burn+rate);
  delete u.energy;
  const anchor=[32,47,56,60];
  const segment=Math.floor(u.burn);
  const low=segment?anchor[segment-1]:n2;
  const fraction=segment?u.burn-segment:rate/(1-burn);
  u.n2=segment===4?60:+(low+(anchor[segment]-low)*fraction).toFixed(2);
  u.step=Math.min(3,1+Math.floor(u.burn));
  if(u.burn>=1&&['NO LIGHT-OFF','HOT START'].includes(event)){
   if(event==='NO LIGHT-OFF')u.n2=n2;
   fail(event);
  }else if(u.burn>=2&&['HUNG START','OIL PRESSURE'].includes(event)){
   if(event==='HUNG START')u.n2=32;
   fail(event);
  }else if(u.n2>=56){
   u.cutout=true;
   if(u.burn===4){u.step=4;u.starter=false;s['eng'+i]='run'}
  }
 }
}
function leverView(s){
 return [1,2].map(i=>`<button class="btn" aria-pressed="${!!startUnit(s,i).lever}" onclick="startLever(${i})"><i></i>ENG ${i} START LEVER · ${startUnit(s,i).lever?'IDLE':'CUTOFF'}</button>`).join('');
}
function engineLab(f){const s=f.sys;
 return [1,2].map(i=>engineStrip(f,i)+`<label>سيناريو ${i} <select onchange="const f=f0();f.sys.startFault??={};f.sys.startFault[${i}]=this.value;saveF(f)">${['NORMAL','STARTER FAILURE','INSUFFICIENT AIR','FUEL FAILURE','HOT START','HUNG START','NO LIGHT-OFF','OIL PRESSURE'].map(x=>`<option ${x===s.startFault?.[i]?'selected':''}>${x}</option>`).join('')}</select></label>`).join('');
}

function hydraulic(s,k){
 const opt=s.hyd?.[k]||{},g=grid(s),a=k==='A',st=k==='STBY';
 const engine=!st&&!!s['hydEng'+k]&&s[a?'eng1':'eng2']==='run';
 const electric=!!(st?opt.request:s['hydElec'+k])&&!!g.ac[a?1:0]&&!opt.hot;
 const quantity=opt.empty?'EMPTY':opt.low?'LOW':'NORMAL';
 const press=!s.loss?.['hyd'+k]&&!opt.empty&&(engine||electric);
 return {engine,electric,quantity,press,hot:!!opt.hot};
}
function loads(s){
 const a=hydraulic(s,'A').press,b=hydraulic(s,'B').press,st=hydraulic(s,'STBY').press;
 return {controls:a||b,rudder:a||b||st,brakes:b?'B':a?'A':null,gear:a,spoilers:a&&b?'FULL':a||b?'PARTIAL':null};
}
function hydScenario(k,key){
 const f=f0(),s=f.sys;s.hyd??={};
 const on=!s.hyd[k]?.[key];
 if(key!=='request'&&!confirm('HYD '+k+' SIM '+key+' — '+(on?'INJECT?':'CLEAR?')))return;
 const o=s.hyd[k]??={};o[key]=on;
 logCrew(f,'SCENARIO','HYD '+k+' '+key+(on?' ON':' OFF'));saveF(f);render();
}
function hydMap(s){
 const l=loads(s);
 return `<section class="card"><b>مصادر الضغط وأحمال التدريب · 13.20</b>
 ${['A','B','STBY'].map(k=>{
 const h=hydraulic(s,k);
 return `<div class="rail" dir="ltr"><b>${k}</b> ${k==='STBY'?'':tile('ENG '+(k==='A'?1:2),h.engine)} ${tile('ELEC '+(k==='A'?2:k==='B'?1:''),h.electric)} → ${tile(h.press?'PRESS':'LOW PRESSURE',h.press)} QTY ${h.quantity} ${h.hot?'OVERHEAT':''}
 ${(k==='STBY'?['request']:[]).concat('hot','low','empty').map(v=>`<button class="btn" aria-pressed="${!!s.hyd?.[k]?.[v]}" onclick="hydScenario('${k}','${v}')">${v==='request'?'SIM':s.hyd?.[k]?.[v]?'CLEAR SIM':'INJECT SIM'} ${v}</button>`).join('')}</div>`;
 }).join('')}
 <div dir="ltr" class="rail">${Object.entries(l).map(([k,v])=>tile(k.toUpperCase(),v)).join('')}</div></section>`;
}

function fcc(s,ch){
 const i=ch==='B'?1:0;
 const ir=s.units?inertial(s,i?'R':'L').nav:s.irsAligned;
 return !!grid(s).ac[i]&&ir&&hydraulic(s,ch).press;
}
function guidance(f){
 const d=f.motion;
 return {selected:[d.lat,d.vert],armed:d.armNav?['LNAV',...(!d.ap&&d.vert!=='PITCH'?[d.vert]:[])]:d.app?[d.lat!=='LOC'&&'LOC',d.vert!=='G/S'&&'G/S'].filter(Boolean):d.ap?[]:[d.lat,d.vert].filter(x=>!['ROLL','PITCH'].includes(x)),
 active:d.ap?[d.lat,d.vert]:[],cmd:d.ap?(d.channel||'A'):null,at:d.at};
}
function fmcStatus(f){
 const s=f.sys,m=f.fmc;
 return !s||!grid(s).any?'OFFLINE · PRACTICE':!s.irsAligned||!m?.pos?'NO NAV':!m.rte?'NO ROUTE':!m.perf?'NO PERF':'SIM AXIS · NO AIRAC';
}

function displayData(f,id,side,draw){
 const s=f.sys;
 if(id==='eng')return grid(s).any?draw(f):'';
 if(!grid(s).ac[side==='R'?1:0])return '';
 if(f.motion&&!inertial(s,side)[id==='nd'?'nav':'att'])
  return '<svg viewBox="0 0 300 270"><text x="150" y="135" fill="#ffb74f">IRS DATA UNAVAILABLE</text></svg>';
 return draw(f,side);
}
function migrateSystems(f){
 const s=f.sys;if(!s)return;
 if(s.units||s.irsAligned&&f.fmc?.v?.irsPos){
  overheadState(s);alignUnits(f);
 }
 for(const i of [1,2]){
  if(s['eng'+i]==='run'&&!s.starts?.[i]){
   s.starts??={};s.starts[i]={step:4,starter:false,lever:true};
  }
 }
 if(s.starts)advanceStarts(f,0);
}
function validSystems(s){
 if(s&&'navSim' in s){
  const n=s.navSim;
  if(!n||typeof n.manual!=='boolean'||![n.active,n.standby].every(a=>Array.isArray(a)&&a.length===2&&a.every(x=>Number.isInteger(x)&&x>=10810&&x<=11195&&[10,15,30,35,50,55,70,75,90,95].includes(x%100))))return false;
 }
 if(!s)return true;
 if('lights' in s&&(!s.lights||typeof s.lights!=='object'||Array.isArray(s.lights)||Object.values(s.lights).some(x=>typeof x!=='boolean')))return false;
 if(['cable','gpuPending','closed','clearCrew','startOK','packLHigh','packRHigh','fireSim','fireTest','ice1','ice2','ilsExercise'].some(k=>k in s&&typeof s[k]!=='boolean'))return false;
 if(s.loss&&(typeof s.loss!=='object'||Array.isArray(s.loss)||Object.values(s.loss).some(v=>typeof v!=='boolean')))return false;
 if('cart' in s&&typeof s.cart!=='boolean')return false;
 if(s.distribution&&(!Number.isFinite(s.distribution.center)||s.distribution.center<0||!Number.isFinite(s.distribution.delta)))return false;
 if(s.apuTicks!==undefined&&(!Number.isInteger(s.apuTicks)||s.apuTicks<0||s.apuTicks>3))return false;
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 for(const k of ['units','starts','startFault','hyd'])if(k in s&&!obj(s[k]))return false;
 for(const [k,u] of Object.entries(s.units||{})){
  if(!['L','R'].includes(k)||!obj(u)||!Number.isInteger(u.progress)||u.progress<0||u.progress>4)return false;
 }
 for(const [k,u] of Object.entries(s.starts||{})){
  if(!['1','2'].includes(k)||!obj(u))return false;
  if('cutout' in u&&typeof u.cutout!=='boolean')return false;
  if('stable' in u&&(!Number.isSafeInteger(u.stable)||u.stable<0))return false;
  if('n2' in u&&(!Number.isFinite(u.n2)||u.n2<0||u.n2>60))return false;
  if('burn' in u&&(!Number.isFinite(u.burn)||u.burn<0||u.burn>4||u.starter&&u.burn===4))return false;
  if(('energy' in u&&(!Number.isFinite(u.energy)||u.energy<0||u.energy>=1))||!Number.isInteger(u.step)||u.step<0||u.step>4||typeof u.starter!=='boolean'||typeof u.lever!=='boolean')return false;
 }
 return Object.entries(s.hyd||{}).every(([k,v])=>['A','B','STBY'].includes(k)&&obj(v));
}

// Virtual operator policy. Legacy flights past the stand never acquire new equipment.
function gpuAttached(s){return s.cable??!!s.gpu}
function gpuBlocked(s){return gpuAttached(s)||!!s.gpuPending}
const exterior={
 position:['POSITION','تحديد اتجاه الطائرة للآخرين أثناء تجهيزها.'],
 beacon:['ANTI COLLISION','تحذير العاملين قبل دوران المحركات. لا يغني عن تصريح البدء.'],
 strobe:['STROBE','زيادة وضوح الطائرة على المدرج وفي الطيران. تجنب إبهار الطاقم الأرضي.'],
 taxi:['TAXI','إنارة مسار الحركة الأرضية، راجع خلو المسار.'],
 landL:['LANDING L','إنارة المدرج في الإقلاع والهبوط.'],landR:['LANDING R','إنارة الجانب الأيمن في الإقلاع والهبوط.'],
 turnL:['TURNOFF L','إنارة الجانب الأيسر عند الانعطاف.'],turnR:['TURNOFF R','إنارة الجانب الأيمن عند الانعطاف.'],
 wing:['WING','إنارة الجناح للفحص البصري.'],logo:['LOGO','إنارة علامة الذيل حسب سياسة المشغل.']
};
function lit(s,k){return !!s.lights?.[k]&&grid(s).any}
function rampIssues(f){
 const s=f.sys;
 return [!s.closed&&'DOORS / HATCHES',!lit(s,'position')&&'POSITION',!lit(s,'beacon')&&'ANTI COLLISION',!s.clearCrew&&'GROUND CREW CLEAR'].filter(Boolean);
}
function rampAct(k){
 const f=f0(),s=f.sys;
 if(UI.inspect)return;
 const reject=x=>{examFault(f,x);saveF(f);note(x)};
 if(Object.hasOwn(exterior,k)||k==='positionOff'){
  s.lights??={};
  if(['position','positionOff','strobe'].includes(k)){
   s.lights.position=k!=='positionOff';
   s.lights.strobe=k==='strobe';
   if(!lit(s,'position'))s.clearCrew=false;
  }else s.lights[k]=!s.lights[k];
  if(!lit(s,k)&&['position','beacon'].includes(k))s.clearCrew=false;
 }else if(['chocks','requestGPU','attachGPU','openCabin'].includes(k)){
  const a=f.motion?.inbound;
  if(![14,15].includes(f.missionStep)||a?.phase!=='DOCKED'||f.motion.gs||!f.tq.parkingBrake||f.motion.radio!==10)return reject('STAND · PARK APPROVAL / PARK BRAKE');
  if(k==='chocks')a.chocks=true;
  else if(!a.chocks)return reject('STAND · WHEEL CHOCKS');
  else if(k==='openCabin'){
   if(s.eng1!=='off'||s.eng2!=='off'||s.lights?.beacon)return reject('ENGINE OFF / BEACON OFF');
   s.closed=false;
  }else if(gpuAttached(s))return reject('GPU · ALREADY ATTACHED');
  else if(k==='requestGPU')a.requestGPU=true;
  else if(a.requestGPU){s.cable=true;s.gpuPending=false;a.requestGPU=false}
  else return reject('REQUEST GPU FIRST');
 }else if(k==='remove'){
  if(s.gpu||grid(s).ac.includes('EXT'))return reject('GPU • افصل التغذية الكهربائية أولاً');
  if(!gpuAttached(s))return;
  s.gpuPending=true;
 }else if(k==='clear'&&s.gpuPending&&!s.gpu){
  s.cable=false;s.gpuPending=false;
 }else if(k==='doors'&&!f.motion?.air&&!f.motion?.gs)s.closed=true;
 else if(k==='crew'){
  if(!s.closed||!lit(s,'position')||!lit(s,'beacon')||!f.tq?.parkingBrake)return reject('CHECK DOORS / LIGHTS / PARKING BRAKE');
  s.clearCrew=true;
 }else if(k==='permit'&&!f.motion&&!rampIssues(f).length&&f.tq.parkingBrake)s.startOK=true;
 else return reject('GROUND • CHECK PREREQUISITES');
 logCrew(f,'GROUND',k+' • '+(k==='positionOff'||s.lights?.[k]===false?'OFF':'OK'));saveF(f);render();
}
// Arrival services and final power isolation are different observable states.
function standStatus(f){
 const s=f.sys,a=f.motion?.inbound,g=grid(s);
 if(!a)return null;
 const issues=[];
 if(a.stopMode||a.phase!=='DOCKED'||f.motion.radio!==10||f.motion.gs||!f.tq.parkingBrake)issues.push('STAND / PARK BRAKE');
 if(!a.chocks)issues.push('WHEEL CHOCKS');
 if([1,2].some(i=>s['eng'+i]!=='off'||startUnit(s,i).starter||startUnit(s,i).lever))issues.push('ENGINE / START');
 if(s.lights?.beacon)issues.push('BEACON');
 const ready=!issues.length&&s.closed===false&&g.ac.every(x=>x==='EXT'||x==='APU')&&g.dc.every(Boolean);
 if(!s.closed)issues.push('CLOSE DOORS');
 if(gpuBlocked(s)||a.requestGPU)issues.push('GPU CABLE');
 if(s.apuTicks||s.apuRun||s.apuGen||s.apuSelector&&s.apuSelector!=='OFF')issues.push('APU');
 if(s.bat||s.gen1||s.gen2||s.gpu||g.any||g.dc.some(Boolean)||g.switched||g.standby.some(Boolean))issues.push('AC / DC / BAT');
 if(s.pumpL||s.pumpR||Object.values(s.fuelSwitches||{}).some(Boolean))issues.push('FUEL PUMPS');
 for(const k of ['hydElecA','hydElecB','apuBleed','packL','packR'])if(s[k])issues.push(k);
 for(const k of ['irsL','irsR'])if((s[k]||s.irsMode||'OFF')!=='OFF')issues.push(k);
 if(Object.keys(exterior).some(k=>s.lights?.[k]))issues.push('LIGHTS');
 return {ready,issues};
}
function rampView(f){
 const s=f.sys,status=standStatus(f);
 const act=(k,t)=>`<button class="btn" onclick="rampAct('${k}')">${t}</button>`;
 return `<section id="ramp" dir="ltr"><b>SIM · GROUND</b> GPU ${gpuAttached(s)?'CABLE ATTACHED':'CABLE CLEAR'} · ${grid(s).available?'AVAILABLE':'UNAVAILABLE'} · ${grid(s).ac.includes('EXT')?'ON BUS':'OFF BUS'}
 ${[14,15].includes(f.missionStep)&&f.motion?.inbound?.phase==='DOCKED'?`<div data-ramp-service>SIM ${TaxiIn.stand(f.motion.inbound)} · AC ${grid(s).ac.map(v=>v||'OFF').join('/')} · ${status.ready?'POWERED TURNAROUND · SECURE STILL PENDING':''} · ${status.issues.length?'SECURE · '+status.issues.join(' / '):'SIM COLD & DARK'}
 ${!f.tq.parkingBrake||f.motion.radio!==10?'SET PARK BRAKE AFTER PARKING APPROVAL':!f.motion.inbound.chocks?act('chocks','Ground · Confirm wheel chocks'):
 'CHOCKS SET '+(!gpuAttached(s)?f.motion.inbound.requestGPU?act('attachGPU','Ground · Confirm GPU attached'):act('requestGPU','Request GPU'):'')+(s.closed?act('openCabin','Open doors · ENG / BEACON OFF'):'DOORS OPEN '+act('doors','Cabin · Close doors and hatches'))}</div>`:''}
 ${s.gpuPending?act('clear','Ground crew · Confirm cable removed & clear'):gpuAttached(s)?act('remove','Request GPU removal'):''}
 ${(f.missionStep||0)<=6?`<div>${s.closed?'DOORS CLOSED':act('doors','Cabin · Confirm doors & hatches closed')} ${s.clearCrew?'CREW CLEAR':act('crew','Ground · Check start area clear')} ${f.motion?'ATC · Ground':s.startOK?'START APPROVED':act('permit','SIM · Request stand start approval')}</div>`:''}</section>`;
}
function positionSelector(s){
 const selected=s.lights?.strobe?'strobe':s.lights?.position?'position':'positionOff';
 return `<div id="posLights" role="group" aria-label="POSITION"><b>POSITION · SIM</b>
 ${[['strobe','STROBE &amp; STEADY'],['positionOff','OFF'],['position','STEADY']].map(([k,label])=>
 `<button class="btn ${selected===k?'pri':''}" aria-pressed="${selected===k}" style="display:block;width:100%;min-height:40px;white-space:normal" onclick="rampAct('${k}')">${label}</button>`).join('')}
 <small>POS ${lit(s,'position')?'LIT':'DARK'} · STROBE ${lit(s,'strobe')?'LIT':'DARK'}</small></div>`;
}
function lightPanel(s){
 return `<section class="metal" dir="ltr"><h4>EXTERIOR LIGHTS · SIM AC</h4><div class="rack">${positionSelector(s)}${Object.entries(exterior).filter(([k])=>!['position','strobe'].includes(k)).map(([k,[name,why]])=>`<button class="ov-control ${s.lights?.[k]?'is-on':''}" title="${why}" onclick="rampAct('${k}')"><span>${name}</span><span class="ov-mech"><i></i></span>${s.lights?.[k]?'ON':'OFF'} · ${lit(s,k)?'LIT':'DARK'}</button>`).join('')}</div><details dir="rtl"><summary>وظائف الأضواء · نموذج تدريبي</summary>${Object.values(exterior).map(([n,w])=>n+' — '+w).join('<br>')}</details></section>`;
}
