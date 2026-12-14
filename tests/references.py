"""CDU context, offline exercise and optional unmodified NOAA JSON downloads."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium")
    p=browser.new_page(is_mobile=True,has_touch=True,viewport={"width":390,"height":844})
    p.set_default_timeout(10000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    E=p.evaluate
    def tap(action):
        p.locator(f'[onclick="{action}"]').first.tap()
        assert not errors,errors

    p.goto(os.getenv("TRAINER_URL",f"http://127.0.0.1:{server.server_port}/"))
    for action in ["go('assign')","assignCustom()","Bag.open('HOME')","Bag.receive()",
                   "go('cockpit')","FlightDeck.open('cdu')","cduKey('PAGE:RTE')"]:
        tap(action)
    for char in "OMDB":
        tap(f"cduKey('{char}')")
    tap("cduLsk('1L')")
    tap("cduKey('O')")
    snapshot="[UI.cduPage,UI.sp,UI.cduError,f0().fmc]"
    before=E(snapshot)
    assert before[0:2]==["RTE","O"] and before[-1]["p"]["rteO"]=="OMDB"
    for width,height in [(390,844),(844,390)]:
        p.set_viewport_size(dict(width=width,height=height))
        for key in ["OFP","LOAD","WX"]:
            tap(f"Bag.reference('{key}')")
            assert p.locator("dialog[open] article").count()
            assert E("document.querySelector('dialog').scrollWidth<=innerWidth")
            p.locator("dialog button").tap()
            p.locator("dialog").wait_for(state="detached")
            assert before==E(snapshot) and not p.locator("dialog").count()
    print("CDU page, pending entry, scratchpad and references passed")
    tap("go('efb')")
    tap("Bag.open('WX')")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    p.context.set_offline(True)
    original=E("[f0().plan,f0().ofp,efbInputs(f0())]")
    wx=p.get_by_label("NOAA JSON")
    assert "SIM WX" in p.locator(".weather").inner_text()
    wx.set_input_files(dict(name="invalid.json",mimeType="application/json",buffer=b"[]"))
    p.wait_for_function("document.querySelector('#wxError').textContent")
    assert E("!f0().packet.reports")
    print("Offline weather and rejection of empty file passed")
    if os.getenv("WX_FILES"):
        wx.set_input_files(os.environ["WX_FILES"].split(","))
        p.wait_for_function("f0().packet.reports?.length===2")
        assert E("[f0().plan,f0().ofp,efbInputs(f0())]")==original
        assert p.locator(".weather code").count()==2
        reports=E("f0().packet.reports")
        p.reload()
        assert E("f0().packet.reports")==reports
        print("Imported NOAA files, times and persistence passed",[(r["station"],r["type"],r["time"]) for r in reports])
    assert not errors,errors
    browser.close()
server.shutdown()
