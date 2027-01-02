"""State transitions, separate channels and persistence, on a real mobile page."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = b.new_page(is_mobile=True, has_touch=True, viewport=dict(width=390, height=844))
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())
    p.set_default_timeout(12000)
    p.goto(os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/"))
    E=p.evaluate
    # White-box negative cases separate from public23.py.
    from packet import verify_packet
    E("go('assign');replay314();go('efb')")
    verify_packet(p,lambda cmd:p.locator(f'[onclick="{cmd}"]').first.tap())
    p.set_default_timeout(4000)
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    E("""()=>{const f=f0();f.pauseSys=true;
        f.efb={inputs:{rwyDes:f.plan.departure,rwyLen:String(Air.runwayLength(f)),cond:'DRY',tow:String(f.loadsheet.tow),wdir:'90',wspd:'10',oat:'20',qnh:'1013',flaps:'5',packs:'ON',aice:'OFF',thrust:'TO'}};
        cockpitAct('bat');cockpitAct('gpu');go('mission')}""")
    E("go('efb');Bag.open('TO')")
    tap('efbCalculate()');tap('requestClassroom()');tap('efbAcceptPerf()')
    assert E('efbAccepted(f0())')
    import json
    E("Bag.open('DATA')")
    ref=json.loads(p.locator('#declaredTemplate').text_content())
    perf=E('f0().efb.external')
    full=dict(entry='FULL',lda='NOT USED',**{k:perf[k] for k in ('tora','toda','asda')})
    ref.update(source='QA',edition='1',section='AD 2.13',entries=[full],**{'from':'2020-01-01','until':'2099-01-01'})
    part=dict(entry='A1',tora=full['tora']-200,toda=full['toda']-100,asda=full['asda']-150)
    ref['entries'].append(part)
    p.locator('#sourceFile').set_input_files(dict(name='ref.json',mimeType='application/json',buffer=json.dumps(ref).encode()))
    p.wait_for_function('!!f0().packet.declared')
    E("Bag.open('TO')")
    p.context.set_offline(True)
    field=p.locator('select[onchange*="intersection"]')
    assert field.locator('option').all_text_contents()==['--','FULL','A1']
    field.select_option('A1')
    report=E('perfTemplate(f0())')
    assert report['intersection']=='A1' and not E('efbAccepted(f0())')
    assert E("""()=>{const f=f0(),i=efbInputs(f);
        return !classroomReport(f,i)&&!stripRun(f,i,f.loadsheet.tow,'LAB2')&&!f.fmc.to}""")
    report.update(source='QA only',v1=130,vr=132,v2=145,required=2000,tora=part['tora'],toda=part['toda'],asda=part['asda'])
    def submit(r):
        p.locator('#perfFile').set_input_files(dict(name='perf.json',mimeType='application/json',buffer=json.dumps(r).encode()))
        p.wait_for_function('n=>f0().efb.external?.tora===n',arg=r['tora'])
        E('efbAcceptPerf()')
    submit(dict(report,tora=full['tora'],toda=full['toda'],asda=full['asda']))
    assert not E('efbAccepted(f0())')
    submit(report)
    assert E('efbAccepted(f0())')
    p.reload()
    assert E('efbAccepted(f0())')
    assert E("""()=>{
        const f=f0(),ref=f.packet.declared,until=ref.until;
        const gnd=structuredClone(f),r=gnd.efb.external;
        gnd.missionStep=8;gnd.fmc.v.rwy=gnd.plan.departure;
        const roll=gnd.motion=Motion.initial(gnd);
        Object.assign(roll,{radio:4,gs:30,speed:30,time:50,runwayMetres:r.tora-.1,atHold:true});
        delete roll.clearanceHistory;
        gnd.tq.parkingBrake=false;
        Object.assign(gnd.sys,{cable:false,gpuPending:false,gpu:false,eng1:"run",eng2:"run",gen1:true,gen2:true,pumpL:true,pumpR:true,hydEngA:true,hydEngB:true});
        if(Motion.rollLimit(gnd).metres!==r.tora)throw Error('TORA');
        if(FDR.frame(gnd,'TICK').runwayMargin.name!=='TORA')throw Error('FDR TORA');
        roll.rto=true;
        const recorded=FDR.frame(gnd,'TICK').runwayMargin;
        if(recorded.entry!=='A1'||recorded.name!=='ASDA'||Math.abs(recorded.leftM-50.1)>.001)throw Error('FDR ASDA');
        if(!Sim.runwayView(gnd).includes('ASDA · '+r.asda+' m · LEFT 50 m'))throw Error('view ASDA');
        if(Motion.rollLimit(gnd).metres!==r.asda||!Sim.ground(gnd).includes('ASDA '+r.asda))throw Error('ASDA display');
        const stale=structuredClone(gnd);stale.packet.declared.until='2021-01-01';
        if(Motion.rollLimit(stale).metres!==r.tora)throw Error('stale extension');
        Motion.tick(gnd,.1);
        if(roll.rollStop||roll.runwayMetres<=r.tora||!roll.gs)throw Error('premature '+[roll.rollStop,roll.gs,roll.runwayMetres,r.tora,roll.heading,roll.course,roll.time,roll.groundStop,roll.speed]);
        for(const gap of [.1,.00001]){
          const stop=structuredClone(gnd),d=stop.motion;
          Object.assign(d,{runwayMetres:r.asda-gap,gs:.2,brake:true,n1:0,n2:0});
          Motion.tick(stop,.1);
          if(d.gs!==0||d.runwayMetres<=r.asda-gap||d.rollStop!==(gap===.1?'RTO STOP • RESET ALPHA':'SIM ASDA EXCEEDED'))
           throw Error('stop boundary '+[gap,d.gs,d.runwayMetres,d.rollStop]);
        }
        roll.runwayMetres=r.asda-.1;
        Motion.tick(gnd,.1);
        if(roll.rollStop!=='SIM ASDA EXCEEDED'||roll.gs||roll.runwayMetres>=r.toda)throw Error('clearway');
        if(!(FDR.frame(gnd,'TICK').runwayMargin.leftM<0)||!Sim.runwayView(gnd).includes('EXCEEDED'))throw Error('overrun');
        const snapshot=JSON.stringify([f.efb,f.fmc.v,f.plan]);
        UI.cduPage='TAKEOFF REF';UI.sp='';UI.cduError='';
        ref.until='2021-01-01';
        cduLsk('4R');
        if(UI.cduError!=='CHECK DECLARED'||f.fmc.p.v2)throw Error('stale transfer');
        const g=structuredClone(f);
        g.motion=Motion.initial(g);g.missionStep=8;g.motion.atArm=true;
        const result=Motion.select(g,'TO/GA');
        if(!result?.includes('DECLARED • OUT OF DATE')||g.motion.takeoffPower)throw Error(result);
        g.packet.declared.until=until;
        if(departureIssues(g).some(x=>x.startsWith('DECLARED')))throw Error('valid rejected');
        g.packet.declared.entries.pop();
        if(!departureIssues(g).includes('DECLARED • ENTRY NOT DECLARED'))throw Error('missing entry');
        ref.until=until;
        return JSON.stringify([f.efb,f.fmc.v,f.plan])===snapshot
    }""")
    print('PASS TORA / ASDA, stale reference, clearway exclusion, two braking boundaries')
    print('PASS stale CDU/TOGA rejection, restored validity, missing intersection and unchanged data')
    E("UI.cduPage='TAKEOFF REF';UI.sp='';UI.cduError='';cduLsk('4R')")
    assert E('f0().fmc.p.v2')=='145',E('[UI.cduError,f0().fmc.p]')
    E("go('efb');Bag.open('DATA')")
    def replace(data):
        p.locator('#sourceFile').set_input_files(dict(name='change.json',mimeType='application/json',buffer=json.dumps(data).encode()))
        p.wait_for_function("document.querySelector('#sourceFile').files.length===0")
    replace(dict(reversed(list(dict(ref,entries=[part,full]).items()))))
    assert E("efbAccepted(f0())&&f0().fmc.p.v2==='145'")
    E("f0().motion=Motion.initial(f0());f0().motion.gs=4")
    replace(dict(ref,edition='2'))
    assert E("efbAccepted(f0())&&f0().packet.declared.edition==='1'")
    E("delete f0().motion;f0().fmc.heightReview='previous'")
    replace(dict(ref,edition='2'))
    p.reload()
    assert E("""()=>{const f=f0();return f.packet.declared.edition==='2'&&!efbAccepted(f)&&
      !f.fmc.p.v2&&!f.fmc.heightReview&&!f.fmc.to&&!f.fmc.n1&&f.efb.external.v2===145}""")
    print('PASS equivalent reimport, movement interlock and revised declaration invalidation after reload')
    E("efbSet('intersection','FULL')")
    assert E('!efbAccepted(f0())&&!f0().fmc.p.v2&&!f0().fmc.to')
    assert not errors,errors
    print('PASS A1 report vs FULL, no fictional strip, offline reload, CDU V2 and invalidation')
    b.close()
