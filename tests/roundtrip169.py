"""New beta -> historical 163 -> same nonempty new beta. Real exports and file inputs."""
from beta169 import Quiet, install, partial, Path, Thread, ThreadingHTTPServer, sync_playwright, tempfile, json
from shutil import copy2
import copy

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    root=Path(tmp)
    old=root/'old'
    old.mkdir()
    install('68b2535',old)
    for f in Path('.').iterdir():
        if f.suffix in ('.html','.js','.css','.png','.webmanifest'):copy2(f,root)
    srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=tmp))
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    def page(path):
        p=b.new_page()
        p.on('dialog',lambda d:d.accept())
        p.set_default_timeout(10000)
        p.goto(f'http://127.0.0.1:{srv.server_port}/{path}?engineering=1')
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
        p.context.set_offline(True)
        p.reload()
        return p
    def export(p):
        p.evaluate("go('io')")
        with p.expect_download() as dl:p.locator('[onclick="exportAll()"]').first.click()
        return json.loads(dl.value.path().read_bytes())
    def load(p,x,success=True):
        p.evaluate("go('io')")
        p.locator('[onchange="importFile(this)"]').set_input_files(dict(name='flight.json',mimeType='application/json',buffer=json.dumps(x).encode()))
        msg=p.locator('.card.warn').first.inner_text()
        assert ('تم دمج' if success else 'مكرر بمحتوى مختلف') in msg,msg
        p.reload()
    new=page('')
    new.evaluate('PracticeLibrary.start()')
    seed=export(new)
    key=seed['active']
    assert key and seed['practice']['points']
    previous=page('old/')
    load(previous,seed)
    returned=export(previous)
    assert returned['flights'][key]['efb']!=seed['flights'][key]['efb']
    load(new,returned)
    for field,value in [('acceptedSig','unexpected'),('result',{}),('resSig','changed')]:
        changed=copy.deepcopy(returned)
        changed['flights'][key]['efb'][field]=value
        load(new,changed,False)
    final=export(new)
    for k in ['flights','active','practice']:assert seed[k]==final[k],k
    print('PASS offline repeat, 3 true conflicts refused, original and all points unchanged')
    b.close()
    srv.shutdown()
