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
    E=p.evaluate
    # White-box negative cases separate from public23.py.
    from packet import verify_packet
    E("go('assign');replay314();go('efb')")
    verify_packet(p,lambda cmd:p.locator(f'[onclick="{cmd}"]').first.tap())
    p.set_default_timeout(4000)
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    E("""()=>{const f=f0();f.pauseSys=true;
        f.efb={inputs:{rwyDes:f.plan.departure,rwyLen:String(Air.runwayLength(f)),cond:'DRY',tow:String(f.loadsheet.tow),wdir:'90',wspd:'10',oat:'20',qnh:'1013',flaps:'5',packs:'ON',aice:'OFF',thrust:'TO'}};
        cockpitAct('bat');cockpitAct('gpu');go('mission')}""")
    def cart():
        p.locator('summary').filter(has_text="AIR ·").first.tap()
        tap("groundAirCart()")
    cart()
    assert E("f0().sys.cart&&startAir(f0().sys,2)&&!f0().sys.apuRun")
    cart()
    assert not E("startAir(f0().sys,2)")
    print("Ground cart connected and disconnected")
    E("go('efb');Bag.open('TO')")
    tap('efbCalculate()');tap('requestClassroom()');tap('efbAcceptPerf()')
    assert E("efbAccepted(f0())&&!f0().fmc.v.toCG")
    E("go('cockpit');FlightDeck.open('flight')")
    tap('trimElectric(1)')
    assert E("f0().tq.labTrim===4.1")
    tap('trimCut()');tap('trimElectric(-1)')
    assert E("f0().tq.labTrim===4.1")
    E("FlightDeck.open('throttle')")
    p.locator('.trimWheel').last.tap()
    assert E("f0().tq.labTrim!==4.1")
    for w,h in [(320,640),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.locator('#ratio').tap()
        p.wait_for_timeout(350)
        assert E('''()=>{const box=document.querySelector('#stationPort').getBoundingClientRect();
          return [...document.querySelectorAll('#quadrant button,#quadrant input,#quadrant select')].every(el=>{
            const r=el.getBoundingClientRect();return r.left>=box.left-1&&r.right<=box.right+1&&r.bottom<=box.bottom+1&&r.top>=box.top-1})}''')
        p.screenshot(path=f'/tmp/trim{w}.png')
    c=p.context.new_cdp_session(p)
    def drag(el,dy):
        r=el.bounding_box()
        x,y=r['x']+r['width']/2,r['y']+r['height']/2
        for typ,delta in [('touchStart',0),('touchMove',dy/2),('touchMove',dy),('touchEnd',None)]:
            c.send('Input.dispatchTouchEvent',dict(type=typ,touchPoints=[] if delta is None else [dict(x=x,y=y+delta,id=0)]))
            p.wait_for_timeout(100)
    old=E('f0().tq.labTrim')
    drag(p.locator('.trimWheel').first,30)
    assert E('f0().tq.labTrim')==round(old+.3,1)
    drag(p.locator('.trimWheel').last,-30)
    assert E('f0().tq.labTrim')==old
    drag(p.locator('#quadrant input[type=range]').first,-18)
    assert E('f0().tq.thrust1>0&&f0().tq.thrust2===0')
    p.locator('#quadrant .stops button').filter(has_text='5').first.tap()
    assert E('f0().tq.flaps===5&&efbAccepted(f0())')
    print('Wheel drag, independent thrust and actual flaps passed')
    saved=E('f0().tq.labTrim')
    fid=E('f0().id')
    p.wait_for_timeout(500)
    p.reload()
    tap(f"activate('{fid}')")
    assert E('f0().tq.labTrim')==saved and E('f0().tq.trimIsolated&&efbAccepted(f0())')
    print('Electric trim, cutout, manual wheel and resume passed')
    E("go('efb');Bag.open('TO')")
    p.locator("""[onchange="efbSet('flaps',this.value)"]:visible""").first.select_option('10')
    assert E("!efbAccepted(f0())&&!f0().efb.external&&!f0().fmc.to")
    assert E('f0().tq.labTrim')==saved
    print('Flap change revoked card, preserved physical trim')
    b.close()
