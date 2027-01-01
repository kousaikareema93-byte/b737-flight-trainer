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
    import sys
    stage=int(sys.argv[1])
    p.select_option('#practiceStage',str(stage))
    click('PracticeLibrary.start()')
    p.locator('.progress19 bdi').filter(has_text=f'{stage+1} / 16 · ').first.wait_for()
    if stage==13:
        click("go('cockpit')")
        p.select_option('#jumpPanel','mcp')
        click("Crew.set('ilsExercise')")
    click("go('sim')")
    if stage==13:
        status=p.locator('#rwLive [data-ils-status]').inner_text()
        print(status)
        assert 'SIM ILS · NAV' in status
    for mode in ('SIDE','FWD','TOP'):
        p.locator(f'[data-scene="{mode}"]:visible').first.tap()
        svg=p.locator('#rwLive svg').first.inner_html()
        assert not any(x in svg for x in ['NaN','undefined','Infinity'])
        print(stage,mode,len(svg),svg.count('circle'))
        if mode=='FWD':assert '#ff645e' in svg and svg.count('<path')>=16
    assert not errors,errors
    b.close()
