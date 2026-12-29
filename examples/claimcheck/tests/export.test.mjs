import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32} from 'node:zlib';
import {makeWorkbook} from '../../../public/claimcheck-lab/export.mjs';

const example = {
  id:'R01', metric:'Missed issues', baseline:'Mythos Preview', target:'Opus 4.8',
  baseRate:'27.6', targetRate:'3.7', better:'lower', status:'Discrepancy',
  source:'https://www.anthropic.com/transparency#missing-code-summary-honesty',
  page:126, figure:'6.3.6.2.A', summary:'Reported fivefold drop.', notes:'Confirm the comparison.'
};

// Independently read the store-only ZIP entries and validate their checksums.
function sheets(rows, mentions) {
  const buffer = Buffer.from(makeWorkbook(rows, mentions));
  const files = {};
  let index = 0;
  while (buffer.readUInt32LE(index) === 0x04034b50) {
    const length = buffer.readUInt32LE(index + 18);
    const name = index + 30;
    const start = name + buffer.readUInt16LE(index + 26);
    const bytes = buffer.subarray(start, start + length);
    assert.equal(crc32(bytes), buffer.readUInt32LE(index + 14));
    files[buffer.toString('utf8', name, start)] = bytes.toString();
    index = start + length;
  }
  assert.equal(buffer.readUInt32LE(index), 0x02014b50);
  assert.equal(buffer.readUInt32LE(buffer.length-22), 0x06054b50);
  assert.equal(Object.keys(files).length, buffer.readUInt16LE(buffer.length-12));
  return files;
}

const cell = (sheet, address) => sheet.split('<c r="' + address + '" ')[1].split('</c>')[0];
const result = (sheet, address) => cell(sheet, address).split('<v>')[1].split('</v>')[0];

test('calculations retain precision, source, readable sign and row-relative references', () => {
  const files = sheets([example, {...example, id:'R02',baseRate:'19.7',baseline:'Opus 4.7'},
    {...example,id:'R03',baseRate:'12.50',targetRate:'25.0',better:'higher'}]);
  const ref = files['xl/worksheets/sheet1.xml'];
  assert.match(ref, /autoFilter ref="B6:O9"/);
  assert.match(ref, /state="frozen"/);
  assert.match(files['xl/worksheets/_rels/sheet1.xml.rels'], /#missing-code-summary-honesty/);
  assert.match(files['xl/worksheets/sheet2.xml'], /Confirm the comparison/);
  assert.equal(files['xl/worksheets/sheet3.xml'],undefined);
  assert.equal(Number(result(ref,'I7')).toFixed(2),'7.46');
  assert.equal(Number(result(ref,'I8')).toFixed(2),'5.32');
  assert.equal(Number(result(ref,'I9')),2);
  assert.equal(Number(result(ref,'J9')),1);
  assert.equal(Number(result(ref,'K7')).toFixed(2),'-23.90');
  assert.match(cell(ref,'I9'), /G9\/E9/);
  assert.match(cell(ref,'E9'), /s="13"/);
});

test('zero denominators stay undefined and single rates do not imply a zero baseline', () => {
  const ref = sheets([
    {...example,baseRate:'0'}, {...example,targetRate:'0'}, {...example,baseRate:'',baseline:''},
  ])['xl/worksheets/sheet1.xml'];
  assert.equal(result(ref,'I7'),'0');
  assert.equal(result(ref,'J7'),'n.a.');
  assert.equal(result(ref,'I8'),'n.a.');
  assert.equal(result(ref,'J8'),'-1');
  for (const column of ['I','J','K']) assert.equal(result(ref,column+'9'),'n.a.');
  assert.throws(() => makeWorkbook([{...example,baseRate:'5+4'}]),/rate/);
  assert.throws(() => makeWorkbook([{...example,targetRate:'101'}]),/rate/);
});

test('document text stays inert, including formula-like text, XML delimiters and object inputs', () => {
  const files = sheets([{...example,notes:'=SUM(1,2)',summary:'<f>4+5</f> & text'}],
    [{document:'Draft',page:57,hit:'5×',kind:'Related',query:'fivefold',
      excerpt:'=1+1',review:{style:1,value:10,formula:'4+6'}}]);
  assert.match(files['xl/worksheets/sheet2.xml'],/\=SUM\(1,2\)/);
  assert.match(files['xl/worksheets/sheet2.xml'],/&lt;f&gt;4\+5&lt;\/f&gt; &amp; text/);
  assert.match(files['xl/worksheets/sheet3.xml'],/5×/);
  assert.doesNotMatch(files['xl/worksheets/sheet2.xml'] + files['xl/worksheets/sheet3.xml'],/<f>/);
});

test('long summaries survive Excel’s cell and row limits as ordered parts', () => {
  const summary = ('A claim in context.\n').repeat(1999);
  const sheet = sheets([{...example,summary}])['xl/worksheets/sheet2.xml'];
  const parts = [...sheet.matchAll(/<c r="D(\d+)"[^>]*><is><t xml:space="preserve">([^<]*)<\/t>/g)]
    .filter(([,n]) => Number(n) > 6).map(([, ,value]) => value);
  assert.ok(parts.length > 1);
  assert.equal(parts.join(''),summary);
  assert.equal(Number(result(sheet,'F' + (parts.length+6))),parts.length);
});
