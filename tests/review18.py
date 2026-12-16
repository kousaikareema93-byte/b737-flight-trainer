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
    def upload(key,obj):
        p.locator('#'+key).set_input_files(dict(name='test.json',mimeType='application/json',buffer=json.dumps(obj).encode()))
    E("go('assign');replay314();go('efb');Bag.receive();Bag.open('EDIT')")
    old=E("f0().loadsheet.tow")
    p.fill("#revPax","142")
    E("Bag.revise()")
    assert E("f0().packet.rev===2&&f0().pax===142") and E("f0().loadsheet.tow")!=old
    E("Bag.open('OFP')")
    upload("navlogFile",dict(origin=dict(icao_code="OMDB"),destination=dict(icao_code="OSDI"),navlog=dict(fix=[dict(ident="TEST",distance="42"),dict(ident="TEST2",distance=11)])))
    p.wait_for_function("f0().referencePlan?.rows[1][2]===53")
    E("""()=>{Bag.open('TO');const f=f0();f.efb={inputs:{rwyDes:f.plan.departure,rwyLen:String(Air.runwayLength(f)),cond:'DRY',tow:String(f.loadsheet.tow),wdir:'90',wspd:'10',oat:'20',qnh:'1013',flaps:'5',packs:'ON',aice:'OFF',thrust:'TO'}};efbCalculate()}""")
    r=E("perfTemplate(f0())")
    r.update(source="Synthetic test fixture",v1=120,vr=125,v2=130,required=2100,tora=3000,toda=3100,asda=3000)
    assert E("r=>perfValid(f0(),r)",r), E("[f0().efb,f0().loadsheet.ok]")
    for patch in [dict(vr=110),dict(required=4000),dict(revision=1),dict(source=""),dict(inputs=dict(r["inputs"],rwyDes="99Z"))]:
        assert not E("r=>perfValid(f0(),r)",{**r,**patch})
    upload("perfFile",r)
    p.wait_for_function("!!f0().efb.external")
    E("efbAcceptPerf()")
    assert E("efbAccepted(f0())"),E("UI.msg")
    assert E("""()=>{
       const f=structuredClone(f0());
       f.efb.result.headwind=999;restoreRelease(f);
       if(!efbAccepted(f)||+f.efb.result.headwind===999)return false;
       f.efb.external.v2=1;restoreRelease(f);
       return !f.efb.external&&!f.efbDone&&!efbAccepted(f);
    }""")
    E("efbSet('flaps','10')")
    assert not E("efbAccepted(f0())")
    print("Load revision, navlog and external performance passed")
    E("""()=>{go('cockpit');FlightDeck.open('all');const f=f0();f.pauseSys=true;
    for(const k of ['bat','gpu','apuBleed'])ovAction(k);apuSelect(f,'ON');apuSelect(f,'START');overheadSelect('LF','ON');overheadSelect('RF','ON');pulse(4);isolationSelect('AUTO')}""")
    assert E("startAir(f0().sys,2)&&fuelFeed(f0().sys,2)"),E("f0().sys")
    assert E("""()=>{const s=structuredClone(f0().sys);s.pumpR=false;if(fuelFeed(s,2))return false;
    s.xfeed=true;if(!fuelFeed(s,2))return false;
    s.packL=s.packR=s.bleed1=s.bleed2=true;return !airPath(s).open}""")
    for fault in ['STARTER FAILURE','INSUFFICIENT AIR','FUEL FAILURE','HOT START','NO LIGHT-OFF','OIL PRESSURE','HUNG START']:
        assert E("""fault=>{const f=structuredClone(f0()),s=f.sys;s.startFault={2:fault};
        starter(s,2);advanceStarts(f,4);if(startUnit(s,2).starter)leverAction(f,2);
        advanceStarts(f,4);const d=engineData(f,2);return d.error===fault&&!d.run&&d.ff===0}""",fault),fault
    E("ovAction('eng2');pulse(4);startLever(2);FlightDeck.open('center')")
    assert E("engineData(f0(),2).phase==='FUEL INTRO'")
    E("rateClock(4)")
    p.wait_for_function("engineData(f0(),2).phase==='RUN'")
    assert E("engineData(f0(),2).valve==='CUTOUT'&&fuelNow(f0())<f0().ofp.block")
    E("runClock()")
    E("FlightDeck.open('forward');FlightDeck.zoom(2);FlightDeck.open('center');FlightDeck.open('forward')")
    assert E("document.querySelector('#ratio').textContent.startsWith('150%')")
    E("go('menu')")
    p.locator('details:has(#audioMode) summary').click()
    p.get_by_text("Day / Night",exact=True).click()
    assert E("document.body.classList.contains('night')")
    p.click("#audioMode")
    assert p.get_attribute("#audioMode","aria-pressed")=="true"
    E("rateClock(1)")
    p.locator("details:has(#audioMode) summary").click()
    p.wait_for_timeout(500)
    p.click("#audioMode")
    assert p.get_attribute("#audioMode","aria-pressed")=="false"
    assert E("""()=>{const f=structuredClone(f0()),s=f.sys;f.motion={air:true,alt:25000,cabin:{alt:5000}};
      Object.assign(s,{packL:true,fltAlt:35000,landAlt:2020});
      cabinTick(f,1);return f.motion.cabin.diff>0&&Number.isFinite(f.motion.cabin.rate)}""")
    assert not errors,errors
    print("Crossfeed, AUTO isolation, seven fault injections, clock and consumption passed")
    b.close()
    server.shutdown()
