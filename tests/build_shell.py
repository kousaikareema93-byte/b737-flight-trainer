"""Run with vNN.N after final asset edits, before testing and publishing."""
import base64, hashlib, json, re, sys
from pathlib import Path
version=sys.argv[1]
assert re.fullmatch(r'v\d+(\.\d+)+',version)
def digest(name):
    return base64.b64encode(hashlib.sha256(Path(name).read_bytes()).digest()).decode()
html=Path('index.html')
s=re.sub(r'const APP_BUILD="[^"]+"',f'const APP_BUILD="{version}"',html.read_text())
def reference(m):
    name=m[2]
    return f'{m[1]}="./{name}?build={version}" integrity="sha256-{digest(name)}"'
s=re.sub(r'(src|href)="\./([\w-]+\.(?:js|css))(?:\?build=[^"]*)?"(?: integrity="[^"]+")?',reference,s)
html.write_text(s)
worker=Path('sw.js')
files={p.name:digest(p) for p in sorted(Path('.').iterdir()) if p.suffix in {'.html','.css','.js','.png','.webmanifest'} and p!=worker}
worker.write_text(f"const BUILD='{version}', hashes="+json.dumps(files,indent=1)+";\n"+'// Shell runtime'+worker.read_text().split('// Shell runtime')[-1])
