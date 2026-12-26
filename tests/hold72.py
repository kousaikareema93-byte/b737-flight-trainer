"""Export 8. Exercise the actual stopped clock, not a manufactured checkpoint."""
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
    assert p.evaluate("caches.has('b737-trainer-"+os.getenv('BUILD','v32.36')+"')")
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
    go('sim')
    axis=lambda k:p.locator('[data-axis='+k+']').first
    row=p.locator('[data-inbound]')
    def show():print(row.inner_text(),axis('toes').input_value(),p.inner_text('#clock'))
    show()
    assert 'LEFT -7.1' in row.inner_text()
    def touch(k,right=True):
        el=axis(k)
        el.tap(position={'x':el.bounding_box()['width']-3 if right else 3,'y':10})
    if not os.getenv("OLD"):
        overview=p.locator('#taxiIn svg').get_attribute('viewBox')
        for i in range(3):
            click('Sim.zoomGround()')
            assert (p.locator('#taxiIn svg').get_attribute('viewBox')==overview)==(i==2)
        click("Sim.focusGround()")
        for w,h in [(320,640),(390,844),(412,915),(640,320),(844,390),(915,412),(360,780)]:
            p.set_viewport_size(dict(width=w,height=h))
            p.wait_for_timeout(100)
            for el in p.locator('#taxiIn svg, .axisDeck input, .axisDeck button, [data-inbound], .arrivalATC, #taxiIn p').all():
                r=el.bounding_box()
                assert r and r['x']>=-1 and r['y']>=-1 and r['x']+r['width']<=w+1 and r['y']+r['height']<=h+1,(w,h,r,el.get_attribute("class"))
            print("Layout",w,h)
        c=p.context.new_cdp_session(p)
        fingers=[]
        for i,k in enumerate(('toeL','toeR')):
            r=axis(k).bounding_box()
            fingers.append(dict(id=i+1,x=r['x']+r['width']-4,y=r['y']+r['height']/2))
            c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=fingers))
        p.wait_for_timeout(700)
        assert axis("toes").input_value()=="100"
        c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        assert axis("toes").input_value()=="100"
        touch('toes',False)
        if os.getenv("LAYOUT"):sys.exit()
    touch('toes')
    show()
    p.locator('.axisDeck [onclick="Sim.start()"]').first.tap()
    p.wait_for_timeout(1300)
    show()
    if os.getenv('OLD'):
        assert axis('toes').input_value()=='0' and 'GS 4.2' in row.inner_text()
        sys.exit()
    assert 'GS 0.0' in row.inner_text()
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
        p.fill('#reply',msg+' vaw861')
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
    assert axis('toes').input_value()=='100'
    click("Sim.focusGround()")
    touch('toes',False)
    p.select_option('#rate','4')
    click('TaxiIn.requestTow()')
    def wait(expr):
        try:p.wait_for_function("""expr=>{
          const text=document.querySelector('[data-inbound]').innerText;
          return new RegExp(expr).test(text)
        }""",arg=expr,timeout=20000)
        finally:show()
    wait('LEFT 20.0 m · GS 0.0')
    def power(n):
        el=axis('both')
        el.tap(position={'x':8+(el.bounding_box()['width']-16)*n/100,'y':10})
        print('THR',el.input_value())
    def stop():
        power(0)
        touch('toes')
        p.wait_for_timeout(500)
        show()
    power(5)
    roll(2)
    wait('LEFT [4-5]\\.')
    stop()
    assert 'VACATED' in p.inner_text('#taxiIn')
    click('Sim.start()')
    assert 'VACATED' in p.inner_text('#taxiIn')
    with p.expect_download() as dl:click('FDR.save()')
    frames=[r for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
    assert any(r['event'].startswith('RUN REJECT') for r in frames)
    ticks=[r for r in frames if r['event']=='TICK']
    assert all(any(event in r['event'] for r in frames) for event in ('RUN REJECT','PAUSE','H_OVERRUN','OFF_ROUTE'))
    assert all(abs(b['time']-a['time']-.1)<.0001 for a,b in zip(ticks,ticks[1:]))
    print('FDR',len(ticks),ticks[0]['gs'],ticks[0]['brakeL'],ticks[0]['brakeR'])
    assert any(r['gs']==0 and r['time']-original['motion']['time']<=2 for r in ticks)
    ack('Taxi via Bravo to stand S1')
    touch('toes',False)
    power(5)
    roll(4)
    wait('LEFT 4[0-3]')
    power(3)
    wait('LEFT [2-4]\\.')
    stop()
    assert 'DOCKED' in p.inner_text('#taxiIn')
    for n in (15,16):
        if n==15:
            ack('Parking approved at OTHH')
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
    assert final['flights'][original['id']]['motion']['impact']==original['motion']['impact']
    assert all(x in final['practice']['points'] for x in bundle['practice']['points'])
    assert not errors and raw==source.read_bytes()
