"""Offline engineering climb retry through cruise capture."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert (original.get('engineeringRun') and original['dep']=='OMAA' and original['arr']=='OEJN')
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
    assert all(x in before['practice']['points'] for x in bundle['practice']['points'])
    go('menu')
    click("activate('"+original['id']+"')")
    go('mission')
    click("StageRetry.list()")
    p.locator('[data-retry="10"]').filter(has_text='Intermediate').last.tap()
    f=export()['flights']
    f=next(x for k,x in f.items() if k not in bundle['flights'])
    d=f['motion']
    print('retry',f['no'],d['alt'],d['vert'])
    assert d in [x['snap']['motion'] for x in bundle['practice']['points'] if x['stage']==9]
    go('sim')
    assert 'REC' in p.locator('#fdrStatus').inner_text()
    go('cdu')
    def key(k):click("cduKey('"+k+"')")
    def lsk(k):click("cduLsk('"+k+"')")
    def enter(v):
        for k in v:key(k)
        lsk('2L')
    def display():return p.inner_text('.cdu-display')
    key('PAGE:CRZ')
    p.locator('[data-fms-values]').locator('..').locator('summary').first.tap()
    assert 'MCP 35000' in p.inner_text('[data-fms-values]')
    assert 'ATC ACK' in p.inner_text('[data-fms-values]')
    enter('.87')
    key('EXEC')
    assert 'MACH OUTSIDE MODEL' in display(),display()
    key('CLR')
    lsk('6R')
    enter('.75')
    assert 'MOD' in display()
    key('EXEC')
    print(display())
    assert 'M0.75' in display()
    go('sim')
    p.select_option('#rate','256')
    p.locator('#clock').tap()
    p.locator('#telemetry').filter(has_text='Ⅱ').wait_for(timeout=55000)
    print('Stage gate',p.inner_text('#telemetry')[:200])
    # Stage readiness precedes the narrower mode capture tolerance.
    p.select_option('#rate','4')
    p.locator('#clock').tap()
    p.locator('[data-watch=pfd]').filter(has_text='VNAV PTH').wait_for(timeout=15000)
    p.wait_for_timeout(1200)
    p.locator('#clock').tap()
    print('Captured',p.inner_text('#telemetry')[:220])
    go('cdu')
    key('PAGE:CRZ')
    print(display())
    assert 'PHASE CRZ' in display() and 'VNAV PTH' in display()
    go('sim')
    with p.expect_download() as dl:click('FDR.save()')
    rows=[r for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
    for r in rows:
        if r['event'].startswith('CDU '):print(r['event'],r['fms']['mach'])
    assert any(r['event']=='CDU CRZ EXEC' and float(r['fms']['mach'])==.75 for r in rows)
    assert all(r['fms']['mach']==rows[0]['fms']['mach'] for r in rows if 'MOD' in r['event'] or 'REJECT' in r['event'])
    assert any(r['event']=='VNAV CAPTURE 35000' for r in rows)
    assert abs(rows[-1]['mach']-.75)<.01
    print('FDR actual',rows[-1]['altFt'],rows[-1]['mach'],rows[-1]['fms'])
    assert rows[-1]['vert']=='VNAV' and rows[-1]['fms']['level']==35000
    assert not errors and source.read_bytes()==raw
    b.close()
