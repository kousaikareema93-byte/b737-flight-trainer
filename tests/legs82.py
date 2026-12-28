"""VAW574 climb through a lower MCP stop and active SIM LEGS limit."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert (original.get('engineeringRun') and original['dep']=='OMAA' and original['arr']=='OEJN')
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
    assert all(x in before['practice']['points'] for x in bundle['practice']['points'])
    go('menu')
    click("activate('"+original['id']+"')")
    go('mission')
    click("StageRetry.list()")
    p.locator('[data-retry="10"]').filter(has_text='Intermediate').last.tap()
    f=export()['flights']
    f=next(x for k,x in f.items() if k not in bundle['flights'])
    d=f['motion']
    print('retry',f['no'],d['alt'],d['vert'])
    assert d in [x['snap']['motion'] for x in bundle['practice']['points'] if x['stage']==9]
    go('sim')
    assert 'REC' in p.locator('#fdrStatus').inner_text()
    go('cdu')
    def key(k):click("cduKey('"+k+"')")
    def lsk(k):click("cduLsk('"+k+"')")
    def enter(v):
        for k in v:key(k)
        lsk('1R')
    def display():return p.inner_text('.cdu-display')
    def altitude(ft):
        go('cockpit')
        x=p.locator("""[onchange="mcpSet('altitude',this.value)"]:visible""").first
        x.fill(str(ft));x.blur()
        go('sim')
    def roll(rate):
        p.select_option('#rate',str(rate))
        p.locator('#clock').tap()
    def stop():
        p.locator('#clock').tap()
        print(status.inner_text()[:192])
    key('PAGE:LEGS')
    if os.getenv('NEGATIVE85'):
        def reject(value,msg):
            enter(value)
            print(value,p.inner_text('.cdu-scratch'))
            assert msg in p.inner_text('.cdu-scratch')
            key('CLR')
            for _ in value:key('CLR')
        reject('230/','ENTER ALT FIRST')
        enter('240/FL310B')
        key('EXEC')
        reject('400/','CHECK SPD/ALT')
        reject('/FL350','CHECK SPD/ALT')
        reject('/320A290B','CHECK SPD/ALT')
        assert 'MOD' not in display() and '240/FL310B' in display()
        saved=export()['flights'][f['id']]
        assert saved['fmc']['limits']['0']=='240/FL310B'
        assert raw==source.read_bytes() and not errors
        print('Rejected edits kept active limit')
        b.close()
        raise SystemExit(0)
    limit='230/290A320B' if os.getenv('BAND84') or os.getenv('PARTIAL85') else '230/FL320B'
    enter(limit)
    print(display())
    assert 'MOD' in display()
    lsk('6L')
    assert limit not in display()
    if os.getenv('PARTIAL85'):
        enter('240/FL310B')
        key('EXEC')
        enter('230/')
        print('Speed edit',display().replace('\n',' '))
        assert '230/FL310B' in display()
        enter('/290A320B')
        assert '230/290A320B' in display()
        lsk('6L')
        assert '240/FL310B' in display()
        enter('/290A320B')
        assert '240/290A320B' in display()
        enter('230/')
    else:
        enter(limit)
    key('EXEC')
    assert limit in display() and 'MOD' not in display()
    if os.getenv('BAND84'):
        altitude(28800)
        print('Conflict',p.inner_text('[data-gates]').splitlines()[0])
        assert 'TDX01 MCP LIMIT' in p.inner_text('[data-gates]')
    altitude(30000)
    status=p.locator('#telemetry')
    roll(16)
    status.filter(has_text=re.compile(r' · (2999\d|3000\d) FT ·')).wait_for(timeout=15000)
    p.wait_for_timeout(350)
    stop()
    print('Level',p.inner_text('[data-gates]'))
    assert limit in p.inner_text('[data-gates]')
    assert 'VNAV ALT' in p.locator('[data-watch=pfd]').text_content()
    altitude(35000)
    click("Sim.control('ALT INTV')")
    go('cdu')
    key('PAGE:LEGS')
    key('DEL')
    lsk('1R')
    assert 'MOD' in display() and limit not in display()
    go('sim')
    roll(256)
    status.filter(has_text=re.compile(r' · 33\d{3} FT ·')).wait_for(timeout=30000)
    stop()
    go('cdu')
    key('PAGE:LEGS')
    key('EXEC')
    print('Stale deletion',display().replace('\n',' '))
    assert 'RECHECK ACTIVE LEG' in display()
    key('CLR')
    lsk('6L')
    assert limit in display() and 'MOD' not in display()
    go('sim')
    with p.expect_download() as dl:click('FDR.save()')
    rows=[r for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
    edits=[r for r in rows if r['event'].startswith('CDU LEGS')]
    print('ACT/MOD',[(r['event'],r['fms'].get('legLimit')) for r in edits])
    if os.getenv('PARTIAL85'):
        assert all(r['fms'].get('legLimit')=='240/FL310B' for r in edits[3:9])
        assert edits[9]['event']=='CDU LEGS EXEC' and edits[9]['fms']['legLimit']==limit
    else:
        assert [r['event'] for r in edits[:4]]==['CDU LEGS MOD 1R '+limit,'CDU LEGS ERASE','CDU LEGS MOD 1R '+limit,'CDU LEGS EXEC']
        assert all(not r['fms'].get('legLimit') for r in edits[:3])
        assert [r['event'] for r in edits[4:]]==['CDU LEGS MOD 1R DELETE','CDU LEGS REJECT RECHECK ACTIVE LEG','CDU LEGS ERASE']
        assert edits[3]['fms']['legLimit']==limit
    held=next(r for r in rows if r['fms']['mode']=='VNAV ALT')
    assert abs(held['altFt']-30000)<5 and held['alongNm']<f['nm']/5
    assert any(r['event']=='MODE SELECT ALT INTV' and r['fms'].get('legLimit')==limit for r in rows)
    cross=next(r for r in rows if r['alongNm']>=f['nm']/5)
    print('TDX01',cross['altFt'],cross['ias'],cross['alongNm'])
    if os.getenv('BAND84'):
        assert round(cross['altFt'])>=29000
        assert held['time']-d['time']<100
        print('Capture after',held['time']-d['time'],'s')
    assert round(cross['altFt'])<=32000 and round(cross['ias'])<=230
    assert not errors and source.read_bytes()==raw
    b.close()
