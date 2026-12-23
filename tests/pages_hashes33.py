"""Compare Pages assets with the checkout over HTTP outside service worker control."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from hashlib import sha256
from subprocess import check_output
from sys import exit

base='https://kousaikareema93-byte.github.io/b737-flight-trainer/'
assets=sorted(f for f in Path('.').iterdir() if f.suffix in {'.html','.css','.js','.webmanifest','.png'})
def compare(f):
    url=base+f.name+('' if f.name=='sw.js' else '?build=v32.33')
    blob=check_output(['curl','--retry','2','--max-time','45','-fsSL',url])
    digest=sha256(blob).hexdigest()
    return f.name,digest,digest==sha256(f.read_bytes()).hexdigest()
with ThreadPoolExecutor(4) as pool:
    results=list(pool.map(compare,assets))
for row in results:print(*row)
print('Direct HTTP matches',sum(match for _,_,match in results),'/',len(results))
exit(int(any(not match for _,_,match in results)))
