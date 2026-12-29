// Run the same arithmetic as the command-line checker. Preserve the printed
// decimal places and never silently infer a missing baseline from row order.
export function validate(t) {
  if (!t.metric.trim()) throw Error('Name the metric you’re checking.');
  if (!['lower','higher'].includes(t.better)) throw Error('Choose a direction for the metric.');
  if (!t.rates.length || t.rates.length > 100) throw Error('Enter 1–100 rows for one metric.');
  const names = new Set();
  for (const {label, value} of t.rates) {
    if (!label || label.length > 180) throw Error('Each row needs a label of 1–180 characters.');
    if (names.has(label.toLowerCase())) throw Error('Use a unique label for each rate. Check for repeated rows or tables.');
    names.add(label.toLowerCase());
    if (!/^(?:100(?:\.0{1,10})?|\d{1,2}(?:\.\d{1,10})?)$/.test(value)) throw Error('Use a rate between 0 and 100 for '+label+'. Retain the decimal places shown.');
  }
  const labels=t.rates.map(r=>r.label);
  if (!labels.includes(t.target) || (t.baseline && (t.target===t.baseline || !labels.includes(t.baseline)))) throw Error('Check the focus and baseline labels.');
  if (t.summary.length > 40000) throw Error('Use a shorter summary for this metric (up to 40,000 characters).');
}

export const statusTitle={pass:'Match',review:'Needs review',flag:'Discrepancy',ref:'Reference only'};

// Only fill in missing context. A name outside the selected table must never
// be silently replaced by the editor's choice of focus or baseline.
function supplyContext(claim, parsed, table, names) {
  const text=claim.text;
  const masked=text.replace(names,'@');
  const comparison=/\b(?:compared (?:to|with)|relative to|versus|vs\.?|against|over|from|than)\s+(?:claude )?/i.exec(masked);
  const following=comparison ? masked.slice(comparison.index+comparison[0].length) : '';
  const percentages=masked.match(/\d+(?:\.\d+)?\s*(?:%|percent\b)/ig)||[];
  if (percentages.length===1 && /\b(?:from|to)\s+\d+(?:\.\d+)?\s*(?:%|percent\b)/i.test(masked)) {
    claim.review='A starting or ending rate may differ from the size of the change. Check the wording.';
    return;
  }
  if (/\b(?:opus|sonnet|mythos|fable|haiku|gemini|gpt|llama)\b/i.test(masked) ||
      (comparison && !following.startsWith('@') && !/^\d+(?:\.\d+)?%\s+to\s+\d+(?:\.\d+)?%/i.test(following))) {
    claim.review='A comparison label is missing from the table. Check the names and baseline.';
    return;
  }
  if (!parsed.review || parsed.baseline) return;
  if (!parsed.target && /^\d+(?:\.\d+)?%[.]?$/.test(text)) {
    claim.target=table.target;
    return;
  }
  if (!/\b(?:drop|fell|down|lower|higher|up|gain|reduc\w*|increas\w*|decreas\w*|improv\w*|worse|better|compared|vs|from|than|by|\w*fold|times|pp|points?)\b|×/i.test(text)) return;
  if (!parsed.target || following.startsWith('@')) {
    const subject=(comparison?.index===0 && following.startsWith('@') ? following.slice(1) : masked)
      .replace(/^[\s,:“"']+/, '').replace(/^(?:the|an?)\s+/i, '');
    const first=subject.match(/^\p{L}+/u)?.[0]?.toLowerCase();
    if (first && !table.metric.toLowerCase().split(/\W+/).includes(first) &&
        !/^(?:rates?|scores?|omissions?|failures?|errors?|it|we|up|down|fell|grew|rose|improved|reduced|lower|higher|increased|decreased|dropped|roughly|about|approximately|\w*fold|one|two|three|four|five|six|seven|eight|nine|ten)$/i.test(first)) {
      claim.review='Confirm the subject of this comparison. Include the exact focus label.';
      return;
    }
  }
  if (following.startsWith('@')) {
    // With only one label, "down fivefold from B" names B as the baseline.
    // "B improved fivefold" names B as the subject and must not be reversed.
    if (parsed.target && parsed.target!==table.target) claim.target=table.target;
  } else if (!parsed.target || parsed.target===table.target) {
    claim.target=table.target;
    if (table.baseline) claim.baseline=table.baseline;
  }
}

export function evaluate(t,engine) {
  validate(t);
  const values=Object.fromEntries(t.rates.map(r=>[r.label,r.value]));
  const labels=Object.keys(values).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'));
  const names=new RegExp('(?<![\\w.])(?:'+labels.join('|')+')(?![\\w]|\\.\\d)','ig');
  const id=/\bomissions?\b/i.test(t.metric)?'omission':'custom';
  const m={id,direction:t.better,values};
  const sentences=t.summary.split(/(?<!\b[Vv][Ss]\.)(?:\n+|(?<=[.!?])\s+(?=[A-Z0-9“”"‘]))/u).map(x=>x.trim()).filter(Boolean);
  const relevant=sentences.filter(x=>/\d|%|×|\b(?:doubled?|tripled?|halved|\w+fold|percent(?:age)?|times|fold)\b/i.test(x));
  const candidates=relevant.length?relevant:sentences;
  if (candidates.length>150) throw Error('Use a shorter summary. Review up to 150 numerical sentences per table.');
  const verdicts=candidates.map((text,i)=>{
    const claim={id:String(i+1),metric:m.id,text};
    const parsed=engine.parse(m,claim);
    supplyContext(claim,parsed,t,names);
    const r=engine.check([m],[claim])[0];
    return {...r,text};
  });
  const pairs=t.rates.filter(r=>r.label!==t.target).map(r=>[t.target,r.label]);
  if (!pairs.length) pairs.push([t.target,'']);
  for (const {claim:c} of verdicts) {
    if (!Object.hasOwn(values,c.target)) continue;
    if (c.baseline && !Object.hasOwn(values,c.baseline)) continue;
    if (!c.baseline && c.kind!=='rate') continue;
    if (c.target===c.baseline) continue;
    if (!pairs.some(([a,b])=>c.target===a&&(c.baseline||'')===b)) pairs.push([c.target,c.baseline||'']);
  }
  const rows=pairs.map(([target,baseline])=>{
    const checks=verdicts.filter(({claim:c})=>c.target===target && (c.baseline||'')===baseline);
    const status=['flag','review','pass'].find(s=>checks.some(x=>x.status===s))||'ref';
    const statements=checks.map(x=>statusTitle[x.status]+' — '+x.text+' '+x.reason);
    return {metric:t.metric,source:t.source,page:t.page,figure:t.figure,baseline,target,
      baseRate:values[baseline]||'',targetRate:values[target],better:t.better,
      summary:t.summary,status:statusTitle[status],notes:[t.notes,...statements].filter(Boolean).join('\n')};
  });
  // Unassigned or ambiguous text must remain visible even if other sentences matched.
  const unresolved=verdicts.filter(({claim:c})=>!rows.some(r=>c.target===r.target&&(c.baseline||'')===r.baseline));
  if (unresolved.length) for (const r of rows) {
    if(r.status!=='Discrepancy')r.status='Needs review';
    r.notes+=[r.notes?'\n':'',...unresolved.map(v=>'Unassigned — '+v.text+' '+v.reason+'\n')].join('');
  }
  return {rows,verdicts,skipped:sentences.length-candidates.length};
}

export function measures(r) {
  const t=Number(r.targetRate),b=Number(r.baseRate);
  const fmt=(v,suffix,sign=false)=>Number.isFinite(v)?(sign&&v>0?'+':'')+Number(v.toFixed(2))+suffix:'—';
  if (!r.baseline) return ['—','—','—'];
  return [fmt(r.better==='lower'?b/t:t/b,'×'),fmt(100*(t-b)/b,'%',true),fmt(t-b,' pp',true)];
}

export function termFor(v) {
  if(!v) return '';
  const c=v.claim;
  if (c.amount) return c.amount+({fold:'×',ratio:'×',points:' percentage points',relative:'%',rate:'%'}[c.kind]||'');
  return v.text.match(/\b(?:\w+[- ]?fold|\d+(?:\.\d+)?\s*(?:%|×|times))/i)?.[0]||'';
}
