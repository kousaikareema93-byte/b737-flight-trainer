"""Read-only GitHub Pages smoke check in a clean, temporary Chromium profile."""
from hashlib import sha256
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

url = os.getenv("TRAINER_URL", "https://kousaikareema93-byte.github.io/b737-flight-trainer/")
assets = sorted(p.name for p in Path(".").iterdir()
                if p.suffix in {".html", ".css", ".js", ".webmanifest", ".png"})

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    p = browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    response = p.goto(url)
    assert "v32.30" in p.locator(".logHead strong").first.inner_text()
    assert p.evaluate("""Array.from(document.scripts).filter(s=>s.src).every(s=>s.integrity.startsWith("sha256-") && s.src.endsWith("?build=v32.30"))""")
    assert response.ok and response.body() == Path("index.html").read_bytes(), response.status
    p.wait_for_function("!!navigator.serviceWorker.controller")
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    hashes = p.evaluate("""async paths=>{
      const cache=await caches.open("b737-trainer-v32.30");
      const digest=async r=> {
        if(!r?.ok)return null;
        const bytes=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());
        return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
      };
      return Promise.all(paths.map(async name=>[
        await digest(await fetch(name,{cache:'no-store'})),
        name==='sw.js'?null:await digest(await cache.match(name))
      ]));
    }""",assets)
    for name,(online,offline) in zip(assets,hashes):
        expected = sha256(Path(name).read_bytes()).hexdigest()
        assert expected == online, (name,online)
        if name!="sw.js":
            assert expected == offline, ("cached",name,offline)
    print(len(assets),"live files identical, offline cache v32.30 verified")
    for cmd in ["go('assign')","assignCustom()","Sim.enable()","go('cockpit')"]:
        p.locator(f'[onclick="{cmd}"]').first.tap()
    assert p.locator(".hotspot").count()==10
    assert p.evaluate("f0().motion.gs===0 && f0().nm===1099 && !f0().ped.squawk")
    fid = p.evaluate("f0().id")
    p.context.set_offline(True)
    p.reload()
    p.locator(f"""[onclick="activate('{fid}')"]""").first.tap()
    assert p.evaluate("f0().motion.time===0 && f0().tq.parkingBrake") and not errors, errors
    print("Published cockpit and offline resume passed")
    browser.close()
