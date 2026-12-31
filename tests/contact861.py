"""Replay export 7, actual intermediate stage 14 snapshot, no injected state."""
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
    lab=os.getenv('LAB')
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
    early=os.getenv('EARLY_CONFIG')
    p.locator('[data-retry="14"]').filter(has_text='Retry Entire Stage' if early else 'Intermediate').first.tap()
    library=export()
    f=library['flights'][library['active']]
    point=next(x['snap'] for x in bundle['practice']['points'] if x['kind']==('start' if early else 'mid') and x['stage']==13 and x['snap']['id']==original['id'])
    assert f['id'] not in bundle['flights'] and point['motion']==f['motion']
    go('sim')
    if lab:assert 'REC' in p.locator('#fdrStatus').inner_text()
    else:click('FDR.toggle()')
    if os.getenv('VIEWS109'):
        from views109 import check
        check(p)
        for _ in range(3):click("Sim.control('APP')")
        with p.expect_download() as download:click('FDR.save()')
        rows=[r for part in json.loads(download.value.path().read_bytes())['parts'] for r in part['rows']]
        denied=[r for r in rows if r['event'].startswith('MODE REJECT APP')]
        assert len(denied)==3
        assert all(abs(sum(x['tankKg'])-x['fuel'])<.001 for x in denied)
        after=export()
        count=after['flights'][after['active']]['motion']['errors']-f['motion']['errors']
        print('denials',len(denied),'error delta',count)
        assert count==1
        assert not errors,errors
        b.close()
        sys.exit(0)
    status=p.locator('#telemetry')
    if os.getenv('PFD_SOURCE'):
        assert original['arr']=='OTHH' and original['plan']['arrival']=='34R'
        pfd=p.locator('[data-watch=pfd]')
        assert pfd.locator('[data-alt-target]').text_content()=='12 FT'
        assert pfd.locator('[data-alt-source]').text_content()=='SIM RWY'
        p.get_by_text('الارتفاع البنفسجي · PFD',exact=True).tap()
        assert 'عتبة المدرج' in p.locator('.watch details[open]').inner_text()
        print('PFD 34R target and source verified')

    def run(rate):
        p.select_option('#rate',str(rate))
        p.locator('#clock').tap()
    manual=os.getenv('MANUAL')
    experiment=os.getenv('ISOLATE')
    if experiment:
        assert experiment in ['coupled','atOff','idle','hand']
        if experiment=='hand':click("Sim.control('CMD')")
        if experiment!='coupled':click("Sim.control('A/T')")
        if experiment=='idle':p.locator('[data-axis=both]').press('Home')
        run(int(os.getenv('PROBE_RATE','4')))
        status.filter(has_text=re.compile(r'· [34]\d\d FT ·')).wait_for(timeout=35000)
        p.locator('#clock').tap()
    elif manual:
        if early:
            assert os.getenv('TRIM_CHECK')
            if f['motion']['radio']==8:
                box=p.locator('#radioBox')
                freq=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
                go('cockpit')
                standby=p.locator("""[onchange="pedSet('com1Standby',this.value)"]:visible""").first
                if standby.locator('option').count():standby.select_option(freq)
                else:standby.fill(freq);standby.blur()
                click("pedSet('swap1')")
                go('sim')
                click("Sim.readback()")
                p.fill('#reply','Cleared to land runway '+f['plan']['arrival']+' '+f['no'])
                click("Sim.readback()")
                assert '9/10' in box.inner_text(),box.inner_text()
            p.locator('.axisDeck select').select_option(os.environ['TOUCH_FLAP'])
            speed=re.search(r'VAPP (\d+) KT',p.inner_text('[data-arrival-speed]'))[1]
            go('cockpit')
            for name,val in [('ias',speed),('altitude','0')]:
                box=p.locator(f"""[onchange="mcpSet('{name}',this.value)"]:visible""").first
                box.fill(val)
                box.blur()
            go('sim')
            if not os.getenv('FROM_TOP'):
                click("Sim.control('VNAV')")
                run(16)
                print(status.inner_text()[:200])
                status.filter(has_text=re.compile(r'· (?:9\d\d|10\d\d) FT · -')).wait_for(timeout=50000)
                p.locator('#clock').tap()
                print('Before transfer',status.inner_text()[:180])
        click("Sim.control('CMD')")
        click("Sim.control('A/T')")
        assert 'CMD OFF' in status.inner_text()
        touch=os.getenv('TOUCH_FLAP')
        if touch:
            assert touch in ('30','40')
            p.locator('.axisDeck select').select_option(touch)
        if os.getenv('TRIM_CHECK'):
            balance=p.locator('[data-balance] bdi').inner_text()
            print('Balance',balance)
            go('cockpit')
            print('Console',p.inner_text('#labTrim').splitlines()[-5:])
            target=re.search(r'→ ([0-9.]+)',balance)[1]
            assert 'SIM F'+touch+' · '+target in p.inner_text('#labTrim')
            assert 'MATCH' not in p.inner_text('#labTrim')
            delta=round((float(target)-f['tq']['labTrim'])*10)
            for _ in range(abs(delta)):click('trimMove(1)' if delta>0 else 'trimMove(-1)')
            assert 'ACT '+target in p.inner_text('#labTrim')
            go('sim')
            power=round(float(re.search(r'LEVERS ([0-9.]+)',balance)[1]))
            power+=int(os.getenv("PILOT_LEVER_DELTA","0"))
            lever=p.locator('[data-axis=both]')
            lever.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
            rect=lever.bounding_box()
            for offset in (0,1,-1):
                p.touchscreen.tap(rect['x']+8+(rect['width']-16)*power/100+offset,rect['y']+rect['height']/2)
                print('Power',power,lever.input_value(),rect)
                if int(lever.input_value())==power:break
            assert abs(int(lever.input_value())-power)<=1
        if os.getenv('FROM_TOP'):
            assert early and touch
            if os.getenv('CENTER_ROLL'):
                roll=p.locator('#controls input[aria-label=ROLL]').first
                print('ROLL before tap',roll.locator('..').inner_text())
                roll.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
                roll.tap()
                assert roll.input_value()=='0'
            if os.getenv('BANK_MS'):
                run(1)
                roll=p.locator('#controls input[aria-label=ROLL]').first
                roll.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
                box=roll.bounding_box()
                cd=p.context.new_cdp_session(p)
                point=dict(x=box['x']+8+(box['width']-16)*31/60,y=box['y']+box['height']/2)
                cd.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[point]))
                print('Roll pulse',roll.input_value())
                p.wait_for_timeout(int(os.environ['BANK_MS']))
                cd.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
                assert roll.input_value()=='0'
                p.locator('#clock').tap()
            run(8)
            try:
                status.filter(has_text=re.compile(r'· [12]\d\d FT ·')).wait_for(timeout=65000)
            except Exception:
                print('Descent interrupted',status.inner_text()[:250])
                if '▶' in status.inner_text():p.locator('#clock').tap()
                with p.expect_download() as dl:click('FDR.save()')
                dl.value.save_as(os.environ['SAVE_RECORD'])
                raise
            p.locator('#clock').tap()
            print('Manual gate',status.inner_text()[:185])
            if os.getenv('TREND'):
                cue=p.locator('[data-final-trend]').first.inner_text()
                print('Trend',cue)
                assert 'SIM PROJECTED' in cue and 'DRIFT' in cue
        run(2)
        status.filter(has_text=re.compile(r'· [56]\d FT ·')).wait_for(timeout=50000)
        p.locator('#clock').tap()
        if touch:
            run(1)
            yoke=p.get_by_label('YOKE INPUT',exact=True)
            lever=p.locator('[data-axis=both]')
            yoke.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
            def pos(el,u,n):
                rect=el.bounding_box()
                y=rect['y']+rect['height']/2
                assert 0<y<780,rect
                return dict(x=rect['x']+8+(rect['width']-16)*u,y=y,id=n)
            session=p.context.new_cdp_session(p)
            points=[pos(lever,0,1),pos(yoke,19/30,2)]
            session.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=points))
        else:
            p.locator('[data-axis=both]').press('Home')
            run(1)
            p.get_by_label('YOKE INPUT',exact=True).focus()
            for _ in range(int(os.getenv('PULL','1'))):
                p.keyboard.down('ArrowRight')
    else:
        if os.getenv('NO_AT'):click("Sim.control('A/T')")
        run(8)
        p.locator('[data-handoff]').wait_for(timeout=30000)
        if os.getenv('OVERRIDE_TEST'):
            click("Sim.control('REV PAIR')")
            assert p.locator('[data-stop-mode=reverse]:visible').first.get_attribute('aria-pressed')=='false'
            p.get_by_text('SIM • TOUCHDOWN REQUIRED',exact=False).first.wait_for()
        if os.getenv('PREARM'):
            level=os.getenv('AB_LEVEL','3')
            p.locator('[data-auto-level]:visible').first.select_option(level)
            armed=p.locator('[data-auto-state]:visible').first.inner_text()
            print('Before flare',armed)
            assert level+' · ARM' in armed
        click("Sim.control('SIM FLARE')")
        run(2)
    if not experiment:status.filter(has_text='GROUND').wait_for(timeout=30000)
    if manual and touch:session.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    elif manual:p.keyboard.up('ArrowRight')
    if os.getenv('BRAKE_TEST'):
        assert not manual
        if os.getenv('PREARM_INTERLOCK'):
            assert os.getenv('PREARM')
            levers=p.locator('[data-axis=both]')
            levers.press('Home')
            levers.press('PageUp')
            assert int(levers.input_value())>0
            state=p.locator('[data-auto-state]:visible').first.inner_text()
            print('Paused, thrust',levers.input_value(),state)
            assert 'WAIT IDLE' in state and 'ACTIVE' not in state
        if os.getenv('OVERRIDE_TEST'):
            lever=p.locator('[data-axis=both]')
            lever.tap(position={'x':3,'y':8})
            assert lever.input_value()=='0'
        else:p.locator('[data-axis=both]').press('Home')
        pedals=p.locator('[data-axis=toes]')
        if os.getenv('AUTO_TEST'):
            level=os.getenv('AB_LEVEL','3')
            if not os.getenv('PREARM'):
                p.locator('[data-auto-level]:visible').first.select_option(level)
            print('After touchdown',p.locator('[data-auto-state]:visible').first.inner_text())
            assert 'ACTIVE' in p.locator('[data-auto-state]:visible').first.inner_text()
            if os.getenv('REV_TEST'):
                click("Sim.control('REV PAIR')")
                assert p.locator('[data-stop-mode=reverse]:visible').first.get_attribute('aria-pressed')=='true'
        elif os.getenv('HALF'):
            pedals.press('Home')
            for _ in range(5):pedals.press('PageUp')
            assert pedals.input_value()=='50',pedals.input_value()
        else:pedals.press('End')
        run(4)
        if os.getenv('OVERRIDE_TEST'):
            status.filter(has_text=re.compile(r'GS 1[01]\d\.')).wait_for()
            pedals.scroll_into_view_if_needed()
            rect=pedals.bounding_box()
            finger=p.context.new_cdp_session(p)
            finger.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[
                dict(x=rect['x']+rect['width']-4,y=rect['y']+rect['height']/2)]))
            assert pedals.input_value()=='100'
        try:
            status.filter(has_text='ROLL END · GS <1 KT').wait_for(timeout=15000)
            assert 'GS 1.0 KT' not in status.inner_text()
            if os.getenv('OVERRIDE_TEST'):
                finger.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
                assert pedals.input_value()=='0'
            print('Roll telemetry',status.inner_text().split(' · GS ',1)[1].split(' · M ')[0])
        except Exception:
            print('Roll timeout',status.inner_text(),p.locator('#app').inner_text()[:900],errors)
            if '▶' in status.inner_text():p.locator('#clock').tap()
            if os.getenv('SAVE_RECORD'):
                with p.expect_download() as dl:click('FDR.save()')
                dl.value.save_as(os.environ['SAVE_RECORD']+'.failed')
            raise
        if '▶' in status.inner_text():p.locator('#clock').tap()
    click('FDR.toggle()')
    with p.expect_download() as dl:click('FDR.save()')
    if os.getenv("SAVE_RECORD"):dl.value.save_as(os.environ["SAVE_RECORD"])
    rec=json.loads(dl.value.path().read_bytes())
    assert rec['id']==f['id']
    rows=[r for part in rec['parts'] for r in part['rows']]
    if experiment:
        assert not lab or all(r['aoaDeg'] is not None for r in rows if r['event']=='TICK' and r['air'])
        tick,=[r for r in rows if abs(r['time']-point['motion']['time']-10)<.001]
        assert tick['at']==(experiment=='coupled') and tick['ap']==(experiment!='hand')
        if experiment=='idle':assert all(e['lever']==0 for e in tick['engines'])
        print('Lab',tick['gs'],tick['aoaDeg'],tick['engines'][0]['n1'])
        print('Probe',experiment,*(round(tick[k],3) for k in ('ias','altFt','vsFpm','pitch','pathDeg','fuel')),tick['engines'][0]['lever'])
        assert source.read_bytes()==raw and not errors
        b.close()
        raise SystemExit
    hit,=[r for r in rows if r['event']=='CONTACT']
    assert hit['forces']['preContact']['vsFpm']==-hit['impactFpm']
    if os.getenv('VERIFY_RWY'):
        rw=hit['runwayContact']
        assert rw['arr']==original['arr'] and rw['runway']==original['plan']['arrival']
        assert abs(rw['alongM']-(hit['alongNm']-original['nm'])*1852)<.001
        assert abs(rw['crossM']-hit['crossNm']*1852)<.001
        print('SIM runway',rw)
    if os.getenv('BRAKE_TEST'):
        braking=[x for x in rows if x['time']>hit['time'] and x['event']=='TICK']
        gaps=[b['time']-a['time'] for a,b in zip([hit]+braking,braking)]
        print('Roll ticks, max gap, end GS, distance m',len(gaps),max(gaps),braking[-1]['gs'],(braking[-1]['alongNm']-hit['alongNm'])*1852)
        assert len(gaps)>50 and all(abs(t-.1)<1e-6 for t in gaps)
        assert braking[-1]['gs']<1
        if os.getenv('AUTO_TEST'):
            assert braking[0]['autoLevel']==level and braking[0]['forces']['autoTarget']=={'1':1.25,'2':1.75,'3':2.5,'MAX AUTO':3.5}[level]
            if os.getenv('OVERRIDE_TEST'):
                switch=next(i for i,x in enumerate(braking) if not x['forces']['rolloutDelta']['auto'])
                assert switch>0 and all(not x['autoBrake'] and x['forces']['braking']==1 for x in braking[switch:])
                events=[r['event'] for r in rows]
                for key in ('REV PAIR REJECT • SIM • TOUCHDOWN REQUIRED','AUTO STOP ON','SIM AUTOBRAKE OFF • MANUAL BRAKE'):
                    assert events.count(key)==1,key
                    print(key)
                assert braking[switch]['forces']['autoDisarm']=='MANUAL BRAKE'
                print('Auto ticks before touch pedal takeover',switch,'manual',len(braking)-switch)
            else:assert all(x['forces']['rolloutDelta']['auto'] for x in braking)
            assert all((x['forces']['rolloutDelta']['reverse']>0)==bool(os.getenv('REV_TEST')) for x in braking)
            assert not braking[-1]['reverse'] and not braking[-1]['autoBrake']
        else:assert all(x['forces']['braking']>0 for x in braking)
    ticks=[r for r in rows if r['event']=='TICK' and r['air']]
    assert ticks and all(r['forces']['dragN']>0 for r in ticks)
    if manual:print('Inputs',[(r['fieldHeightFt'],r['stick'],r['engines'][0]['lever']) for r,last in zip(rows[1:],rows) if r['air'] and (last['stick']!=r['stick'] or last['engines'][0]['lever']!=r['engines'][0]['lever'])][-8:])
    print('Contact',hit['ias'],hit['aoaDeg'],hit['pathDeg'],hit['engines'][0]['n1'])
    print('Mode',manual or 'assist',len(rows),'contact',hit['impactFpm'],hit['gs'],hit['pitch'],hit['fuel'])
    print('IAS',min(r['ias'] for r in ticks),max(r['ias'] for r in ticks),'pitch',ticks[0]['pitch'])
    if manual and touch:
        assert hit['flapAct']==int(touch)
        assert any(r['stick']>0 and all(e['lever']==0 for e in r['engines']) for r in ticks)
    if manual:assert any(r['stick']>0 for r in ticks), 'No elevator input recorded'
    if manual and os.getenv('FROM_TOP'):
        assert early and ticks[0]['fieldHeightFt']>2900
        assert all(not r['ap'] and not r['at'] and not r['flare'] for r in ticks)
    elif manual and early:
        assert any(r['ap'] for r in ticks)
        ticks=ticks[next(i for i,r in enumerate(ticks) if not r['ap'] and not r['at']):]
        assert ticks[0]['fieldHeightFt']>700 and ticks[0]['flapAct']==int(touch)
    if manual:assert all(not r['ap'] and not r['at'] and not r['flare'] for r in ticks)
    else:assert any(r['flare'] for r in rows)
    if lab:
        active=[r for r in ticks if r['forces']['flareAT']]
        if manual or os.getenv('NO_AT'):
            assert not active and not hit['forces']['flareAT']
            if os.getenv('NO_AT'):
                assert all(not r['at'] for r in ticks)
                assert all(r['engines'][i]['lever']==point['tq']['thrust'+str(i+1)] for i in (0,1) for r in ticks)
        else:
            assert active and any(r['forces']['retard'] for r in active)
            for i in (0,1):
                levers=[r['engines'][i]['lever'] for r in active+[hit]]
                assert all(x>=y for x,y in zip(levers,levers[1:])) and levers[-1]==0
            print('Retard height',next(r['fieldHeightFt'] for r in active if r['forces']['retard']))
    out=export()
    assert original['motion']==out['flights'][original['id']]['motion']
    assert all(x in out['practice']['points'] for x in bundle['practice']['points'])
    assert source.read_bytes()==raw and not errors
    b.close()
