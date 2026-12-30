"""Compare rejoin101.py CHECK_CDU=1 APP_SIM=1 stdout with measured contact."""
from pathlib import Path
import re,sys
s=Path(sys.argv[1]).read_text()
old=Path(__file__).with_name('evidence').joinpath('cdu103.txt').read_text()
def prediction(log):
    p,=re.findall(r'^PROG .*TO SIM BASE FUEL KG 5380 DEST OEJN TO GO NM 64\.0 GS KT 204 LAND KG (\d+)',log,re.M)
    return int(p)
assert 'SIM ILS capture LOC G/S' in s
assert 'Complete Re23e57e2-a435-4ec4-8806-57ca118dbd61' in s
measured=float(re.search(r"\('contactFuel', ([0-9.]+)\)",s)[1])
a,b=prediction(old),prediction(s)
print('Paused landing estimate kg, old',a,'new',b,'contact',round(measured,2))
print('Signed forecast error kg, old',round(a-measured,2),'new',round(b-measured,2))
assert abs(b-measured)<abs(a-measured)
