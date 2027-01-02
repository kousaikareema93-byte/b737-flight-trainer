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
    E("""()=>{const f=f0();f.loadsheet.ok=true;
        f.landing={report:{...Arrival.template(f),source:'QA',condition:'DRY',flaps:30,vref:140,lda:3200,required:2500},accepted:false};
        Arrival.accept()}""")
    assert E('!!Arrival.active(f0())')
    E("""()=>{
      const f=structuredClone(f0());f.arr='OMDB';f.plan.arrival='12L';
      const r=f.landing.report={...f.landing.report,...Arrival.template(f),source:'QA',condition:'DRY',flaps:30,vref:140,required:2500,lda:3901};
      if(!Arrival.active(f))throw Error('threshold boundary');
      r.lda++;f.landing.entry='30/140';
      if(Arrival.active(f)||!Arrival.entered(f))throw Error('legacy entry');
    }""")
    baseline=E('[f0().fmc,f0().plan,f0().efb,f0().landing.report]')
    upload(r)
    p.wait_for_function('!!f0().packet.arrivalLda',timeout=5000)
    assert not E('f0().landing.accepted')
    E('Arrival.accept()')
    assert E('!!Arrival.active(f0())')
    E("f0().landing.entry='30/140';saveF(f0())")
    assert E("""()=>{const f=structuredClone(f0());f.packet.arrivalLda.until='2021-01-01';
        return !Arrival.active(f)&&Arrival.entered(f)?.vref===140}""")
    for lda in [3100,'NOT USED',3200]:
        upload(dict(r,lda=lda))
        p.wait_for_function('x=>f0().packet.arrivalLda.lda===x',arg=lda,timeout=5000)
        E('Arrival.accept()')
        assert E('!!Arrival.active(f0())')==(lda==3200)
        assert E('!!Arrival.entered(f0())')==(lda==3200)
    p.reload()
    assert baseline==E('[f0().fmc,f0().plan,f0().efb,f0().landing.report]')
    assert E('Arrival.entered(f0()).vref===140')
    print('PASS offline legacy, re-review, expiry, mismatch, NOT USED, recovery and reload')
    b.close()
