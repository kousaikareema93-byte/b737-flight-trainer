"""Manual A/T transition using VAW574 pre-Tower checkpoint from batch 79."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=Path(sys.argv[1])
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle['flights'][bundle['active']]
assert (original.get('engineeringRun') and original['dep']=='OMAA' and original['arr']=='OEJN')
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=int(os.getenv('WIDTH',360)),height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(8000)
    lab=True
    p.goto(os.getenv('TRAINER_URL',f'http://127.0.0.1:{srv.server_port}/'+('?engineering=1' if lab else '')))
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    assert p.evaluate("caches.has('b737-trainer-"+('v32.34' if os.getenv('BASE') else 'v32.36')+"')")
    p.reload()
    def click(k):
        p.locator(f'[onclick="{k}"]:visible').first.tap()
        assert not errors,errors
    def go(k):
        click(f"go('{k}')")
        if k=='cockpit':click("FlightDeck.open('all')")
    def export():
        go('io')
        with p.expect_download() as dl:click('exportAll()')
        return json.loads(dl.value.path().read_bytes())
    go('io')
    p.locator('[onchange="importFile(this)"]').set_input_files(source)
    p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
    before=export()
    assert set(bundle['flights'])<=set(before['flights'])
    assert all(x in before['practice']['points'] for x in bundle['practice']['points'])
    go('menu')
    click("activate('"+original['id']+"')")
    go('mission')
    click("StageRetry.list()")
    def field(fn,k,v):
        x=p.locator(f"""[onchange="{fn}('{k}',this.value)"]:visible""").first
        if x.locator('option').count():x.select_option(str(v))
        else:x.fill(str(v));x.blur()
    def key(k):click(f"cduKey('{k}')")
    def lsk(k):click(f"cduLsk('{k}')")
    def exchange(index,reply):
        go("sim")
        box=p.locator("#radioBox")
        print("Channel",box.inner_text()[:180])
        frequency=re.search(r'COM1 (\d{3}\.\d{3}) MHz',box.inner_text())[1]
        go("cockpit")
        field("pedSet","com1Standby",frequency)
        click("pedSet('swap1')")
        go("sim")
        click("Sim.readback()")
        if index==3 and os.getenv('GEO_DEP'):
            clearance=box.locator('div[dir=ltr]').filter(has_text='intercept SIM DCT').first.inner_text()
            print('Tower geographic',clearance)
            p.fill('#reply',reply+", "+flight)
            click('Sim.readback()')
            assert '3/10' in box.inner_text()
            reply=clearance.split(', ',1)[1]
        if index==6:
            assigned=re.search(r'Descend to (\d+)',box.inner_text())[1]
            reply="Descend to "+assigned+" feet"
        if index==0:
            code=re.search(r'SQUAWK (\d{4})',box.inner_text())[1]
            go("cockpit")
            field("pedSet","squawk",code)
            go("sim")
            reply+=" squawk "+code
        p.fill("#reply",reply+", "+flight)
        click("Sim.readback()")
        assert str(index+1)+"/10" in box.inner_text(),box.inner_text()
        if index==6:return assigned

    p.locator('[data-retry="9"]').first.tap()
    go('sim')
    flight=original['no']
    v=original['fmc']['v']
    rwy,initial,trim=v['rwy'],'5000',original['efb']['external']['trim']
    speeds=[v['v1'],v['vr'],v['v2']]
    def body():return p.locator('#app').inner_text()
    clock=p.locator('#clock')
    click("Sim.control('ENERGY')")
    p.fill('#initialSIM',initial)
    if os.getenv('RED_FT'):
        p.locator('summary').filter(has_text='توقفات الصعود').tap()
        p.fill('#reduceSIM',os.environ['RED_FT'])
    p.locator('#geoDeparture').check()
    click("Sim.control('STEP CLIMB')")
    exchange(3,"Runway "+rwy+" cleared for takeoff"+(" climb to "+initial if os.getenv("STEP_CLIMB") else ""))
    p.locator("[data-axis=toes]").press("Home")
    go("cockpit")
    for _ in range(40):
        pos=float(re.search(r'ACT ([0-9.]+) · FMC',body())[1])
        if pos==float(trim):break
        click('trimMove(1)' if pos<float(trim) else 'trimMove(-1)')
    assert "MATCH" in p.inner_text("#labTrim")
    if os.getenv("LONG_ALPHA"):click("mcpSet('fdL')")
    field("mcpSet","altitude",initial)
    field("mcpSet","ias",speeds[-1])
    go("sim")
    click("Company.send('cabin')")
    p.fill('#companyReply',flight+' PAX '+str(original['pax']))
    click('Company.reply()')
    go("mission")
    for j in range(2):p.locator(".review").nth(j).tap()
    go("sim")
    print("Readiness",p.inner_text("[data-ready]"))
    telemetry=p.locator("#telemetry")
    def run(rate):
        p.select_option("#rate",str(rate))
        before=re.search(r"Ⅱ (\d+:\d+:\d+)",telemetry.inner_text())[1]
        clock.tap()
        # A short accelerated segment may auto-pause before Playwright polls.
        # Accept only visible motion or a changed simulation time.
        started=re.compile(r"▶|Ⅱ (?!"+re.escape(before)+r")\d+:\d+:\d+")
        telemetry.filter(has_text=started).wait_for(timeout=5000)
    def stopped():
        telemetry.filter(has_text="Ⅱ").wait_for(timeout=45000)
        if os.getenv("UI_SHOTS"):
            p.locator(".watch").first.screenshot(path=os.path.join(os.environ["UI_SHOTS"],f"flight-{len(os.listdir(os.environ['UI_SHOTS'])):02}.png"))
        print(telemetry.inner_text()[:190])
    if os.getenv("TOGA"):
        if os.getenv('ROLL_FLOW'):click("Sim.control('ROLL FLOW')")
        click("Sim.control('TO/GA')")
        assert "A/T ARM" in body()
        click("Sim.control('A/T')")
        click("Sim.control('TO/GA')")
        assert "CDU N1 LIMIT" in body(),body()[:450]
        go("cdu")
        key("PAGE:N1 LIMIT")
        lsk("1L");lsk("1L");key("EXEC")
        assert "ACT N1" in p.inner_text(".cdu-display"),body()[:550]
        go("sim")
        click("Sim.control('TO/GA')")
        assert "SIM N1" in telemetry.inner_text()
    else:thrust.press("End")
    run(2)
    pitch=p.get_by_label("YOKE INPUT",exact=True)
    pitch.scroll_into_view_if_needed()
    box=pitch.bounding_box()
    import time
    deadline=time.monotonic()+40
    while float(re.search(r"IAS ([\d.]+)",telemetry.inner_text())[1])<int(speeds[1]):
        assert time.monotonic()<deadline
        assert "▶" in telemetry.inner_text(),telemetry.inner_text()
        if os.getenv("TOGA") and 125<float(re.search(r"IAS ([\d.]+)",telemetry.inner_text())[1])<138:
            print("Roll check",telemetry.inner_text()[:350])
            assert "SIM THR HLD" in telemetry.inner_text() and "100.0/100.0%" in telemetry.inner_text()
        p.wait_for_timeout(80)
    p.mouse.move(box["x"]+box["width"]*.76,box["y"]+box["height"]/2)
    p.mouse.down()
    try:stopped()
    finally:p.mouse.up()
    assert "AIR" in telemetry.inner_text()
    if os.getenv("TOGA"):
        print("Departure",telemetry.inner_text()[:540])
        assert "80 KNOTS · V1 · ROTATE · V2" in telemetry.inner_text()

    go('mission')
    click('missionAdvance()')
    go('sim')
    click("Crew.selectGear('UP')")
    run(4)
    stopped()
    print('THR',telemetry.inner_text()[:780])
    assert 'SIM CLB N1' in telemetry.inner_text()
    run(4)
    stopped()
    with p.expect_download() as dl:click('FDR.save()')
    dl.value.save_as(sys.argv[2])
    rows=[x for part in json.loads(Path(sys.argv[2]).read_bytes())['parts'] for x in part['rows']]
    caps=[x for x in rows if (x.get('forces') or {}).get('clbCapN1')]
    assert rows[-1]['geoTurn']
    assert caps and all(x['at'] and not x['ap'] and not x['takeoffPower'] for x in caps)
    for x in [caps[0],caps[-1]]:
        print('CAP',x['time'],x['altFt'],x['forces']['clbCapN1'],x['engines'][0]['n1'],x['heading'],x['course'])
    bundle2=export()
    points=bundle2['practice']['points']
    assert all(x in points for x in before['practice']['points'])
    new=[x for x in points if x['snap']['id'] not in before['flights'] and x['stage']==9]
    assert new and 'intercept SIM DCT' in new[0]['snap']['motion']['clearanceHistory'][-1]['answer']
    print('Full transfer',len(points),len(new))
    assert not errors and raw==source.read_bytes()
    b.close()
