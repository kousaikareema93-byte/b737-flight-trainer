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
    ref=json.loads(p.locator('#arrivalLdaTemplate').text_content())
    ref.update(source='QA',edition='1',section='AD 2.13',lda=1800,**{'from':'2020-01-01','until':'2099-01-01'})
    p.locator('#sourceFile').set_input_files(dict(name='ref.json',mimeType='application/json',buffer=json.dumps(ref).encode()))
    p.wait_for_function('!!f0().packet.arrivalLda',timeout=5000)
    E("""()=>{
      const probe=(start,lda=1800)=>{
       const f=structuredClone(f0());f.missionStep=13;f.tq=tqState(f);
       const d=f.motion=Motion.initial(f);Assessment.init(d);
       if(lda===null)delete f.packet.arrivalLda;
       else if(lda==='expired')f.packet.arrivalLda.until='2021-01-01';
       else f.packet.arrivalLda.lda=lda;
       Object.assign(d,{along:f.nm+start/1852,cross:0,gs:120,impact:200});
       Assessment.touchdown(f);return f;
      };
      const check=(v,label)=>{if(!v)throw Error(label)};
      const displaced=structuredClone(f0());
      displaced.arr='OMDB';displaced.plan.arrival='12L';
      const ref=displaced.packet.arrivalLda;
      Object.assign(ref,{airport:'OMDB',runway:'12L',length:4351,lda:3901});
      check(!Bag.declaredIssue(displaced,ref,true),'450 m displacement');
      ref.lda++;
      check(Bag.declaredIssue(displaced,ref,true).includes('BEYOND'),'one metre excess');
      const f=probe(300),d=f.motion;
      const move=(x,gs)=>{d.along=f.nm+x/1852;d.gs=gs;Assessment.sample(f,.1)};
      move(1800,40);check(!d.findings.length,'boundary');
      f.packet.arrivalLda.lda=2500;
      move(1801,20);move(1850,0);
      check(d.findings.join()==='LDA EXCEEDED'&&!d.excursion&&d.touch,'independent');
      check(Math.abs(d.stop-1550)<.001&&Assessment.landing(f).includes('STOP FROM THR 1850 m'),'threshold');
      check(Assessment.landing(f).includes('FAILED')&&Assessment.valid(d),'report');
      check(probe(1802).motion.findings.includes('LDA EXCEEDED'),'late touchdown');
      check(probe(300,'NOT USED').motion.findings.includes('LANDING NOT USED'),'excluded');
      check(probe(1900,'expired').motion.contactLda==='UNVERIFIED','expired');
      check(probe(1900,null).motion.contactLda===undefined,'legacy');
      const margin=FDR.frame(f,'TICK').runwayMargin;
      check(margin.name==='LDA'&&margin.limitM===1800&&Math.abs(margin.leftM+50)<.001,'FDR LDA');
      check(Sim.runwayView(f).includes('LDA · 1800 m · EXCEEDED 50 m'),'view LDA');
      check(Motion.runwayMargin(probe(1900,'expired')).leftM===null,'expired margin');
      check(!Motion.runwayMargin(probe(1900,null)),'legacy margin');
      const copy=JSON.parse(JSON.stringify(f));
      check(Assessment.landing(copy)===Assessment.landing(f),'restore');
      Training.finish(copy);
      check(Training.validate(copy)&&Training.result(copy.grades.at(-1)).score===null,'no false pass');
      const over=probe(300);over.motion.along=over.nm+5;over.motion.gs=0;
      Assessment.sample(over,.1);Training.finish(over);
      check(over.motion.excursion.over&&Training.result(over.grades.at(-1)).fail,'physical overrun preserved');
      const normal=probe(300);normal.motion.gs=0;Assessment.sample(normal,.1);Training.finish(normal);
      check(!normal.grades.at(-1).ldaReview,'normal landing');
      copy.motion.contactLda=-1;check(!Assessment.valid(copy.motion),'invalid');
    }""")
    assert not errors,errors
    print('PASS threshold, contact, rollout, exclusion, stale, legacy and JSON restore')
    b.close()
