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
    def cart():
        p.locator('summary').filter(has_text="AIR ·").first.tap()
        tap("groundAirCart()")
    cart()
    assert E("f0().sys.cart&&startAir(f0().sys,2)&&!f0().sys.apuRun")
    cart()
    assert not E("startAir(f0().sys,2)")
    print("Ground cart connected and disconnected")
    E("go('efb');Bag.open('TO')")
    tap('efbCalculate()');tap('requestClassroom()');tap('efbAcceptPerf()')
    assert E("""()=>{Sim.enable();const z=f0();
       Object.assign(z.sys,{hydElecA:true,hydElecB:true});
       return !!z.efb?.external?.trim&&loads(z.sys).controls&&!!z.motion}""")
    from pathlib import Path
    checks=Path('tests/motion_checks.js').read_text().split(' const high=')[0]
    assert E(checks+"return true;}")
    print('Longitudinal checks passed')
    E("""()=>{const f=f0(),a=Fields[f.dep].coords,b=Fields[f.arr].coords;
      const fix=[.25,.65].map((u,j)=>({ident:'TEST'+(j+1),distance:250,via_airway:'DCT',
        pos_lat:a[0]+(b[0]-a[0])*u+1.5,pos_long:a[1]+(b[1]-a[1])*u}));
      f.referencePlan={...importedRoute(f,{origin:{icao_code:f.dep},destination:{icao_code:f.arr},navlog:{fix}}),rev:f.packet.rev};
      f.fmc.rte=true;f.fmc.pos=true;f.sys.irsAligned=true;UI.cduPage='RTE REF';go('cdu')}""")
    def enter(word,k):
        for ch in word:tap("cduKey('"+ch+"')")
        tap("cduLsk('"+k+"')")
    enter('DCT','2L');enter('TEST1','2R');tap("cduKey('EXEC')")
    assert 'ROUTE DISCONTINUITY' in p.locator('.cdu').inner_text()
    tap("cduKey('CLR')")
    enter('DCT','3L');enter('TEST2','3R');tap("cduKey('EXEC')")
    E("go('sim')")
    tap("useNavlog(true)")
    fid=E("f0().id")
    p.wait_for_timeout(400)
    p.reload()
    tap(f"activate('{fid}')")
    assert E("f0().motion.useImport&&routeCue(f0()).b.name==='TEST1'")
    print("Saved spherical path resumed")
    assert E("""()=>{
      for(const lon of [-1,-.1,0,.1,1]){
        const g=sphereLeg([0,-10],[0,0],[1,lon]);
        if(Math.abs(g.tangent-90)>1e-6)throw Error("unstable tangent");
      }
      const f=structuredClone(f0()),d=f.motion;
      f.missionStep=12;d.along=f.nm-9;d.cross=.35;
      if(routeCue(f).corridor)throw Error("skipped fix");
      d.fixIndex=routeCue(f).list.length-2;
      const c=routeCue(f);
      if(!c.corridor||c.error!==.35||!motionND(f).includes("SIM FINAL"))return false;
      d.along=f.nm-21;
      return !routeCue(f).corridor;
    }""")
    print("Tangent continuity, fix protection and final corridor passed")
    # Synthetic late fix, still ahead even though the aircraft is inside 20 NM.
    assert E("""()=>{
      const f=structuredClone(f0()),d=f.motion,pts=f.referencePlan.points;
      const dest=Fields[f.arr].coords;
      pts[1]=dest.map((v,i)=>v+(pts[0][i]-v)*.015);
      f.missionStep=12;
      Object.assign(d,{fixIndex:1,air:true,ap:true,lat:'LNAV',gs:175,alt:5400});
      d.dr=pts[1].map((v,i)=>v+(pts[0][i]-v)*.00001);
      const frame=geoFrame(f,d.dr);
      Object.assign(d,{along:frame.x,cross:frame.y,course:frame.bearing});
      const c=routeCue(f);
      if(!c||c.corridor||f.nm-d.along>=20||!(c.geo.remaining>0))throw Error('late geometry');
      f.fmc.geoLimits={2:'160/5400'};
      if(turnLead(f,c)!==0||motionND(f).includes('SIM FINAL'))throw Error('premature final');
      d.fixIndex=2;
      return routeCue(f).corridor&&motionND(f).includes('SIM FINAL');
    }""")
    print("Late constrained fix inside terminal corridor passed")
    assert E("""()=>{
      const f=structuredClone(f0()),d=f.motion,c=routeCue(f);
      if(!d.geo29||!c.geo||!motionND(f).includes('GEO SIM'))return false;
      const savedAlong=d.along; d.along=c.b.x+4;
      if(routeCue(f)?.b.name!==c.b.name)throw Error("Legacy axis overrode geographic leg");
      d.geo29=false; if(routeCue(f))throw Error("Projected overshoot guard missing");
      d.geo29=true; d.along=savedAlong;
      const off=sphereLeg([0,0],[0,10],[1,5]);
      if(Math.abs(off.cross+60.04)>.02||Math.abs(off.along-300.2)>.1)return false;
      f.missionStep=9;f.tq.parkingBrake=false;f.sys.irsAligned=true;delete f.sys.units;
      Object.assign(d,{time:120,air:true,alt:6000,speed:200,tas:220,ap:true,channel:'A',course:c.geo.bearing,heading:c.geo.bearing});
      if(Motion.select(f,'LNAV'))return false;
      f.plan.wind=20;f.plan.direction=(d.heading+90)%360;
      Motion.tick(f,.1);
      if(!d.bank||!d.dr||routeCue(f).dist>=c.dist)throw Error('wind');
      // Clone the same crossing for distinct signed residuals, never alter the public flight.
      for(const [limit,result] of [['180/070A','LOW 1000 / MAX 180 KT OVER'],['/050B','HIGH 1000'],['/055A065B','IN ALT'],['/060','IN ALT']]){
        const sample=structuredClone(f),sd=sample.motion,leg=routeCue(sample);
        sample.fmc.v.crzFL='350';sample.fmc.geoLimits={1:limit};
        sd.dr=leg.b.pos;sd.course=sd.heading=leg.geo.bearing;
        Motion.tick(sample,.01);
        const reports=sd.events.filter(x=>x.includes('SIM CROSS TEST1'));
        if(sd.navHistory.at(-2)!==reports[0])throw Error("missing crossing history");
        if(reports.length!==1||!reports[0].includes(result))throw Error(limit+JSON.stringify(reports));
        Motion.tick(sample,.01);
        if(sd.events.filter(x=>x.includes('SIM CROSS TEST1')).length!==1)throw Error('duplicate report');
      }
      for(const i of [1,2]){
        const cue=routeCue(f);d.dr=cue.b.pos;d.course=d.heading=cue.geo.bearing;
        Motion.tick(f,.1);
        if(d.fixIndex!==i)throw Error('sequence '+i);
      }
      const missed=structuredClone(f),g=missed.motion;
      missed.missionStep=12;
      g.dr=Fields[missed.arr].coords.slice();
      g.heading=(geoFrame(missed,g.dr).bearing+180)%360;
      for(const phase of [1,2]){
        g.ga=phase;
        Motion.tick(missed,.1);
        const frame=geoFrame(missed,g.dr);
        if(Math.abs(g.along-frame.x)>1e-7||Math.abs(g.cross-frame.y)>1e-7||
           Math.abs(g.course-frame.bearing)>1e-7)throw Error('GA frame divergence');
        const nd=motionND(missed);
        if(!nd.includes(phase===1?'OUTBOUND':'INBOUND')||nd.includes('TDX'))throw Error('GA ND');
      }
      f.referencePlan.points[0]=null;Motion.tick(f,.1);
      return !routeCue(f)&&d.lat==='ROLL';
    }""")
    print('Spherical geometry, wind, sequencing, invalidation passed')
    E("""()=>{const f=f0();Object.assign(f.motion,{time:5,air:true,alt:5000,gs:200,tas:200,dr:Fields[f.dep].coords,trackT:275});
    UI.cduPage='LEGS';go('cdu')}""")
    E("f0().fmc.v.crzFL='350'")
    enter('240/FL180','1R');tap("cduKey('EXEC')")
    assert E("""()=>{
      const f=structuredClone(f0()),d=f.motion,c=routeCue(f);
      Object.assign(d,{lat:'LNAV',ap:true,trackT:c.geo.bearing,vert:'VNAV',alt:9000});
      mcpState(f).altitude=35000;
      const t=Motion.target(f);
      if(t.alt!==18000||t.path.speed!==240||turnLead(f,c)!==0)throw Error(JSON.stringify(t));
      // Compress only the synthetic TEST1 -> TEST2 leg to about 5 NM.
      const close=structuredClone(f),pts=close.referencePlan.points;
      const span=geoDistances(c)[2]-c.dist;
      pts[1]=pts[0].map((v,i)=>v+(pts[1][i]-v)*5/span);
      close.fmc.geoLimits[2]='240/FL300';
      const conflict=Motion.profile(close);
      if(conflict.issue!=='TEST1/TEST2 RATE CONFLICT')throw Error(JSON.stringify(conflict));
      close.fmc.geoLimits[2]='240/FL185';
      if(Motion.profile(close).alt!==18000)throw Error('feasible pair rejected');
      // Consecutive descent with a following AT OR BELOW gate.
      close.motion.alt=20000;
      close.motion.tas=240;
      mcpState(close).altitude=6000;
      close.fmc.geoLimits[2]='220/FL175B';
      const descent=Motion.profile(close);
      if(!(descent.vs<0&&descent.gates[1].min>descent.min&&descent.gates[1].hi===17500))
        throw Error(JSON.stringify(descent));
      const near=structuredClone(close);
      near.motion.alt=18100;
      near.motion.gs=300;near.motion.tas=300;
      near.motion.dr=near.referencePlan.points[0].map((v,i)=>v-(pts[1][i]-v)/5);
      near.motion.trackT=routeCue(near).geo.bearing;
      if(Motion.profile(near).speed!==240)throw Error("premature speed reduction");
      near.referencePlan.points[1]=pts[0].map((v,i)=>(v+pts[1][i])/2);
      const preview=Motion.profile(near);
      if(preview.speed!==220||preview.speedFix!=='TEST2'||preview.alt!==18000)throw Error(JSON.stringify(preview));
      near.motion.speedInt=true;mcpState(near).ias=235;
      if(Motion.target(near).ias!==235)throw Error('intervention');
      close.motion.tas=320;
      if(!(Motion.profile(close).gates[1].min<descent.gates[1].min))throw Error('future time');
      close.fmc.geoLimits[2]='220/FL100B';
      if(!Motion.profile(close).issue.includes('RATE CONFLICT'))throw Error('impossible descent');
      close.motion.trackT=(routeCue(close).geo.bearing+180)%360;
      if(Motion.profile(close).issue!=='TEST1 NOT CLOSING')throw Error('diverging leg');
      delete f.fmc.geoLimits;
      if(!(turnLead(f,c)>0&&geoDistances(c)[2]>c.dist))throw Error('turn');
      Object.assign(d,{vert:'VNAV',vnavLevel:9000});
      if(Motion.target(f).mode!=='VNAV ALT'||Motion.target(f).alt!==9000)return false;
      if(Motion.select(f,'ALT INTV')||Motion.target(f).mode!=='VNAV SPD')return false;
      f.mcp.altitude=5000;
      if(Motion.target(f).mode!=='VNAV PTH')return false;
      f.mcp.ias=210;
      if(Motion.select(f,'SPD INTV')||Motion.target(f).ias!==210||Motion.target(f).mode!=='VNAV SPD')return false;
      if(Motion.select(f,'SPD INTV')||d.spdDescent||Motion.target(f).mode!=='VNAV PTH')throw Error('path not restored');
      if(Motion.select(f,'SPD INTV'))return false;
      Motion.select(f,'ALT HOLD');
      return !d.speedInt&&!d.spdDescent&&!!Motion.select(f,'SPD INTV');
    }""")
    print("Geographic crossing, fly-by lead, intervention and reversion passed")
    tap("cduLsk('2L')");tap("cduLsk('1L')")
    assert E("routeCue(f0()).b.name==='TEST1'&&f0().fmc.directMod.name==='TEST2'")
    tap("cduLsk('6L')")
    assert E("!f0().fmc.directMod")
    tap("cduLsk('2L')");tap("cduLsk('1L')");tap("cduKey('EXEC')")
    assert E("routeCue(f0()).b.name==='TEST2'&&f0().motion.direct29.index===2")
    print('Direct-to modification, erase and commit passed')
    tap("cduKey('PAGE:INDEX')");tap("cduLsk('2R')");tap("cduKey('NEXT')")
    enter('400/15','1L')
    assert E("UI.cduError==='INVALID ENTRY'&&!f0().fmc.wind29")
    tap("cduKey('CLR')")
    for _ in range(6):tap("cduKey('CLR')")
    enter('100/15','1L');enter('U0.4','2L');tap("cduLsk('1R')")
    assert E("f0().fmc.wind29==='100/15'&&f0().fmc.slope29==='U0.4'&&f0().fmc.cond29==='DRY'")
    p.locator('.cdu').screenshot(path='/tmp/ref2-29.png')
    print('TAKEOFF REF page two input and rejection passed')
    # Seed a temporary level-off, operate both intervention switches via mobile UI.
    E("""()=>{const f=f0(),d=f.motion;
     f.fmc.perf=true;f.missionStep=9;f.fmc.v.irsPos=trainingPos(f);
     Object.assign(f.sys,{irsL:'NAV',irsR:'NAV',irsAligned:true});delete f.sys.units;alignUnits(f);
     Object.assign(d,{air:true,ap:true,alt:9000,vnavLevel:9000,vert:'VNAV',lat:'LNAV',channel:'A',speed:220,tas:250});
     Object.assign(mcpState(f),{altitude:15000,ias:210});go('sim')}""")
    assert 'VNAV ALT' in p.locator('#pfd').text_content(),E("[guidance(f0()),Motion.target(f0()),document.querySelector('#pfd').textContent]")
    tap("Sim.control('ALT INTV')")
    assert 'VNAV SPD' in p.locator('#pfd').text_content()
    tap("Sim.control('SPD INTV')")
    assert E('f0().motion.speedInt&&Motion.target(f0()).ias===210')
    p.locator('#mainPanel').screenshot(path='/tmp/intervention30.png')
    tap("Sim.control('ALT HOLD')")
    assert E("!f0().motion.speedInt&&f0().motion.vert==='ALT HOLD'")
    assert not errors,errors
    print('Mobile ALT INTV, SPD INTV, PFD, ALT HOLD passed')
    # Isolated transition test, separate from the unseeded public23 flight.
    E("""()=>{const f=f0(),d=f.motion; f.missionStep=13;
      Object.assign(d,{radio:9,at:false,draft:'stale',requested:true,pendingCall:{station:'Tower'}});
      f.checks={confirmed_11:true,confirmed_12:true,confirmed_13:true,review_12_0:true,review_13_1:true};
      render()}""")
    tap("Sim.goAround()")
    assert E("!f0().motion.ga&&f0().motion.radio===9&&f0().checks.confirmed_13")
    E("Object.assign(f0().sys,{eng1:'run',pumpL:true,fuelSwitches:{LF:true}});render()")
    tap("Sim.control('A/T')")
    assert E("f0().motion.at")
    tap("Sim.goAround()")
    assert E("""()=>{const f=f0(),d=f.motion;
      return d.ga===1&&d.radio===7&&!d.requested&&!d.draft&&!d.pendingCall&&
        f.checks.confirmed_11&&!f.checks.confirmed_12&&!f.checks.confirmed_13&&
        !f.checks.review_12_0&&!f.checks.review_13_1}""")
    assert 'NM TO TURN' in p.inner_text('#telemetry')
    tap("Sim.control('APP')")
    assert 'APP • GA OUTBOUND' in p.inner_text('body')
    assert E("!f0().motion.app && f0().motion.ga===1")
    for width,height in [(320,780),(780,360),(844,390)]:
        p.set_viewport_size(dict(width=width,height=height))
        nd=p.locator('[data-watch="nd"]')
        assert 'SIM GA' in nd.text_content() and 'TDX' not in nd.text_content()
        assert nd.bounding_box()['width']<=width
    assert not errors,errors
    print('Go-around interlocks, clearance, review reset and ND labels passed')
