"""Build function inventory and attach Chromium execution evidence per exact range."""
import csv,json,subprocess
from collections import Counter,defaultdict
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

surfaces={
'index.html':[(119,'storage'),(187,'assignment'),(310,'navigation'),(422,'dispatch'),(564,'coach'),(700,'storage'),(887,'overhead'),(939,'cockpit'),(1371,'CDU'),(1495,'dispatch'),(1597,'EFB'),(1644,'mission'),(9999,'offline shell')],
'operations.js':[(131,'engine/overhead'),(218,'clock'),(425,'departure/EFB'),(495,'route/CDU'),(543,'trainer/CDU'),(634,'fuel/cabin'),(722,'audio'),(758,'EFB/release'),(807,'pushback'),(972,'performance'),(1211,'route/CDU'),(1332,'trim/EFB'),(1446,'navigation'),(9999,'air controls')],
'crew.js':[(64,'company'),(224,'crew/NAV'),(266,'practice'),(383,'arrival'),(459,'faults'),(9999,'progress/readback')],
'assessment.js':[(122,'assessment'),(354,'retry/storage'),(9999,'grading')],
'coach.js':'coach','sim.js':'simulation/ATC','motion.js':'flight dynamics','physics.js':'navigation/energy',
'deck.js':'flight deck','stations.js':'cockpit views','dispatch.js':'dispatch','briefing.js':'office/EFB',
'fdr.js':'FDR','instruments.js':'displays','systems.js':'aircraft systems','taxi-in.js':'taxi-in',
'practice.js':'practice','sw.js':'offline worker'}
def surface(row):
    entry=surfaces[row['file']]
    if isinstance(entry,str):return entry
    line=int(row['location'].split(':')[1])
    return next(name for end,name in entry if line<=end)

def category(row):
    if row.get('owner')=='factory':return 'module initializer'
    if row['parent']=='CallExpression':return 'callback '+row.get('owner','argument')
    if row['parent']=='Property':return 'object method'
    if row['parent']=='AssignmentExpression':return 'assigned handler'
    if row['effects']:return 'property writer'
    if row['async']:return 'async function'
    if row['type']=='ArrowFunctionExpression':return 'arrow helper'
    return 'declared routine'

rows=json.loads(subprocess.check_output(['node','--expose-internals','tests/definitions171.js','--catalog']))
def key(r):return (r['file'],r['offset'],r['start'],r['end'])
assert len({key(r) for r in rows})==len(rows)
assert len({r['location'] for r in rows})==len(rows)
hits=defaultdict(set)
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as server,sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(viewport=dict(width=360,height=780),is_mobile=True,has_touch=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    client=p.context.new_cdp_session(p)
    scripts={}
    def parsed(event):
        path=urlsplit(event['url']).path
        if path=='/' or path.endswith('.js'):
            scripts[event['scriptId']]=(path.strip('/') or 'index.html',event['startLine'])
    client.on('Debugger.scriptParsed',parsed)
    client.send('Debugger.enable')
    client.send('Profiler.enable')
    client.send('Profiler.startPreciseCoverage',dict(callCount=True,detailed=True))
    def sample(stage):
        for script in client.send('Profiler.takePreciseCoverage')['result']:
            meta=scripts.get(script['scriptId'])
            if not meta:continue
            for fn in script['functions']:
                x=fn['ranges'][0]
                if x['count'] and (meta[0]!='index.html' or meta[1]>0):hits[(*meta,x['startOffset'],x['endOffset'])].add(stage)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    sample('boot')
    p.context.set_offline(True)
    p.reload()
    p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
    sample('offline')
    for stage in (8,13):
        p.evaluate("""async i=>{go('menu');document.querySelector('#practiceStage').value=i;await PracticeLibrary.start()}""",stage)
        assert p.evaluate('f0().missionStep')==stage
        sample('practice'+str(stage))
        for screen in 'flight cdu cockpit sim dispatch efb trainer mission io'.split():
            p.evaluate('k=>go(k)',screen)
            assert p.evaluate('UI.screen')==screen
            if screen=='cockpit':p.evaluate("FlightDeck.open('all')")
            sample(str(stage)+'/'+screen)
    assert not errors,errors
    client.send('Profiler.stopPreciseCoverage')
    b.close()
    server.shutdown()
def observed(r):return sorted(hits.get(key(r),()))
for name in ['render','newState','view','start','restore','ioView','readback']:
    print(name,[(r['location'],len(observed(r))) for r in rows if r['name']==name])
assert all(any(observed(r) for r in rows if r['name']==n) for n in ['render','ioView','missionView','cockpitView','cduView'])
assert not any(observed(r) for r in rows if r['file']=='sw.js' or r['name']=='readback')
with open('tests/evidence/functions172.tsv','w',encoding='utf8') as stream:
    w=csv.writer(stream,delimiter='\t',lineterminator='\n')
    w.writerow(['location','function','scope','surface','classification','parameters','direct references','member writes','observed scenarios'])
    for r in rows:
        status=','.join(observed(r)) or ('worker not profiled' if r['file']=='sw.js' else 'not observed')
        w.writerow([r['location'],r['name'],r['scope'],surface(r),category(r),','.join(r['params']) or '-',','.join(r['sources']) or '-',','.join(r['effects']) or '-',status])
print('total',len(rows),'hit',sum(bool(observed(r)) for r in rows),'worker',sum(r['file']=='sw.js' for r in rows))
print(Counter(map(category,rows)))
