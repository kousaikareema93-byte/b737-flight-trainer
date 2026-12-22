"""Replay a completed UI flight from KEEP_PACKAGE, without modifying the original."""
import json,os,re,sys
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

src=Path(sys.argv[1])
data=json.loads(src.read_bytes())
original=data['flights'][data['active']]
assert original['completed']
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
    assert p.evaluate("caches.has('b737-trainer-v32.33')")
    p.context.set_offline(True)
    p.reload()
    def click(k):
        p.locator(f'[onclick="{k}"]:visible').first.tap()
        assert not errors,errors
    def go(k):
        click(f"go('{k}')")
        if k=='cockpit':click("FlightDeck.open('all')")
    def field(fn,k,v):
        x=p.locator(f"""[onchange="{fn}('{k}',this.value)"]:visible""").first
        if x.locator('option').count():x.select_option(str(v))
        else:x.fill(str(v));x.blur()
    go('io')
    p.locator('[onchange="importFile(this)"]').set_input_files(src)
    p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
    status=p.locator('#telemetry')
    def roll(rate):
        p.select_option('#rate',str(rate))
        p.locator('#clock').tap()
    distances={}
    for mode in ['auto','reverse','manual']:
        go('mission')
        click('StageRetry.list()')
        p.locator('[data-retry="14"]').filter(has_text='Retry Landing').first.tap()
        go('sim')
        box=p.locator('#radioBox')
        freq=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
        go('cockpit')
        field('pedSet','com1Standby',freq)
        click("pedSet('swap1')")
        go('sim')
        click('Sim.readback()')
        p.fill('#reply','Cleared to land runway '+original['plan']['arrival']+', '+original['no'])
        click('Sim.readback()')
        assert '9/10' in box.inner_text()
        go('cockpit')
        field('mcpSet','altitude',0)
        go('sim')
        for key in ['VNAV','SIM FLARE','PEDALS OFF','AUTO STOP','REV PAIR']:
            click(f"Sim.control('{key}')")
        assert 'AB ARM · REV OFF' in status.inner_text() and 'FLARE ARMED' in status.inner_text()
        roll(64)
        status.filter(has_text='GROUND').wait_for(timeout=25000)
        p.locator('[data-axis=both]').press('Home')
        if mode=='reverse':click("Sim.control('REV PAIR')")
        if mode=='manual':p.locator('[data-axis=toes]').press('End')
        roll(4)
        status.filter(has_text='SB UP').wait_for()
        assert ('AB OFF' if mode=='manual' else 'AB ON') in status.inner_text()
        assert ('REV ON' if mode=='reverse' else 'REV OFF') in status.inner_text()
        status.filter(has_text='Ⅱ').wait_for(timeout=35000)
        assert 'AB OFF · REV OFF' in status.inner_text()
        result=p.locator('[data-landing]').first.inner_text()
        distances[mode]=int(re.search(r'STOP (\d+) m',result)[1])
        print(mode,result)
        go('mission')
        p.get_by_text('Resume Original Flight',exact=True).tap()
    assert distances['manual']<distances['reverse']<=distances['auto']
    go('io')
    with p.expect_download() as d:click('exportAll()')
    assert json.loads(d.value.path().read_text())['flights'][original['id']]==original
    assert not errors
    print('Original unchanged',distances)
    b.close()
