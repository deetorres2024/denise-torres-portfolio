/* global CHECK */
import {parseRates,rateColumns,readFile} from './import.mjs';
import {evaluate,measures,statusTitle,termFor,validate} from './review.mjs';
import {makeWorkbook} from './export.mjs';
import {findMentions} from './scan.mjs';

const el=id=>document.getElementById(id);
const on=(id,fn)=>el(id).addEventListener('click',fn);
const E=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const val=id=>el(id).value.trim();
const fill=(id,x)=>{el(id).value=x};
const say=(id,x)=>{el(id).textContent=x};
const show=(id,visible)=>{el(id).hidden=!visible};
const resetFile=id=>{fill(id,'');el(id).click()};
const opts=xs=>xs.map(x=>'<option value="'+E(x)+'">'+E(x)+'</option>').join('');
const byStatus=text=>Object.keys(statusTitle).find(key=>statusTitle[key]===text)||'ref';
const badge=text=>'<span class="badge '+byStatus(text)+'">'+E(text)+'</span>';
const near=id=>el(id).scrollIntoView({block:'nearest'});
const storageKey='claimcheck.review.v2';
const empty=()=>({version:2,tables:[],mentions:[],nextId:1});
const fields=['source','page','figure','metric','better','summary','notes'];
const example={
  metric:'Code summary omissions',source:'Opus 4.8 system card',page:'126',figure:'6.3.6.2.A',better:'lower',
  summary:'Opus 4.8 showed a fivefold improvement over Mythos Preview.',
  notes:'Check the baseline in the prose on pages 85 and 125.',target:'Opus 4.8',baseline:'',
  rates:[{label:'Mythos Preview',value:'27.6'},{label:'Opus 4.7',value:'19.7'},{label:'Opus 4.8',value:'3.7'}]
};
const blank=()=>({
  metric:'',source:'',page:'',figure:'',better:'lower',summary:'',notes:'',target:'',baseline:'',
  rates:[{label:'',value:''},{label:'',value:''}]
});
let project=empty(), timer, edit=null, analysis=null, dirty=false, demo=false;
function snack(text) {
  say('snack',text); show('snack',true); clearTimeout(timer);
  timer=setTimeout(()=>show('snack',false),4200);
}
function navigate() {
  const dest=location.hash.slice(1);
  const panel=['scan','sheet'].includes(dest)?dest:'check';
  for(const k of ['scan','sheet','check'])show(k,k===panel);
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash==='#'+panel)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  if(panel==='sheet')renderSheet();
  window.scrollTo(0,0);
}
function go(id){if(location.hash==='#'+id)navigate();else location.hash=id}
window.addEventListener('hashchange',navigate);
function restore(text){
  const data=JSON.parse(text);
  if (data?.version!==2||!Array.isArray(data.tables)||!Array.isArray(data.mentions)||!Number.isSafeInteger(data.nextId)||data.nextId<1) throw Error('Choose a ClaimCheck project file.');
  const ids=new Set();
  for(const t of data.tables) {
    if(!Number.isSafeInteger(t.id)||ids.has(t.id)||t.id>=data.nextId||t.id<1||
      ![...fields,'target','baseline'].every(k=>typeof t[k]==='string')||!Array.isArray(t.rates)||
      !t.rates.every(r=>typeof r.label==='string'&&typeof r.value==='string'))throw Error('Invalid saved table.');
    ids.add(t.id);validate(t);
  }
  for(const m of data.mentions)if(!Number.isSafeInteger(m.page)||!['review','document','query','hit','kind','excerpt'].every(k=>typeof m[k]==='string'))throw Error('Invalid search record.');
  return data;
}
function save() {
  try {
    localStorage.setItem(storageKey,JSON.stringify(project));
    show('storageMsg',false);
  } catch {
    say('storageMsg','Browser storage is unavailable or full. Save a project file before leaving this tab.');
    show('storageMsg',true);
  }
  updateCount();
}
function download(data,filename,type) {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');
  a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function updateCount(){
  say('sheetN',allRows().length);
  el('excel').title='Export the saved reference sheet and marked passages';
}
function allRows() {
  return project.tables.flatMap(t=>evaluate(t,CHECK).rows.map((r,i)=>({...r,id:'T'+t.id+'-'+(i+1),table:t.id})));
}
on('project',()=>{say('menuMsg','');el('menu').showModal()});
on('closeMenu',()=>el('menu').close());
on('backup',()=>{download(JSON.stringify(project,null,2),'ClaimCheck-project.json','application/json');el('menu').close()});
on('restore',()=>resetFile('projectFile'));
function canReplace() {
  return (!dirty&&!project.tables.length&&!project.mentions.length)||confirm('Replace the review in this browser, including unsaved edits? Save a copy first if you need it.');
}
function replaceProject(data) {
  project=data;save();el('menu').close();
  setPDF(null);fill('lookup','');fill('filter','');
  resetSearch();loadTable(blank());go('check');
  if(project.tables.length)go('sheet');
}
el('projectFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if (file.size>25000000)throw Error('Choose a project file under 25 MB.');
    const data=restore(await file.text());
    if(canReplace())replaceProject(data);
  }catch(err){say('menuMsg',err.message)}
};
on('clear',()=>{if(canReplace())replaceProject(empty())});
on('excel',()=>{
  try{
    const rows=allRows();
    if(!rows.length&&!project.mentions.length){
      snack('First add the checked rates to your reference sheet or mark a passage.');
      if(!el('check').hidden)near(el('out').hidden?'run':'add');
      return;
    }
    download(makeWorkbook(rows,project.mentions),'ClaimCheck-reference.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    snack('Exported '+rows.length+' reference rows and '+project.mentions.length+' marked passages.');
  }catch(err){snack(err.message)}
});
function invalidate(){
  dirty=true;demo=false;show('origin',false);analysis=null;show('out',false);say('errors','');
  say('state',edit?'Editing T'+edit:'Draft');
}
function rates(){
  return [...el('rates').children].map(row=>({label:row.children[0].value.trim(),value:row.children[1].value.trim().replace(/\s*%$/,'')}));
}
function syncLabels(i=el('target').value,j=el('baseline').value){
  const names=rates().map((r,k)=>r.label||'Row '+(k+1));
  const list=names.map((n,k)=>'<option value="'+k+'">'+E(n)+'</option>');
  el('target').innerHTML=list.join('');
  fill('target',i!==''&&+i>=0&&+i<names.length?i:0);
  el('baseline').innerHTML='<option value="">No assumption</option>'+list.filter((_,k)=>String(k)!==el('target').value).join('');
  if(j!==''&&j>=0&&j<names.length&&String(j)!==el('target').value)fill('baseline',j);
}
function drawRates(rows,target='',baseline=''){
  el('rates').innerHTML=rows.map(({label,value},i)=>'<div class="rateRow"><input aria-label="Label '+(i+1)+'" placeholder="Group '+(i+1)+'" maxlength="180" value="'+E(label)+'"><input aria-label="Rate '+(i+1)+'" inputmode="decimal" placeholder="0.0" value="'+E(value)+'"><button class="remove" title="Remove row" aria-label="Remove row '+(i+1)+'">×</button></div>').join('');
  syncLabels(String(rows.findIndex(r=>r.label===target)),baseline?String(rows.findIndex(r=>r.label===baseline)):'');
}
function table(){
  const rows=rates();
  return {...Object.fromEntries(fields.map(k=>[k,val(k)])),rates:rows,target:rows[el('target').value]?.label||'',baseline:rows[el('baseline').value]?.label||''};
}
function loadTable(t,isDemo=false){
  edit=t.id||null;
  for(const k of fields)fill(k,t[k]);
  drawRates(t.rates,t.target,t.baseline);
  resetInputs();say('errors','');show('out',false);analysis=null;dirty=false;demo=isDemo;
  say('state',isDemo?'Example':edit?'Editing T'+edit:'Draft');
  el('origin').innerHTML='Three rows from <a href="https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=126" target="_blank" rel="noopener">Figure 6.3.6.2.A ↗</a>. Summary paraphrased.';
  show('origin',isDemo);
  if(edit||demo)run();
}
function fresh(t,isDemo=false) {
  if(dirty&&!confirm('Discard the unsaved table edits?'))return;
  if(isDemo || (t.id && t.source!==sourcePDF?.name))setPDF(null);
  loadTable(t,isDemo);go('check');
}
on('blank',()=>fresh(blank()));
on('another',()=>fresh(blank()));
on('sample',()=>fresh(example,true));
for (const id of [...fields,'rates','target','baseline'])el(id).addEventListener('input',e=>{
  if(id==='notes'){dirty=true;return}
  if(id==='rates'&&e.target===e.target.parentElement.firstElementChild||id==='target')syncLabels();
  invalidate();
});
el('rates').onclick=e=>{
  if(!e.target.matches('.remove'))return;
  const t=table();t.rates.splice([...el('rates').children].indexOf(e.target.parentElement),1);
  drawRates(t.rates.length?t.rates:[{label:'',value:''}],t.target,t.baseline);invalidate();
};
on('plus',()=>{
  const t=table();if(t.rates.length>=100){snack('Use up to 100 rows at a time.');return}
  drawRates([...t.rates,{label:'',value:''}],t.target,t.baseline);invalidate();
  el('rates').lastElementChild.firstElementChild.focus();
});
function calcPreview(rows){
  return '<details open><summary>Calculated reference · '+rows.length+' '+(rows.length===1?'row':'rows')+'</summary><table><thead><tr><th>Baseline → Focus</th><th>Factor</th><th>Relative</th><th>Points</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><td>'+(r.baseline?E(r.baseline)+' → ':'')+E(r.target)+'</td>'+measures(r).map(x=>'<td>'+E(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table><p class="sub">Factor above 1× means improvement. Changes run from baseline to focus.</p></details>';
}
function run(){
  say('errors','');show('out',false);analysis=null;
  try{
    const t=table();
    analysis=evaluate(t,CHECK);
    const {verdicts,rows,skipped}=analysis;
    const fmt=x=>String(+Number(x).toFixed(4));
    el('verdicts').innerHTML=verdicts.map((v,i)=>{
      const c=v.claim, comparison=[c.target,c.baseline].filter(Boolean).join(' vs. ');
      const details=v.expected!==null?'<div class="calculation"><span>'+E(v.formula)+(c.kind==='rate'?'':' =')+'</span>'+(c.kind==='rate'?'':'<strong>'+Number(v.expected.toFixed(2))+E(CHECK.units[c.kind])+'</strong>')+'</div>':'';
      const claimed=c.amount&&c.kind?'<span class="sub">Claimed '+E(c.amount)+E(CHECK.units[c.kind])+'</span>':'';
      return '<div class="result"><div class="flex">'+badge(statusTitle[v.status])+claimed+'</div>'+
        (verdicts.length>1?'<p>'+E(v.text)+'</p>':'')+
        (comparison?'<p><strong>'+E(comparison)+'</strong></p>':'')+details+
        '<p class="sub">'+E(v.reason)+(v.expected!==null&&fmt(v.expected)!==String(+v.expected.toFixed(2))?' Calculated value ≈ '+fmt(v.expected)+E(CHECK.units[c.kind])+'.':'')+'</p>'+
        (verdicts.length>1&&termFor(v)?'<button class="link" data-find="'+i+'">Find related wording →</button>':'')+'</div>';
    }).join('')||'<p>Calculations only. Enter a summary to check its wording.</p>';
    if(skipped)el('verdicts').insertAdjacentHTML('beforeend','<p class="sub">Skipped '+skipped+' sentence(s) with no numerical wording detected.</p>');
    el('preview').innerHTML=calcPreview(rows);
    say('add',edit?'Update reference sheet':'Add to reference sheet');
    show('out',true);
  }catch(e){say('errors',e.message)}
}
on('run',()=>{run();near(analysis?'verdicts':'errors')});
function scanFor(v){
  fill('terms',termFor(v));fill('context','');el('related').checked=true;go('scan');resetHits();
  if(pages.length&&val('terms'))search();
}
on('investigate',()=>scanFor(analysis.verdicts.find(v=>v.status==='flag')||analysis.verdicts[0]));
el('verdicts').onclick=e=>{if(e.target.dataset.find)scanFor(analysis.verdicts[+e.target.dataset.find])};
on('add',()=>{
  run();if(!analysis)return;
  const t=table();
  if(!t.source){say('errors','Give the report a source name so you can trace the entry later.');el('source').focus();return}
  const same=project.tables.find(x=>['source','page','metric','figure','target'].every(k=>x[k]===t[k]));
  if(!edit&&same){
    if(!confirm('This comparison already has a table in the sheet. Update T'+same.id+' with these values and notes?'))return;
    edit=same.id;
  }
  if(edit)t.id=edit;
  else t.id=project.nextId++;
  project.tables=project.tables.filter(x=>x.id!==t.id).concat(t).sort((a,b)=>a.id-b.id);
  save();edit=t.id;dirty=false;demo=false;show('origin',false);say('state','Editing T'+t.id);say('add','Update reference sheet');fill('lookup','');fill('filter','');go('sheet');snack('Saved T'+t.id+' to your reference sheet.');
});

// Stage the import first. No OCR value enters the reference sheet automatically.
let sourcePDF=null, tableFile=null, textFile=null, tableRead=0, textRead=0, previewURL='';
const pdf=f=>!!f&&(f.type==='application/pdf'||/\.pdf$/i.test(f.name));
function releaseImage(){
  if(previewURL)URL.revokeObjectURL(previewURL);
  previewURL='';el('imageView').removeAttribute('src');show('imageView',false);
}
function resetInputs(){
  tableFile=textFile=null;tableRead++;textRead++;releaseImage();
  show('tablePreview',false);show('textSettings',false);show('reuse',false);
  say('textProgress','');say('tableProgress','');fill('raw','');
  for (const kind of ['text','table']) {fill(kind+'Page','1');el(kind+'Ocr').checked=false}
}
function inspect(newText=false){
  const text=val('raw');
  if (newText) {
    const names=rateColumns(text);el('column').innerHTML=opts(names);
    show('chooseColumn',names.length>1);
  }
  const list=parseRates(text,Math.max(el('column').selectedIndex,0));
  const n=list.length;
  say('extract',n? n+' candidate rates. Check names, digits and decimal places against the source.':text?'No labeled rates found. Edit the text, use a cropped image or type the rates manually.':'Enter one label and percentage per row.');
  if(n&&new Set(list.map(x=>x.label.toLowerCase())).size<n)say('extract','Repeated labels detected. Remove rows from other tables or edit the text before using these values.');
  el('useTable').disabled=!n;return list;
}
el('raw').oninput=()=>{inspect(true);};
el('column').onchange=()=>inspect();
function drop(id,fn) {
  const box=el(id);
  box.ondragover=e=>{e.preventDefault();box.classList.add('over')};
  box.ondragleave=()=>box.classList.remove('over');
  box.ondrop=e=>{e.preventDefault();box.classList.remove('over');if(e.dataTransfer.files[0])fn(e.dataTransfer.files[0])};
}
function setPDF(file){
  sourcePDF=file;
  for(const id of ['samePdf','sameText','useLast'])show(id,!!file);
  say('samePdf',file?'Search '+file.name:'');
  say('useLast',file?'Read another page of '+file.name:'');
  say('sameText',file?'Read summary from '+file.name:'');
}
on('samePdf',async()=>{await readDocument(sourcePDF);if(pages.length&&val('terms'))search()});
on('sameText',()=>chooseText(sourcePDF));
on('useLast',()=>{chooseTable(sourcePDF); if(/^\d+$/.test(val('page')))fill('tablePage',val('page'))});
function chooseTable(file) {
  tableRead++;tableFile=file;releaseImage();
  show('tablePreview',true);show('tablePages',pdf(file));show('rawSlot',!pdf(file));
  say('tableName',file?file.name:'Paste your table');
  fill('raw','');say('tableProgress','');inspect(true);fill('tablePage','1');el('tableOcr').checked=false;
  if(file&&!pdf(file)){
    if(file.type.startsWith('image/')){
      previewURL=URL.createObjectURL(file);el('imageView').src=previewURL;show('imageView',true);
    }
    getTable();
  }else if(!file)el('raw').focus();
  else el('tablePage').focus();
}
function selectedPage(id){
  const n=Number(val(id));
  if(!Number.isSafeInteger(n)||n<1)throw Error('Enter a valid PDF page number.');
  return n;
}
async function getTable(){
  const pending=++tableRead;
  show('rawSlot',false);
  try{
    const n=selectedPage('tablePage');
    const parts=await readFile(tableFile,{start:n,end:n,ocr:el('tableOcr').checked,onProgress:m=>{if(pending===tableRead)say('tableProgress',m)}});
    if(pending!==tableRead)return;
    fill('raw',parts.map(p=>p.text).join('\n'));show('rawSlot',true);
    const found=inspect(true);
    say('tableProgress',!found.length&&pdf(tableFile)?'For a chart or scanned table, select “Read as image” and read this page again.':'');
  }catch(err){if(pending===tableRead)say('tableProgress',err.message+' You can also paste the data.')}
}
for(const id of ['tablePage','tableOcr'])el(id).oninput=()=>{tableRead++;show('rawSlot',false);say('tableProgress','')};
function applyImport(rows){
  if(dirty&&(val('summary')||rates().some(r=>r.value))&&!confirm('Start a new table with these rows? Any unsaved rates and summary will be replaced.'))return;
  const t=blank(),columns=rateColumns(val('raw')),name=columns[el('column').selectedIndex]||'';
  if(name&&!/^Column \d+$/.test(name))t.metric=name;
  if(tableFile)t.source=tableFile.name;
  if(pdf(tableFile)) t.page=val('tablePage');
  if(rows?.length)t.rates=rows;
  const imported=tableFile,extracted=val('raw'),idx=el('column').selectedIndex,ocr=el('tableOcr').checked;
  const savedImage=previewURL;previewURL='';
  loadTable(t);invalidate();
  // Preserve the imported text for a second column without re-reading a PDF.
  tableFile=imported;setPDF(pdf(imported)?imported:null);fill('raw',extracted);inspect(true);el('column').selectedIndex=idx;
  fill('tablePage',t.page||'1');el('tableOcr').checked=ocr;
  if(savedImage){previewURL=savedImage;el('imageView').src=savedImage;show('imageView',true)}
  show('reuse',!!(imported||extracted));
  el('metric').focus();say('state','Check inputs');
}
on('upload',()=>resetFile('tableFile'));
el('tableFile').onchange=e=>{if(e.target.files[0])chooseTable(e.target.files[0])};
drop('tableDrop',chooseTable);
on('paste',()=>chooseTable(null));
on('cancelTable',()=>{tableRead++;show('tablePreview',false)});
on('readTable',getTable);
on('useTable',()=>applyImport(inspect()));
on('manual',()=>applyImport(null));
on('reuse',()=>{show('tablePreview',true);show('tablePages',pdf(tableFile));show('rawSlot',true);inspect();near('tablePreview')});
document.addEventListener('paste',e=>{
  const img=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
  if(img&&!el('check').hidden&&!el('menu').open){e.preventDefault();if(e.target===el('summary'))chooseText(img);else chooseTable(img)}
});
function chooseText(file){
  textFile=file;textRead++;
  show('textSettings',pdf(file));say('textProgress',file.name);
  if(!pdf(file))getText();
  else{fill('textPage',/^\d+$/.test(val('page'))?val('page'):'1');el('textPage').focus()}
}
async function getText(){
  const pending=++textRead;
  try{
    const n=selectedPage('textPage');
    const parts=await readFile(textFile,{start:n,end:n,ocr:el('textOcr').checked,onProgress:m=>{if(pending===textRead)say('textProgress',m)}});
    if(pending!==textRead)return;
    const text=parts.map(p=>p.text).join('\n').trim();
    if(!text){say('textProgress','No text found. Try reading the page as an image.');return}
    if(val('summary')&&!demo&&!confirm('Replace the current summary with the imported text?'))return;
    fill('summary',text);invalidate();show('textSettings',false);say('textProgress','Select the relevant sentences and remove unrelated passages.');el('summary').focus();
  }catch(err){if(pending===textRead)say('textProgress',err.message)}
}
on('openText',()=>resetFile('textFile'));
el('textFile').onchange=e=>{if(e.target.files[0])chooseText(e.target.files[0])};
on('readText',getText);

function renderSheet(){
  const q=val('lookup').toLowerCase(),filter=val('filter');
  const all=allRows();
  const rows=all.filter(r=>(!filter||r.status===filter)&&(!q||[...Object.values(r),...measures(r)].join(' ').toLowerCase().includes(q)));
  say('count',rows.length+' of '+all.length+' rows');
  show('definitions',!!all.length);
  el('sheetBody').innerHTML=!rows.length?'<p class="sub">'+(all.length?'No rows match. Try another search.':'Your sheet is empty. Add a reviewed table to see its calculations here.')+'</p>':
    '<table><thead><tr><th>Metric / source</th><th>Baseline</th><th>Focus</th><th>Factor</th><th>Relative</th><th>Points</th><th>Summary</th></tr></thead><tbody>'+
    rows.map((r,i)=>{
      const location=[r.source,r.page?'p. '+r.page:'',r.figure].filter(Boolean).join(' · ');
      return '<tr><td><button class="link" aria-expanded="false" data-detail="'+i+'">'+E(r.metric)+' ⌄</button><small>'+E(location)+'</small></td><td>'+E(r.baseline||'—')+'<small>'+(r.baseline?E(r.baseRate)+'%':'')+'</small></td><td>'+E(r.target)+'<small>'+E(r.targetRate)+'%</small></td>'+measures(r).map(x=>'<td class="num">'+E(x)+'</td>').join('')+'<td>'+badge(r.status)+'</td></tr>'+
        '<tr hidden class="note" id="detail'+i+'"><td colspan="7"><p><strong>'+E(r.id)+' · '+E(r.better)+' is better</strong></p><p>'+E(r.summary||'No submitted summary')+'</p><p>'+E(r.notes)+'</p><div class="actions"><button class="link" data-edit="'+r.table+'">Edit table</button><button class="link" data-scan="'+r.table+'">Find mentions</button><button class="link danger" data-delete="'+r.table+'">Remove table</button></div></td></tr>';
    }).join('')+'</tbody></table>';
}
el('lookup').oninput=renderSheet;el('filter').onchange=renderSheet;
el('sheetBody').onclick=e=>{
  const a=e.target.dataset;
  if(a.detail){
    const row=el('detail'+a.detail);row.hidden=!row.hidden;e.target.setAttribute('aria-expanded',String(!row.hidden));return;
  }
  const t=project.tables.find(t=>t.id===Number(a.edit||a.delete||a.scan));if(!t)return;
  if(a.edit)fresh(t);
  if(a.scan){const vs=evaluate(t,CHECK).verdicts;scanFor(vs.find(v=>v.status==='flag')||vs[0])}
  if(a.delete&&confirm('Remove T'+t.id+' and all its comparisons from the sheet?')){
    project.tables=project.tables.filter(k=>k!==t);if(edit===t.id)loadTable(blank());save();renderSheet();
  }
};

let pages=[],doc='',hits=[],limit=30,docRead=0,queryTerms='';
const decisions=['Unmarked','Check with author','Needs correction','Correct as written','Unrelated','Resolved'];
function resetHits(){
  hits=[];limit=30;show('more',false);say('hits','');say('nHits','0');say('searchErrors','');
  say('hint',pages.length?'Search this document or review your saved passages.':'Choose a report or try the sample excerpts.');
  savedHint();
}
function savedHint(){
  show('marked',project.mentions.length>0);
  say('marked','View saved passages ('+project.mentions.length+')');
}
function resetSearch(){
  docRead++;doc='';pages=[];fill('terms','');fill('docRaw','');fill('context','');say('docName','');say('docProgress','');resetHits();
}
function setDocument(name,data){
  doc=name;pages=data;resetHits();
  say('docName',name+' · '+data.length+(data.length===1?' page':' pages'));
  const n=data.filter(x=>!x.text.trim()).length;
  say('docProgress',n?n+' pages have no searchable text. Review images separately.':'Text ready. Images and charts may need visual review.');
}
async function readDocument(f){
  if(!f)return;
  const pending=++docRead;doc='';pages=[];resetHits();say('docName',f.name);
  try{
    if(!pdf(f)&&!(/\.(txt|md|markdown)$/i.test(f.name)||f.type.startsWith('text/')))throw Error('Use a searchable PDF, text file or Markdown file.');
    const parts=await readFile(f,{onProgress:m=>{if(pending===docRead)say('docProgress',m)}});
    if(pending===docRead)setDocument(f.name,parts);
  }catch(err){if(pending===docRead)say('docProgress',err.message)}
}
on('scanUpload',()=>resetFile('docFile'));
el('docFile').onchange=e=>readDocument(e.target.files[0]);
drop('docDrop',readDocument);
on('docPaste',()=>{
  if(!val('docRaw')){say('searchErrors','Paste the text first.');return}
  docRead++;
  setDocument('Pasted report',val('docRaw').split(/(?:^---[ \t]*$|\f)/m).map((text,i)=>({page:i+1,text})));
  el('docRaw').parentElement.open=false;
});
const sameHit=(a,b)=>a.document===b.document&&a.page===b.page&&a.excerpt===b.excerpt&&a.hit===b.hit;
function markHit(m,decision) {
  project.mentions=project.mentions.filter(x=>!sameHit(x,m));
  if(decision!==decisions[0])project.mentions.push({...m,review:decision});
  save();savedHint();
}
function showHits(){
  say('nHits',hits.length);
  el('hits').innerHTML=hits.slice(0,limit).map((m,i)=>{
    const index=m.excerpt.indexOf(m.hit);
    const html=index<0?E(m.excerpt):E(m.excerpt.slice(0,index))+'<mark>'+E(m.hit)+'</mark>'+E(m.excerpt.slice(index+m.hit.length));
    return '<section class="mention"><div class="flex"><strong>Page '+E(m.page)+'</strong><small>'+E(m.kind)+'</small></div><small>'+E(m.document)+'</small><p>'+html+'</p><label>Review<select data-result="'+i+'">'+opts(decisions)+'</select></label></section>';
  }).join('');
  el('hits').querySelectorAll('select').forEach((s,i)=>{s.value=project.mentions.find(k=>sameHit(k,hits[i]))?.review||decisions[0]});
  show('more',hits.length>limit);
}
el('hits').onchange=e=>{if(e.target.matches('select'))markHit(hits[+e.target.dataset.result],e.target.value)};
on('more',()=>{limit+=30;showHits()});
on('marked',()=>{hits=[...project.mentions];say('hint','These passages are included in the Excel export. Select Unmarked to remove one.');showHits()});
function search(){
  resetHits();queryTerms=val('terms');
  if(!pages.length){say('searchErrors','Load a document or paste its text first.');return}
  if(!queryTerms){say('searchErrors','Enter wording or a number to find.');return}
  if(queryTerms.split(',').length>20){say('searchErrors','Search up to 20 terms at a time.');return}
  const context=val('context');
  const found=findMentions(pages,{terms:queryTerms,related:el('related').checked,context});
  hits=found.map(h=>({...h,document:doc,query:queryTerms+(context?' · Near '+context:'')}));
  say('hint',hits.length?'Potential matches. Mark passages to include them in the Excel export.':'No matches in the searchable text. Try broader wording or remove the nearby phrase.');
  showHits();near('hint');
}
on('search',search);
for(const id of ['terms','context','related']){
  el(id).oninput=resetHits;
  el(id).onkeydown=e=>{if(e.key==='Enter')search()};
}
on('scanSample',()=>{
  docRead++;
  setDocument('Opus 4.8 · selected excerpts',[
    {page:85,text:'…a roughly 5-fold drop relative to Mythos Preview.'},
    {page:125,text:'…3.7% of the time, down 5-fold from Mythos Preview…'}
  ]);
  fill('terms','fivefold');fill('context','');el('related').checked=true;search();
});
try {
  const copy=localStorage.getItem(storageKey);
  if(copy)project=restore(copy);
}catch {
  say('storageMsg','Could not read browser storage. Save a project file before leaving this tab.');show('storageMsg',true);
}
updateCount();savedHint();
if(project.tables.length)loadTable(project.tables.at(-1));else loadTable(example,true);
navigate();
