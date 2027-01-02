// SI internally. Public altitude in ft MSL and speed in knots. See ENGINEERING.md.
const Air=(()=>{
 const kt=1852/3600, g=9.80665, R=287.05, S=124, rad=Math.PI/180;
 const clamp=(v,l,u)=>Math.max(l,Math.min(u,v));
 function atmosphere(alt){
  const h=clamp(alt*.3048,-500,14000),T=288.15-.0065*Math.min(h,11000);
  const p=101325*(T/288.15)**(g/(R*.0065))*Math.exp(-g*Math.max(h-11000,0)/(R*T));
  return {rho:p/(R*T),p,a:Math.sqrt(1.4*R*T)/kt};
 }
 // Subsonic isentropic pitot. No instrument or position error (IAS = CAS).
 const qratio=m=>Math.pow(1+.2*m*m,3.5)-1;
 const mach=r=>Math.sqrt(Math.max(0,5*(Math.pow(1+r,2/7)-1)));
 const a0=atmosphere(0).a;
 const tas=(ias,a)=>a.a*mach(101325*qratio(ias/a0)/a.p);
 const ias=(v,a)=>a0*mach(a.p*qratio(v/a.a)/101325);
 function end(f,arrival=true){
  if(!f.plan)return {heading:f.fmc?.v?.rwy==='27'?270:90,elev:0,length:AP[arrival?f.arr:f.dep].rwy,width:0,displaced:0};
  return Fields[arrival?f.arr:f.dep].ends[arrival?f.plan.arrival:f.plan.departure];
 }
 function wind(f,course){
  const w=f.plan||{wind:0,direction:0},angle=(w.direction-course)*rad;
  return {along:-w.wind*Math.cos(angle),cross:-w.wind*Math.sin(angle)};
 }
 // Classroom wind field. Interpolate vector components, not compass angles.
 // Preserve the original planning estimate and legacy uniform-flight records.
 // Velocity is positive to the right. Pilot-facing components name the source.
 function windSide(cross){return +Math.abs(cross).toFixed(1)?(cross<0?"FROM RIGHT":"FROM LEFT"):""}
 function windText(w){
  if(!Number.isFinite(w?.along)||!Number.isFinite(w?.cross))return 'WIND N/A';
  const x=Math.abs(w.cross).toFixed(1),h=Math.abs(w.along).toFixed(1);
  return (+h&&w.along>0?'TW ':'HW ')+h+' / X '+x+(+x?' '+windSide(w.cross):'')+' KT';
 }
 function flightWind(f,course){
  const a=wind(f,course),d=f.motion;
  if(!d||!f.plan?.wxModel||!f.arr||!(f.nm>0))return a;
  const b=wind({plan:stationWind(f,f.arr)},course);
  const fraction=d.touch?1:clamp((d.along||0)/f.nm,0,1);
  return {along:a.along+(b.along-a.along)*fraction,cross:a.cross+(b.cross-a.cross)*fraction};
 }
 function polar(mass,rho,v,bank,flaps,brake,extension=0,aoa=null,height=Infinity){
  const qs=.5*rho*(v*kt)**2*S;
  const clMax=1.50+.035*flaps;
  const load=mass*g/Math.max(.6,Math.cos(bank*rad));
  const required=Math.min(clMax,load/Math.max(qs,1));
  // Experimental linear lift curve and finite-span induced drag relief (SI).
  const base=.26+.025*flaps, slope=.1;
  const raw=base+slope*aoa;
  const cl=aoa===null?required:clamp(raw<=clMax?raw:clMax-.45*(raw-clMax),-.8,clMax);
  const relief=aoa===null?0:.45/(1+(Math.max(0,height)/4)**2);
  // OpenAP drag.nonclean, Mair & Birdsall Eq 6.1. Linear travel blend is a simulator assumption.
  const gearCd=AC.MTOW*g/S*3.16e-5*AC.MTOW**(-.215)*clamp(extension,0,1);
  const induced=.045*cl*cl*(1-relief),cd=.021+.001*flaps+induced+brake+gearCd;
  const drag=qs*cd;
  return {induced,cd,equilibriumDeg:(required-base)/slope,cl,relief,drag,limit:qs*clMax/load,lift:qs*cl,stall:Math.sqrt(2*load/(rho*S*clMax))/kt};
 }
 const spoolRate=18,spoolTarget=lever=>20+80*lever;
 const netThrust=(rho,rpm)=>maxThrust(rho)*clamp((rpm-20)/80,0,1);
 const maxThrust=rho=>220000*(rho/1.225)**.72;
 // OpenAP B738 / CFM56-7B26E, force in N per running engine, output kg/h.
 // Optional synthetic roll only. Preserve the established lower-power curve.
 function rollFlow(thrust,f){
  const x=thrust/117000;
  if(x<=.35||f?.plan?.version!==3)return flow(thrust,f);
  const base=flow(.35*117000,f),climb=.986*3600;
  return x<=.85?base+(climb-base)*(x-.35)/.5:
   climb+(1.213*3600-climb)*(Math.min(1,x)-.85)/.15;
 }
 function flow(thrust,f){
  if(thrust<=0)return 0;
  if(f?.plan?.version!==3)return 165+thrust*.014;
  const u=thrust/117000;
  const x=.03+(Math.log1p(Math.exp(50*(u-.03)))-Math.log1p(Math.exp(45*(u-1.2))))/Math.log1p(Math.exp(50));
  return -3600*1.075484518912494*Math.expm1(-1.8777303165419037*x*Math.exp(1.8895522140156369*x));
 }
 function landingSpan(f,arrival=true){
  const r=end(f,arrival);
  return r.length-r.displaced;
 }
 const runwayLength=f=>end(f,false).length;
 function valid(f){
  const w=f.plan;
  return typeof w?.arrival==='string'&&typeof w.departure==='string'&&[2,3].includes(w.version)&&Object.hasOwn(Fields,f.dep)&&Object.hasOwn(Fields,f.arr)&&
   Object.hasOwn(Fields[f.dep].ends,w.departure)&&Object.hasOwn(Fields[f.arr].ends,w.arrival)&&
   (w.version===2||validRoute(f))&&Number.isInteger(w.direction)&&w.direction>=0&&w.direction<=360&&Number.isInteger(w.wind)&&w.wind>=0&&w.wind<=30;
 }
 // Route envelope from integrated altitude slices. Also used for the descent gate.
 function profile(f,diversion=false){
  if(!f.plan)return {fl:f.nm>400?350:330,trip:Math.round(f.nm*AC.FUEL_KG_PER_NM),ete:Math.round(f.nm/450*60)};
  const mass=AC.OEW+AC.PAX_KG*f.pax+f.cargo+AC.RES+(diversion?0:altFuel(f))+(f.disp?.extra||0);
  const w=wind(f,end(f).heading);
  function segment(alt,speed,vs,minutes,weight,flaps=0){
   const a=atmosphere(alt),v=Math.min(tas(speed,a),a.a*.78);
   const horizontal=Math.sqrt(Math.max(0,v*v-(vs*.3048/60/kt)**2));
   const gs=Math.sqrt(Math.max(0,horizontal**2-w.cross**2))+w.along;
   const thrust=clamp(polar(weight,a.rho,v,0,flaps,0).drag+weight*g*vs*.3048/60/(v*kt),0,maxThrust(a.rho));
   return {nm:gs*minutes/60,kg:(f.plan.version===3?2*flow(Math.max(1,thrust/2),f):330+.014*thrust)*minutes/60,min:minutes};
  }
  function integrate(start,stop,vs,weight){
   const sum={nm:0,kg:0,min:0};
   for(let h=start;h<stop;h+=1000){
    const dh=Math.min(1000,stop-h),mid=h+dh/2;
    const leg=segment(mid,vs<0?240:mid<=10000?250:270,vs,dh/Math.abs(vs),weight);
    for(const k of Object.keys(sum))sum[k]+=leg[k];
   }
   return sum;
  }
  const field=end(f).elev,intercept=Math.round(field/100)*100+3000;
  let fl=350,up,down;
  do{
   up=integrate(end(f,false).elev,fl*100,2000,mass+f.nm*2.7);
   down=integrate(intercept,fl*100,-1800,mass);
   if(up.nm+down.nm+31<=f.nm||fl===100)break;
   fl-=10;
  }while(fl>=100);
  if(f.plan.version===3&&up.nm+down.nm+23>=f.nm){
   // No room for the normal profile. Scale both legs for budget only.
   const scale=f.nm/(up.nm+down.nm+23);
   const upFuel=100+up.kg*scale,downFuel=down.kg*scale;
   const terminal=segment(field+1500,150,-700,1,mass,30),minutes=23*scale/terminal.nm;
   return {short:1,fl,toc:up.nm*scale,tod:(up.nm+23)*scale,intercept,upFuel,downFuel,
    trip:Math.ceil(upFuel+downFuel+minutes*terminal.kg),ete:Math.ceil((up.min+down.min)*scale+minutes+1)};
  }
  const toc=up.nm,tod=Math.max(toc+2,f.nm-down.nm-23);
  const cruise=segment(fl*100,270,0,60,mass+f.nm*1.35);
  const hours=(tod-toc)/cruise.nm;
  const final=segment(field+1500,150,-700,1,mass,30);
  const terminal=Math.max(0,f.nm-tod-down.nm)/final.nm;
  const trip=Math.round(100+up.kg+cruise.kg*hours+down.kg+terminal*final.kg);
  const ete=Math.round(up.min+hours*60+down.min+terminal+1);
  return {fl,toc,tod,intercept,trip,ete,upFuel:up.kg+100,downFuel:down.kg+terminal*final.kg};
 }
 function remaining(f,pos){
  const p=f.ofp,dist=clamp(pos,0,f.nm);
  if(!f.plan)return p.trip*(1-dist/f.nm);
  if(dist<=p.toc)return p.trip-p.upFuel*dist/p.toc;
  if(dist>=p.tod)return p.downFuel*(f.nm-dist)/(f.nm-p.tod);
  return p.downFuel+(p.trip-p.downFuel-p.upFuel)*(p.tod-dist)/(p.tod-p.toc);
 }
 function ranked(code,plan){
  return Object.entries(Fields[code].ends).map(([name,r])=>{
   const w=wind({plan},r.heading);
   return {name,...r,net:r.length-r.displaced,head:-w.along,cross:Math.abs(w.cross)};
  }).sort((a,b)=>Math.round(b.head)-Math.round(a.head)||b.net-a.net);
 }
 function options(code,plan={direction:90,wind:10}){
  return ranked(code,plan).map(r=>`<option value="${r.name}">${r.name} · ${r.length} m · ${r.heading}°T · ${windText(wind({plan},r.heading))}</option>`).join('');
 }
 const get=id=>document.getElementById(id).value;
 function routeNm(dep,arr,via){
  const points=[dep,...via,arr];
  return points.slice(1).reduce((n,c,i)=>n+altDistance(points[i],c,true),0);
 }
 function validRoute({dep,arr,nm,plan:p}){
  return nm>=1&&nm<=5000&&Array.isArray(p.via)&&p.via.length<=12&&p.via.every(c=>typeof c==='string'&&Object.hasOwn(Fields,c))&&
    (p.source==='entered'?!p.via.length:p.source==='geometry'&&nm===routeNm(dep,arr,p.via));
 }
 function update(reset=true){
  const src=get('origin'),dst=get('destination'),plan={wind:+get('windKt'),direction:+get('windDir')};
  if(reset)for(const id of ['distance','via'])document.getElementById(id).value='';
  document.querySelector('#departure').innerHTML=options(src,plan);
  document.querySelector('#arrival').innerHTML=options(dst,stationWind({dep:src,plan:{...plan,wxModel:1}},dst));
  document.querySelector('#direct').textContent='المسافة المباشرة التقريبية '+altDistance(src,dst,true)+' NM';
 }
 function assignment(){
  return `<div class="row">
  <label>DEP RWY<select id="departure">${options('OMDB')}</select></label>
  <label>ARR RWY<select id="arrival">${options('OSDI')}</select></label>
  <label>Wind from °T<input onchange="Air.update(false)" id="windDir" type="number" min="0" max="360" value="90"></label>
  <label>Wind kt<input onchange="Air.update(false)" id="windKt" type="number" min="0" max="30" value="10"></label>
  <label>VIA ICAO · رموز مطارات تفصلها مسافة لتقدير مجموع المقاطع<input id="via" dir="ltr"></label>
  </div><p id="direct">المسافة المباشرة التقريبية ${altDistance('OMDB','OSDI',true)} NM</p>
  <p class="muted">OurAirports • أطوال هندسية وليست مسافات معلنة. رياح افتراضية مستقلة للمحطات، ورياح المغادرة لنموذج المسار المبسط. تحقق من المدرجين والرياح قبل استلام التكليف.</p>`;
 }
 function read(){
  const via=get('via').trim().toUpperCase().split(/\s+/).filter(Boolean);
  if(via.length&&get('distance'))throw Error('اختر إما المقاطع أو المسافة اليدوية');
  if(via.some(c=>!Object.hasOwn(Fields,c)))throw Error('رمز غير متاح');
  if(!document.getElementById('distance').validity.valid)throw Error('مسافة غير صالحة');
  if(!get('windDir')||!get('windKt'))throw Error('أدخل الرياح');
  return {version:3,via,source:get("distance")?"entered":"geometry",departure:get('departure'),arrival:get('arrival'),direction:+get('windDir'),wind:+get('windKt')};
 }
 function summary(f){
  const p=f.ofp;
  const info=f.plan?.version===3?`<p>${f.nm} NM · ${f.plan.source==='entered'?'مسافة تمرين يدوية غير موثقة':f.plan.via.length?'تقدير عبر '+f.plan.via.join(' → '):'تقدير مباشر'} · المسافة المباشرة ${altDistance(f.dep,f.arr,true)} NM. لا تتوفر بيانات المواقف، يبدأ النموذج عند صفر محلي باتجاه مدرج المغادرة. الوقود تقدير تدريبي. المقاطع لحساب المسافة فقط، وشاشة الملاحة تتبع محور تمرين محلي. ${p.short?'مسار قصير للتخطيط الإجرائي فقط، لا يتسع لمنحنى الرحلة.':''}</p>`:'';
  return f.plan?`${info}<p dir="ltr">${f.dep} ${f.plan.departure} (${end(f,false).length} m) → ${f.arr} ${f.plan.arrival} (${end(f).length} m) · FL${p.fl} · TOC ${p.toc.toFixed(1)} NM · TOD ${p.tod.toFixed(1)} NM · WIND ${f.plan.direction}°T / ${f.plan.wind} KT</p><small>المسافات تراكمية من بداية السيناريو. أطوال المدرج الهندسية لا تحدد صلاحيته للتشغيل.</small>`:'';
 }
 function phase(f,nm){
  if(f.plan&&nm<f.ofp.toc)return 'CLB';
  if(f.plan&&nm>f.ofp.tod)return 'DES';
  return 'FL'+cruiseFL(f);
 }
 return {rollFlow,spoolRate,spoolTarget,netThrust,ranked,routeNm,phase,kt,g,rad,clamp,ias,tas,atmosphere,polar,maxThrust,flow,wind,windSide,windText,flightWind,end,landingSpan,runwayLength,valid,profile,remaining,options,update,assignment,read,summary};
})();

// SIM energy budget only. No manufacturer climb rating or obstacle data.
const EnergyPlan=(()=>{
 function schedule(f,planned=false){
  // Match dispatch mass at engine-off release, not fuel remaining on a later page visit.
  const kg=f.loadsheet.zfw+(planned?f.ofp.block:fuelNow(f)),ci=planCI(f),fl=f.ofp.fl;
  if(!(kg>0&&ci>=0&&fl>0))return null;
  const trade=ci/(100+ci);
  const clean=Math.sqrt(2*kg*Air.g/(1.225*124*Math.sqrt(.021/.045)))/Air.kt;
  const climb=Math.round(clean*(1.22+.22*trade)),descent=Math.round(clean*(1.12+.16*trade));
  const cruise=Air.atmosphere(fl*100);
  const base=Air.tas(clean*1.22,cruise)/cruise.a;
  const mach=+Air.clamp(base+(.82-base)*trade,.4,.82).toFixed(3);
  const d=planned?null:f.motion,alt=d?.air?d.alt:Air.end(f,false).elev;
  const a=Air.atmosphere(alt),speed=d?.air?d.tas:Air.tas(Math.min(250,climb),a);
  const v=Math.max(1,speed*Air.kt);
  const drag=Air.polar(kg,a.rho,speed,0,d?.air?d.flapActual||0:0,0).drag;
  const available=Air.maxThrust(a.rho);
  const vs=2000*.3048/60;
  const demand=drag+kg*(Air.g*vs/v+.65+.4*trade);
  const n1=+(20+80*Air.clamp(demand/available,0,1)).toFixed(1);
  const takeoff=f.loadsheet.tow,b=Air.atmosphere(Air.end(f,false).elev);
  const tas=Air.tas(Math.min(250,climb),b);
  const excess=Air.maxThrust(b.rho)-Air.polar(takeoff,b.rho,tas,0,0,0).drag;
  const rise=excess*tas*Air.kt/(takeoff*Air.g*.3048);
  const red=Math.round(rise*.4*20/10)*10,acc=Math.round(rise*.4*40/10)*10;
  return {kg,ci,fl,climb,descent,mach,n1,red,acc,limited:demand>available};
 }
 function crossover(speed,mach){
  let low=0,high=42000;
  for(let i=0;i<13;i++){
   const h=(low+high)/2,a=Air.atmosphere(h);
   if(Air.tas(speed,a)/a.a<mach)low=h;else high=h;
  }
  return Math.round(high/100)*100;
 }
 function label(f,planned=false){
  const p=schedule(f,planned);
  return p?'SIM CI '+p.ci+' · CLB '+p.climb+' KT / M'+p.mach+' · CRZ M'+p.mach+' · DES M'+p.mach+' / '+p.descent+' KT · XOVER CLB/DES '+crossover(p.climb,p.mach)+'/'+crossover(p.descent,p.mach)+' FT · RED / ACC '+p.red+' / '+p.acc+' FT AGL · '+(planned?'PLAN RAMP ':'LIVE GW ')+Math.round(p.kg)+' KG':'NO MODEL';
 }
 function active(f){return f.fmc?.energy===1&&+f.fmc.v.ci===planCI(f)&&+f.fmc.v.crzFL===f.ofp.fl}
 return {schedule,label,active,crossover};
})();
