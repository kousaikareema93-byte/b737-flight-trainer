"""Stopped inbound boundary fixtures. Drive radio responses through the actual UI."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(10000)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    p.context.set_offline(True)
    p.reload()
    E=p.evaluate
    def tap(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    def ask():
        E("""()=>{const f=f0(),a=Sim.assignment(f);pedSet('com1Standby',a.frequency);
          pedSet('swap1');pedSet('squawk',a.code)}""")
        tap('Sim.readback()')
        return p.locator('[data-transmission]').inner_text()
    def send(text,accepted):
        p.fill('#reply',text)
        tap('Sim.readback()')
        assert E('f0().motion.requested')!=accepted,text
    for phase,left in [('EXIT REQUEST',False),('VACATED',True),('VACATED',False)]:
        E("""async ([phase,left])=>{
            go('menu');document.querySelector('#practiceStage').value=14;
            await PracticeLibrary.start();
            const f=f0();TaxiIn.begin(f);f.motion.inbound.phase=phase;
            f.motion.inbound.left=left;f.tq.parkingBrake=true;go('sim')
        }""",[phase,left])
        prior=ask()
        send(prior,True)
        history=E('f0().motion.clearanceHistory')
        E("""()=>{const f=f0(),a=f.motion.inbound;
          if(a.phase==='EXIT')f.plan.arrival='26R';else a.left=!a.left;
          render()}""")
        assert E('!!Sim.runwayIssue(f0())'),'acknowledged revision not detected'
        assert p.locator('[onclick="Sim.radioPlay()"]').is_disabled()
        E("Sim.start()")
        assert not E('Sim.running(f0())')
        E("window.priorGs=f0().motion.gs;f0().motion.gs=1;Sim.renew()")
        assert E("!!Sim.runwayIssue(f0())")
        E("f0().motion.gs=priorGs")
        E("f0().tq.parkingBrake=false;Sim.renew()")
        assert E('!!Sim.runwayIssue(f0())')
        E('f0().tq.parkingBrake=true;render()')
        tap("Sim.renew()")
        assert E('!Sim.clearance(f0())&&!Sim.runwayIssue(f0())')
        assert E('f0().motion.inbound.phase')==phase
        assert E("TaxiIn.call(f0())[1]")==('Tower' if phase=='EXIT REQUEST' else 'Arrival Ground')
        E("pedSet('com1Standby','118.025');pedSet('swap1')")
        tap('Sim.readback()')
        assert not E('f0().motion.requested')
        fresh=ask()
        assert fresh!=prior
        send(prior,False)
        send(fresh+' '+prior,False)
        send(fresh,True)
        assert E('!Sim.runwayIssue(f0())')
        assert E('f0().motion.clearanceHistory.slice(0,-1)')==history
        print(phase,prior,'->',fresh,flush=True)
    # On a fresh practice point, start a real taxi segment via the clock.
    E('''async()=>{
        go('menu');document.querySelector('#practiceStage').value=14;
        await PracticeLibrary.start();
        TaxiIn.begin(f0());go('sim')
    }''')
    send(ask(),True)
    E("Sim.control('rate',1)")
    x=E("f0().motion.time")
    tap('Sim.start()') if p.locator('[onclick="Sim.start()"]:visible').count() else p.locator('#clock').tap()
    p.wait_for_function('t=>f0().motion.time>t+.5',arg=x)
    E("f0().motion.inbound.left=true")
    p.wait_for_function('!Sim.running(f0())')
    assert E('!!Sim.runwayIssue(f0())')
    print('PASS live clock stopped on changed exit')
    assert not errors,errors
    b.close()
