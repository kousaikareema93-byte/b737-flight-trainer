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
    for key in ['ASSIGN','OFP','FUEL','LOAD','WX']:
        assert E("UI.dispTab")==key
        assert not p.locator('[data-field]').count()
        click("Bag.check()")
    click("Bag.accept()")
    assert E("f0().disp.status==='accepted' && !Object.keys(f0().fmc.v).length")
