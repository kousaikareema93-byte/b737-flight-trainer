"""Compare pilot drag timing on a saved geographic training descent."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['dep']=='OKKK' and original['arr']=='OJAI' and original['motion']['geo29']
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
    def review():
        go('mission')
        print('Review',p.inner_text('#phaseReason'))
        for j in range(2):
            item=p.locator('.review').nth(j)
            if '□' in item.inner_text():item.tap()
            assert item.get_attribute('aria-pressed')=='true',p.inner_text('#phaseReason')
    def altitude(v):
        go('cockpit')
        field('mcpSet','altitude',v)
        go('sim')
    def advance(rate):
        roll(rate)
        status.filter(has_text='Ⅱ').wait_for(timeout=55000)
        print(status.inner_text()[:270])
    go('sim')
    cue=p.locator('[data-path-energy]')
    if not cue.count():
        roll(32)
        cue.wait_for(timeout=30000)
        p.locator('#clock').tap()
    print('Demand',cue.inner_text().splitlines()[0],status.inner_text()[:170])
    go('cockpit')
    field('tqSet','speedBrake','FLIGHT DETENT')
    go('sim')
    advance(256)
    reports=p.locator('#app li').filter(has_text='SIM CROSS').all_text_contents()
    print('Crossings',reports)
    assert len(reports)==2 and all('IN ALT' in line and 'OVER' not in line for line in reports)
    go('cockpit')
    field('tqSet','speedBrake','DOWN')
    review()
    click('missionAdvance()')
    assert '13 / 16' in p.inner_text('#app')
    ack('Expect approach at OJAI')
    approach=p.locator('[data-arrival-speed]')
    print('Approach',approach.inner_text())
    target=int(re.search(r'VAPP (\d+)',approach.inner_text())[1])
    go('cockpit')
    field('mcpSet','ias',target)
    go('sim')
    roll(8)
    status.filter(has_text=re.compile(r'IAS 1[456]\d\.')).wait_for(timeout=30000)
    p.locator('#clock').tap()
    print('Slowed',status.inner_text()[:190])
    click("Crew.selectGear('DOWN')")
    for pos in [1,2,5,10,15,25,30]:
        assert 'MARGIN OK' in approach.inner_text(),approach.inner_text()
        p.locator('.axisDeck select').select_option(str(pos))
        roll(4)
        approach.filter(has_text=f'FLAPS ACT {pos}.0').wait_for()
        p.locator('#clock').tap()
    go('cockpit')
    field('tqSet','speedBrake','ARMED')
    go('sim')
    advance(64)
    review()
    click('missionAdvance()')
    assert '14 / 16' in p.inner_text('#app')
    result=export()['flights'][fid]
    assert result['missionStep']==13 and not errors and raw==source.read_bytes()
    print('Approach accepted',target,result['nm']-result['motion']['along'])
    b.close()
