"""Exact VAW242 saved descent, Chromium UI only."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['id']=='F1798401070681-3pyixa' and original['no']=='VAW242'
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=int(os.getenv('WIDTH',360)),height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(8000)
    lab=True
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{srv.server_port}/'+('?engineering=1' if lab else '')))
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
    fid=original['id']
    assert before['flights'][fid]['motion']==original['motion']
    go('menu')
    click("activate('"+fid+"')")
    go('cdu')
    click("cduKey('PAGE:DES')")
    print(p.inner_text('.cdu-display').replace('\n',' '))
    print(p.locator('[data-fms-values]').text_content())
    go('sim')
    if 'REC' not in p.inner_text('#fdrStatus'):click('FDR.toggle()')
    print('Start',p.inner_text('#telemetry')[:200])
    print(p.inner_text('[data-sim-des]'))
    assert 'DRAG REQUIRED' in p.inner_text('#telemetry')
    go('cockpit')
    p.locator('''[onchange="tqSet('speedBrake',this.value)"]:visible''').first.select_option('FLIGHT DETENT')
    go('sim')
    print('After pilot action',p.inner_text('[data-sim-des]'))
    p.select_option('#rate','256')
    p.locator('#clock').tap()
    p.locator('#telemetry').filter(has_text='Ⅱ').wait_for(timeout=42000)
    print('Stop',p.inner_text('#telemetry')[:230])
    with p.expect_download() as dl:click('FDR.save()')
    rows=[r for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
    print('Descent FDR',[(round(r['altFt']),round(r['vsFpm']),round(r['ias']),r['spoiler']) for r in rows[::150]])
    end=export()['flights'][fid]
    d=end['motion']
    print('END',d['alt'],d['gs'],d['speed'],d['vs'],d['vert'],end['nm']-d['along'],d['fuel'],len(rows))
    assert not errors and source.read_bytes()==raw
    assert end['missionStep']==11 and abs(d['alt']-3000)<20 and d['air']
    assert d['vert']=='VNAV' and d['vnavLevel']==3000
    assert end['nm']-d['along']>=9.6
    b.close()
