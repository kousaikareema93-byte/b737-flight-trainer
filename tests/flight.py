"""Run from repository root with Python Playwright and system Chromium."""

import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    p = b.new_page(
        viewport=dict(width=int(os.getenv("WIDTH", 360)), height=780),
        is_mobile="DESKTOP" not in os.environ,
        has_touch="DESKTOP" not in os.environ,
    )
    errors = []
    p.on("pageerror", lambda e: errors.append(e))
    p.on("dialog", lambda d: d.accept())
    response = p.goto(
        os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}"+("/?engineering=1" if os.getenv("FORCE_LAB") else ""))
    )
    assert response.ok and response.body() == Path("index.html").read_bytes()
    p.set_default_timeout(5000)
    E = p.evaluate

    def press_control(x):
        if "DESKTOP" in os.environ:
            x.click()
        else:
            x.tap()

    def click(cmd):
        press_control(p.locator(f'[onclick="{cmd}"]').first)
        assert not errors, errors

    def shot(name, selector):
        if os.getenv("SHOTS"):
            dest = Path(os.environ["SHOTS"])
            dest.mkdir(parents=True, exist_ok=True)
            p.locator(selector).first.screenshot(path=dest / (name + ".png"))

    def locate():
        if os.getenv("EXAM"):
            assert not p.locator(".coach").count()
            return
        before = E(
            "JSON.stringify([f0().missionStep,f0().fmc.v,f0().sys?.bat,f0().sys?.eng1,UI.sp])"
        )
        click("locateTask()")
        assert p.locator("[data-spot]").count() == 1, E("nextTask(f0())")
        assert before == E(
            "JSON.stringify([f0().missionStep,f0().fmc.v,f0().sys?.bat,f0().sys?.eng1,UI.sp])"
        )

    def go(s):
        click(f"go('{s}')")
        if s == "cockpit":
            click("FlightDeck.open('all')")
        assert E("document.documentElement.scrollWidth<=innerWidth"), s

    def setval(fn, k, v):
        x = p.locator(f"[onchange=\"{fn}('{k}',this.value)\"]")
        if x.evaluate("x=>x.tagName") == "SELECT":
            x.select_option(str(v))
        else:
            x.fill(str(v))
            x.blur()

    def stage(i):
        go("mission")
        if os.getenv("STAGE_SHOTS"):
            dest=Path(os.environ["STAGE_SHOTS"])
            dest.mkdir(parents=True,exist_ok=True)
            p.screenshot(path=dest/f"phase-{i+1:02d}.png",full_page=True)
        if os.getenv("EXAM"):
            assert not p.locator(".hint").count()
            assert E("exam(f0())")
        assert p.locator(".review").count() == 2
        assert E("missionSteps(f0())[f0().missionStep||0][2]()"), (i, E("f0()"))
        if i!=8:
            assert p.locator('[onclick="missionAdvance()"]').is_disabled()
            for row in range(2):
                press_control(p.locator(".review").nth(row))
        else:
            assert E("crewReady(f0(),8)")
        click("missionAdvance()")
        assert E("f0().missionStep") == i + 1
        print("passed", i + 1)
        if i < 15:
            locate()

    def resume():
        fid = E("S.active")
        p.reload()
        click(f"activate('{fid}')")
        assert E("S.active") == fid

    def ov(*keys):
        for k in keys:
            press_control(p.locator(f"""[onclick^="ovAction('{k}'"]""").first)

    def key(k):
        click(f"cduKey('{k}')")

    def lsk(k):
        click(f"cduLsk('{k}')")

    def entry(value, k="1L"):
        for c in str(value):
            key(c)
        lsk(k)

    def execute():
        key("EXEC")
        assert not E("UI.cduError"), E("[UI.cduPage,UI.cduError]")

    for asset in (
        "deck.css",
        "crew.js","operations.js","systems.js","deck.js",
        "stations.js",
        "stations.css",
        "coach.js",
        "physics.js",
        "airports.js",
        "assessment.js",
        "motion.js",
        "sim.js",
        "instruments.js",
        "briefing.js","briefing.css","sw.js",
    ):
        assert (
            E("async a=>await (await fetch(a,{cache:'no-store'})).text()", asset)
            == Path(asset).read_text()
        ), asset
    go("assign")
    dep, arr, nm, wind, direction = os.getenv("ROUTE", "OMDB OSDI 1000 10 90").split()
    click_scenario = p.locator("#scenario summary")
    press_control(click_scenario)
    for keyname, val in [("origin", dep), ("destination", arr)]:
        p.locator("#" + keyname).select_option(val)
    for keyname, val in [("distance", nm), ("windKt", wind), ("windDir", direction)]:
        p.locator("#" + keyname).fill(val)
    if os.getenv("VAW314"):
        click("replay314()")
        assert E("f0().no==='VAW314'&&f0().reg==='A6-VAW77'&&f0().ofp.alt==='OJAI'&&f0().ofp.fl===350&&f0().nm===1099")
    else:
        click("assignCustom()")
    if os.getenv("FORCE_LAB"): assert E("f0().engineeringRun===true")
    rwy = E("f0().plan.departure")
    print(dep, arr, E("f0().nm"), rwy, E("f0().ofp"))
    go("mission")
    assert p.locator(".coach").count() == 1
    assert p.locator('[onclick="missionAdvance()"]').is_disabled()
    p.locator(".review").first.click()
    click("chooseMode('exam')")
    resume()
    go("mission")
    assert p.locator(".review").first.get_attribute("aria-pressed") == "true"
    assert not p.locator(".hint").count()
    go("trainer")
    assert not p.locator("details,.hint").count()
    go("cdu")
    assert not p.locator("[onclick*=HELP]").count()
    go("cockpit")
    assert not p.locator("[onclick*=ovSetMode]").count()
    go("trainer")
    click("chooseMode('guided')")
    assert p.locator("details").count() >= 3
    go("cockpit")
    click("UI.inspect=!UI.inspect;render()")
    ov("bat")
    assert not E("f0().sys.bat")
    click("UI.inspect=!UI.inspect;render()")
    go("cdu")
    key("PAGE:HOLD")
    key("HELP")
    assert "LEGS" in p.locator("#app").inner_text()
    key("PAGE:INDEX")
    lsk("1L")
    if os.getenv("EXAM"):
        go("trainer")
        click("chooseMode('exam')")
    for s in ["flight", "trainer", "io", "menu", "dispatch"]:
        go(s)
    locate()
    from packet import verify_packet
    verify_packet(p, click, int(os.getenv("MIN_TOW","60000")))
    assert E("f0().missionStep===1")
    print("passed 1 via release")
    locate()
    if not os.getenv("EXAM"):
        assert "gpu" in p.locator("[data-spot]").get_attribute("onclick")
        shot("locate", ".ov-scroll")
    go("cockpit")
    assert not p.locator(".glass svg").count()
    shot("cold", "#mainPanel")
    ov("eng1")
    ov("packR", "hydElecA")
    assert "NO AIR SUPPLY" in p.locator("#app").inner_text()
    assert "ELEC PUMP UNPOWERED" in p.locator("#app").inner_text()
    ov("packR", "hydElecA")
    setval("overheadSelect", "landAlt", 15000)
    assert E("f0().sys.landAlt") == 0
    for k, v in dict(courseL=90, courseR=270, ias=150, heading=240, vs=1200).items():
        setval("mcpSet", k, v)
        assert E("f0().mcp." + k) == v
    for k in ["fdL", "fdR"]:
        click(f"mcpSet('{k}')")
        assert E("f0().mcp." + k)
    setval("mcpSet", "heading", 360)
    assert E("f0().mcp.heading") == 240
    assert E("f0().sys.eng1==='off'")
    ov("bat", "gpu")
    assert p.locator(".glass svg").count() == 3
    assert "IRS NOT ALIGNED" in p.locator("#nd").text_content()
    click("turn('heading',1)")
    assert "241°" in p.locator("#pfd").text_content()
    click("turn('heading',-1)")
    click("turn('range',1)")
    assert "80 NM" in p.locator("#nd").text_content()
    click("turn('baro',-1)")
    assert "1012 HPA" in p.locator("#pfd").text_content()
    click("toggleStd()")
    assert "STD" in p.locator("#pfd").text_content()
    click("turn('mode',-1)")
    assert "NO RADIO DATA" in p.locator("#nd").text_content()
    click("turn('mode',1)")
    click("turn('mode',1)")
    assert "NO RTE" in p.locator("#nd").text_content()
    setval("pedSet", "com1Standby", "121.500")
    click("turn('com1Standby',1)")
    click("pedSet('swap1')")
    assert E("f0().ped.com1") == "121.525"
    setval("pedSet", "squawk", "9898")
    assert E("f0().ped.squawk") == ""
    setval("pedSet", "squawk", "4030")
    ov("hydElecA")
    assert "HYD A PRESS" in p.locator("#eng").text_content()
    ov("gpu")
    assert not p.locator(".glass svg").count()
    ov("gpu", "hydElecA")
    assert "HYD A LOW" in p.locator("#eng").text_content()
    click("codeWheel(3,-1)")
    assert E("f0().ped.squawk") == "4037"
    click("codeWheel(3,1)")
    assert E("f0().ped.squawk") == "4030"
    stage(1)
    go("cockpit")
    click("runClock()")
    ov("irsL", "irsL", "irsR", "irsR")
    locate()
    go("cdu")
    for page in "CLB CRZ DES MENU LEGS HOLD PROG FIX INDEX".split():
        key("PAGE:" + page)
        assert E("UI.cduPage") == page
    lsk("2L")
    entry("XXXX","2L")
    assert E("UI.cduError") == "UNKNOWN REF AIRPORT"
    locate()
    key("CLR")
    for _ in range(4):key("CLR")
    assert E("UI.sp===''")
    entry(dep,"2L")
    key("NEXT");lsk("4L");key("PREV")
    lsk("4R")
    assert not E("UI.cduError")
    assert not E("f0().sys.irsAligned")
    click("pulse(4)")
    stage(2)
    go("cdu")
    key("PAGE:RTE")
    entry(dep)
    entry(arr, "1R")
    entry(E("f0().no"), "2R")
    lsk("6R")
    execute()
    key("PAGE:DEP/ARR INDEX")
    lsk("1L")
    entry(rwy)
    execute()
    stage(3)
    tow = E("f0().loadsheet.tow")
    go("efb")
    click("Bag.open('TO')")
    assert E("Object.values(efbInputs(f0())).every(v=>v==='')")
    click("efbCalculate()")
    assert not E("efbAccepted(f0())")
    for k, v in dict(
        rwyDes=rwy,
        rwyLen=E("Air.runwayLength(f0())"),
        cond="DRY",
        tow=tow,
        wdir=direction,
        wspd=wind,
        oat=20,
        qnh=1013,
        flaps=5,
        packs="ON",
        aice="OFF",
        thrust="TO",
    ).items():
        setval("efbSet", k, v)
    click("efbCalculate()")
    assert not E("efbAccepted(f0())")
    external = not bool(os.getenv("NO_EVIDENCE"))
    if external:
        if os.getenv("LAB"):
            click("requestClassroom()")
        else:
            # These invented test values never enter application defaults.
            template = E("perfTemplate(f0())")
            template.update(source="Synthetic regression fixture",v1=120,vr=125,v2=130,required=2100,tora=3000,toda=3150,asda=3000,n1=93,block=E("f0().ofp.block"),zfw=E("f0().loadsheet.zfw"),cg=21,minCG=18,maxCG=25,trim=4,minTrim=3,maxTrim=6)
            p.locator("#perfFile").set_input_files(dict(name="fixture.json",mimeType="application/json",buffer=json.dumps(template).encode()))
        card=E("f0().efb.external")
        p.wait_for_function("!!f0().efb.external")
        click("efbCalculate()")
        click("efbAcceptPerf()")
        assert E("efbAccepted(f0())&&!f0().fmc.v.v1&&!f0().fmc.to")
    else:
        click("reviewSetup()")
        assert E("configReady(f0())&&!efbAccepted(f0())"), E("efbInputs(f0())")
        click("efbCalculate()")
        assert E("configReady(f0())&&!efbAccepted(f0())")
    go("cdu")
    key("PAGE:INDEX")
    lsk("6L")
    entry(tow+1)
    entry(E("f0().ofp.fl"), "1R")
    entry(E("f0().loadsheet.zfw"),"3L")
    entry(E("f0().ofp.fuel.fr"),"4L")
    entry(30,"5L")
    key("EXEC")
    assert E("UI.cduError") == "GW NOT = LOAD SHEET" and not E("f0().fmc.perf")
    key("CLR")
    entry(tow)
    entry(E("f0().ofp.fl")+1, "1R")
    key("EXEC")
    assert E("UI.cduError") == "CRZ FL NOT = OFP" and not E("f0().fmc.perf")
    key("CLR")
    entry(E("f0().ofp.fl"), "1R")
    entry(E("f0().loadsheet.zfw"),"3L")
    entry(E("f0().ofp.fuel.fr"),"4L")
    entry(30,"5L")
    execute()
    lsk("6R")
    if external:
        assert str(card["n1"]) in p.locator(".cdu-display").inner_text()
    elif not os.getenv("EXAM"):
        entry(95)
        assert E("UI.cduError")=="NO PERFORMANCE DATA"
        key("CLR")
        key("CLR")
        key("CLR")
    lsk("6R")
    entry(5)
    if external:
        for speed,side in [(card["v1"]-1,"1R"),(card["vr"],"2R"),(card["v2"],"3R")]:
            entry(speed,side)
        key("EXEC")
        assert E("UI.cduError==='CHECK V SPEEDS'&&!f0().fmc.to")
        key("CLR")
        entry(card["v1"],"1R")
        if os.getenv("LAB"):entry(card["cg"],"3L")
    execute()
    if external:
        go("cockpit")
        assert "V1 "+str(card["v1"]) in p.locator("#pfd").text_content()
        assert E("mcpState(f0()).ias!==f0().efb.external.v2")
        if os.getenv("LAB"):
            for _ in range(abs(round(10*(card['trim']-4)))):
                click("trimMove(1)" if card['trim']>4 else "trimMove(-1)")
        print("External performance, manual LSK, rejected mismatch and PFD passed")
    stage(4)
    go("cdu")
    # Each invalid EXEC keeps the active plan unchanged.
    for page, values, invalid, error in [
        ("CLB", ["250", "10000"], "99", "INVALID IAS"),
        ("CRZ", [str(E("f0().ofp.fl")), ".78"], "450", "INVALID CRZ FL"),
        ("DES", ["240", str(E("f0().ofp.intercept"))], "400", "INVALID IAS"),
        ("HOLD", ["TDX01", "090", "R", "1"], "ZZZZ", "NOT IN TRAINING RTE"),
        ("FIX", ["TDX02", "270", "8"], "ZZZZ", "NOT IN TRAINING RTE"),
    ]:
        key("PAGE:" + page)
        active = E("f0().fmc.v")
        entry(invalid)
        for i, val in enumerate(values[1:], 2):
            entry(val, str(i) + "L")
        key("EXEC")
        assert E("UI.cduError") == error, E("UI.cduError")
        assert E("f0().fmc.v") == active
        key("CLR")
        entry(values[0])
        execute()
        assert not E("cduPending(f0())")
    key("NEXT")
    assert E("UI.cduPage") == "FIX2"
    entry("TDX03")
    entry("361", "2L")
    entry("4", "3L")
    key("EXEC")
    assert E("UI.cduError") == "INVALID COURSE"
    key("CLR")
    entry("180", "2L")
    execute()
    key("PREV")
    entry("TDX04")
    lsk("6R")
    assert E("f0().fmc.v.refFix") == "TDX02"
    shot("cdu", ".cdu")
    key("PAGE:CLB")
    key("NEXT")
    assert E("UI.cduPage") == "CRZ"
    key("NEXT")
    assert E("UI.cduPage") == "DES"
    resume()
    assert E("f0().fmc.v.refFix2") == "TDX03"
    assert E("f0().fmc.v.holdTurn") == "R"
    if os.getenv("DYNAMIC"):
        from dynamic_trip import fly

        fly(p, click, go, ov, stage, resume, setval, shot)
    else:
        go("cockpit")
        ov(
            "apuSelector",
            "apuSelector",
        )
        click("pulse(4)")
        ov(
            "apuGen",
            "gpu",
            "apuBleed",
            "isolation",
            "LF",
            "RF",
        )
        ov("RF", "xfeed")
        assert E("fuelFeed(f0().sys, '2')")
        ov("xfeed")
        assert not E("fuelFeed(f0().sys, '2')")
        ov("RF")
        for k in "doors position beacon crew permit remove clear".split():click(f"rampAct('{k}')")
        stage(5)
        go("cockpit")
        for i in (2,1):
            ov(f"eng{i}")
            click("pulse(4)")
            click(f"startLever({i})")
            click("pulse(4)")
            ov(f"gen{i}")
        assert p.locator("#eng").text_content().count("RUN") == 2
        assert "TDX01" in p.locator("#nd").text_content()
        assert "IRS ALIGNED" in p.locator("#nd").text_content()
        assert "80 NM" in p.locator("#nd").text_content()
        shot("overhead", ".ov-scroll" if "DESKTOP" not in os.environ else "#ovBoard")
        shot("pedestal", "#pedestal")
        stage(6)
        go("cockpit")
        setval("pedSet", "xpdr", "TA/RA")
        click("tqSet('parkingBrake')")
        stage(7)
        go("cockpit")

        def tq(k, v):
            setval("tqSet", k, v)

        def thrust(v):
            for n in "12":
                p.locator(f'input[type=range][onchange*="thrust{n}"]').press(v)

        tq("flaps", 10)
        thrust("End")
        assert not E("missionSteps(f0())[8][2]()")
        click("tqSet('flaps','5')")
        assert "FLAPS SEL 5" in p.locator("#eng").text_content()
        assert "LEVER 100%" in p.locator("#eng").text_content()
        shot("quadrant", "#quadrant")
        ov("bleed1","bleed2","hydEngA","hydEngB","packL","packR")
        setval("overheadSelect","fltAlt",E("f0().ofp.fl*100"))
        setval("overheadSelect","landAlt",E("Air.end(f0()).elev"))
        setval("mcpSet","altitude",5000)
        setval("mcpSet","ias",card["v2"])
        go("sim")
        click("Company.send('cabin')")
        p.fill("#companyReply",E("f0().no+' PAX '+f0().pax"))
        click("Company.reply()")
        go("mission")
        assert E("!departureIssues(f0(),false).length"),E("departureIssues(f0())")
        for j in range(2):press_control(p.locator(".review").nth(j))
        stage(8)
        resume()
        assert E("f0().missionStep===9")
        go("cockpit")
        setval("mcpSet", "altitude", 35000)
        tq("flaps", 0)
        assert "35000 FT" in p.locator("#pfd").text_content()
        click("toggleMeters()")
        assert "10668 M" in p.locator("#pfd").text_content()
        shot("panel", "#mainPanel")
        if not os.getenv("EXAM"):
            shot("coach", ".coach")
        stage(9)
        resume()
        go("mission")
        fuel = p.locator("#app input[type=number]")
        fuel.fill(str(E("f0().ofp.block-f0().ofp.taxi-f0().ofp.trip")))
        fuel.blur()
        stage(10)
        go("cockpit")
        setval("mcpSet", "altitude", 3000)
        stage(11)
        go("cockpit")
        tq("flaps", 30)
        tq("speedBrake", "ARMED")
        stage(12)
        go("cockpit")
        thrust("Home")
        tq("flaps", 0)
        tq("speedBrake", "DOWN")
        stage(13)
        go("cockpit")
        click("tqSet('parkingBrake')")
        click("startLever(1)")
        click("startLever(2)")
        stage(14)
        go("cockpit")
        ov("LF", "RF", "apuSelector", "bat")
        click("pulse(4)")
        assert not p.locator(".glass svg").count()
        stage(15)
    resume()
    assert E("f0().completed && f0().missionStep===16") and not errors
    go("io")
    click("save(false)")
    with p.expect_download() as dl:
        click("exportAll()")
    data = Path(dl.value.path()).read_bytes()
    fid = E("S.active")
    assert json.loads(data)["flights"][fid]["completed"]
    p = b.new_page(has_touch="DESKTOP" not in os.environ)
    p.on("pageerror", lambda e: errors.append(e))
    response = p.goto(
        os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}"+("/?engineering=1" if os.getenv("FORCE_LAB") else ""))
    )
    assert response.ok and response.body() == Path("index.html").read_bytes()
    E = p.evaluate
    go("io")
    p.locator("input[type=file]").set_input_files(
        dict(name="save.json", mimeType="application/json", buffer=data)
    )
    p.wait_for_function("f0()?.completed===true")
    resume()
    assert E("f0().missionStep===16") and not errors
    if external:
        assert E("efbAccepted(f0())&&+f0().fmc.v.v2===f0().efb.external.v2")
        print("External evidence survived export and revalidation")
    print("save, export and import passed")
