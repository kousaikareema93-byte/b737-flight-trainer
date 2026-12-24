"""Private stage-10 import, UI recovery, taxi, takeoff and climb. No state writes."""
import json,re,sys,os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['no']=='VAW483' and original['missionStep']==9
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(8000)
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{srv.server_port}/'))
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    assert p.evaluate("caches.has('b737-trainer-v32.36')")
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
    def export():
        go('io')
        with p.expect_download() as dl:click('exportAll()')
        return json.loads(dl.value.path().read_bytes())
    def ack(msg):
        go('sim')
        box=p.locator('#radioBox')
        freq=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
        go('cockpit')
        field('pedSet','com1Standby',freq)
        click("pedSet('swap1')")
        go('sim')
        print('Radio',box.inner_text()[:350])
        click('Sim.readback()')
        assert p.locator('#reply').count(),p.inner_text('#app')[:700]
        p.fill('#reply',msg+' VAW702')
        click('Sim.readback()')
        assert 'CALLSIGN' in box.inner_text()
        p.fill('#reply',msg+' vaw483')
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
    go('io')
    p.locator('[onchange="importFile(this)"]').set_input_files(source)
    p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
    go('sim')
    status=p.locator('#telemetry')
    print('Original',status.inner_text()[:550])
    assert '260.5' in status.inner_text() and '20.0/20.0' in status.inner_text()
    def step(seconds):
        roll(1)
        p.wait_for_timeout(seconds*1000)
        p.locator('#clock').tap()
        print('Sample',status.inner_text()[:410])
    assert 'FLAP OVERSPEED' in status.inner_text()
    if os.getenv('RETRY_CLIMB'):
        go('mission')
        click('StageRetry.list()')
        p.locator('[data-retry="10"]').filter(has_text="Retry Entire Stage").first.tap()
        go('sim')
        print('Retry',status.inner_text()[:650])
        assert '255.3' in status.inner_text() and 'THR HLD' in status.inner_text()
        click("Sim.control('LVL CHG')")
        assert 'LVL CHG • CMD OFF' in p.inner_text('#app'),p.inner_text('#app')[:280]
        ack('Climb to FL350')
        for mode in ('CMD','LNAV','LVL CHG'):click(f"Sim.control('{mode}')")
        step(7)
        assert 'LNAV / LVL CHG' in status.inner_text()
        out=export()
        assert out['active']!=original['id']
        assert out['flights'][original['id']]['motion']==original['motion']
        assert raw==source.read_bytes() and not errors
        b.close()
        raise SystemExit
    step(4)
    assert 'LEVERS 0.0/0.0%' not in status.inner_text()
    click("Sim.control('LNAV')")
    def dial(k,v):
        go('cockpit')
        field('mcpSet',k,v)
        go('sim')
    dial('ias',220)
    step(5)
    saved=export()
    p.reload()
    click("activate('"+original['id']+"')")
    go('sim')
    print('Reload',status.inner_text()[:950])
    assert 'LNAV / LVL CHG' in status.inner_text()
    assert f"{saved['flights'][original['id']]['motion']['fuel']:.1f} KG FUEL" in status.inner_text()
    for pos in (2,1,0):
        p.locator('.axisDeck select').select_option(str(pos))
        roll(2)
        p.locator('#quickGS').filter(has_text='FLAPS ACT '+str(pos)+'.0').wait_for()
        p.locator('#clock').tap()
        print(p.inner_text('#quickGS'))
    roll(8)
    status.filter(has_text=re.compile('· (499[5-9]|5000) FT')).wait_for(timeout=25000)
    p.locator('#clock').tap()
    print('Initial',status.inner_text()[:950])
    dial('altitude',35000)
    click("Sim.control('VNAV')")
    def advance(rate):
        roll(rate)
        status.filter(has_text='Ⅱ').wait_for(timeout=45000)
        print(status.inner_text()[:360])
    advance(256)
    review()
    click('missionAdvance()')
    assert '11 / 16' in p.inner_text('#app'),p.inner_text('#app')[:480]
    for n in range(11,17):
        go("sim")
        if n==11:
            ack('Maintain FL350')
            advance(1024)
            go('mission')
            value=p.locator('#app input[type=number]')
            value.fill(str(original['ofp']['fuel']['land']))
            value.blur()
        if n==12:
            ack('Descend to 5000 feet')
            dial('altitude',5000)
            click("Sim.control('VNAV')")
            advance(256)
        if n==13:
            ack('Expect approach at OSDI')
            dial('ias',150)
            click("Crew.selectGear('DOWN')")
            go('cockpit')
            field('tqSet','flaps',30)
            field('tqSet','speedBrake','ARMED')
            go('sim')
            advance(256)
        if n==14:
            ack('Cleared to land runway 05R')
            dial('altitude',0)
            click("Sim.control('VNAV')")
            advance(16)
            assert 'GROUND' in status.inner_text()
            assert '0.0 NM TO GO' in status.inner_text() and 'ARRIVED' in status.inner_text() and 'TOD IN' not in status.inner_text()
            go('cdu')
            click("cduKey('PAGE:PROG')")
            prog=p.inner_text('.cdu-display')
            print('Landing PROG',prog)
            assert 'TO END' in prog and re.search(r'TO GO NM\s+0\.0',prog)
            go('sim')
            p.locator('[data-axis=both]').press('Home')
            go('cockpit')
            field('tqSet','speedBrake','DOWN')
            field('tqSet','flaps',0)
            go('sim')
            p.locator('[data-axis=toes]').press('End')
            advance(8)
        if n==15:
            ack('Parking approved at OSDI')
            go('cockpit')
            click("tqSet('parkingBrake')")
            for engine in [1,2]:click(f"startLever({engine})")
        if n==16:
            go('cockpit')
            for k in ['LF','LA','RF','RA','hydElecA','hydElecB','bat']:
                p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
            click('pulse(4)')
        review()
        click('missionAdvance()')
        expected=f'{n+1} / 16' if n<16 else '16 / 16 · Complete'
        assert expected in p.inner_text('#app'),p.inner_text('#app')[:360]
        print('Connected stage executed',n)

    final=export()
    assert final['flights'][original['id']]['completed']
    print('Closure',final['flights'][original['id']]['motion'].get('findings'),len(final['practice']['points']))
    assert any(pt.get('timed') for pt in final['practice']['points'])
    assert all(pt in final['practice']['points'] for pt in bundle['practice']['points'])
    fresh=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=390,height=844))
    fresh.on('pageerror',lambda e:errors.append(str(e)))
    fresh.on('dialog',lambda d:d.accept())
    fresh.goto(p.url)
    p=fresh
    go('io')
    p.locator('[onchange="importFile(this)"]').set_input_files(dict(name='copy.json',mimeType='application/json',buffer=json.dumps(final,ensure_ascii=False).encode()))
    p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for(timeout=12000)
    restored=export()
    assert restored['practice']==final['practice']
    assert restored['flights'][original['id']]['completed']
    assert raw==source.read_bytes() and not errors
    print('Roundtrip passed')
    b.close()
