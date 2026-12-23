"""Private stage-9 import, UI recovery, taxi, takeoff and climb. No state writes."""
import json,re,sys,os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['no']=='VAW483' and original['missionStep'] in (8,9)
retry=original['missionStep']==9
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(8000)
    p.goto(f'http://127.0.0.1:{srv.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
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
    go('mission')
    if retry:
        click('StageRetry.list()')
        p.locator('[data-retry="9"]').filter(has_text="Retry Entire Stage").first.tap()
        copy=export()
        assert copy['active']!=bundle['active']
        original=copy['flights'][copy['active']]
        assert original['missionStep']==8
        go('mission')
    print(p.inner_text('#phaseReason'))
    assert '73.00°' in p.inner_text('#phaseReason')
    assert p.locator('[onclick="missionAdvance()"]:visible').first.is_disabled()
    go('sim')
    click("tqSet('parkingBrake')")
    click('retryTaxi()')
    reset=export()['flights'][original['id']]
    assert reset['missionStep']==7 and reset['motion']['course']==121 and reset['motion']['radio']==2
    assert reset['motion']['fuel']==original['motion']['fuel']
    assert reset['fmc']['v']==original['fmc']['v']
    print('Reset confirmed',reset['motion']['fuel'])
    if retry:
        go('cockpit')
        field('pedSet','squawk','2276')
    ack('Taxi via Alpha hold short runway 12L')
    click("tqSet('parkingBrake')")
    thrust=p.locator('[data-axis=both]')
    for _ in range(8):thrust.press('ArrowUp')
    roll(2)
    p.locator('#groundMap div').filter(has_text=re.compile(r'^[56]\d m TO LIMIT')).wait_for(timeout=60000)
    p.locator('#clock').tap()
    thrust.press('Home')
    p.locator('[data-axis=toes]').press('End')
    p.locator('#clock').tap()
    p.locator('#groundMap div').filter(has_text='GS 0.0 KT').wait_for()
    print('Hold',p.inner_text('#groundMap')[:145])
    review()
    click('missionAdvance()')
    if retry:
        go('sim')
        p.fill('#initialSIM','5000')
        click("Sim.control('STEP CLIMB')")
    ack('Runway 12L cleared for takeoff'+(' climb to 5000' if retry else ''))
    p.locator('[data-axis=toes]').press('Home')
    if retry:
        go('cockpit')
        field('mcpSet','altitude',5000)
    go('cdu')
    click("cduKey('PAGE:N1 LIMIT')")
    for cmd in ["cduLsk('1R')","cduLsk('1L')","cduKey('EXEC')"]:click(cmd)
    assert 'ACT N1' in p.inner_text('.cdu-display'),p.inner_text('.cdu-display')
    review()
    go('sim')
    click("Sim.control('A/T')")
    click("Sim.control('TO/GA')")
    status=p.locator('#telemetry')
    assert 'SIM N1' in status.inner_text(),p.inner_text('#app')[:900]
    roll(2)
    pitch=p.get_by_label('PITCH',exact=True)
    pitch.scroll_into_view_if_needed()
    box=pitch.bounding_box()
    status.filter(has_text='ROTATE').wait_for(timeout=45000)
    p.mouse.move(box['x']+box['width']*.76,box['y']+box['height']/2)
    p.mouse.down()
    try:status.filter(has_text='Ⅱ').wait_for()
    finally:p.mouse.up()
    print('Departure',status.inner_text()[:450])
    assert 'AIR' in status.inner_text() and 'V2' in status.inner_text()
    go('mission')
    click('missionAdvance()')
    assert '10 / 16' in p.inner_text('#app')
    go('sim')
    assert 'POSITIVE RATE' in p.inner_text('[data-climb]')
    click("Crew.selectGear('UP')")
    if os.getenv('MARGIN'):
        assert retry and 'THR HLD' in status.inner_text()
        roll(8)
        status.filter(has_text='Ⅱ').wait_for(timeout=30000)
        print('Margin',status.inner_text()[:600])
        assert 'IAS 245.' in status.inner_text() and 'THR HLD' in status.inner_text()
        assert 'GEAR UP' in status.inner_text()
        assert raw==source.read_bytes() and not errors
        b.close()
        raise SystemExit
    if not retry:ack('Climb to FL350')
    go('cockpit')
    field('mcpSet','altitude',5000 if retry else 35000)
    field('mcpSet','ias',250)
    go('sim')
    for mode in ['CMD','LNAV','VNAV']:click("Sim.control('"+mode+"')")
    roll(2)
    p.locator('[data-climb]').filter(has_text='GEAR UP').wait_for()
    for value in ['2','1','0']:
        p.locator('.axisDeck select').select_option(value)
        p.locator('#quickGS').filter(has_text='FLAPS ACT '+value+'.0').wait_for()
    p.locator('#clock').tap()
    if retry:
        roll(64)
        status.filter(has_text='CONTACT DEPARTURE').wait_for(timeout=30000)
        print('Initial',status.inner_text()[:350])
        ack('Climb to FL350')
        go('cockpit')
        field('mcpSet','altitude',35000)
        go('sim')
        if 'ALT INTV' in status.inner_text():click("Sim.control('ALT INTV')")
        elif 'ALT HOLD' in status.inner_text():click("Sim.control('VNAV')")
    roll(256)
    status.filter(has_text='Ⅱ').wait_for(timeout=50000)
    print('Climb',status.inner_text()[:390])
    review()
    click('missionAdvance()')
    assert '11 / 16' in p.inner_text('#app')
    result=export()
    flight=result['flights'][original['id']]
    if retry:
        assert result['flights'][bundle['active']]['motion']['time']==bundle['flights'][bundle['active']]['motion']['time']
    assert flight['missionStep']==10
    if retry:assert flight['motion']['clearanceHistory'][:2]==original['motion']['clearanceHistory'][:2]
    else:assert flight['motion']['clearanceHistory'][:5]==original['motion']['clearanceHistory']
    assert all(pt in result['practice']['points'] for pt in bundle['practice']['points'])
    assert raw==source.read_bytes() and not errors
    print('Passed replay to cruise' if retry else 'Passed original ID to cruise',len(result['practice']['points']))
    b.close()
