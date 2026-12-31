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
    assert p.evaluate("caches.has('b737-trainer-v32.36')")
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
        if os.getenv('CHECK_CALL'):
            before=re.search(r'([0-9]+)/10',box.inner_text())[1]
            for wrong in ['VAW141','VAW1400']:
                p.fill('#reply',reply+', '+wrong)
                click('Sim.readback()')
                assert 'CALLSIGN' in box.inner_text() and before+'/10' in box.inner_text(),box.inner_text()
            print('Rejected both incorrect callsigns',before)
        p.fill('#reply',reply+', '+original['no'].lower())
        click('Sim.readback()')
    def finish():
        go('mission')
        for j in range(2):p.locator(".review").nth(j).tap()
        click('missionAdvance()')
    rwy=original['plan']['departure']
    card=original['efb']['external']
    if library and os.getenv('CHECK_N1'):
        retry(9)
        # Detached diagnosis only. No edits to the active mission or its checkpoints.
        rows=p.evaluate('''()=>[{}, {heading:4},{taxi:.04},{taxiOffset:.006},{atHold:false},{alphaLong:true},{heading:4,runwayMetres:10,gs:20}].map(change=>{
          const f=structuredClone(f0()),d=f.motion;
          Object.assign(d,change);
          if(change.heading)d.heading=Air.end(f,false).heading+change.heading;
          return [holdIssues(f),requiresGroundReset(f),crewReady(f,8),departureIssues(f).some(x=>x.includes('PM • Before takeoff'))]
        })''')
        assert not rows[0][0] and not rows[0][1] and not rows[0][2] and rows[0][3],rows
        assert all(r[0] and r[1] for r in rows[1:6]) and rows[-1][1],rows
        print('Detached hold guards',rows)
        go('mission')
        assert p.locator('[onclick="missionAdvance()"]:visible').first.is_disabled()
        go('cdu')
        click("cduKey('PAGE:INDEX')")
        click("cduLsk('1R')")
        print(p.inner_text('.cdu-display'))
        click("cduLsk('1R')")
        print('After 1R',p.inner_text('.cdu-display'))
        assert 'NO PERFORMANCE DATA' not in p.inner_text('#app')
        assert str(card['n1']) in p.inner_text('.cdu-display')
        click("cduLsk('1L')")
        click("cduKey('EXEC')")
        assert 'ACT N1' in p.inner_text('.cdu-display')
        go('sim')
        ack('Runway '+rwy+' cleared for takeoff')
        assert '4/10' in p.inner_text('#radioBox')
        print('Accepted correct Tower readback and ACT N1')
        b.close()
        raise SystemExit(0)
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
        if os.getenv('MANUAL_INTERCEPT'):
            import time
            click("Sim.control('LNAV')")
            click("Sim.control('A/T')")
            roll(4)
            wheel=p.locator('.mobileColumn svg').first
            wheel.scroll_into_view_if_needed()
            r=wheel.bounding_box()
            unit=max(.25,min(r['width']/420,r['height']/260))
            x=r['x']+r['width']/2
            y=r['y']+r['height']/2
            p.mouse.move(x,y)
            p.mouse.down()
            p.mouse.move(x-25*3*unit,y+6*4*unit)
            deadline=time.monotonic()+55
            peak=0
            try:
                while True:
                    text=p.inner_text('[data-climb]')
                    delta,xtk=map(float,re.search(r'Δ (-?[0-9.]+)° · XTK (-?[0-9.]+)',text).groups())
                    peak=max(peak,abs(xtk))
                    assert 'Pilot Flying' in text and 'CMD OFF' in status.inner_text() and time.monotonic()<deadline,text
                    if delta>=-3:
                        print('Manual crossing heading',text)
                        break
                    p.wait_for_timeout(150)
                # Keep turning past the leg bearing to reduce cross-track error.
                while delta<18:
                    text=p.inner_text('[data-climb]')
                    delta=float(re.search(r'Δ (-?[0-9.]+)°',text)[1])
                    assert time.monotonic()<deadline,text
                    p.wait_for_timeout(120)
                p.mouse.move(x,y+6*4*unit)
                while True:
                    text=p.inner_text('[data-climb]')
                    xtk=float(re.search(r'XTK (-?[0-9.]+)',text)[1])
                    assert time.monotonic()<deadline and 'CMD OFF' in status.inner_text(),text
                    if abs(xtk)<.20:break
                    p.wait_for_timeout(150)
                print('Manual XTK closing',peak,xtk,status.inner_text()[:330])
                p.mouse.move(x+18*3*unit,y+6*4*unit)
                while True:
                    text=p.inner_text('[data-climb]')
                    delta,xtk=map(float,re.search(r'Δ (-?[0-9.]+)° · XTK (-?[0-9.]+)',text).groups())
                    assert time.monotonic()<deadline and 'CMD OFF' in status.inner_text(),text
                    if delta<2:break
                    p.wait_for_timeout(80)
                p.mouse.move(x,y+6*4*unit)
                p.wait_for_timeout(550)
                text=p.inner_text('[data-climb]')
                print('Manual intercept',text,status.inner_text()[:350])
                delta,xtk=map(float,re.search(r'Δ (-?[0-9.]+)° · XTK (-?[0-9.]+)',text).groups())
                assert abs(delta)<4 and abs(xtk)<.25 and 'CMD OFF' in status.inner_text()
            finally:p.mouse.up()
            p.locator('#clock').tap()
            assert 'GEAR UP' in p.inner_text('[data-climb]')
            modes=['CMD','VNAV']
        else:modes=['CMD','A/T','LNAV','VNAV']
        for mode in modes:click("Sim.control('"+mode+"')")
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
    if os.getenv('XPDR_TEST'):
        field("pedSet","xpdr","STBY")
        go("sim")
        p.locator('#clock').tap()
        print('XPDR',p.get_by_text('Pedestal · XPDR → ALT ON',exact=False).first.inner_text()[:170])
        assert 'GS 0.0 KT' in status.inner_text()
        go('cockpit')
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
    if os.getenv('RTO')=='auto':
        click("Sim.control('ARM RTO')")
        assert 'SIM RTO · ARMED' in p.inner_text('#app')
    thrust.press('End')
    roll(2)
    if os.getenv('RTO'):
        status.filter(has_text='80 KNOTS').wait_for(timeout=40000)
        click("Sim.control('RTO')")
        if os.getenv('RTO')=='auto':
            assert 'SIM RTO ACTIVE' in p.inner_text('#app')
            print('SIM RTO ACTIVE without pedal input')
        else:p.locator('[data-axis=toes]').press('End')
        p.locator('#groundMap').filter(has_text='RTO STOP').wait_for(timeout=25000)
        print(p.inner_text('#groundMap')[:140])
        assert 'GS 0.0 KT' in p.inner_text('#groundMap')
        go('mission')
        assert p.locator('[onclick="missionAdvance()"]:visible').first.is_disabled()
        print("Rejected takeoff stopped and climb blocked")
        b.close()
        raise SystemExit(0)
    pitch=p.get_by_label("YOKE INPUT",exact=True)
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
