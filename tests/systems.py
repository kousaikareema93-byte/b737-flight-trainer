"""Training system interlocks and exam log."""
import os

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    page = browser.new_page(viewport=dict(width=1280, height=800))
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(e))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/index.html"))
    page.wait_for_function("!!navigator.serviceWorker.controller")
    read = page.evaluate

    def click(code):
        page.locator(f'[onclick="{code}"]').first.click()
        assert not errors, errors

    def overhead(key):
        page.locator(f"""[onclick^="ovAction('{key}'"]""").first.click()
        assert not errors, errors

    click("go('assign')")
    click("assignCustom()")
    read("chooseMode('exam')")
    click("go('mission')")
    assert page.inner_text("#phaseReason")=="المراجعة غير مكتملة. تحقق من حالة الطائرة واستجابات الطاقم."
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    overhead("gen1")
    overhead("irsL")
    overhead("eng1")
    assert read("f0().examFaults.length===3&&!busPower(f0().sys)")
    assert not page.locator(".coach").count()
    assert read("!examSummary(f0(),missionSteps(f0()))")
    fid = read("S.active")
    page.reload()
    click(f"activate('{fid}')")
    assert read("f0().examFaults.length===3")
    assert read("examSummary({...f0(),completed:true},missionSteps(f0())).includes('GEN 1')")
    read("chooseMode('guided')")
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    for k in ("bat","gpu","hydElecA","packR","LF","RF","apuSelector","apuSelector","apuBleed"):
        overhead(k)
    click("pulse(4)")
    assert read("hydPressure(f0().sys,'A')&&!packActive(f0().sys,'packR')")
    assert read("indications(f0().sys).some(x=>x.includes('R PACK'))")
    assert read("pressReview(f0()).includes('OFP')")
    overhead("isolation")
    assert read("packActive(f0().sys,'packR')")
    # Isolate negative tests from the flight under test.
    assert read("""() => {
      const f=structuredClone(f0()),s=f.sys,m=f.fmc;
      if(busPower({...s,gpu:false,gen1:true,gen2:true,eng1:'off',eng2:'off'}))return false;
      f.missionStep=5;
      m.pos=true;m.v.irsPos=trainingPos(f);
      s.irsAligned=true;
      const ready=i=>!!missionSteps(f)[i][2]();
      if(ready(5))return false;
      Object.assign(s,{closed:true,clearCrew:true,lights:{position:true,beacon:true}});
      if(!ready(5))return false;
      s.bat=false;
      if(ready(5)||!nextTask(f).selector.includes('bat'))return false;
      s.bat=true;f.tq.parkingBrake=false;
      if(ready(5)||!nextTask(f).selector.includes('parkingBrake'))return false;
      f.missionStep=7;f.ped.xpdr='TA/RA';
      s.eng1=s.eng2='run';
      if(ready(7))return false;
      Object.assign(s,{cable:false,gpu:false,gen1:true,gen2:true});
      if(!ready(7))return false;
      s.pumpR=false;
      if(ready(7)||!nextTask(f).selector.includes('RF'))return false;
      s.pumpR=true;s.irsAligned=false;
      return !ready(7)&&nextTask(f).selector.includes('irsL');
    }""")
    assert read("""() => {
      const rect=k=>document.querySelector(`[onclick^="ovAction('${k}'"]`).getBoundingClientRect();
      const a=['hydEngA','hydElecA','hydElecB','hydEngB'].map(rect);
      return a.every((r,i)=>r.y===a[0].y&&(!i||r.left>=a[i-1].right))&&
       rect('bleed1').y===rect('bleed2').y;
    }""")

    if not read("f0().pauseSys"):click("runClock()")
    overhead("eng1")
    for _ in range(2):click("pulse(4)")
    click("startLever(1)")
    assert read("!startUnit(f0().sys,1).lever")
    click("pulse(4)")
    click("startLever(1)")
    click("pulse(4)")
    click("pulse(4)")
    for k in ("gen1" ,"hydEngA","hydElecA","gpu"):
        overhead(k)
    assert read("hydPressure(f0().sys,'A')&&onlineGen(f0().sys,1)")
    read("""() => {
      const f=f0();f.motion=Motion.initial(f);
      Object.assign(f.motion,{time:1,ff1:440,ap:true,at:true});
      f.sys.irsAligned=true;f.fmc.pos=true;
    }""")
    click("startLever(1)")
    assert read("""() => {
      const f=f0(),s=f.sys,d=f.motion;
      return !s.gen1&&!busPower(s)&&!hydPressure(s,'A')&&!f.fmc.pos&&
       !s.irsAligned&&!d.ap&&!d.at&&!d.ff1&&d.time===1;
    }""")
    overhead("apuGen")
    assert read("busPower(f0().sys)&&!f0().sys.irsAligned")
    overhead("apuSelector")
    click("pulse(4)")
    assert read("!busPower(f0().sys)&&!packActive(f0().sys,'packR')")
    page.locator('#jumpPanel').select_option('center')
    page.locator("#systemReadout summary").click()
    assert "R AIR · NONE" in page.locator("#systemReadout").inner_text()
    assert not errors,errors
    browser.close()
    print("Exam persistence, power transfer, feed, IRS, air, hydraulics and paused engine shutdown passed")
