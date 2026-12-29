import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRates, rateColumns, readFile } from '../../../public/claimcheck-lab/import.mjs';

test('model versions stay in the label and percentage precision is preserved', () => {
  const input = 'Model,Rate\nMythos Preview,27.60%\nOpus 4.8,3.7\nBeta,.55%';
  assert.deepEqual(parseRates(input), [
    {label:'Mythos Preview',value:'27.60'},
    {label:'Opus 4.8',value:'3.7'},
    {label:'Beta',value:'0.55'}
  ]);
  assert.deepEqual(rateColumns(input), ['Rate']);
});

test('quoted CSV, zero rates, and empty cells retain column alignment', () => {
  const input = 'Label,First,Second\r\n"Baseline, 2026",,0.0%\r\n"Test ""A""",19%,100%';
  assert.deepEqual(rateColumns(input), ['First','Second']);
  assert.deepEqual(parseRates(input), [{label:'Test "A"', value:'19'}]);
  assert.deepEqual(parseRates(input, 1), [{label:'Baseline, 2026',value:'0.0'}, {label:'Test "A"', value:'100'}]);
});

test('confidence interval margins do not become extra metrics', () => {
  const text = 'Opus 4.7\t99.11% (± 0.22%)\t0.05% (± 0.06%)\t82% (± 11%)\nMythos Preview 99.58% 0.12% 94%';
  assert.deepEqual(rateColumns(text), ['Column 1','Column 2','Column 3']);
  assert.deepEqual(parseRates(text,2), [{label:'Opus 4.7',value:'82'}, {label:'Mythos Preview',value:'94'}]);
});

test('whitespace and Markdown table rows are understood', () => {
  assert.deepEqual(parseRates('Alpha: 20 percent\nBeta = 5 %\nOpus 4.8 3.7%').map(r => r.value), ['20','5','3.7']);
  const table = '| Model | Low | High |\n| :--- | ---: | ---: |\n| **One** | 2 | 9 |';
  assert.deepEqual(rateColumns(table), ['Low','High']);
  assert.deepEqual(parseRates(table,1), [{label:'One',value:'9'}]);
});

test('invalid values, headings, and isolated model names do not invent rates', () => {
  assert.deepEqual(parseRates('Label,Rate\nA,-20%\nB,NaN\nC,104\nD,Infinity\nOpus 4.8\nThe rate was 20% in June.'), []);
  assert.deepEqual(parseRates('A,10%\nA,20%').map(r=>r.value), ['10','20']);
});

test('text files preserve physical page breaks and normalize line endings', async () => {
  const file = new File(['First\r\nline\fSecond'],'draft.txt',{type:'text/plain'});
  assert.deepEqual(await readFile(file), [{page:1,text:'First\nline'},{page:2,text:'Second'}]);
  await assert.rejects(readFile(new File(['123'],'book.bin')), /Choose/);
});
