"""Run from repository root. Chromium CDP injects touch, not wheel events."""

import asyncio
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.async_api import async_playwright


async def check(browser, width, url):
    p = await browser.new_page(
        viewport=dict(width=width, height=720), is_mobile=True, has_touch=True
    )
    p.set_default_timeout(15000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.on("dialog", lambda d: asyncio.create_task(d.accept()))
    c = await p.context.new_cdp_session(p)
    E = p.evaluate

    async def swipe(x, y, dx, dy):
        for i in range(9):
            point = dict(x=x + dx * i / 8, y=y + dy * i / 8)
            await c.send(
                "Input.dispatchTouchEvent",
                dict(type="touchMove" if i else "touchStart", touchPoints=[point]),
            )
            # Let Chromium sample each movement on a separate frame.
            await p.wait_for_timeout(16)
        await p.wait_for_timeout(160)
        await c.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
        await p.wait_for_timeout(100)

    async def tap(cmd):
        await p.locator(f'[onclick="{cmd}"]').first.tap()

    await p.goto(url)
    for cmd in ["go('assign')", "assignCustom()", "go('cockpit')"]:
        await tap(cmd)
    await tap("FlightDeck.open('all')")
    board = p.locator(".ov-scroll")
    await E("scrollTo(0,document.body.scrollHeight)")
    await p.wait_for_timeout(250)
    await p.wait_for_function("!!navigator.serviceWorker.controller")
    assert await E("caches.has('b737-trainer-v32.10')")
    await p.wait_for_timeout(300)
    bottom = await E("document.scrollingElement.scrollHeight-innerHeight")
    assert await E("innerWidth===document.documentElement.scrollWidth")
    state = await E("JSON.stringify(f0())")
    x = width // 2
    for cycle in range(3):
        for down in [False, True]:
            for step in range(25):
                pos = await E("scrollY")
                if abs(pos - (bottom if down else 0)) < 1:
                    break
                y = 610 if down else 115
                # A deliberate vertical drag on a thrust lever adjusts the lever.
                start = await E(
                    """([x,y])=>document.elementFromPoint(x,y).matches('input[type=range]')?24:x""",
                    [x, y],
                )
                await swipe(start, y, 0, -495 if down else 495)
                new = await E("scrollY")
                assert new > pos if down else new < pos, (
                    width,
                    cycle,
                    pos,
                    new,
                    await E(
                        "document.elementFromPoint(innerWidth/2,115).outerHTML.slice(0,120)"
                    ),
                )
            else:
                raise AssertionError((width, cycle, "stuck"))
    assert state == await E("JSON.stringify(f0())")
    # The systems diagrams follow the board. Test the bottom separately.
    assert abs(await E("scrollY") - bottom) < 1
    await swipe(x, 260, 0, 340)
    assert await E("scrollY") < bottom - 200
    await board.evaluate("b=>b.scrollIntoView({block:'center'})")
    await p.wait_for_timeout(400)
    assert await board.evaluate("b=>b.contains(document.elementFromPoint(42,260))")
    board_y = await E("scrollY")
    left = await board.evaluate("b=>b.scrollLeft")
    await swipe(42, 260, width - 85, 0)
    moved = await board.evaluate("b=>b.scrollLeft")
    assert abs(left - moved) > 50, (width, left, moved)
    await swipe(width - 43, 260, 85 - width, 0)
    returned = await board.evaluate("b=>b.scrollLeft")
    assert abs(returned - left) < abs(moved - left) - 50, (width, left, moved, returned)
    assert abs(await E("scrollY") - board_y) < 1
    await swipe(x, 260, 0, 340)
    assert await E("scrollY") < board_y - 200
    await p.locator("#cockpitTop").tap()
    await p.wait_for_function("scrollY===0")
    for selector in [
        ".dial[data-key=heading] .pin",
        "#pfd",
        "#nd",
        "#eng",
        "#quadrant h4",
        "#pedestal button",
        ".ov-control",
    ]:
        target = p.locator(selector).first
        await target.evaluate("el=>el.scrollIntoView({block:'center',inline:'center'})")
        await p.wait_for_timeout(400)
        box = await target.bounding_box()
        y = box["y"] + box["height"] / 2
        before = await E("scrollY")
        assert await target.evaluate(
            "el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}"
        ), (width, selector, box)
        await swipe(box["x"] + box["width"] / 2, y, 0, 180)
        after = await E("scrollY")
        assert before - after > 75, (width, selector, before, after)
        assert state == await E("JSON.stringify(f0())"), selector
    lever = p.locator("#quadrant input[type=range]").first
    await lever.evaluate("el=>el.scrollIntoView({block:'center'})")
    box = await lever.bounding_box()
    await swipe(box["x"] + box["width"] / 2, box["y"] + box["height"] - 16, 0, -110)
    assert await E("f0().tq.thrust1>20"), width
    await tap("turn('heading',1)")
    assert await E("f0().mcp.heading") == 1
    await p.locator("[onclick^=\"ovAction('bat'\"]").first.tap()
    await p.wait_for_function("f0().sys.bat===true")
    assert not errors, errors
    print(width, "PASS 3 cycles, bottom drag, horizontal, top, dial and switch")
    await p.close()


async def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
    Thread(target=server.serve_forever, daemon=True).start()
    url = os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/index.html")
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path="/usr/bin/chromium")
        await asyncio.gather(*(check(browser, w, url) for w in [320, 360, 390, 412]))
        await browser.close()
    server.shutdown()


asyncio.run(main())
