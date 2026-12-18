"""Test the real cockpit navigation, state, zoom, clock and mobile gestures."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
url = os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/index.html")
out = Path(os.getenv("SHOTS", "/tmp/stationShots"))
out.mkdir(exist_ok=True, parents=True)
keys = "forward aft mcp captain officer center cdu throttle pedestal flight".split()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    for mobile in [False, True]:
        p = browser.new_page(
            viewport=dict(
                width=390 if mobile else 1440, height=844 if mobile else 1350
            ),
            has_touch=mobile,
            is_mobile=mobile,
        )
        p.set_default_timeout(9000)
        errors = []
        p.on("pageerror", lambda e: errors.append(e))
        p.on("dialog", lambda d: d.accept())
        E = p.evaluate

        def hit(sel):
            target = p.locator(sel).first
            if mobile:
                target.tap()
            else:
                target.click()
            assert not errors, errors

        def click(code):
            hit(f'[onclick="{code}"]')

        def jump(k):
            p.locator("#jumpPanel").select_option(k)
            assert E("document.querySelector('.flightdeck').dataset.page") == k

        p.goto(url)
        p.wait_for_function("!!navigator.serviceWorker.controller")
        assert E("caches.has('b737-trainer-v32.20')")
        for cmd in ["go('assign')", "assignCustom()", "Sim.enable()", "go('cockpit')"]:
            click(cmd)
        assert p.locator(".hotspot").count() == 10
        jump("forward")
        for k in ["bat", "gpu"]:
            click(f"ovAction('{k}')")
        assert E("busPower(f0().sys)")
        hit("#deckHome")
        assert p.locator("#deckDisplays svg").count() == 5
        if not mobile:
            p.locator(".flightdeck").screenshot(path=out / "overview.png")
        for width, height in ([(390, 844), (844, 390)] if mobile else [(1440, 1350)]):
            p.set_viewport_size(dict(width=width, height=height))
            if mobile:
                p.locator(".flightdeck").screenshot(path=out / f"phone-{width}.png")
            for key in keys:
                hit(f'[data-panel="{key}"]')
                assert E("document.querySelector('.flightdeck').dataset.page") == key
                assert E("document.documentElement.scrollWidth<=innerWidth"), (
                    key,
                    width,
                )
                if not mobile:
                    p.locator(".flightdeck").screenshot(path=out / (key + ".png"))
                click("FlightDeck.zoom(1)")
                assert E("document.querySelector('#ratio').textContent").startswith("125%")
                click("FlightDeck.zoom(-1)")
                hit("#ratio")
                hit("#deckHome")
                assert p.locator("#deckScene").count() == 1
                print(width, key, "ok")
        for k in keys:
            hit(f'[data-to="{k}"]')
            hit("#deckHome")
        jump("aft")
        hit("[onclick^=\"ovAction('irsL'\"]")
        jump("mcp")
        click("turn('heading',1)")
        if mobile:
            dial=p.locator('.dial[data-key="heading"] .pin').first
            dial.scroll_into_view_if_needed()
            rect=dial.bounding_box()
            x,y=rect["x"]+rect["width"]/2,rect["y"]+rect["height"]/2
            c=p.context.new_cdp_session(p)
            for dx,expected in [(49,5),(-49,1)]:
                for i in range(6):
                    c.send("Input.dispatchTouchEvent",dict(type="touchStart" if not i else "touchMove",touchPoints=[dict(x=x+i*dx/5,y=y)]))
                c.send("Input.dispatchTouchEvent",dict(type="touchEnd",touchPoints=[]))
                p.wait_for_timeout(200)
                assert E("f0().mcp.heading")==expected,E("f0().mcp.heading")
            print("Heading dial drag passed")
        jump("captain")
        click("turn('range',1)")
        jump("officer")
        assert E("efis(f0()).range") == 80
        jump("center")
        hit("#systemReadout summary")
        assert "HYD A" in p.locator("#systemReadout").inner_text()
        jump("pedestal")
        field = p.get_by_label("VHF 1 STBY", exact=True)
        field.fill("121.500")
        field.blur()
        click("pedSet('swap1')")
        jump("throttle")
        click("tqSet('parkingBrake')")
        jump("flight")
        click("Sim.control('brake')")
        if not mobile:
            column = p.locator(".columnFace svg")
            column.scroll_into_view_if_needed()
            box = column.bounding_box()
            x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
            p.mouse.move(x, y)
            p.mouse.down()
            p.mouse.move(x + 45, y + 30, steps=6)
            p.wait_for_function("f0().motion.roll>0 && f0().motion.stick>0")
            p.mouse.up()
            p.wait_for_function("!f0().motion.roll && !f0().motion.stick")
        jump("cdu")
        click("cduKey('PAGE:RTE')")
        assert E("UI.cduPage") == "RTE"
        jump("mcp")
        assert E(
            "f0().motion.brake && !f0().tq.parkingBrake && f0().mcp.heading===1 && f0().sys.irsL==='ALIGN' && f0().ped.com1==='121.500'"
        )
        if mobile:
            p.set_viewport_size(dict(width=390, height=844))
            jump("home")
            c = p.context.new_cdp_session(p)
            box = p.locator("#deckScene").bounding_box()
            y = box["y"] + 95
            for i in range(9):
                points = [dict(x=195 + sign * (40 + i * 10), y=y) for sign in [-1, 1]]
                c.send(
                    "Input.dispatchTouchEvent",
                    dict(type="touchMove" if i else "touchStart", touchPoints=points),
                )
            c.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
            p.wait_for_timeout(300)
            assert E(
                "document.querySelector('#stationPort').scrollWidth>innerWidth"
            ), E("document.querySelector('#ratio').textContent")
            left = E("document.querySelector('#stationPort').scrollLeft")
            for i in range(9):
                c.send(
                    "Input.dispatchTouchEvent",
                    dict(
                        type="touchMove" if i else "touchStart",
                        touchPoints=[dict(x=305 - i * 28, y=y)],
                    ),
                )
            c.send("Input.dispatchTouchEvent", dict(type="touchEnd", touchPoints=[]))
            p.wait_for_timeout(300)
            assert E("document.querySelector('#stationPort').scrollLeft") > left + 20
            hit("#ratio")
        # Isolate clock continuity from the procedural gates covered by flight.py.
        E("()=>{f0().missionStep=7;f0().fmc.v.rwy=f0().plan.departure;f0().motion.radio=3;saveF(f0());render()}")
        click("locateTask()")
        # Check recovery before expecting movement guidance.
        assert E("document.querySelector('.flightdeck').dataset.page==='aft'")
        assert "irsL" in p.locator("[data-spot]").get_attribute("onclick")
        assert E("f0().sys.irsL==='ALIGN' && !f0().sys.irsAligned")
        E("""() => {
          const f=f0();
          Object.assign(f.sys,{irsL:'NAV',irsR:'NAV',irsMode:'NAV',irsAligned:true});
          f.fmc.pos=true;f.fmc.v.irsPos=trainingPos(f);saveF(f);render();
        }""")
        click("locateTask()")
        assert E("document.querySelector('.flightdeck').dataset.page==='forward'")
        E("""() => {
          const f=f0();
          overheadSelect('LF','ON');overheadSelect('RF','ON');
          Object.assign(f.sys,{eng1:'run',eng2:'run',hydEngA:true,hydEngB:true,gen1:true,gen2:true});saveF(f);render();
        }""")
        click("locateTask()")
        assert "gpu" in p.locator("[data-spot]").get_attribute("onclick")
        click("ovAction('gpu')")
        click("rampAct('remove')")
        click("rampAct('clear')")
        click("locateTask()")
        assert E("document.querySelector('.flightdeck').dataset.page==='throttle'")
        assert p.locator("[data-spot]").count() == 1
        jump("pedestal")
        p.locator("select[onchange*=xpdr]").select_option("ALT ON")
        click("Sim.start()")
        for k in keys:
            before = E("f0().motion.time")
            jump(k)
            p.wait_for_function("t=>f0().motion.time>t", arg=before)
            if mobile and k == "flight":
                cdp = p.context.new_cdp_session(p)
                svg = p.locator(".columnFace svg")
                svg.scroll_into_view_if_needed()
                box = svg.bounding_box()
                def point(dx,dy=0):
                    return dict(x=box["x"]+box["width"]/2+dx, y=box["y"]+box["height"]/2+dy, id=3)
                def finger(kind, points):
                    cdp.send("Input.dispatchTouchEvent",dict(type="touch"+kind,touchPoints=points))
                finger("Start", [point(0)])
                finger("Move", [point(26,12)])
                p.wait_for_function("f0().motion.roll>0&&f0().motion.stick>0")
                t,roll,stick = E("[f0().motion.time,f0().motion.roll,f0().motion.stick]")
                p.wait_for_timeout(1300)
                assert E("f0().motion.time") > t and E("f0().motion.roll")==roll and E("f0().motion.stick")==stick
                finger("Move", [point(-20,-12)])
                p.wait_for_function("f0().motion.roll<0&&f0().motion.stick<0")
                finger("End", [])
                p.wait_for_function("f0().motion.roll===0&&f0().motion.stick===0")
                print("Captured yoke while movement clock advanced")

        click("Sim.start()")
        assert not E("Sim.running(f0())")
        assert not errors, errors
        print("clock, state and navigation passed", mobile)
        p.close()
    browser.close()
