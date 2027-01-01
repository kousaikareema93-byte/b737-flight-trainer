"""Use the included start-of-takeoff practice point, no injected state."""
import json,re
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
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
    p.context.set_offline(True)
    p.reload()
    p.locator("#shellStatus").filter(has_text="جاهزة").wait_for()
    def click(k):p.locator(f'[onclick="{k}"]:visible').first.tap()
    p.locator('summary').filter(has_text='Independent Practice').first.tap()
    p.select_option('#practiceStage','8')
    click("PracticeLibrary.start()")
    p.locator('.progress19 bdi').filter(has_text='9 / 16 · ').first.wait_for()
    click("go('sim')")
    info=p.locator('#radioBox').inner_text()
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    for k,val in [('com1Standby',re.search(r'COM1 (\d{3}\.\d{3}) MHz',info)[1]),('squawk',re.search(r'SQUAWK (\d{4})',info)[1])]:
        x=p.locator(f"""[onchange="pedSet('{k}',this.value)"]:visible""").first
        x.fill(val)
        x.blur()
    def status():
        return p.locator('[data-com-status]:visible').first.inner_text()
    assert 'TRANSFER' in status()
    click("go('sim')")
    click("Sim.readback()")
    assert 'TRANSFER' in status() and not p.locator('#radioBox [data-transmission]').count()
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    click("pedSet('swap1')")
    assert 'COM1 / CODE MATCH' in status()
    click("go('sim')")
    # Stub only the OS speech sink. No aircraft state writes.
    p.evaluate("""()=>{
      window.spoken=[];
      speechSynthesis.getVoices=()=>[new Proxy({lang:'en-US',localService:true},{})];
      window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
      speechSynthesis.speak=a=>spoken.push(a.text);
    }""")
    click("Sim.radioOption(this,'voice')")
    click("Sim.radioOption(this,'text')")
    click("Sim.readback()")
    panel=p.locator('#radioBox')
    print(panel.inner_text()[:260])
    line=panel.locator('[data-transmission]')
    assert line.count()==1 and not line.is_visible()
    click("Sim.radioOption(this,'text')")
    assert line.is_visible()
    msg=p.evaluate('spoken')
    print(msg,line.inner_text())
    assert len(msg)==1 and 'runway' in msg[0].lower()
    p.locator('#reply').fill('invalid')
    click("Sim.readback()")
    assert p.evaluate('spoken')==msg
    click('Sim.radioPlay()')
    assert p.evaluate('spoken')==msg*2
    answer=line.inner_text()
    p.locator('#reply').fill(answer)
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    click("pedSet('swap1')")
    click("go('sim')")
    click("Sim.readback()")
    assert 'TRANSFER' in status() and line.is_visible()
    assert p.evaluate('spoken')==msg*2
    assert p.input_value('#reply')==answer
    click("go('cockpit')")
    click("FlightDeck.open('all')")
    click("pedSet('swap1')")
    click("go('sim')")
    assert p.input_value('#reply')==answer
    click("Sim.readback()")
    assert not p.locator('#reply').count(),panel.inner_text()
    assert p.evaluate('()=>!f0().motion.draft && f0().motion.clearanceHistory.at(-1).answer')==answer
    assert not errors,errors
    b.close()
