"""Chromium check of dispatch arithmetic, distinct from complete UI flights."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread

server = ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler)
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    page = browser.new_page(service_workers="block")
    errors = []
    page.on("pageerror", lambda e: errors.append(e))
    response = page.goto(
        os.getenv("TRAINER_URL", f"http://127.0.0.1:{server.server_port}")
    )
    assert response.body() == Path("index.html").read_bytes()
    count = page.evaluate("""() => {
        let count=0;
        const first=code=>Object.keys(Fields[code].ends)[0];
        for (const dep in Fields) for (const arr in Fields) {
            if(dep===arr)continue;
            const direct=genFlight({dep,arr,nm:Air.routeNm(dep,arr,[]),
                plan:{version:3,via:[],source:'geometry',wind:10,direction:90,
                    departure:first(dep),arrival:first(arr)}});
            if(!validDerived(direct)||direct.ofp.tod>=direct.nm)throw Error(dep+' '+arr);
            for (const [nm,pax,wind] of [[150,120,0],[520,135,12],[1000,155,25]]) {
                const plan={version:3,via:[],source:"entered",departure:first(dep),arrival:first(arr),wind,direction:90};
                const f=genFlight({dep,arr,nm,plan});
                f.pax=pax;f.cargo=1000;
                f.alternate=altChoices(f)[1];
                computeOFP(f);
                const p=f.ofp;
                const check=(ok,msg)=>{if(!ok)throw Error([dep,arr,nm,msg].join(' '))};
                check(p.alt===f.alternate&&p.alt!==arr&&p.alt!==dep,'alternate');
                check(p.toc>0&&p.toc<p.tod&&p.tod<nm,'profile');
                check(validDerived(f)&&!validateFlight(f),'validation');
                check(p.block===p.taxi+p.trip+fuelOf(f).land,'balance');
                check(fuelAt(f,nm)===fuelOf(f).land,'arrival');
                let last=Infinity;
                for(let i=0;i<=40;i++){
                    const kg=Air.remaining(f,nm*i/40);
                    check(kg>=0&&kg<=last,'non-monotonic fuel');
                    last=kg;
                }
                f.plan.departure='XX';
                check(!!validateFlight(f),'invalid runway');
                count++;
            }
        }
        return count;
    }""")
    assert count == 546 and not errors, errors
    print(count, "dispatch combinations + 182 direct pairs passed")
    browser.close()
