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
        pos_lat:a[0]+(b[0]-a[0])*u+.25,pos_long:a[1]+(b[1]-a[1])*u}));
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
    tap("useNavlog()")
    fid=E("f0().id")
    p.wait_for_timeout(400)
    p.reload()
    tap(f"activate('{fid}')")
    assert E("f0().motion.useImport&&routeCue(f0()).b.name==='TEST1'")
    print("Saved projected path resumed")
    assert E("""()=>{
      const f=structuredClone(f0()),d=f.motion;
      if(!d.useImport||!motionND(f).includes('TEST1'))return false;
      const leg=routeCue(f);
      f.missionStep=9;f.tq.parkingBrake=false;
      Object.assign(d,{time:120,air:true,alt:6000,speed:200,tas:220,along:leg.b.x-.001,cross:leg.b.y,ap:true,channel:'A'});
      d.course=d.heading=Air.end(f).heading;
      f.sys.irsAligned=true;delete f.sys.units;
      if(Motion.select(f,'LNAV'))return false;
      d.dr=[...Fields[f.dep].coords];
      const control=structuredClone(f);
      Object.assign(f.fmc.v,{refFix:f.dep,refRad:'090',refDist:'20',refFix2:f.dep,refRad2:'180',refDist2:'10'});
      f.efis={mode:'MAP',range:40};
      for(let n=0;n<20;n++){
       if(!motionND(f).includes('data-nd-fix="2"'))throw Error('missing overlay');
       Motion.tick(f,.1);Motion.tick(control,.1);
       if(d.lat!=='LNAV'||JSON.stringify(d)!==JSON.stringify(control.motion))throw Error('FIX affected LNAV '+n);
      }
      if(!d.bank||d.fixIndex!==1||!motionND(f).includes('TEST2'))throw Error(JSON.stringify([d.bank,d.lat,d.fixIndex,d.ap]));
      f.referencePlan.points[0]=null;Motion.tick(f,.1);
      return !routeCue(f)&&d.lat==='ROLL';
    }""")
    print("UI discontinuity and activation, projected steering, ND, sequence and invalidation passed")
    b.close()
