"""Open all recorded lessons offline and verify fresh, distinct exports."""
import json,os,re,sys
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(('127.0.0.1',0), SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(12000)
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{server.server_port}/'))
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
    assert p.evaluate("caches.has('b737-trainer-v32.36')")
    p.context.set_offline(True)
    p.reload()
    def click(k):
        p.locator(f'[onclick="{k}"]:visible').first.tap()
        assert not errors,errors
    def go(k):
        click(f"go('{k}')")
    for i in range(16):
        p.locator('summary').filter(has_text='Independent Practice').first.tap()
        p.select_option('#practiceStage',str(i))
        click('PracticeLibrary.start()')
        p.locator('.progress19 bdi').filter(has_text=f'{i+1} / 16 · ').first.wait_for(timeout=3000)
        go('menu')
    go('io')
    with p.expect_download() as d:click('exportAll()')
    data=json.loads(d.value.path().read_bytes())
    flights=data['flights']
    assert len(flights)==16
    assert sorted(f['practiceStage'] for f in flights.values())==list(range(16))
    for k,f in flights.items():
        assert k==f['id'] and f['practiceStage']==f.get('missionStep',0) and not f.get('completed') and not f.get('grades')
    print('16 offline practice starts, distinct export IDs and no prior scores')
