"""Standalone Chromium checks for the flight deck, including offline restart."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    page = browser.new_page(viewport=dict(width=1280, height=800))
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda e: errors.append(e))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    read = page.evaluate

    def click(code):
        page.locator(f'[onclick="{code}"]').first.click()
        assert not errors, errors

    def overhead(key):
        page.locator(f"""[onclick^="ovAction('{key}'"]""").first.click()
        assert not errors, errors

    click("go('assign')")
    click("assignCustom()")
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    for n in (1,2):
        field = page.get_by_label(f"VHF {n} STBY", exact=True)
        field.fill("121.500")
        field.blur()
    for name in read("Object.keys(knobs)"):
        value = read("k=>knobValue(f0(),k)", name)
        click(f"turn('{name}',1)")
        assert read("k=>knobValue(f0(),k)", name) != value, name
        click(f"turn('{name}',-1)")
        assert read("k=>knobValue(f0(),k)", name) == value, name
    page.locator('[data-key="heading"] .pin').hover()
    page.mouse.wheel(0, -100)
    page.wait_for_function("f0().mcp.heading===1")
    click("turn('heading',-1)")
    click("turn('heading',-1)")
    assert read("f0().mcp.heading") == 359
    click("turn('heading',1)")
    assert read("f0().mcp.heading") == 0
    click("pedSet('swap2')")
    assert read("f0().ped.com2") == "121.500"
    click("ovSetMode('pilot')")
    overhead("gpu")
    for pump in ("CL", "CR", "LA", "RA", "LF", "RF"):
        overhead(pump)
        assert read("k=>f0().sys.fuelSwitches[k]", pump)
        overhead(pump)
        assert not read("k=>f0().sys.fuelSwitches[k]", pump)
    for key in (
        "xfeed",
        "hydEngA",
        "hydEngB",
        "hydElecA",
        "hydElecB",
        "packL",
        "packR",
        "bleed1",
        "bleed2",
        "apuBleed",
        "isolation",
    ):
        overhead(key)
        assert read("k=>f0().sys[k]", key)
        overhead(key)
        assert not read("k=>f0().sys[k]", key)
    for mode in ("ALTN", "MAN", "AUTO"):
        overhead("pressMode")
        assert read("f0().sys.pressMode") == mode
    for k in ("irsL", "irsR"):
        for mode in ("ALIGN", "NAV", "ATT", "OFF"):
            overhead(k)
            assert read("k=>f0().sys[k]", k) == mode
    click("ovSetMode('training')")
    page.context.set_offline(True)
    page.reload()
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    assert page.locator(".glass svg").count() == 3
    assert read("f0().ped.com2") == "121.500"
    assert (
        read("getComputedStyle(document.querySelector('.screens')).display") == "grid"
    )
    assert not errors, errors
    print("Knobs, overhead switches and offline restart passed")
