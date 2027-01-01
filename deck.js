// Only selected values and discrete system states are available in this trainer.
const modes=['APP','VOR','MAP','PLAN'], ranges=[5,10,20,40,80,160,320,640];
const knobs={
 courseL:['COURSE L',0,359,1],ias:['IAS',100,399,1],heading:['HEADING',0,359,1],
 altitude:['ALTITUDE',0,42000,100],vs:['VERT SPEED',-6000,6000,100],courseR:['COURSE R',0,359,1],
 baro:['BARO hPa',950,1050,1],mode:['MODE',0,3,1],range:['RANGE NM',0,7,1],
 fltAlt:['FLT ALT',0,42000,500],landAlt:['LAND ALT',-1000,14000,50],
 com1Standby:['VHF 1 STBY',118,136.975,.025],com2Standby:['VHF 2 STBY',118,136.975,.025]
};
function efis(f){
 const a=f.efis||{};
 return {baro:Number.isInteger(a.baro)&&a.baro>=950&&a.baro<=1050?a.baro:1013,
  mode:modes.includes(a.mode)?a.mode:'MAP',range:ranges.includes(a.range)?a.range:40,std:a.std===true,meters:a.meters===true};
}
function knobValue(f,k){
 const e=efis(f);
 if(k==='mode')return modes.indexOf(e.mode);
 if(k==='range')return ranges.indexOf(e.range);
 if(k==='baro')return e.baro;
 if(k.startsWith('com'))return +pedState(f)[k];
 if(k.endsWith('Alt'))return +f.sys[k];
 return +mcpState(f)[k];
}
function knobSpec(f,k){
 if(f.plan?.version===3&&k.startsWith('com'))return [knobs[k][0],118,136.975,.025];
 return knobs[k];
}
function turn(k,d){
 const f=f0();
 if(!f||UI.inspect||!Object.hasOwn(knobs,k))return;
 const [,min,max,step]=knobSpec(f,k);
 let v=+(knobValue(f,k)+d*step).toFixed(3);
 v=max===359?(v+360)%360:Math.max(min,Math.min(max,v));
 if(k==='mode'||k==='range'||k==='baro'){
  f.efis=efis(f);
  f.efis[k]=k==='mode'?modes[v]:k==='range'?ranges[v]:v;
  if(k==='baro')f.efis.std=false;
  saveF(f);render();
 }else if(k.startsWith('com'))pedSet(k,v);
 else if(k.endsWith('Alt'))overheadSelect(k,v);
 else mcpSet(k,v);
}
function toggleMeters(){
 const f=f0();if(!f||UI.inspect)return;
 f.efis=efis(f);f.efis.meters=!f.efis.meters;saveF(f);render();
}
function toggleStd(){
 const f=f0(); if(!f||UI.inspect)return;
 f.efis=efis(f); f.efis.std=!f.efis.std; saveF(f);render();
}
function dial(f,k){
 const [name,min,max,step]=knobSpec(f,k),v=knobValue(f,k),e=efis(f);
 const set=k.startsWith('com')?'pedSet':k.endsWith('Alt')?'overheadSelect':'mcpSet';
 const read=['mode','range','baro'].includes(k)?`<output>${k==='baro'&&e.std?'STD':e[k]}</output>`:
 `<input aria-label="${name}" type="number" min="${min}" max="${max}" step="${step}" value="${k.startsWith('com')?(v?v.toFixed(3):''):v}" onchange="${set}('${k}',this.value)">`;
 return `<div class="dial" data-key="${k}">${name}${read}${k.startsWith('com')?`<div><button onclick="turn('${k}',-40)">− MHz</button><button onclick="turn('${k}',40)">+ MHz</button></div><small>FINE · 25 kHz</small>`:''}<div>
 <button aria-label="${name} −" onclick="turn('${k}',-1)">−</button>
 <button class="pin" aria-label="${name} +" style="--rot:${(v/step*15)%360}deg" onclick="turn('${k}',1)"></button>
 <button aria-label="${name} +" onclick="turn('${k}',1)">+</button></div></div>`;
}
function glareshieldEFIS(f){return ` <section class="metal efis"><h4>EFIS <button aria-pressed="${efis(f).meters}" onclick="toggleMeters()">MTRS</button> <button aria-pressed="${efis(f).std}" onclick="toggleStd()">STD</button></h4><div class="rack">${['mode','range','baro'].map(k=>dial(f,k)).join('')}</div></section>`}
function glareshield(f){
 const m=mcpState(f);
 const fd=k=>`<button class="switch" aria-pressed="${!!m[k]}" onclick="mcpSet('${k}')">F/D<br>${m[k]?'ON':'OFF'}</button>`;
 return `<div class="glareshield">
${glareshieldEFIS(f)}
 <section class="metal mcp"><h4>MODE CONTROL PANEL</h4><div class="rack">${dial(f,'courseL')}${fd('fdL')}${['ias','heading','altitude','vs'].map(k=>dial(f,k)).join('')}${fd('fdR')}${dial(f,'courseR')}</div></section></div>`;
}
const padHeading=v=>String(+v).padStart(3,'0');
function pfd(f){
 const m=mcpState(f),e=efis(f);
 const tick=x=>Array.from({length:15},(_,i)=>`<path d="M${x} ${61+i*10} h${(x<100?1:-1)*(i%2?5:11)}" stroke="#c6d0d9"/>`).join('');
 return `<svg viewBox="0 0 300 270" aria-label="PFD">
 <text x="150" y="20" fill="#72e4bf">${m.fdL?'F/D SEL':'F/D OFF'}</text>
 ${e.meters?`<text x="253" y="20" fill="#cce4f8">${Math.round(+m.altitude*0.3048)} M</text>`:''}
 <g fill="#f290ff"><text x="38" y="39">${+m.ias} KT</text><text x="257" y="39">${+m.altitude} FT</text></g>
 <path fill="#25333f" d="M5 49H52V212H5Z M244 49H295V212H244Z"/>
 ${tick(41)}${tick(255)}
 <rect x="60" y="51" width="176" height="157" rx="30" fill="#0b131c" stroke="#475362"/>
 <path stroke="#87929d" fill="none" d="M88 94Q150 21 212 94 M150 64v9 M112 73l5 9 M188 73l-5 9 M78 133h29v8 M222 133h-29v8"/>
 <g fill="#ffc354"><text x="149" y="115">ATT</text><text x="149" y="163">NO MOTION DATA</text><text x="27" y="136">IAS</text><text x="270" y="136">ALT</text></g>
 ${speedStrip(f,180)}
 <text x="150" y="197" fill="#e891ff">V/S SEL ${+m.vs}</text>
 <path d="M71 267 Q150 185 229 267" fill="none" stroke="#c8d3db"/>
 <text x="150" y="254" fill="#ec96ff">${padHeading(m.heading)}°</text><text x="41" y="234" fill="#ef96ff">HDG SEL</text>
 <text x="252" y="234" fill="#75edaa">${e.std?'STD':e.baro+' HPA'}</text></svg>`;
}
function nd(f,side){
 const e=efis(f),m=mcpState(f),s=f.sys,route=f.fmc?.rte;
 const fixes=(side?inertial(s,side).nav:s.irsAligned)?fixOverlay(f,e):'';
 if(fixes)return `<svg viewBox="0 0 300 270" aria-label="ND">
 <text x="150" y="20">${e.mode} · N↑ · ${e.range} NM</text>
 <defs><clipPath id="fixScope"><circle cx="150" cy="138" r="106"/></clipPath></defs>
 <circle cx="150" cy="138" r="106" fill="none" stroke="#637688"/>
 <g clip-path="url(#fixScope)">${fixes}</g><circle cx="150" cy="138" r="4" fill="white"/>
 <text x="150" y="262" fill="#95ddef">FIX · ${escCdu(f.dep)} ARP</text></svg>`;
 const plan=e.mode==='PLAN',radio=['VOR','APP'].includes(e.mode);
 return `<svg viewBox="0 0 300 270" aria-label="ND">
 <text x="46" y="24" fill="#fff">${e.mode}</text><text x="238" y="24" fill="#fff">${e.range} NM</text>
 <text x="150" y="46" fill="#ee99ff">${radio?'CRS '+padHeading(m.courseL):'SEL HDG '+padHeading(m.heading)}°</text>
 ${plan?`<text x="150" y="78" fill="#95ddef">ROUTE • LIST ONLY</text>${route?[f.dep,...DWPS,f.arr].map((w,i)=>`<text x="150" y="${104+22*i}" fill="#f09cff">${escCdu(w)}</text>`).join(''): '<text x="150" y="150">NO RTE</text>'}`:
 `<g stroke="#637688" fill="none" stroke-dasharray="4 5"><path d="M15 194a135 135 0 0 1 270 0"/><path d="M77 194a73 73 0 0 1 146 0"/></g>
 <text x="150" y="99" fill="#c7dfef">${e.range/2}</text>
 <text x="150" y="156" fill="#ffbf4d">${radio?'NO RADIO DATA':!s.irsAligned?'IRS NOT ALIGNED':'NO TRACK DATA'}</text>
 <text x="150" y="198" fill="#d89aff">${route?escCdu(f.dep)+' / '+escCdu(f.arr):'NO ACTIVE ROUTE'}</text>`}
 <text x="150" y="250" fill="#97c8e7">${s.irsAligned?'IRS ALIGNED':'IRS UNAVAILABLE'}</text></svg>`;
}
function mainPanel(f,area="all"){
 const s=f.sys,on=area==='center'?busPower(s):!!grid(s).ac[area==='officer'?1:0];
 const du=(id,label,draw)=>`<section id="${id}" class="metal du"><h4>${label}</h4><div class="glass">${displayData(f,id,area==='officer'?'R':'L',f.motion?({pfd:motionPFD,nd:motionND,eng:motionEng}[id]):draw)}</div></section>`;
 if(area!=='all'){
  const primary=du('pfd','PRIMARY FLIGHT DISPLAY',pfd);
  const nav=du('nd','NAVIGATION DISPLAY',nd);
  const pair=area==='officer'?nav+primary:primary+nav;
  const engine=du('eng','ENGINE / SYSTEMS',engines);
  return `<div id="mainPanel" dir="ltr" class="station-du">${area==='center'?engine:pair}</div>
  <p class="muted">${!on?'الشاشات مطفأة حتى توصيل طاقة AC':f.motion?'قراءات نموذج التدريب':'أهداف مختارة فقط • الحركة غير مفعلة'}${area==='officer'?' · عرض مشترك لبيانات القائد بترتيب معكوس':''}</p>`;
 }
 return `<div id="mainPanel" dir="ltr">${glareshield(f)}
 <div class="screens">${du('pfd',f.motion?'PFD • TRAINING':'PFD • SELECTED TARGETS',pfd)}${du('nd','ND • TRAINING',nd)}${du('eng','ENGINE / SYSTEMS',engines)}</div>
 <div class="rail">${[['AC BUS',on],['BAT',s.bat],['GRD PWR',s.gpu],['APU GEN',s.apuRun&&s.apuGen],['GEN 1',onlineGen(s,1)],['GEN 2',onlineGen(s,2)],['IRS',s.irsAligned]].map(([k,b])=>`<span class="${b?'lit':''}">${k}</span>`).join('')}</div></div>
 <p class="muted">شاشات القائد والوسط • ${on&&f.motion?'حركة محلية تقريبية وقراءات محرك تدريبية.':on?'القيم الأرجوانية أهداف مختارة. لا توجد بيانات حركة أو قياسات محرك مستمرة.':'الشاشات مطفأة لغياب تغذية AC.'} تبقى إعدادات التدريب متاحة دون طاقة. مؤشرات التغذية أسفل الشاشات تعليمية.</p>`;
}

function codeWheel(index,delta){
 const f=f0();if(!f||UI.inspect)return;
 const digits=String(pedState(f).squawk).padEnd(4,'0').split('');
 digits[index]=(+digits[index]+delta+8)%8;
 pedSet('squawk',digits.join(''));
}
function codeWheels(){
 return `<div class="code-wheels">${[0,1,2,3].map(i=>`<div><button aria-label="Digit ${i+1} +" onclick="codeWheel(${i},1)">+</button><button aria-label="Digit ${i+1} −" onclick="codeWheel(${i},-1)">−</button></div>`).join('')}</div>`;
}
function stations(){
 return `<div id="stations">${[['mainPanel','MCP / EFIS'],['pfd','PFD'],['nd','ND'],['eng','ENG'],['quadrant','Throttle'],['pedestal','Pedestal'],['ovShell','Overhead']].map(([id,name])=>`<button class="btn" onclick="document.getElementById('${id}').scrollIntoView({block:'start'})">${name}</button>`).join('')}<button class="btn" onclick="go('cdu')">CDU</button></div>`;
}
function stops(f,k,values){
 const ped=k==='xpdr',current=(ped?pedState(f):tqState(f))[k];
 const set=ped?'pedSet':'tqSet';
 return `<div class="stops">${values.map(v=>`<button aria-pressed="${current===v}" onclick="${set}('${k}','${v}')">${v}</button>`).join('')}</div>`;
}
Object.assign(controls,{
 mode:'EFIS MODE • اختيار عرض ND. تعرض PLAN قائمة المسار فقط.',
 range:'RANGE • مسافة العرض المختارة بالميل البحري، دون إحداثيات حية.',
 meters:'MTRS • يعرض الارتفاع المختار بالمتر إلى جانب القدم للمقارنة.',
 baro:'BARO • اختيار الضغط المرجعي من نشرة الطقس. STD يعرض المرجع القياسي.'
});
document.addEventListener('wheel',event=>{
 const dial=event.target.closest('.dial');
 if(!dial||UI.inspect||!event.deltaY)return;
 event.preventDefault();turn(dial.dataset.key,event.deltaY<0?1:-1);
},{passive:false});

// Horizontal detents. Keep vertical swipes available to the browser.
document.addEventListener('pointerdown',e=>{
 const pin=e.target.closest?.('.dial .pin');
 if(!pin||!e.isPrimary||e.button!==0||UI.inspect)return;
 const key=pin.closest('.dial').dataset.key;
 const from=pin.style.getPropertyValue('--rot');
 const start=e.clientX,radio=key.startsWith('com');
 const stepsAt=ev=>Math.trunc(((ev.clientX-start)+(radio?e.clientY-ev.clientY:0))/12);
 const move=event=>{
  if(event.pointerId!==e.pointerId)return;
  pin.style.setProperty('--rot',(parseFloat(from)+stepsAt(event)*15)+'deg');
 };
 const end=event=>{
  if(event.pointerId!==e.pointerId)return;
  pin.removeEventListener('pointermove',move);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pin.removeEventListener(type,end);
  pin.style.setProperty('--rot',from);
  const steps=stepsAt(event);
  if(event.type==='pointerup'&&steps){
   pin.addEventListener('click',ev=>{ev.stopImmediatePropagation();ev.preventDefault()},{once:true,capture:true,signal:AbortSignal.timeout(250)});
   turn(key,steps);
  }
 };
 pin.setPointerCapture(e.pointerId);
 pin.addEventListener('pointermove',move);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])pin.addEventListener(type,end);
});
