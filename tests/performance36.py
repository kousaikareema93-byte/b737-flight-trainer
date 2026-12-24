"""Isolated dynamics probes, never write to a user flight or browser storage."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
 Thread(target=srv.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=b.new_page()
 p.goto('http://127.0.0.1:'+str(srv.server_port))
 p.context.set_offline(True)
 rows=p.evaluate("""()=>{
 const result=[];
 for(const kg of [58000,68000])for(const ci of [0,30,100]){
 const s=sysDefault();
 Object.assign(s,{bat:true,irsAligned:true,eng1:'run',eng2:'run',gen1:true,gen2:true,pumpL:true,pumpR:true,hydEngA:true,hydEngB:true});
 delete s.units;
 const f={dep:'OMDB',arr:'OSDI',sys:s,missionStep:10,nm:1099,loadsheet:{zfw:55692},ofp:{block:11287,reserve:1800},fmc:{perf:true,pos:true,rte:true,v:{crzFL:350}},tq:{parkingBrake:false,thrust1:40,thrust2:40,flaps:0,speedBrake:'DOWN'},mcp:{ias:250,heading:90,altitude:35000}};
 const d=f.motion=Motion.initial(f);
 f.loadsheet.tow=kg;f.loadsheet.zfw=kg-5000;
 f.missionStep=9;f.office={costIndex:ci};f.fmc.v.ci=ci;f.fmc.energy=1;f.ofp.fl=350;
 const speed=235,fuel=5000;
 Object.assign(d,{air:true,time:300,alt:35000,hold:35000,peak:35000,speed,tas:Air.tas(speed,Air.atmosphere(35000)),along:320,gs:430,n1:52,n2:52,ap:true,channel:'A',at:true,vert:'ALT HOLD',fuel,burn:f.ofp.block-fuel});
 d.alt=11000;d.tas=Air.tas(speed,Air.atmosphere(d.alt));d.vert='VNAV';d.reduceCue=1500;d.accelCue=3000;
 const plan=EnergyPlan.schedule(f);
 const check=(ok,reason)=>{if(!ok)throw Error(reason+' '+kg+' '+ci)};
 const old={...d};
 const at=h=>{d.alt=h;return Motion.target(f).ias};
 const [cross,dc]=EnergyPlan.label(f).split('XOVER CLB/DES ')[1].split(' FT')[0].split('/').map(Number);
 check(at(9000)<=250,'low altitude cap');
 check(at(cross-300)===plan.climb,'IAS side');
 check(at(cross+300)<plan.climb,'Mach side');
 d.speedInt=true;
 check(at(14000)===250,'MCP intervention');
 delete d.speedInt;
 f.fmc.v.ci=ci+1;
 check(!EnergyPlan.active(f),'stale CI');
 f.fmc.v.ci=ci;
 f.fmc.v.crzFL=330;
 check(!EnergyPlan.active(f),'stale FL');
 f.fmc.v.crzFL=350;
 d.fuel-=1000;
 check(EnergyPlan.schedule(f).climb<plan.climb,'lower mass');
 Object.assign(d,old);
 let peak=0,capHit=false;
 for(let i=0;i<600;i++){
   const cap=EnergyPlan.schedule(f).n1;
   Motion.tick(f,.1);
   peak=Math.max(peak,d.n1);
   if(Math.abs(d.n1-cap)<.1)capHit=true;
 }
 const climb={alt:d.alt,ias:d.speed,burn:fuel-d.fuel};
 f.missionStep=10;d.alt=35000;d.tas=Air.tas(250,Air.atmosphere(35000));
 const cruise=Motion.target(f).ias;
 f.missionStep=11;f.mcp.altitude=5000;d.alt=19000;
 const des=Motion.target(f).ias;
 f.fmc.v.desIAS=220;
 check(at(19000)===220,'manual descent');
 delete f.fmc.v.desIAS;
 check(at(dc+300)<plan.descent&&at(dc-300)===plan.descent,'descent crossover');
 result.push({kg,ci,...plan,peak,capHit,...climb,cruise,des,res:d.fuel+d.burn-11287})
 }
 return result
 }""")
 for r in rows:print({k:round(v,3) for k,v in r.items() if k!='res'})
 for r in rows:
    assert abs(r['res'])<1e-5 and r['alt']>11000 and r['burn']>0 and r['red']<r['acc']
 for group in [rows[:3],rows[3:]]:
    assert group[-1]['ias']>group[0]['ias'] and group[-1]['des']>group[0]['des']
    assert group[-1]['cruise']>group[0]['cruise'] and group[-1]['burn']!=group[0]['burn']
 assert any(r['capHit'] for r in rows)
