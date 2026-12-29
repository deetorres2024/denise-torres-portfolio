import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findMentions} from '../../../public/claimcheck-lab/scan.mjs';

const scan = (text, terms = 'fivefold', options = {}) =>
  findMentions([{page:3, text}], {terms, ...options});
const hits = (...args) => scan(...args).map(({hit}) => hit);

test('numeric and written factors, PDF hyphens and line wraps', () => {
  assert.deepEqual(hits('FIVEFOLD, five‑fold, 5- fold, 5x, 5 ×, 5.00×, five\ntimes less likely and a factor of 5.'),
    ['FIVEFOLD','five-fold','5- fold','5x','5 ×','5.00×','five times','factor of 5']);
});

test('candidate percentages include the direction of change', () => {
  const text = '80% success, an 80% reduction, reduced by 80 percent, 80% increase, 400% rise, 400% drop.';
  assert.deepEqual(hits(text, '5×'), ['80% reduction','reduced by 80 percent','400% rise']);
  assert.deepEqual(hits('Down fivefold', '80% reduction'), ['fivefold']);
  assert.deepEqual(hits('Down 5-fold', 'five times less likely'), ['5-fold']);
  assert.deepEqual(hits('Down 5-fold', 'factor of 5'), ['5-fold']);
});

test('numbers do not match inside longer numbers, words or unrelated measures', () => {
  assert.deepEqual(hits('15×, 2.5x, 5.3x, 25 times, 7.5-fold, 5x5, 5 folders, fifteenfold, 5 timespan.'), []);
  assert.deepEqual(hits('31.7%, 1.7%, and 1.70 percent, also 1.7 percentage points.', '1.7%'), ['1.7%', '1.70 percent']);
});

test('decimal factors preserve precision and terms are literal', () => {
  assert.deepEqual(hits('17.46×, 7.46-fold and 7.460 x', '7.46×'), ['7.46-fold', '7.460 x']);
  assert.deepEqual(hits('[A.*] compares Opus 4x8 and Opus 4.8.', '[A.*], Opus 4.8'), ['[A.*]', 'Opus 4.8']);
});

test('related forms can be disabled', () => {
  assert.deepEqual(hits('Fivefold reduction, 5-fold, 5 times', 'fivefold', {related:false}), ['Fivefold']);
  assert.deepEqual(hits('fivefold', '  ,\n'), []);
});

test('overlapping search terms produce one result per mention', () => {
  const found = scan('The 5-fold drop occurred twice. There was a second 5-fold drop.', 'fivefold\n5-fold,5-fold drop');
  assert.deepEqual(found.map(m=>[m.hit,m.kind]), [['5-fold drop','Exact wording'],['5-fold drop','Exact wording']]);
});

test('nearby context narrows results, even with broken text and out-of-order input', () => {
  const pages = [
    {page:125, text:'A 5-fold drop from the initial test.'},
    {page:42, text:'A factor of 5 was expected. ' + 'Separate topic. '.repeat(20) + 'The initial test.'},
    {page:85, text:'Initial\ntest. Down five-fold.'},
  ];
  assert.deepEqual(findMentions(pages, {context:'initial test'}).map(m=>m.page), [85,125]);
  assert.deepEqual(findMentions(pages).map(m=>m.page), [42,85,125]);
  for (const {excerpt,hit} of findMentions(pages)) assert.ok(excerpt.includes(hit));
});
