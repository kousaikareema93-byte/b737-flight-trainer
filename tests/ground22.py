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
    E("go('assign');replay314();Sim.enable();go('sim')")
    assert E("""()=>{
      const f=f0(),s=f.sys,d=f.motion;
      Object.assign(s,{cable:false,eng1:'run',eng2:'run',gen1:true,gen2:true,bat:true,hydEngA:true,hydEngB:true,pumpL:true,pumpR:true,fuelSwitches:{LF:true,RF:true}});
      Object.assign(f.tq,{parkingBrake:false,thrust1:100,thrust2:100});
      f.fmc.v.rwy=f.plan.departure;
      f.missionStep=7;d.radio=2;
      Motion.tick(f,.1);
      if(d.gs||d.time||!d.groundStop)return false;
      d.radio=3;
      for(let n=0;n<150;n++){Motion.tick(f,.1);if(d.groundStop)break}
      if(d.groundStop!=='TAXI SPEED'||d.gs>21||d.air||d.along!==0)return false;
      // Very weak braking cannot mask acceleration. Strong braking permits recovery.
      const probe=structuredClone(f),test=probe.motion;
      test.gs=20.5;test.toeL=test.toeR=1;
      const count=test.errors;
      Motion.tick(probe,.1);
      if(test.gs<=20.5||test.groundStop!=='TAXI SPEED'||test.errors!==count||!Motion.warnings(probe).includes('TAXI SPEED'))return false;
      test.toeL=test.toeR=100;
      probe.tq.thrust1=probe.tq.thrust2=0;
      for(let n=0;n<80&&test.gs>0;n++){
        const prev=test.gs;
        Motion.tick(probe,.1);
        if(test.gs>=prev||test.groundStop)return false;
      }
      if(test.gs||test.speedEvent||Motion.warnings(probe).includes('TAXI SPEED'))return false;
      test.toeL=0;test.toeR=90;test.gs=11;
      if(Motion.taxiLimit(test)!==10||!Motion.warnings(probe).includes('TAXI SPEED'))return false;
      const heading=test.heading;
      Motion.tick(probe,.1);
      if(test.heading<=heading||test.gs>=11||test.groundStop)return false;
      test.toeL=90;test.toeR=0;
      const after=test.heading;
      Motion.tick(probe,.1);
      if(test.heading>=after)return false;
      d.taxiAlong=.09999;d.gs=5;
      Motion.tick(f,.1);
      if(!d.taxiViolation||d.gs!==0||d.atHold||Sim.gate(f,7))return false;
      Object.assign(f.tq,{parkingBrake:true,thrust1:0,thrust2:0});
      if(nextTask(f).label!=='RESET ALPHA'||!Sim.atc(f).includes('CLEARANCE CANCELLED'))return false;
      const prior=JSON.stringify([d.time,d.fuel,d.dr,f.fmc,f.sys.units]);
      Object.assign(d,{pendingCall:{index:2},draft:"STALE",issue:"STALE",awaitingTower:true,toeL:23,toeR:17});
      Object.assign(f.checks,{confirmed_7:true,confirmed_8:true,review_7_0:true,review_8_1:true});
      retryTaxi();
      if(prior!==JSON.stringify([d.time,d.fuel,d.dr,f.fmc,f.sys.units])||!f.tq.parkingBrake||d.toeL!==23||d.toeR!==17||
          d.pendingCall||d.draft||d.issue||d.awaitingTower||f.checks.confirmed_7||f.checks.confirmed_8||f.checks.review_7_0||f.checks.review_8_1)return false;
      d.toeL=d.toeR=0;
      return !d.taxiViolation&&d.radio===2&&d.taxi===0
    }""")
    E("()=>{const f=f0();f.sys.eng1=f.sys.eng2='run';f.sys.gen1=f.sys.gen2=true;f.ped.com1=Sim.assignment(f).frequency;f.ped.squawk=Sim.assignment(f).code;render()}")
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]').first.tap()
    tap('Sim.readback()')
    # A response matching the words alone must not acknowledge a stale transmission.
    for change in ["station='Tower'", "frequency='118.000'", "callsign='VAW999'", "index=3"]:
        E("f0().motion.pendingCall."+change)
        p.fill('#reply','Taxi via Alpha hold short runway 12L VAW314')
        tap('Sim.readback()')
        assert E("f0().motion.radio===2&&!f0().motion.requested")
        assert 'تغيرت' in p.inner_text('#radioBox')
        tap('Sim.readback()')
    for reply in ['12L','VAW314 12L','Taxi via Alpha hold short runway 12R VAW314']:
        p.fill('#reply',reply)
        tap('Sim.readback()')
        assert E("f0().motion.radio===2")
        assert p.input_value('#reply')==reply
    p.fill('#reply','taxi via alfa, hold short of runwy one two left, vaw three one four')
    tap('Sim.readback()')
    assert E('f0().motion.radio===3')
    assert 'Taxi via Alpha' in p.inner_text('#radioBox')
    assert 'ACK' in p.inner_text('#radioBox')
    assert 'TAXI' not in E("groundReasons(f0()).join(' ')")
    assert E("""()=>{
      const g=structuredClone(f0()),d=g.motion;
      d.clearanceHistory[0].callsign='VAW000';
      if(!Sim.runwayIssue(g))return false;
      d.clearanceHistory[0].index=1;
      if(Sim.clearance(g)||!Sim.runwayIssue(g))return false;
      delete d.clearanceHistory;
      return Sim.clearance(g)?.legacy&&!Sim.runwayIssue(g)
    }""")
    # Fixture revision only. Re-clear through the rendered Ground channel.
    E("f0().plan.departure='30R';render()")
    assert E("staleTaxiAxis(f0())&&requiresGroundReset(f0())&&!!Sim.runwayIssue(f0())")
    assert "CLEARANCE CANCELLED" in p.inner_text("#radioBox")
    # Isolate stale clearance from the independent physical axis interlock.
    E("f0().motion.heading=f0().motion.course=Air.end(f0(),false).heading;render()")
    assert "CHECK RWY" in p.inner_text("#radioBox")
    assert E("!Sim.gate(f0(),7)&&groundReasons(f0()).some(x=>x.includes('CDU'))")
    E("f0().fmc.v.rwy='30R';render()")
    assert E("Motion.tick(f0(),.1);f0().motion.groundStop==='RUNWAY CLEARANCE'")
    tap("Sim.renew()")
    assert E("f0().motion.radio===2")
    tap("Sim.readback()")
    for runway in ["12L","30R"]:
        p.fill("#reply","Taxi via Alpha hold short runway "+runway+" VAW314")
        tap("Sim.readback()")
        assert E("f0().motion.radio")== (2 if runway=="12L" else 3)
    assert E("!Sim.runwayIssue(f0())&&f0().motion.clearanceHistory.length===2")
    print("Stale runway, blocked motion, reissue and rejection passed")
    def slide(k,value):
        p.locator('[data-axis='+k+']').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))}",value)
    slide('both',10)
    assert E('f0().tq.thrust1===10&&f0().tq.thrust2===10')
    slide('toes',65)
    slide('toeL',25)
    assert E("f0().motion.toeL===25&&f0().motion.toeR===65")
    slide('tiller',90)
    p.locator('[data-axis=tiller]').dispatch_event('pointerup')
    assert E("f0().motion.tiller===0")
    E("()=>{const f=f0();f.missionStep=8;f.motion.radio=4;const d=f.motion;d.alphaStop=true;d.taxi=(Motion.alpha(d).start+Motion.alpha(d).end)/3704;d.atHold=true;d.gs=0;render()}")
    tap('Sim.start()')
    assert E("!Sim.running(f0())&&!f0().motion.air&&nextTask(f0()).selector==='#departure'")
    # Isolate a Tower runway mismatch after the hold exercise.
    E("""()=>{
      const f=f0(),d=f.motion;
      d.clearanceHistory.push({index:3,station:'Tower',text:'Runway 12L, cleared for takeoff'});
      d.gs=0;f.tq.parkingBrake=true;
      const runway=structuredClone(f);
      runway.motion.taxiViolation=true;
      runway.motion.rollStop='SIM RUNWAY LIMIT';
      runway.tq.thrust1=50;
      if(nextTask(runway).label!=='BOTH THRUST → 0%'||!readinessView(runway).includes('Taxi · BLOCKED'))throw Error('Recovery priority');
      runway.tq.thrust1=runway.tq.thrust2=0;runway.tq.parkingBrake=false;
      if(nextTask(runway).label!=='PARK BRAKE → SET')throw Error('Brake priority');
      render()
    }""")
    assert "CHECK RWY" in p.inner_text('#radioBox')
    assert E("Motion.tick(f0(),.1);f0().motion.rollStop==='RUNWAY CLEARANCE'&&!f0().motion.rollVerified")
    E("f0().motion.runwayMetres=80;render()")
    assert "CLEARANCE CANCELLED" in p.inner_text('#radioBox')
    assert not p.locator('[onclick="Sim.renew()"]').count()
    assert p.locator('#retryTaxi').is_visible()
    assert E("Sim.renew();f0().motion.radio===4")
    E("f0().motion.runwayMetres=0;render()")
    tap('Sim.renew()')
    assert E("f0().motion.radio===3&&!f0().motion.rollStop&&f0().motion.atHold")
    assert "Tower" in p.inner_text('#radioBox')
    assert E("!Sim.clearance(f0())&&!Sim.runwayIssue(f0())&&f0().motion.clearanceHistory.length===3")
    E("f0().ped.com1=Sim.assignment(f0()).frequency;render()")
    tap('Sim.readback()')
    p.fill('#reply','Runway 30R cleared for takeoff VAW314')
    tap('Sim.readback()')
    assert E("f0().motion.radio===4&&!Sim.runwayIssue(f0())&&Sim.clearance(f0()).station==='Tower'&&!f0().motion.awaitingTower")
    for width,height in [(320,720),(720,320),(844,390)]:
        p.set_viewport_size(dict(width=width,height=height))
        panel=p.locator('#groundMap')
        panel.scroll_into_view_if_needed()
        assert 'SIM RWY' in panel.inner_text()
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1'),width
    print('Roll panel widths and recovery priorities passed')
    print('Stale Tower clearance blocked, reacquisition at hold passed')
    assert not errors,errors
    print('Taxi clearance, overspeed, protected hold, incomplete readbacks, axes and blocked takeoff passed')
    b.close()
    server.shutdown()
