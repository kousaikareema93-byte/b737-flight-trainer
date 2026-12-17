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
    import json

    def tap(code):
        p.locator(f'[onclick="{code}"]:visible').first.tap()
        assert not errors,errors
    tap("go('assign')")
    tap("replay314()")
    for n in (1,2,0,3,4):
        p.select_option("#crewLevel",str(n))
        assert p.locator("#crewLevel").input_value()==str(n)
        assert p.locator(".coach").count()==(0 if n==3 else 2 if n in (1,2,4) else 1)
    tap("go('mission')")
    p.get_by_text("قراءة البنود صوتياً",exact=True).tap()
    assert 'Audio' in p.locator("small[role=alert]").inner_text()
    tap("Practice.answer(0,true)")
    assert "راجع السبب" in p.inner_text('[role=status]')
    tap("Practice.answer(0,false)")
    assert "صحيح" in p.inner_text('[role=status]')
    assert E("!f0().missionStep&&!f0().packet.received")
    tap("go('efb')")
    tap("Bag.receive()")
    tap("Bag.open('HOME')")
    tap("Bag.open('OFP')")
    p.locator("details:has(#navlogFile) summary").tap()
    data=dict(params=dict(units='lbs'),weights=dict(est_tow=135000),origin=dict(icao_code='OMDB',plan_rwy='99X'),destination=dict(icao_code='OSDI'),navlog=dict(fix=[
        dict(ident='TESTA',pos_lat=1,pos_long=179,distance=1),
        dict(ident='TESTB',pos_lat=2,pos_long=-179,distance=20)]))
    p.locator("#navlogFile").set_input_files(dict(name="fixture.json",mimeType="application/json",buffer=json.dumps(data).encode()))
    p.locator("svg[aria-label='Imported route sketch']").wait_for(state="attached")
    assert 'CHECK' in p.inner_text('#briefCompare')
    assert 'UNITS' in p.inner_text('#briefCompare')
    assert not E("f0().fmc.rte")
    tap("go('sim')")
    tap("Company.send('dispatch')")
    p.fill("#companyReply","VAW314 REV 0 BLOCK 1")
    tap("Company.reply()")
    assert "REV" in p.inner_text("#company") and p.input_value("#companyReply")=="VAW314 REV 0 BLOCK 1"
    import re
    block=re.search(r'block (\d+)',p.inner_text('#company'))[1]
    p.fill("#companyReply",f"REV 1 BLOCK {block} KG VAW314")
    tap("Company.reply()")
    assert "READBACK OK" in p.inner_text("#company")
    tap("Company.send('ground')")
    p.fill("#companyReply","VAW314 BRAKE SET")
    tap("Company.reply()")
    assert "READBACK OK" in p.inner_text("#company")
    tap("Sim.enable()")
    tap("go('cockpit')")
    p.select_option("#jumpPanel","forward")
    p.locator("[onclick^=\"ovAction('bat'\"]").first.tap()
    tap("Crew.set('ice1')")
    assert "NO SUPPLY" in p.inner_text("[data-alerts]")
    p.select_option("#jumpPanel","pedestal")
    tap("Crew.set('fireTest')")
    assert "FIRE WARN" in p.inner_text(".fireUnit output")
    tap("Crew.set('fireTest')")
    tap("Crew.set('fireSim')")
    assert "ENG 2 FIRE" in p.inner_text(".fireUnit output")
    tap("Crew.set('fireSim')")
    p.select_option("#jumpPanel","center")
    tap("Crew.selectGear('UP')")
    assert p.locator(".gearUnit [aria-pressed=true]").inner_text()=="DOWN"
    p.set_viewport_size(dict(width=844,height=390))
    p.select_option("#jumpPanel","mcp")
    tap("Crew.set('ilsExercise')")
    print('Mobile UI, levels, readbacks, route sketch, gear lock, fire and ice passed')
    # Isolated fixtures start here. No edits to the trainee flight.
    assert E("""()=>{
      const f=structuredClone(f0()),s=f.sys,d=f.motion;
      Object.assign(s,{gpu:true,hydElecA:true,irsAligned:true});
      Object.assign(d,{air:true,gearSel:'UP',along:f.nm-10,alt:Air.end(f).elev+3184,cross:0});
      Crew.tick(f,3);
      if(Crew.gear(f)!==.5)return false;
      s.hyd={A:{empty:true}};Crew.tick(f,5);
      if(Crew.gear(f)!==.5)return false;
      const x=Crew.deviations(f);
      if(!x||Math.abs(x.gs)>.01||x.loc!==0)return false;
      d.cross=1;d.alt+=500;
      const y=Crew.deviations(f);
      if(y.gs<=0||y.loc<=0)return false;
      s.irsAligned=false;return !Crew.deviations(f);
    }""")
    assert E("""()=>{
      const f=structuredClone(f0()),s=f.sys,d=f.motion;
      Object.assign(s,{gpu:true,hydElecA:true,irsAligned:true,eng1:"run"});
      Object.assign(d,{time:1,air:true,lat:"HDG SEL",alt:4000,tas:210,speed:180,gs:210,heading:0});
      Object.assign(f.mcp,{fdL:true,fdR:false,heading:40});
      Motion.tick(f,.1);
      if(!d.director||d.director.bank<=0||d.bank!==0||d.ap||!Crew.bars(f,"L").includes("#ff59f8")||Crew.bars(f,"R").includes("#ff59f8"))throw Error("fixture "+JSON.stringify([d.director,d.bank,Crew.alertState(f),Motion.valid(f)]));
      if(Crew.alertState(f).some(a=>a.includes('ANTI-ICE')))throw Error("fixture "+JSON.stringify([d.director,d.bank,Crew.alertState(f),Motion.valid(f)]));
      s.gpu=false;
      if(!Crew.alertState(f).some(a=>a.includes('ANTI-ICE')))throw Error("fixture "+JSON.stringify([d.director,d.bank,Crew.alertState(f),Motion.valid(f)]));
      delete d.flapActual;
      if(!Motion.valid(f))throw Error("fixture "+JSON.stringify([d.director,d.bank,Crew.alertState(f),Motion.valid(f)]));
      d.gearTravel=1.5;return !Motion.valid(f);
    }""")
    assert not errors, errors
    print("FD advisory isolation, anti-ice dependency and gear validation passed")
    print("Hydraulic loss and synthetic LOC/GS geometry passed")
    b.close()
    server.shutdown()
