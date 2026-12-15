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
    E("go('assign');replay314();Sim.enable();ovAction('bat');ovAction('gpu')")
    assert E("""()=>{
      const f=f0(),s=f.sys;
      const sample={ofp:{taxi:300,block:12323,trip:6419,fuel:{tof:12023,block:12323,taxi:300}},loadsheet:{ok:true,zfw:54625,tow:66648,ramp:66948},motion:{fuel:12323,along:0},nm:100};
      if(!massCheck(sample,66648)||massCheck(sample,12023)||arrivalFuel(sample)!==5604)return false;
      sample.motion.fuel-=200;if(arrivalFuel(sample)!==5604)return false;
      sample.motion.fuel-=110;if(arrivalFuel(sample)!==5594)return false;
      overheadSelect('irsL','NAV');overheadSelect('irsR','NAV');
      alignUnits(f,4);if(s.irsAligned)return false;
      alignUnits(f,2,trainingPos(f));f.motion.gs=2;alignUnits(f,1);if(s.units.L.progress)return false;
      f.motion.gs=0;alignUnits(f,4);if(!s.irsAligned)return false;
      overheadSelect('irsL','ALIGN');overheadSelect('irsL','NAV');
      if(s.irsAligned||!s.units.L.fast)return false;
      alignUnits(f,1,trainingPos(f));if(!s.irsAligned)return false;
      const m=fmc(f);m.rte=true;
      f.referencePlan={rev:f.packet.rev,rows:[['ONE','DCT',50,90],['TWO','A1',95,120]]};
      UI.cduPage='RTE REF';
      function put(k,v){UI.sp=v;routeSheetKey(f,m,k)}
      put('2L','DCT');put('2R','ONE');put('3L','A1');
      if(routeSheetExec(f,m)!=='ROUTE DISCONTINUITY')return false;
      put('3R','TWO');if(routeSheetExec(f,m)||!m.refAct)return false;
      put('3R','DELETE');if(m.refAct[1].to!=='TWO'||routeSheetExec(f,m)!=='ROUTE DISCONTINUITY')return false;
      UI.cduPage='DEP/ARR INDEX';cduLsk('2R');UI.sp=f.plan.arrival;cduLsk('1R');cduKey('EXEC');
      return m.v.arrivalRwy===f.plan.arrival&&altChoices(f).length>2&&windLabel(f,f.dep)!==windLabel(f,f.arr);
    }""")
    print("Mass sample, taxi budget, IRS movement, realignment, reference route gaps, arrival and weather passed")
    assert not errors,errors
    b.close()
