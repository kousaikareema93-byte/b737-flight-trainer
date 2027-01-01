"""Check real assignment exports across historical save generations offline."""
from beta169 import (git, Quiet, partial, Path, Thread, ThreadingHTTPServer,
                     subprocess, sync_playwright, tempfile)
from shutil import copy2

class Server(ThreadingHTTPServer):
    request_queue_size=64

def run():
    builds=['3799329','64caa36','cdf295e','b0290a5','62a466b']
    builds+=git('log','--reverse','--format=%h','-G','const APP_BUILD=','--','index.html').decode().splitlines()
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        root=Path(tmp)
        for path in Path('.').iterdir():
            if path.suffix in ('.js','.css','.html','.png','.webmanifest'):copy2(path,root)
        srv=Server(('127.0.0.1',0),partial(Quiet,directory=tmp))
        Thread(target=srv.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        base=f'http://127.0.0.1:{srv.server_port}/'
        for rev in builds:
            folder=root/rev
            folder.mkdir()
            subprocess.run(['tar','-x','-C',str(folder)],input=git('archive',rev,*[x for x in git('ls-tree','--name-only',rev).decode().splitlines() if Path(x).suffix in ('.html','.js','.css','.png','.webmanifest')]),check=True)
            p=b.new_page()
            p.set_default_timeout(10000)
            p.on('dialog',lambda d:d.accept())
            p.goto(base+rev+'/')
            p.evaluate("""()=>{go('assign');assignCustom()}""")
            orig=p.evaluate('()=>JSON.parse(localStorage.getItem(KEY))')
            assert orig and orig['active'],rev
            fid=orig['active']
            p.evaluate('''()=>window.addEventListener("beforeunload",()=>{
                sessionStorage.setItem("before",localStorage.getItem(KEY))
            })''')
            p.goto(base)
            orig=p.evaluate("JSON.parse(sessionStorage.getItem('before'))")
            p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
            p.context.set_offline(True)
            p.reload()
            current=p.evaluate('()=>JSON.parse(localStorage.getItem(KEY))')
            assert current['active']==fid and p.evaluate('()=>!!f0()&&!storageIssue'),rev
            a,c=orig['flights'][fid],current['flights'][fid]
            diff=[k for k in a.keys()|c.keys() if k not in a or k not in c or a[k]!=c[k]]
            print(rev,a.get('plan',{}).get('version'),diff,flush=True)
            assert set(diff)<=({'ofp','loadsheet','missionGateVersion'} if rev=='3799329' else {'missionGateVersion'}),diff
            if 'missionGateVersion' in diff:
                assert 'missionGateVersion' not in a and c['missionGateVersion']==1
            if 'ofp' in diff:
                assert 'altNm' not in a['ofp'] and 'altNm' in c['ofp']
                assert p.evaluate("""s=>Object.keys(localStorage).some(k=>k.startsWith(KEY+'_recovery_')&&
                    JSON.stringify(JSON.parse(localStorage.getItem(k)).flights)===JSON.stringify(s.flights))""",orig)
            p.reload()
            assert p.evaluate('S.flights')==current['flights']
            p.context.close()
        b.close()
        srv.shutdown()
if __name__=='__main__':run()
