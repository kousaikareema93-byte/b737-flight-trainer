"""Use the included start-of-takeoff practice point, no injected state."""
import json,re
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
    p.set_default_timeout(10000)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
    p.context.set_offline(True)
    p.reload()
    def click(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    p.locator('summary').filter(has_text='Independent Practice').first.tap()
    p.select_option('#practiceStage','10')
    click('PracticeLibrary.start()')
    p.locator('.progress19 bdi').filter(has_text='11 / 16 · ').first.wait_for()
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    panel=p.locator('[data-sim-nav]:visible').first
    freq,course=re.search(r'(\d+\.\d+) MHz · (\d+)°T',panel.inner_text()).groups()
    click("Crew.navSet('manual',0)")
    def setval(label,value):
        x=p.locator(f'[aria-label="{label}"]:visible').first
        x.fill(value);x.blur()
    setval('NAV1 STBY','110.20')
    assert panel.locator('[aria-label="NAV1 STBY"]').input_value()=='108.15'
    for i,side in [(1,'L'),(2,'R')]:
        setval(f'NAV{i} STBY',freq)
        assert f'NAV{i} ACT 108.10' in panel.inner_text()
        click(f"Crew.navSet('swap',{i-1})")
        setval('COURSE '+side,course)
        assert panel.inner_text().count('TUNED')==i
    p.reload()
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    assert panel.inner_text().count('TUNED')==2
    assert not errors,errors
    print('Offline NAV1 NAV2, invalid channel, transfers, CRS L/R and reload passed',freq,course)
    # Signal unit tests on a detached copy of the UI-programmed receivers only.
    print(p.evaluate("""()=>{
      const f=structuredClone(f0()),d=f.motion,s=f.sys;
      Object.assign(d,{air:true,ap:true,app:false,ga:false,channel:'A',arrStep:2,along:f.nm-5});
      Object.assign(s,{irsAligned:true,ilsExercise:true});
      if(!Crew.deviations(f)||!Crew.deviations(f,1))throw Error('no signal');
      function checkLoss(channel,vertical,change,reason){
        const trial=structuredClone(f),m=trial.motion;
        Object.assign(m,{channel,time:90,app:true,lat:'LOC',vert:vertical,events:[],bank:3,armNav:false});
        change(trial);
        Motion.sync(trial);
        if(m.app||m.lat!=='ROLL'||m.roll!==3||m.vert!==(vertical==='G/S'?'PITCH':vertical))
          throw Error('fallback '+JSON.stringify(m.events));
        Motion.sync(trial);
        const lost=m.events.filter(x=>x.includes('SIM APP LOST'));
        if(lost.length!==1||!lost[0].includes(reason))throw Error(JSON.stringify(m.events));
      }
      checkLoss('A','V/S',x=>x.sys.navSim.active[0]=10820,'NAV1 ACTIVE');
      checkLoss('B','G/S',x=>x.mcp.courseR=(x.mcp.courseR+1)%360,'MCP COURSE R');
      s.navSim.active[0]=s.navSim.active[0]===10810?10815:10810;
      if(Crew.deviations(f)||!Crew.deviations(f,1)||!Motion.select(f,'APP')?.includes('NAV1 ACTIVE'))throw Error('isolation');
      d.channel='B';
      if(Motion.select(f,'APP')||!d.app)throw Error('CMD B failed');
      f.mcp.courseR=(f.mcp.courseR+1)%360;
      if(Crew.deviations(f))throw Error('wrong course');
      delete s.navSim;
      if(!Crew.deviations(f))throw Error('legacy');
      return 'LOC and G/S loss, receiver isolation, APP rejection/arm, wrong course and legacy passed';
    }"""))
    b.close()
