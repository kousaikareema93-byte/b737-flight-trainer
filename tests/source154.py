"""Use the included start-of-takeoff practice point, no injected state."""
import json,re
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(10000)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
    p.context.set_offline(True)
    p.reload()
    def click(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    p.locator('summary').filter(has_text='Independent Practice').first.tap()
    p.select_option('#practiceStage','8')
    click('PracticeLibrary.start()')
    p.locator('.progress19 bdi').filter(has_text='9 / 16 · ').first.wait_for()
    click("go('sim')")
    load=p.locator("""[onclick="Sim.control('ENERGY')"]""")
    live=load.inner_text()
    p.locator('[data-energy-source] summary').tap()
    planned=p.locator('[data-energy-source] p').first.inner_text()
    print(live,planned,sep='\n')
    click("go('efb')")
    click("Bag.open('OFP')")
    text=' '.join(p.inner_text('#app').split())
    assert planned in text,text[text.find('SIM ENERGY'):][:240]
    click("go('io')")
    with p.expect_download() as dl:click('exportAll()')
    data=json.loads(dl.value.path().read_bytes())
    f=data['flights'][data['active']]
    assert f"PLAN RAMP {round(f['loadsheet']['zfw']+f['ofp']['block'])} KG" in planned
    assert f"LIVE GW {round(f['loadsheet']['zfw']+f['motion']['fuel'])} KG" in live
    assert not errors,errors
    print('OFP and ground source matched offline')
    b.close()
