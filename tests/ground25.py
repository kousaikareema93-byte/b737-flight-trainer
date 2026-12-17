"""Seed the ATC phase, then use mobile controls for GPU, air, tug and engine."""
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
    p.set_default_timeout(3000)
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    def ov(k):
        p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
    def deck():
        E("go('cockpit');FlightDeck.open('all')")
    for during in (True,False):
        E("go('assign');replay314();Sim.enable();go('sim')")
        E("""()=>{const f=f0(),d=f.motion;f.pauseSys=true;
          f.missionStep=6;d.radio=1;f.ped.com1=Sim.assignment(f).frequency;f.ped.squawk=Sim.assignment(f).code;render()
        }""")
        deck()
        for k in ('bat','gpu','apuSelector','apuSelector'):ov(k)
        tap('pulse(4)')
        assert E("grid(f0().sys).ac.join()==='EXT,EXT'&&f0().sys.apuRun")
        if not E("airPath(f0().sys).open"):ov('isolation')
        for k in ('apuBleed','LF','RF'):ov(k)
        assert E("startAir(f0().sys,2)&&!f0().sys.apuGen")
        for k in ['packL','packR']:ov(k)
        assert not E("startAir(f0().sys,2)")
        for k in ['packL','packR','eng2']:ov(k)
        assert not E("startUnit(f0().sys,2).starter")
        for k in ['apuBleed','apuGen','gpu']:ov(k)
        assert E("grid(f0().sys).ac.join()==='APU,APU'&&!startAir(f0().sys,2)")
        ov('apuBleed')
        for k in "doors position beacon crew".split():tap(f"rampAct('{k}')")
        E("go('sim')")
        tap("Tug.act('request')")
        p.fill('#pushReply','Pushback approved, VAW314')
        for cmd in ["Tug.act('read')","tqSet('parkingBrake')","Tug.act('move')"]:tap(cmd)
        assert E("f0().motion.tug.state==='attached'&&gpuBlocked(f0().sys)")
        deck()
        tap("rampAct('remove')");tap("rampAct('clear')")
        E("go('sim')")
        tap("Tug.act('move')");tap("Tug.act('pause')")
        tap('Sim.readback()')
        assert not E("f0().motion.requested")
        assert E('''()=>{const f=structuredClone(f0());f.missionStep=7;f.motion.radio=3;
          Motion.tick(f,.1);return f.motion.groundStop==='TUG CONNECTED'&&!readiness(f).Taxi}''')
        if during:tap("Tug.act('crew')")
        else:
            E('pulse(30)')
            tap("tqSet('parkingBrake')")
            tap("Tug.act('disconnect')")
        tap("Sim.readback()")
        p.fill('#reply','Start approved, VAW314')
        tap("Sim.readback()")
        assert E("f0().motion.radio===2")
        deck()
        ov('eng2')
        tap('pulse(4)')
        assert E('startUnit(f0().sys,2).starter')
        if not during:
            ov('apuBleed')
            tap('pulse(1)')
            assert E('startUnit(f0().sys,2).error')
            print('Air loss stopped starter')
            tap('startLever(2)')
            ov('apuBleed')
            ov('eng2')
            tap('pulse(4)')
            ov('packL')
            tap('startLever(2)')
            before=E("engineData(f0(),2).n2")
            tap('pulse(1)')
            assert E("engineData(f0(),2).n2")>before and E("startUnit(f0().sys,2).burn===.75")
            tap('pulse(1)')
            tap('pulse(1)')
            assert E("startUnit(f0().sys,2).starter")
            tap('pulse(4)')
            assert E("f0().sys.eng2==='run'&&tugClear(f0())")
            print('Restart after tow passed')
            continue
        tap('startLever(2)')
        tap('pulse(4)')
        ov('gen2')
        assert E("f0().sys.eng2==='run'&&onlineGen(f0().sys,2)&&f0().motion.tug.state==='moving'")
        print('Start during tow + GEN 2 passed')
    b.close()
