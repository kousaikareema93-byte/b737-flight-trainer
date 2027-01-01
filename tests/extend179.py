"""Extend matrix174 for new importers. Reuse proven source groups only on exact equality."""
from beta169 import *
import sys
rows=Path('tests/evidence/matrix174.txt').read_text().splitlines()
assert rows[-1].startswith('PASS 55 builds 2 distinct payloads 3025 ')
groups={}
for row in rows[:-1]:
    label,rev,digest=row.split()
    groups.setdefault(digest,[]).append(rev)
assert len(groups)==2 and sum(map(len,groups.values()))==55
revs=['5e9e1b3','cbccd3f']+sys.argv[1:]
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    root=Path(tmp)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=tmp))
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    def transfer(rev,data):
        path=root/rev
        if not path.exists():
            path.mkdir()
            install(rev,path)
        p=b.new_page(service_workers='block')
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        try:
            p.goto(f'http://127.0.0.1:{server.server_port}/{rev}/?engineering=1')
            p.evaluate('data=>StageRetry.restore(data)',data)
            p.reload()
            out=p.evaluate('StageRetry.backup()')
            assert not errors,errors
            return {k:out[k] for k in data}
        finally:p.context.close()
    initial=fixture()
    for digest,origins in groups.items():
        payload=transfer(origins[0],initial)
        assert signature(payload).startswith(digest)
        for rev in revs:
            out=transfer(rev,payload)
            compare(initial,out)
            print(rev,'read',len(origins),digest,flush=True)
    for rev in revs:
        assert transfer(rev,initial)==initial==transfer('7694495',initial)
    print('PASS',55+len(revs),'builds',(55+len(revs))**2,'directed pairs via identical payloads')
    b.close()
    server.shutdown()
