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
    p.select_option('#origin','OMDB')
    p.select_option('#destination','OEMA')
    E("assignCustom();f0().plan.arrival='17';go('efb');Bag.receive();Bag.open('DATA')")
    ref=json.loads(p.locator('#arrivalLdaTemplate').text_content())
    assert ref['runway']=='17' and ref['length']==4335
    ref.update(source='QA only',edition='test',section='AD 2.13',lda=3785,**{'from':'2020-01-01','until':'2099-01-01'})
    def upload(data):
        p.locator('#sourceFile').set_input_files(dict(name='ref.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    upload(ref)
    p.wait_for_function('!!f0().packet.arrivalLda',timeout=5000)
    before=E('f0()')
    upload(dict(ref,lda=4335))
    p.get_by_text('EXCESS 550 M',exact=False).first.wait_for(timeout=4000)
    assert before==E('f0()')
    E("""()=>{
      const f=structuredClone(f0()),r=f.packet.arrivalLda;
      for(const [id,length,lda,expected] of [['17',4335,4335,'EXCESS 550 M'],['35',4335,4335,''],['18',3050,3050,'3050 M / SIM 3060 M'],['36',3050,3050,'3050 M / SIM 3060 M']]){
        r.runway=f.plan.arrival=id;Object.assign(r,{length,lda});
        const why=Bag.declaredIssue(f,r,true);
        if(expected?!why.includes(expected):why)throw Error(id+why);
        f.dep=f.arr;f.plan.departure=id;
        const dep={...r,type:'DECLARED',entries:[{entry:'FULL',lda,tora:length,toda:length,asda:length}]};
        if(Bag.declaredIssue(f,dep)!==why)throw Error('departure '+id);
      }
    }""")
    p.reload()
    assert E('f0().packet.arrivalLda')==ref and not errors,errors
    E('''async()=>{
      const f=f0();f.loadsheet.ok=true;
      const report={...Arrival.template(f),source:'QA',condition:'DRY',flaps:30,vref:140,required:2500,lda:3785};
      f.landing={report,accepted:true};
      if(!Arrival.active(f))throw Error('initial report');
      const file=new File([JSON.stringify({...report,lda:4335})],'qa.json');
      UI.msg='';
      await Arrival.read({files:[file]});
      if(!document.body.innerText.includes('EXCESS 550 M')||Arrival.active(f)!==report)throw Error('report replaced');
    }''')
    assert not errors,errors
    b.close()
    print('PASS OEMA 17/35/18/36, preserved prior reference offline')
