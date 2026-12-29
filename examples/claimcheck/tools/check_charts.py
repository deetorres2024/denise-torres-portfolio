"""Optional source integrity check for the two published omission charts.

Requires PyMuPDF and the tesseract executable with English data. Reads local files
only. A different page layout, OCR ambiguity or disagreement stops this step.
"""
import csv, io, json, re, subprocess, sys
from pathlib import Path
import fitz

def read_plot(path, page, caption):
    with fitz.open(path) as doc:
        p=doc[page-1]
        if caption not in p.get_text(): raise ValueError('Figure moved: '+caption)
        charts=[i for i in p.get_image_info(xrefs=True) if i['width']==2000 and i['height']==1200]
        if len(charts)!=1: raise ValueError('Check the chart layout manually')
        pix=fitz.Pixmap(doc,charts[0]['xref'])
        img=fitz.Pixmap(pix,3200,1920,None).tobytes()
    # Sparse mode reads chart values best. Dense mode retains single-digit model versions.
    def ocr(mode):
        out=subprocess.run(['tesseract','stdin','stdout','-l','eng','--psm',mode,'tsv'],
                           input=img,check=True,capture_output=True).stdout.decode()
        return [((int(r['left'])+int(r['width'])/2)/1.6,int(r['top'])/1.6,r['text'].strip())
                for r in csv.DictReader(io.StringIO(out),delimiter='\t') if r.get('text')]
    items=ocr('11')
    labels=ocr('6')
    bars={}
    for x,y,t in items:
        if y>1040 or not re.fullmatch(r'\d+\.\d+%',t): continue
        label=[s for a,b,s in sorted(labels,key=lambda e:e[1]) if b>1050 and abs(x-a)<70]
        if len(label)!=2: raise ValueError('Ambiguous column label: '+str(label))
        name=' '.join(label)
        if name in bars: raise ValueError('Duplicate bar label')
        bars[name]=t[:-1]
    return bars

def main(folder):
    first=read_plot(folder/'opus48.pdf',126,'6.3.6.2.A')
    second=read_plot(folder/'fable.pdf',155,'6.3.5.2.A')
    if len(first)!=6 or len(second)!=7: raise ValueError('Unexpected number of bars. Review manually.')
    metrics=json.loads((Path(__file__).resolve().parents[1]/'data/metrics.json').read_text())
    expected=next(m['values'] for m in metrics if m['id']=='omission')
    if first!=expected: raise ValueError('Opus chart differs from saved evidence: '+repr(first))
    keys=set(first)&set(second)
    if len(keys)!=5 or any(first[k]!=second[k] for k in keys): raise ValueError('Recheck shared bars.')
    print(json.dumps(dict(opus48=first, fable=second, shared=sorted(keys)),indent=2))
if __name__=='__main__': main(Path(sys.argv[1]))
