"""Exercise cold start, dispatch changes, reference winds and independent saved flights."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import os
from pathlib import Path

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = browser.new_page(is_mobile=True, has_touch=True, viewport={"width":360,"height":800})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(12000)
    url = os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/index.html")
    assert p.goto(url).body() == Path("index.html").read_bytes()
    E = p.evaluate

    def tap(code):
        p.locator(f'[onclick="{code}"]').first.tap()

    tap("go('assign')")
    assert p.locator("#distance").input_value() == ""
    tap("assignCustom()")
    first = E("f0()")
    assert first["nm"] == 1099 and first["plan"]["source"] == "geometry"
    assert E("""() => {
      let f=f0(),s=f.sys,p=f.ped;
      return !busPower(s)&&s.irsL==='OFF'&&s.irsR==='OFF'&&!s.apuRun&&!s.apuBleed&&
       !s.hydElecA&&!s.hydElecB&&!s.packL&&!s.packR&&s.pressMode==='AUTO'&&
       !Object.values(s.fuelSwitches).some(Boolean)&&s.eng1==='off'&&s.eng2==='off'&&
       f.tq.parkingBrake&&!Object.keys(f.fmc.v).length&&!Object.values(f.efb.inputs).some(Boolean)&&
       !p.squawk&&p.com1==='118.000'&&p.com2==='118.050'&&p.com1Standby==='118.025'&&p.com2Standby==='118.075'&&p.xpdr==='STBY';
    }""")
    comparison = E("""() => {
      const f=structuredClone(f0());
      Object.assign(f,{nm:1000,pax:145,cargo:1000,alternate:'OTHH'});
      Object.assign(f.plan,{source:'entered',departure:'12R',arrival:'05R'});
      const trip=calculated(f).ofp.trip;
      const idle=Air.flow(1,f),rated=Air.flow(117000,f);
      if(Air.flow(0,f)!==0||!(idle>0&&idle<rated&&rated>3700&&rated<3900))throw Error('flow');
      f.plan.version=2;
      return [calculated(f).ofp.trip,trip];
    }""")
    assert comparison[0] < comparison[1]
    print("1000 NM 145 pax 1000 kg cargo OTHH alternate, previous / current",comparison)
    tap("Sim.enable()")
    tap("Sim.start()")
    p.wait_for_timeout(450)
    d = E("f0().motion")
    assert d["time"] == d["gs"] == d["along"] == d["cross"] == 0
    assert d["heading"] == 121 and abs(d["tas"]-10)<.001 and 8.56<d["speed"]<8.58
    print("Parked",d["heading"],d["speed"],d["tas"],d["gs"],first["ofp"]["fuel"])
    assert E("""() => {
      const f=structuredClone(f0()),d=f.motion;
      for(const [angle,ias] of [[0,20],[90,0],[180,0],[270,0]]){
       f.plan.direction=(d.heading+angle)%360;f.plan.wind=20;Motion.sync(f);
       if(Math.abs(d.speed-ias)>.02||Math.abs(d.tas-20)>.01||d.gs)return false;
      }
      for(let i=0;i<200;i++)Motion.tick(f,.1);
      return !d.along&&!d.cross&&!d.gs&&!d.burn;
    }""")
    E("pedSet('com1Standby','123.012');pedSet('squawk','8888');missionAdvance()")
    assert E("f0().ped.com1Standby==='118.025'&&!f0().ped.squawk&&!f0().missionStep")
    E("Bag.receive();Bag.open('EDIT')")
    alt = E("altChoices(f0()).at(-1)")
    p.locator("#bagAlt").select_option(alt)
    tap("Bag.revise()")
    assert E("f0().ofp.alt") == alt and E("f0().ofp.block") != first["ofp"]["block"]
    assert E("""() => {
      let f=f0(),l=f.loadsheet,b=f.ofp.fuel;
      return validDerived(f)&&b.land===b.fr+b.alt+b.cont+b.extra&&
        l.ramp===l.zfw+b.block&&l.tow===l.ramp-b.taxi&&l.ldw===l.tow-b.trip&&
        f.motion.fuel===b.block&&!f.efbDone&&!f.fmc.perf;
    }""")
    assert E("""() => {
      const f=structuredClone(f0());f.cargo=30000;f.disp.extra=30000;
      computeOFP(f);
      return !f.loadsheet.ok&&f.loadsheet.violations.length===4;
    }""")
    assert E("""() => {
      const f=f0(),i={...efbInputs(f),tow:String(f.loadsheet.tow+1)};
      return efbValidate(f,i).some(e=>e.includes('Load Sheet')||e.includes('خارج نطاق'));
    }""")
    # Freeze the independent systems clock before capturing the exact save.
    E("if(!f0().pauseSys)runClock()")
    assert E("f0().pauseSys&&!clockId")
    saved = E("f0()")
    E("go('assign')")
    p.locator("#scenario summary").tap()
    p.locator("#via").fill("XXXX")
    tap("assignCustom()")
    if not p.locator("#via").is_visible():p.locator("#scenario summary").tap()
    assert E("Object.keys(S.flights).length") == 1
    p.locator("#via").fill("othh")
    tap("assignCustom()")
    assert E("f0().nm===altDistance('OMDB','OTHH',true)+altDistance('OTHH','OSDI',true)")
    assert E("f0().id") != saved["id"]
    p.reload()
    tap("activate('" + saved["id"] + "')")
    assert E("f0()") == saved and E("Object.keys(S.flights).length") == 2
    assert not errors, errors
    print("Cold, wind, manual tuning, route, alternate, limits, independent saves passed")
    browser.close()
server.shutdown()
