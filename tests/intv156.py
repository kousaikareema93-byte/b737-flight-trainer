"""Use the included start-of-takeoff practice point, no injected state."""
import json,re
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
    p.set_default_timeout(10000)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
    p.context.set_offline(True)
    p.reload()
    def click(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    p.locator('summary').filter(has_text='Independent Practice').first.tap()
    p.select_option('#practiceStage','10')
    click('PracticeLibrary.start()')
    p.locator('.progress19 bdi').filter(has_text='11 / 16 · ').first.wait_for()
    # Controller unit test on detached data. No staged flight or grading.
    print(p.evaluate("""()=>{
      const f=structuredClone(f0()),d=f.motion,m=mcpState(f);
      Object.assign(d,{ap:true,vert:'VNAV',lat:'HDG SEL',alt:15000,radio:6,app:false,ga:false});
      delete d.vnavLevel;
      Object.assign(m,{altitude:5000,ias:210});
      f.fmc.v.desIAS=240;
      const target=()=>{const t=Motion.target(f);return [t.mode,t.ias]};
      const seq=[target()];
      for(let i=0;i<2;i++){
       const err=Motion.select(f,'SPD INTV');if(err)throw Error(err);
       seq.push(target());
      }
      if(JSON.stringify(seq)!==JSON.stringify([['VNAV PTH',240],['VNAV SPD',210],['VNAV PTH',240]]))throw Error(JSON.stringify(seq));
      d.lat='LNAV';d.useImport=false;d.geo29=false;d.leg=0;d.gs=0;
      f.fmc.limits={0:'200/090B'};
      if(Motion.target(f).ias!==200)throw Error('active leg');
      Motion.select(f,'SPD INTV');
      if(!Motion.target(f).intervention.includes('LEGS 200 KT'))throw Error('missing limit');
      Motion.select(f,'SPD INTV');
      if(Motion.target(f).intervention||Motion.target(f).ias!==200)throw Error('release');
      d.geo29=true;
      if(Motion.target(f).ias!==240)throw Error('inactive route leak');
      d.vnavLevel=m.altitude;
      if(!Motion.select(f,'ALT INTV')?.includes('HOLD 5000')||d.vnavLevel!==5000)throw Error('release');
      d.ap=false;
      if(Motion.select(f,'SPD INTV')!=='SPD INTV • CMD OFF')throw Error('CMD');
      return seq
    }"""))
    assert not errors,errors
    b.close()
