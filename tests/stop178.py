"""Independent, stopped arrival exceptions. No normal completion credit."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept() if accept else d.dismiss())
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    E=p.evaluate
    accept=True
    for mode in ['DRILL','EMERGENCY']:
        E("""async mode=>{
          go('menu');document.querySelector('#practiceStage').value=14;
          await PracticeLibrary.start();
          const f=f0(),s=f.sys,d=f.motion;
          TaxiIn.begin(f);d.gs=0;d.inbound.phase='EXIT';
          Object.assign(f.tq,{parkingBrake:true,thrust1:0,thrust2:0});
          Object.assign(s,{gpu:false,cable:false,apuRun:false,apuGen:false,apuSelector:'OFF',apuPhase:'OFF'});
          go('sim');
          const expectBlocked=()=>{
            TaxiIn.stopExercise(mode);
            if(d.inbound.stopMode||s.eng2!=='run')throw Error('unsafe stop');
          };
          d.gs=1;expectBlocked();d.gs=0;
          f.tq.parkingBrake=false;expectBlocked();f.tq.parkingBrake=true;
          f.tq.thrust2=1;expectBlocked();f.tq.thrust2=0;
          if(mode==='DRILL'){
            expectBlocked();d.inbound.phase='DOCKED';expectBlocked();d.radio=10;expectBlocked();
            rampAct('chocks');f.practiceStage=13;expectBlocked();f.practiceStage=14;
            s.tie=false;expectBlocked();s.tie=true;
          }
          startLever(1);if(s.eng1!=='run')throw Error('normal bypass');
          render();
        }""",mode)
        btn=p.get_by_role('button',name='SIM ENG 2 DRILL' if mode=='DRILL' else 'SIM EMERGENCY STOP')
        p.locator('summary').filter(has_text='إيقاف استثنائي').first.tap(timeout=5000)
        accept=False
        btn.first.tap(timeout=5000)
        assert E("!f0().motion.inbound.stopMode&&f0().sys.eng2==='run'")
        accept=True
        btn.first.tap()
        for repeat in range(2):
            if repeat:p.reload()
            assert E("""mode=>{
              const f=f0(),s=f.sys,a=f.motion.inbound;
              Sim.start();TaxiIn.stopExercise('EMERGENCY');
              cockpitAct('eng2');startLever(2);if(startUnit(s,2).starter||startUnit(s,2).lever)return false;
              return a.stopMode===mode&&!Sim.running(f)&&!Sim.gate(f,14)&&
                s.eng2==='off'&&s.eng1===(mode==='DRILL'?'run':'off')&&
                grid(s).ac.every(x=>x===(mode==='DRILL'?'IDG 1':null))&&
                !TaxiIn.valid({...a,stopMode:'invalid'})&&TaxiIn.valid(a)&&
                f.crewLog.filter(e=>e.kind==='STOP').length===1;
            }""",mode)
        print('PASS',mode,flush=True)
    assert not errors,errors
    b.close()
