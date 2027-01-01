"""Offline import via file picker. Isolated browser contexts, simulated storage faults."""
import json, copy, hashlib
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv, sync_playwright() as pw:
    Thread(target=srv.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    errors=[]
    def page(stage=None):
        p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
        p.set_default_timeout(6000)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('dialog',lambda d:d.accept())
        p.goto(f'http://127.0.0.1:{srv.server_port}/')
        p.locator('#shellStatus').filter(has_text='جاهزة').wait_for(timeout=30000)
        p.context.set_offline(True)
        p.reload()
        if stage is not None:
            p.locator('summary').filter(has_text='Independent Practice').first.tap()
            p.select_option('#practiceStage',str(stage))
            p.locator('[onclick="PracticeLibrary.start()"]').first.tap()
            p.locator('.progress19 bdi').first.wait_for()
        p.locator("""[onclick="go('io')"]:visible""").first.tap()
        return p
    def dump(p):
        with p.expect_download() as dl:p.locator('[onclick="exportAll()"]:visible').first.tap()
        return json.loads(dl.value.path().read_bytes())
    def state(p):
        s=p.evaluate('()=>StageRetry.backup()')
        disk=p.evaluate('()=>JSON.parse(localStorage.getItem(KEY))')
        assert disk['flights']==s['flights'] and disk['active']==s['active']
        return {k:s[k] for k in ('flights','active','practice')}
    def load(p,data,ok=False):
        raw=data if isinstance(data,bytes) else json.dumps(data).encode()
        p.locator('[onchange="importFile(this)"]').set_input_files(
            dict(name='test.json',mimeType='application/json',buffer=raw))
        p.wait_for_function("()=>document.querySelector('[onchange=\"importFile(this)\"]').value===''")
        msg=p.locator('.card.warn').first.inner_text()
        assert ('تم دمج' if ok else 'استيراد مرفوض') in msg,msg
        return msg
    src=page(13)
    # Exercise actual GA capture plus the production mid-point writer.
    src.evaluate("()=>StageRetry.capture(f0(),'mid')")
    src.locator('''[onclick="go('sim')"]:visible''').first.tap()
    src.locator('[onclick="Sim.goAround()"]:visible').first.tap()
    src.locator('''[onclick="go('io')"]:visible''').first.tap()
    bundle=dump(src)
    assert {x['kind'] for x in bundle['practice']['points']}=={'start','mid','ga'}
    src.context.close()
    p=page(8)
    old=state(p)
    assert old['practice']['points'] and bundle['practice']['points']
    aid,bid=old['active'],bundle['active']
    def reject(name,x):
        msg=load(p,x)
        assert state(p)==old,name
        p.reload()
        assert state(p)==old,name
        p.locator('''[onclick="go('io')"]:visible''').first.tap()
        print(name,msg[:65])
    reject('incomplete review',dict(type='b737-training-review',flight={'id':aid}))
    reject('empty archive',dict(v=bundle['v'],flights={}))
    reject('missing route',{'id':bid})
    reject('truncated',b'{"flights":')
    x=copy.deepcopy(bundle)
    del x['flights'][bid]['dep']
    reject('missing departure',x)
    x=copy.deepcopy(bundle)
    x['practice']['points']*=2
    reject('duplicate point',x)
    x=copy.deepcopy(bundle)
    x['flights'][aid]=copy.deepcopy(old['flights'][aid])
    x['flights'][aid]['no']='VAW901'
    reject('conflict after valid entry',x)
    p.evaluate("""()=>{const put=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){if(k===KEY){Storage.prototype.setItem=put;
        throw new DOMException('test','QuotaExceededError')}return put.call(this,k,v)}}""")
    reject('quota',bundle)
    p.evaluate("""()=>{const count=IDBObjectStore.prototype.count;
      IDBObjectStore.prototype.count=function(...args){
        const req=count.apply(this,args);
        if(this.name==='points'){
          IDBObjectStore.prototype.count=count;
          const tx=this.transaction;
          const follow=count.call(this);
          follow.onsuccess=()=>tx.abort();
        }
        return req;
      }}""")
    reject('late IDB abort',bundle)
    load(p,bundle,True)
    both=state(p)
    assert both['active']==aid and set(both['flights'])=={aid,bid}
    assert both['flights'][aid]==old['flights'][aid]
    assert both['flights'][bid]==bundle['flights'][bid]
    assert len(both['practice']['points'])==len(old['practice']['points'])+len(bundle['practice']['points'])
    load(p,bundle,True)
    assert state(p)==both
    merged=dump(p)
    p.reload()
    assert state(p)==both
    restored=page()
    load(restored,merged,True)
    restored.reload()
    assert state(restored)==both
    for f in both['flights'].values():
        print(f['no'],f['missionStep'],hashlib.sha256(json.dumps(f,sort_keys=True).encode()).hexdigest())
    # Every restored point must fork independently and return to the original.
    def click(k):
        restored.locator(f'[onclick="{k}"]:visible').first.tap()
    click("go('menu')")
    click(f"activate('{bid}')")
    for point in bundle['practice']['points']:
        click("go('mission')")
        click("StageRetry.list()")
        restored.locator('[data-retry]').nth(bundle['practice']['points'].index(point)).tap()
        fork=state(restored)
        child=fork['flights'][fork['active']]
        assert child['retryOf']==bid and child['retryPoint']==point['at']
        assert child['motion']==point['snap']['motion']
        assert all(fork['flights'][k]==v for k,v in both['flights'].items())
        click("go('mission')")
        click(f"activate('{bid}')")
        restored.reload()
        assert state(restored)['active']==bid
    legacy=page()
    load(legacy,bundle['flights'][bid],True)
    legacy.reload()
    assert not state(legacy)['practice']['points']
    legacy.locator("""[onclick="go('io')"]:visible""").first.tap()
    review=dict(type='b737-training-review',flight=bundle['flights'][bid])
    load(legacy,review,True)
    legacy.reload()
    after=state(legacy)
    assert len(after['flights'])==2 and after['active']==bid
    assert after['flights'][bid]==bundle['flights'][bid]
    assert next(v for k,v in after['flights'].items() if k!=bid)['reviewOrigin']==bid
    assert not errors,errors
    print('PASS merge, duplicate, isolation, offline reload and fresh restore')
    b.close()
