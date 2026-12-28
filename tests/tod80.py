"""Retry the recorded VAW574 T/D. No pilot VNAV re-selection."""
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
    p.locator('[data-retry="12"]').filter(has_text='Retry Entire Stage').last.tap()
    f=export()['flights']
    f=next(x for k,x in f.items() if k not in bundle['flights'])
    d=f['motion']
    print('retry',f['no'],d['alt'],d['vert'])
    assert d in [x['snap']['motion'] for x in bundle['practice']['points'] if x['stage']==11]
    go('sim')
    assert 'REC' in p.locator('#fdrStatus').inner_text()
    status=p.locator('#telemetry')
    def field(fn,k,v):
        x=p.locator(f"""[onchange="{fn}('{k}',this.value)"]:visible""").first
        if x.locator('option').count():x.select_option(str(v))
        else:x.fill(str(v));x.blur()
    def ack(msg):
        go('sim')
        box=p.locator('#radioBox')
        freq=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
        go('cockpit')
        field('pedSet','com1Standby',freq)
        click("pedSet('swap1')")
        go('sim')
        print('Radio',box.inner_text()[:350])
        click("Sim.readback()")
        p.fill('#reply',msg+' '+original['no'])
        click('Sim.readback()')
        assert not p.locator('#reply').count(),box.inner_text()
        print('ACK',msg)
    def roll(rate):
        p.select_option('#rate',str(rate))
        p.locator('#clock').tap()
    def setalt(v):
        go('cockpit')
        field('mcpSet','altitude',v)
        go('sim')
    def cue():
        value=p.inner_text('[data-tod-release]')
        print(value.splitlines()[0])
        return value
    assert 'ARRIVAL PENDING' in cue()
    alt=f['ofp']['intercept']
    setalt(alt)
    assert 'CRZ HOLD' in cue()
    roll(1)
    assert 'Ⅱ' in status.inner_text()
    setalt(35000)
    ack('Descend to '+str(alt)+' feet')
    assert 'CRZ HOLD' in cue()
    roll(4)
    p.wait_for_timeout(1600)
    p.locator('#clock').tap()
    print('Hold',status.inner_text()[:170])
    assert 'CRZ HOLD' in cue()
    setalt(alt)
    assert 'DES READY' in cue()
    roll(16)
    status.filter(has_text=re.compile(r' 34[0-7]\d\d FT')).wait_for(timeout=20000)
    p.locator('#clock').tap()
    print('Descent',status.inner_text()[:175])
    with p.expect_download() as dl:click('FDR.save()')
    rows=[r for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
    assert sum(r['event']=='VNAV DES T/D' for r in rows)==1
    assert any(r['fms'].get('release',{}).get('ack') and abs(r['altFt']-35000)<5 for r in rows)
    assert rows[-1]['altFt']<34800 and rows[-1]['vsFpm']<0
    assert source.read_bytes()==raw and not errors
    print('PASS',len(rows))
    b.close()
