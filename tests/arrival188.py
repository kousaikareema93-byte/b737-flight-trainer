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
    r=json.loads(p.locator('#arrivalLdaTemplate').text_content())
    r.update(source='Synthetic',edition='QA',section='AD 2.13',lda=3200,**{'from':'2020-01-01','until':'2099-01-01'})
    def upload(data):
        p.locator('#sourceFile').set_input_files(dict(name='test.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    before=E('[f0().fmc,f0().landing,f0().efb,f0().plan]')
    upload(r)
    p.wait_for_function('!!f0().packet.arrivalLda',timeout=6000)
    assert not E('!!f0().packet.declared')
    for bad in [dict(lda=0),dict(lda=None),dict(lda=r['length']+1),dict(length=1),dict(airport='OMDB'),dict(units='FT'),dict(type='DECLARED'),dict(revision=99)]:
        assert E('x=>!!Bag.declaredIssue(f0(),x,true)',{**r,**bad}),bad
    assert E("""x=>{const f=structuredClone(f0());f.office={date:'2098-12-31',minutes:1439};
        return Bag.declaredIssue(f,x,true)==='OUT OF DATE AT ETA'}""",r)
    p.reload()
    E("go('efb');Bag.open('LDG')")
    assert '3200 M' in p.locator('[data-arrival-lda]').inner_text()
    assert E("""()=>{const f=structuredClone(f0());f.landing={report:{lda:3100}};
        return Bag.arrivalDistance(f).includes('CHECK LDG REPORT')}""")
    E("Bag.open('DATA')")
    upload(dict(r,lda='NOT USED'))
    p.wait_for_function("f0().packet.arrivalLda.lda==='NOT USED'")
    assert 'NOT USED' in p.locator('[data-arrival-lda]').inner_text()
    assert before==E('[f0().fmc,f0().landing,f0().efb,f0().plan]')
    assert not errors,errors
    print('PASS arrival isolation, ETA expiry, 8 invalid cases, report mismatch, reload and NOT USED')
    b.close()
