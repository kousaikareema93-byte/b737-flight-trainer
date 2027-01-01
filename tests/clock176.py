"""Isolated practice flight, deterministic interval dispatch with real Sim and system handlers."""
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
    p.add_init_script("""{
      const interval=window.setInterval;
      window.callbacks=new Map();
      window.setInterval=(fn,ms,...args)=>{
        const id=interval(()=>{},ms);
        callbacks.set(id,{fn,ms});
        return id;
      };
      const cancel=window.clearInterval;
      window.clearInterval=id=>{callbacks.delete(id);cancel(id)};
    }""")
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    E=p.evaluate
    E("""async()=>{
      document.querySelector('#practiceStage').value=10;
      await PracticeLibrary.start();go('sim');
    }""")
    print(E("()=>{const f=f0(),d=f.motion;return [f.missionStep,d.radio,d.time,d.air,d.fuel,d.ff1,d.n1,f.sys.eng1,f.sys.apuRun,Sim.assignment(f),[...callbacks.values()].map(x=>[x.fn.name,x.ms])]}"))
    def tap(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    def ask():
        E("""()=>{const f=f0(),a=Sim.assignment(f);pedSet('com1Standby',a.frequency);
          pedSet('swap1');pedSet('squawk',a.code)}""")
        tap('Sim.readback()')
        return p.locator('[data-transmission]').inner_text()
    def send(text,accepted):
        p.fill('#reply',text)
        tap('Sim.readback()')
        assert E('f0().motion.requested')!=accepted,text
    send(ask(),True)
    E("""()=>{
      window.ms=0;performance.now=()=>ms;
      window.frameTick=[...callbacks.values()].find(x=>x.fn.name==='frame').fn;
      window.base=structuredClone(f0());
      window.state=f=>[f.motion.time,f.motion.burn,f.motion.fuel,...tanks(f),...[1,2].map(i=>engineData(f,i))];
    }""")
    for rate in E('Motion.rates'):
        print(E("""rate=>{
          const f=f0();
          Object.assign(f,structuredClone(base));
          Sim.control('rate',rate);Sim.start();
          if(!Sim.running(f))throw Error(f.motion.events.at(-1));
          const before=state(f);pulse(4);
          if(JSON.stringify(state(f))!==JSON.stringify(before))throw Error("double burn");
          const ref=structuredClone(f);
          let expected=0;
          for(let i=0;i<rate;i++){
            Motion.tick(ref,.1);
            expected+=(ref.motion.ff1+ref.motion.ff2+apuFlowKgH(ref))/36000;
          }
          ms+=100;frameTick();
          const d=f.motion;
          if(Math.abs(d.time-base.motion.time-rate/10)>1e-7)throw Error([rate,d.time-base.motion.time]);
          if(JSON.stringify(state(f))!==JSON.stringify(state(ref)))throw Error('rotors or fuel '+rate);
          if(Math.abs(base.motion.fuel-d.fuel-expected)>1e-7||Math.abs(d.burn-base.motion.burn-expected)>1e-7)throw Error('balance '+rate);
          if(!Sim.running(f))throw Error('unexpected stop');
          Sim.start();
          const paused=state(f);
          ms+=500;frameTick();
          if(JSON.stringify(state(f))!==JSON.stringify(paused))throw Error('pause');
          return [rate,d.time-base.motion.time,expected,d.n1,d.n2];
        }""",rate),flush=True)
    snapshot='f=>[f.motion.time,f.motion.burn,f.motion.fuel,...tanks(f),...[1,2].map(i=>engineData(f,i))]'
    saved=E('state(f0())')
    p.reload()
    assert saved==E('('+snapshot+')(f0())')
    print(E("""()=>{
      const f=f0(),d=f.motion;
      let now=0;performance.now=()=>now;
      const frame=[...callbacks.values()].find(x=>x.fn.name==='frame').fn;
      const t=d.time,q=d.fuel;
      go('sim');Sim.control('rate',1);Sim.start();
      for(now of [50,99,100,175,200]) {
        frame();
        if(Math.abs(d.time-t-Math.floor(now/100)/10)>1e-7)throw Error('fractional '+now);
      }
      Sim.start();
      if(!(q>d.fuel))throw Error('no burn on resume');
      return 'PASS persistence, fractional frames and resume';
    }"""))
    E("""async()=>{go("menu");document.querySelector("#practiceStage").value=7;await PracticeLibrary.start();go("sim")}""")
    for rate in [1,4]:
        print(E("""rate=>{
          const f=f0(),d=f.motion;
          if(d.air||d.time||d.gs||f.sys.eng1!=='run'||f.sys.eng2!=='run')throw Error('ground fixture '+[d.time,d.gs,f.sys.eng1,f.sys.eng2]);
          f.systemsOnly=true;f.pauseSys=true;
          rateClock(rate);
          const clock=callbacks.get(clockId);
          if(clock.ms!==1000/rate)throw Error('system interval');
          const start=f.sysTime||0,q=d.fuel;
          let expected=0;
          for(let j=0;j<rate;j++){
            expected+=(engineData(f,1).ff+engineData(f,2).ff+apuFlowKgH(f))/3600;
            clock.fn();
          }
          runClock();
          if(clockId||!f.pauseSys||f.sysTime-start!==rate||!expected||Math.abs(q-d.fuel-expected)>1e-7)throw Error('systems '+[q-d.fuel,expected]);
          return ['SYSTEM',rate,expected];
        }""",rate))
        saved=E('('+snapshot+')(f0())')
        p.reload()
        assert saved==E('('+snapshot+')(f0())')
        assert E("""()=>{const f=f0(),q=f.motion.fuel;
          const step=(engineData(f,1).ff+engineData(f,2).ff+apuFlowKgH(f))/3600;
          pulse(4);return f.pauseSys&&Math.abs(q-f.motion.fuel-step*4)<1e-7&&step>0}
        """)
    assert not errors,errors
    b.close()
