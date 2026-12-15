"""Switch one local origin from a stable release to the checkout, including its worker."""

from functools import partial
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
from threading import Thread
from playwright.sync_api import sync_playwright

latest = not os.getenv("FROM_V10")
revision = "4ce5e03" if latest else "4c52b4a"
cache = "v12" if latest else "v10"
if latest and not os.getenv("FROM_V12"):
    revision,cache="b0290a5","v13"
if latest and not os.getenv("FROM_V12") and not os.getenv("FROM_V13"):
    revision,cache=("86e55f2","v14") if os.getenv("FROM_V14") else ("95fbe8d","v15")
if cache=="v15" and not os.getenv("FROM_V15"):
    revision,cache="d4ee83e","v16"
if cache=='v16' and not os.getenv('FROM_V16'):
    revision,cache='0b6cdf8','v17'
if cache=='v17' and not os.getenv('FROM_V17'):
    revision,cache='242a957','v18'
if cache=='v18' and not os.getenv('FROM_V18'):
    revision,cache='c3ce625','v19'
if cache=='v19' and not os.getenv('FROM_V19'):
    revision,cache='5c4055b','v19.1'
with TemporaryDirectory() as folder, sync_playwright() as pw:
    files = [
        p
        for p in Path(".").iterdir()
        if (cache in ("v19","v19.1") or p.name!="crew.js") and (cache in ("v18","v19","v19.1") or p.name!="operations.js") and (cache in ("v17","v18","v19","v19.1") or p.name!="systems.js") and (cache in ("v14", "v15", "v16","v17","v18","v19","v19.1") or not p.name.startswith("briefing.")) and p.suffix in (".js", ".css", ".webmanifest", ".html", ".png")
    ]
    for path in files:
        if latest or path.name not in ("stations.css", "stations.js"):
            (Path(folder) / path.name).write_bytes(
                check_output(["git", "show", revision + ":" + path.name])
            )
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=folder)
    )
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = browser.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(e))

    def click(name):
        p.locator(f'[onclick="{name}"]').first.click()

    p.goto(f"http://127.0.0.1:{server.server_port}/index.html")
    p.wait_for_function("!!navigator.serviceWorker.controller")
    assert p.evaluate(f"caches.has('b737-trainer-{cache}')")
    for name in [
        "go('assign')",
        "assignCustom()",
        "Sim.enable()",
        "go('cockpit')",
        *(["FlightDeck.open('all')"] if latest else []),
        "turn('heading',1)",
        "pedSet('swap1')",
        "tqSet('parkingBrake')",
    ]:
        click(name)
    saved = p.evaluate("f0()")
    for path in set(files+[Path("crew.js"),Path("operations.js"),Path("systems.js"),Path("briefing.js"),Path("briefing.css")]):
        (Path(folder) / path.name).write_bytes(path.read_bytes())
    p.evaluate("""async()=>{
        const sw=navigator.serviceWorker;
        const reg=await sw.ready;
        const changed=new Promise(resolve=>sw.addEventListener('controllerchange',()=>resolve(),{once:true}));
        await reg.update();
        await Promise.race([changed,new Promise((_,reject)=>setTimeout(()=>reject(Error('activation timeout')),15000))]);
    }""")
    assert p.evaluate("""async()=>{
        const cache=await caches.open('b737-trainer-v20');
        const response=await cache.match('./index.html');
        return !!response && (await response.text()).includes('stations.js');
    }""")
    p.context.set_offline(True)
    p.reload()
    click("activate('" + saved["id"] + "')")
    click("go('cockpit')")
    assert p.locator(".hotspot").count() == 10
    assert p.evaluate("f0()") == saved and not errors, errors
    if cache in ("v14", "v15", "v16","v17","v18","v19","v19.1"):
        p.evaluate("Bag.receive()")
        assert p.locator(".cross").count()==1 and not errors,errors
    print(revision,"-> v20 offline upgrade passed. Saved flight identical.")
    browser.close()
    server.shutdown()
