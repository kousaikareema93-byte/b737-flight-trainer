"""Offline stage 14 retry from a recorded engineering flight, controlled go-around count."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['no'] in ('VAW861','VAW483') or (original.get('engineeringRun') and original['dep']=='OMAA' and original['arr']=='OEJN')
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
    click('StageRetry.list()')
    p.locator('[data-retry="14"]').filter(has_text='Retry Entire Stage').first.tap()
    library=export()
    f=library['flights'][library['active']]
    point=next(x['snap'] for x in bundle['practice']['points'] if x['kind']=='start' and x['stage']==13 and x['snap']['id']==original['id'])
    assert f['id'] not in bundle['flights'] and point['motion']==f['motion']
    go('sim')
    if lab:assert 'REC' in p.locator('#fdrStatus').inner_text()
    else:click('FDR.toggle()')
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
    count=int(os.getenv('MISSES','0'))
    print('Initial',point['motion']['fuel'],point['motion']['time'],point['plan']['arrival'])
    try:
        for i in range(count+1):
            ack('Cleared to land runway '+f['plan']['arrival'])
            if i==count:break
            if os.getenv('LOW_ENTRY'):
                altitude(0)
                click("Sim.control('VNAV')")
                roll(4)
                status.filter(has_text=re.compile(r'· 1[567]\d\d FT · -')).wait_for(timeout=55000)
                p.locator('#clock').tap()
                print('Descending entry',status.inner_text()[:180])
                altitude(3000)
            print('Estimate',p.inner_text('[data-ga-fuel]'))
            click('Sim.goAround()')
            assert 'GA OUTBOUND' in status.inner_text(),status.inner_text()
            ack('Going around runway '+f['plan']['arrival']+', maintain 3000, expect approach at '+f['arr'])
            def cue(label):
                line=p.locator('[data-ga-step]').first.inner_text()
                print(line)
                assert label in line
            if os.getenv('OMIT'):
                advance(256)
                cue('F15 OUT')
                advance(256)
                cue('MISSED')
                go('mission')
                reason=p.inner_text('#phaseReason')
                print('Rejected',reason)
                assert 'GA CONFIG' in reason and '13 / 16' in p.inner_text('#app')
                assert p.locator('[onclick="missionAdvance()"]').first.is_disabled()
                assert not errors
                sys.exit(0)
            from ga74 import configure
            configure(p,click,advance)
            advance(256)
            assert 'SIM FINAL' in p.locator('[data-watch="nd"]').text_content()
            review()
            click('missionAdvance()')
            assert '14 / 16' in p.inner_text('#app'),p.inner_text('#app')[:300]
        altitude(0)
        click("Sim.control('VNAV')")
        brakes=os.getenv('BRAKING')
        if brakes:
            assert brakes in ('full','auto','rev')
            click("Sim.control('PEDALS OFF')")
            click("Sim.control('REV PAIR')")
            assert 'REV OFF' in status.inner_text() and 'TOUCHDOWN REQUIRED' in p.inner_text('body')
            if brakes!='full':
                click("Sim.control('AUTO STOP')")
                assert 'AB ARM' in status.inner_text()
        click("Sim.control('SIM FLARE')")
        assert 'FLARE ARMED' in status.inner_text(),status.inner_text()
        advance(32)
        assert 'GROUND' in status.inner_text()
        if brakes:
            p.locator('[data-axis=both]').press('Home')
            if brakes=='full':p.locator('[data-axis=toes]').press('End')
            if brakes=='rev':
                click("Sim.control('REV PAIR')")
                assert 'REV ON' in status.inner_text()
            advance(8)
            print('Roll',p.locator('[data-landing]').first.inner_text()[:210])
            assert 'AB OFF' in status.inner_text() and 'REV OFF' in status.inner_text()
            assert export()['flights'][f['id']]['motion']['stop']>0
    finally:
        go('sim')
        with p.expect_download() as dl:click('FDR.save()')
        if os.getenv('SAVE_RECORD'):dl.value.save_as(os.environ['SAVE_RECORD'])
        rows=[r for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
        print('Observed',len(rows),sorted(set(r['ga'] for r in rows)),rows[-1]['time'],rows[-1]['fuel'])
    hit,=[r for r in rows if r['event']=='CONTACT']
    assert not count or {1,2}<=set(r['ga'] for r in rows)
    out=export()
    assert out['flights'][original['id']]['motion']==original['motion']
    assert all(x in out['practice']['points'] for x in bundle['practice']['points'])
    assert out['flights'][f['id']]['motion']['attempts']==point['motion']['attempts']+count
    assert not errors and source.read_bytes()==raw
    print('CONTACT',count,hit['fuel'],hit['time'],hit['impactFpm'],hit['gs'],hit['flapAct'])
    b.close()
