"""Exercise a same-origin upgrade and rollback on throwaway copies of pinned BETAs."""
import sys, re, tempfile, shutil, os, time
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

old,new=map(Path,sys.argv[1:])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        if self.path in ('/sw.js','/sim.js?build=v32.36.168'):print(self.path,args[2:],flush=True)
class Server(ThreadingHTTPServer):
    request_queue_size=64

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    root=Path(tmp)
    # Model successive deployments with distinct Last-Modified seconds.
    # Keep the default HTTP handler and normal conditional requests.
    timestamp=int(time.time())-60
    def deploy(src):
        global timestamp
        timestamp+=2
        for f in src.iterdir():
            if f.is_file() and f.name!='sw.js':shutil.copyfile(f,root/f.name)
        shutil.copyfile(src/'sw.js',root/'sw.js')
        for f in root.iterdir():os.utime(f,(timestamp,timestamp))
    deploy(old)
    srv=Server(('127.0.0.1',0),partial(Quiet,directory=tmp))
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(20000)
    url=f'http://127.0.0.1:{srv.server_port}/'
    def identity(src):
        html=(src/'index.html').read_text()
        return re.search('const APP_BUILD="([^"]+)"',html)[1],re.search(r'ground31 · ([0-9a-f]{40})',html)[1]
    assert identity(old)!=identity(new)
    def verify(src):
        build,rev=identity(src)
        p.wait_for_function('v=>APP_BUILD===v',arg=build)
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
        assert rev in p.locator('header').text_content()
        caches=p.evaluate("caches.keys()")
        assert any(k.startswith('pinned-'+rev[:10]+'-') for k in caches),caches
        print(build,rev[:10],caches,flush=True)
    def snapshot():
        obj=p.evaluate("StageRetry.backup()")
        assert obj['active'] and obj['practice']['points']
        return {k:obj[k] for k in ('flights','active','practice')}
    def add(stage):
        p.evaluate("""async i=>{go('menu');document.querySelector('#practiceStage').value=i;
           await PracticeLibrary.start();go('menu')}""",stage)
        assert p.evaluate("f0().missionStep")==stage
    def switch(target,want):
        deploy(target)
        p.evaluate("async()=>{const r=await navigator.serviceWorker.ready;await r.update()}")
        p.wait_for_function("navigator.serviceWorker.getRegistration().then(r=>!r.installing)")
        print('active',p.evaluate("APP_BUILD"),flush=True)
        verify(target)
        p.context.set_offline(True)
        p.reload()
        verify(target)
        assert snapshot()==want
        p.context.set_offline(False)
    p.goto(url)
    verify(old)
    add(8)
    seed=snapshot()
    switch(new,seed)
    add(13)
    extended=snapshot()
    assert len(extended['flights'])==2 and len(extended['practice']['points'])==2
    assert extended['flights'][seed['active']]==seed['flights'][seed['active']]
    # Failed rollback must leave the newer worker in control.
    deploy(old)
    with (root/'sim.js').open('a') as f:f.write('// invalid rollback asset')
    os.utime(root/'sim.js',(timestamp,timestamp))
    p.evaluate('''async()=>{
        const r=await navigator.serviceWorker.ready;
        const rejected=new Promise((resolve,reject)=>r.addEventListener('updatefound',()=>{
            const w=r.installing;
            w.addEventListener('statechange',()=>{
                if(w.state==='redundant')resolve();
                if(w.state==='activated')reject(Error('invalid rollback installed'));
            });
        },{once:true}));
        await r.update();
        await Promise.race([rejected,new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),12000))])
    }''')
    p.context.set_offline(True)
    p.reload()
    verify(new)
    assert snapshot()==extended
    print('PASS failed rollback protected current build and both saves',flush=True)
    deploy(new)
    p.context.set_offline(False)
    p.evaluate("async()=>{const r=await navigator.serviceWorker.ready;await r.update()}")
    p.wait_for_function("navigator.serviceWorker.getRegistration().then(r=>!r.installing)")
    switch(old,extended)
    switch(new,extended)
    assert not errors,errors
    b.close()
    srv.shutdown()
    print('PASS upgrade, rollback with newer flight and re-upgrade, offline identity and exact storage')
