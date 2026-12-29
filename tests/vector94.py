"""HDG SEL diversion and LNAV recapture on VAW482 stage 11."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert (original.get('engineeringRun') and original['dep']=='OMDB' and original['arr']=='OEJN')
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
    p.locator('[data-retry="11"]').filter(has_text='Intermediate').first.tap()
    f=export()['flights']
    f=next(x for k,x in f.items() if k not in bundle['flights'])
    d=f['motion']
    print('retry',f['no'],d['alt'],d['vert'])
    assert d in [x['snap']['motion'] for x in bundle['practice']['points'] if x['stage']==10]
    go('sim')
    assert 'REC' in p.locator('#fdrStatus').inner_text()
    status=p.locator('#telemetry')
    def hdg(v):
        x=p.locator('.watch input[onchange*="heading"]:visible').first
        x.fill(str(v))
        x.blur()
    def run(ms):
        p.select_option('#rate','32')
        p.locator('#clock').tap()
        p.wait_for_timeout(ms)
        if '▶' in status.inner_text():p.locator('#clock').tap()
        print(status.inner_text()[:185])
    def rec():
        with p.expect_download() as dl:click('FDR.save()')
        return [x for a in json.loads(dl.value.path().read_bytes())['parts'] for x in a['rows']]
    assert d['geoTurn'] and d['lat']=='LNAV'
    p.fill('#vectorHeading','310')
    click("Sim.vector('request')")
    p.fill('#vectorRead','VAW000 Turn right heading 310 true')
    click("Sim.vector('ack')")
    assert p.locator('#vectorRead').is_visible()
    p.fill('#vectorRead',f['no']+' Turn right heading 310 true')
    click("Sim.vector('ack')")
    assert 'MCP HDG' in status.inner_text()
    assert rec()[-1]['lat']=='LNAV'
    hdg(310)
    click("Sim.control('HDG SEL')")
    run(3500)
    x=rec()[-1]
    print('Diverging',x['lat'],x['heading'],x['crossNm'])
    assert x['lat']=='HDG SEL' and x['crossNm']>3
    click("Sim.vector('resume')")
    p.fill('#vectorRead',f['no']+' Resume own navigation intercept SIM DCT')
    click("Sim.vector('ack')")
    assert not p.locator('#vectorRead').count()
    click("Sim.control('LNAV')")
    assert 'LNAV مسلّح' in status.inner_text(),status.inner_text()[-260:]
    hdg(220)
    run(10500)
    r=rec()
    assert any(a['lnavArmed'] and a['lat']=='HDG SEL' for a in r)
    assert any(a.get('vector')=='active' and a['lat']=='HDG SEL' for a in r)
    x=r[-1]
    print('Rejoin',x['lat'],x['heading'],x['course'],x['crossNm'],max(a['crossNm'] for a in r))
    assert x['lat']=='LNAV' and abs(x['crossNm'])<.2 and abs(x['heading']-x['course'])<4
    assert export()['flights'][original['id']]==before['flights'][original['id']]
    assert not errors and source.read_bytes()==raw
    b.close()
