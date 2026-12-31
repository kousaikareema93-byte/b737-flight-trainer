"""Offline read-only replay of Android 105. No simulator state injected."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json
bundle,rec,*extra=map(Path,sys.argv[1:])
with ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler) as srv,sync_playwright() as pw:
 Thread(target=srv.serve_forever,daemon=True).start()
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=360,height=780))
 p.set_default_timeout(8000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 p.goto(f'http://127.0.0.1:{srv.server_port}/')
 p.locator('#shellStatus').filter(has_text='جاهزة').wait_for()
 p.context.set_offline(True);p.reload()
 p.locator("""[onclick="go('io')"]:visible""").first.tap()
 upload=p.locator('[onchange="importFile(this)"]')
 bad=json.loads(bundle.read_bytes())
 history=bad['flights'][bad['active']]['motion']['events']
 i=next(i for i,v in enumerate(history) if len(v)>=150)
 history[i]=history[i][:-1]+'!'
 upload.set_input_files(dict(name='negative.json',mimeType='application/json',buffer=json.dumps(bad).encode()))
 p.get_by_text('حالة حركة غير صالحة',exact=False).first.wait_for()
 print('Altered overlength diagnostic rejected')
 upload.set_input_files(bundle)
 p.get_by_text('تم دمج الرحلات',exact=False).first.wait_for()
 def export():
  with p.expect_download() as dl:p.locator('[onclick="exportAll()"]:visible').first.tap()
  return json.loads(dl.value.path().read_bytes())['flights']
 before=export()
 pick=p.locator('[onchange="FDR.replay(this)"]')
 pick.set_input_files(rec)
 pane=p.locator('#flightReplay')
 run=pane.locator('[data-run]')
 run.wait_for()
 assert run.locator('option').count()==2
 run.select_option('1')
 overlay=pane.locator('[data-compare]')
 overlay.select_option('0')
 assert 'Pink' in pane.locator('output').inner_text()
 assert len(pane.locator('path').nth(1).get_attribute('d'))>100
 overlay.select_option('')
 assert not pane.locator('path').nth(1).get_attribute('d')
 print('Elapsed comparison across sessions toggled on and off')
 analysis=pane.locator('[data-analysis]')
 analysis.locator('summary').tap()
 gates=analysis.locator('button')
 print('Final samples',gates.count(),gates.first.inner_text(),gates.last.inner_text())
 assert gates.count()==8 and '-515.88 fpm' in gates.last.inner_text()
 gates.nth(6).tap()
 assert 'CONTACT' not in pane.locator('output').inner_text()
 event=pane.locator('[data-event]')
 hit=event.locator('option').filter(has_text='CONTACT')
 event.select_option(hit.get_attribute('value'))
 out=pane.locator('output')
 print(out.inner_text())
 assert 'TD 515.88' in out.inner_text() and 'VS -515.88' in out.inner_text()
 for metric in ['pitch','fuel','vsFpm','flapAct','gs']:
  pane.locator('[data-channel]').select_option(metric)
  assert len(pane.locator('path').first.get_attribute('d'))>3000
 for metric in ['thrustN','dragN','flowL','flowR','n1L','n1R','pathDeg','vsFpm']:
  pane.locator('[data-channel]').select_option(metric)
  assert 'MIN' in pane.locator('[data-scale]').inner_text(),metric
 assert 'VS fpm -515.88' in out.inner_text()
 print('CONTACT graph and text agree, force, engine and path ranges available')
 if extra:
  upload2=pane.locator('[data-second]')
  upload2.set_input_files(extra[0])
  pane.locator('[data-notice]').filter(has_text='VAW477').wait_for()
  anchor=pane.locator('[data-anchor]')
  anchor.select_option('CONTACT')
  print(out.inner_text())
  summary=pane.locator('[data-energy]').text_content()
  print(summary)
  assert 'Recorded XTK 1.44 m' in summary and 'ΔIAS 0.34 kt' in summary
  assert 'ΔE -139.44' in summary or 'ΔE -139.45' in summary
  assert 'Pink · SIM CONTACT' in summary and 'ΔE -289.72' in summary
  assert 'Pink TD 314.91' in out.inner_text() and 'FLARE true' in out.inner_text()
  assert 'TD 515.88' in out.inner_text() and 'FLARE false' in out.inner_text()
  anchor.select_option('LIFTOFF')
  assert 'يلزم' in pane.locator('[data-scale]').inner_text()
  assert not pane.locator('path').nth(1).get_attribute('d')
  anchor.select_option('CONTACT')
  upload2.set_input_files(bundle)
  pane.locator('[data-notice]').filter(has_text='غير صالح').wait_for()
  assert 'Pink TD 314.91' in out.inner_text()
  overlay.select_option('')
 if len(extra)>=3:
  for path,distance,remaining in zip(extra[1:],['383.45','643.94'],['3877.46','3616.97']):
   upload2.set_input_files(path)
   pane.locator('[data-energy]').filter(has_text='path '+distance+' m').wait_for(state='attached')
   lines=pane.locator('[data-energy]').text_content().split('Pink · SIM CONTACT')[-1]
   print(lines)
   if 'rolloutDelta' in path.read_text():
    assert ('Wheel 57.58' if distance=='383.45' else 'Wheel 50.51') in lines
    assert 'Reverse 0' in lines and 'Spoilers ' in lines
   else:assert 'SIM Δspeed' not in lines
   assert 'SIM remaining '+remaining+' m' in lines
   assert 'Roll along axis '+distance+' m' in lines
   overlay.select_option('')
 if len(extra)==5:
  for path,seconds,free,rev in zip(extra[3:],['27.2','25.9'],['0','8.9'],['0','33.12']):
   upload2.set_input_files(path)
   pane.locator('[data-energy]').filter(has_text='SIM AUTOBRAKE '+seconds+' s').wait_for(state='attached')
   lines=pane.locator('[data-energy]').text_content().split('Pink · SIM CONTACT')[-1]
   print(lines)
   assert 'zero wheel demand '+free+' s' in lines and 'Reverse '+rev+' ·' in lines
   for metric in ['wheel','autoActive','reverseDecel']:
    pane.locator('[data-channel]').select_option(metric)
    assert 'MIN' in pane.locator('[data-scale]').inner_text()
   overlay.select_option('')
 pane.locator('[data-back]').tap()
 pane.locator('[data-next]').tap()
 assert 'TD 515.88' in out.inner_text()
 play=pane.locator('[data-play]')
 play.tap()
 p.wait_for_timeout(400)
 play.tap()
 assert 'TD 515.88' not in out.inner_text()
 pick.set_input_files(bundle)
 pane.filter(has_text='تعذّر').wait_for()
 assert before==export() and len(before)>=6 and not errors,errors
 print('offline, two sessions, CONTACT, 5 charts, step, play, pause, wrong file rejected, flights identical',len(before))
 b.close()
