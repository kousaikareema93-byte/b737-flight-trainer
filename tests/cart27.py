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
    E("go('assign');replay314();Sim.enable();go('sim')")
    E("""()=>{const f=f0();f.missionStep=6;f.pauseSys=true;f.motion.radio=2;render()}""")
    deck()
    for k in ['bat','gpu','LF','RF']:ov(k)
    if not E('airPath(f0().sys).open'):ov('isolation')
    def cart():
        E("go('mission')")
        p.locator("summary").filter(has_text="AIR ·").first.tap()
        tap("groundAirCart()")
        deck()
    for k in "doors position beacon crew".split():tap(f"rampAct('{k}')")
    cart()
    E("go('mission')")
    p.locator('summary').filter(has_text='AIR ·').first.tap()
    p.locator('[data-duct]:visible').first.screenshot(path='/tmp/duct27.png')
    deck()
    for fault in ['HOT START','HUNG START','NO LIGHT-OFF','STARTER FAILURE','NORMAL']:
        p.locator('select[onchange*="startFault"]:visible').nth(1).select_option(fault)
        if fault=='NORMAL':break
        ov('eng2');tap('pulse(4)')
        if fault!='STARTER FAILURE':
            tap('startLever(2)');tap('pulse(4)')
        state=E('engineData(f0(),2)')
        assert state['error']==fault and not state['run'] and not state['ff'],state
        print(fault,state['n2'],state['egt'])
        tap('startLever(2)')
    for n in (2,1):
        ov('eng'+str(n));tap('pulse(4)')
        assert E(f"startUnit(f0().sys,{n}).starter&&!f0().sys.apuRun")
        tap(f'startLever({n})');tap('pulse(4)')
        assert E(f"f0().sys.eng{n}==='run'")
    assert E("grid(f0().sys).ac.join()==='EXT,EXT'&&!f0().sys.apuRun")
    cart()
    assert not E("startAir(f0().sys,1)")
    print('GPU and air cart without APU, both engine starts passed')
    b.close()
