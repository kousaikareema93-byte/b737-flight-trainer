"""Browser UI only. New profiles, ordinary release/electrical steps. No state injection."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import json,os,re
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
url=os.getenv('TRAINER_URL',f'http://127.0.0.1:{server.server_port}/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    def tap(cmd):
        p.locator(f'[onclick="{cmd}"]:visible').first.tap()
        assert not errors,errors
    def capture(name):
        if os.getenv('CDU_SHOTS'):
            p.locator('.cdu-display').screenshot(path=os.path.join(os.environ['CDU_SHOTS'],name+'.png'))
    def go(name):tap(f"go('{name}')")
    def key(k):tap(f"cduKey('{k}')")
    def lsk(k):tap(f"cduLsk('{k}')")
    def enter(text,k):
        for c in text:key(c)
        lsk(k)
    def upload(data):
        p.locator('#opsStand').set_input_files(dict(name='ops.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    errors=[]
    p=b.new_page(has_touch=True)
    p.goto(url);go('assign')
    airports=p.locator('#origin option').all_text_contents()
    p.close()
    company=os.getenv('COMPANY_CHECK')
    cases=['OKKK','OKKK','OMDB'] if company else ([] if os.getenv('STAND_ONLY') else airports)+['OKKK']
    profile=b.new_context(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
    for n,dep in enumerate(cases):
        errors=[]
        p=profile.new_page() if company else b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
        p.set_default_timeout(5000)
        p.on('pageerror',lambda err:errors.append(str(err)))
        p.on('dialog',lambda d:d.accept())
        p.goto(url);go('assign')
        p.select_option('#origin',dep)
        p.locator('#scenario summary').tap()
        p.select_option('#destination','OEJN' if dep=='OJAI' else 'OJAI')
        stand=bool(os.getenv('STAND_ONLY')) or n==len(airports)
        if stand:
            fixture=dict(icao=dep,stand='TEST1',lat=29.223,lon=47.972,source='SYNTHETIC TEST ONLY',revision='T1',validUntil='2099-01-01')
            for bad in [dict(icao='OMDB'),dict(validUntil='2001-01-01'),dict(lat=0),dict(source='')]:
                upload({**fixture,**bad})
                p.locator('#standResult').filter(has_text='راجع').wait_for()
                tap('assignCustom()')
                assert p.input_value('#origin')==dep and p.inner_text('#assignmentError')
            upload(fixture)
            p.locator('#standResult').filter(has_text='TEST1').wait_for()
        tap('assignCustom()')
        go('efb');tap("Bag.open('HOME')");tap('Bag.receive()');tap("Bag.open('HOME')")
        for doc in ['ASSIGN','OFP','FUEL','LOAD','WX']:
            if doc=='ASSIGN':tap(f"Bag.open('{doc}')")
            if company and doc=='ASSIGN':
                flight=re.search(r'(?m)^Flight\n([A-Z0-9]+)',p.inner_text('#app')).group(1)
            if company and doc=='OFP':
                tap('Bag.page(1)')
                names=re.findall(r'TDX[0-9]+',p.inner_text('#app'))
                assert len(names)==4
                tap('Bag.page(-1)')
            if doc in ['ASSIGN','OFP']:
                assert ('TEST1' if stand else 'UNASSIGNED') in p.inner_text('.paperport')
            tap('Bag.check()')
        tap('Bag.accept()')
        go('cockpit');tap("FlightDeck.open('all')")
        def ov(k):p.locator(f"""[onclick^="ovAction('{k}'"]:visible""").first.tap()
        go('mission');go('cockpit');tap("FlightDeck.open('all')")
        ov('bat');ov('gpu')
        go('mission')
        for j in range(2):
            review=p.locator(".review").nth(j)
            if "□" in review.inner_text():review.tap()
        if p.locator("[onclick='missionAdvance()']").is_disabled():print(dep,p.inner_text('#phaseReason'))
        tap('missionAdvance()')
        go('cockpit');tap("FlightDeck.open('all')");tap('runClock()')
        for k in ['irsL','irsL','irsR','irsR']:ov(k)
        go('cdu');key('PAGE:INDEX');lsk('2L');enter(dep,'2L')
        scratch=p.locator('.cdu-scratch')
        if stand:
            enter('TEST1','3L');lsk('3R')
            assert scratch.inner_text()=='N2913.4E04758.3'
        key('NEXT');lsk('4L' if n%2 else '5L')
        coords=scratch.inner_text()
        capture('gps-'+dep)
        assert re.fullmatch(r'[NS]\d{4}\.\d[EW]\d{5}\.\d',coords),coords
        if stand:assert coords=='N2913.4E04758.3'
        key('PREV');assert scratch.inner_text()==coords
        capture('init-'+dep)
        lsk('4R');assert not scratch.inner_text().strip()
        tap('pulse(4)');go('mission')
        for j in range(2):
            review=p.locator(".review").nth(j)
            if "□" in review.inner_text():review.tap()
        if p.locator("[onclick='missionAdvance()']").is_disabled():print(dep,p.inner_text('#phaseReason'))
        tap('missionAdvance()')
        assert re.search(r'4 */ *16',p.inner_text('#app')),p.inner_text('#app')[:250]
        if company:
            go('cdu');key('PAGE:RTE')
            if not n:
                enter(dep,'1L');enter('OJAI','1R');enter(flight,'2R')
                lsk('6R');key('EXEC');key('NEXT')
                for i,name in enumerate(names,2):
                    enter('DCT',str(i)+'L');enter(name,str(i)+'R')
                key('EXEC');key('PREV')
                p.locator('#coLibrary summary').tap()
                p.fill('#companyId','LOCAL1')
                tap('storeCompany()')
            else:
                enter('LOCAL1','2L')
                if n==1:
                    assert 'LOCAL1' in p.inner_text('.cdu-display') and not scratch.inner_text().strip()
                    enter(flight,'2R');lsk('6R');key('EXEC')
                    assert 'ACT' in p.inner_text('.cdu-title'),p.inner_text('.cdu-display')
                    key('NEXT')
                    assert all(name in p.inner_text('.cdu-display') for name in names)
                    capture('company-active')
                else:assert 'CHECK ROUTE / OFP' in scratch.inner_text(),scratch.inner_text()
            print('Company check',n,flight)
        print(dep,coords,'TEST ONLY' if stand else 'ARP','PASS')
        p.close()
    b.close()
server.shutdown()
