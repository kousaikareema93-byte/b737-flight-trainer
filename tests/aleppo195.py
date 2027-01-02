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
    E("go('assign')")
    p.select_option('#origin','OSAP')
    p.select_option('#destination','OMDB')
    E("assignCustom();go('efb');Bag.receive();Bag.open('DATA')")
    original=E('[f0().plan,f0().fmc,f0().efb]')
    ref=json.loads(p.locator('#declaredTemplate').text_content())
    ids={'09':'09R','27':'27L'}
    assert ref['runway']==ids[ref['simRunway']]
    assert 'A0164/25' in p.locator('body').inner_text()
    import csv
    rows={r['end']:r for r in csv.DictReader(open('tests/evidence/syria187.csv')) if r['airport']=='OSAP'}
    def full(k):
        return dict(entry='FULL',**{v:int(rows[k][v]) for v in ('tora','toda','asda','lda')})
    ref.update(source='QA synthetic validity only',section='AD 2.13',edition='TEST',entries=[full(ref['runway'])],**{'from':'2020-01-01','until':'2099-01-01'})
    p.locator('#sourceFile').set_input_files(dict(name='ref.json',mimeType='application/json',buffer=json.dumps(ref).encode()))
    p.wait_for_function('!!f0().packet.declared',timeout=5000)
    p.reload()
    assert E('f0().packet.declared')==ref
    assert original==E('[f0().plan,f0().fmc,f0().efb]')
    for sim,pub in ids.items():
        assert full(pub)['asda']==(3015 if sim=='09' else 2995)
        for arrival in [False,True]:
            data=dict(ref,simRunway=sim,runway=pub,entries=[full(pub)])
            if arrival:
                data.pop('entries')
                data.update(type='ARRIVAL_LDA',lda=2910)
            def issue(r):
                return E("""([r,arrival,sim])=>{
                  const f=structuredClone(f0());if(arrival){f.arr='OSAP';f.dep='OMDB'}
                  f.plan[arrival?'arrival':'departure']=sim;
                  return Bag.declaredIssue(f,r,arrival)
                }""",[r,arrival,sim])
            assert not issue(data)
            for bad in [sim,*set(rows)-{pub}]:
                assert issue(dict(data,runway=bad))
            assert issue(dict(data,simRunway='XX'))
    assert not errors,errors
    print('PASS OSAP A0164/25, 4 direction/role cases, 20 mismatches, offline reload and original state')
    b.close()
