// Synthetic arrival apron, local metres. No real airport geometry or frequencies.
const TaxiIn=(()=>{
 const active=f=>f.missionStep===14&&f.motion?.inbound;
 function begin(f){
  const d=f.motion;
  if(!d?.touch||d.air||d.inbound)return;
  d.inbound={phase:'EXIT REQUEST',x:0,y:0,metres:0,start:d.time,fuel:d.fuel,axis:d.wheelTrack??d.heading};
 }
 const phases=['EXIT REQUEST','EXIT','VACATED','TAXI','DOCKED'];
 function valid(a){
  return a&&phases.includes(a.phase)&&['x','y','metres','start','fuel','axis'].every(k=>Number.isFinite(a[k]))&&a.metres>=0&&a.fuel>=0;
 }
 function call(f){
  const a=active(f);
  if(!a)return;
  if(a.phase==='EXIT REQUEST')return [14,'Tower','Exit right runway','مخرج E · انعطف يميناً وتوقف عند H',()=>f.plan?.arrival||'SIM'];
  if(a.phase==='VACATED')return [14,'Arrival Ground','Taxi via Bravo to stand','بعد إخلاء المدرج توقف في الموقف التدريبي',()=>'S1'];
 }
 function ack(f){
  const a=active(f);
  if(!a||!call(f))return false;
  a.phase=a.phase==='VACATED'?'TAXI':'EXIT';
  return true;
 }
 function pose(f){
  const a=active(f),d=f.motion;
  const hdg=((d.wheelTrack??d.heading)-a.axis+540)%360-180;
  const offset=a.y<15?Math.hypot(a.x,15-a.y)-15:a.x-15;
  const left=(a.phase==='TAXI'||a.phase==='DOCKED'?135:65)-a.y;
  return {hdg,offset,left,limit:a.y>115?4:a.y<25?6:10};
 }
 function power(f){
  return grid({...f.sys,gen1:false,gen2:false}).ac.every(Boolean);
 }
 function shutdown(f){
  const a=active(f);
  if(!a)return '';
  if(a.phase!=='DOCKED')return 'TAXI IN · أكمل السير إلى S1 والتوقف أولاً';
  if(f.motion.radio!==10)return 'RAMP · اطلب موافقة الوقوف';
  if(!f.tq.parkingBrake)return 'PARK BRAKE · SET';
  if(!power(f))return 'اضبط APU على ON ثم START وانتظر AVAILABLE ثم صِل APU GEN، أو صِل GPU وتحقق من الحافلتين.';
  return '';
 }
 function tick(f,h){
  const a=active(f),d=f.motion;
  if(!a)return false;
  const {hdg,offset,limit}=pose(f);
  a.metres+=d.gs*Air.kt*h;
  if(!d.gs&&Math.abs(offset)<=6&&Math.abs(hdg-90)<=6){
   if(a.phase==='EXIT'&&a.y>=52&&a.y<=78)a.phase='VACATED';
   else if(a.phase==='TAXI'&&Math.abs(a.y-135)<=5&&Math.abs(offset)<=4)a.phase='DOCKED';
   else return false;
   Motion.record(d,'SIM BRAVO '+a.phase);
   return true;
  }
  // Freeze at the warning line until the trainee commands full braking.
  // 6 m buffer to the hold boundary, 10 kt maximum on the straight.
  if(a.phase==='EXIT'&&a.y>=72&&d.gs>0&&!fullBrake(f))return true;
  return d.gs>limit&&!d.brake&&!d.toeL&&!d.toeR&&!f.tq.parkingBrake;
 }
 function fullBrake(f){
  const d=f.motion;
  return !f.tq.thrust1&&!f.tq.thrust2&&(d.brake||f.tq.parkingBrake||Math.min(d.toeL,d.toeR)===100);
 }
 function hold(f){
  const a=active(f);
  return a?.phase==='EXIT'&&a.y>=72&&!fullBrake(f);
 }
 function guide(f){
  const a=active(f),{hdg,offset,left,limit}=pose(f);
  if(a.phase==='DOCKED')return shutdown(f)||'تحقق من تغذية الحافلتين ثم أوقف المحركين من START LEVERS.';
  if(a.phase==='EXIT REQUEST')return 'Tower · اطلب تصريح الخروج يميناً قبل الحركة.';
  if(a.phase==='VACATED')return 'RUNWAY VACATED · اطلب تصريح Arrival Ground إلى S1.';
  if(hold(f))return 'HOLD H · اخفض الدفع للصفر واضبط BRAKE BOTH عند 100% ثم استأنف حتى التوقف.';
  if(f.tq.parkingBrake)return 'PARK BRAKE · حرّر فرامل الوقوف قبل التحرك.';
  if(f.motion.gs>limit)return 'SPEED · اخفض الدفع واضغط BRAKE BOTH ثم استأنف.';
  if(left< -5||Math.abs(offset)>8)return 'OFF ROUTE · توقف وصحح الاتجاه، أو أعد المحاولة من نقطة المرحلة.';
  if(a.y<15&&hdg<87)return 'انعطف يميناً باستخدام TILLER نحو 90° نسبياً ثم أعده للوسط. حرر الفرامل وارفع الدفع تدريجياً.';
  return left<=5?'STOP · الدفع للخمول والفرامل حتى صفر':Math.abs(offset)>2?(offset>0?'صحح يميناً':'صحح يساراً'):'تابع على المحور وراقب مسافة التوقف.';
 }
 function view(f){
  const a=active(f),d=f.motion,{hdg,offset,left,limit}=pose(f);
  const x=30+a.x,y=30+a.y;
  return `<section class="card" id="taxiIn" dir="ltr"><b>SIM ONLY · ${a.phase} · ${a.phase==='TAXI'||a.phase==='DOCKED'?'STAND S1':'EXIT E → HOLD H'}</b>
  <div data-inbound>HDG Δ ${hdg.toFixed(1)}° / 90° · XTK ${offset.toFixed(1)} m · LEFT ${left.toFixed(1)} m · GS ${d.gs.toFixed(1)} / ${limit} KT</div>
  <div>${a.metres.toFixed(1)} m · ${Math.round(d.time-a.start)} s · BURN ${(a.fuel-d.fuel).toFixed(1)} kg · BRAKE L/R ${d.toeL||0}/${d.toeR||0}% · BUS ${grid(f.sys).ac.join('/')}</div>
  <svg viewBox="0 0 210 185" style="width:100%;max-height:220px;background:#102431">
   <path stroke="#465363" stroke-width="32" d="M0 30H210"/><path stroke="#555" stroke-width="16" fill="none" d="M30 30a15 15 0 0 1 15 15V165"/>
   <path stroke="#ffda75" stroke-dasharray="3 2" fill="none" d="M0 30H30a15 15 0 0 1 15 15V165"/>
   <path stroke="orange" d="M35 108H55"/><rect x="40" y="160" width="10" height="10" fill="lime"/>
   <g fill="white" font-size="10"><text x="88" y="33">RWY · SIM</text><text x="60" y="56">E</text><text x="60" y="96">H · STOP</text><text x="60" y="128">BRAVO</text><text x="60" y="168">S1 · STOP</text></g>
   <path transform="translate(${x} ${y}) rotate(${hdg})" d="M8 0L-5 -4L-2 0L-5 4Z" fill="cyan"/>
  </svg><p dir="rtl">مخطط افتراضي للتمرين فقط. ${exam(f)?'':guide(f)}</p></section>`;
 }
 return {hold,active,begin,valid,call,ack,tick,view,shutdown,guide};
})();
