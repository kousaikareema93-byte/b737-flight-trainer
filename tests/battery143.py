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


    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]').first.tap()
        assert not errors, errors

    def ov(k):
        p.locator(f"""[onclick^="ovAction('{k}'"]""").first.tap()
        assert not errors, errors
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    tap("go('assign')")
    p.select_option('#destination','OLBA')
    tap('assignCustom()')
    tap("go('cockpit')")
    tap("FlightDeck.open('all')")
    panel=p.locator('[data-buses]:visible').first
    for i,key in enumerate(('bat','gpu','gpu')):
        ov(key)
        print(key,panel.inner_text(),flush=True)
        state=panel.inner_text()
        if i==1:
            assert 'DC 1/2 · ON/ON · BAT BUS TR3' in state and 'STBY AC · BUS 1 · STBY DC · DC 1' in state
            assert 'بطارية فقط' not in state
        else:
            assert 'DC 1/2 · OFF/OFF · BAT BUS BAT' in state and 'STBY AC · BAT → INV · STBY DC · BAT' in state
            assert 'بطارية فقط' in state
    ov('LF')
    assert 'Fuel pump requires AC power' in p.inner_text('body')
    for k in ('apuSelector','apuSelector'):ov(k)
    panel.filter(has_text='APU AVAILABLE').wait_for()
    print('AC pump blocked, battery APU start OK')
    b.close()
