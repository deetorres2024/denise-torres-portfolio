#!/usr/bin/env python3
"""Extract one numerical assertion per line and independently check each calculation."""
import argparse
import json
import math
from pathlib import Path
import subprocess
from verify import _load, _index, _check, _identifier

HERE=Path(__file__).resolve().parent

def audit(metrics, passages):
    index=_index(metrics)
    if (not isinstance(passages,list) or not passages or
        len({_identifier(p,'passage') for p in passages})!=len(passages)):
        raise ValueError("Provide an array of passages with unique ids")
    if any(p.get('metric') not in index or not isinstance(p.get('text'),str) for p in passages):
        raise ValueError("Each passage needs text and an existing metric id")
    run=subprocess.run(['node',str(HERE/'check.js')],input=json.dumps(dict(metrics=metrics,passages=passages)),
                       capture_output=True,text=True,encoding="utf-8")
    if run.returncode: raise ValueError(run.stderr)
    rows=json.loads(run.stdout)
    if len(rows)!=len(passages): raise RuntimeError('Extraction count mismatch')
    output=[]
    for p,r in zip(passages,rows):
        c=r['claim']
        py=_check(index,c)
        if (py['id']!=p['id'] or r['status']!=py['status'] or
          (py['expected'] is None)!=(r['expected'] is None) or
          (r['expected'] is not None and not math.isclose(float(py['expected']),r['expected'],rel_tol=1e-11,abs_tol=1e-12))):
            raise RuntimeError("Checker disagreement for "+p['id']+". Review before using.")
        m=next(m for m in metrics if m['id']==p['metric'])
        output.append(dict(passage=p,claim=c,status=py['status'],reason=r['reason'],
                           expected=py['expected'],formula=r['formula'],rounding_bounds=[r['low'],r['high']],
                           source=m.get('source'),values={k:m['values'][k] for k in [c.get('target'),c.get('baseline')] if k in m['values']}))
    return output

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('file',nargs='?',type=Path,help='UTF-8 text, one claim per line. Default is the published sample.')
    a.add_argument('--data',type=Path,default=HERE/'data/metrics.json',help='Reference metrics JSON file')
    a.add_argument('--metric',default='omission',help='One metric for all lines in a text file')
    a.add_argument('--gate',action='store_true',help='Exit 1 if a claim fails or needs review')
    a.add_argument('--json',action='store_true',help='Print a complete JSON audit')
    a.add_argument('--claims',action='store_true',help='Print extracted claims for verify.py')
    opts=a.parse_args()
    try:
        metrics=_load(opts.data)
        passages=([dict(id=str(i+1),metric=opts.metric,text=t,source=opts.file.name+' · line '+str(i+1))
                   for i,t in enumerate(opts.file.read_text(encoding='utf-8-sig').splitlines()) if t.strip()]
                   if opts.file else _load(HERE/'data/passages.json'))
        rows=audit(metrics,passages)
    except (ValueError,RuntimeError,OSError) as e: a.error(str(e))
    if opts.claims: print(json.dumps([dict(r['claim'],quote=r['passage']['text'],source=r['passage']['source']) for r in rows],indent=2,ensure_ascii=False))
    elif opts.json: print(json.dumps(rows,indent=2,ensure_ascii=False))
    else:
        for r in rows:
            c=r['claim']; p=r['passage']
            print(f"{r['status'].upper():6}  {p['source']}  |  {p['text']}")
            if r['expected'] is not None:
                unit={'points':' pp','rate':'%','relative':'%','fold':'×','ratio':'×'}[c['kind']]
                print(f"        Claim {c['amount']}{unit}   ·   {r['formula']} = {float(r['expected']):.8g}{unit}")
            print("        "+r['reason'])
        print('   '.join(str(sum(r['status']==s for r in rows))+' '+s for s in ['flag','review','pass']))
    return int(opts.gate and any(r['status']!='pass' for r in rows))
if __name__=='__main__': raise SystemExit(main())
