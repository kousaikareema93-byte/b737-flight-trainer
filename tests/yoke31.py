"""Mobile controls with a fresh flight. DOM reads only."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = b.new_page(is_mobile=True, has_touch=True, viewport=dict(width=390, height=844))
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())
    p.set_default_timeout(12000)
    p.goto(os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}/"))
    E = p.evaluate
    p.set_default_timeout(3000)
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    def ov(k):
        p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
    cdp=p.context.new_cdp_session(p)
    def touch(kind,*points):
        cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points)]))
    def center(el):
        el.scroll_into_view_if_needed()
        box=el.bounding_box()
        return box['x']+box['width']/2,box['y']+box['height']/2
    for cmd in ["go('assign')","assignCustom()","Sim.enable()","go('cockpit')"]:tap(cmd)
    p.select_option('#jumpPanel','forward')
    ov('bat');ov('gpu')
    tap('Sim.start()')
    assert E('!f0().pauseSys && !Sim.running(f0())')
    for w,h in [(320,780),(844,390),(390,844),(412,875)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.select_option('#jumpPanel','flight')
        wheel=p.locator('.columnFace .wheel')
        x,y=center(p.locator('.columnFace svg'))
        before=E('[scrollY,f0().sysTime||0,f0().motion.pitch,f0().motion.bank]')
        touch('Start',(x,y))
        for j in [2,4,6,8,10,14,18,21,24]:
            touch('Move',(x+j,y+j))
        p.wait_for_timeout(1250)
        state=E('[scrollY,f0().sysTime||0,f0().motion.stick,f0().motion.roll]')
        print(w,h,before,state,wheel.get_attribute('transform'))
        assert before[0]==state[0] and state[1]>before[1] and min(state[2:])>0
        assert 'rotate(0)' not in wheel.get_attribute('transform')
        touch('Move',(x-24,y-18))
        p.wait_for_timeout(100)
        assert E('f0().motion.roll<0&&f0().motion.stick<0')
        touch('End')
        p.wait_for_function('!f0().motion.roll&&!f0().motion.stick')
        assert E('[f0().motion.pitch,f0().motion.bank]')==before[2:]
        pitch=p.get_by_label('YOKE INPUT',exact=True)
        x,y=center(pitch)
        touch('Start',(x,y))
        touch('Move',(x+35,y))
        p.wait_for_timeout(150)
        assert E('f0().motion.stick>0') and 'translate(0 0)' not in wheel.get_attribute('transform')
        touch('End')
        p.wait_for_function('!f0().motion.stick')
    tap("go('sim')")
    x,y=center(p.locator('.mobileColumn svg'))
    touch('Start',(x,y))
    touch('Move',(x+20,y+10))
    touch('Start',(x+20,y+10),(x-30,y-10))
    touch('Move',(x+28,y+20),(x-34,y-15))
    p.wait_for_timeout(200)
    assert E('f0().motion.roll>0&&f0().motion.stick>0')
    touch('End')
    p.wait_for_function('!f0().motion.roll&&!f0().motion.stick')
    assert not errors,errors
    print('Yoke hold, drag, slider coupling, two touches and release passed')
    b.close()
