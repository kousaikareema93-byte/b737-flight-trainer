"""Use only the rendered dispatch UI in a fresh browser."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import os
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(is_mobile=True,has_touch=True,viewport={'width':320,'height':740})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(5000)
    def click(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    def ops(expected):
        click("Bag.open('OPS')")
        assert expected in p.inner_text('#opsDesk'),p.inner_text('#opsDesk')
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{server.server_port}/'))
    click("go('assign')")
    p.locator('#scenario summary').tap()
    p.locator('#staleLoad').check()
    click('assignCustom()')
    click("Bag.open('HOME')")
    ops('AWAITING RECEIPT')
    click('Bag.receive()')
    ops('HOLD')
    assert 'MISMATCH' in p.inner_text('[data-owner="LOAD"]')
    assert p.locator('[data-owner]').count()==5
    p.locator('[data-owner="LOAD"] button').tap()
    click('Bag.check(2)')
    ops('REV 2 · HOLD · 0/5')
    p.locator('[data-owner="ASSIGN"] button').tap()
    for k in range(5):click('Bag.check()')
    ops('READY FOR CREW')
    click("Bag.open('RELEASE')")
    click('Bag.accept()')
    ops('ACCEPTED')
    click("Bag.open('EDIT')")
    old=int(p.input_value('#revPax'))
    new=old-1 if old else 1
    p.fill('#revPax',str(new))
    click('Bag.revise()')
    ops('REV 3 · HOLD')
    p.locator('#opsDesk summary').tap()
    delta=f'PAX {old} → {new}'
    assert delta in p.inner_text('#opsDesk')
    for w,h in [(320,740),(740,320),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        for item in p.locator('#opsDesk button').all():
            box=item.bounding_box()
            assert box and box['x']>=0 and box['x']+box['width']<=w+1,box
    click("Bag.open('RELEASE')")
    assert p.locator('[onclick="Bag.accept()"]').is_disabled()
    p.wait_for_function('!!navigator.serviceWorker.controller')
    p.context.set_offline(True)
    p.reload()
    p.locator('[onclick^="activate("]').first.tap()
    click("Bag.open('HOME')")
    ops('REV 3 · HOLD')
    p.locator('#opsDesk summary').tap()
    assert delta in p.inner_text('#opsDesk') and not errors,errors
    print('Operations intake, discrepancy, approval, revision, mobile bounds and offline history passed')
    browser.close()
    server.shutdown()
