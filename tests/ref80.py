"""Offline manual APPROACH REF on a copy of VAW242, no flight control changes."""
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
    go('sim')
    if 'REC' not in p.inner_text('#fdrStatus'):click('FDR.toggle()')
    go('efb')
    click("Bag.open('LDG')")
    report=p.inner_text('[data-ldg]')
    go('cdu')
    click("cduKey('PAGE:INDEX')")
    click("cduLsk('4R')")
    def key(n):click("cduKey('"+n+"')")
    def enter(val):
        for c in val:key(c)
        click("cduLsk('4R')")
    for flap in [30,40]:
        ref,app=map(int,re.search(str(flap)+r' / (\d+) / (\d+)',report).groups())
        enter(f'{flap}/{ref-1}')
        assert 'CHECK SIM VREF' in p.inner_text('.cdu-display')
        for _ in range(7):key('CLR')
        enter(f'{flap}/{ref}')
        assert f'SIM VAPP {app}' in p.inner_text('.cdu-display')
        print('4R',flap,ref,app)
    go('sim')
    with p.expect_download() as dl:click('FDR.save()')
    events=[r['event'] for part in json.loads(dl.value.path().read_bytes())['parts'] for r in part['rows']]
    print(events[-6:])
    assert sum('APPROACH REF REJECT' in x for x in events)==2
    assert sum('APPROACH REF 4R' in x for x in events)==2
    saved=export()['flights'][fid]
    assert saved['landing']['entry']==f'40/{ref}'
    for k in ['motion','tq','mcp']:assert saved[k]==before['flights'][fid][k],k
    assert not errors and source.read_bytes()==raw
    b.close()
