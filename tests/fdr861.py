"""Private export 7. Stage 9 powered flap travel and FDR offline persistence through the UI."""
import json,re,sys,os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights']['R76888777-c35e-4795-a1b9-80c0837ec8f7']
assert original['no']=='VAW861' and original['missionStep']==8
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=int(os.getenv('WIDTH',360)),height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(8000)
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{srv.server_port}/'))
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    assert p.evaluate("caches.has('b737-trainer-"+('v32.34' if os.getenv('BASE') else 'v32.36')+"')")
    p.reload()
    def click(k):
        p.locator(f'[onclick="{k}"]:visible').first.tap()
        assert not errors,errors
    def go(k):
        click(f"go('{k}')")
        if k=='cockpit':click("FlightDeck.open('all')")
    def export():
        go('io')
        with p.expect_download() as dl:click('exportAll()')
        return json.loads(dl.value.path().read_bytes())
    go('io')
    p.locator('[onchange="importFile(this)"]').set_input_files(source)
    p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
    before=export()
    assert set(bundle['flights'])<=set(before['flights'])
    assert all(x in before['practice']['points'] for x in bundle['practice']['points'])
    go('menu')
    click("activate('"+original['id']+"')")
    go('sim')
    print('Original',p.inner_text('[data-lineup]'))
    assert 'SEL 5 / ACT 0.0' in p.inner_text('[data-lineup]')
    click('FDR.toggle()')
    for n in (3,5):
        click('stepGroundFlaps()')
        assert 'ACT '+str(n)+'.0' in p.inner_text('[data-lineup]')
    click('FDR.toggle()')
    def fetch():
        with p.expect_download() as dl:click('FDR.save()')
        rec=json.loads(dl.value.path().read_bytes())
        assert rec['id']==original['id']
        return [r for part in rec['parts'] for r in part['rows']]
    data=fetch()
    assert [r['flapAct'] for r in data]==[0,3,5]
    assert all(r['time']==original['motion']['time'] and r['gs']==0 for r in data)
    p.reload()
    go('sim')
    assert data==fetch()
    def check_flaps():
        assert p.locator('.axisDeck select').input_value()=='5'
        assert 'SEL 5 / ACT 5.0' in p.inner_text('[data-lineup]')
    check_flaps()
    for panel in ('cockpit','efb','cdu','mission','menu'):
        go(panel)
        go('sim')
        check_flaps()
    p.reload()
    go('sim')
    check_flaps()
    after=export()
    current=after['flights'][original['id']]
    assert current['tq']['flaps']==current['motion']['flapActual']==5
    assert current['motion']['time']==original['motion']['time']
    assert all(x in after['practice']['points'] for x in bundle['practice']['points'])
    for key,f in bundle['flights'].items():
        if key!=original['id']:assert f['motion']==after['flights'][key]['motion']
    assert source.read_bytes()==raw and not errors
    print('FDR offline reload passed',len(before['flights']),len(bundle['practice']['points']))
    b.close()
