def verify_packet(p, click, minimum=60000):
    E = p.evaluate
    click("Bag.open('HOME')")
    if not E("f0().packet.received"):
        click("Bag.receive()")
    if E("f0().loadsheet.tow") < minimum:
        click("Bag.open('EDIT')")
        p.locator("#extra").fill(str(minimum - E("f0().loadsheet.tow") + 500))
        click("Bag.revise()")
    click("Bag.open('HOME')")
    click("Bag.open('ASSIGN')")
    f = E("f0()")
    w, l = f["plan"], f["loadsheet"]
    checks = [[f["no"],f["reg"],f["dep"],f["arr"]],
              [w["departure"],w["arrival"],f["ofp"]["alt"],f["ofp"]["fl"]],
              [f["ofp"]["block"]],[l["zfw"],l["tow"]],
              [w["direction"],w["wind"],20,1013,"Unavailable"]]
    for values in checks:
        fields = p.locator("[data-field]")
        assert fields.count() == len(values), E("UI.dispTab")
        for i, val in enumerate(values):
            if val=="Unavailable":
                fields.nth(i).select_option(val)
            else:
                fields.nth(i).fill(str(val))
        click("Bag.check()")
        assert not p.locator("#reviewError").count() or not p.locator("#reviewError").inner_text()
    click("Bag.accept()")
    assert E("f0().disp.status==='accepted' && !Object.keys(f0().fmc.v).length")
