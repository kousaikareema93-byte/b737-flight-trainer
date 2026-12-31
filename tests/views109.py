"""Offline mobile UI checks after authentic import or independent retry."""
def check(p):
 panel=p.locator('#runway109')
 panel.locator('button').first.tap()
 for w,h in [(320,680),(390,800),(412,820),(780,360)]:
  p.set_viewport_size(dict(width=w,height=h))
  for mode in ['SIDE','FWD','TOP']:
   key=panel.get_by_text(mode,exact=True)
   key.tap()
   assert key.get_attribute('aria-pressed')=='true'
   assert panel.locator('svg path').count()
   if mode=="FWD":
    assert panel.locator("svg circle").count()>4
    if "LANDING VIEW" in panel.inner_text():assert panel.locator("[data-sim-papi]").count()==1
  assert "MSL · SIM RWY +" in panel.inner_text()
  if "TAKEOFF VIEW · SIM 12L" in panel.inner_text():
   assert "ALT 11 MSL · SIM RWY +0" in panel.inner_text()
   panel.locator("summary").tap()
   assert "APT 62 ft MSL · RWY 11 ft MSL" in panel.inner_text()
   panel.locator("summary").tap()
  for control in [".rwGear button","[onclick*=\"Sim.start\"]","[data-axis=rudder]",".deckSwitch[onclick*=\"'CMD'\"]",".deckSwitch[onclick*=\"'A/T'\"]"]:
   box=p.locator("#controls.fly109 "+control).first.bounding_box()
   print("position",w,control,round(box["y"]+box["height"]),flush=True)
   assert 0<=box["y"] and box["y"]+box["height"]<=h
  print("DATUM", panel.inner_text().split("IAS ")[-1][:174].replace("\n"," "),p.locator("#rwLive svg").first.bounding_box(),flush=True)
  print(w,h,panel.inner_text()[:140].replace('\n',' '),flush=True)
  for query in ['[data-yoke]','[data-axis=both]','[data-axis=toes]']:
   box=p.locator('#controls '+query).first.bounding_box()
   assert 0<=box['x'] and box['x']+box['width']<=w+1 and box['y']+box['height']<=h,(query,box)
 panel.get_by_text('FWD',exact=True).tap()
 clock=p.locator('.axisDeck [onclick="Sim.start()"]')
 clock.tap()
 clock.filter(has_text='PAUSE').wait_for()
 assert p.locator('#controls.fly109').count()==1
 edge=panel.locator('svg circle').first
 before=edge.get_attribute('transform')
 p.wait_for_function("t=>document.querySelector('#rwLive svg circle')?.getAttribute('transform')!==t",arg=before,timeout=3000)
 assert before!=edge.get_attribute('transform')
 panel.get_by_text('SIDE',exact=True).tap()
 clock.tap()
 assert p.locator('#controls.fly109').count()==1
 assert panel.get_by_text('SIDE',exact=True).get_attribute('aria-pressed')=='true'
 print('RUN edge movement, live SIDE switch and PAUSE retained focus')
 panel.locator('button').first.tap()
 p.set_viewport_size(dict(width=360,height=780))
