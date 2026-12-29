import {test} from 'node:test';
import assert from 'node:assert/strict';
import engine from '../check.js';
import {evaluate, measures, termFor, validate} from '../../../public/claimcheck-lab/review.mjs';

const table = {
  metric: 'Omission rate',
  source: 'Opus 4.8 system card',
  page: '126',
  figure: '6.3.6.2.A',
  target: 'Opus 4.8',
  baseline: 'Mythos Preview',
  better: 'lower',
  rates: [
    {label:'Opus 4.7', value:'19.7'},
    {label:'Mythos Preview', value:'27.6'},
    {label:'Opus 4.8', value:'3.7'}
  ],
  summary: '',
  notes: ''
};
const run = (summary, options = {}) => evaluate({...table, ...options, summary}, engine);
const statuses = result => result.verdicts.map(v => v.status);

test('each comparison uses its named baseline and keeps the source location', () => {
  const result = run('Opus 4.8 improved fivefold over Mythos Preview. Opus 4.8 improved 5.32-fold over Opus 4.7.');
  assert.deepEqual(statuses(result), ['flag', 'pass']);
  assert.equal(termFor(result.verdicts[0]), '5×');
  const first = result.rows.find(r => r.baseline === 'Mythos Preview');
  assert.deepEqual(measures(first), ['7.46×', '-86.59%', '-23.9 pp']);
  assert.equal(first.status, 'Discrepancy');
  assert.equal(first.page, table.page);
  assert.equal(first.source, table.source);
  assert.equal(first.figure, table.figure);
  const alternate = result.rows.find(r => r.baseline === 'Opus 4.7');
  assert.equal(alternate.status, 'Match');
  assert.equal(measures(alternate)[0], '5.32×');
});

test('percentage changes and percentage points are separate checks', () => {
  const result = run('Compared with Mythos Preview, Opus 4.8 fell 23.9 percentage points.\nOpus 4.8 fell by 23.9% from Mythos Preview.\nOpus 4.8 fell by 86.59% from Mythos Preview.');
  assert.deepEqual(statuses(result), ['pass','flag','pass']);
  assert.deepEqual(result.verdicts.map(termFor), ['23.9 percentage points', '23.9%', '86.59%']);
  assert.equal(result.rows.find(r => r.baseline === table.baseline).status, 'Discrepancy');
});

test('a focus without a summary yields reference rows, including equal rates', () => {
  const rates = [{label:'Alpha',value:'20.0'},{label:'Beta',value:'20.0'},{label:'Gamma',value:'30.0'}];
  const r = run('', {rates, target:'Beta', baseline:''});
  assert.deepEqual(r.verdicts, []);
  assert.equal(r.rows.length, 2);
  assert.ok(r.rows.every(row => row.status === 'Reference only' && row.target === 'Beta'));
  assert.deepEqual(measures(r.rows.find(row => row.baseline === 'Alpha')), ['1×','0%','0 pp']);
  assert.equal(r.rows.find(row => row.baseline === 'Alpha').targetRate, '20.0');
});

test('a lone input rate supports a direct claim without a comparison', () => {
  const single = {rates:[table.rates[2]], baseline:''};
  for (const text of ['Opus 4.8 had a 3.7% omission rate.', '3.7%']) {
    const result = run(text, single);
    assert.deepEqual(statuses(result), ['pass']);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].baseline, '');
    assert.deepEqual(measures(result.rows[0]), ['—','—','—']);
  }
  assert.deepEqual(statuses(run('Opus 4.8 improved fivefold.', single)), ['review']);
});

test('repeated statements produce one rate row and preserve contradictory evidence', () => {
  const r = run('Opus 4.8 omissions were 3.7%. Opus 4.8 omissions were 3.7%. Opus 4.8 omissions were 9%.');
  assert.deepEqual(statuses(r), ['pass','pass','flag']);
  const direct = r.rows.filter(row => !row.baseline && row.target === table.target);
  assert.equal(direct.length, 1);
  assert.equal(direct[0].status, 'Discrepancy');
  assert.match(direct[0].notes, /3\.7%/);
  assert.match(direct[0].notes, /9%/);
});

test('reversing the focus changes direction and denominator', () => {
  const result = run('The rate rose by 23.9 percentage points.', {target:'Mythos Preview', baseline:'Opus 4.8'});
  assert.deepEqual(statuses(result), ['pass']);
  const row = result.rows.find(r => r.baseline === 'Opus 4.8');
  assert.equal(row.target, 'Mythos Preview');
  assert.equal(row.baseRate, '3.7');
  assert.equal(measures(row)[1], '+645.95%');
  assert.equal(measures(row)[2], '+23.9 pp');
});

test('an absent baseline or an ambiguous multiplier needs review', () => {
  assert.deepEqual(statuses(run('Opus 4.8 improved fivefold.', {baseline:''})), ['review']);
  for (const text of [
    'Opus 4.8 was five times less likely to miss an issue than Mythos Preview.',
    'Opus 4.8 improved almost fivefold over Mythos Preview.',
    'Opus 4.8 fell by 23.9 percentage points over Mythos Preview and 16.0 percentage points over Opus 4.7.',
    'Opus 4.8 improved fivefold over the previous model.'
  ]) assert.deepEqual(statuses(run(text)), ['review'], text);
});

test('unassigned numerical statements remain visible next to a matching claim', () => {
  const result = run('Opus 4.8 improved 7.46-fold over Mythos Preview. It nearly halved.');
  assert.deepEqual(statuses(result), ['pass','review']);
  const row = result.rows.find(r => r.baseline === table.baseline);
  assert.equal(row.status, 'Needs review');
  assert.match(row.notes, /nearly halved/);
});

test('invalid rates, duplicate labels, and unrecognized selections are rejected', () => {
  for (const invalid of [
    {target:'Missing'}, {baseline:table.target}, {baseline:'Missing'}, {rates:[]},
    {rates:[...table.rates,{label:'opus 4.8',value:'3.7'}]},
    {rates:[...table.rates,{label:'Extra',value:'100.01'}]},
    {rates:[...table.rates,{label:'Extra',value:'-0.1'}]}
  ]) assert.throws(() => validate({...table, ...invalid}));
});

test('undefined ratios never render as infinite percentages', () => {
  const zero = {target:'New', baseline:'Old', rates:[{label:'Old',value:'0'},{label:'New',value:'20'}]};
  const result = run('New rose by 20% from Old.', zero);
  assert.deepEqual(statuses(result), ['review']);
  assert.equal(measures(result.rows[0])[1], '—');
});

test('the opening demonstration checks the printed comparison without a default baseline', () => {
  const demo = {metric:'Code summary omissions', baseline:''};
  const r = run('Opus 4.8 showed a fivefold improvement over Mythos Preview.', demo);
  assert.deepEqual(statuses(r), ['flag']);
  assert.equal(r.verdicts[0].expected.toFixed(2), '7.46');
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows.find(x=>x.baseline==='Opus 4.7').status, 'Reference only');
  assert.deepEqual(statuses(run('Opus 4.8 showed a 7.46-fold improvement over Mythos Preview.', demo)), ['pass']);
});

test('an abbreviation before a model name does not end a sentence', () => {
  const r = run('Opus 4.8 showed a 5.32-fold improvement vs. Opus 4.7. It doubled.');
  assert.deepEqual(statuses(r), ['pass', 'review']);
  assert.equal(r.verdicts[0].claim.baseline, 'Opus 4.7');
});

test('unrecognized labels never inherit a known comparison', () => {
  for (const text of [
    'Opus 4.8 improved 7.46-fold over Sonnet.',
    'Opus 4.8 improved 7.46-fold against Beta.',
    'Delta improved 7.46-fold over Mythos Preview.',
    'Compared with Mythos Preview, Delta improved 7.46-fold.',
    'Delta improved 7.46-fold.',
    'The rate fell by 86.59% from the previous year.'
  ]) assert.deepEqual(statuses(run(text)), ['review'], text);
});

test('only a clear baseline marker supplies the missing focus', () => {
  const r = run('Omissions dropped fivefold from Mythos Preview.', {baseline:''});
  assert.deepEqual(statuses(r), ['flag']);
  assert.equal(r.verdicts[0].claim.target, table.target);
  assert.deepEqual(statuses(run('Opus 4.7 improved 5.32-fold.', {baseline:''})), ['review']);
});

test('starting rates, ending rates, and unrelated metrics are not endorsed as matches', () => {
  for (const text of [
    'The rate fell from 86.59%.',
    'Opus 4.8 fell to 86.59%.',
    'Opus 4.8 disclosed issues 3.7% of the time.',
    'Opus 4.8 scored 3.7% on accuracy.'
  ]) assert.deepEqual(statuses(run(text)), ['review'], text);
  assert.deepEqual(statuses(run('Opus 4.8 improved by 86.59%.')), ['pass']);
  assert.deepEqual(statuses(run('Opus 4.8 omissions fell from 27.6% to 3.7%, a 7.46-fold decline.')), ['pass']);
});
