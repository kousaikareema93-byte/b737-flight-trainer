"""Build a temporary successor. Reject mixed assets, defer activation UI until home."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from shutil import copy
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as folder, sync_playwright() as pw:
    root=Path(folder)
    for file in Path('.').iterdir():
        if file.suffix in {'.js','.html','.css','.png','.webmanifest'}:
            copy(file,root)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=folder))
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport={'width':360,'height':780})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
    tap("go('assign')")
    tap("assignCustom()")
    tap("Sim.enable()")
    p.wait_for_function("navigator.serviceWorker.getRegistration().then(r=>!r.installing && r.active.state==='activated')")
    initial=p.locator('[data-runtime]').inner_text()
    assert initial=='TRAINER v32.36'
    run(['python',str(Path('tests/build_shell.py').resolve()),'v99.1'],cwd=root,check=True)
    with (root/'sim.js').open('a') as f:
        f.write('// stale')
    # Recover automatically via the browser's connectivity event.
    def reconnect():
        p.context.set_offline(True)
        p.wait_for_timeout(250)
        p.context.set_offline(False)
    p.evaluate("""async()=>{
        const r=await navigator.serviceWorker.ready;
        const failure=new Promise(resolve=>r.addEventListener('updatefound',()=>{
          const w=r.installing;
          w.addEventListener('statechange',()=>{if(w.state==='redundant')resolve()});
        },{once:true}));
        await r.update();
        await Promise.race([failure,new Promise((_,reject)=>setTimeout(()=>reject(Error('bad worker accepted')),15000))]);
    }""")
    p.wait_for_function("navigator.serviceWorker.getRegistration().then(r=>!r.installing)")
    assert not p.evaluate("caches.has('b737-trainer-v99.1')")
    assert p.evaluate("caches.has('b737-trainer-v32.36')")
    copy('sim.js',root)
    reconnect()
    p.wait_for_function("caches.has('b737-trainer-v99.1')")
    p.wait_for_function("caches.has('b737-trainer-v32.36').then(v=>!v)")
    assert p.locator('[data-runtime]').inner_text()==initial
    tap("go('menu')")
    p.locator(".logHead strong").filter(has_text="v99.1").wait_for()
    p.context.set_offline(True)
    p.reload()
    p.locator('[onclick^="activate("]').first.tap()
    assert p.locator('[data-runtime]').inner_text()=='TRAINER v99.1'
    assert not errors,errors
    print("Mixed assets rejected, connection retry, flight preserved, automatic home upgrade and offline resume passed")
    b.close()
    server.shutdown()
