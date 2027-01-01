"""Generate one actual new engineering assignment per distinct beta runtime.
Batch all source flights in one package per destination, compare every flight.
"""
from beta169 import git, Quiet, install, partial, Path, Thread, ThreadingHTTPServer, sync_playwright, tempfile, json
from shutil import copy2

class Server(ThreadingHTTPServer):
    request_queue_size=128

def matrix():
    runtimes={}
    for rev in git('rev-list','aace430^..HEAD').decode().splitlines():
        tree=git('ls-tree',rev).decode().splitlines()
        keys=tuple(l for l in tree if l.endswith(('.js','.html','.css','.webmanifest')))
        runtimes.setdefault(keys,[]).append(rev)
    return list(runtimes.values())

def run():
    groups=matrix()
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        root=Path(tmp)
        for f in Path('.').iterdir():
            if f.suffix in ('.html','.js','.css','.png','.webmanifest'):copy2(f,root)
        srv=Server(('127.0.0.1',0),partial(Quiet,directory=tmp))
        Thread(target=srv.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        p=None
        url=f'http://127.0.0.1:{srv.server_port}/'
        errors=[]
        builds=['']
        for group in groups:
            folder=root/group[0]
            folder.mkdir()
            install(group[0],folder)
            builds.append(group[0]+'/')
        print('historical revisions',sum(map(len,groups)),'runtime groups',len(groups),flush=True)
        # Browser storage below belongs exclusively to this temporary context.
        def fresh(path):
            nonlocal p
            if p:p.context.close()
            p=b.new_page(service_workers='block')
            p.set_default_timeout(15000)
            p.on('dialog',lambda d:d.accept())
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(url+path+'?engineering=1')
        source=dict(v=1,active=None,flights={},practice=dict(version=1,points=[]))
        for i,path in enumerate(builds):
            fresh(path)
            data=p.evaluate("""async()=>{
                go('assign');
                document.querySelector('#origin').value='OMAA';
                document.querySelector('#destination').value='OEJN';
                Air.update();
                assignCustom();
                if(!f0())throw Error(document.body.innerText.slice(-250));
                await new Promise(resolve=>setTimeout(resolve,40));
                return await StageRetry.backup();
            }""")
            key=data['active']
            assert key and key not in source['flights'] and len(data['practice']['points'])==1,path
            source['flights'][key]=data['flights'][key]
            source['active']=key
            source['practice']['points']+=data['practice']['points']
            if i%10==0:print('created',i+1,flush=True)
        source['practice']['points'].sort(key=lambda x:x['snap']['id'])
        (root/'cases.json').write_text(json.dumps(source))
        for i,path in enumerate(builds):
            fresh(path)
            result=p.evaluate("""async()=>{
              const pack=await (await fetch('/cases.json')).json();
              try {await StageRetry.restore(pack)}catch(e){return e.message}
              const saved=await StageRetry.backup();
              if(saved.active!==pack.active)return 'active';
              if(JSON.stringify(saved.practice)!==JSON.stringify(pack.practice))return 'points';
              for(const [id,f] of Object.entries(pack.flights)){
                const a=saved.flights[id];
                for(const k of ['resSig','acceptedSig','result'])
                  if(f.efb&&!(k in f.efb)&&a.efb?.[k]===null)delete a.efb[k];
                if(JSON.stringify(a)!==JSON.stringify(f))
                  return [id,Object.keys({...f,...a}).filter(k=>JSON.stringify(f[k])!==JSON.stringify(a[k]))];
              }
              return 'OK'
            }""")
            assert result=='OK',(path,result)
            if i%10==0:print('verified',i+1,flush=True)
        assert not errors,errors
        print('PASS',len(builds)**2,'directed runtime pairs including self and working tree')
        b.close()
        srv.shutdown()
if __name__=='__main__':run()
