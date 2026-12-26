"""Replay export 7, actual intermediate stage 14 snapshot, no injected state."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['no'] in ('VAW861','VAW483')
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
    go('mission')
    click('StageRetry.list()')
    p.locator('[data-retry="14"]').filter(has_text='Intermediate').first.tap()
    library=export()
    f=library['flights'][library['active']]
    point=next(x['snap'] for x in bundle['practice']['points'] if x['kind']=='mid' and x['stage']==13 and x['snap']['id']==original['id'])
    assert f['id'] not in bundle['flights'] and point['motion']==f['motion']
    go('sim')
    click('FDR.toggle()')
    status=p.locator('#telemetry')
    def run(rate):
        p.select_option('#rate',str(rate))
        p.locator('#clock').tap()
    manual=os.getenv('MANUAL')
    experiment=os.getenv('ISOLATE')
    if experiment:
        assert experiment in ['coupled','atOff','idle','hand']
        if experiment=='hand':click("Sim.control('CMD')")
        if experiment!='coupled':click("Sim.control('A/T')")
        if experiment=='idle':p.locator('[data-axis=both]').press('Home')
        run(4)
        status.filter(has_text=re.compile(r'· [34]\d\d FT ·')).wait_for(timeout=24000)
        p.locator('#clock').tap()
    elif manual:
        click("Sim.control('CMD')")
        click("Sim.control('A/T')")
        assert 'CMD OFF' in status.inner_text()
        run(2)
        status.filter(has_text=re.compile(r'· [56]\d FT ·')).wait_for(timeout=50000)
        p.locator('[data-axis=both]').press('Home')
        p.get_by_label('PITCH',exact=True).press('ArrowRight')
    else:
        run(8)
        p.locator('[data-handoff]').wait_for(timeout=30000)
        click("Sim.control('SIM FLARE')")
        run(2)
    if not experiment:status.filter(has_text='GROUND').wait_for(timeout=30000)
    click('FDR.toggle()')
    with p.expect_download() as dl:click('FDR.save()')
    rec=json.loads(dl.value.path().read_bytes())
    assert rec['id']==f['id']
    rows=[r for part in rec['parts'] for r in part['rows']]
    if experiment:
        tick,=[r for r in rows if abs(r['time']-point['motion']['time']-10)<.001]
        assert tick['at']==(experiment=='coupled') and tick['ap']==(experiment!='hand')
        if experiment=='idle':assert all(e['lever']==0 for e in tick['engines'])
        print('Probe',experiment,*(round(tick[k],3) for k in ('ias','altFt','vsFpm','pitch','pathDeg','fuel')),tick['engines'][0]['lever'])
        assert source.read_bytes()==raw and not errors
        b.close()
        raise SystemExit
    hit,=[r for r in rows if r['event']=='CONTACT']
    assert hit['forces']['preContact']['vsFpm']==-hit['impactFpm']
    ticks=[r for r in rows if r['event']=='TICK']
    assert ticks and all(r['forces']['dragN']>0 for r in ticks)
    print('Mode',manual or 'assist',len(rows),'contact',hit['impactFpm'],hit['gs'],hit['pitch'],hit['fuel'])
    print('IAS',min(r['ias'] for r in ticks),max(r['ias'] for r in ticks),'pitch',ticks[0]['pitch'])
    if manual:assert all(not r['ap'] and not r['at'] and not r['flare'] for r in ticks)
    else:assert any(r['flare'] for r in rows)
    out=export()
    assert original['motion']==out['flights'][original['id']]['motion']
    assert all(x in out['practice']['points'] for x in bundle['practice']['points'])
    assert source.read_bytes()==raw and not errors
    b.close()
