"""Private stage 13 import, PM gating, approach, flare and shutdown. No state writes."""
import json,re,sys,os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
parent=os.getenv('PARENT')
original=bundle['flights']['F1797978736794-taxi-845ae095' if parent else bundle['active']]
assert original['no']=='VAW483' and original['missionStep']==12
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
    if not os.getenv("BASE"):assert export()["active"]==bundle["active"]
    go("menu")
    click("activate('"+original["id"]+"')")
    go('sim')
    status=p.locator('#telemetry')

    if os.getenv('FDR'):click('FDR.toggle()')
    print('Start',status.inner_text()[:350])
    print('Pre-GA',p.inner_text('[data-ga-fuel]'))
    def dial(k,v):
        go('cockpit')
        field('mcpSet',k,v)
        go('sim')
    def advance(rate):
        roll(rate)
        status.filter(has_text='Ⅱ').wait_for(timeout=45000)
        print(status.inner_text()[:360])

    if os.getenv('CHECK_RETRY'):
        go('mission')
        click('StageRetry.list()')
        p.locator('[data-retry="13"]').filter(has_text='Intermediate').last.tap()
        go('sim')
        point=max((pt for pt in bundle['practice']['points'] if pt['kind']=='mid' and pt['snap']['id']==original['id']),key=lambda pt:pt['at'])
        print('Restored',status.inner_text()[:460])
        go('mission')
        assert 'GEAR SEL OFF' in p.inner_text('#phaseReason')
        assert 'FLAPS SEL 5' in p.inner_text('#phaseReason')
        out=export()
        assert out['active'] not in bundle['flights']
        assert out['flights'][out['active']]['motion']==point['snap']['motion']
        assert all(pt in out['practice']['points'] for pt in bundle['practice']['points'])
        assert raw==source.read_bytes() and not errors
        print('Retry restored exact motion')
        b.close()
        raise SystemExit
    if not parent:
        go('mission')
        reason=p.inner_text('#phaseReason')
        print('Block',reason)
        for _ in range(3):p.locator('.review').first.tap()
        assert all(x.get_attribute('aria-pressed')=='false' for x in p.locator('.review').all())
        def count(f):return sum(r['stage']==12 and r['kind']=='CHECK' for r in f['crewLog'])
        copy=export()['flights'][original['id']]
        print('Rejected',count(original),count(copy))
        assert copy['motion']['gearSel']=='OFF' and copy['motion']['gearTravel']==1
        go('sim')
        click("Crew.selectGear('DOWN')")
        go('mission')
        print('After DOWN',p.inner_text('#phaseReason'))
        if os.getenv('BASE'):
            assert count(copy)==23
            b.close()
            raise SystemExit
        assert count(copy)==21 and 'GEAR SEL OFF' in reason and 'FLAPS SEL 15' in reason
        assert 'GEAR SEL' not in p.inner_text('#phaseReason')
    else:
        ack('Expect approach at OSDI')
        click("Sim.control('ALT HOLD')")
    go('efb')
    click("Bag.open('LDG')")
    speeds=p.inner_text('[data-ldg]').splitlines()[-1]
    print(speeds)
    go('cdu')
    click("cduKey('PAGE:INDEX')")
    click("cduLsk('4R')")
    assert speeds in p.inner_text('.cdu-display')
    dial('ias',150)
    if parent:
        roll(8)
        status.filter(has_text=re.compile(r'IAS 1[56][0-9]\.')).wait_for(timeout=20000)
        p.locator('#clock').tap()
        click("Crew.selectGear('DOWN')")
        go('cockpit')
        field('tqSet','speedBrake','ARMED')
        go('sim')
    for pos in ([1,2,5,10,15,25] if parent else [25]):
        p.locator('.axisDeck select').select_option(str(pos))
        roll(2)
        p.locator('#quickGS').filter(has_text='FLAPS ACT '+str(pos)+'.0').wait_for()
        p.locator('#clock').tap()
    p.locator('.axisDeck select').select_option('30')
    go('mission')
    assert 'FLAPS ACT 25' in p.inner_text('#phaseReason'),p.inner_text('#phaseReason')
    go('sim')
    if parent:
        roll(2)
        p.locator('#quickGS').filter(has_text='FLAPS ACT 30.0').wait_for()
        p.locator('#clock').tap()
        go('mission')
        print('High',p.inner_text('#phaseReason'))
        assert 'GO AROUND' in p.inner_text('#phaseReason')
        assert p.locator('[onclick="missionAdvance()"]').first.is_disabled()
        go('sim')
        click('Sim.goAround()')
        ack('Going around runway 05R, maintain 5000, expect approach at OSDI')
        from ga74 import configure
        configure(p,click,advance)
        advance(256)
    else:advance(2)
    review()
    click('missionAdvance()')
    assert '14 / 16' in p.inner_text('#app')
    for n in range(14,17):
        if n==14:
            ack('Cleared to land runway 05R')
            dial('altitude',0)
            click("Sim.control('VNAV')")
            if os.getenv('GA'):
                dial('altitude',5000)
                click('Sim.goAround()')
                assert 'GA OUTBOUND' in status.inner_text()
                ack('Going around runway 05R, maintain 5000, expect approach at OSDI')
                from ga74 import configure
                configure(p,click,advance)
                advance(256)
                review()
                click('missionAdvance()')
                ack('Cleared to land runway 05R')
                dial('altitude',0)
                click("Sim.control('VNAV')")
            if os.getenv('MANUAL'):
                roll(8)
                status.filter(has_text=re.compile(r'· 2[23]\d\d FT')).wait_for(timeout=50000)
                p.locator('#clock').tap()
                click("Sim.control('CMD')")
                click("Sim.control('A/T')")
                assert 'MANUAL · CMD OFF' in status.inner_text()
                print('Handoff' ,status.inner_text()[:320])
                assert 'CMD OFF' in status.inner_text() and 'AIR' in status.inner_text()
                roll(2)
                status.filter(has_text=re.compile(r'· 20[45]\d FT')).wait_for(timeout=20000)
                p.locator('[data-axis=both]').press('Home')
                p.get_by_label('YOKE INPUT' ,exact=True).press('ArrowRight')
                status.filter(has_text='GROUND').wait_for()
            else:
                click("Sim.control('SIM FLARE')")
                assert 'FLARE ARMED' in status.inner_text(),p.inner_text('#app')[:450]
                advance(32)
            assert 'GROUND' in status.inner_text()
            if os.getenv('FDR'):
                click('FDR.toggle()')
                with p.expect_download() as dl:click('FDR.save()')
                rec=json.loads(dl.value.path().read_bytes())
                assert rec['id']==original['id']
                rows=[r for part in rec['parts'] for r in part['rows']]
                hit,=[r for r in rows if r['event']=='CONTACT']
                assert hit['impactFpm']>0 and hit['vsFpm']==0
                assert all(a['fuel']>=b['fuel'] and a['time']<=b['time'] for a,b in zip(rows,rows[1:]))
                assert any(r['flare'] for r in rows)==(not bool(os.getenv('MANUAL')))
                print('FDR',len(rows),hit['impactFpm'],[(r['fieldHeightFt'],r['pitch'],r['vsFpm'],r['at'],r['flare']) for r in rows[-5:]])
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
            from taxi_in36 import arrive,charlie
            if os.getenv("CHARLIE"):charlie(p,ack,roll)
            else:arrive(p,ack,roll,check_hold=bool(os.getenv('CHECK_HOLD')))
            print(p.inner_text('#taxiIn'))
            ack('Parking approved at OSDI')
            go('cockpit')
            click("tqSet('parkingBrake')")
            click('startLever(1)')
            assert export()['flights'][original['id']]['sys']['eng1']=='run'
            go('cockpit')
            def ov(k):p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
            if os.getenv('GPU'):
                for action in ('chocks','requestGPU','attachGPU'):click(f"rampAct('{action}')")
                ov('gpu')
                assert 'CABLE ATTACHED' in p.inner_text('#ramp')
                ov('gpu')
                click('startLever(1)')
                assert export()['flights'][original['id']]['sys']['eng1']=='run'
                go('cockpit')
                ov('gpu')
            else:
                ov('apuSelector')
                ov('apuSelector')
                click('pulse(4)')
                ov('apuGen')
            for engine in [1,2]:click(f"startLever({engine})")
            if os.getenv('GPU'):
                print('Services',p.inner_text('[data-ramp-service]'))
                assert 'EXT/EXT' in p.inner_text('[data-ramp-service]')
        if n==16:
            go('cockpit')
            if os.getenv('GPU'):
                ov('gpu')
                click("rampAct('remove')")
                click("rampAct('clear')")
            for k in ['LF','LA','RF','RA','hydElecA','hydElecB',*([] if os.getenv('GPU') else ['apuSelector']),'bat']:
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

    for key,other in bundle['flights'].items():
        if key!=original['id']:assert final['flights'][key]['motion']==other['motion']
    d=final['flights'][original['id']]['motion']
    print('Fuel TD / taxi start / closure',d.get('contactFuel'),d['inbound']['fuel'],d['fuel'],d['inbound'])
    assert d['inbound']['phase']=='DOCKED'
    if os.getenv('MANUAL'):assert any('CONTACT • MANUAL' in x for x in d['events'])
    else:assert any('SIM FLARE ACTIVE' in x for x in d['events'])
    if parent or os.getenv('GA'):
        assert d['attempts']==original['motion']['attempts']+1
        assert any('GA INBOUND' in x for x in d['events'])
    print('Touch',final['flights'][original['id']]['motion']['impact'])
    if os.getenv('TRANSFER'):
        new=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=390,height=844))
        new.on('pageerror',lambda e:errors.append(str(e)))
        new.goto(p.url)
        p=new
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
        p.context.set_offline(True)
        go('io')
        p.locator('[onchange="importFile(this)"]').set_input_files(dict(name='copy.json',mimeType='application/json',buffer=json.dumps(final,ensure_ascii=False).encode()))
        p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
        after=export()
        assert after['practice']==final['practice']
        print('Transfer OK')
    assert raw==source.read_bytes() and not errors
    b.close()
