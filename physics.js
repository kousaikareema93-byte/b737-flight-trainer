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
 function polar(mass,rho,v,bank,flaps,brake){
  const qs=.5*rho*(v*kt)**2*S;
  const clMax=1.50+.035*flaps;
  const load=mass*g/Math.max(.6,Math.cos(bank*rad));
  const cl=Math.min(clMax,load/Math.max(qs,1));
  const drag=qs*(.021+.001*flaps+.045*cl*cl+brake);
  return {drag,limit:qs*clMax/load,lift:qs*cl,stall:Math.sqrt(2*load/(rho*S*clMax))/kt};
 }
 const maxThrust=rho=>220000*(rho/1.225)**.72;
 const flow=thrust=>thrust>0?165+thrust*.014:0;
 const runwayLength=f=>end(f,false).length;
 function valid(f){
  const w=f.plan;
  return typeof w?.arrival==='string'&&typeof w.departure==='string'&&w.version===2&&Object.hasOwn(Fields,f.dep)&&Object.hasOwn(Fields,f.arr)&&
   Object.hasOwn(Fields[f.dep].ends,w.departure)&&Object.hasOwn(Fields[f.arr].ends,w.arrival)&&
   Number.isInteger(w.direction)&&w.direction>=0&&w.direction<=360&&Number.isInteger(w.wind)&&w.wind>=0&&w.wind<=30;
 }
 // Route envelope from integrated altitude slices. Also used for the descent gate.
 function profile(f){
  if(!f.plan)return {fl:f.nm>400?350:330,trip:Math.round(f.nm*AC.FUEL_KG_PER_NM),ete:Math.round(f.nm/450*60)};
  const mass=AC.OEW+AC.PAX_KG*f.pax+f.cargo+AC.RES+altFuel(f)+(f.disp?.extra||0);
  const w=wind(f,end(f).heading);
  function segment(alt,speed,vs,minutes,weight,flaps=0){
   const a=atmosphere(alt),v=Math.min(tas(speed,a),a.a*.78);
   const horizontal=Math.sqrt(Math.max(0,v*v-(vs*.3048/60/kt)**2));
   const gs=Math.sqrt(Math.max(0,horizontal**2-w.cross**2))+w.along;
   const thrust=clamp(polar(weight,a.rho,v,0,flaps,0).drag+weight*g*vs*.3048/60/(v*kt),0,maxThrust(a.rho));
   return {nm:gs*minutes/60,kg:(330+.014*thrust)*minutes/60,min:minutes};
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
 function options(code){
  return Object.entries(Fields[code].ends).sort((a,b)=>b[1].length-a[1].length).map(([name,r])=>
   `<option value="${name}">${name} · ${r.length} m · ${r.heading}°T</option>`).join('');
 }
 function update(){
  const src=document.querySelector('#origin').value,dst=document.querySelector('#destination').value;
  document.querySelector('#departure').innerHTML=options(src);
  document.querySelector('#arrival').innerHTML=options(dst);
  document.querySelector('#direct').textContent='المسافة المباشرة التقريبية '+altDistance(src,dst,true)+' NM · أدخل مسافة التمرين بنفسك';
 }
 function assignment(){
  return `<div class="row">
  <label>DEP RWY<select id="departure">${options('OMDB')}</select></label>
  <label>ARR RWY<select id="arrival">${options('OSDI')}</select></label>
  <label>Wind from °T<input id="windDir" type="number" min="0" max="360" value="90"></label>
  <label>Wind kt<input id="windKt" type="number" min="0" max="30" value="10"></label>
  </div><p id="direct">المسافة المباشرة التقريبية ${altDistance('OMDB','OSDI',true)} NM</p>
  <p class="muted">OurAirports • أطوال هندسية وليست مسافات معلنة. رياح افتراضية موحدة حتى 30 عقدة. تحقق من المدرجين والرياح قبل استلام التكليف.</p>`;
 }
 function read(){
  const get=id=>document.getElementById(id).value;
  if(!get('windDir')||!get('windKt'))throw Error('أدخل الرياح');
  return {version:2,departure:get('departure'),arrival:get('arrival'),direction:+get('windDir'),wind:+get('windKt')};
 }
 function summary(f){
  const p=f.ofp;
  return f.plan?`<p dir="ltr">${f.dep} ${f.plan.departure} (${end(f,false).length} m) → ${f.arr} ${f.plan.arrival} (${end(f).length} m) · FL${p.fl} · TOC ${p.toc.toFixed(1)} NM · TOD ${p.tod.toFixed(1)} NM · WIND ${f.plan.direction}°T / ${f.plan.wind} KT</p><small>المسافات تراكمية من بداية السيناريو. أطوال المدرج الهندسية لا تحدد صلاحيته للتشغيل.</small>`:'';
 }
 function phase(f,nm){
  if(f.plan&&nm<f.ofp.toc)return 'CLB';
  if(f.plan&&nm>f.ofp.tod)return 'DES';
  return 'FL'+cruiseFL(f);
 }
 return {phase,kt,g,rad,clamp,ias,tas,atmosphere,polar,maxThrust,flow,wind,end,runwayLength,valid,profile,remaining,options,update,assignment,read,summary};
})();
