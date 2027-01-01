"""Offline Chromium ATC controls, independent practice stages. Speech sink stub."""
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
    E("""()=>{
        window.spoken=[];
        speechSynthesis.getVoices=()=>[{lang:'en-US',localService:true}];
        window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
        speechSynthesis.speak=a=>spoken.push(a.text);
    }""")
    E("""async()=>{
      window.exercise=async stage=>{
        go('menu');document.querySelector('#practiceStage').value=stage;
        await PracticeLibrary.start();
        if(!f0().motion)Sim.enable();
        go('sim');
        const f=f0(),d=f.motion;
        if(f.missionStep!==stage)throw Error('stage '+stage);
        const a=Sim.assignment(f);
        if(!a)throw Error('no channel '+stage);
        pedSet('com1Standby',a.frequency);
        if(f.ped.com1!==a.frequency)pedSet('swap1');
        if(a.code)pedSet('squawk',a.code);
      };
      window.option=k=>document.querySelector('#radioBox [onclick*="'+k+'"]').click();
      window.reply=text=>{document.querySelector('#reply').value=text;Sim.readback()};
      window.ensure=(ok,label)=>{if(!ok)throw Error(label+' '+document.querySelector('#radioBox')?.innerText.slice(0,260))};
    }""")
    for stage in range(5,15):
        E('exercise',stage)
        print(stage,E("""()=>{
          const f=f0(),d=f.motion,base=d.clearanceHistory?.length||0,at=spoken.length;
          const check=(ok,label)=>ensure(ok,label+' stage '+f.missionStep);
          option('voice');option('text');
          Sim.readback();
          check(d.requested&&spoken.length===at+1,'request');
          const entry=d.pendingCall,answer=f.no+', '+entry.text;
          const hidden=()=>document.querySelector('[data-transmission]').hidden;
          check(hidden()&&spoken.at(-1).startsWith(entry.station+','),'voice only');
          option('voice'); check(hidden(),'both off');
          option('text');check(!hidden()&&spoken.length===at+1,'text only');
          pedSet('squawk','7770');
          reply(answer);check(d.requested&&(d.clearanceHistory?.length||0)===base,'code gate');
          pedSet('squawk',Sim.assignment(f).code);
          pedSet('com1Standby','118.025');pedSet('swap1');
          reply(answer);check(d.requested&&d.pendingCall===entry,'frequency gate');
          pedSet('swap1');
          reply(answer.replace(f.no,'VAW999'));check(d.requested&&d.issue.includes('CALLSIGN'),'wrong call');
          reply(answer+' runway 99');check(d.requested,'ambiguous');
          reply(entry.text+' VAW ONE FOUR ZERO');
          check(!d.requested&&d.clearanceHistory.length===base+1&&spoken.length===at+1,'ack');
          return [entry.station,entry.text,entry.frequency];
        }"""),flush=True)
    # Imported exercise snapshots may carry a pending message from a prior
    # assignment. Perturb those snapshots only inside this disposable profile.
    E('exercise',8)
    E("""()=>{
      const f=f0(),d=f.motion;
      document.querySelector('#initialSIM').value='5000';
      Sim.control('STEP CLIMB');
      Sim.readback();
      const stale=d.pendingCall.text;
      ensure(stale.includes('5000'),'initial');
      d.initialClear=6000;
      reply(f.no+' '+stale);
      ensure(!d.requested&&!d.pendingCall&&d.radio===3&&!d.draft,'expire');
      Sim.readback();
      ensure(d.pendingCall.text.includes('6000'),'reissued');
      reply(f.no+' '+stale);
      ensure(d.requested,'stale answer');
      reply(f.no+' '+d.pendingCall.text);
      ensure(d.radio===4,'new clearance');
    }""")
    E('exercise',5)
    E("""()=>{
      const f=f0(),d=f.motion;
      Sim.readback();
      pedSet('squawk',Sim.assignment(f).code);
      reply(f.no+' '+d.pendingCall.text.replace('2214','2200'));
      ensure(d.requested&&d.issue.includes('SQUAWK'),'bad spoken squawk');
      reply(f.no+' '+d.pendingCall.text);
      ensure(!d.requested&&d.radio===1,'delivery recovery');
    }""")
    for left in (False,True):
        E('exercise',14)
        E("""left=>{
          const f=f0(),d=f.motion;
          TaxiIn.begin(f);
          TaxiIn.choose(left);
          for(const phase of ['EXIT REQUEST','VACATED']){
            // Stop at the station boundary, no taxi dynamics under test.
            d.inbound.phase=phase;
            render();
            const expected=phase==='VACATED'?'Arrival Ground':'Tower';
            const channel=Sim.assignment(f).frequency;
            pedSet('com1Standby',channel);pedSet('swap1');
            option('text');option('voice');
            Sim.readback();
            ensure(d.pendingCall.station===expected&&spoken.at(-1).startsWith(expected+','),'handoff');
            ensure(document.querySelector('[data-transmission]').hidden,'hidden handoff');
            option('voice');option('text');
            reply(f.no+' '+d.pendingCall.text);
            ensure(!d.requested&&d.inbound.phase!==phase,'handoff accepted');
          }
        }""",left)
    E('exercise',8)
    E("""()=>{
        speechSynthesis.getVoices=()=>[];
        option('voice');option('text');
        Sim.readback();
        ensure(document.querySelector('[data-transmission]').hidden,'speech failure changed text');
        ensure(document.querySelector('[data-text]').textContent==='ATC TEXT OFF','text setting');
        speechSynthesis.getVoices=()=>[{lang:'en-US',localService:true}];
        speechSynthesis.speak=()=>{throw Error('unavailable')};
        Sim.radioPlay();
        ensure(document.querySelector('[data-transmission]').hidden,'exception changed text');
        option('text');
        ensure(!document.querySelector('[data-transmission]').hidden,'manual recovery');
    }""")
    print('PASS changed clearance, wrong spoken squawk, both exit and stand channels, no voice')
    assert not errors,errors
    b.close()
