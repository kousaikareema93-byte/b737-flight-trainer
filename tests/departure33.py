"""Replay a completed UI flight from KEEP_PACKAGE, without modifying the original."""
import json,os,re,sys
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

library=os.getenv('LIBRARY')
if library:
    import gzip,base64
    recording=Path('practice.js').read_text().split("const recording='")[1].split("'")[0]
    original=json.loads(gzip.decompress(base64.b64decode(recording)))[8]
else:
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
    if not library:
        go('io')
        p.locator('[onchange="importFile(this)"]').set_input_files(src)
        p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
    status=p.locator('#telemetry')
    def roll(rate):
        p.select_option('#rate',str(rate))
        p.locator('#clock').tap()
    def retry(n):
        if library:
            p.locator('summary').filter(has_text='Independent Practice').first.tap()
            p.select_option('#practiceStage',str(n-1))
            click('PracticeLibrary.start()')
            p.locator('.progress19 bdi').filter(has_text=f'{n} / 16 · ').first.wait_for()
            go('sim')
            return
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
    if library and os.getenv('PRACTICE_LATE'):
        def advance(rate):
            roll(rate)
            status.filter(has_text='Ⅱ').wait_for(timeout=45000)
            print(status.inner_text()[:210])
        def dial(k,v):
            go('cockpit')
            field('mcpSet',k,v)
            go('sim')
        for n in range(int(os.getenv('FIRST_STAGE','11')),17):
            retry(n)
            if n==11:
                ack('Maintain FL350')
                advance(1024)
                go('mission')
                value=p.locator('#app input[type=number]')
                value.fill(str(original['ofp']['fuel']['land']))
                value.blur()
            if n==12:
                ack('Descend to 5400 feet')
                dial('altitude',5400)
                click("Sim.control('VNAV')")
                advance(256)
            if n==13:
                ack('Expect approach at OJAI')
                dial('ias',150)
                click("Crew.selectGear('DOWN')")
                go('cockpit')
                field('tqSet','flaps',30)
                field('tqSet','speedBrake','ARMED')
                go('sim')
                advance(256)
            if n==14:
                ack('Cleared to land runway 08L')
                dial('altitude',0)
                click("Sim.control('VNAV')")
                advance(16)
                assert 'GROUND' in status.inner_text()
                p.locator('[data-axis=both]').press('Home')
                go('cockpit')
                field('tqSet','speedBrake','DOWN')
                field('tqSet','flaps',0)
                go('sim')
                p.locator('[data-axis=toes]').press('End')
                advance(8)
            if n==15:
                ack('Parking approved at OJAI')
                go('cockpit')
                click("tqSet('parkingBrake')")
                for engine in [1,2]:click(f"startLever({engine})")
            if n==16:
                go('cockpit')
                for k in ['LF','RF','apuSelector','bat']:
                    p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
                click('pulse(4)')
            finish()
            expected=f'{n+1} / 16' if n<16 else '16 / 16 · Complete'
            assert expected in p.inner_text('#app'),p.inner_text('#app')[:360]
            print('Independent stage executed',n)
            go('menu')
        b.close()
        raise SystemExit(0)
    if library and os.getenv('PRACTICE_CLIMB'):
        retry(10)
        assert 'POSITIVE RATE' in p.inner_text('[data-climb]')
        click("Crew.selectGear('UP')")
        go('cockpit')
        click("mcpSet('fdL')")
        field('mcpSet','altitude',35000)
        field('mcpSet','ias',250)
        go('sim')
        ack('Climb to FL350')
        for mode in ['CMD','A/T','LNAV','VNAV']:click("Sim.control('"+mode+"')")
        roll(2)
        p.locator('[data-climb]').filter(has_text='GEAR UP').wait_for()
        print(p.inner_text('[data-climb]'))
        for value in ['2','1','0']:
            p.locator('.axisDeck select').select_option(value)
            p.locator('#quickGS').filter(has_text='FLAPS ACT '+value+'.0').wait_for()
        p.locator('#clock').tap()
        roll(256)
        status.filter(has_text='Ⅱ').wait_for(timeout=45000)
        print(status.inner_text()[:400])
        assert abs(int(re.search(r'([0-9]+) FT · [-0-9]+ FPM',status.inner_text())[1])-35000)<50
        finish()
        assert '11 / 16' in p.inner_text('#app')
        print('Independent climb completed')
        b.close()
        raise SystemExit(0)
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
        from alpha_ui import taxi_alpha
        taxi_alpha(p,click,go)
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
    if library:go('menu')
    else:p.get_by_text('Resume Original Flight',exact=True).tap()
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
    if library:go('menu')
    else:p.get_by_text('Resume Original Flight',exact=True).tap()
    go('io')
    with p.expect_download() as d:click('exportAll()')
    flights=json.loads(d.value.path().read_text())['flights']
    if library:
        assert sorted((f['practiceStage'],f['missionStep']) for f in flights.values())==[(7,8),(8,9)]
    else:assert flights[original['id']]==original
    print('Taxi and manual takeoff retries passed, original preserved')
    b.close()
