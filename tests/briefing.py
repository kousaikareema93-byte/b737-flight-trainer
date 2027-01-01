"""Real touch test of the crew briefing and PDF exports."""
import os
from pathlib import Path
from subprocess import check_output
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from packet import verify_packet

server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium")
    p=browser.new_page(is_mobile=True,has_touch=True,viewport={"width":360,"height":800})
    p.set_default_timeout(9000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    E=p.evaluate
    def click(code):
        p.locator(f'[onclick="{code}"]').first.tap()
        assert not errors,errors

    def app(k):
        click(f"Bag.open('{k}')")

    def pdf():
        with p.expect_download() as download:
            click("Bag.downloadDoc()")
        return check_output(["pdftotext",str(download.value.path()),"-"]).decode()

    p.goto(os.getenv("TRAINER_URL",f"http://127.0.0.1:{server.server_port}/"))
    click("go('assign')")
    p.locator("#scenario summary").tap()
    p.locator("#staleLoad").check()
    click("assignCustom()")
    fid=E("f0().id")
    initial=E("[f0().fmc,f0().mcp,f0().sys,efbInputs(f0())]")
    app("HOME")
    assert not E("f0().packet.received")
    click("Bag.receive()")
    click("Bag.check(0)")
    assert p.locator("#reviewError").inner_text() and not E("f0().disp.seen.ASSIGN")
    for k in ["ASSIGN","OFP","FUEL"]:
        click("Bag.check()")
    click("Bag.check()")
    assert E("UI.dispTab==='LOAD'&&!f0().disp.seen.LOAD")
    assert p.locator("#reviewError").inner_text()
    p.reload()
    click(f"activate('{fid}')")
    app("HOME")
    app("LOAD")
    assert E("f0().disp.seen.FUEL===1 && f0().packet.release.tow!==f0().loadsheet.tow")
    click("Bag.check(2)")
    assert E("f0().packet.rev===2 && f0().packet.release.tow===f0().loadsheet.tow")
    assert "Discrepancy report" in p.locator(".bag").inner_text()
    app("RELEASE")
    assert p.locator('[onclick="Bag.accept()"]').is_disabled()
    verify_packet(p,click)
    assert initial==E("[f0().fmc,f0().mcp,f0().sys,efbInputs(f0())]")
    first=E("f0()")
    app("EDIT")
    p.locator("#extra").fill("30000")
    click("Bag.revise()")
    assert p.locator("#requestError").inner_text() and first==E("f0()")
    p.locator("#extra").fill(str(first["disp"]["extra"]+500))
    alt=E("altChoices(f0())[1]")
    p.locator("#bagAlt").select_option(alt)
    p.locator("#bagDep").select_option("12R")
    p.locator("#kt").fill("12")
    click("Bag.revise()")
    f=E("f0()")
    assert f["plan"]["departure"]=="12R"
    assert f["ofp"]["alt"]==alt and f["disp"]["status"]=="pending"
    assert not f["disp"]["seen"] and f["packet"]["rev"]==first["packet"]["rev"]+1
    assert E("validDerived(f0())") and f["ofp"]["block"]!=first["ofp"]["block"]
    for title in ["Fuel Amendment","OFP Revision","Weather Update","Updated Loadsheet"]:
        assert title in p.locator(".bag").inner_text()
    app("DOCS")
    text=pdf()
    for item in [f["no"],alt,"12R",f["ofp"]["block"],f["loadsheet"]["tow"],"09012KT"]:
        assert str(item) in text,item
    pages=[page for page in text.split("\f") if page.strip()]
    assert len(pages)>=6 and all(page.count("TRAINING ONLY")==1 for page in pages)
    assert all(label in text for label in ("FLIGHT ASSIGNMENT","OPERATIONAL FLIGHT PLAN","FUEL PLANNING","LOADSHEET","WEATHER BRIEFING"))
    individual_pages=0
    for k in ["ASSIGN","OFP","LOAD","FUEL","WX"]:
        app(k)
        click("Bag.zoom(1)")
        assert E("UI.mag")>1
        click("Bag.zoom(-1)")
        if k=="OFP":
            click("Bag.page(1)")
            assert "ROUTE SUMMARY" in p.locator("article").inner_text()
            click("Bag.page(-1)")
        single=pdf()
        for label in ("STD UTC","ETE MIN","ETA UTC","SIM callsign slot","STD + ETE"):
            assert label in single,(k,label)
        individual_pages+=len([page for page in single.split("\f") if page.strip()])
        assert f["reg"] in single
        app("DOCS")
    assert individual_pages==len(pages)
    print(len(pages),"PDF pages with training label and matching total")
    for w,h in [(320,640),(390,844),(844,390)]:
        p.set_viewport_size(dict(width=w,height=h))
        for k in ["NOTAM","CHART","LDG","TO","WX","OFP","FUEL","EDIT"]:
            app("HOME")
            app(k)
            assert E("document.documentElement.scrollWidth<=innerWidth"),(k,w)
        p.locator("#deckHome").tap()
        assert p.locator(".hotspot").count()==10
        p.locator("#quickNav").select_option("efb")
        assert p.locator(".bag").count()
        print(w,"tablet and cockpit passed")
    verify_packet(p,click)
    saved=E("f0()")
    p.reload()
    click(f"activate('{fid}')")
    assert E("f0()")==saved and not errors, errors
    assert initial==E("[f0().fmc,f0().mcp,f0().sys,efbInputs(f0())]")
    print("Cross-check, fault correction, failure gates, manual review, revision, inbox, 6 PDF downloads, cockpit and resume passed")
    browser.close()
server.shutdown()
