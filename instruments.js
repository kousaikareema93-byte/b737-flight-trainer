let displaySerial=0;
// Instruments show the simulated state in local exercise coordinates.
function motionPFD(f,side='L'){
 const d=f.motion,m=mcpState(f),e=efis(f),t=Motion.target(f);
 const round=Math.round;
 const prefix=(side||"L")+"-"+(++displaySerial);
 const ticks=(x,y,scale,spacing,inc)=>Array.from({length:13},(_,j)=>{
  const a=(Math.floor(scale/inc)+j-6)*inc;
  return a<0?'':`<text x="${x}" y="${y+(scale-a)*spacing/inc}">${a}</text>`;
 }).join('');
 const fma=[Motion.manualCap(f)?"SIM CLB N1":Motion.thrustHold(d)?'THR HLD':d.takeoffPower&&d.at?'SIM N1':d.atArm?'ARM':d.at?d.ga&&d.gaFlow&&d.ap&&['VNAV','ALT HOLD'].includes(d.vert)?'SIM GA SPD':t.mode==='VNAV SPD'?(t.alt>d.alt?'SIM CLB':'SIM DES'):d.vert==='LVL CHG'?(t.alt>d.alt?'SIM THR':'SIM IDLE'):d.ap&&d.vert==='VNAV'&&!d.speedInt&&!(t.mode==='VNAV ALT'&&f.missionStep>=12)&&!t.final?'FMC SPD':'MCP SPD':'MAN',d.lat,t.mode];
 if(d.app&&d.flare){
  fma[2]='SIM FLARE';
  if(Motion.flareContinuation(f))fma[1]='SIM AXIS';
 }
 const horizon=Array.from({length:9},(_,j)=>{
  if(j===4)return '';
  const w=j%2?11:21;
  return `<path stroke="white" d="M${-w} ${(j-4)*15} h${2*w}"/>`;
 }).join('');
 return `<svg viewBox="0 0 300 270" aria-label="PFD" class="dynamic">
 <defs><clipPath id="${prefix}-att"><rect x="55" y="53" width="175" height="153" rx="28"/></clipPath>
 <clipPath id="${prefix}-tapes"><rect y="53" width="300" height="153"/></clipPath></defs>
 <rect x="3" y="2" width="294" height="28" fill="#16232b"/>
 ${fma.map((text,j)=>`<text x="${50+100*j}" y="14" fill="${j===0?d.at?'#68ffa4':'white':d.ap?'#68ffa4':'#ededed'}">${j>0&&!d.ap?['','ROLL','PITCH'][j]:text}</text>
 <text x="${50+100*j}" y="26" font-size="10">${d.armNav&&j===1?'LNAV ARM':d.app&&j?guidance(f).armed.includes(j===1?'LOC':'G/S')?(j===1?'LOC ARM':'G/S ARM'):'':j&&!d.ap&&!['ROLL','PITCH'].includes(text)?text+' ARM':j===2&&d.ap&&t.mode!=='VNAV ALT'&&!t.final&&['V/S','VNAV','LVL CHG'].includes(d.vert)?'ALT ARM':''}</text>`).join('')}
 <g fill="#fc87ff"><text x="26" y="45">${round(t.ias)}</text><text x="259" y="45" font-size="10" data-alt-target>${round(t.alt)} FT</text>
 <text x="259" y="53" font-size="7" data-alt-source>${d.ap&&t.final?'SIM RWY':d.vert==='ALT HOLD'?'HOLD':d.ap&&d.vert==='VNAV'?'VNAV':'MCP'}</text></g>
 <text x="142" y="44" fill="#65ffad">${d.ap?'CMD '+guidance(f).cmd:m[side==='R'?'fdR':'fdL']?'F/D SEL':'MANUAL'}</text>
 <g clip-path="url(#${prefix}-att)"><g transform="translate(142 130) rotate(${-d.bank}) translate(0 ${d.pitch*3})">
 <rect x="-170" y="-190" width="340" height="190" fill="#176abe"/>
 <rect x="-170" width="340" height="190" fill="#864725"/>
 <path stroke="white" stroke-width="2" d="M-170 0H170"/>${horizon}</g>
 <path d="M91 82Q142 32 193 82 M142 58v9 M111 67l5 8 M173 67l-5 8" stroke="white" fill="none"/>
 <path d="M72 130h36v8 M175 138v-8h37 M139 130h6" stroke="#111" stroke-width="5" fill="none"/>
 <path d="M72 130h36v8 M175 138v-8h37 M139 130h6" stroke="#ffd459" stroke-width="2" fill="none"/>
 <text x="142" y="193">${d.air?'AIR':'GROUND'}</text></g>
 ${Crew.bars(f,side)}
 <g clip-path="url(#${prefix}-tapes)" font-size="11"><path d="M2 53H50V206H2Z M234 53H281V206H234Z" fill="#243747"/>
 ${ticks(25,134,d.speed,22,10)}${ticks(257,134,d.alt,22,100)}</g>
 <path d="M1 119H43L51 130 43 141H1Z M232 130L240 119H281V141H240Z" stroke="white" fill="black"/>
 <text x="23" y="135">${round(d.speed)}</text><text x="259" y="135">${round(d.alt)}</text>
 <path stroke="#869caf" d="M291 60V200 M284 130H298"/>
 <path stroke="#6bffbb" stroke-width="3" d="M299 130L283 ${130-d.vs/100}"/>
 <text x="37" y="222">KT</text><text x="238" y="222">VS ${round(d.vs)}</text>
 ${speedStrip(f,213)}
 <text x="142" y="224" fill="#ff8cee">SEL ${padHeading(m.heading)}°T</text>
 <path d="M65 269Q141 201 217 269" fill="none" stroke="#dbeaff"/>
 <text x="142" y="254">${padHeading(round(d.heading)%360)}°T</text>
 <text x="43" y="249" fill="#95efb5">${e.std?'STD':e.baro+' HPA'}</text>
 <text x="257" y="248">${e.meters?round(d.alt*.3048)+' M':'FT'}</text></svg>`;
}
// North-up, aircraft-centred azimuthal equidistant projection. Read ACT only.
function fixOverlay(f,e){
 if(!['MAP','PLAN'].includes(e.mode))return '';
 const d=f.motion,v=f.fmc?.v;
 if(!v||d?.relativeDR||(!d?.dr&&(d?.air||Math.abs(d?.along||0)>.1)))return '';
 const pos=d?.dr||Fields[f.dep]?.coords;
 if(!pos)return '';
 const scale=106/e.range,rad=Math.PI/180;
 const project=p=>{
  const g=sphereLeg(pos,p,pos),a=g.bearing*rad;
  return [150+scale*g.dist*Math.sin(a),138-scale*g.dist*Math.cos(a)];
 };
 return ['','2'].map((suffix,i)=>{
  const name=v['refFix'+suffix],course=Number(v['refRad'+suffix]),nm=Number(v['refDist'+suffix]);
  if(![f.dep,f.arr].includes(name)||!Number.isInteger(course)||course<1||course>360||
     !Number.isFinite(nm)||nm<=0||nm>Math.PI*3440.065)return '';
  const origin=Fields[name]?.coords;
  if(!origin)return '';
  const distance=sphereLeg(pos,origin,pos).dist;
  if(distance>e.range+nm)return '';
  const [x,y]=project(origin);
  const path=(n,fn)=>'M'+Array.from({length:n+1},(_,j)=>project(fn(j/n)).join(' ')).join('L');
  const ring=distance<.001?`<circle cx="${x}" cy="${y}" r="${nm*scale}"/>`:
   Math.abs(distance-nm)<=e.range?`<path d="${path(180,t=>Motion.pointAt(origin,t*360,nm))}Z"/>`:'';
  const line=path(16,t=>Motion.pointAt(origin,course,t*nm));
  return `<g data-nd-fix="${i+1}" stroke="${i?'#51faff':'#63ff87'}" fill="none" stroke-width="2.6" stroke-dasharray="6 3">
   ${ring}<path data-radial="${course}" d="${line}"/>
   <text x="${x}" y="${y+(i?25:-25)}" fill="${i?'#51faff':'#63ff87'}" stroke="none" font-size="11">${escCdu(name)} ${course}°T / ${nm}</text></g>`;
 }).join('');
}
function motionND(f,side){
 if(f.missionStep===7&&!f.motion.air)return Sim.taxiSvg(f);
 const d=f.motion,e=efis(f),scale=106/e.range,sign=1;
 const x=nm=>150+sign*(nm-d.along)*scale,y=138-sign*d.cross*scale;
 if(d.ga)return `<svg class="dynamic" viewBox="0 0 300 270" aria-label="ND">
 <text x="150" y="28" fill="#ff94ff">SIM GA · ${d.ga===1?'OUTBOUND':'INBOUND'}</text>
 <g transform="rotate(${d.course-90} 150 138)">
 <path d="M150 138 ${d.ga===1?'H'+x(f.nm-Assessment.missed(f).turn):''} L${x(f.nm)} ${y}" fill="none" stroke="#65ebff" stroke-width="2"/>
 <path d="M44 ${y}H256" stroke="#ff65ea" stroke-width="2" stroke-dasharray="6 4"/>
 </g><circle cx="150" cy="138" r="106" fill="none" stroke="#6b8796"/>
 <path transform="translate(150 138) rotate(${d.heading})" d="M0 -14L10 5 0 1 -10 5Z" fill="white"/>
 <text x="150" y="229" fill="#87d7e8">${d.ga===1?"TURN IN "+Assessment.missed(f).left.toFixed(1):"AXIS "+(f.nm-d.along).toFixed(1)} NM</text>
 <text x="150" y="262" fill="#91d7f0">XTK ${d.cross.toFixed(2)} NM</text></svg>`;
 const arr=Motion.activeArrival(f);
 const leg=arr?{geo:true,next:arr.step+1,dist:arr.leg.dist,error:d.cross,
  list:[{name:'',pos:d.dr},{name:'SIM BASE',pos:arr.base},{name:'SIM JOIN',pos:arr.join},
        {name:'RWY '+f.plan.arrival,pos:Fields[f.arr].coords}]}:routeCue(f);
 const route=f.fmc.rte&&(!d.useImport||d.ga||leg),nav=route&&(side?inertial(f.sys,side).nav:MotionNav(f)),labels=leg?leg.list.map(p=>p.name):[f.dep,...DWPS,f.arr];
 const plot=i=>{
  if(!leg?.geo)return [x(leg?leg.list[i].x:f.nm*i/5),leg?y+leg.list[i].y*scale:y].join(' ');
  const pos=d.dr||Fields[f.dep].coords,g=sphereLeg(pos,leg.list[i].pos,pos);
  const angle=(g.bearing-d.course)*Math.PI/180;
  return [150+g.dist*scale*Math.cos(angle),138+g.dist*scale*Math.sin(angle)].join(' ');
 };
 const next=leg?leg.next:Math.min(5,d.leg+1);
 const dist=leg?leg.dist:Math.hypot(f.nm*next/5-d.along,d.cross);
 return `<svg class="dynamic" viewBox="0 0 300 270" aria-label="ND">
 <defs><clipPath id="scope"><circle cx="150" cy="138" r="106"/></clipPath></defs>
 <text x="43" y="15">${e.mode} · N↑</text><text x="247" y="15">${e.range} NM</text>
 <g stroke="#6b8796" fill="none"><circle cx="150" cy="138" r="106"/><circle cx="150" cy="138" r="53" stroke-dasharray="4 5"/></g>
 <text x="150" y="28" fill="#ff94ff">${!nav?'IRS / RTE':!leg&&d.leg===5?'ARR':escCdu(labels[next])+' '+dist.toFixed(1)+' NM'}</text>
 <g clip-path="url(#scope)">
 <g transform="rotate(${d.course-90} 150 138)">${nav&&['MAP','PLAN'].includes(e.mode)?`<path d="M${leg?.corridor?x(f.nm-20)+' '+y+'H'+x(f.nm):leg?leg.list.map((p,i)=>plot(i)).filter((_,i)=>arr?i===0||i>=next:i>=(d.direct29?d.direct29.index-1:0)).join(' L'):x(0)+' '+y+'H'+x(f.nm)}" stroke="#ff65ea" stroke-width="2"/>
 ${labels.map((w,i)=>arr&&i<next?'':`<g transform="translate(${plot(i)})" fill="${i===next?'#ff8af4':i<next?'#7392a5':'#fff'}"><path d="M0 -5L5 0 0 5 -5 0Z"/><text y="${i%2?-13:20}" font-size="10">${escCdu(w)}</text></g>`).join('')}`:
 '<text x="150" y="99" fill="#ffc065">NO NAV DATA</text>'}
 ${nav&&!leg?.geo&&f.plan&&['MAP','PLAN'].includes(e.mode)?['toc','tod'].map(k=>{
   const nm=k==='tod'?Motion.tod(f):f.ofp[k],i=leg?.list.findIndex(pt=>pt.x>=nm);
   if(!Number.isFinite(nm)||leg&&i<1)return '';
   const a=leg?.list[i-1],b=leg?.list[i];
   const offset=leg?a.y+(b.y-a.y)*(nm-a.x)/(b.x-a.x):0;
   return `<g transform="translate(${x(nm)} ${y+offset*scale}) rotate(${90-d.course})"><circle r="4" stroke="#5aff87" fill="none"/><text y="-8" font-size="10" fill="#5aff87">${k==='toc'?'T/C':'T/D'}</text></g>`;
 }).join(''):''}</g>
 ${fixOverlay(f,e)}
 <path transform="translate(150 138) rotate(${d.heading})" d="M0 -14L2 -3 12 3 12 5 2 3 1 9 5 12 -5 12 -1 9 -2 3 -12 5 -12 3 -2 -3Z" fill="white" stroke="black"/>
 </g><text x="150" y="229" fill="#87d7e8">${leg?.corridor?'SIM FINAL · 20 NM':!leg&&nav&&d.air&&[12,13].includes(f.missionStep)&&d.attempts>0&&Math.abs(d.cross)<.05&&Math.abs((d.trackT-d.course+540)%360-180)<3?'SIM FINAL · AXIS':leg?(leg.geo?'GEO SIM ':'SIM IMPORT ')+next+'/'+(labels.length-1):'LEG '+d.leg+'/5'}</text>
 <text x="150" y="262" fill="#91d7f0">${nav?('TRK '+(d.air&&Number.isFinite(d.trackT)?Math.round(d.trackT)%360+'°T':'---')+' · XTK '+((leg?.error??d.cross)/Math.hypot(1,leg?.geo?0:leg?.slope||0)).toFixed(2)+' NM'):'NAV UNAVAILABLE'}</text></svg>`;
}
function MotionNav(f){return f.sys.irsAligned&&f.fmc.rte&&f.fmc.pos}
function motionEng(f){return engines(f)}
