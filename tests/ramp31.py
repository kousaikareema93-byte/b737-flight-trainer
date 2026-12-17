"""Mobile controls with a fresh flight. DOM reads only."""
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
    tap("go('assign')");tap("replay314()");tap("go('cockpit')")
    cdp=p.context.new_cdp_session(p)
    def show(key):
        p.select_option('#jumpPanel',key)
    def check_stable(cmd,count):
        tap(cmd)
        snapshot="()=>[scrollY,stationPort.scrollTop,stationPort.scrollLeft,stationPort.dataset.zoom]"
        target=p.locator(f'[onclick="{cmd}"]:visible').first
        target.scroll_into_view_if_needed()
        p.wait_for_timeout(180)
        box=target.bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        before=E(snapshot)
        for j in range(count):
            old=target.get_attribute('aria-pressed') if cmd.startswith('ov') else p.get_by_label('VHF 1 STBY',exact=True).input_value()
            p.touchscreen.tap(x,y)
            new=target.get_attribute('aria-pressed') if cmd.startswith('ov') else p.get_by_label('VHF 1 STBY',exact=True).input_value()
            assert old!=new,(cmd,j,x,y,old,new)
            after=E(snapshot)
            assert after==before,(cmd,j,before,after)
    for w in (320,360,390,412):
        for width,height in ((w,812),(812,w)):
            p.set_viewport_size(dict(width=width,height=height))
            show('pedestal')
            tap('FlightDeck.zoom(0)');tap('FlightDeck.zoom(1)')
            check_stable("turn('com1Standby',1)",50 if width==320 else 4)
            field=p.get_by_label('VHF 1 STBY',exact=True)
            field.fill('124.500');field.blur()
            pin=p.locator('[data-key=com1Standby] .pin')
            pin.scroll_into_view_if_needed()
            box=pin.bounding_box()
            x,y=box['x']+box['width']/2,box['y']+box['height']/2
            for t,dx in [('touchStart',0),('touchMove',15),('touchMove',40),('touchEnd',0)]:
                cdp.send('Input.dispatchTouchEvent',dict(type=t,touchPoints=[] if t=='touchEnd' else [dict(x=x+dx,y=y)]))
            p.wait_for_timeout(350)
            assert field.input_value()=='124.575',field.input_value()
            tap("pedSet('swap1')")
            print(p.inner_text("#pedestal")[:140]);p.screenshot(path="/tmp/error31.png")
            assert 'ACTIVE 124.575' in p.inner_text('#pedestal') and field.input_value()
            tap("pedSet('swap1')")
            assert field.input_value()=='124.575'
            q=p.locator('#pedestal [inputmode=numeric]')
            q.fill('7403');q.blur()
            print(q.input_value(),q.evaluate('el=>[el.scrollWidth,el.clientWidth,el.offsetWidth]'));p.locator('#pedestal').screenshot(path='/tmp/ped31.png')
            assert q.input_value()=='7403' and q.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            assert E("()=>[...document.querySelectorAll('#pedestal .ov-panel')].every(e=>e.scrollWidth<=e.clientWidth+2)")
            show('forward')
            tap('FlightDeck.zoom(0)');tap('FlightDeck.zoom(1)')
            check_stable("ovAction('bleed1')",50 if width==320 else 4)
            for mode in ['OPEN','AUTO','CLOSE']:
                tap("airSet('isolation','"+mode+"')")
                assert 'ISOLATION VALVE' in p.inner_text('#ovBoard')
                assert p.locator('button[onclick*="airSet(\'isolation\'"][aria-pressed=true]').inner_text()==mode
            print(width,height,'passed')
    assert not errors,errors
    b.close()
