"""Guided simulator circuit. UI actions only, no state injection."""
def configure(page,click,advance):
    for label,value in [('F15 OUT','15'),('GEAR UP','UP'),('F5','5'),('F15 IN','15'),('GEAR DOWN','DOWN'),('F25','25'),('FINAL',None)]:
        def prompt():
            text=page.locator('[data-ga-step]').first.inner_text()
            print(text)
            return text
        line=prompt()
        if label=='F5' and 'ACCEL' in line:
            advance(16)
            line=prompt()
        if label=='FINAL':
            value='40' if 'F40' in line else '30'
            label='F'+value
        assert label in line,line
        if value.isdigit():page.locator('.axisDeck select').select_option(value)
        else:click("Crew.selectGear('"+value+"')")
        advance(256 if value=='5' else 16)
    assert not page.locator('[data-ga-step]').count()
