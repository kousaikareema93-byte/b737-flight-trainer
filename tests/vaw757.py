"""Touch rotation from supplied VAW757 original roll. Read-only FDR diagnosis of its separate retry."""
import json,re,sys,os,math
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

source=next(Path(x) for x in sys.argv[1:] if "flights" in x)
raw=source.read_bytes()
bundle=json.loads(raw)
original=bundle["flights"]["F1798468856071-72bqfa"]
rec=json.loads(next(Path(x) for x in sys.argv[1:] if "FDR" in x).read_bytes())
rows=[x for part in rec["parts"] for x in part["rows"]]
assert rec["id"]==bundle["active"] and original["no"]==rec["flight"]=="VAW757"
print("Recorded retry",rec["build"],len(rows),[max(x[k] or 0 for x in rows) for k in ("pitch","vsFpm","pitchRate")])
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
    fid=original['id']
    assert before['flights'][fid]['motion']==original['motion']
    go('menu')
    click("activate('"+fid+"')")
    go('sim')
    if 'REC' not in p.inner_text('#fdrStatus'):click('FDR.toggle()')
    if os.getenv('VIEWS109'):
        from views109 import check
        check(p)
        assert not errors,errors
        b.close()
        sys.exit(0)
    status=p.locator('#telemetry')
    print('START',status.inner_text()[:330])
    if os.getenv("LOW"):
        frame=status.locator("[data-departure-frame]").inner_text()
        print("FRAME",frame.splitlines()[0])
        assert "121°T" in frame and "340°T" in frame and "OMDB–OEJN" in frame
    both=p.locator('[data-axis=both]').first
    if os.getenv('LOW'):
        click("Sim.control('TO/GA')")
        assert 'SIM THR HLD' in status.inner_text()
        p.locator('#clock').tap()
        p.wait_for_timeout(1700)
        p.locator('#clock').tap()
        print("HOLD",status.inner_text()[205:440])
        assert "LEVERS 43.0/43.0%" in status.inner_text() and "LEVER DEMAND 53.7/53.7%" in status.inner_text()
    both.press('End')
    if not os.getenv('FULL'):
        for i in range(4):both.press('ArrowLeft')
    if not os.getenv('LOW'):click("Sim.control('TO/GA')")
    p.select_option('#rate',os.getenv('RATE','1'))
    p.locator('#clock').tap()
    yoke=p.locator('#controls input[data-yoke]').first
    assert yoke.get_attribute('aria-label')=='YOKE INPUT'
    yoke.scroll_into_view_if_needed()
    box=yoke.bounding_box()
    client=p.context.new_cdp_session(p)
    def pull(v):
        pt=dict(x=box['x']+box['width']/2+v*(box['width']-16)/30,y=box['y']+box['height']/2)
        client.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[pt]))
        print('Pull',yoke.input_value(),status.inner_text()[:93])
    status.filter(has_text=re.compile(r'IAS 15[4-9]\.')).wait_for(timeout=18000)
    pull(int(os.getenv("PULL",3)))
    status.filter(has_text='· AIR ·').wait_for(timeout=25000)
    print('AIR',status.inner_text()[:185])
    if os.getenv("CLIMB"):status.filter(has_text="Ⅱ").wait_for(timeout=30000)
    if os.getenv("HOLD"):p.wait_for_timeout(int(os.environ["HOLD"]))
    client.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    p.wait_for_timeout(1000)
    if '▶' in status.inner_text():p.locator('#clock').tap()
    if os.getenv('COAST'):
        go("mission")
        click("missionAdvance()")
        go("sim")
        if os.getenv('REDUCE'):
            for _ in range(int(os.environ['REDUCE'])):both.press('ArrowLeft')
        if os.getenv('REVIEW'):
            click("Sim.control('REVIEW CLB')")
            assert not p.locator("[onclick*=REVIEW][onclick*=CLB]").count()
            accepted=export()['flights'][fid]
            assert accepted['fmc']['energy']==1
            assert accepted['fmc']['v']==original['fmc']['v']
            print("CUES",accepted['motion']['reduceCue'],accepted['motion']['accelCue'])
            go('sim')
            p.select_option('#rate','4')
        p.locator('#clock').tap()
        if os.getenv("REVIEW"):
            status.filter(has_text='THR REVIEW').wait_for(timeout=18000)
            print('RED',status.inner_text()[:260])
            assert 'SIM CLB N1' in status.inner_text() and 'Ⅱ' in status.inner_text()
            p.locator('#clock').tap()
            status.filter(has_text='ACCEL REVIEW').wait_for(timeout=18000)
        if os.getenv('PUSH_MS'):
            yoke.scroll_into_view_if_needed()
            box=yoke.bounding_box()
            pull(-2)
            p.wait_for_timeout(int(os.environ["PUSH_MS"]))
            client.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        p.wait_for_timeout(int(os.environ["COAST"]))
        if '▶' in status.inner_text():p.locator('#clock').tap()
    print('STOP',status.inner_text()[:180])
    with p.expect_download() as dl:click('FDR.save()')
    out=json.loads(dl.value.path().read_bytes())
    data=[x for part in out['parts'] for x in part['rows']]
    if os.getenv('OUTPUT'):Path(os.environ['OUTPUT']).write_text(json.dumps(out))
    print('RESULT',[(round(x['time'],1),round(x['ias'],2),x['stick'],round(x['pitch'],2),x['at'],x['engines'][0]['n1']) for x in data if x['event']=='LIFTOFF'])
    print("PEAK",[(k,max(x[k] or 0 for x in data if x["air"])) for k in ["pitch","vsFpm","pitchRate"]])
    assert any(x['event']=='LIFTOFF' and not x['ap'] for x in data)
    if os.getenv('REVIEW'):
        clb=[x for x in data if x.get('manualClb') and x.get('forces')]
        assert clb and all(x['at'] and not x['ap'] and not x['thrustHold'] for x in clb)
        for x in [clb[0],clb[-1]]:
            print("CLB",x['time'],x['altFt'],x['pitch'],x['vsFpm'],x['engines'][0]['n1'],x['forces'].get('clbCapN1'))
        assert clb[-1]['engines'][0]['n1']<98.4
    if os.getenv('PUSH_MS'):
        push=[x for x in data if x['stick']==-2 and x['event']=='TICK']
        assert len(push)>4 and all(not x['ap'] for x in push)
        print('PUSH',len(push),[(x['time'],x['pitch'],x['pitchRate'],x['vsFpm']) for x in (push[0],push[3],push[-1])])
        assert push[-1]['pitchRate']<0 and data[-1]['stick']==0
    if os.getenv("CLIMB"):
        assert data[-1]["air"] and data[-1]["altFt"]>=61 and data[-1]["vsFpm"]>0 and not data[-1]["ap"]
        print("CLIMB",data[-1]["time"],data[-1]["altFt"],data[-1]["stick"])
    if os.getenv('LOW'):
        assert data[-1]['event']=='YOKE RELEASE stick' and data[-1]['stick']==0
        assert max(b['time']-a['time'] for a,b in zip(data,data[1:]))<.1001
        selected=next(x for x in data if x['event']=='MODE SELECT TO/GA THR HLD')
        assert selected['thrustHold'] and selected['n1Limit']==98.4
        assert all(abs(v-53.712)<.001 for v in selected['leverN1'])
        assert all(abs(e['n1']-95.264)<.001 for e in data[-1]['engines'])
        print('PASS RELEASE + HOLD + 10Hz',len(data))
    assert not errors and raw==source.read_bytes()
    if os.getenv('OUTPUT'):Path(os.environ['OUTPUT']).write_text(json.dumps(out))
    b.close()
