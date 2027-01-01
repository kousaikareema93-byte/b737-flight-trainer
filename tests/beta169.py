"""Cross-build transport through real historical importers, never a user's profile.
Group identical payloads by content, retaining every source/destination pair.
Run from the repository root. Requires full ground31 history.
"""
import sys,base64,gzip,json,subprocess,re,tempfile,hashlib
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

def git(*args):
    return subprocess.check_output(['git',*args])
def fixture():
    raw=Path('practice.js').read_text().split("recording='")[1].split("'")[0]
    flights={}
    points=[]
    for i,f in enumerate(json.loads(gzip.decompress(base64.b64decode(raw)))):
        f['id']=key=f'Rtest{i:02}'
        flights[key]=f
        points.append(dict(stage=i,at=100+i,kind='start',snap=f))
    assert len(points)==16
    return dict(v=1,active='Rtest13',flights=flights,practice=dict(version=1,points=points))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def signature(data):
    return hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest()

def install(rev,root):
    # Only serve committed web assets. Skip historical build scripts.
    names=git('ls-tree','--name-only',rev).decode().splitlines()
    assets=[x for x in names if Path(x).suffix in ('.js','.css','.html','.png','.webmanifest')]
    subprocess.run(['tar','-x','-C',str(root)],input=git('archive',rev,*assets),check=True)
    script=git('show',rev+':tests/build_beta.py').decode()
    version=re.findall(r"'(v32[.0-9]+)'",script)
    return version[-1] if version else 'batch-'+git('show','-s','--format=%s',rev).decode().split(':')[0]

def compare(original,result):
    # Before 168, unset EFB trust fields became explicit null on import.
    for key,f in result['flights'].items():
        for k in ('result','resSig','acceptedSig'):
            if k not in original['flights'][key]['efb'] and f['efb'].get(k) is None:
                f['efb'].pop(k,None)
    assert result==original,[k for k in original if result[k]!=original[k]]

def run():
    assert git('rev-parse','--is-shallow-repository').strip()==b'false'
    versions=git('log','--format=%H','--','tests/build_beta.py').decode().splitlines()
    assert versions[-1].startswith('aace430')
    # Numbered releases since 169 share a build script, but not the runtime.
    versions=list(dict.fromkeys([git('rev-parse',x).decode().strip() for x in sys.argv[1:]]+versions))
    initial=fixture()
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        root=Path(tmp)
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=tmp))
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        builds={}
        for rev in versions:
            folder=root/rev
            folder.mkdir()
            builds[rev]=install(rev,folder)
        def transfer(rev,bundle):
            p=b.new_page(service_workers='block')
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(f'http://127.0.0.1:{server.server_port}/{rev}/?engineering=1')
            try:
                p.evaluate('data=>StageRetry.restore(data)',bundle)
                p.reload()
                out=p.evaluate('()=>StageRetry.backup()')
                assert not errors,errors
                return {k:out[k] for k in initial}
            finally:
                p.context.close()
        sources={}
        for rev,label in builds.items():
            data=transfer(rev,initial)
            digest=signature(data)
            sources.setdefault(digest,(data,[]))[1].append(rev)
            compare(initial,json.loads(json.dumps(data)))
            print(label,rev[:10],digest[:12],flush=True)
        count=0
        for payload,origins in sources.values():
            for rev in versions:
                out=transfer(rev,payload)
                compare(initial,out)
                count+=len(origins)
        assert count==len(versions)**2
        print('PASS',len(versions),'builds',len(sources),'distinct payloads',count,'directed pairs incl self')
        b.close()
        server.shutdown()
if __name__=='__main__':run()
