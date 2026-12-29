"""Build the standalone HTML, after running both verifiers on the published data."""
from pathlib import Path
import json,sys
from audit import audit, _load
base=Path(__file__).resolve().parent
def build(dest):
    bundle={k:_load(base/'data'/(k+'.json')) for k in ['metrics','passages','charts']}
    audit(bundle['metrics'],bundle['passages'])
    html=(base/'viewer.html').read_text(encoding='utf-8')
    template=html.replace('/*__CHECK__*/',(base/'check.js').read_text(encoding='utf-8'))
    text=json.dumps(bundle,ensure_ascii=False).replace('<','\\u003c')
    dest.write_text(template.replace('/*__DATA__*/null',text),encoding='utf-8')
if __name__=='__main__':
    build(Path(sys.argv[1] if len(sys.argv)>1 else 'ClaimCheck.html'))
