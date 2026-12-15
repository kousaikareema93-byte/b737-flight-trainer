"""Mobile fit, navigation, live clock and persisted progress on one browser origin."""

import asyncio
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.async_api import async_playwright


async def run(browser, width, height, url):
    p = await browser.new_page(
        viewport=dict(width=width, height=height), is_mobile=True, has_touch=True
    )
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    E = p.evaluate

    async def tap(sel):
        await p.locator(sel).first.tap()
        assert not errors, errors

    async def fit(key):
        await p.wait_for_timeout(120)
        bounds = await E("""()=>{
          const port=document.querySelector('#stationPort'), face=port.firstElementChild;
          const r=face.getBoundingClientRect(), footer=document.querySelector('#flightNav').getBoundingClientRect();
          return [port.scrollWidth-port.clientWidth,port.scrollHeight-port.clientHeight,
             r.bottom-footer.top,-r.top,document.documentElement.scrollWidth-innerWidth,
             ...Array.from(face.querySelectorAll('button,input,select,#ovBoard,.glass'),el=>{
                 const b=el.getBoundingClientRect();return Math.max(-b.left,b.right-innerWidth,b.bottom-footer.top);
             })];
        }""")
        assert max(bounds) <= 3, (width, key, bounds[:5], max(bounds))

    await p.goto(url)
    await p.wait_for_function("!!navigator.serviceWorker.controller")
    for code in ["go('assign')", "assignCustom()", "Sim.enable()", "go('cockpit')"]:
        await tap(f'[onclick="{code}"]')
    keys = await p.locator("[data-panel]").evaluate_all(
        "els=>els.map(x=>x.dataset.panel)"
    )
    assert len(keys) == 10
    # Independent taxi fixture with the required ATC calls already acknowledged.
    await E(
        """()=>{const f=f0();f.missionStep=7;f.motion.radio=3;f.checks.confirmed_6=true;
        Object.assign(f.sys,{bat:true,hydEngA:true,hydEngB:true,eng1:'run',eng2:'run',gen1:true,gen2:true,pumpL:true,pumpR:true,fuelSwitches:{LF:true,RF:true}});migrateSystems(f);f.mcp.heading=102;f.tq.flaps=5;saveF(f);render()}"""
    )
    fid = await E("S.active")
    await tap("#clock")
    for key in keys:
        before = await E("f0().motion.time")
        await p.locator("#jumpPanel").select_option(key)
        await fit(key)
        assert (
            await p.locator(".optics").count() == 1
            and not await p.locator(".ov-toolbar input").count()
        )
        await tap('[aria-label="تكبير"]')
        await tap("#ratio")
        await fit(key)
        await tap("#simHome")
        assert await E("UI.screen==='menu' && Sim.running(f0())")
        await tap("#deckHome")
        assert await E("!!document.querySelector('#deckScene') && Sim.running(f0())")
        assert await E("f0().motion.time") > before
        assert await E(
            "f0().mcp.heading===102 && f0().tq.flaps===5 && f0().missionStep===7 && f0().checks.confirmed_6"
        )
        print(width, key, "fit + Home + Cockpit passed")
    for key in ["dispatch", "ofp", "efb", "cockpit", "sim", "mission"]:
        await p.locator("#quickNav").select_option(key)
        assert await E("UI.screen") == ("dispatch" if key == "ofp" else key)
        if key == "ofp":
            assert await E("UI.dispTab==='OFP'")
        if key == "sim":
            assert await p.locator("#radioBox").count() == 1
        assert await E("Sim.running(f0())")
    await tap("#simHome")
    await tap("#clock")
    assert not await E("Sim.running(f0())")
    saved = await E("f0()")
    await p.reload()
    await tap(f"""[onclick="activate('{fid}')"]""")
    assert await E("f0()") == saved and not errors, errors
    print(width, "quick menu and save passed")
    await p.close()


async def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
    Thread(target=server.serve_forever, daemon=True).start()
    url = os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/index.html")
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path="/usr/bin/chromium")
        await asyncio.gather(
            *(run(browser, w, h, url) for w, h in [(320, 640), (390, 844), (844, 390)])
        )
        await browser.close()
    server.shutdown()


asyncio.run(main())
