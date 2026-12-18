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

    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]').first.tap()
        assert not errors, errors

    def ov(k):
        p.locator(f"""[onclick^="ovAction('{k}'"]""").first.tap()
        assert not errors, errors

    def resume():
        fid = E("f0().id")
        p.reload()
        tap(f"activate('{fid}')")
        tap("go('cockpit')")
        tap("FlightDeck.open('all')")

    for cmd in ["go('assign')","assignCustom()","Sim.enable()","go('cockpit')","FlightDeck.open('all')"]:
        tap(cmd)
    for k in ("bat","gpu","irsL","irsL","irsR","irsR"):
        ov(k)
    tap("runClock()")
    # Exercise POS INIT with the CDU keys and training GPS copy.
    tap("go('cdu')")
    tap("cduKey('PAGE:INDEX')")
    tap("cduLsk('2L')")
    for char in E("f0().dep"):
        tap(f"cduKey('{char}')")
    for cmd in ["cduLsk('2L')","cduKey('NEXT')","cduLsk('4L')","cduKey('PREV')","cduLsk('4R')","pulse(1)"]:
        tap(cmd)
    assert E("f0().sys.units.L.progress===1 && !f0().fmc.pos")
    resume()
    assert E("f0().sys.units.R.progress===1")
    def reenter():
        for command in ["go('cdu')","cduKey('PAGE:INDEX')","cduLsk('2L')","cduKey('NEXT')","cduLsk('4L')","cduKey('PREV')","cduLsk('4R')","pulse(1)","go('cockpit')","FlightDeck.open('all')"]:
            tap(command)
    def outage(aligned):
        ov("gpu")
        assert E("inertial(f0().sys,'R').power==='DC'")
        assert E("f0().sys.irsAligned")==aligned
        ov("bat")
        assert E("!f0().sys.irsAligned && ['L','R'].every(k=>!f0().sys.units[k].position&&!f0().sys.units[k].fault)")
        ov("bat");ov("gpu")
        assert E("!f0().fmc.pos && !!f0().fmc.v.irsPos")
        reenter()
        assert E("f0().sys.units.R.progress===1")
    outage(False)
    tap("pulse(4)")
    outage(True)
    print("AC loss with battery, total outage during and after alignment and manual re-entry passed")
    tap("runClock()")
    p.wait_for_function("f0().sys.irsAligned&&!clockId")
    assert E("f0().motion.time===0")
    p.locator("[data-irs=R] summary").first.tap()
    tap("unitFault('R')")
    assert E("inertial(f0().sys,'L').nav&&!inertial(f0().sys,'R').nav")
    p.locator("#jumpPanel").select_option("officer")
    assert "IRS DATA UNAVAILABLE" in p.locator("#nd").inner_text()
    tap("unitFault('R')")
    assert not E("inertial(f0().sys,'R').nav")
    p.locator("#jumpPanel").select_option("all")
    tap("runClock()")
    for k in ("LF","apuSelector","apuSelector","apuBleed"):
        ov(k)
    tap("pulse(4)")
    ov("eng1")
    tap("pulse(1)")
    resume()
    assert E("startUnit(f0().sys,1).step===1&&!startUnit(f0().sys,1).lever")
    tap("startLever(1)")
    assert E("!startUnit(f0().sys,1).lever")
    tap("Sim.start()")
    p.wait_for_function("engineData(f0(),1).n2>=25")
    tap("Sim.start()")
    assert E("f0().pauseSys&&!Sim.running(f0())&&f0().motion.time===0")
    frozen=E("f0().sysTime")
    p.wait_for_timeout(1200)
    assert frozen==E("f0().sysTime")
    tap("startLever(1)")
    tap("pulse(4)")
    assert E("f0().sys.eng1==='run'")
    # Isolate simulated in-flight conditions on a copy.
    assert E("""() => {
      const f=structuredClone(f0()),s=f.sys,d=f.motion;
      Object.assign(s,{hydEngA:true,hydElecB:true});
      alignUnits(f,4,trainingPos(f));
      Object.assign(d,{air:true,time:100,alt:10000});
      if(Motion.select(f,'CMD B')||guidance(f).cmd!=='B')return false;
      s.hyd={A:{empty:true}};Motion.sync(f);
      if(!d.ap||fcc(s,'A')||!fcc(s,'B'))return false;
      s.hyd.B={hot:true};Motion.sync(f);
      if(d.ap||!Motion.select(f,'CMD'))return false;
      const legacy=structuredClone(f);
      delete legacy.sys.units;delete legacy.sys.starts;
      migrateSystems(legacy);
      return legacy.sys.units.R.progress===4&&legacy.sys.starts[1].lever&&
        !validSystems({units:{R:{progress:7}}});
    }""")
    assert E("""() => {
      const old=structuredClone(f0());
      old.id='legacy17';
      old.sys.irsAligned=true;old.fmc.pos=true;
      delete old.sys.units;delete old.sys.starts;
      mergeImport(old);
      const x=S.flights.legacy17;
      return x.sys.starts[1].lever&&x.sys.units.L.progress===4&&x.fmc.pos;
    }""")
    assert not errors, errors
    print("Alignment and starter resume, IRS display isolation, FCC B, hydraulic failure and migration passed")
    b.close()
server.shutdown()
