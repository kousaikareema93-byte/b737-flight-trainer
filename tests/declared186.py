import json
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    E=p.evaluate
    E("go('assign');replay314();go('efb');Bag.receive();Bag.open('DATA')")
    r=json.loads(p.locator('#declaredTemplate').text_content())
    r.update(source='Synthetic test',edition='1',section='AD 2.13',**{'from':'2020-01-01','until':'2099-01-01'})
    full,part=r['entries']
    full.update(tora=4000,toda=4100,asda=4200,lda=3600)
    part.update(tora=3000,toda=3200,asda=3100)
    def upload(data):
        p.locator('#sourceFile').set_input_files(dict(name='ref.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    baseline=E('[f0().fmc,f0().efb,f0().plan,f0().loadsheet]')
    upload(r)
    p.wait_for_function('!!f0().packet.declared',timeout=5000)
    assert 'A1 · TORA 3000' in p.locator('[data-declared]').inner_text()
    for bad in [dict(runway='XX'),dict(units='FT'),dict(revision=0),dict(length=1),dict(section=''),dict(until='2022-01-01'),dict(until='2028-02-31'),dict(entries=[part]),dict(entries=[full,part,part]),dict(entries=[full,dict(part,lda=1)]),dict(entries=[full,dict(part,toda=1)]),dict(entries=[full,dict(part,toda=4300)])]:
        assert E('r=>!!Bag.declaredIssue(f0(),r)',{**r,**bad}),bad
    upload(dict(r,length=1))
    p.wait_for_function("document.querySelector('#sourceFile').files.length===0")
    assert E('f0().packet.declared')==r
    assert E("()=>{const f=structuredClone(f0());f.office={date:'2099-01-01',minutes:0};return Bag.declaredIssue(f,f.packet.declared)==='OUT OF DATE'}")
    assert baseline==E('[f0().fmc,f0().efb,f0().plan,f0().loadsheet]')
    p.reload()
    assert E('f0().packet.declared')==r
    # Replay the same new packet through the actual earlier importer and back.
    import tempfile
    from pathlib import Path
    from functools import partial
    from beta169 import install,Quiet
    bundle=E('StageRetry.backup()')
    with tempfile.TemporaryDirectory() as tmp,ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=tmp)) as old:
        install('0af14fe',Path(tmp))
        Thread(target=old.serve_forever,daemon=True).start()
        for srv in [old,server]:
            q=b.new_page(service_workers='block')
            q.goto(f'http://127.0.0.1:{srv.server_port}/?engineering=1')
            q.evaluate('data=>StageRetry.restore(data)',bundle)
            q.reload()
            restored=q.evaluate('StageRetry.backup()')
            for key in ['flights','active','practice']:
                assert restored[key]==bundle[key],key
            bundle=restored
            q.context.close()
        old.shutdown()
    print('PASS current -> 183 -> current with declared distances')
    E("go('efb');Bag.open('EDIT')")
    p.fill('#revCargo','924')
    E("Bag.revise();Bag.open('DATA')")
    assert 'CHECK' in p.locator('[data-declared]').inner_text()
    assert '3000' not in p.locator('[data-declared]').inner_text()
    assert not errors,errors
    print('PASS offline import, 12 invalid fixtures, expiry at STD, isolation, reload and stale revision')
    b.close()
