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
    for k in ('bat','gpu'):ov(k)
    tap("go('cdu')")
    tap("cduKey('PAGE:PROG')")
    screen=p.locator('.cdu-display')
    print(screen.inner_text())
    import json
    text=screen.inner_text()
    tap("go('io')")
    with p.expect_download() as dl:tap('exportAll()')
    data=json.loads(dl.value.path().read_bytes())
    f=data['flights'][data['active']]
    assert f['dep']=='OMDB' and f['arr']=='OLBA' and not f.get('motion')
    assert 'TO GO NM\n'+format(f['nm'],'.1f') in text
    assert 'OFP ETE MIN\n'+str(f['ofp']['ete']) in text
    assert 'RTE ---' in text and 'LAND KG '+str(f['ofp']['fuel']['land']) in text
    print('OFP match before ACT, procedural, offline, no errors',not errors)
    b.close()
