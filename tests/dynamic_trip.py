"""Browser actions for the dynamic leg. Called by flight.py after FMC setup."""

import os
from pathlib import Path


def fly(p, click, go, ov, stage, resume, setval, shot):
    E = p.evaluate

    def state():
        return E("f0().motion")

    def control(key):
        click(f"Sim.control('{key}')")

    def setaxis(key, val):
        setval("Sim.control", key, val)

    def mcp(k, v):
        setval("mcpSet", k, v)

    def tq(k, v):
        setval("tqSet", k, v)

    def radio(value):
        a = E("Sim.assignment(f0())")
        if E("f0().ped.com1") != a["frequency"]:
            go("sim")
            click("Sim.readback()")
            assert not state()["requested"]
            go("cockpit")
            setval("pedSet", "com1Standby", a["frequency"])
            click("pedSet('swap1')")
        go("sim")
        click("Sim.readback()")
        before = state()["radio"]
        if before == 4:
            shot("atc", "#radioBox")
        if before == 0:
            click("Sim.readback()")
            assert state()["radio"] == 0 and state()["errors"] == 0
            go("cockpit")
            setval("pedSet", "squawk", E("Sim.assignment(f0()).code"))
            go("sim")
            p.locator("#reply").fill("BAD")
            click("Sim.readback()")
            assert state()["errors"] == 1 and state()["radio"] == 0
        no=E("f0().no")
        answers=['Cleared to '+str(value)+' squawk '+str(E("f0().ped.squawk")),'Start approved','Taxi via Alpha hold short '+str(value),'Cleared for takeoff '+str(value),'Climb to '+str(value),'Maintain '+str(value),str(value),'Expect approach at '+str(value),'Cleared to land runway '+str(value),'Parking approved at '+str(value)]
        if before==7 and state()["ga"]:
            answers[7]=f"Going around runway {runway}, maintain {intercept}, expect approach at {arr}"
        if before in (0,4):
            wrong = (answers[0][:-1]+str((int(answers[0][-1])+1)%8) if before==0 else 'Climb to FL'+str(int(value[2:])+1))+', '+no
            p.locator("#reply").fill(wrong)
            click("Sim.readback()")
            assert state()["radio"] == before and state()["issue"] and p.locator("#reply").input_value()==wrong
        p.locator("#reply").fill(answers[before]+', '+no)
        click("Sim.readback()")
        assert state()["radio"] == before + 1, state()

    def run(rate, until=None):
        p.locator("#rate").select_option(str(rate))
        click("Sim.start()")
        try:
            p.wait_for_function(until or "!Sim.running(f0())", timeout=30000)
        except Exception:
            print("clock failure", state())
            raise
        if until and E("Sim.running(f0())"):
            click("Sim.start()")
        print(
            "sample",
            [
                (k, round(state()[k], 2))
                for k in ("time", "speed", "alt", "along", "cross", "fuel")
            ],
        )

    def blocked(i):
        assert not E(f"missionSteps(f0())[{i}][2]()")

    go("flight")
    click("Sim.enable()")
    assert not E("Sim.running(f0())")
    arr = E("f0().arr")
    dep = E("f0().plan.departure")
    runway = E("f0().plan.arrival")
    cruise = E("f0().ofp.fl") * 100
    intercept = E("f0().ofp.intercept")
    blocked(5)
    radio(arr)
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
    for k in "doors position beacon crew remove clear".split():click(f"rampAct('{k}')")
    stage(5)
    radio(E("f0().no"))
    go("cockpit")
    for i in (2,1):
        ov(f"eng{i}")
        click("pulse(4)")
        click(f"startLever({i})")
        click("pulse(4)")
        ov(f"gen{i}")
    ov("bleed1", "bleed2", "hydEngA", "hydEngB","packL","packR")
    assert E(Path("tests/motion_checks.js").read_text())
    setval("overheadSelect","fltAlt",cruise)
    setval("overheadSelect","landAlt",E("Air.end(f0()).elev"))
    stage(6)
    radio("Runway " + dep)
    go("cockpit")
    setval("pedSet", "xpdr", "TA/RA")
    click("tqSet('parkingBrake')")
    go("sim")
    blocked(7)
    control("CMD")
    assert not state()["ap"]
    control("LNAV")
    control("VNAV")
    assert "LNAV ARM" in p.locator("#pfd").text_content()
    initial = state()
    tq("flaps",5)
    tq("thrust1", 8)
    tq("thrust2", 8)
    run(2,"f0().motion.taxi>=.063 || !Sim.running(f0())")
    tq("thrust1",0)
    tq("thrust2",0)
    control("brake")
    run(2)
    assert state()["atHold"] and state()["along"]==0 and state()["fuel"] < initial["fuel"]
    paused = state()
    p.wait_for_timeout(350)
    assert state() == paused
    stage(7)
    radio("Runway " + dep)
    control("brake")
    mcp("altitude",5000)
    mcp("ias",E("f0().efb.external.v2"))
    click("Company.send('cabin')")
    p.fill("#companyReply",E("f0().no+' PAX '+f0().pax"))
    click("Company.reply()")
    go("mission")
    assert E("!departureIssues(f0(),false).length"),E("departureIssues(f0())")
    for j in range(2):p.locator(".review").nth(j).click()
    assert E("!departureIssues(f0()).length"),E("departureIssues(f0())")
    go("sim")
    tq("thrust1", 100)
    tq("thrust2", 100)
    assert E("""()=>{
      const f=structuredClone(f0()),d=f.motion;
      d.runwayMetres=f.efb.external.tora-.1;d.gs=110;
      Motion.tick(f,.1);
      return d.rollStop==='SIM RUNWAY LIMIT'&&d.gs===0&&!d.rollVerified&&d.speed<=f.plan.wind+1&&
        Sim.ground(f).includes('SIM RUNWAY LIMIT')&&Sim.ground(f).includes('0 m LEFT')
    }""")
    print("Isolated runway stop airspeed and runway display passed")
    blocked(8)
    run(4, "f0().motion.speed>=f0().efb.external.vr")
    assert not state()["air"]
    p.locator('[aria-label="PITCH"]').evaluate("e=>{e.value=8;e.dispatchEvent(new Event('input'))}")
    run(4)
    assert state()["air"] and state()["alt"] >= 50
    stage(8)
    go("sim")
    click("Crew.selectGear('UP')")
    mcp("altitude", cruise)
    mcp("ias", 250)
    radio("FL" + str(cruise // 100))
    control("CMD")
    control("A/T")
    tq("flaps", 0)
    mcp("heading", round(state()["heading"] + 20) % 360)
    control("HDG SEL")
    assert state()["ap"] and state()["at"]
    run(4, "f0().motion.bank>10")
    assert state()["bank"] > 0
    shot("turn", "#mainPanel")
    shot("modes", "#controls")
    control("CMD")
    assert not state()["ap"] and state()["at"]
    control("CMD")
    control("LNAV")
    control("VNAV")
    mcp("vs", -500)
    control("V/S")
    assert state()["vert"] == "VNAV"
    mcp("vs", 1500)
    control("V/S")
    assert state()["vert"] == "V/S"
    run(8, "f0().motion.alt>Air.end(f0(),false).elev+1300")
    control("ALT HOLD")
    run(16, "Math.abs(f0().motion.vs)<40")
    assert state()["vert"] == "ALT HOLD"
    control("VNAV")
    assert state()["vert"] == "VNAV"
    assert "VNAV SPD" in p.locator("#pfd").text_content()
    control("SPD INTV")
    assert state()["speedInt"] and E("Motion.target(f0()).ias===f0().mcp.ias")
    control("SPD INTV")
    assert not state()["speedInt"]
    # Sample actual browser frames during a live climb without advancing the clock from the test.
    if os.getenv("FRAMES"):
        dest = Path(os.environ["FRAMES"])
        dest.mkdir(parents=True, exist_ok=True)
        p.locator("#rate").select_option("16")
        panel = p.locator("#mainPanel")
        panel.scroll_into_view_if_needed()
        click("Sim.start()")
        for n in range(60):
            panel.screenshot(path=dest / f"{n:03}.png")
            p.wait_for_timeout(60)
        if E("Sim.running(f0())"):
            click("Sim.start()")
    shot("climb", "#mainPanel")
    before = state()
    resume()
    assert state() == before and not E("Sim.running(f0())")
    go("sim")
    run(256)
    assert abs(state()["alt"] - cruise) < 50 and state()["tas"] > state()["speed"]
    stage(9)
    radio("FL" + str(cruise // 100))
    run(1024)
    assert state()["leg"] >= 1 and state()["level"] >= 20
    shot("cruise", "#mainPanel")
    shot("status", ".simbar")
    go("mission")
    fuel = p.locator("#app input[type=number]")
    fuel.fill(str(E("f0().ofp.block-f0().ofp.taxi-f0().ofp.trip")))
    fuel.blur()
    stage(10)
    radio("Descend to " + str(intercept) + " feet")
    mcp("altitude", intercept)
    control("VNAV")
    run(256)
    assert abs(state()["alt"] - intercept) < 100
    if not state().get("ga") and state()["vert"]=="VNAV":
        assert "VNAV ALT" in p.locator("#pfd").text_content()
    stage(11)
    radio(arr)
    mcp("ias", 150)
    click("Crew.selectGear('DOWN')")
    tq("flaps", 30)
    tq("speedBrake", "ARMED")
    run(256)
    stage(12)
    radio(runway)
    if os.getenv("GA"):
        mcp("altitude", 0)
        control("VNAV")
        run(32, "f0().motion.alt<Air.end(f0()).elev+1550")
        assert state()["vs"] < 0
        mcp("altitude", intercept)
        click("Sim.goAround()")
        assert state()["ga"] == 1
        assert state()["alt"] < intercept - 1000
        radio(arr)
        from ga74 import configure
        configure(p,click,run)
        run(256)
        assert abs(state()["alt"] - intercept) < 50
        assert state()["ga"] == 0 and state()["attempts"] == 1
        stage(12)
        radio(runway)
    if os.getenv("APP_SIM"):
        go("cockpit")
        p.select_option("#jumpPanel","mcp")
        click("Crew.set('ilsExercise')")
        go("sim")
        control("APP")
        assert E("guidance(f0()).armed.join(',')==='LOC,G/S'")
    else:
        mcp("altitude", 0)
        control("VNAV")
    run(16, "f0().motion.alt<Air.end(f0()).elev+1200")
    if os.getenv("APP_SIM"):
        assert state()["lat"]=="LOC" and state()["vert"]=="G/S"
        assert "G/S" in p.locator("#pfd").text_content()
        print("SIM APP armed, LOC and G/S captured on final")
    shot("final", "#mainPanel")
    run(16)
    assert state()["touch"] and not state()["air"] and not state()["ap"], state()
    tq("thrust1", 0)
    tq("thrust2", 0)
    tq("speedBrake", "DOWN")
    tq("flaps", 0)
    control("brake")
    run(8)
    assert state()["gs"] < 1
    stage(13)
    radio(arr)
    go("cockpit")
    click("tqSet('parkingBrake')")
    click("startLever(1)")
    click("startLever(2)")
    stage(14)
    go("cockpit")
    ov("LF", "RF", "apuSelector", "bat")
    click("pulse(4)")
    stage(15)
    print(
        "report",
        E(
            "[f0().loadsheet.tow,f0().motion.offset,f0().motion.lateral,f0().motion.stop,f0().motion.findings]"
        ),
    )
    assert not state()["findings"], state()["findings"]
    assert state()["stats"]["cmd"] > 0 and state()["stats"]["modes"] >= 2
    assert state()["stats"]["radio"] == 3  # BAD, incorrect squawk, incorrect climb FL
    assert state()["checked"] and 0 < state()["stop"] < 2000
    assert state()["trace"] and p.locator(".reviewSim").count()
    assert len(state()["events"]) >= 12
    assert state()["radio"] == 10 and state()["burn"] > 0
    assert abs(state()["burn"] + state()["fuel"] - E("f0().ofp.block")) < 0.01
