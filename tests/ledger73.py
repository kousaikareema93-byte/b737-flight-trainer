"""Read real package copies through offline Chromium. Never mutate the flight."""
import json, sys, os
from pathlib import Path
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for path in map(Path,sys.argv[1:]):
        raw=path.read_bytes()
        package=json.loads(raw)
        original=package['flights'][package['active']]
        page=browser.new_page(is_mobile=True,has_touch=True,viewport={'width':320,'height':700})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.set_default_timeout(7000)
        page.goto(os.getenv("TRAINER_URL",f'http://localhost:{server.server_port}/'))
        page.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
        page.context.set_offline(True)
        page.reload()
        def tap(fn):
            page.locator(f'[onclick="{fn}"]:visible').first.tap()
        def export():
            with page.expect_download() as dl:tap('exportAll()')
            return json.loads(dl.value.path().read_bytes())
        tap("go('io')")
        page.locator('[onchange="importFile(this)"]').set_input_files(path)
        page.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
        before=export()
        tap("go('io')")
        tap("StageRetry.fuelReview()")
        page.locator('#fuelReview table').wait_for()
        text=page.locator('#fuelReview').inner_text()
        print(text.split('لقطة')[0])
        assert original['id'] in text
        if original['id'].startswith('R95a6e89'):
            for value in ['BURN · 1267.17','CONTACT − OFP · -1276.04','POST CONTACT BURN · 40.68','NOW − RESERVE · -150.72','GA → STAGE 14 · 886.58 kg / 737.6 s']:
                assert value in text,value
        if original['no']=='VAW797':
            assert 'CONTACT − OFP · -382.50' in text and 'POST CONTACT BURN · 25.67' in text
        after=export()
        for key in ('active','flights','practice'):assert before[key]==after[key],key
        assert raw==path.read_bytes() and not errors,errors
        page.close()
    browser.close()
