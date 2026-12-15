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
    def upload(key,obj):
        p.locator('#'+key).set_input_files(dict(name='test.json',mimeType='application/json',buffer=json.dumps(obj).encode()))
    E("go('assign');replay314();go('efb');Bag.receive();Bag.open('EDIT')")
    old=E("f0().loadsheet.tow")
    p.fill("#revPax","142")
    E("Bag.revise()")
    assert E("f0().packet.rev===2&&f0().pax===142") and E("f0().loadsheet.tow")!=old
    E("Bag.open('OFP')")
    upload("navlogFile",dict(origin=dict(icao_code="OMDB"),destination=dict(icao_code="OSDI"),navlog=dict(fix=[dict(ident="TEST",distance="42"),dict(ident="TEST2",distance=11)])))
    p.wait_for_function("f0().referencePlan?.rows[1][2]===53")
    E("""()=>{Bag.open('TO');const f=f0();f.efb={inputs:{rwyDes:f.plan.departure,rwyLen:String(Air.runwayLength(f)),cond:'DRY',tow:String(f.loadsheet.tow),wdir:'90',wspd:'10',oat:'20',qnh:'1013',flaps:'5',packs:'ON',aice:'OFF',thrust:'TO'}};efbCalculate()}""")
    assert E("typeof f0().efb.result.cross==='string'")
    E("delete f0().efb.result.cross;render()")
    assert 'undefined' not in p.inner_text('.bag')
    assert E("""()=>[0,90,180,270].every((diff,n)=>{
     const f=f0(),i=efbInputs(f);i.wdir=(Air.end(f,false).heading+diff)%360;
     const r=efbCalc(f,i);return +r.headwind===[10,0,-10,0][n]&&+r.cross===[0,10,0,-10][n]
    })""")
    E("reviewSetup()")
    assert E("departureIssues(f0()).some(x=>x.includes('PERFORMANCE'))")
    p.locator('#reportEntry summary').tap()
    report=dict(source='Synthetic browser fixture only',zfw=E('f0().loadsheet.zfw'),block=E('f0().ofp.block'),minCG=19,maxCG=23,cg=21,minTrim=2,maxTrim=6,trim=4,n1=93,v1=120,vr=125,v2=130,tora=3000,toda=3000,asda=3000,required=2100)
    for k,v in report.items():p.fill(f'#reportEntry [name="{k}"]',str(v))
    p.fill('[name="cg"]',"35")
    p.locator('#reportEntry button').tap()
    assert not E("!!f0().efb.external")
    p.fill('[name="cg"]',"21")
    p.locator('#reportEntry button').tap()
    p.locator('[onclick="efbAcceptPerf()"]').tap()
    assert E("balanceOK(f0())&&efbAccepted(f0())&&!f0().fmc.to")
    E("efbSet('flaps','10')")
    assert not E("efbAccepted(f0())")
    assert not errors,errors
    print('wind quadrants, stale result, invalid CG, manual evidence and invalidation passed')
    b.close()
    server.shutdown()
