// Instruments show the simulated state in local exercise coordinates.
function motionPFD(f){
 const d=f.motion,m=mcpState(f),e=efis(f),t=Motion.target(f);
 const round=Math.round;
 const ticks=(x,y,scale,spacing,inc)=>Array.from({length:13},(_,j)=>{
  const a=(Math.floor(scale/inc)+j-6)*inc;
  return a<0?'':`<text x="${x}" y="${y+(scale-a)*spacing/inc}">${a}</text>`;
 }).join('');
 const fma=[d.at?d.ap&&d.vert==='VNAV'&&!t.final?'FMC SPD':'MCP SPD':'MAN',d.lat,d.vert];
 const horizon=Array.from({length:9},(_,j)=>{
  if(j===4)return '';
  const w=j%2?11:21;
  return `<path stroke="white" d="M${-w} ${(j-4)*15} h${2*w}"/>`;
 }).join('');
 return `<svg viewBox="0 0 300 270" aria-label="PFD" class="dynamic">
 <defs><clipPath id="att"><rect x="55" y="53" width="175" height="153" rx="28"/></clipPath>
 <clipPath id="tapes"><rect y="53" width="300" height="153"/></clipPath></defs>
 <rect x="3" y="2" width="294" height="28" fill="#16232b"/>
 ${fma.map((text,j)=>`<text x="${50+100*j}" y="14" fill="${j===0?d.at?'#68ffa4':'white':d.ap?'#68ffa4':'#ededed'}">${j>0&&!d.ap?['','ROLL','PITCH'][j]:text}</text>
 <text x="${50+100*j}" y="26" font-size="10">${j&&!d.ap&&!['ROLL','PITCH'].includes(text)?text+' ARM':j===2&&d.ap&&!t.final&&['V/S','VNAV'].includes(d.vert)?'ALT ARM':''}</text>`).join('')}
 <g fill="#fc87ff"><text x="26" y="45">${round(t.ias)}</text><text x="259" y="45">${round(t.alt)}</text></g>
 <text x="142" y="44" fill="#65ffad">${d.ap?'CMD '+guidance(f).cmd:m.fdL?'F/D SEL':'MANUAL'}</text>
 <g clip-path="url(#att)"><g transform="translate(142 130) rotate(${-d.bank}) translate(0 ${d.pitch*3})">
 <rect x="-170" y="-190" width="340" height="190" fill="#176abe"/>
 <rect x="-170" width="340" height="190" fill="#864725"/>
 <path stroke="white" stroke-width="2" d="M-170 0H170"/>${horizon}</g>
 <path d="M91 82Q142 32 193 82 M142 58v9 M111 67l5 8 M173 67l-5 8" stroke="white" fill="none"/>
 <path d="M72 130h36v8 M175 138v-8h37 M139 130h6" stroke="#111" stroke-width="5" fill="none"/>
 <path d="M72 130h36v8 M175 138v-8h37 M139 130h6" stroke="#ffd459" stroke-width="2" fill="none"/>
 <text x="142" y="193">${d.air?'AIR':'GROUND'}</text></g>
 <g clip-path="url(#tapes)" font-size="11"><path d="M2 53H50V206H2Z M234 53H281V206H234Z" fill="#243747"/>
 ${ticks(25,134,d.speed,22,10)}${ticks(257,134,d.alt,22,100)}</g>
 <path d="M1 119H43L51 130 43 141H1Z M232 130L240 119H281V141H240Z" stroke="white" fill="black"/>
 <text x="23" y="135">${round(d.speed)}</text><text x="259" y="135">${round(d.alt)}</text>
 <path stroke="#869caf" d="M291 60V200 M284 130H298"/>
 <path stroke="#6bffbb" stroke-width="3" d="M299 130L283 ${130-d.vs/100}"/>
 <text x="37" y="222">KT</text><text x="238" y="222">VS ${round(d.vs)}</text>
 <text x="142" y="224" fill="#ff8cee">SEL ${padHeading(m.heading)}°</text>
 <path d="M65 269Q141 201 217 269" fill="none" stroke="#dbeaff"/>
 <text x="142" y="254">${padHeading(round(d.heading)%360)}°</text>
 <text x="43" y="249" fill="#95efb5">${e.std?'STD':e.baro+' HPA'}</text>
 <text x="257" y="248">${e.meters?round(d.alt*.3048)+' M':'FT'}</text></svg>`;
}
function motionND(f,side){
 const d=f.motion,e=efis(f),scale=106/e.range,sign=1;
 const x=nm=>150+sign*(nm-d.along)*scale,y=138-sign*d.cross*scale;
 const route=f.fmc.rte,nav=side?route&&inertial(f.sys,side).nav:MotionNav(f),labels=[f.dep,...DWPS,f.arr];
 const next=Math.min(5,d.leg+1);
 const dist=Math.hypot(f.nm*next/5-d.along,d.cross);
 return `<svg class="dynamic" viewBox="0 0 300 270" aria-label="ND">
 <defs><clipPath id="scope"><circle cx="150" cy="138" r="106"/></clipPath></defs>
 <text x="43" y="15">${e.mode} · N↑</text><text x="247" y="15">${e.range} NM</text>
 <g stroke="#6b8796" fill="none"><circle cx="150" cy="138" r="106"/><circle cx="150" cy="138" r="53" stroke-dasharray="4 5"/></g>
 <text x="150" y="28" fill="#ff94ff">${!nav?'IRS / RTE':d.leg===5?'ARR':escCdu(labels[next])+' '+dist.toFixed(1)+' NM'}</text>
 <g clip-path="url(#scope)">
 <g transform="rotate(${d.course-90} 150 138)">${nav&&['MAP','PLAN'].includes(e.mode)?`<path d="M${x(0)} ${y}H${x(f.nm)}" stroke="#ff65ea" stroke-width="2"/>
 ${labels.map((w,i)=>`<g transform="translate(${x(f.nm*i/5)} ${y})" fill="${i===next?'#ff8af4':i<=d.leg?'#7392a5':'#fff'}"><path d="M0 -5L5 0 0 5 -5 0Z"/><text y="${i%2?-13:20}" font-size="10">${escCdu(w)}</text></g>`).join('')}`:
 '<text x="150" y="99" fill="#ffc065">NO NAV DATA</text>'}
 ${nav&&f.plan?['toc','tod'].map(k=>`<text x="${x(f.ofp[k])}" y="${y-5}" font-size="10" fill="#61e4f9">${k.toUpperCase()}</text>`).join(''):''}</g>
 <path transform="translate(150 138) rotate(${d.heading})" d="M0 -14L2 -3 12 3 12 5 2 3 1 9 5 12 -5 12 -1 9 -2 3 -12 5 -12 3 -2 -3Z" fill="white" stroke="black"/>
 </g><text x="150" y="229" fill="#87d7e8">LEG ${d.leg}/5</text>
 <text x="150" y="262" fill="#91d7f0">ALONG ${d.along.toFixed(1)} · XTK ${d.cross.toFixed(2)} NM</text></svg>`;
}
function MotionNav(f){return f.sys.irsAligned&&f.fmc.rte&&f.fmc.pos}
function motionEng(f){
 const d=f.motion,s=f.sys,q=tqState(f);
 return `<svg class="dynamic" viewBox="0 0 300 270" aria-label="ENG">
 <text x="150" y="17" fill="#9bdffd">TRAINING · N1 %</text>
 ${[1,2].map((n,i)=>{
  const rpm=d['n'+n],u=startUnit(s,n);
  return `<g transform="translate(${76+148*i} 0)">
   <circle cy="76" r="44" stroke="#43596d" fill="none" stroke-width="6"/>
   <circle cy="76" r="44" transform="rotate(135 0 76)" pathLength="100" stroke-dasharray="${rpm*.75} 101" stroke="#72eec0" fill="none" stroke-width="6"/>
   <text y="81" font-size="21">${u.starter?'—':rpm.toFixed(1)}</text>
   <text y="114" fill="${s['eng'+n]==='run'?'#82efac':'#ffbc66'}">${u.starter?'START':u.error?'ABNORMAL':s['eng'+n]==='run'?'RUN':'OFF'}</text>
   <text y="141">FF ${u.starter?(u.lever?'FLOW':'—'):Math.round(d['ff'+n])+' KG/H'}</text>
   <text y="161">GEN ${onlineGen(s,n)?'ON':'OFF'}</text>
   <text y="181">HYD ${i?'B':'A'} ${hydPressure(s,i?'B':'A')?'PRESS':'LOW'}</text></g>`;
 }).join('')}
 <path d="M10 193H290" stroke="#598197"/>
 <text x="150" y="212" fill="#94e8bc">FUEL ${d.fuel.toFixed(1)} KG</text>
 <text x="150" y="233">GW ${Math.round(f.loadsheet.zfw+d.fuel)} KG</text>
 <text x="150" y="254">FLAPS ${+q.flaps} · ${q.parkingBrake||d.brake?'BRAKES':'RELEASED'}</text></svg>`;
}
