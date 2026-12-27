"""Check manual approach reference on a real saved approach or an actual stage retry."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['no'] in ('VAW861','VAW483')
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
    if original['completed']:
        go('mission')
        click('StageRetry.list()')
        p.locator('[data-retry="13"]').filter(has_text='Retry Entire Stage').first.tap()
    library=export()
    f=library['flights'][library['active']]
    assert f['missionStep']==12
    if original['completed']:
        assert f['id'] not in bundle['flights']
        point=next(x['snap'] for x in bundle['practice']['points'] if x['kind']=='start' and x['stage']==12 and x['snap']['id']==original['id'])
        assert point['motion']==f['motion']
    mass=f['loadsheet']['zfw']+f['motion']['fuel']
    go('efb')
    click("Bag.open('LDG')")
    report=p.inner_text('[data-ldg]')
    print(f['no'],mass,report)
    go('cdu')
    click("cduKey('PAGE:INDEX')")
    click("cduLsk('4R')")
    def key(n):click("cduKey('"+n+"')")
    def enter(val):
        for c in val:key(c)
        click("cduLsk('4R')")
    for flap in (30,40):
        ref=math.ceil(1.3*math.sqrt(2*mass*9.80665/(1.225*124*(1.50+.035*flap)))*3600/1852)
        assert str(flap)+' / '+str(ref)+' / ' in report
        enter(str(flap)+'/'+str(ref-1))
        assert 'CHECK SIM VREF' in p.inner_text('#app'),p.inner_text('.cdu-display')
        key('CLR')
        for _ in range(6):key('CLR')
        enter(str(flap)+'/'+str(ref))
        screen=p.inner_text('.cdu-display')
        print(screen)
        assert str(flap)+'/'+str(ref) in screen and 'SIM VAPP' in screen
        app=int(re.search(r'SIM VAPP (\d+)',screen)[1])
        assert f'{flap} / {ref} / {app}' in report
        if flap==30 and os.getenv('CHECK_CONFLICT'):
            go('sim')
            p.locator('.axisDeck select').select_option('40')
            assert 'CHECK APPROACH REF' in p.inner_text('[data-arrival-speed]')
            assert not p.locator('[data-balance]').count()
            go('cockpit')
            assert 'CHECK APPROACH REF' in p.inner_text('#labTrim')
            go('sim')
            p.locator('.axisDeck select').select_option('30')
            assert 'CHECK APPROACH REF' not in p.inner_text('[data-arrival-speed]')
            go('cdu')
            click("cduKey('PAGE:INDEX')")
            click("cduLsk('4R')")
            print('Conflicting F40 selection flagged and cleared')
    go('sim')
    assert 'VREF '+str(ref)+' KT' in p.locator('[data-watch=pfd]').text_content()
    assert 'SIM F40' in p.inner_text('[data-arrival-speed]')
    assert export()['flights'][f['id']]['mcp']['ias']==f['mcp']['ias']
    go('cockpit')
    mcp=p.locator("""[onchange="mcpSet('ias',this.value)"]:visible""").first
    mcp.fill(str(app));mcp.blur()
    go('sim')
    assert 'MCP IAS '+str(app)+' · MATCH' in p.inner_text('[data-arrival-speed]')
    assert source.read_bytes()==raw and not errors
    b.close()
