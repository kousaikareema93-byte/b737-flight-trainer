"""Exercise the stable origin's storage, then load the new interface on that origin."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from subprocess import check_output
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = b.new_page(service_workers="block")
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))

    def click(fn):
        p.locator(f'[onclick="{fn}"]').first.click()

    for name in ["index.html", "deck.js", "deck.css", "coach.js"]:
        asset = check_output(["git", "show", "85ed5e9:" + name])
        p.route(url + name, lambda route, request, data=asset: route.fulfill(body=data))
    p.goto(url + "index.html")
    assert p.evaluate("typeof Motion") == "undefined"
    click("go('assign')")
    click("assignCustom()")
    click("go('cockpit')")
    click("turn('heading',1)")
    click("pedSet('swap1')")
    click("go('mission')")
    p.locator(".review").first.click()
    saved = p.evaluate("f0()")
    p.unroute_all()
    p.reload()
    click("activate('" + saved["id"] + "')")
    assert p.evaluate("f0()") == saved
    click("go('assign')")
    click("assignCustom()")
    click("Sim.enable()")
    assert p.evaluate("f0().motion.time") == 0
    click("Sim.start()")
    assert not p.evaluate("Sim.running(f0())")
    click("go('menu')")
    click("activate('" + saved["id"] + "')")
    assert p.evaluate("f0()") == saved
    assert not errors, errors
    print("Stable saved flight and new dynamic flight coexist")
