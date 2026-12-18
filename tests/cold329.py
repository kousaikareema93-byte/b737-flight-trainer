"""Exercise a failed cold install over real HTTP with isolated Chromium profiles."""
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright,expect

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path=='/?unavailable':
            self.send_error(503)
            return
        if self.path=='/icon-512.png' and self.server.remaining:
            self.server.remaining-=1
            self.send_error(503)
            return
        super().do_GET()

with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for failures in (1,2):
        server.remaining=failures
        page=browser.new_page(viewport=dict(width=320,height=720),is_mobile=True,has_touch=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(e))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        status=page.locator('#shellStatus')
        retry=page.locator('#shellRetry')
        expect(status).to_contain_text('جارٍ')
        if failures==2:
            expect(status).to_contain_text('تعذّر',timeout=12000)
            assert not page.evaluate('!!navigator.serviceWorker.controller')
            retry.tap()
        expect(status).to_contain_text('جاهزة',timeout=15000)
        expect(retry).to_be_hidden()
        assert server.remaining==0 and not errors,errors
        page.goto(f'http://127.0.0.1:{server.server_port}/?unavailable')
        expect(status).to_contain_text('جاهزة')
        page.context.set_offline(True)
        page.reload()
        expect(status).to_contain_text('جاهزة')
        page.locator("""[onclick="go('assign')"]""").first.tap()
        expect(page.locator('#origin')).to_be_attached()
        assert not errors,errors
        print('Cold install and offline flight assignment passed after HTTP failures',failures)
        page.context.close()
    browser.close()
    server.shutdown()
