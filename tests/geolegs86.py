"""Offline geographic LEGS edits on a saved pre-descent training flight."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert original['dep']=='OKKK' and original['arr']=='OJAI' and original['motion']['geo29']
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
    def key(k):click("cduKey('"+k+"')")
    def enter(v):
        for c in v:key(c)
        click("cduLsk('1R')")
    def display():return p.inner_text('.cdu-display')
    go('sim')
    print('Before',p.inner_text('#telemetry')[:450])
    if 'REC' not in p.inner_text('#fdrStatus'):click('FDR.toggle()')
    go('cdu')
    key('PAGE:LEGS')
    assert '250/FL150A' in display()
    enter('245/')
    assert '245/FL150A' in display()
    enter('/FL145A')
    assert '245/FL145A' in display()
    draft=export()['flights'][fid]
    assert draft['fmc']['geoLimits']==original['fmc']['geoLimits']
    go('cdu')
    key('PAGE:LEGS')
    key('EXEC')
    print('After EXEC',display().replace('\n',' '))
    assert '245/FL145A' in display() and 'MOD' not in display()
    go('sim')
    gates=p.inner_text('[data-gates]')
    print(gates)
    assert '245/FL145A' in gates and '230/FL100A' in gates
    p.select_option('#rate','256')
    p.locator('#clock').tap()
    p.locator('#telemetry').filter(has_text='Ⅱ').wait_for(timeout=45000)
    reports=p.locator('#app li').filter(has_text='SIM CROSS').all_text_contents()
    print('Crossings',reports)
    assert len(reports)==2
    for line,name,cap in zip(reports,['SYN2','SYN3'],[245,230]):
        assert name in line and 'IN ALT' in line and f'MAX {cap} KT' in line and 'OVER' not in line
    assert source.read_bytes()==raw and not errors
    b.close()
