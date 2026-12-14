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
        go("sim")
        click("Sim.readback()")
        before = state()["radio"]
        if before == 4:
            shot("atc", "#radioBox")
        if before == 0:
            p.locator("#reply").fill("BAD")
            click("Sim.readback()")
            assert state()["errors"] == 1 and state()["radio"] == 0
        p.locator("#reply").fill(str(value))
        click("Sim.readback()")
        assert state()["radio"] == before + 1, state()

    def run(rate, until=None):
        p.locator("#rate").select_option(str(rate))
        click("Sim.start()")
        try:
            p.wait_for_function(until or "!Sim.running(f0())", timeout=18000)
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
    blocked(5)
    radio("OSDI")
    go("cockpit")
    ov(
        "apuSelector",
        "apuSelector",
        "apuGen",
        "gpu",
        "apuBleed",
        "isolation",
        "LF",
        "RF",
    )
    stage(5)
    radio(E("f0().no"))
    go("cockpit")
    ov("eng2", "gen2", "eng1", "gen1", "bleed1", "bleed2", "hydEngA", "hydEngB")
    assert E(Path("tests/motion_checks.js").read_text())
    stage(6)
    radio("09")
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
    tq("thrust1", 18)
    tq("thrust2", 18)
    run(4)
    assert state()["taxi"] >= 0.02 and state()["fuel"] < initial["fuel"]
    paused = state()
    p.wait_for_timeout(350)
    assert state() == paused
    stage(7)
    radio("09")
    tq("flaps", 5)
    tq("thrust1", 100)
    tq("thrust2", 100)
    blocked(8)
    run(4, "f0().motion.speed>125")
    assert not state()["air"]
    setaxis("stick", 8)
    run(4)
    assert state()["air"] and state()["alt"] >= 50
    stage(8)
    go("sim")
    mcp("altitude", 10000)
    mcp("ias", 250)
    radio(10000)
    control("CMD")
    control("A/T")
    tq("flaps", 0)
    mcp("heading", 110)
    control("HDG SEL")
    assert state()["ap"] and state()["at"]
    run(4, "f0().motion.heading>95")
    assert state()["bank"] > 0 and state()["cross"] > 0
    shot("turn", "#mainPanel")
    shot("modes", "#controls")
    control("LNAV")
    mcp("vs", -500)
    control("V/S")
    assert state()["vert"] == "VNAV"
    mcp("vs", 1500)
    control("V/S")
    assert state()["vert"] == "V/S"
    run(8, "f0().motion.alt>1300")
    control("ALT HOLD")
    run(16, "Math.abs(f0().motion.vs)<40")
    assert state()["vert"] == "ALT HOLD"
    control("VNAV")
    assert state()["vert"] == "VNAV"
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
    run(64)
    assert state()["alt"] >= 9900
    stage(9)
    radio(10000)
    run(1024)
    assert state()["leg"] >= 1 and state()["level"] >= 20
    shot("cruise", "#mainPanel")
    shot("status", ".simbar")
    go("mission")
    fuel = p.locator("#app input[type=number]")
    fuel.fill(str(E("f0().ofp.block-f0().ofp.taxi-f0().ofp.trip")))
    fuel.blur()
    stage(10)
    radio(3000)
    mcp("altitude", 3000)
    control("VNAV")
    run(64)
    assert abs(state()["alt"] - 3000) < 100
    stage(11)
    radio("OSDI")
    mcp("ias", 150)
    tq("flaps", 30)
    tq("speedBrake", "ARMED")
    run(64)
    stage(12)
    radio(E("f0().no"))
    mcp("altitude", 0)
    mcp("vs", -700)
    control("V/S")
    run(16, "f0().motion.alt<1200")
    shot("final", "#mainPanel")
    run(16)
    assert state()["touch"] and not state()["air"] and not state()["ap"], state()
    tq("thrust1", 0)
    tq("thrust2", 0)
    tq("speedBrake", "DOWN")
    tq("flaps", 0)
    control("brake")
    run(8)
    assert state()["speed"] < 1
    stage(13)
    radio("OSDI")
    go("cockpit")
    click("tqSet('parkingBrake')")
    ov("eng1", "eng2")
    stage(14)
    go("cockpit")
    ov("LF", "RF", "apuSelector", "bat")
    stage(15)
    assert len(state()["events"]) >= 12
    assert state()["radio"] == 10 and state()["burn"] > 0
    assert abs(state()["burn"] + state()["fuel"] - E("f0().ofp.block")) < 0.01
