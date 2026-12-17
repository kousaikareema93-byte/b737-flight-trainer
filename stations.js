// Transient views only. All controls share the active flight and its original clock.
const FlightDeck=(()=>{
 const names={forward:'Forward Overhead',aft:'Aft Overhead',mcp:'MCP & EFIS',captain:'Captain Instruments',officer:'First Officer Instruments',center:'Center Instruments',cdu:'FMC / CDU',throttle:'Throttle Quadrant',pedestal:'Center Pedestal',flight:'Flight Controls'};
 const views=new Map();
 let page='home',scale=1,base=1,observer;
 function reset(){page='home';scale=1}
 function open(key){
  if(!Object.hasOwn(names,key)&&!['home','all','start','explorer'].includes(key))return;
  UI.screen='cockpit';UI.inspect=false;page=key;scale=1;
  if(f0()?.trainingVersion===18&&key!=='home'){f0().lastPanel=key;save(true)}
  render();
  document.querySelector('.flightdeck')?.scrollIntoView({block:'start'});
 }
 function forTask(t){
  if(t.screen==='cdu')return 'cdu';
  if(t.selector.includes('rampAct'))return 'forward';
  if(t.selector.includes('ovAction'))return /irs[LR]/.test(t.selector)?'aft':'forward';
  if(/xpdr|com1|swap1|squawk/.test(t.selector))return 'pedestal';
  if(t.selector.includes('altitude'))return 'mcp';
  return 'throttle';
 }
 const buttons=Object.entries(names).map(([key,name],i)=>
  `<button data-to="${key}" onclick="FlightDeck.open('${key}')"><b>${String(i+1).padStart(2,'0')}</b> ${name}</button>`).join('');
 function navigation(){
  return `<div id="flightNav" dir="ltr" role="navigation" aria-label="التنقل السريع">
   ${UI.screen==="cockpit"?`<button id="cockpitTop" aria-label="العودة إلى أعلى الصفحة" onclick="document.getElementById('stationPort')?.scrollTo(0,0);(document.fullscreenElement||window).scrollTo(0,0)">↑</button>`:""}
   <button id="simHome" onclick="FlightDeck.quick('menu')">⌂ Home</button>
   <button id="deckHome" onclick="FlightDeck.open('home')">Cockpit</button>
   <select id="quickNav" aria-label="التنقل السريع" onchange="FlightDeck.quick(this.value)">
    <option disabled selected value="">تنقّل سريع</option>
    <option value="dispatch">Dispatch</option><option value="ofp">OFP</option>
    <option value="efb">EFB</option><option value="cockpit">Cockpit</option>
    <option value="sim">ATC</option><option value="mission">Checklists</option>
   </select>
  </div>`;
 }
 function quick(key){
  if(key==='cockpit')return open('home');
  if(key==='dispatch'||key==='ofp'){
   UI.bagTarget=true;UI.sheet=0;UI.mag=1;UI.dispTab=key==='ofp'?'OFP':f0()?.packet?'MAIL':'ASSIGN';
   key='dispatch';
  }
  go(key);
  (document.fullscreenElement||window).scrollTo(0,0);
  if(key==='sim')document.querySelector('#radioBox')?.scrollIntoView({block:'center'});
 }
 function view(f){
  overheadState(f.sys||(f.sys=sysDefault()));
  const home=page==='home';
  const inspect=!exam(f)&&!home&&!['all','cdu','flight'].includes(page)?
    `<button onclick="UI.inspect=!UI.inspect;render()">${UI.inspect?'إنهاء الشرح':'شرح الأجهزة'}</button>`:'';
  const body=page==='all'?cockpitView(f):home?scene(f):detail(f);
  return `<section class="flightdeck" data-page="${page}">
    <div class="deckBar" dir="ltr">
    <strong>737–800 <span>/ ${names[page]||(page==='start'?'START':home?'FLIGHT DECK':'ALL PANELS')}</span></strong>
    <select id="jumpPanel" aria-label="الانتقال بين اللوحات" onchange="FlightDeck.open(this.value)">
    ${Object.entries({home:'منظر القمرة',...names,start:'SIM · Engine Start',...(!exam(f)?{explorer:'Systems Explorer'}:{}),all:'جميع الأجهزة'}).map(([key,name])=>`<option value="${key}" ${key===page?'selected':''}>${name}</option>`).join('')}</select>
    ${page==='all'?'':`<div class="optics"><button aria-label="تصغير" onclick="FlightDeck.zoom(-1)">−</button><button id="ratio" aria-label="Fit to Screen" onclick="FlightDeck.zoom(0)">Fit to Screen</button><button aria-label="تكبير" onclick="FlightDeck.zoom(1)">+</button></div>`}
    ${['forward','center','throttle'].includes(page)?`<button onclick="FlightDeck.open('start')">ENG START</button>`:''}
    ${!exam(f)&&['forward','home','start'].includes(page)?`<button onclick="FlightDeck.open('explorer')">SYSTEMS</button>`:''}
    ${inspect}
    </div>
    ${page==='all'?body:`<div id="stationPort" dir="ltr"><div id="stationFace" dir="rtl" style="zoom:${scale};width:${100/Math.min(1,scale)}%">${body}</div></div>`}
    ${home?`<div class="stationList" dir="ltr">${buttons}</div><button class="btn" id="allPanels" onclick="FlightDeck.open('all')">عرض الأجهزة المجمّع</button>`:''}
  </section>`;
 }
 function detail(f){
  const d=f.motion;
  const pilot=()=>d?Sim.controls(f,page):Sim.panel(f);
  switch(page){
   case 'explorer':return exam(f)?scene(f):explorer(f);
   case 'start':return startStation(f);
   case 'forward':case 'aft':return cockpitView(f,page);
   case 'captain':case 'officer':return mainPanel(f,page)+glareshieldEFIS(f);
   case 'center':return mainPanel(f,page)+Crew.gearView(f)+`<div data-motors>${motorPanel(f)}</div>${servicePanels(f)}<details id="systemReadout"><summary>حالة الأنظمة في نموذج التدريب</summary><div class="rail" dir="ltr">${['1','2'].map(n=>`<span>ENG ${n} · ${engineData(f,n).phase} · FEED ${fuelFeed(f.sys,n)?'ON':'OFF'} · GEN ${onlineGen(f.sys,n)?'ON':'OFF'}</span>`).join('')}${['A','B'].map(k=>`<span>HYD ${k} · ${hydPressure(f.sys,k)?'PRESS':'LOW'}</span>`).join('')}${['L','R'].map(side=>`<span>${side} AIR · ${bleedSupply(f.sys,side)?'SUPPLY':'NONE'} · PACK ${packActive(f.sys,'pack'+side)?'FLOW':'NO FLOW'}</span>`).join('')}
   <span>APU ${f.sys.apuRun?'RUN':'OFF'} · GEN ${grid(f.sys).ac.includes('APU')?'FEED':'OFF BUS'}</span>
   <span>IRS · ${busPower(f.sys)&&f.sys.irsAligned?'ALIGNED':'UNAVAILABLE'}</span>
   </div></details><div class="rail">${indications(f.sys).map(x=>`<span>${escCdu(x)}</span>`).join('')}</div>`;
   case 'mcp':return `<div dir="ltr">${glareshield(f)}${f.motion?Crew.button('ilsExercise','SIM LOC / GS',f.sys.ilsExercise):''}${pilot()}</div>`;
   case 'flight':return `<div class="columnFace" dir="ltr"><svg viewBox="0 0 500 300">${defs()}${yoke(250,145,1.85,d)}</svg>${electricTrainer(f)}${pilot()}<p dir="rtl">اسحب المقود جانبياً للميل أو نحوك لرفع المقدمة. يبقى الأمر في موضع الإفلات. عند تفعيل CMD تتولى الأوضاع النشطة توجيه المحاور.</p></div>`;
   case 'throttle':return tqView(f);
   case 'pedestal':return Crew.fire(f)+pedView(f);
   case 'cdu':return `<small>${busPower(f.sys)?'AC BUS • ON':'تدريب مستقل دون تغذية AC'}</small>`+cduView(f);
  }
 }
 // Capture on the stationary SVG so the moving grip cannot lose the gesture.
 let grip=null,delayed=false;
 const held=new Set();
 function defer(){
  if(!grip&&!held.size)return false;
  delayed=true;return true;
 }
 function syncYoke(d){
  if(!d)return;
  for(const wheel of document.querySelectorAll('.columnFace .wheel'))
   wheel.setAttribute('transform','translate(0 '+d.stick+') rotate('+(2*d.roll)+')');
  for(const [label,k] of [['PITCH','stick'],['ROLL','roll']]){
   for(const el of document.querySelectorAll('#controls input[aria-label="'+label+'"]')){
    el.value=d[k];el.previousElementSibling.value=d[k];
   }
  }
 }
 function bindYoke(port){
  const svg=port.querySelector('.columnFace svg');
  if(!svg||!f0()?.motion||svg.dataset.bound)return;
  svg.dataset.bound='1';
  svg.addEventListener('pointerdown',e=>{
   if(grip||e.button!==0||UI.inspect)return;
   e.preventDefault();svg.setPointerCapture(e.pointerId);
   const d=f0().motion;
   grip={id:e.pointerId,x:e.clientX,y:e.clientY,roll:d.roll,stick:d.stick};
  });
  svg.addEventListener('pointermove',e=>{
   if(grip?.id!==e.pointerId)return;
   const unit=Math.max(.25,Math.min(svg.getBoundingClientRect().width/420,svg.getBoundingClientRect().height/260));
   const x=e.clientX-grip.x,y=e.clientY-grip.y;
   Sim.control('roll',Math.abs(x)<4?0:Math.round(Air.clamp(grip.roll+x/unit/3,-30,30)),true);
   Sim.control('stick',Math.abs(y)<4?0:Math.round(Air.clamp(grip.stick+y/unit/4,-15,15)),true);
  });
 }
 document.addEventListener('pointerdown',e=>{
  if(e.target.matches('input[type=range]'))held.add(e.pointerId);
 },true);
 function release(e){
  if(grip&&(grip.id===e.pointerId||e.type==='blur')){
   grip=null;Sim.control('stick',0,true);Sim.control('roll',0,true);saveF(f0());
  }
  if(e.type==='blur')held.clear();else held.delete(e.pointerId);
  if(!held.size&&!grip&&delayed){delayed=false;setTimeout(render,0)}
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,release,true);
 window.addEventListener('blur',release);
 function column(d){return `<div class="columnFace mobileColumn" dir="ltr"><svg viewBox="0 0 500 300" aria-label="YOKE">${defs()}${yoke(250,145,1.85,d)}</svg></div>`}
 function position(){
  const port=document.querySelector('#stationPort');
  if(!port)return;
  const id=port.closest('.flightdeck').dataset.page;
  const snapshot={id,x:port.scrollLeft,y:port.scrollTop,zoom:port.dataset.zoom||1};
  views.set(port.dataset.owner+':'+id,snapshot);
  return snapshot;
 }
 function restore(prev){
  observer?.disconnect();
  const port=document.querySelector('#stationPort');
  if(!port)return;
  port.dataset.owner=S.active;
  const saved=views.get(S.active+':'+page);
  if(saved)scale=Number(saved.zoom);
  const face=port.firstElementChild;
  // Notes vary with CDU page and flight. Keep them readable outside the zoomed hardware.
  const hardware=page==='cdu'&&face.querySelector('.cdu');
  if(hardware&&hardware.nextElementSibling){
   const notes=document.createElement('aside');
   notes.className='card cduNotes';notes.dir='rtl';
   while(hardware.nextSibling)notes.append(hardware.nextSibling);
   port.after(notes);
  }
  const board=face.querySelector('#ovBoard');
  if(page==='forward'&&board&&!board.querySelector('.bay')){
   for(const areas of [['controls','fuel'],['electric','apu'],['ice','hyd','start'],['air','pressure']]){
    const bay=document.createElement('div');bay.className='bay';
    for(const area of areas)bay.append(board.querySelector('[data-area="'+area+'"]'));
    board.append(bay);
   }
  }
  const bar=port.previousElementSibling;
  const footer=document.getElementById('flightNav');
  // Layout at a usable panel width before scaling. The overhead has its own
  // horizontal scroller in the combined view, never inside a fitted panel.
  const fit=()=>{
   const height=Math.max(120,Math.min(window.innerHeight,window.visualViewport?.height||Infinity)-bar.offsetHeight-footer.offsetHeight-16);
   port.style.maxHeight=height+'px';
   const natural={start:360,forward:940,aft:780,mcp:750,captain:670,officer:670,center:400,throttle:680,pedestal:560,cdu:500,flight:490};
   const width=page==='cdu'?500:Math.max(port.clientWidth,natural[page]||0);
   face.style.width=width+'px';
   face.style.zoom=1;
   const h=face.offsetHeight;
   base=Math.min(1,(port.clientWidth-1)/width,(height-7)/Math.max(h,1));
   // At fractional zoom Chromium rounds grid tracks and borders independently.
   // Check the rendered size before applying the user's zoom multiplier.
   for(let i=0;i<4;i++){
    face.style.zoom=base;
    const bounds=face.getBoundingClientRect();
    if(bounds.height<=height-1 && bounds.width<=port.clientWidth&&face.scrollWidth<=face.clientWidth+1)break;
    if(face.scrollWidth>face.clientWidth+1)base*=face.clientWidth/face.scrollWidth;
    base*=Math.min((height-4)/bounds.height,(port.clientWidth-1)/bounds.width);
   }
   paint(face);
  };
  fit();
  observer=new ResizeObserver(fit);
  observer.observe(bar);observer.observe(footer);observer.observe(document.documentElement);
  observer.observe(face);
  bindYoke(port);
  if(saved)port.scrollTo(saved.x,saved.y);
  const distance=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
  let pinch;
  for(const type of ['touchend','touchcancel'])port.addEventListener(type,()=>pinch=null,{passive:true});
  port.addEventListener('touchstart',e=>{
   if(grip||held.size||e.touches.length!==2||!distance(e)){pinch=null;return}
   const box=port.getBoundingClientRect();
   const x=(e.touches[0].clientX+e.touches[1].clientX)/2-box.left;
   const y=(e.touches[0].clientY+e.touches[1].clientY)/2-box.top;
   pinch={ratio:distance(e)/scale,x:(port.scrollLeft+x)/scale,y:(port.scrollTop+y)/scale};
  },{passive:true});
  port.addEventListener('touchmove',e=>{
   if(!pinch||e.touches.length!==2||!e.cancelable)return;
   e.preventDefault();
   const box=port.getBoundingClientRect();
   scale=Math.min(Math.max(3,1.5/base),Math.max(.65,distance(e)/pinch.ratio));
   paint(face);
   port.scrollTo(pinch.x*scale-(e.touches[0].clientX+e.touches[1].clientX)/2+box.left,
     pinch.y*scale-(e.touches[0].clientY+e.touches[1].clientY)/2+box.top);
  },{passive:false});
 }
 function paint(face){
  face.parentElement.dataset.zoom=scale;
  face.style.zoom=base*scale;
  document.querySelector('#ratio').textContent=scale===1?'Fit to Screen':Math.round(scale*100)+'% · Fit';
 }
 function resize(value){
  const port=document.querySelector('#stationPort'),face=document.querySelector('#stationFace');
  const next=Math.min(Math.max(3,1.5/base),Math.max(.65,value));
  const x=(port.scrollLeft+port.clientWidth/2)*next/scale;
  const y=(port.scrollTop+port.clientHeight/2)*next/scale;
  scale=next;paint(face);
  port.scrollTo(x-port.clientWidth/2,y-port.clientHeight/2);
 }
 function zoom(step){
  resize(step?scale+step*.25:1);
  if(!step){
   document.getElementById('stationPort').scrollTo(0,0);
   document.querySelector('.flightdeck').scrollIntoView({block:'start'});
  }
 }
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
 function defs(){
  const gradient=(id,a,b)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  return `<defs>${gradient('sky','#749abd','#f8dac1')}${gradient('steel','#67737b','#27323c')}${gradient('rubber','#303941','#090c11')}${gradient('chrome','#f5edd9','#787e7f')}${gradient('tarmac','#909da6','#39434e')}
   <pattern id="rack" width="43" height="39" patternUnits="userSpaceOnUse">
   <rect width="43" height="39" fill="url(#steel)" stroke="#171e24"/>
   <rect x="5" y="4" width="13" height="6" rx="2" fill="#12191e"/><rect x="24" y="4" width="13" height="6" rx="2" fill="#151d21"/>
   ${repeat(2,i=>`<circle cx="${11+i*20}" cy="24" r="6" fill="#12161d" stroke="#8a918f"/><rect x="${9+i*20}" y="15" width="4" height="11" rx="2" fill="url(#chrome)"/>`)}
   </pattern>
   <pattern id="keys" width="13" height="12" patternUnits="userSpaceOnUse"><rect width="11" height="10" rx="2" fill="#28313a" stroke="#73797d"/><path d="M3 5h4" stroke="#eddfbe"/></pattern>
  </defs>`;
 }
 function yoke(x,y,size,d){
  return `<g transform="translate(${x} ${y}) scale(${size})">
  <path d="M-22 15L-30 190H30L22 15" fill="url(#rubber)" stroke="#070b0e" stroke-width="4"/>
  <g class="wheel" transform="rotate(${(d?.roll||0)*2}) translate(0 ${d?.stick||0})">
  <path d="M-91 -47Q-99 -28 -78 20L-35 38H35L78 20Q99 -28 91 -47" fill="none" stroke="#090c0f" stroke-linecap="round" stroke-width="27"/>
  <path d="M-91 -55Q-99 -33 -78 15L-35 33H35L78 15Q99 -33 91 -55" fill="none" stroke="#31383c" stroke-width="14"/>
  <rect x="-40" y="-29" width="80" height="87" rx="16" fill="url(#rubber)" stroke="#050709" stroke-width="4"/>
  <rect x="-30" y="-21" width="60" height="56" rx="4" fill="#11171c" stroke="#69717a"/>
  ${repeat(7,i=>`<path d="M-23 ${-14+i*7}h44" stroke="#c5c0ad" stroke-width="2" stroke-dasharray="12 4 5 3"/>`)}
  <rect x="-104" y="-61" width="32" height="27" rx="5" fill="#12191d"/><circle cx="-92" cy="-50" r="6" fill="#c52e27"/>
  <path d="M-79 -60v24M-73 -60v24" stroke="#bbb9b3" stroke-width="4"/></g></g>`;
 }
 function instruments(f){
  if(!busPower(f.sys))return '';
  const d=f.motion;
  const glass=(x,y,size,draw)=>`<svg x="${x}" y="${y}" width="${size}" height="${size*.9}" viewBox="0 0 300 270">${displayData(f,x===566?'eng':x===258||x===834?'nd':'pfd',x>800?'R':'L',draw).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'').replaceAll('id="att"','id="att'+x+'"').replaceAll('#att)','#att'+x+')').replaceAll('id="scope"','id="scope'+x+'"').replaceAll('#scope)','#scope'+x+')').replaceAll('id="tapes"','id="tapes'+x+'"').replaceAll('#tapes)','#tapes'+x+')')}</svg>`;
  return glass(78,429,157,d?motionPFD:pfd)+glass(258,429,157,d?motionND:nd)+glass(566,429,154,d?motionEng:engines)+glass(834,429,136,d?motionND:nd)+glass(992,429,136,d?motionPFD:pfd);
 }
 function live(f){
  const group=document.querySelector('#deckDisplays');
  if(group){group.innerHTML=instruments(f);document.querySelector('#deckRoof').innerHTML=roof(f);document.querySelector('#lowerGlass').innerHTML=lowerGlass(f);document.querySelector('#deckAlerts').innerHTML=alerts(f)}
  const paths=document.querySelector('#paths');
  if(paths)paths.innerHTML=pathRows(f,document.querySelector('#network').value);
 }
 function pathRows(f,key){
  const s=f.sys,g=grid(s),a=airPath(s),q=tanks(f);
  const row=(src,mid,dest,power)=>`<div class="pathRow ${power?'fed':''}"><b>${src}</b><span>${mid}</span><b>${dest}</b></div>`;
  if(key==='AC')return g.ac.map((src,i)=>row(src||'NO SOURCE','AC '+(i+1),g.dc[i]?'DC '+(i+1):'DC OFF',src)).join('')+
   row(g.ac[0]|| (g.inverter?'BAT':'OFF'),g.inverter?'INVERTER':'AC 1','AC STBY',g.standby[0]);
  if(key==='HYD')return ['A','B','STBY'].map(k=>{
   const h=hydraulic(s,k);
   return row([h.engine?'EDP':'',h.electric?'ELEC':''].filter(Boolean).join(' + ')||'OFF',k+' · '+h.quantity,h.press?'PRESS':'LOW',h.press);
  }).join('')+row('BRAKES',loads(s).brakes||'OFF','SUPPLY',loads(s).brakes);
  if(key==='AIR')return ['L','R'].map(k=>row('DUCT '+k,a[k]?'AIR':'LOW','PACK '+(packActive(s,'pack'+k)?'FLOW':'OFF'),packActive(s,'pack'+k))).join('')+row('L',a.open?'OPEN':'CLOSED','R',a.open);
  return [1,2].map(i=>{
   const local=pumpPath(s,i),j=local??(s.xfeed?pumpPath(s,3-i):null);
   return row(j==null?'NO FEED':['L','CTR','R'][j]+' '+q[j].toFixed(1)+' KG',j==null?'OFF':local==null?'XFEED':'DIRECT','ENG '+i,j!=null);
  }).join('');
 }
 function explorer(f){
  const k=['AC','AIR','HYD','FUEL'].includes(UI.network)?UI.network:'AC';
  return `<section class="flowMap" dir="ltr"><h3>737 / SYSTEMS · SIM</h3>
   <select id="network" aria-label="System" onchange="UI.network=this.value;FlightDeck.live(f0())">${['AC','AIR','HYD','FUEL'].map(x=>'<option '+(x===k?'selected':'')+'>'+x+'</option>').join('')}</select>
   <div id="paths">${pathRows(f,k)}</div><p dir="rtl">الأخضر يبيّن اتصال المسار أو توفر التغذية. لا يقيس معدل التدفق أو الضغط. غيّر المفاتيح من اللوحة ثم قارن النتائج هنا.</p>
   <button class="btn" onclick="FlightDeck.open('forward')">FWD OVERHEAD</button></section>`;
 }
 function alerts(f){
  const list=Crew.alertState(f),fire=list.some(x=>x.includes('FIRE'));
  const caution=grid(f.sys).switched&&list.some(x=>!x.includes('FIRE'));
  return `  ${[0,1].map(i=>`<g transform="translate(${131+i*904} 351)"><rect width="38" height="31" rx="4" fill="${fire?'#f52f1d':'#391f20'}" /><rect x="45" width="38" height="31" rx="4" fill="${caution?'#e09a21':'#352d22'}" /><rect x="88" width="42" height="31" fill="#11161b"/><text x="19" y="19" font-size="9">FIRE</text><text x="64" y="18" font-size="8">CAUTION</text></g>`).join('')}`;
 }
 function lowerGlass(f){
  if(!grid(f.sys).any)return '';
  const data=[engineData(f,1),engineData(f,2)];
  return [['N2 %','n2'],['FF KG/H','ff'],['OIL PSI','oil']].map(([name,k],i)=>
   `<g transform="translate(628,${606+i*20})"><text>${name}</text>${data.map((e,j)=>`<text fill="#b5e8d5" x="${j?51:-51}">${Math.round(e[k])}</text>`).join('')}</g>`).join('');
 }
 function roof(f){
  const s=f.sys,g=grid(s),a=airPath(s);
  const bay=(x,y,w,h,name,values)=>`<g transform="translate(${x},${y})">
   <rect width="${w}" height="${h}" fill="url(#steel)" stroke="#151c22" stroke-width="3"/>
   <path d="M5 15H${w-5}" stroke="#dccfb3"/><text x="${w/2}" y="11">${name}</text>
   ${values.map(([pos,on],i)=>`<g transform="translate(${w*(i+.5)/values.length},${h*.69})">
   <rect x="-10" y="-23" width="20" height="8" fill="${on?'#75bdb8':'#191d23'}"/>
   <circle r="7" fill="#10171c" stroke="#969891" stroke-width="2"/>
   <rect x="-3" y="${pos?0:-13}" width="6" height="14" rx="2" fill="url(#chrome)"/></g>`).join('')}</g>`;
  return `<g font-size="9" fill="#f0e5cf" text-anchor="middle">
   ${bay(495,1,366,55,'IRS',['L','R'].map(k=>[s['irs'+k]==='NAV',inertial(s,k).nav]))}
   ${bay(492,57,97,65,'FUEL',[[s.pumpL,pumpPath(s,1)!=null],[s.pumpR,pumpPath(s,2)!=null]])}
   ${bay(589,57,109,65,'ELEC',[[s.bat,g.switched],[s.gpu,g.ac.includes('EXT')],[s.apuGen,g.ac.includes('APU')]])}
   ${bay(698,57,91,65,'HYD',['A','B'].map(k=>[s['hydEng'+k],hydPressure(s,k)]))}
   ${bay(789,57,134,65,'AIR',[[s.packL,packActive(s,'packL')],[s.apuBleed,s.apuRun&&s.apuBleed],[s.packR,packActive(s,'packR')]])}
   ${bay(509,122,132,72,'GEN',[1,2].map(i=>[s['gen'+i],onlineGen(s,i)]))}
   ${bay(641,122,123,72,'ENGINE START',[1,2].map(i=>[starterOpen(s,i),s['eng'+i]==='run']))}
   ${bay(764,122,125,72,'BLEED',[[s.bleed1,a.L],[s.bleed2,a.R]])}</g>`;
 }
 function scene(f){
  const m=mcpState(f),q=tqState(f),s=f.sys;
  const zone=(key,x,y,w,h,label,top=false)=>{
   const n=Object.keys(names).indexOf(key)+1;
   const width=label.length*9+48;
   return `<g class="hotspot" role="button" tabindex="0" aria-label="${names[key]}" data-panel="${key}" onclick="FlightDeck.open('${key}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.dispatchEvent(new MouseEvent('click'))}">
    <rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>
    <g transform="translate(${x+(w-width)/2} ${top?y+3:y+h-33})">
    <rect width="${width}" height="29" rx="6" fill="#08141e" stroke="#94c7cc"/><text x="18" y="20" fill="#61e6d6">${String(n).padStart(2,'0')}</text>
    <text x="${width/2+14}" y="20">${label}</text></g></g>`;
  };
  const knob=(x,y,r)=>`<circle cx="${x}" cy="${y+3}" r="${r+2}" fill="#121820"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#chrome)" stroke="#252d30"/><path d="M${x} ${y} v-${r}" stroke="#111" stroke-width="3"/>`;
  const box=(x,w)=>`<rect x="${x-10}" y="417" width="${w+20}" height="${w*.9+24}" rx="9" fill="url(#rubber)" stroke="#869096"/><rect x="${x}" y="429" width="${w}" height="${w*.9}" fill="#030609"/>`;
  const cdu=x=>`<g transform="translate(${x} 597) skewX(${x<600?-8:8})">
  <rect width="126" height="145" rx="7" fill="url(#steel)" stroke="#0d151a" stroke-width="5"/>
  <rect x="13" y="6" width="100" height="55" fill="#060a0e"/>
  <rect x="6" y="66" width="114" height="73" fill="url(#keys)"/>
  ${busPower(s)?`<text x="63" y="23" font-size="10">${escCdu(UI.cduPage)}</text><text x="63" y="44" font-size="10" fill="#67efbc">${escCdu(f.fmc?.v?.rteO||'----')} / ${escCdu(f.fmc?.v?.rteD||'----')}</text>`:''}</g>`;
  return `<svg id="deckScene" dir="ltr" viewBox="0 0 1200 850" xmlns="http://www.w3.org/2000/svg" aria-label="737 flight deck">
  ${defs()}
  <rect width="1200" height="850" fill="#0a1016"/>
  <path d="M0 65 L1200 98V380H0Z" fill="url(#sky)"/>
  <path d="M0 242Q78 223 182 244T355 240T542 244T735 240T891 238T1200 246V340H0" fill="#546577"/>
  <path d="M0 248H1200V345H0Z" fill="url(#tarmac)"/>
  <path d="M297 248L97 340H548L311 248" fill="#3c4248"/><path d="M304 250L306 336" stroke="#faf6e2" stroke-width="6" stroke-dasharray="9 13"/>
  <path d="M0 0H1200V126L793 137 660 171 0 102Z" fill="url(#steel)"/>
  <path d="M0 313L157 77M701 98L686 326M1033 108L1190 317" stroke="#161f25" stroke-width="39"/>
  <path d="M0 313L157 77M701 98L686 326M1033 108L1190 317" stroke="#4e5c64" stroke-width="23"/>
  <path d="M401 0H1006L898 222H503Z" fill="url(#rubber)" stroke="#727c86" stroke-width="7"/>
  <g id="deckRoof">${roof(f)}</g>
  <path d="M0 328Q132 280 342 293L1054 296L1200 326V411H0Z" fill="url(#rubber)" stroke="#11161a" stroke-width="8"/>
  <path d="M0 387H1200V686L1011 632 823 650 864 850H408L461 644 0 704Z" fill="url(#steel)" stroke="#13191f" stroke-width="8"/>
  <rect x="276" y="306" width="728" height="90" rx="9" fill="url(#steel)" stroke="#050a0f" stroke-width="5"/>
  ${[287,878].map(x=>`<rect x="${x}" y="310" width="116" height="80" fill="#394551" stroke="#909599"/>${repeat(4,i=>knob(x+27+i%2*61,330+Math.floor(i/2)*36,12))}`).join('')}
  ${[m.courseL,m.ias,m.heading,m.altitude,m.vs,m.courseR].map((v,i)=>`<g transform="translate(${417+i*76} 315)"><rect width="68" height="24" rx="2" fill="#11181d"/><text x="34" y="17" fill="#ffe0a0">${busPower(s)?v:""}</text>${knob(31,47,14)}<rect x="51" y="40" width="16" height="16" rx="3" fill="#141b21" stroke="#828487"/></g>`).join('')}
  <g id="deckAlerts">${alerts(f)}</g>
  ${box(78,157)}${box(258,157)}${box(566,154)}${box(834,136)}${box(992,136)}
  <g id="deckDisplays">${instruments(f)}</g>
  ${repeat(3,i=>`<circle cx="492" cy="${439+i*55}" r="25" fill="#101921" stroke="#93a0a4" stroke-width="3"/><circle cx="492" cy="${439+i*55}" r="19" stroke="#889595" fill="none" stroke-width="4" stroke-dasharray="2 4"/>`)}
  <rect x="755" y="417" width="53" height="144" fill="#26303b"/><path d="M781 448v95" stroke="#05090e" stroke-width="13"/><g font-size="8" fill="#eee"><text x="797" y="456">UP</text><text x="797" y="490">OFF</text><text x="797" y="535">DN</text></g>
  ${knob(780,({UP:455,OFF:489,DOWN:532})[f.motion?.gearSel]||532,13)}
  <path d="M451 583H815L915 850H332Z" fill="url(#steel)" stroke="#141d24" stroke-width="9"/>
  <rect x="550" y="589" width="156" height="84" rx="8" fill="#090d11"/>
  <g font-size="11" fill="#ece4d6" id="lowerGlass">${lowerGlass(f)}</g>
  ${cdu(413)}${cdu(725)}
  <rect x="472" y="758" width="338" height="92" fill="url(#steel)" stroke="#15191e" stroke-width="6"/>
  ${[1,2].map(i=>`<g transform="translate(${i===1?477:706} 787)"><rect width="99" height="59" rx="4" fill="#303944" stroke="#a1a1a1"/><rect x="6" y="4" width="87" height="21" fill="#14110d"/><text x="49" y="19" fill="#f3bb73">${busPower(s)?escCdu(f.ped?.['com'+i]||'---.---'):''}</text><text x="31" y="45" font-size="11">VHF ${i}</text>${knob(76,40,11)}</g>`).join('')}
  <rect x="550" y="669" width="163" height="112" rx="9" fill="url(#rubber)" stroke="#95a1a9"/>
  ${repeat(4,i=>`<path d="M${575+i*37} 681v88" stroke="#020409" stroke-width="11"/>`)}
  ${[q.thrust1,q.thrust2].map((v,i)=>`<rect x="${596+i*37}" y="${735-v*.54}" width="33" height="34" rx="6" fill="url(#chrome)" stroke="#222"/><text x="${612+i*37}" y="${756-v*.54}" fill="#10151a">${i+1}</text>`).join('')}
  ${yoke(235,650,1.22,f.motion)}${yoke(1015,624,1.02,f.motion)}
  ${zone('aft',463,4,470,53,'AFT OVERHEAD')}
  ${zone('forward',508,61,382,143,'FWD OVERHEAD')}
  ${zone('mcp',271,265,739,137,'MCP / EFIS',true)}
  ${zone('captain',56,405,380,205,'CAPTAIN')}
  ${zone('center',450,405,361,183,'CENTER')}
  ${zone('officer',820,405,327,184,'FIRST OFFICER')}
  <rect class="mirrorHit" x="730" y="596" width="128" height="155" onclick="FlightDeck.open('cdu')"/>
  <rect class="mirrorHit" x="893" y="596" width="247" height="180" onclick="FlightDeck.open('flight')"/>
  ${zone('cdu',389,597,150,153,'CDU')}
  ${zone('throttle',547,663,172,117,'THROTTLE',true)}
  ${zone('pedestal',465,786,345,61,'PEDESTAL')}
  ${zone('flight',72,615,300,180,'FLIGHT CONTROLS')}
  </svg>`;
 }
 return {defer,syncYoke,bindYoke,column,navigation,quick,view,open,zoom,live,forTask,position,restore,reset};
})();

// Retain the live viewport, observer and pointer bindings when only panel data changes.
function patchDeck(app,old,html,prior){
 const temp=document.createElement('template');temp.innerHTML=html;
 const next=temp.content.querySelector('.flightdeck');
 const board=next.querySelector('#ovBoard');
 if(board&&prior.id==='forward'){
  for(const bay of old.querySelectorAll('#ovBoard>.bay')){
   const row=bay.cloneNode(false);
   for(const panel of bay.children)row.append(board.querySelector('[data-area="'+panel.dataset.area+'"]'));
   board.append(row);
  }
 }
 function sync(a,b){
  if(a.isEqualNode(b)){
   if(a instanceof HTMLInputElement&&a!==document.activeElement)a.value=b.value;
   return;
  }
  if(a.nodeName!==b.nodeName){a.replaceWith(b.cloneNode(true));return}
  if(a.nodeType!==1){a.nodeValue=b.nodeValue;return}
  if(a.id==='ratio')return;
  for(const key of a.getAttributeNames())if(!b.hasAttribute(key)&&key!=='open')a.removeAttribute(key);
  for(const key of b.getAttributeNames())if(!(key==='style'&&a.id==='stationFace'))a.setAttribute(key,b.getAttribute(key));
  if(a instanceof HTMLInputElement)a.value=b.value;
  if(a.childNodes.length!==b.childNodes.length)a.replaceChildren(...b.cloneNode(true).childNodes);
  else [...a.childNodes].forEach((child,i)=>sync(child,b.childNodes[i]));
 }
 sync(old.querySelector('#stationFace'),next.querySelector('#stationFace'));
 while(old.previousSibling)old.previousSibling.remove();
 while(old.nextSibling)old.nextSibling.remove();
 old.before(...Array.from(temp.content.childNodes).slice(0,Array.from(temp.content.childNodes).indexOf(next)));
 next.remove();old.after(...temp.content.childNodes);
 const port=old.querySelector('#stationPort');port.scrollTo(prior.x,prior.y);
}
