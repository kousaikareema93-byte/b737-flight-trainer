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
      d.taxiAlong=.09999;d.gs=5;
      Motion.tick(f,.1);
      if(!d.taxiViolation||d.gs!==0||d.atHold||Sim.gate(f,7))return false;
      Object.assign(f.tq,{parkingBrake:true,thrust1:0,thrust2:0});
      retryTaxi();
      return !d.taxiViolation&&d.radio===2&&d.taxi===0
    }""")
    E("()=>{const f=f0();f.sys.eng1=f.sys.eng2='run';f.sys.gen1=f.sys.gen2=true;f.ped.com1=Sim.assignment(f).frequency;f.ped.squawk=Sim.assignment(f).code;render()}")
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]').first.tap()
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
    E("()=>{const f=f0();f.missionStep=8;f.motion.radio=4;f.motion.atHold=true;render()}")
    tap('Sim.start()')
    assert E("!Sim.running(f0())&&!f0().motion.air&&nextTask(f0()).selector==='#departure'")
    assert not errors,errors
    print('Taxi clearance, overspeed, protected hold, incomplete readbacks, axes and blocked takeoff passed')
    b.close()
    server.shutdown()
