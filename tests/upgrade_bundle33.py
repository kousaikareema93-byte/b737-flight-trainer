"""User-provided file stays local. Compare UI exports around a real service-worker update."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import sys,json,os
sources={p:p.read_bytes() for p in map(Path,sys.argv[1:])}
assert sources
expected=set()

with TemporaryDirectory() as folder,sync_playwright() as pw:
    files=[f for f in Path('.').iterdir() if f.suffix in ('.html','.js','.css','.png','.webmanifest')]
    if 'BETA_OLD' in os.environ:
        files=[Path(os.environ['BETA_NEW'])/f.name for f in files]
        for f in files:(Path(folder)/f.name).write_bytes((Path(os.environ['BETA_OLD'])/f.name).read_bytes())
    for name in [] if 'BETA_OLD' in os.environ else check_output(['git','ls-tree','--name-only','22a1c2c'],text=True).splitlines():
        if Path(name) in files:
            (Path(folder)/name).write_bytes(check_output(['git','show','22a1c2c:'+name]))
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=folder))
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    def click(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    def export():
        click("go('io')")
        with p.expect_download() as dl:click('exportAll()')
        return json.loads(dl.value.path().read_bytes())
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    old,new=(os.getenv('OLD_BUILD','v32.36'),os.getenv('NEW_BUILD','v32.36.72')) if 'BETA_OLD' in os.environ else ('v32.35','v32.36')
    assert p.evaluate(f"caches.has('b737-trainer-{old}')")
    click("go('assign')")
    p.select_option('#origin','OMAA')
    p.select_option('#destination','OEJN')
    click('assignCustom()')
    seed=export()
    route=seed['flights'][seed['active']]
    assert (route['dep'],route['arr'])==('OMAA','OEJN')
    print('Assignment',route['nm'],'NM',len(seed['flights']),len(seed['practice']['points']))
    before=seed
    for source,raw in sources.items():
        click("go('io')")
        p.locator('[onchange="importFile(this)"]').set_input_files(source)
        if os.getenv('CHECK_CONFLICT') and any(k in before['flights'] and f!=before['flights'][k] for k,f in json.loads(raw)['flights'].items()):
            msg=p.get_by_text('استيراد مرفوض',exact=False).first
            msg.wait_for()
            print('Conflict protected',source.name,msg.inner_text()[:180])
            unchanged=export()
            for k in ['flights','practice','active']:assert before[k]==unchanged[k],k
            continue
        p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
        expected.update(json.loads(raw)['flights'])
        before=export()
        print('After import',source.name,len(before['flights']),len(before['practice']['points']))
        assert expected<=before['flights'].keys()
    assert before['practice']['points']
    click("go('menu')")
    for f in files:(Path(folder)/f.name).write_bytes(f.read_bytes())
    p.evaluate("async()=>{const r=await navigator.serviceWorker.ready;await r.update()}")
    p.wait_for_function(f"caches.has('b737-trainer-{new}')")
    p.wait_for_function(f"APP_BUILD==='{new}'",timeout=30000)
    p.context.set_offline(True)
    p.reload()
    after=export()
    for key in ['flights','practice','active']:assert before[key]==after[key],key
    assert all(pth.read_bytes()==raw for pth,raw in sources.items()) and not errors,errors
    print('Offline upgrade preserved',len(after['flights']),'flights and',len(after['practice']['points']),'points')
    b.close()
