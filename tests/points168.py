"""Exercise every practice entry and two successive airborne points per stage."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json

with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    errors=[]
    def fresh():
        p=b.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('dialog',lambda d:d.accept())
        p.set_default_timeout(10000)
        p.goto(f'http://127.0.0.1:{srv.server_port}/')
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
        p.context.set_offline(True)
        p.reload()
        return p
    p=fresh()
    air=p.evaluate("""async()=>{
      const air=[];
      for(let i=0;i<16;i++){
        go('menu');
        document.querySelector('#practiceStage').value=String(i);
        const old=f0();
        await PracticeLibrary.start();
        if(old===f0()||(f0().missionStep??0)!==i)throw Error('practice '+i+' '+document.querySelector('.warn')?.innerText);
        if(f0().motion?.air){
          air.push(i);
          await StageRetry.capture(f0(),'mid');
          await new Promise(r=>setTimeout(r,15));
          await StageRetry.capture(f0(),'mid');
        }
      }
      return air
    }""")
    bundle=p.evaluate('()=>StageRetry.backup()')
    assert len(bundle['flights'])==16
    points=bundle['practice']['points']
    assert {x['stage'] for x in points if x['kind']=='start'}==set(range(16))
    for i in air:
        times=[x['at'] for x in points if x['stage']==i and x['kind']=='mid']
        assert len(times)==2 and times[0]<times[1]
    print('stages 0-15, airborne',air,'points',len(points))
    assert air
    q=fresh()
    q.evaluate("go('io')")
    q.locator('[onchange="importFile(this)"]').set_input_files(dict(name='all.json',mimeType='application/json',buffer=json.dumps(bundle).encode()))
    q.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
    q.reload()
    data=q.evaluate('()=>StageRetry.backup()')
    for key,x in bundle["flights"].items():
        y=data["flights"][key]
        if x!=y:print(x.get("missionStep"),[k for k in x.keys()|y.keys() if x.get(k)!=y.get(k)])
    for k in ('active','flights','practice'):
        assert data[k]==bundle[k],k
    q.evaluate("go('io')")
    q.locator('[onchange="importFile(this)"]').set_input_files(dict(name="again.json",mimeType="application/json",buffer=json.dumps(bundle).encode()))
    q.get_by_text("تم دمج الرحلات",exact=False).first.wait_for()
    q.reload()
    again=q.evaluate("()=>StageRetry.backup()")
    assert all(again[k]==bundle[k] for k in ("active","flights","practice"))
    assert not errors,errors
    print('PASS all flight and snapshot fields after import and restart')
    b.close()
