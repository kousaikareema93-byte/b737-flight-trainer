import sys
"""Docked boundary. Exercise live source controls, transfer and engine shutdown."""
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
    for source in ['EXT','APU']:
        E("""async()=>{
          go('menu');document.querySelector('#practiceStage').value=14;
          await PracticeLibrary.start();
          const f=f0(),s=f.sys,d=f.motion;
          TaxiIn.begin(f);d.inbound.phase='DOCKED';d.gs=0;d.radio=10;
          f.tq.parkingBrake=true;f.pauseSys=true;
          Object.assign(s,{gpu:false,cable:false,apuRun:false,apuGen:false,apuSelector:'OFF',apuPhase:'OFF',apuBleed:false});
          go('cockpit');FlightDeck.open('all');
        }""")
        print(E("""source=>{
          const f=f0(),s=f.sys,ext=source==='EXT',key=ext?'gpu':'apuGen',log=[];
          const buses=(a,b)=>{
            const g=grid(s);
            if(g.ac[0]!==a||g.ac[1]!==b||g.dc[0]!==!!a||g.dc[1]!==!!b)throw Error(JSON.stringify([a,b,g]));
            log.push(g.ac);
          };
          const block=i=>{
            if(!TaxiIn.shutdown(f))throw Error('unprotected');
            startLever(i);
            if(s['eng'+i]!=='run'||!startUnit(s,i).lever)throw Error('cutoff '+i);
          };
          buses('IDG 1','IDG 2');block(1);block(2);
          if(ext){
            rampAct('attachGPU');if(s.cable)throw Error('early cable');
            for(const k of ['chocks','requestGPU','attachGPU'])rampAct(k);
            if(!s.cable)throw Error('attach');
          }else{
            overheadSelect('apuSelector','ON');overheadSelect('apuSelector','START');
            pulse(2);block(2);pulse(1);if(!s.apuRun)throw Error('start');
          }
          block(1);cockpitAct(key);buses('IDG 1','IDG 2');
          cockpitAct('gen1');buses(source,'IDG 2');
          cockpitAct('gen2');buses(source,source);
          if(ext)scenario('external');else overheadSelect('apuSelector','OFF');
          buses(null,null);block(1);block(2);
          if(ext)scenario('external');else{pulse(2);overheadSelect('apuSelector','ON');overheadSelect('apuSelector','START');pulse(3)}
          buses(null,null);block(2);
          cockpitAct('gen2');buses('IDG 2','IDG 2');block(1);
          cockpitAct(key);buses(source,'IDG 2');
          if(TaxiIn.shutdown(f))throw Error('source restored');
          startLever(2);buses(source,source);
          if(s.eng2!=='off')throw Error('engine 2');
          cockpitAct(key);buses(null,null);block(1);
          cockpitAct(key);startLever(1);buses(source,source);
          if(s.eng1!=='off'||s.eng2!=='off'||TaxiIn.shutdown(f))throw Error('shutdown');
          return [source,log];
        }""",source),flush=True)
        p.reload()
        assert E('grid(f0().sys).ac')==[source,source]
        assert E("f0().sys.eng1==='off'&&f0().sys.eng2==='off'")
        if "--services" in sys.argv:
            from services179 import verify
            verify(p,source)
    assert not errors,errors
    b.close()
