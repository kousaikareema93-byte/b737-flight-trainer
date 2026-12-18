"""Ground source transfer through visible UI. No state injection."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
import os,json
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport=dict(width=360,height=780),is_mobile=True,has_touch=True)
    p.set_default_timeout(5000)
    errors=[]
    warnings=[]
    def dialog(d):
        if 'متابعة الانقطاع' in d.message:
            warnings.append(d.message)
            if cancel:
                d.dismiss()
                return
        d.accept()
    cancel=False
    p.on('dialog',dialog)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{server.server_port}/'))
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    def ov(k):
        p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
        assert not errors,errors
    def check(src,nav=True):
        row=p.locator('[data-buses]').first.inner_text()
        for i,k in enumerate('LR',1):
            assert f'{src} → BUS {i}' in row,row
            state=p.locator(f'[data-irs={k}]').first.inner_text()
            assert ('NAV AVAILABLE' in state)==nav,state
        return row
    for c in ["go('assign')","assignCustom()","Sim.enable()","go('cockpit')","FlightDeck.open('all')"]:tap(c)
    for k in ['bat','gpu','irsL','irsL','irsR','irsR']:ov(k)
    for c in ['runClock()', "go('cdu')","cduKey('PAGE:INDEX')","cduLsk('2L')","cduKey('NEXT')","cduLsk('4L')","cduKey('PREV')","cduLsk('4R')","pulse(4)","go('cockpit')","FlightDeck.open('all')"]:tap(c)
    assert 'OFF / OFF' in check('EXT')
    cancel=True
    ov('gpu')
    assert len(warnings)==1
    check('EXT')
    for k in ['apuSelector','apuSelector']:ov(k)
    tap('pulse(4)')
    ov('apuGen')
    assert 'APU / APU' in check('EXT')
    for _ in range(3):
        ov('gpu');check('APU')
        ov('gpu');check('EXT')
    ov('gpu');check('APU')
    assert len(warnings)==1
    ov('apuGen');check('APU')
    assert len(warnings)==2
    cancel=False
    ov('apuGen');check('OFF')
    cancel=True
    ov('bat');check('OFF')
    assert 'IRS L/R' in warnings[-1]
    cancel=False
    ov('bat');check('OFF',False)
    ov('apuGen');check('APU',False)
    lab=p.locator('#trainingLabs summary')
    if lab.count():lab.first.tap()
    tap("scenario('tie')")
    tap("go('mission')")
    check('OFF',False)
    tap("scenario('tie')")
    check('APU',False)
    tap("go('io')")
    with p.expect_download() as out:tap('exportAll()')
    f=next(iter(json.loads(out.value.path().read_text())['flights'].values()))
    events=[e for e in f['crewLog'] if e['kind']=='POWER']
    assert len(events)==15,events
    print('PASS repeated EXT/APU, cancelled losses, DC retention, total loss, no auto-align, log',len(events))
