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
    E("""()=>{const f=f0();f.pauseSys=true;cockpitAct('bat');cockpitAct('gpu');
        Object.assign(fmc(f),{rte:true,pos:true,perf:true});Object.assign(f.fmc.v,{crzFL:'350',rteO:f.dep,rteD:f.arr,fltNo:f.no});
        UI.cduPage='RTE';go('cdu')}""")
    def key(k):tap(f"cduKey('{k}')")
    def line(k):tap(f"cduLsk('{k}')")
    def typein(x):
        for c in x:key(c)
    typein('99');line('3L')
    assert 'RUNWAY NOT' in p.locator('.cdu').inner_text()
    key('CLR')
    p.locator('[onclick="cduKey(\'CLR\')"]').click(delay=850)
    assert E("UI.sp===''")
    typein('12L');line('3L');key('EXEC')
    assert E("fmc(f0()).v.rwy==='12L'")
    key('PAGE:LEGS')
    typein('240/FL180');line('1R')
    assert E("!fmc(f0()).limits&&!!fmc(f0()).legMod")
    key('EXEC')
    assert E("fmc(f0()).limits[0]==='240/FL180'")
    p.locator('.cdu').screenshot(path='/tmp/legs28.png')
    typein('FL390');line('2R')
    assert 'CHECK SPD' in p.locator('.cdu').inner_text()
    key('CLR')
    for i in range(5):key('CLR')
    key('DEL');line('1R');line('6L')
    assert E("fmc(f0()).limits[0]==='240/FL180'")
    assert E("""()=>{
      const f=structuredClone(f0()),d=f.motion=Motion.initial(f);
      Object.assign(d,{ap:true,air:true,vert:'VNAV',lat:'LNAV',alt:11000,leg:0});
      Object.assign(mcpState(f),{altitude:35000,ias:300});
      const t=Motion.target(f);if(t.alt!==18000||t.ias!==240)return false;
      if(!t.restricted||legLimit('240A220B',350))return false;
      f.fmc.limits[0]='220A240B';if(Motion.target(f).alt!==24000)return false;
      d.alt=27000;f.mcp.altitude=5000;if(Motion.target(f).alt!==22000)return false;
      d.alt=11000;f.mcp.altitude=35000;
      f.sys.irsAligned=true;const nd=motionND(f);if(!nd.includes('T/C')||!nd.includes('T/D'))return false;
      f.nm=100;d.gs=300;d.alt=12000;f.mcp.altitude=35000;
      f.fmc.limits={0:'240/FL180',1:'FL240'};
      let g=Motion.target(f).path;
      if(g.min!==4||g.vs!==1500||g.speed!==240)throw Error(JSON.stringify(g));
      f.fmc.limits[1]='FL300';
      if(!Motion.profile(f).issue.includes('CONFLICT'))return false;
      delete f.fmc.limits[1];f.mcp.altitude=15000;
      if(!Motion.profile(f).issue.includes('MCP'))return false;
      f.mcp.altitude=35000;d.along=19;
      if(!Motion.profile(f).issue.includes('RATE'))return false;
      f.fmc.limits[0]='150B';
      if(Motion.profile(f).vs!==2000)return false;
      d.trackT=d.course+180;
      if(!Motion.profile(f).issue.includes('NOT CLOSING'))return false;
      d.trackT=d.course;d.along=0;d.gs=0;
      if(legLimit('9995',350)||legLimit('09995',350).feet!==10000)return false;
      d.leg=1;if(Motion.target(f).alt!==35000)return false;
      d.lat='HDG SEL';d.ap=false;d.cross=6;d.heading=d.course;d.time=1;f.sys.irsAligned=true;
      Motion.select(f,'LNAV');
      if(d.lat!=='HDG SEL'||!guidance(f).armed.includes('LNAV'))return false;
      d.heading=d.course-30;Motion.sync(f);
      if(d.lat!=='LNAV'||d.armNav)return false;
      d.along=0;d.speed=240;d.heading=d.course;Motion.tick(f,0.1);
      return d.dr.every(Number.isFinite)&&Number.isFinite(d.trackT)&&!legLimit('210/FL350',350)&&legLimit('/14234A',350).feet===14230;
    }""")
    key('DEL');line('1R');key('EXEC')
    assert E("!fmc(f0()).limits[0]")
    assert not errors,errors
    key('PAGE:N1 LIMIT')
    assert '11.32.2' in p.locator('body').inner_text()
    print('RTE, CLR hold, LEGS, ERASE, EXEC, VNAV, LNAV capture, DR passed')
