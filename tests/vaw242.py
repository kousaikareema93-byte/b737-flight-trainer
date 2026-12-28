"""Exact VAW242 saved descent, Chromium UI only."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['id']=='F1798401070681-3pyixa' and original['no']=='VAW242'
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
    go('cdu')
    click("cduKey('PAGE:DES')")
    print(p.inner_text('.cdu-display').replace('\n',' '))
    print(p.locator('[data-fms-values]').text_content())
    go('sim')
    if 'REC' not in p.inner_text('#fdrStatus'):click('FDR.toggle()')
    print('Start',p.inner_text('#telemetry')[:200])
    print(p.inner_text('[data-sim-des]'))
    assert 'DRAG REQUIRED' in p.inner_text('#telemetry')
    go('cockpit')
    p.locator('''[onchange="tqSet('speedBrake',this.value)"]:visible''').first.select_option('FLIGHT DETENT')
    go('sim')
    print('After pilot action',p.inner_text('[data-sim-des]'))
    p.select_option('#rate','256')
    p.locator('#clock').tap()
    p.locator('#telemetry').filter(has_text='Ⅱ').wait_for(timeout=42000)
    print('Stop',p.inner_text('#telemetry')[:230])
    with p.expect_download() as dl:click('FDR.save()')
    rows=[r for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
    print('Descent FDR',[(round(r['altFt']),round(r['vsFpm']),round(r['ias']),r['spoiler']) for r in rows[::150]])
    end=export()['flights'][fid]
    d=end['motion']
    print('END',d['alt'],d['gs'],d['speed'],d['vs'],d['vert'],end['nm']-d['along'],d['fuel'],len(rows))
    assert not errors and source.read_bytes()==raw
    assert end['missionStep']==11 and abs(d['alt']-3000)<20 and d['air']
    assert d['vert']=='VNAV' and d['vnavLevel']==3000
    assert end['nm']-d['along']>=9.6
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
    go('cockpit')
    field('tqSet','speedBrake','DOWN')
    review()
    click('missionAdvance()')
    assert '13 / 16' in p.inner_text('#app')
    ack('Expect approach at OBBI')
    approach=p.locator('[data-arrival-speed]')
    print('Approach',approach.inner_text())
    target=int(re.search(r'VAPP (\d+)',approach.inner_text())[1])
    go('cockpit')
    field('mcpSet','ias',target)
    go('sim')
    roll(8)
    status.filter(has_text=re.compile(r'IAS 1[456]\d\.')).wait_for(timeout=30000)
    p.locator('#clock').tap()
    print('Slowed',status.inner_text()[:190])
    click("Crew.selectGear('DOWN')")
    for pos in [1,2,5,10,15,25,30]:
        assert 'MARGIN OK' in approach.inner_text(),approach.inner_text()
        p.locator('.axisDeck select').select_option(str(pos))
        roll(4)
        approach.filter(has_text=f'FLAPS ACT {pos}.0').wait_for()
        p.locator('#clock').tap()
    go('cockpit')
    field('tqSet','speedBrake','ARMED')
    go('sim')
    advance(64)
    review()
    click('missionAdvance()')
    assert '14 / 16' in p.inner_text('#app')
    result=export()['flights'][fid]
    assert result['missionStep']==13 and not errors and raw==source.read_bytes()
    print('Approach accepted',target,result['nm']-result['motion']['along'])
    b.close()
