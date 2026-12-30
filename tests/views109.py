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
  print(w,h,panel.inner_text()[:140].replace('\n',' '),flush=True)
  for query in ['[data-yoke]','[data-axis=both]','[data-axis=toes]']:
   box=p.locator('#controls '+query).first.bounding_box()
   assert 0<=box['x'] and box['x']+box['width']<=w+1 and box['y']+box['height']<=h,(query,box)
 panel.locator('button').first.tap()
 p.set_viewport_size(dict(width=360,height=780))
