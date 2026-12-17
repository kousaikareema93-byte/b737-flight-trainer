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
    E("""()=>{const f=f0(),s=f.sys,d=f.motion;
       Object.assign(s,{bat:true,gpu:true,apuRun:true,apuGen:true});
       f.missionStep=6;d.radio=1;f.ped.com1=Sim.assignment(f).frequency;f.ped.squawk=Sim.assignment(f).code;render()
    }""")
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]').first.tap()
        assert not errors,errors
    tap("Tug.act('request')")
    tap("Sim.readback()")
    assert not E("f0().motion.requested")
    p.fill('#pushReply','Pushback approved, VAW314')
    tap("Tug.act('read')")
    tap("Tug.act('move')")
    assert E("f0().motion.tug.state==='attached'")
    E("cockpitAct('gpu')")
    tap("go('cockpit')")
    tap("FlightDeck.open('all')")
    for key in "doors position beacon crew remove clear".split():tap(f"rampAct('{key}')")
    tap("go('sim')")
    tap("tqSet('parkingBrake')")
    tap("Tug.act('move')")
    tap("Tug.act('pause')")
    E('pulse(10)')
    before=E('[f0().motion.tug.m,f0().motion.fuel]')
    p.wait_for_timeout(1250)
    assert E('[f0().motion.tug.m,f0().motion.fuel]')==before
    E("pulse(20)")
    assert E("f0().motion.tug.state==='stopped'&&!f0().motion.along")
    tap("Tug.act('disconnect')")
    assert E("f0().motion.tug.state==='stopped'")
    tap("tqSet('parkingBrake')")
    tap("Tug.act('disconnect')")
    assert E("f0().motion.tug.state==='clear'")
    tap("Sim.readback()")
    assert E("f0().motion.requested")
    print('Tug clearance, power, brake interlock, pause and disconnect passed')
    b.close()
    server.shutdown()
