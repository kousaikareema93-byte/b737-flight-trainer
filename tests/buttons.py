"""Click each initially enabled panel button from a repeatable browser state."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = browser.new_page(viewport=dict(width=1440, height=1350))
    errors = []
    p.on("pageerror", lambda error: errors.append(error))
    p.on("dialog", lambda d: d.accept())
    p.set_default_timeout(5000)
    p.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    for action in ["go('assign')", "assignCustom()", "Sim.enable()", "go('cockpit')"]:
        p.locator(f'[onclick="{action}"]').first.click()
    p.evaluate("window.baseDeck=structuredClone({flight:f0(),ui:UI})")
    total = 0
    for key in p.locator("[data-panel]").evaluate_all(
        "items=>items.map(el=>el.dataset.panel)"
    ):

        def restore():
            p.evaluate(
                """key=>{
                if(document.fullscreenElement)document.exitFullscreen();
                S.flights[S.active]=structuredClone(baseDeck.flight);
                Object.assign(UI,structuredClone(baseDeck.ui));
                ovMode='training';
                FlightDeck.open(key);
            }""",
                key,
            )

        restore()
        buttons = p.locator("#stationFace button:enabled:visible")
        count = buttons.count()
        for i in range(count):
            restore()
            target = buttons.nth(i)
            action = target.get_attribute("onclick")
            assert action, (key, i)
            target.click()
            if action == "ovFull()":
                p.wait_for_function("!!document.fullscreenElement")
                p.evaluate("document.exitFullscreen()")
            assert not errors, (key, action, errors)
        total += count
        print(key, count)
    print(total, "button clicks passed")
    browser.close()
