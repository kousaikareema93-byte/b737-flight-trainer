const Assessment=(()=>{
 function init(d){
  d.stats??={air:0,cmd:0,at:0,lnav:0,vnav:0,radio:0,modes:0,mcp:0,throttle:0,pedestal:0};
  if(d.trace)return;
  d.trace=[];d.findings=[];d.ga=0;d.attempts=0;
  const a=Air.atmosphere(d.alt);
  d.gs=d.speed;d.tas=Air.tas(d.speed,a);d.mach=d.tas/a.a;d.margin=0;
 }
 function valid(d){
  if(!Object.hasOwn(d,'trace'))return !Object.hasOwn(d,'stats')&&!Object.hasOwn(d,'wheelTrack');
  if(d.wheelTrack!=null&&(!Number.isFinite(d.wheelTrack)||d.wheelTrack<0||d.wheelTrack>=360))return false;
  if(d.stats!=null&&!['air','cmd','at','lnav','vnav','radio','modes','mcp','throttle','pedestal'].every(k=>Number.isFinite(d.stats[k])&&d.stats[k]>=0))return false;
  return [d.gs,d.tas,d.mach,d.margin,d.attempts].every(x=>Number.isFinite(x)&&x>=0)&&d.gs<1000&&d.tas<1000&&d.mach<=1.1&&
   [0,1,2].includes(d.ga)&&Array.isArray(d.trace)&&d.trace.length<=1500&&
   d.trace.every(r=>Array.isArray(r)&&r.length===8&&r.every(Number.isFinite))&&
   Array.isArray(d.findings)&&d.findings.every(x=>typeof x==='string')&&
   ['offset','lateral','stop','contactTime','contactGS'].every(k=>d[k]==null||Number.isFinite(d[k]));
 }
 function flag(d,label){
  if(!d.findings.includes(label)){d.findings.push(label);d.errors++;Motion.record(d,label)}
 }
 // Local training corridor. Distances are straight segments, excluding turn arcs.
 function missed(f){
  const d=f.motion,axis=f.nm-d.along,out=d.ga===1,turn=23;
  const left=out?Math.max(0,turn-axis):0;
  const path=left+Math.hypot(axis+left,d.cross);
  const label=out?'GA OUTBOUND · '+left.toFixed(2)+' NM TO TURN AT '+turn+' NM':
   'GA INBOUND · XTK '+Math.abs(d.cross).toFixed(3)+' NM';
  return {axis,left,path,turn,label};
 }
 function approach(f,track){
  const d=f.motion,r=Air.end(f),agl=d.alt-r.elev,q=tqState(f);
  if(d.ga===1&&missed(f).left===0){d.ga=2;Motion.record(d,'GA INBOUND • INTERCEPT')}
  if(d.ga===2&&Math.abs(track)<3&&Math.abs(d.cross)<.05){d.ga=0;Motion.record(d,'GA FINAL • AXIS CAPTURED')}
  if(d.ga||f.missionStep<12||agl>1000||agl<50)return;
  d.checked=true;
  if(d.speed<130||d.speed>175)flag(d,'APP SPEED');
  if(Math.abs(track)>5||Math.abs(d.cross)*1852>r.width/2&&r.width)flag(d,'APP ALIGNMENT');
  if(d.vs< -1100||d.vs> -300)flag(d,'APP RATE');
  if(Math.abs(agl-318*(f.nm+.22-d.along))>150)flag(d,'APP PATH');
  if(![30,40].includes(d.flapActual??q.flaps)||q.speedBrake!=='ARMED')flag(d,'APP CONFIG');
 }
 function touchdown(f){
  const d=f.motion,r=Air.end(f);
  d.offset=(d.along-f.nm)*1852;d.lateral=d.cross*1852;
  d.contactTime=d.time;d.contactGS=d.gs;
  d.touch=f.missionStep===13&&!d.ga&&(f.plan?
   d.offset>=0&&d.offset<=r.length-r.displaced&&Math.abs(d.lateral)<=r.width/2:
   Math.hypot(f.nm-d.along,d.cross)<=5);
  d.miss=!d.touch;
  if(d.miss)flag(d,'RWY MISS');
  if(d.impact>900)flag(d,'TOUCHDOWN RATE');
  Motion.record(d,'CONTACT '+Math.round(d.impact)+' FPM');
 }
 function sample(f,h){
  const d=f.motion,r=Air.end(f);
  if(d.air){
   const u=d.stats;
   u.air+=h;
   if(d.ap){
    u.cmd+=h;
    if(d.lat==='LNAV')u.lnav+=h;
    if(d.vert==='VNAV')u.vnav+=h;
   }
   if(d.at)u.at+=h;
  }
  if(d.touch&&d.stop==null&&d.offset!=null){
   if(f.plan&&((d.along-f.nm)*1852>r.length-r.displaced||Math.abs(d.cross)*1852>r.width/2))flag(d,'RWY EXCURSION');
   if(d.gs<1)d.stop=(d.along-f.nm)*1852-d.offset;
  }
  if(d.mach>=.94||d.speed>399)flag(d,'SPEED LIMIT');
  const last=d.trace.at(-1);
  if(!last||d.time-last[0]>=60||last[5]!==f.missionStep||last[6]!==+d.ap||last[7]!==+d.air){
   d.trace.push([Math.floor(d.time),Math.round(d.speed),Math.round(d.gs),Math.round(d.alt),Math.round(d.fuel),f.missionStep||0,+d.ap,+d.air]);
   if(d.trace.length>1500)d.trace.shift();
  }
 }
 function report(f){
  const d=f.motion;
  const skipped=reviewItems.flatMap((rows,i)=>i<f.missionStep?rows.filter((x,j)=>!f.checks?.['review_'+i+'_'+j]):[]);
  const skills=new Set(d.findings.map(x=>x.startsWith('APP')?'ضبط الاقتراب':x.startsWith('RWY')?'محاذاة المدرج والتوقف':'إدارة الطاقة'));
  if(d.stats.radio)skills.add('إعادة القراءة');
  if(d.stats.modes)skills.add('اختيار الأوضاع والأهداف');
  if(skipped.length)skills.add('مراجعة القوائم');
  const u=d.stats;
  const share=k=>u.air?Math.round(100*u[k]/u.air)+'%':'—';
  return `${f.office?`<p dir="ltr">Operations · ${escCdu(f.no)} · REV ${escCdu(f.office.rev)} · ${escCdu(f.office.date)} · ${escCdu(f.office.crew)} · SIM stand ${escCdu(f.office.stand)}</p>`:""}<p>نسب زمن الطيران المسجّل · CMD ${share('cmd')} · A/T ${share('at')} · LNAV ${share('lnav')} · VNAV ${share('vnav')}</p>
  <p>تعديلات MCP ${u.mcp} · الدفع والتهيئة ${u.throttle} · Pedestal ${u.pedestal} · أخطاء الأوضاع ${u.modes} · أخطاء الاتصال ${u.radio}</p>
  <p>مراجعات غير مؤشرة (لا تثبت إغفال الإجراء) · ${skipped.join('، ')||'—'}</p>
  <p>إعادة التدريب · ${[...skills].join('، ')||'—'}</p>
  <p>الاقتراب · ${!d.checked?'لم يُقَيّم':d.findings.some(x=>x.startsWith('APP'))?'رُصد عدم استقرار':'ضمن نافذة التدريب'} · Go-around ×${d.attempts} · ${d.findings.map(escCdu).join(' / ')}</p>
  ${d.offset==null?'':`<p>موضع اللمس من العتبة ${Math.round(d.offset)} م · انحراف ${Math.round(d.lateral)} م · سرعة أرضية ${Math.round(d.contactGS)} عقدة · مسافة التوقف الطولية ${d.stop==null?'—':Math.round(d.stop)+' م'} · وقود فعلي في النموذج ${Math.round(d.fuel)} / مخطط ${f.ofp.block-f.ofp.trip-f.ofp.taxi} كغ</p>`}
  <details><summary>سجل القياسات والأجهزة</summary><pre dir="ltr" style="overflow:auto;max-height:18em">s IAS GS ft kg phase CMD AIR\n${d.trace.map(r=>r.join(' ')).join('\n')}</pre></details>`;
 }
 return {missed,init,valid,approach,touchdown,sample,report};
})();
