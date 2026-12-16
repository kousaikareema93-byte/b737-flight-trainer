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
    E("go('assign');replay314();go('cockpit');FlightDeck.open('cdu')")
    def bounds():
        return E("""()=>{
         const a=document.querySelector('#stationPort').getBoundingClientRect(),b=document.querySelector('#flightNav').getBoundingClientRect();
         const keys=[...document.querySelectorAll('.cdu,.cdu-display,.cdu button')];
         return [keys.length, keys.filter(k=>{const r=k.getBoundingClientRect();return r.left<a.left-1||r.top<a.top-1||r.right>a.right+1||r.bottom>Math.min(a.bottom,b.top)+1||r.left<0||r.right>innerWidth||r.bottom>innerHeight}).length];
        }""")
    for w,h in [(320,640),(360,780),(390,844),(412,915),(844,390),(740,360)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.locator('#ratio').tap()
        p.wait_for_timeout(250)
        print(w,h,bounds())
        if not os.getenv('BASELINE'):
            assert bounds()[0]>55 and bounds()[1]==0
        p.locator('.optics button').last.tap()
        assert '125%' in p.locator('#ratio').inner_text()
        p.locator('#ratio').tap()
        p.wait_for_timeout(180)
        if not os.getenv('BASELINE'):assert bounds()[1]==0
        p.screenshot(path=f'/tmp/fit{w}.png')
    E("go('mission');f0().missionStep=2;cockpitAct('bat');cockpitAct('gpu');overheadSelect('irsL','NAV');overheadSelect('irsR','NAV');pulse(8)")
    print(E("nextTask(f0())"))
    for w,h in [(320,640),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        E("FlightDeck.open('cdu')")
        for step,pct in [(.44,111),(1.52,138)]:
            E(f"FlightDeck.zoom({step})")
            assert str(pct)+"%" in p.locator("#ratio").inner_text()
            E("locateTask()")
            p.wait_for_timeout(280)
            assert p.locator(".cdu [data-spot]").count()==1 and bounds()[1]==0,bounds()
    assert not errors,errors
    b.close()
