// Related wording is a lead for editorial review. It does not prove that two
// sentences discuss the same comparison, direction, population or baseline.
const words = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const number = '(?:\\d+(?:\\.\\d+)?|' + words.join('|') + ')';
const fold = '\\s*-?\\s*(?:fold|[x×]|times)';
const percent = '\\s*(?:%|per\\s*cent)';
const less = '(?:reduction|decrease|drop|decline|lower|less|fewer|smaller)';
const more = '(?:increase|growth|rise|higher|more|greater|larger)';
const factorInput = new RegExp('^(' + number + ')' + fold + '(?: (?:' + less + '|' + more + ')(?: likely)?)?$', 'i');
const factorOf = new RegExp('^factor of (' + number + ')$', 'i');
const percentInput = new RegExp('^(' + number + ')' + percent + '(?: (' + less + '|' + more + '))?$', 'i');
const normalize = s => s.normalize('NFKC').replace(/[\u00ad\u200b\ufeff]/g, '').replace(/[‐‑‒–—−]/g, '-').replace(/\s+/g, ' ').trim();
const literal = s => s.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
const value = s => Number.isNaN(+s) ? words.indexOf(s.toLowerCase()) : +s;

function forms(n) {
  const str = String(+n.toFixed(8));
  const digits = literal(str) + (str.includes('.') ? '0*' : '(?:\\.0+)?');
  return words[n] ? '(?:' + digits + '|' + words[n] + ')' : digits;
}

function patterns(terms, related) {
  const rules = new Map();
  function add(pattern, kind) {
    // A search for 5× must not find 15× or 2.5×.
    const bounded = '(?<![\\p{L}\\p{N}_])(?<!\\d[.,])(?:' + pattern + ')(?![\\p{L}\\p{N}_]|\\.\\d)';
    if (!rules.has(bounded)) rules.set(bounded, {regex: new RegExp(bounded, 'giu'), kind});
  }
  for (const term of terms) add(literal(term), 'Exact wording');
  if (related) for (const term of terms) {
    const ratio = term.match(factorInput) || term.match(factorOf);
    const rate = term.match(percentInput);
    if (ratio) {
      const n = value(ratio[1]);
      if (!Number.isFinite(n)) continue;
      add(forms(n) + fold + '|factor of ' + forms(n), 'Factor wording');
      if (n <= 1) continue;
      // Direction and meaning need a human check. A raw percentage
      // on its own is not evidence of a change.
      const drop = forms(100 - 100 / n) + percent;
      const gain = forms((n - 1) * 100) + percent;
      add(drop + '[- ]' + less + '|(?:down|fell|dropped|reduced|decreased|declined) (?:by )?' + drop, 'Related percentage');
      add(gain + '[- ]' + more + '|(?:up|rose|grew|increased) (?:by )?' + gain, 'Related percentage');
    } else if (rate) {
      const n = value(rate[1]);
      if (!Number.isFinite(n)) continue;
      add(forms(n) + percent, 'Percentage wording');
      if (rate[2]) {
        const lower = new RegExp('^' + less + '$', 'i').test(rate[2]);
        const f = lower ? 100 / (100 - n) : 1 + n / 100;
        if (Number.isFinite(f) && f > 1) add(forms(f) + fold + '|factor of ' + forms(f), 'Related factor');
      }
    }
  }
  return [...rules.values()];
}

/** Search PDF page text or pasted text. Page numbers are supplied by the caller. */
export function findMentions(pages, {terms = 'fivefold', related = true, context = ''} = {}) {
  const list = [...new Set(terms.split(/[,\n]/).map(normalize).filter(Boolean))];
  if (!list.length) return [];
  const rules = patterns(list, related);
  const nearby = normalize(context).toLowerCase();
  const matches = [];
  for (const {page, text} of pages) {
    const line = normalize(text);
    const hits = [];
    for (const {regex, kind} of rules) {
      for (const m of line.matchAll(regex)) {
        hits.push({start:m.index, end:m.index + m[0].length, kind, hit:m[0]});
      }
    }
    // Prefer the longer expression at the same offset. Sort is stable, so
    // an explicit term wins ties with an automatically generated variant.
    hits.sort((a,b) => a.start - b.start || b.end - a.end);
    let previousEnd = 0;
    for (const {start, end, kind, hit} of hits) {
      if (start < previousEnd) continue;
      let from = Math.max(0, start - 170);
      let to = Math.min(line.length, end + 170);
      if (nearby && !line.slice(from, to).toLowerCase().includes(nearby)) continue;
      // Show complete words near the edges of the passage.
      while (from > start - 195 && from > 0 && line[from - 1] !== ' ') from--;
      while (to < end + 195 && to < line.length && line[to] !== ' ') to++;
      const clip = line.slice(from, to);
      const excerpt = (from ? '…' : '') + clip + (to < line.length ? '…' : '');
      matches.push({page, excerpt, hit, kind});
      previousEnd = end;
    }
  }
  return matches.sort((a,b) => a.page - b.page);
}
