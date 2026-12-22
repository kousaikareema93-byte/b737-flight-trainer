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
    def retry(n):
        go('mission')
        click('StageRetry.list()')
        p.locator(f'[data-retry="{n}"]').filter(has_text="Retry Entire Stage").first.tap()
        go("sim")
    def ack(reply):
        box=p.locator('#radioBox')
        freq=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
        go('cockpit')
        field('pedSet','com1Standby',freq)
        click("pedSet('swap1')")
        go('sim')
        click('Sim.readback()')
        p.fill('#reply',reply+', '+original['no'])
        click('Sim.readback()')
    def finish():
        go('mission')
        for j in range(2):p.locator(".review").nth(j).tap()
        click('missionAdvance()')
    rwy=original['plan']['departure']
    card=original['efb']['external']
    retry(8)
    assert 'GS 0.0 KT' in status.inner_text()
    ack("Taxi via Alpha hold short runway "+rwy)
    go('mission')
    assert p.locator('[onclick="missionAdvance()"]:visible').first.is_disabled()
    go("cockpit")
    field("pedSet","xpdr","ALT ON")
    click("tqSet('parkingBrake')")
    go("sim")
    p.locator(".axisDeck select").select_option(str(original['fmc']['v']['flaps']))
    thrust=p.locator("[data-axis=both]")
    if os.getenv('LONG_ALPHA'):
        import time
        click("Sim.control('ALPHA')")
        pedals=p.locator('[data-axis=toes]')
        tiller=p.locator('[data-axis=tiller]')
        cdp=p.context.new_cdp_session(p)
        def steer(target):
            if target==steer.last:return
            if target:
                tiller.scroll_into_view_if_needed()
                r=tiller.bounding_box()
                touch=dict(x=r['x']+8+(r['width']-16)*(target+100)/200,y=r['y']+r['height']/2)
                cdp.send("Input.dispatchTouchEvent",dict(type='touchMove' if steer.last else 'touchStart',touchPoints=[touch]))
            else:cdp.send("Input.dispatchTouchEvent",dict(type='touchEnd',touchPoints=[]))
            steer.last=target
        steer.last=0
        for stop in [140,320]:
            pedals.press('Home')
            thrust.press('Home')
            for _ in range(7):thrust.press('ArrowUp')
            roll(2)
            deadline=time.monotonic()+80
            while True:
                row=p.inner_text('#groundMap')
                m=float(re.search(r'SIM · ([0-9.]+) m · A1',row)[1])
                angle=float(re.search(r'HDG Δ ([0-9.]+)',row)[1])*(-1 if '° LEFT' in row else 1)
                assert time.monotonic()<deadline and 'OFF ALPHA' not in row and 'MISSED A1' not in row,row
                desired=8 if m<140 else -8 if m<286 else 0
                steer(17 if angle<desired-0.6 else -17 if angle>desired+0.6 else 0)
                if m>=stop:break
                p.wait_for_timeout(120)
            thrust.press('Home')
            pedals.press('End')
            p.locator('#groundMap div').filter(has_text='GS 0.0 KT').wait_for()
            steer(0)
            print(p.inner_text('#groundMap')[:230])
            assert 'STOP VERIFIED' in p.inner_text('#groundMap')
            if stop==140:
                p.locator('#clock').tap()
                go('mission')
                assert p.locator('[onclick="missionAdvance()"]:visible').first.is_disabled()
                go('sim')
    else:
        thrust.press("Home")
        for _ in range(8):thrust.press("ArrowUp")
        roll(2)
        p.locator("#groundMap div").filter(has_text=re.compile(r"^[56]\d m TO LIMIT")).wait_for(timeout=45000)
        p.locator('#clock').tap()
        thrust.press("Home")
        p.locator("[data-axis=toes]").press("End")
        p.locator('#clock').tap()
        p.locator("#groundMap div").filter(has_text="GS 0.0 KT").wait_for()
    print("Taxi stopped",p.inner_text("#groundMap")[:125])
    finish()
    p.get_by_text('Resume Original Flight',exact=True).tap()
    retry(9)
    click("Sim.control('A/T')")
    click("Sim.control('TO/GA')")
    assert 'TOWER' in p.inner_text('#app')
    click("Sim.control('A/T')")
    ack("Runway "+rwy+" cleared for takeoff")
    p.locator("[data-axis=toes]").press("Home")
    go("cockpit")
    for _ in range(40):
        pos=float(re.search(r'ACT ([0-9.]+) · FMC',p.inner_text('#app'))[1])
        if pos==float(card['trim']):break
        click('trimMove(1)' if pos<float(card['trim']) else 'trimMove(-1)')
    field("mcpSet","altitude",original["ofp"]["intercept"])
    field("mcpSet","ias",card["v2"])
    go("sim")
    click("Company.send('cabin')")
    p.fill('#companyReply',original["no"]+' PAX '+str(original["pax"]))
    click('Company.reply()')
    go('mission')
    for j in range(2):p.locator(".review").nth(j).tap()
    go('sim')
    thrust.press('End')
    roll(2)
    if os.getenv('RTO'):
        status.filter(has_text='80 KNOTS').wait_for(timeout=40000)
        click("Sim.control('RTO')")
        p.locator('[data-axis=toes]').press('End')
        p.locator('#groundMap').filter(has_text='RTO STOP').wait_for(timeout=25000)
        print(p.inner_text('#groundMap')[:140])
        assert 'GS 0.0 KT' in p.inner_text('#groundMap')
        go('mission')
        assert p.locator('[onclick="missionAdvance()"]:visible').first.is_disabled()
        print("Rejected takeoff stopped and climb blocked")
        b.close()
        raise SystemExit(0)
    pitch=p.get_by_label("PITCH",exact=True)
    pitch.scroll_into_view_if_needed()
    box=pitch.bounding_box()
    status.filter(has_text='ROTATE').wait_for(timeout=60000)
    p.mouse.move(box["x"]+box["width"]*.76,box["y"]+box["height"]/2)
    p.mouse.down()
    try:status.filter(has_text='Ⅱ').wait_for()
    finally:p.mouse.up()
    assert 'AIR' in status.inner_text() and 'MANUAL' in status.inner_text()
    print(status.inner_text()[:500])
    go("mission")
    click('missionAdvance()')
    assert '10 / 16' in p.inner_text('#app')
    p.get_by_text('Resume Original Flight',exact=True).tap()
    go('io')
    with p.expect_download() as d:click('exportAll()')
    assert json.loads(d.value.path().read_text())['flights'][original['id']]==original
    print('Taxi and manual takeoff retries passed, original preserved')
    b.close()
