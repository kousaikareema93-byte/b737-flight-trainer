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
    tap("Bag.open('ASSIGN')")
    for _ in range(5):
        tap("Bag.check()")
    assert E('Bag.ready(f0())')
    def load(r):
        p.locator("#extraFile").set_input_files(dict(name='doc.json',mimeType='application/json',buffer=json.dumps(r).encode()))
    for k in ['TECH','NOTAM']:
        tap("Bag.open('HOME')")
        tap(f"Bag.open('{k}')")
        data=json.loads(p.locator('.bag pre').first.text_content())
        data.update(source='QA only',issuedUTC='2025-03-01T00:00:00Z',status='HOLD',text='<b>Fixture</b>')
        load(data)
        p.get_by_text('<b>Fixture</b>',exact=True).wait_for()
        assert not E("Bag.ready(f0())")
        E("Bag.accept()")
        assert E("f0().disp.status!=='accepted'")
        data.update(status='REVIEW',text="Corrected")
        load(data)
        p.get_by_text('Corrected',exact=True).wait_for()
        assert not E("Bag.ready(f0())")
        tap(f"Bag.reviewExtra('{k}')")
        assert E("Bag.ready(f0()) && Bag.valid(f0())")
    fid=E("f0().id")
    p.reload()
    tap(f"activate('{fid}')")
    assert E("Bag.ready(f0()) && f0().packet.extra.TECH.checked")
    tap("Bag.open('HOME')")
    tap("Bag.open('EDIT')")
    p.fill('#extra',str(E("f0().disp.extra")+100))
    tap('Bag.revise()')
    assert E("f0().packet.rev===2 && !Bag.ready(f0())")
    tap("Bag.open('HOME')")
    tap("Bag.open('TECH')")
    assert "أعد الاستيراد" in p.inner_text(".bag")
    assert not errors,errors
    print('TECH + NOTAM hold, corrected review, persistence and revision passed')
    b.close()
    server.shutdown()
