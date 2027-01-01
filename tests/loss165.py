"""Offline VAW140 final approach via touch controls. Read-only aircraft observations."""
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
    p.select_option('#practiceStage','13')
    click('PracticeLibrary.start()')
    p.locator('.progress19 bdi').filter(has_text='14 / 16 · ').first.wait_for()
    click("go('cockpit')")
    p.select_option('#jumpPanel','mcp')
    click("Crew.set('ilsExercise')")
    click("go('sim')")
    box=p.locator('#radioBox')
    freq=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
    click("go('cockpit')")
    p.select_option('#jumpPanel','all')
    x=p.locator('[onchange*="com1Standby"]:visible').first
    x.fill(freq);x.blur()
    click("pedSet('swap1')")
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
    click("go('sim')")
    click("Sim.readback()")
    p.fill('#reply',p.evaluate("()=> 'Cleared to land runway '+f0().plan.arrival+' '+f0().no"))
    click("Sim.readback()")
    assert not p.locator('#reply').count(),box.inner_text()
    click("Sim.control('APP')")
    def snapshot():
        return p.evaluate("()=>{const d=f0().motion;return [d.time,d.lat,d.vert,d.app,d.events.slice(-5)]}")
    click("FDR.toggle()")
    p.select_option('#rate','1')
    def advance():
        start=snapshot()[0]
        p.locator('#clock').tap()
        p.wait_for_function('t=>f0().motion.time>=t+1',arg=start)
        p.locator('#clock').tap()
        state=snapshot()
        print(state)
        return state
    assert advance()[1:4]==['LOC','G/S',True]
    def swap(i):
        click("go('cockpit')")
        p.select_option('#jumpPanel','all')
        click(f"Crew.navSet('swap',{i})")
        click("go('sim')")
    swap(1)
    assert snapshot()[1:4]==['LOC','G/S',True]
    swap(0)
    assert snapshot()[1:4]==['ROLL','PITCH',False]
    assert any('SIM APP LOST • NAV1 ACTIVE' in e for e in snapshot()[4])
    assert advance()[1:4]==['ROLL','PITCH',False]
    swap(0)
    assert snapshot()[1:4]==['ROLL','PITCH',False]
    click("Sim.control('APP')")
    assert advance()[1:4]==['LOC','G/S',True]
    click("FDR.toggle()")
    with p.expect_download() as dl:click("FDR.save()")
    log=json.loads(dl.value.path().read_bytes())
    rows=[r for part in log["parts"] for r in part["rows"]]
    swaps=[(r["lat"],r["vert"]) for r in rows if r["event"].startswith("SIM NAV1 swap")]
    print(len(rows),swaps)
    assert swaps==[("ROLL","PITCH")]*2
    assert not errors,errors
    b.close()
