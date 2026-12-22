"""UI-only pending message replacement and isolated synthetic flow sensitivity."""
from threading import Thread
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page(viewport={'width':360,'height':780},has_touch=True,is_mobile=True)
    p.set_default_timeout(8000)
    p.goto(f'http://127.0.0.1:{srv.server_port}/')
    def click(cmd):p.locator(f'[onclick="{cmd}"]:visible').first.tap()
    for cmd in ["go('assign')","assignCustom()","go('efb')","Bag.open('HOME')","Bag.receive()","go('sim')"]:
        click(cmd)
    if p.locator('[onclick="Sim.enable()"]:visible').count():click('Sim.enable()')
    click("Company.send('cabin')")
    field=p.locator('#companyReply')
    field.fill('TEST DRAFT')
    p.once('dialog',lambda d:d.dismiss())
    click("Company.send('dispatch')")
    assert field.input_value()=='TEST DRAFT'
    p.once('dialog',lambda d:d.accept())
    click("Company.send('dispatch')")
    assert field.input_value()=='' and 'release revision' in p.inner_text('#company')
    print('Cancel kept pending response. Confirm opened blank revision response.')
    print('Isolated sea-level FF kg/h, two engines at N1 98.4 and 100',p.evaluate('''()=>[98.4,100].map(n=>2*Air.flow(Air.netThrust(1.225,n)/2,{plan:{version:3}}))'''))
    # Pure boundary checks on detached objects. No live mission or storage edits.
    gates=p.evaluate("""()=>[[158,53,2340],[160,49,2340],[160,53,0],[160,53,2340]].map(([speed,agl,vs])=>{
      const f={dep:'OKKK',missionStep:8,efb:{external:{v2:160}},motion:{radio:4,air:true,rollVerified:true,speed,vs,alt:agl}};
      return Sim.gate(f,8)
    })""")
    assert gates==[False,False,False,True],gates
    print("Detached V2, height and climb-rate boundaries",gates)
    roll=p.evaluate("()=>[.35,.6,.85,.9,1].map(x=>Air.rollFlow(117000*x,{plan:{version:3}}))")
    assert all(a<b for a,b in zip(roll,roll[1:])) and abs(roll[-1]-4366.8)<.001,roll
    print("Roll kg/h per engine",roll)
    browser.close()
