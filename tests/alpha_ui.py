import re

def taxi_alpha(p, click, go):
    thrust=p.locator("[data-axis=both]")
    def roll(rate):
        p.select_option("#rate",str(rate))
        p.locator("#clock").tap()
    import time
    click("Sim.control('ALPHA')")
    pedals=p.locator('[data-axis=toes]')
    tiller=p.locator('[data-axis=tiller]')
    cdp=p.context.new_cdp_session(p)
    def steer(target):
        if target==steer.last:return
        if target:
            tiller.scroll_into_view_if_needed()
            r=tiller.bounding_box()
            touch=dict(x=r['x']+8+(r['width']-16)*(target+100)/200,y=r['y']+r['height']/2)
            cdp.send("Input.dispatchTouchEvent",dict(type='touchMove' if steer.last else 'touchStart',touchPoints=[touch]))
        else:cdp.send("Input.dispatchTouchEvent",dict(type='touchEnd',touchPoints=[]))
        steer.last=target
    steer.last=0
    for stop in [140,336]:
        pedals.press('Home')
        steer(0)
        thrust.press('Home')
        for _ in range(7):thrust.press('ArrowUp')
        roll(2)
        deadline=time.monotonic()+110
        slow=False
        while True:
            row=p.inner_text('#groundMap')
            m=float(re.search(r'SIM · ([0-9.]+) m · A1',row)[1])
            angle=float(re.search(r'HDG Δ ([0-9.]+)',row)[1])*(-1 if '° LEFT' in row else 1)
            assert time.monotonic()<deadline and 'OFF ALPHA' not in row and 'MISSED A1' not in row,row
            if m>=(95 if stop==140 else 255) and not slow:
                steer(0)
                p.select_option('#rate','1')
                slow=True
            if slow:print('Fine',m,angle,tiller.input_value())
            desired=8 if m<140 else -8 if m<280 else 0
            if m>=280 and abs(angle)<2:
                gain=9 if abs(angle)>.6 else 4
                steer(-gain if angle>.1 else gain if angle<-.1 else 0)
            else:
                steer(17 if angle<desired-0.6 else -17 if angle>desired+0.6 else 0)
            if m>=stop or (m>=315 and abs(angle)<=.1):break
            p.wait_for_timeout(120)
        steer(0)
        thrust.press('Home')
        pedals.press('End')
        p.locator('#groundMap div').filter(has_text='GS 0.0 KT').wait_for()
        steer(0)
        print(p.inner_text('#groundMap')[:230])
        assert 'STOP VERIFIED' in p.inner_text('#groundMap')
        if stop==140:
            p.locator('#clock').tap()
            go('mission')
            assert p.locator('[onclick="missionAdvance()"]:visible').first.is_disabled()
            go('sim')
