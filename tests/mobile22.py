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
    assert "OFF" in p.locator("#quickEng").inner_text()
    E("ovAction('bat');ovAction('gpu');go('sim')")
    assert p.locator(".watch svg").count()==2
    p.locator('[data-watch=pfd]').tap()
    assert p.locator('.watch .wide').count()==1
    p.locator('[data-watch=pfd]').tap()
    p.locator('.watch input').first.fill('211')
    p.locator('.watch input').first.blur()
    assert E('mcpState(f0()).ias===211')
    from pathlib import Path
    out=Path(os.getenv("SHOTS","/tmp/mobile22"))
    out.mkdir(exist_ok=True,parents=True)
    c=b.contexts[0].new_cdp_session(p)
    def move(kind,pts):
        c.send("Input.dispatchTouchEvent",dict(type=kind,touchPoints=[dict(x=x,y=y,id=n) for n,(x,y) in enumerate(pts)]))
    for w,h in [(320,740),(390,844),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        E("document.querySelector('.axisDeck').scrollIntoView({block:'center'})")
        p.wait_for_timeout(180)
        def coord(k,x):
            r=p.locator(f"[data-axis={k}]").bounding_box()
            return r['x']+r['width']*x,r['y']+r['height']/2
        move('touchStart',[coord('both',.2)])
        move('touchStart',[coord('both',.2),coord('tiller',.5)])
        for i in range(1,6):
            move('touchMove',[coord('both',.2+i*.1),coord('tiller',.5+i*.07)])
        assert E("f0().tq.thrust1===f0().tq.thrust2&&f0().tq.thrust1>55&&f0().motion.tiller>25"),E('[f0().tq,f0().motion.tiller]')
        move('touchEnd',[])
        p.wait_for_function("f0().motion.tiller===0")
        move('touchStart',[coord('toes',.2)])
        move('touchMove',[coord('toes',.8)])
        move('touchEnd',[])
        assert E("f0().motion.toeL===f0().motion.toeR&&f0().motion.toeL>60")
        assert E("document.documentElement.scrollWidth<=innerWidth")
        p.locator("#controls").screenshot(path=out/f'axes-{w}.png')
        print(w,"two simultaneous touches, tiller return and symmetric brakes passed")
    assert not errors,errors
    b.close()
    server.shutdown()
