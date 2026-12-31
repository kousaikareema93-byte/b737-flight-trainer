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
    p.select_option('#practiceStage','10')
    click('PracticeLibrary.start()')
    p.locator('.progress19 bdi').filter(has_text='11 / 16 · ').first.wait_for()
    click("go('cdu')")
    p.locator('summary').filter(has_text='SIM FMS').first.tap()
    line=next(s for s in p.locator('[data-fms-values]').first.inner_text().splitlines() if 'N1 ACT' in s)
    print(line)
    assert 'CLB REF' in line and 'A/T CAP' not in line and 'A/T TARGET' not in line
    assert not errors,errors
    b.close()
