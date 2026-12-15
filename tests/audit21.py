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
    E = p.evaluate
    import json
    from pathlib import Path
    out=Path(os.getenv("SHOTS","/tmp/arrival20"))
    out.mkdir(exist_ok=True,parents=True)
    def tap(code):
        p.locator(f'[onclick="{code}"]:visible').first.tap()
        assert not errors,errors
    def jump(k):
        p.select_option("#jumpPanel",k)
    def upload(r):
        p.locator("#arrivalFile").set_input_files(dict(name='fixture.json',mimeType='application/json',buffer=json.dumps(r).encode()))
    tap("go('assign')")
    tap("replay314()")
    tap("go('efb')")
    tap("Bag.receive()")
    tap("Bag.open('HOME')")
    baseline=E("f0().fmc")
    tap("Bag.open('DATA')")
    for i,key in enumerate(["AIRPORT","RUNWAY","APPROACH","BALANCE","PROFILE"]):
        data=json.loads(p.locator(".bag details pre").nth(i).text_content())
        vals=[[10,30,100],[120,3000,2900,3000,3000,2800],[10,30,100,3,110],[E("f0().loadsheet.zfw"),E("f0().loadsheet.tow"),20],[90000,85000,75000]][i]
        data.update(dict(zip([k for k,v in data.items() if v is None],vals)))
        data.update(source='QA fixture',edition='1',**{'from':'2020-01-01','until':'2099-01-01'})
        for bad in [dict(units='LB'),dict(revision=99),dict(until='2022-01-01'),dict(until='2028-02-31'),dict(registration='X')]:
            assert E('r=>!!Bag.checkSource(f0(),r.type,r)',{**data,**bad})
        assert not E('r=>Bag.checkSource(f0(),r.type,r)',data),key
        p.locator('#sourceFile').set_input_files(dict(name='qa.json',mimeType='application/json',buffer=json.dumps(data).encode()))
        p.wait_for_function("k=>!!f0().packet.sources?.[k]",arg=key)
    assert E("f0().fmc")==baseline
    fid=E("f0().id")
    p.reload()
    tap(f"activate('{fid}')")
    assert E("Object.keys(f0().packet.sources).length")==5
    tap("go('cockpit')")
    jump('explorer')
    assert p.locator('.pathRow.fed').count()==0
    tap("FlightDeck.open('forward')")
    tap("ovAction('bat')")
    tap("ovAction('gpu')")
    jump("explorer")
    assert p.locator('.pathRow.fed').count()==3
    for k in ['HYD','FUEL','AIR','AC']:
        p.select_option('#network',k)
        assert p.locator('.pathRow').count()>=2
    assert 'EXT' in p.inner_text('#paths')
    E("()=>{let s=f0().sys;Object.assign(s,{eng1:'run',gen1:true,loss:{idg1:true}})}")
    jump("forward")
    assert p.locator("[onclick=\"ovAction('gen1')\"]").first.get_attribute("aria-pressed")=='true'
    assert E("grid(f0().sys).ac[0]==='EXT'")
    jump('home')
    assert '---- / ----' in p.text_content('#deckScene')
    assert '#f52f1d' not in p.inner_html('#deckAlerts')
    E("()=>{const f=f0();f.sys.fireTest=true;FlightDeck.live(f)}")
    assert '#f52f1d' in p.inner_html('#deckAlerts')
    assert E("""()=>{const f=structuredClone(f0()),s=f.sys;
      s.loss={feedL:true};s.fuelSwitches={LF:true};s.pumpL=true;
      return !fuelFeed(s,1)&&indications(s).includes('LF PUMP LOW PRESSURE')
    }""")
    assert not errors,errors
    print("5 source packages, 25 rejection checks, manual FMC, refresh, explorer and generator isolation passed")
    b.close()
    server.shutdown()
