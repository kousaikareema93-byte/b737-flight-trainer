// Synthetic arrival apron, local metres. No real airport geometry or frequencies.
const TaxiIn=(()=>{
 const powerAdvice='اضبط APU على ON ثم START وانتظر AVAILABLE ثم صِل APU GEN، أو من Cockpit → Ground ثبّت الأوتاد واطلب GPU وأكّد توصيله ثم اختر GRD POWER وتحقق من الحافلتين.';
 const active=f=>f.missionStep===14&&f.motion?.inbound;
 const stand=a=>a.left?'N2':'S1';
 const end=a=>a.left?175:135;
 const side=a=>a.left?-1:1;
 function choose(left){
  const f=f0(),a=active(f);
  if(UI.inspect||!a||a.phase!=='EXIT REQUEST'||f.motion.requested||f.motion.radio!==9)return;
  a.left=left;
  saveF(f);render();
 }
 function begin(f){
  const d=f.motion;
  if(!d?.touch||d.air||d.inbound)return;
  d.inbound={phase:'EXIT REQUEST',x:0,y:0,metres:0,start:d.time,fuel:d.fuel,axis:d.wheelTrack??d.heading};
 }
 const phases=['EXIT REQUEST','EXIT','VACATED','TAXI','DOCKED'];
 function valid(a){
  return a&&(!('stopMode' in a)||['EMERGENCY','DRILL'].includes(a.stopMode))&&['chocks','requestGPU','left'].every(k=>!(k in a)||typeof a[k]==='boolean')&&phases.includes(a.phase)&&['x','y','metres','start','fuel','axis'].every(k=>Number.isFinite(a[k]))&&a.metres>=0&&a.fuel>=0;
 }
 function call(f,phase=active(f)?.phase){
  const a=active(f);
  if(!a)return;
  if(phase==='EXIT REQUEST')return [14,'Tower',a.left?'Exit left runway':'Exit right runway',a.left?'مخرج W · انعطف يساراً وتوقف عند H':'مخرج E · انعطف يميناً وتوقف عند H',()=>f.plan?.arrival||'SIM'];
  if(phase==='VACATED')return [14,'Arrival Ground',a.left?'Taxi via Charlie to stand':'Taxi via Bravo to stand','بعد إخلاء المدرج توقف في الموقف التدريبي',()=>stand(a)];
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
  const left=(a.phase==='TAXI'||a.phase==='DOCKED'?end(a):65)-a.y;
  return {hdg,offset,left,limit:a.y>end(a)-20?4:a.y<25?6:10};
 }
 function power(f){
  return grid({...f.sys,gen1:false,gen2:false}).ac.every(Boolean);
 }
 function stopResult(a){
  return 'SIM '+a.stopMode+' · '+(a.stopMode==='DRILL'?'تدريب محرك واحد':'إيقاف طارئ')+' · لا يُحتسب تأميناً عادياً. أعد المحاولة من نقطة الحفظ.';
 }
 function canStop(f,mode){
  const a=active(f),d=f.motion,s=f.sys,q=f.tq;
  if(!a||a.stopMode||f.completed||UI.inspect||Sim.running(f)||d.air||!d.touch||
     d.gs!==0||!q.parkingBrake||q.thrust1!==0||q.thrust2!==0)return false;
  if(mode==='EMERGENCY')return s.eng1==='run'||s.eng2==='run';
  return mode==='DRILL'&&f.practiceStage===14&&!exam(f)&&a.phase==='DOCKED'&&
   d.radio===10&&a.chocks&&s.eng1==='run'&&s.eng2==='run'&&
   grid({...s,gen2:false}).ac.every(Boolean);
 }
 function stopExercise(mode){
  const f=f0();
  if(!canStop(f,mode))return;
  const prompt=mode==='DRILL'?'تمرين منفصل لإيقاف المحرك 2 فقط':'إيقاف طارئ للمحركين مع احتمال فقد التغذية';
  if(!confirm('SIM ONLY · '+prompt+' · سينتهي التمرين دون نجاح المرحلة. متابعة؟'))return;
  const d=f.motion,s=f.sys;
  d.inbound.stopMode=mode;
  f.pauseSys=true;
  for(const i of mode==='DRILL'?[2]:[1,2]){
   s['eng'+i]='off';s.starts??={};s.starts[i]={step:0,starter:false,lever:false};
   d['ff'+i]=d['n'+i]=0;
  }
  settle(s);
  const result='SIM '+mode+' · '+grid(s).ac.map(x=>x||'OFF').join('/');
  logCrew(f,'STOP',result);Motion.record(d,result);FDR.sample(f,result);
  saveF(f);render();
 }
 function stopPanel(f,a){
  if(a.stopMode)return '<p role="alert" dir="rtl">'+stopResult(a)+'</p>';
  return `<details><summary>SIM · إيقاف استثنائي</summary>
   <p dir="rtl">للمحاكاة فقط. أوقف الزمن والحركة، صفّر الدفع وثبّت فرامل الوقوف. ينتهي التمرين دون نجاح المرحلة.</p>
   <button class="btn" onclick="TaxiIn.stopExercise('EMERGENCY')" ${canStop(f,'EMERGENCY')?'':'disabled'}>SIM EMERGENCY STOP</button>
   ${f.practiceStage===14&&!exam(f)?`<p dir="rtl">تدريب خاص عند الموقف بعد التصريح والأوتاد مع استمرار تغذية الحافلتين دون GEN 2.</p>
   <button class="btn" onclick="TaxiIn.stopExercise('DRILL')" ${canStop(f,'DRILL')?'':'disabled'}>SIM ENG 2 DRILL</button>`:''}</details>`;
 }
 function shutdown(f){
  const a=active(f);
  if(!a)return '';
  if(a.stopMode)return stopResult(a);
  if(a.phase!=='DOCKED')return 'TAXI IN · أكمل السير إلى الموقف والتوقف أولاً';
  if(f.motion.radio!==10)return 'RAMP · اطلب موافقة الوقوف';
  if(!f.tq.parkingBrake)return 'PARK BRAKE · SET';
  if(!power(f))return powerAdvice;
  return '';
 }
 function recovery(f){
  const a=active(f);
  if(!a||!['EXIT','TAXI'].includes(a.phase))return false;
  const {hdg,offset,left}=pose(f);
  return left<(a.phase==='EXIT'?0:-5)||Math.abs(offset)>8||left<=6&&(Math.abs(offset)>4||Math.abs(hdg-side(a)*90)>6);
 }
 function requestTow(){
  const f=f0(),a=active(f),d=f.motion;
  if(UI.inspect||!recovery(f)||d.gs||Sim.running(f))return;
  if(f.tq.thrust1||f.tq.thrust2||d.toeL||d.toeR||d.brake||f.tq.parkingBrake||Sim.holdingBrake(d))return note('SIM TOW · الدفع والفرامل إلى صفر أثناء التوقف ثم أعد الطلب');
  a.tow=true;
  Motion.record(d,'SIM TOW REQUEST');
  Sim.start();
  if(!Sim.running(f))delete a.tow;
 }
 // Explicit classroom reposition. Local apron metres, no steering or clearance credit.
 function towStep(f,h){
  const a=active(f),d=f.motion;
  if(!a?.tow||!['EXIT','TAXI'].includes(a.phase))return false;
  const dx=15-a.x,dy=(a.phase==='EXIT'?45:end(a)-25)-a.y;
  const dist=Math.hypot(dx,dy),err=side(a)*90-pose(f).hdg;
  if(f.tq.thrust1||f.tq.thrust2||f.tq.parkingBrake||d.brake||d.toeL||d.toeR||Sim.holdingBrake(d)){
   delete a.tow;Motion.record(d,'SIM TOW CANCEL');return false;
  }
  const step=Math.min(dist,h);
  if(dist){a.x+=dx*step/dist;a.y+=dy*step/dist}
  d.heading=d.wheelTrack=((d.wheelTrack??d.heading)+Math.max(-5*h,Math.min(5*h,err))+360)%360;
  d.gs=step/h/Air.kt;
  if(!dist&&Math.abs(err)<.01){delete a.tow;a.towStop=true}
  return true;
 }
 function tick(f,h){
  const a=active(f),d=f.motion;
  if(!a)return false;
  const {hdg,offset,limit}=pose(f);
  a.metres+=d.gs*Air.kt*h;
  if(a.towStop){delete a.towStop;Motion.record(d,'SIM TOW END • RESUME TAXI');return true}
  if(a.tow)return false;
  for(const [key,bad] of Object.entries({OFF_ROUTE:Math.abs(offset)>8,H_OVERRUN:a.phase==='EXIT'&&a.y>65,SPEED:d.gs>limit})){
   if(bad&&!a[key]){a[key]=true;Motion.record(d,'SIM '+key);FDR.sample(f,key)}
  }
  if(!d.gs&&Math.abs(offset)<=6&&Math.abs(hdg-side(a)*90)<=6){
   if(a.phase==='EXIT'&&a.y>=52&&a.y<=65)a.phase='VACATED';
   else if(a.phase==='TAXI'&&Math.abs(a.y-end(a))<=5&&Math.abs(offset)<=4)a.phase='DOCKED';
   else return recovery(f);
   Motion.record(d,'SIM '+(a.left?'CHARLIE ':'BRAVO ')+a.phase);
   return true;
  }
  return !d.gs&&recovery(f);
 }
 function fullBrake(f){
  const d=f.motion;
  return !f.tq.thrust1&&!f.tq.thrust2&&(d.brake||f.tq.parkingBrake||Math.min(d.toeL,d.toeR)===100);
 }
 function hold(f){
  const a=active(f);
  return a?.phase==='EXIT'&&a.y>=60&&!fullBrake(f);
 }
 function guide(f){
  const a=active(f),{hdg,offset,left,limit}=pose(f);
  if(a.stopMode)return stopResult(a);
  if(a.phase==='DOCKED')return shutdown(f)||'تحقق من تغذية الحافلتين ثم أوقف المحركين من START LEVERS.';
  if(a.phase==='EXIT REQUEST')return a.left?'Tower · اطلب تصريح الخروج يساراً قبل الحركة.':'Tower · اطلب تصريح الخروج يميناً قبل الحركة.';
  if(a.phase==='VACATED')return 'RUNWAY VACATED · اطلب تصريح Arrival Ground إلى '+stand(a);
  if(a.tow)return 'SIM TOW · سحب تدريبي إلى المحور قبل الهدف. الفرامل تلغي السحب.';
  if(recovery(f))return f.motion.gs?'OFF ROUTE / HOLD · الدفع صفر ثم BRAKE BOTH 100% و RUN حتى التوقف':'للسحب التدريبي حرّر الفرامل وصفّر الدفع ثم اضغط SIM TOW. تابع بنفسك إلى خط التوقف.';
  if(hold(f))return 'HOLD H · اخفض الدفع للصفر واضبط BRAKE BOTH عند 100% ثم استأنف حتى التوقف.';
  if(f.tq.parkingBrake)return 'PARK BRAKE · حرّر فرامل الوقوف قبل التحرك.';
  if(f.motion.gs>limit)return 'SPEED · اخفض الدفع واضغط BRAKE BOTH ثم استأنف.';
  if(left< -5||Math.abs(offset)>8)return 'OFF ROUTE · توقف وصحح الاتجاه، أو أعد المحاولة من نقطة المرحلة.';
  if(a.y<15&&side(a)*hdg<87)return 'انعطف '+(a.left?'يساراً':'يميناً')+' باستخدام TILLER نحو '+(side(a)*90)+'° نسبياً ثم أعده للوسط. حرر الفرامل وارفع الدفع تدريجياً.';
  if(f.motion.toeL||f.motion.toeR||f.motion.brake)return 'الفرامل مثبتة · حرّرها قبل الحركة بعد التحقق من التصريح.';
  return left<=5?'STOP · الدفع للخمول والفرامل حتى صفر':Math.abs(offset)>2?(offset*side(a)>0?'صحح يميناً':'صحح يساراً'):'تابع على المحور وراقب مسافة التوقف.';
 }
 function view(f){
  const a=active(f),d=f.motion,{hdg,offset,left,limit}=pose(f);
  const x=30+a.x,y=30+a.y,sign=side(a),dest=end(a)+30;
  const zoom=UI.taxiZoom||1;
  const frame=zoom===1?'0 0 210 '+(dest+20):
    [x-70/zoom,(a.left?dest+12-y:y)-90/zoom,200/zoom,180/zoom].join(' ');
  return `<section class="card" id="taxiIn" dir="ltr"><b>SIM ONLY · ${a.phase} · ${a.phase==='TAXI'||a.phase==='DOCKED'?'STAND '+stand(a):'EXIT '+(a.left?'W':'E')+' → HOLD H'}</b>
  ${stopPanel(f,a)}
  ${a.phase==='EXIT REQUEST'&&!d.requested?`<div><button class="btn" onclick="TaxiIn.choose(false)">E · BRAVO · S1</button><button class="btn" onclick="TaxiIn.choose(true)">W · CHARLIE · N2</button></div>`:''}
  ${!d.gs&&recovery(f)&&!a.tow?'<button class="btn" onclick="TaxiIn.requestTow()">SIM TOW · استعادة تدريبية</button>':''}
  ${UI.msg?'<div role="alert">'+escCdu(UI.msg)+'</div>':''}
  <div data-inbound>HDG Δ ${hdg.toFixed(1)}° / ${sign*90}° · XTK ${offset.toFixed(1)} m · LEFT ${left.toFixed(1)} m · GS ${d.gs.toFixed(1)} / ${limit} KT</div>
  <div class="arrivalATC">HDG ${Math.round(d.heading)}° · ${escCdu(Sim.runwayIssue(f)?'CHECK ATC':Sim.clearance(f)?.text||'ATC —')} · ${Sim.running(f)?'RUN':'PAUSE'}</div>
  <div class="arrivalStats">${a.metres.toFixed(1)} m · ${Math.round(d.time-a.start)} s · BURN ${(a.fuel-d.fuel).toFixed(1)} kg · BRAKE L/R ${d.toeL||0}/${d.toeR||0}% · BUS ${grid(f.sys).ac.join('/')}</div>
  <svg viewBox="${frame}" style="width:100%;max-height:220px;background:#102431">
   <g transform="${a.left?'translate(0 '+(dest+12)+') scale(1 -1)':''}">
   <path stroke="#465363" stroke-width="32" d="M0 30H210"/><path stroke="#555" stroke-width="16" fill="none" d="M30 30a15 15 0 0 1 15 15V${dest}"/>
   <path stroke="#ffda75" stroke-dasharray="3 2" fill="none" d="M0 30H30a15 15 0 0 1 15 15V${dest}"/>
   <path stroke="orange" d="M35 95H55"/><rect x="40" y="${dest-5}" width="10" height="10" fill="lime"/>
   <path transform="translate(${x} ${y}) rotate(${sign*hdg})" d="M8 0L-5 -4L-2 0L-5 4Z" fill="cyan"/></g>
   <g fill="white" font-size="10">${[[33,'RWY · SIM'],[56,a.left?'W':'E'],[96,'H · STOP'],[128,a.left?'CHARLIE':'BRAVO'],[dest,stand(a)+' · STOP']].map(([at,label])=>`<text x="60" y="${a.left?dest+12-at:at}">${label}</text>`).join('')}</g>
  </svg><p dir="rtl">SIM ·  ${exam(f)?'':guide(f)}</p></section>`;
 }
 return {stopExercise,powerAdvice,requestTow,towStep,choose,stand,hold,active,begin,valid,call,ack,tick,view,shutdown,guide};
})();
