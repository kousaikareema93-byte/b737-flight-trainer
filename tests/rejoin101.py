"""UI recovery of VAW757 Android descent export, no state mutation."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['no']=='VAW757' and (original['motion']['along']>original['nm'] or original['missionStep']==15 and original['motion']['inbound']['phase']=='DOCKED')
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
    def stage(n):
        review()
        click('missionAdvance()')
        print('Stage',n,p.inner_text('#phaseReason') if p.locator('#phaseReason').count() else '')
        assert str(n+1)+' / 16' in p.inner_text('#app') or n==16 and '16 / 16 · Complete' in p.inner_text('#app')
    if original['missionStep']!=15:
        go('sim')
        print(status.inner_text()[:480])
        click("Sim.control('REJOIN')")
        print('Route',p.inner_text('[data-sim-arrival]'))
        saved=export()['flights'][fid]['motion']
        for k in ('dr','fuel','time','heading','alt','speed','along','cross'):
            assert saved[k]==original['motion'][k]
        p.reload()
        go('menu')
        click("activate('"+fid+"')")
        go('sim')
        assert 'SIM BASE' in status.inner_text()
        if os.getenv('CHECK_CDU'):
            assert re.search(r'64[.]0 NM +TO GO',status.inner_text()),status.inner_text()[:330]
            nd=p.locator('[data-watch="nd"]').first.text_content()
            print('ND',nd[:180])
            assert 'SIM BASE' in nd
            go('cdu')
            for page,words in [('LEGS',['SIM BASE','SIM JOIN','RWY 34C','NO AIRAC']),('PROG',['TO SIM BASE','64.0'])]:
                click(f"cduKey('PAGE:{page}')")
                shown=p.inner_text('.cdu-display')
                print(page,' '.join(shown.split()))
                assert all(w in shown for w in words)
            go('sim')
            if os.getenv('CDU_ONLY'):
                b.close()
                sys.exit(0)
        advance(64)
        print('After',status.inner_text()[:620])
        stage(12)
        ack('Expect approach at OEJN')
        app=p.locator('[data-arrival-speed]')
        target=int(re.search(r'VAPP (\d+)',app.inner_text())[1])
        go('cockpit')
        field('mcpSet','ias',target)
        go('sim')
        roll(8)
        status.filter(has_text=re.compile(r'IAS 1[456]\d\.')).wait_for(timeout=30000)
        p.locator('#clock').tap()
        click("Crew.selectGear('DOWN')")
        for pos in (15,25,30):
            print('Flap',pos,app.inner_text()[:110])
            p.locator('.axisDeck select').select_option(str(pos))
            roll(4)
            app.filter(has_text=f'FLAPS ACT {pos}.0').wait_for()
            p.locator('#clock').tap()
        go('cockpit')
        field('tqSet','speedBrake','ARMED')
        go('sim')
        advance(64)
        stage(13)
        ack('Cleared to land runway 34C')
        if os.getenv('APP_SIM'):
            go('cockpit')
            p.select_option('#jumpPanel','mcp')
            click("Crew.set('ilsExercise')")
            if os.getenv('NAV_MANUAL'):
                p.select_option('#jumpPanel','all')
                panel=p.locator('[data-sim-nav]:visible').first
                freq,course=re.search(r'(\d+\.\d+) MHz · (\d+)°T',panel.inner_text()).groups()
                click("Crew.navSet('manual',0)")
                for i,side in [(1,'L'),(2,'R')]:
                    for key,value in [(f'NAV{i} STBY',freq),('COURSE '+side,course)]:
                        x=p.locator(f'[aria-label="{key}"]:visible').first
                        x.fill(value)
                        x.blur()
                    click(f"Crew.navSet('swap',{i-1})")
                assert panel.inner_text().count('TUNED')==2
                print('SIM tuned',freq,course)
            go('sim')
            click("Sim.control('APP')")
            advance(16)
            print('PFD',' '.join(p.locator('#pfd').text_content().split())[:250])
            assert 'G/S' in p.locator('#pfd').text_content()
            atGate=export()['flights'][fid]['motion']
            print('SIM ILS capture',atGate['lat'],atGate['vert'],atGate['alt'],atGate['course'],atGate['cross'])
            assert atGate['lat']=='LOC' and atGate['vert']=='G/S' and abs(atGate['course']-340)<.1 and atGate['alt']<=126
            go('sim')
        else:
            altitude(0)
            click("Sim.control('VNAV')")
            advance(16)
        click("Sim.control('SIM FLARE')")
        advance(4)
        assert 'GROUND' in status.inner_text()
        p.locator('[data-axis=both]').press('Home')
        go('cockpit')
        field('tqSet','speedBrake','DOWN')
        field('tqSet','flaps',0)
        go('sim')
        p.locator('[data-axis=toes]').press('End')
        advance(8)
        stage(14)
        from taxi_in36 import arrive
        arrive(p,ack,roll,'34C')
        ack('Parking approved at OEJN')
        go('cockpit')
        click("tqSet('parkingBrake')")
        p.locator("""[onclick^="ovAction('apuGen'"]:visible""").first.tap()
        for n in (1,2):click(f'startLever({n})')
        stage(15)
        if os.getenv("RESULT"):Path(os.environ["RESULT"]+".park").write_text(json.dumps(export()))
    go('cockpit')
    for key in ('LF','RF','LA','RA','hydElecA','hydElecB','apuSelector','bat'):
        p.locator(f"""[onclick^="ovAction('{key}'"]:visible""").first.tap()
    click('pulse(4)')
    stage(16)
    after=export()
    if os.getenv("RESULT"):Path(os.environ["RESULT"]).write_text(json.dumps(after))
    assert raw==source.read_bytes() and not errors
    assert after['flights'][fid]['completed']
    assert all(after['flights'][k]==v for k,v in before['flights'].items() if k!=fid)
    print('Complete',fid,[(k,after['flights'][fid]['motion'].get(k)) for k in ('contactFuel','impact','lateral','offset','stop','fuel')])
    b.close()
