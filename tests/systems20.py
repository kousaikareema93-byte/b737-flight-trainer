"""State transitions, separate channels and persistence, on a real mobile page."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = b.new_page(is_mobile=True, has_touch=True, viewport=dict(width=390, height=844))
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())
    p.set_default_timeout(12000)
    p.goto(os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/"))
    E = p.evaluate
    def tap(code):
        p.locator(f'[onclick="{code}"]:visible').first.tap()
        assert not errors,errors
    tap("go('assign')")
    tap("replay314()")
    p.select_option("#crewLevel","4")
    tap("go('efb')")
    tap("Bag.receive()")
    tap("go('sim')")
    tap("Company.send('cabin')")
    p.fill("#companyReply","VAW314 PAX 145")
    tap("Company.reply()")
    assert "READBACK OK" in p.inner_text("#company")
    tap("Sim.enable()")
    tap("go('mission')")
    E("""()=>{const f=f0(),s=f.sys;
        Object.assign(s,{bat:true,eng1:'run',eng2:'run',gen1:true,gen2:true,hydEngA:true,hydEngB:true,
           pumpL:true,pumpR:true,bleed1:true,bleed2:true,packL:true,packR:true,
           fuelSwitches:{LF:true,RF:true},irsL:'NAV',irsR:'NAV'});
        alignUnits(f,4,trainingPos(f));f.pauseSys=true;saveF(f);render()}""")
    tap("FaultLab.challenge(true)")
    selected=E("f0().drill.key")
    assert E("f0().sys.loss[f0().drill.key]")
    tap("FaultLab.answer('"+('idg2' if selected=='idg1' else 'idg1')+"')")
    assert "راجع المؤشرات" in p.inner_text('#diagnosis')
    tap("FaultLab.finish()")
    assert not E("Object.values(f0().sys.loss).some(Boolean)")
    E("alignUnits(f0(),4,trainingPos(f0()))")
    tap("FaultLab.challenge()")
    tap("FaultLab.answer('"+E("f0().drill.key")+"')")
    assert 'تشخيص صحيح' in p.inner_text('#diagnosis')
    tap("FaultLab.finish()")
    E("alignUnits(f0(),4,trainingPos(f0()))")
    for key,normal in dict(idg1="onlineGen(s,1)",idg2="onlineGen(s,2)",hydA="loads(s).gear",hydB="hydPressure(s,'B')",feedL="fuelFeed(s,1)",feedR="fuelFeed(s,2)",ductL="startAir(s,1)",ductR="startAir(s,2)",packL="packActive(s,'packL')",packR="packActive(s,'packR')",irsR="inertial(s,'R').nav").items():
        state="()=>{const s=f0().sys;return "+normal+"}"
        assert E(state),key
        tap(f"FaultLab.set('{key}')")
        assert not E(state),key
        if key=='idg1':assert E("grid(f0().sys).ac[0]==='IDG 2'&&f0().sys.gen1")
        tap(f"FaultLab.set('{key}')")
        assert E(state)==(key!='irsR'),key
    tap("FaultLab.set('leak')")
    assert E("""()=>{
      const f=structuredClone(f0()),s=f.sys,d=f.motion;
      Object.assign(d,{air:true,time:10,alt:20000,tas:230,gs:230,speed:180,cabin:{alt:6000}});
      s.fltAlt=35000;
      cabinTick(f,10);
      if(d.cabin.alt<=7000)return false;
      const p=z=>Air.polar(60000,1,200,0,5,0,z).drag;
      if(!(p(0)<p(.5)&&p(.5)<p(1)))return false;
      const expected=.5*(200*1852/3600)**2*79015*9.80665*3.16e-5*79015**(-.215);
      if(Math.abs(p(1)-p(0)-expected)>.01)return false;
      if(!Motion.select(f,'LVL CHG'))return false;
      s.loss={};d.air=false;d.gs=0;alignUnits(f,4,trainingPos(f));d.air=true;d.gs=230;
      Object.assign(d,{ap:true,at:true,channel:'A'});Object.assign(f.mcp,{altitude:24000,ias:180});
      if(Motion.select(f,'LVL CHG'))return false;
      Motion.tick(f,.1);
      if(d.vert!=='LVL CHG'||d.pitch<=0||!motionPFD(f).includes('SIM THR'))return false;
      d.at=false;Motion.sync(f);
      if(d.vert!=='PITCH'||!Motion.select(f,'APP'))return false;
      Object.assign(d,{alt:Air.end(f).elev+3170,along:f.nm-10,cross:0,heading:d.course});
      s.ilsExercise=true;
      if(Motion.select(f,'APP')||guidance(f).armed.length!==2)return false;
      Motion.tick(f,.1);
      if(d.lat!=='LOC'||d.vert!=='G/S')return false;
      s.ilsExercise=false;Motion.sync(f);
      return !d.app&&d.lat==='ROLL'&&d.vert==='PITCH'&&!guidance(f).armed.length;
    }""")
    assert not errors,errors
    print("Cabin readback, twelve system failures, gear drag, LVL CHG command and reversion passed")
    b.close()
    server.shutdown()
