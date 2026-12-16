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
    from pathlib import Path
    out=Path(os.getenv("SHOTS","/tmp/arrival20"))
    out.mkdir(exist_ok=True,parents=True)
    def tap(code):
        p.locator(f'[onclick="{code}"]:visible').first.tap()
        assert not errors,errors
    def jump(k):
        p.select_option("#jumpPanel",k)
    def upload(r):
        p.locator("#arrivalFile").set_input_files(dict(name='fixture.json',mimeType='application/json',buffer=json.dumps(r).encode()))
    tap("go('assign')")
    tap("replay314()")
    tap("go('efb')")
    tap("Bag.receive()")
    tap("Bag.open('HOME')")
    tap("Bag.open('LDG')")
    r=json.loads(p.locator(".letter pre").first.text_content())
    r.update(source="Synthetic test only",condition="DRY",flaps=30,vref=128,lda=2100,required=1900)
    for patch in [dict(landingKg=0),dict(airport='TEST'),dict(runway='99Z'),dict(lda=1000),dict(revision=9),dict(vref=None),dict(units='LB')]:
        assert not E("r=>Arrival.valid(f0(),r)",{**r,**patch})
    upload(r)
    tap("Arrival.accept()")
    assert not E("Arrival.entered(f0())")
    tap("go('cockpit')")
    jump("forward")
    for k in ['bat','gpu','RF','apuSelector','apuSelector','apuBleed','isolation']:
        p.locator(f"""[onclick^="ovAction('{k}'"]""").first.tap()
    p.wait_for_function("f0().sys.apuRun")
    jump("cdu")
    tap("cduKey('PAGE:INDEX')")
    tap("cduLsk('4R')")
    for c in "30/127":tap(f"cduKey('{c}')")
    tap("cduLsk('4R')")
    assert E("UI.cduError==='CHECK FLAPS/VREF'")
    for c in ['CLR','CLR','8']:tap(f"cduKey('{c}')")
    tap("cduLsk('4R')")
    assert E("Arrival.entered(f0()).vref===128")
    p.locator(".flightdeck").screenshot(path=out/"approach.png")
    tap("cduLsk('6L')")
    tap("cduLsk('3R')")
    assert 'FUEL KG' in p.inner_text(".cdu-display")
    jump("start")
    tap("ovAction('eng2')")
    p.wait_for_function("engineData(f0(),2).phase==='MOTORING'")
    assert 'MOTORING' in p.locator("[data-upper]").text_content()
    p.locator(".flightdeck").screenshot(path=out/"motoring.png")
    p.wait_for_function("engineData(f0(),2).n2>=25",timeout=8000)
    tap("startLever(2)")
    p.wait_for_function("engineData(f0(),2).phase==='RUN'")
    assert 'CUTOUT' in p.inner_text(".startBay")
    tap("ovAction('gen2')")
    assert 'IDG 2' in p.inner_text(".startBay")
    p.set_viewport_size(dict(width=844,height=390))
    p.locator(".flightdeck").screenshot(path=out/"running.png")
    assert E("document.documentElement.scrollWidth<=innerWidth")
    p.context.set_offline(True)
    p.reload()
    tap("resumeDeck()")
    assert E("f0().sys.eng2==='run'&&Arrival.entered(f0()).vref===128")
    assert p.locator(".startBay").count()==1
    assert not errors,errors
    print("Manual arrival, invalid data, combined start, GEN 2 and offline resume passed")
    b.close()
    server.shutdown()
