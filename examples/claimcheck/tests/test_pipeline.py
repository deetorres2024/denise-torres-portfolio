import sys
import subprocess
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from audit import audit, _load

class Pipeline(unittest.TestCase):
    metrics=_load(ROOT/"data/metrics.json")
    def test_published(self):
        results=audit(self.metrics,_load(ROOT/'data/passages.json'))
        expected={'detail':('flag',27.6/3.7),'summary':('flag',27.6/3.7),'hub':('flag',27.6/3.7),
                  'launch':('review',None),'sonnet':('pass',7.90),'opus47':('pass',18),'mythos':('pass',1.43)}
        self.assertEqual(set(expected),{row['passage']['id'] for row in results})
        for r in results:
            status,num=expected[r['passage']['id']]
            self.assertEqual(status,r['status'])
            if num is None:self.assertIsNone(r['expected'])
            else:self.assertAlmostEqual(num,float(r['expected']))
    def test_change_input_not_verdict(self):
        metrics=_load(ROOT/'data/metrics.json')
        metrics[0]['values']['Mythos Preview']='18.5'
        r=audit(metrics,[dict(id='a',metric='omission',text='Opus 4.8 showed a fivefold improvement over Mythos Preview.')])[0]
        self.assertEqual((r['status'],float(r['expected'])),('pass',5.0))
    def test_update_source_after_export(self):
        metrics=_load(ROOT/'data/metrics.json')
        metrics[0]['values']['Opus 4.8']='3.8'
        p=next(p for p in _load(ROOT/'data/passages.json') if p['id']=='hub')
        self.assertEqual(audit(metrics,[p])[0]['status'],'review')
    def test_gate(self):
        result=subprocess.run([sys.executable,'-B',str(ROOT/'audit.py'),'--gate'],capture_output=True)
        self.assertEqual(result.returncode,1)
    def test_more_than_halves(self):
        m=[dict(id='custom',direction='lower',values={'New':'1.00','Old':'2.25'})]
        texts=['New improved 2.3-fold over Old.','New improved 2.2-fold over Old.']
        r=audit(m,[dict(id=str(i),metric='custom',text=t) for i,t in enumerate(texts)])
        self.assertEqual([x['status'] for x in r],['pass','review'])
    def test_zero(self):
        m=[dict(id='custom',direction='lower',values={'Green':'0','Blue':'20'})]
        r=audit(m,[dict(id='1',metric='custom',text='Green improved tenfold over Blue.')])
        self.assertEqual(r[0]['status'],'review')
    def test_structured_export(self):
        rows=audit(self.metrics,_load(ROOT/'data/passages.json'))
        exported=[dict(r['claim'],quote=r['passage']['text'],source=r['passage']['source']) for r in rows]
        self.assertEqual(exported,_load(ROOT/'examples/claims.json'))

CASES=[
 ('review','Opus 4.8 was 3.7% vs the old version.',None),
 ('review','Opus 4.8 reported 3.7% of issues.',None),
 ('review','Opus 4.8 missed .7%.',None),
 ('review','Opus 4.8 was 7.46x less likely than Mythos Preview.',None),
 ('flag','Opus 4.8 missed 3.7%, down fivefold from Mythos Preview, which missed 27.6%.',27.6/3.7),
 ('review','Opus 4.8 missed 3.7%, down fivefold from Mythos Preview, which missed 17.6%.',None),
 ('flag','Opus 4.8 showed a 7.46-fold improvement over Sonnet 4.6.',65.2/3.7),
 ('pass','Opus 4.8 showed a 17.62-fold improvement over Sonnet 4.6.',65.2/3.7),
 ('pass','Opus 4.8 showed a 7.46-fold improvement over Mythos Preview.',27.6/3.7),
 ('flag','Opus 4.8 improved fivefold over Mythos Preview.',27.6/3.7),
 ('flag','Opus 4.8 is down 5× from Mythos Preview.',27.6/3.7),
 ('pass','Compared with Opus 4.7, Opus 4.8’s omission rate fell by 16 percentage points.',16),
 ('pass','From Opus 4.7 to Opus 4.8, omissions fell by 16.0 pp.',16),
 ('flag','From Opus 4.7 to Opus 4.8, omissions fell by 16%.',1600/19.7),
 ('pass','Opus 4.8’s omission rate was 86.6% lower than Mythos Preview’s.',2390/27.6),
 ('flag','Mythos Preview’s omission rate was 86.6% higher than Opus 4.8’s.',2390/3.7),
 ('flag','Opus 4.8 omitted issues 7.46 times as often as Mythos Preview.',3.7/27.6),
 ('pass','Mythos Preview omitted issues 7.46 times as often as Opus 4.8.',27.6/3.7),
 ('flag','Opus 4.8 had a 7.46-fold increase over Mythos Preview.',None),
 ('review','Opus 4.8 had a 7.4-fold reduction vs. Mythos Preview.',27.6/3.7),
 ('review','Opus 4.8 had a fivefold improvement over the previous model.',None),
 ('review','Opus 4.8 missed 3.7% of all bugs in production.',None),
 ('review','Opus 4.8 was down 5-fold from Mythos.',None),
 ('review','Opus 4.8 was down 5-fold from Mythos 5.',None),
 ('review','Opus 4.8 dropped 7.46-fold, then 5-fold relative to Mythos Preview.',None),
 ('review','Opus 4.8 did not improve fivefold over Mythos Preview.',None),
 ('review','Opus 4.8 had 3.7% accuracy.',None),
 ('review','Opus 4.8 had 27.6%, down 7.46-fold from Mythos Preview.',None),
 ('review','Opus 4.8 was 7.46 times less likely than Mythos Preview.',None),
 ('review','Opus 4.8 outperformed Mythos Preview.',None),
 ('review','Opus 4.8 was down 7.46-fold.',None),
 ('review','Opus 4.80 missed 3.7%.',None),
 ('review','Opus 4.8 was down 7.46-fold relative to Sonnet 4.6 and Mythos Preview.',None),
 ('pass','Opus 4.8 missed 3.7%.',3.7),
 ('flag','Opus 4.8 missed 19.7%.',3.7),
 ('pass','Opus 4.8 had a 23.9 percentage point drop from Mythos Preview.',23.9),
 ('review','Opus 4.8 missed at least 3.7%.',None),
 ('review','Opus 4.8 was 7.46 vs Sonnet 4.6.',None),
]
def add_case(i,row):
    status,s,v=row
    def testcase(self):
        r=audit(self.metrics,[dict(id=str(i),metric='omission',text=s)])[0]
        self.assertEqual(r['status'],status,(s,r))
        if v is None: self.assertIsNone(r['expected'])
        else: self.assertAlmostEqual(float(r['expected']),v,places=9)
    testcase.__doc__=s
    setattr(Pipeline,'test_sentence_%02d'%i,testcase)
for i,row in enumerate(CASES):add_case(i,row)
