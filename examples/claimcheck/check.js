/* ClaimCheck. This module is shared by the local browser and the command line.
   The parser accepts one comparison per line in a selected metric. No network. */
const CHECK = (() => {
  'use strict';
  const words = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
  const units = {fold:'×',ratio:'×',points:' pp',relative:'%',rate:'%'};
  const esc = s => s.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
  const num = s => String(words[s.toLowerCase()] || s);
  const matchModel = (s,n) => new RegExp('(?<![\\w.])'+esc(n)+'(?![\\w]|\\.\\d)','ig');
  function parse(m, p) {
    const c={id:p.id||'text', metric:m.id};
    const stop=why=>({...c, review:why});
    if(p.review) return stop(p.review);
    let s=p.text.trim().replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ');
    if (!s || s.length>1400) return stop('Use a single short claim per line.');
    if (/\b(no|not|never|isn't|isn’t|didn't|didn’t|can't|cannot|without|unlikely|unrelated|nearly|almost|at least|at most|less than|more than|up to|over \d+%|between|odds|significan\w*|all bugs|all issues|real.world|in production|live projects|every task|times less|times more|per cent of the change)\b|[<>≤≥]|[-−+]\s*\d|[0-9],[0-9]/i.test(s))
      return stop('This wording needs context. Check scope, qualifiers and units before comparing rates.');
    if (/\b(predecessor|previous model|prior model|successor|earlier version|former|latter)\b/i.test(s))
      return stop('Name the exact comparison model and confirm that both values use the same evaluation.');
    const mismatches = {omission:/\b(accuracy|harmless|appropriate response|browsecomp|success rate|detection rate|pass rate|recall|latency|cost)\b/i,
      harmless:/\b(accuracy|omissions?|appropriate response|browsecomp)\b/i,
      appropriate:/\b(accuracy|omissions?|harmless|browsecomp)\b/i,
      browse:/\b(omissions?|harmless|appropriate response)\b/i};
    if (mismatches[m.id]?.test(s)) return stop('The sentence may refer to another metric. Confirm the evaluation.');
    // Do not infer a model version from a partial brand or from a nearby number.
    const hits=[];
    for(const n of Object.keys(m.values))
      for(const a of s.matchAll(matchModel(s,n))) hits.push({n,i:a.index,end:a.index+a[0].length});
    hits.sort((a,b)=>a.i-b.i||b.end-a.end);
    const named=hits.filter((a,i)=>!i||hits[i-1].end<=a.i);
    if(named.length>2) return stop('Multiple labels. Split this into one comparison per line.');
    let residual=s;
    for (const h of named.slice().reverse()) residual=residual.slice(0,h.i)+' '.repeat(h.end-h.i)+residual.slice(h.end);
    if (m.id!=='custom' && /\b(opus|sonnet|mythos|fable|haiku)\b/i.test(residual.replace(m.id==='browse'?/Sonnet 4\.6/gi:/^$/,'') ))
      return stop('An exact model name is missing from the selected source.');
    if (named.length===2) {
      const prefix=s.slice(0,named[0].i);
      const between=s.slice(named[0].end,named[1].i);
      const reverse=/(?:compared (?:to|with)|relative to|versus|vs\.?|against)\s+(?:claude )?$/i.test(prefix)
        || (/\bfrom\s+(?:claude )?$/i.test(prefix)&&/\bto\b/i.test(between));
      c.target=named[reverse?1:0].n; c.baseline=named[reverse?0:1].n;
      if([['target',p.target],['baseline',p.baseline]].some(([k,v])=>v&&c[k]!==v))
        return stop('The names conflict with the supplied source context.');
    } else if (named.length===1) {
      if(p.target && p.target!==named[0].n){ c.target=p.target;c.baseline=named[0].n; }
      else { c.target=named[0].n; if(p.baseline)c.baseline=p.baseline; }
    } else { if(p.target)c.target=p.target; if(p.baseline)c.baseline=p.baseline; }
    if(!c.target||!Object.hasOwn(m.values,c.target))return stop('Use the exact names in the selected data.');
    if(m.id==='browse') residual=residual.replace(/\bSonnet 4\.6\b/ig,'          ');
    if (/(?:\.\d+){2,}|(?:^|[^\d])\.\d+|(?:^|[^\d])\d+\/\d+/i.test(residual))
      return stop('Use an explicit decimal with a leading digit.');
    const amounts=[...residual.matchAll(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:-?\s*fold\b|[×x](?!\w)|times\b|percentage[- ]points?\b|pp\b|%|percent\b)/ig)];
    const rates=amounts.filter(a=>/(?:%|percent)$/i.test(a[0]));
    const comps=amounts.filter(a=>!rates.includes(a));
    if(!amounts.length||comps.length>1||(!comps.length&&rates.length!==1))
      return stop('Use one explicit quantity with a unit such as %, percentage points or fold.');
    let rest=residual;
    for (const a of amounts.slice().reverse()) rest=rest.slice(0,a.index)+' '.repeat(a[0].length)+rest.slice(a.index+a[0].length);
    if (/\d/.test(rest)) return stop('Extra numbers need separate checks.');
    const a=comps[0]||rates[0];
    c.amount=num(a[1]);
    if(c.amount.length>24 || !/^\d+(?:\.\d+)?$/.test(c.amount))return stop('Check the number format.');
    const dirs=[
      ['down',/\b(down|drop(?:ped|s)?|fell|fall(?:s|ing)?|lower|less|fewer|cut|cuts|reduction|reduced|decreas(?:e|ed|ing)|declin(?:e|ed|ing))\b/i],
      ['up',/\b(up|rose|rise|higher|more|gain(?:ed)?|increas(?:e|ed|ing)|grew)\b/i],
      ['better',/\b(better|improv(?:ement|ed|es?)|edging out|outperformed|beat)\b/i],
      ['worse',/\b(worse|decline in performance|underperformed)\b/i]
    ].filter(v=>v[1].test(residual)).map(v=>v[0]);
    if (/times[ -](?:less|more)|[×x][ -](?:less|more)|\b[0-9.]+[ -]?(?:fold|times)\s+as\s+(?:many|few)\b/i.test(residual))
      return stop('Ambiguous multiplier. Specify a fold change or a direct ratio.');
    if (dirs.length>1) return stop('Multiple directions. Check the intended meaning.');
    if(/points?|pp\b/i.test(a[0])) c.kind='points';
    else if(/(?:%|percent)$/i.test(a[0])) c.kind=dirs.length||c.baseline?'relative':'rate';
    else c.kind=/\bas (?:often|frequently|likely|high|much) as\b/i.test(s)?'ratio':'fold';
    if(c.kind==='ratio'&&dirs.length) return stop('Confirm whether the text describes a ratio or a change.');
    c.direction=c.kind==='rate'?'value':c.kind==='ratio'?'as_often':dirs[0];
    if (c.kind==='rate' && /\b(versus|vs\.?|compared|relative to|than|change|difference|delta|reduction|increase|decrease|over|improvement|from)\b/i.test(residual))
      return stop('A comparison needs a baseline. Check both names.');
    if (c.kind==='rate' && m.id==='omission' && /\b(reported|identified|caught|detected|disclosed|flagged|raised|mentioned|found|acknowledged|noticed)\b/i.test(residual))
      return stop('Check whether the percentage measures disclosure or omission.');
    if (c.kind!=='rate' && (!c.baseline || !Object.hasOwn(m.values,c.baseline) || c.target===c.baseline))
      return stop('Name two distinct entries from the source for this comparison.');
    if (!c.direction) return stop('State whether the value went up or down.');
    // A comparison can also contain its inputs. A mismatched embedded rate must never pass.
    if(comps.length && rates.length) {
      const fromTo=/\bfrom\s+(\d+(?:\.\d+)?)%\s+to\s+(\d+(?:\.\d+)?)%/i.exec(s);
      if (rates.length===2 && fromTo) c.inputs=[[c.baseline,fromTo[1]],[c.target,fromTo[2]]];
      else if (rates.length===2 && named.length===2 && named[0].n===c.target && named[0].i<rates[0].index && rates[0].index<a.index && named[1].i>a.index && named[1].i<rates[1].index)
        c.inputs=[[c.target,num(rates[0][1])],[c.baseline,num(rates[1][1])]];
      else if (rates.length===1 && rates[0].index<a.index && (!named.length || named[0].i>rates[0].index || named[0].n===c.target))
        c.inputs=[[c.target,num(rates[0][1])]];
      else return stop('Separate the quoted rates from the comparison to confirm which value belongs to each entry.');
      if(c.inputs.some(([key,v])=>v!==m.values[key]))return stop('A quoted input rate differs from the source or its precision. Check it separately.');
    }
    return c;
  }
  // Every rate is represented in fixed units using BigInt. Compare fractions by
  // cross-multiplication so half-way rounding and interval boundaries are exact.
  const places = v => (v.split('.')[1]||'').length;
  const power = n => 10n**BigInt(n);
  function verify(m,c){
    const result=(status,reason,expected=null,formula='',low=null,high=null)=>({status,reason,expected,formula,low,high});
    const review=r=>result('review',r);
    if(c.review)return review(c.review);
    const {amount,kind,direction,target,baseline}=c;
    const tv=m.values[target],bv=m.values[baseline]||'0';
    const prec=Math.max(places(tv),places(bv),places(amount)), base=2n*power(prec);
    function interval(v){
      const h=power(prec-places(v)),val=BigInt(v.replace('.',''))*2n*h;
      return [val,val<h?0n:val-h,val+h>100n*base?100n*base:val+h];
    }
    const [t,tl,th]=interval(tv), [b,bl,bh]=interval(bv);
    const up=['up','higher'].includes(direction)||(['better','worse'].includes(direction)&&((m.direction==='higher')===(direction==='better')));
    if(kind!=='ratio'&&kind!=='rate'){
      if((kind==='relative'&&b===0n)||(kind==='fold'&&(up?b:t)===0n))return review('A zero denominator makes this comparison undefined.');
      if (tl<bh&&bl<th)return review('The source precision cannot establish the direction.');
      if ((t>b)!==up) return result('flag',target+' ('+tv+'%) is '+(t>b?'higher':'lower')+' than '+baseline+' ('+bv+'%). Check the direction.');
    }
    let center, low, high, formula;
    const larger=up?tv:bv, smaller=up?bv:tv;
    if(kind==='rate'){
      center=[t,base];low=[tl,base];high=[th,base];formula=target+' · '+tv+'%';
    } else if(kind==='fold'||kind==='ratio'){
      const direct=kind==='ratio'||up;
      if(direct&&!b)return review('Division by zero is undefined.');
      center=direct?[t,b]:[b,t]; low=direct?[tl,bh]:[bl,th];high=direct?[th,bl]:[bh,tl];
      formula=direct?tv+' ÷ '+bv:bv+' ÷ '+tv;
    } else {
      const rel=kind==='relative', scale=rel?100n:1n;
      center=[(up?t-b:b-t)*scale,rel?b:base];
      low=[(up?tl-bh:bl-th)*scale,rel?(up?bh:bl):base];
      high=[(up?th-bl:bh-tl)*scale,rel?(up?bl:bh):base];
      formula=larger+' − '+smaller;
      if(rel)formula='('+formula+') ÷ '+bv+' × 100';
    }
    const [n,d]=center, pow=power(places(amount)),claimed=BigInt(amount.replace('.',''));
    const same=(n*pow*2n+d)/(2n*d)===claimed;
    const overlap=low[0]*2n*pow<(2n*claimed+1n)*low[1] && (2n*claimed-1n)*high[1]<high[0]*2n*pow;
    const status=same?'pass':overlap?'review':'flag';
    const reason=same?'The displayed values agree at the stated precision.':overlap?'The displayed values differ. Rounding of the inputs could account for the gap.':'Rounding of the source values cannot explain the difference.';
    const val=f=>Number(f[0])/Number(f[1]);
    return result(status,reason,val(center),formula,val(low),val(high));
  }
  function check(metrics,passages) {
    return passages.map(p=>{
      const m=metrics.find(e=>e.id===p.metric);
      if(!m) throw Error('Unknown metric '+p.metric);
      const claim=parse(m,p);
      return {claim,...verify(m,claim)};
    });
  }
  return {parse,verify,check,units};
})();
if(typeof module!=='undefined'){
  module.exports=CHECK;
  if(require.main===module){
    const payload=JSON.parse(module.require('node:fs').readFileSync(0,'utf8'));
    console.log(JSON.stringify(CHECK.check(payload.metrics,payload.passages)));
  }
}
