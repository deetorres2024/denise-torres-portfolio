// Generate a local XLSX in the browser. All document content is typed as text
// or validated numbers. Only fixed, row-relative arithmetic becomes formulas.
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const col = i => String.fromCharCode(66 + i); // Data starts in column B.
const generated = Symbol('numeric cell');

const utf8 = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, x) => {
  for (let i = 0; i < 8; i++) x = (x >>> 1) ^ ((x & 1) ? 0xedb88320 : 0);
  return x;
});

// ZIP store mode, UTF-8 filenames. No compression worker or network access.
function zip(parts) {
  const files = [], directory = [];
  let offset = 0, size = 0;
  function header(bytes, fields) {
    const view = new DataView(new ArrayBuffer(bytes));
    let i = 0;
    for (const field of fields) {
      if (Array.isArray(field)) {
        view.setUint32(i, field[0], true);
        i += 4;
      } else {
        view.setUint16(i, field, true);
        i += 2;
      }
    }
    return new Uint8Array(view.buffer);
  }
  for (const [path, text] of Object.entries(parts)) {
    const name = utf8.encode(path), data = utf8.encode(xml + text);
    let crc = 0xffffffff;
    for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    const fields = [20, 0x800, 0, 0, 33, [~crc], [data.length], [data.length], name.length, 0];
    files.push(header(30, [[0x04034b50], ...fields]), name, data);
    directory.push(header(46, [[0x02014b50], 20, ...fields, 0, 0, 0, [0], [offset]]), name);
    offset += 30 + name.length + data.length;
    size += 46 + name.length;
  }
  const count = Object.keys(parts).length;
  if (offset + size >= 0xffffffff) throw Error('Export fewer records in this workbook.');
  const end = header(22, [[0x06054b50], 0, 0, count, count, [size], [offset], 0]);
  const buffer = new Uint8Array(offset + size + 22);
  let position = 0;
  for (const part of [...files, ...directory, end]) {
    buffer.set(part, position);
    position += part.length;
  }
  return buffer;
}

const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function literal(value) {
  const text = String(value ?? '').replace(/\r\n?/g, '\n');
  if (text.length > 32767) throw Error('An Excel cell exceeds 32,767 characters. Shorten the passage or notes before exporting.');
  // Preserve text that happens to look like an Excel character escape.
  return escape(text.replace(/_x([a-f\d]{4})_/gi, '_x005F_x$1_')
    .replace(/[^\t\n\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, ' '));
}

const numFormats = [
  '0.00"×"', '+0.00%;-0.00%;0.00%', '+0.00" pts";-0.00" pts";0.00" pts"',
  ...Array.from({length: 16}, (_, i) => i ? '0.' + '0'.repeat(i) + '%' : '0%')
];

function theme() {
  const palette = {dk1:'132F32',lt1:'FFFFFF',dk2:'445F60',lt2:'F6F5EE',accent1:'006557',accent2:'D39A48',
    accent3:'87BEB3',accent4:'A23819',accent5:'6D9DB0',accent6:'737458',hlink:'006557',folHlink:'405068'};
  const colors = Object.entries(palette).map(([tag,hex]) =>
    '<a:' + tag + '><a:srgbClr val="' + hex + '"/></a:' + tag + '>').join('');
  const font = '<a:latin typeface="Helvetica Neue"/><a:ea typeface=""/><a:cs typeface=""/>';
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  return '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="ClaimCheck"><a:themeElements>' +
    '<a:clrScheme name="ClaimCheck">' + colors + '</a:clrScheme>' +
    '<a:fontScheme name="ClaimCheck"><a:majorFont>' + font + '</a:majorFont><a:minorFont>' + font + '</a:minorFont></a:fontScheme>' +
    '<a:fmtScheme name="ClaimCheck"><a:fillStyleLst>' + fill.repeat(3) + '</a:fillStyleLst>' +
    '<a:lnStyleLst>' + [6350,12700,19050].map(w => '<a:ln w="' + w + '">' + fill + '</a:ln>').join('') + '</a:lnStyleLst>' +
    '<a:effectStyleLst>' + '<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3) + '</a:effectStyleLst>' +
    '<a:bgFillStyleLst>' + fill.repeat(3) + '</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>';
}

function styles() {
  function font(size, color, extra = '') {
    return '<font>' + extra + '<sz val="' + size + '"/><color rgb="FF' + color +
      '"/><name val="Helvetica Neue"/></font>';
  }
  const fonts = [
    font(11, '132F32'), font(14, '132F32', '<b/>'), font(10, '132F32'),
    font(10, 'FFFFFF', '<b/>'), font(10, '006557', '<b/>'),
    font(10, '445F60', '<i/>'), font(10, '006557', '<u/>')
  ];
  const fills = ['132F32','E3F3EB','FFF4CF'].map(color =>
    '<fill><patternFill patternType="solid"><fgColor rgb="FF' + color + '"/></patternFill></fill>');
  const format = (font, fill = 0, border = 0, align = 'left', fmt = 0, wrap = false) =>
    '<xf xfId="0" fontId="' + font + '" fillId="' + fill + '" borderId="' + border +
    '" numFmtId="' + fmt + '" applyAlignment="1" applyNumberFormat="1" applyBorder="1" applyFont="1" applyFill="1">' +
    '<alignment vertical="center" indent="' + Number(align === 'right') + '" horizontal="' + align +
    '" wrapText="' + Number(wrap) + '"/></xf>';
  const cells = [
    format(0), format(1,0,1), format(4), format(5), format(3,2,2,'center',0,true),
    format(2,0,3,'left',0,true), format(2,0,3,'right'), format(6,0,3,'left',0,true),
    ...numFormats.map((_, i) => format(i === 0 ? 4 : 2, i === 0 ? 3 : i >= 3 ? 4 : 0, 3,'right',164 + i))
  ];
  return '<styleSheet xmlns="' + main + '"><numFmts count="' + numFormats.length + '">' +
    numFormats.map((f,i) => '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + escape(f) + '"/>').join('') +
    '</numFmts><fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts>' +
    '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    fills.join('') + '</fills><borders count="4"><border/>' +
    '<border><bottom style="thin"><color rgb="FF006557"/></bottom></border>' +
    '<border><right style="thin"><color rgb="FFFFFFFF"/></right></border>' +
    '<border><bottom style="thin"><color rgb="FFDBE8E4"/></bottom></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="' + cells.length + '">' + cells.join('') +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

function rate(value) {
  const raw = String(value ?? '').trim();
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(raw) || Number(raw) > 100)
    throw Error('A rate must be a number from 0 to 100.');
  const precision = (raw.split('.')[1] || '').length;
  if (precision > 15) throw Error('A rate exceeds Excel’s decimal precision.');
  return { [generated]: true, value: Number(raw) / 100, style: 11 + precision };
}
const page = value => /^(?:0|[1-9]\d{0,7})$/.test(String(value)) ? {[generated]:true,value:Number(value),style:6} : value;
function reference(r, index) {
  const i = index + 7, e = 'E' + i, g = 'G' + i, h = 'H' + i;
  const single = !String(r.baseline ?? '').trim() && !String(r.baseRate ?? '').trim();
  const base = single ? null : rate(r.baseRate), target = rate(r.targetRate);
  const a = base?.value, b = target.value, lower = r.better === 'lower';
  if (!single && !['lower', 'higher'].includes(r.better)) throw Error('Choose whether a lower or higher rate is better.');
  const calc = (formula, cached, style) => ({
    [generated]: true,
    formula: 'IF(COUNT(' + e + ',' + g + ')=2,' + formula + ',"n.a.")',
    value: single || !Number.isFinite(cached) ? 'n.a.' : cached, style
  });
  const factor = 'IFERROR(IF(' + h + '="lower",' + e + '/' + g + ',IF(' + h + '="higher",' + g + '/' + e + ',"n.a.")),"n.a.")';
  const delta = g + '-' + e;
  return [
    r.id, r.metric, r.baseline, base, r.target, target, r.better,
    calc(factor, lower ? a / b : b / a, 8),
    calc('IFERROR((' + delta + ')/' + e + ',"n.a.")', (b-a)/a, 9),
    calc('(' + delta + ')*100', (b-a)*100, 10),
    r.status, r.source, page(r.page), r.figure
  ];
}

function rowHeight(values, widths) {
  const lines = values.map((value, i) => {
    if (typeof value !== 'string') return 1;
    const span = Math.max(5, Math.floor(widths[i] * 0.86));
    return value.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / span)), 0);
  });
  const longest = Math.max(...lines);
  return longest <= 1 ? 14 : Math.min(409, 15 * longest + 4);
}

// Keep long passages below both Excel's cell length and row height limits.
// Preserve every word and the original line breaks between successive parts.
function segments(value, width) {
  const parts = [];
  let part = '', line = 0, lines = 1;
  for (const ch of String(value ?? '').replace(/\r\n?/g, '\n')) {
    if (line >= width || ch === '\n') {
      line = 0;
      if (++lines > 19) {
        parts.push(part);
        part = '';
        lines = 1;
      }
    }
    part += ch;
    if (ch !== '\n') line += ch.charCodeAt(0) > 0x2fff ? 2 : 1;
  }
  parts.push(part);
  return parts;
}
function noteRows(r) {
  const summary = segments(r.summary, 55), notes = segments(r.notes, 37);
  const count = Math.max(summary.length, notes.length);
  return Array.from({length:count}, (_,i) =>
    [r.id, r.metric, summary[i], notes[i], page(i+1)]);
}
function textCell(address, value, style = 5) {
  return '<c r="' + address + '" s="' + style +
    '" t="inlineStr"><is><t xml:space="preserve">' + literal(value) + '</t></is></c>';
}
function row(n, height, content) {
  return '<row r="' + n + '" ht="' + height + '" customHeight="1">' + content + '</row>';
}
function relationships(items) {
  return '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    items.map(([type,target],i) => '<Relationship Id="rId' + (i+1) + '" Type="' + rel + '/' + type +
      '" Target="' + escape(target) + '"' + (type === 'hyperlink' ? ' TargetMode="External"' : '') + '/>').join('') +
    '</Relationships>';
}

function worksheet({name,title,hint,columns,records,freeze,links}, parts, number) {
  if (records.length > 1048570) throw Error('The export exceeds Excel’s row limit.');
  const widths = columns.map(c => c[1]);
  const range = 'B6:' + col(columns.length - 1) + (6 + records.length);
  const urls = [], pins = [];
  const first = col(freeze-1) + '7';
  const addresses = columns.map((_, i) => col(i));
  const top = row(2, 23, addresses.map((c,i) => i ? '<c r="' + c + '2" s="1"/>' : textCell('B2', title, 1)).join('')) +
    row(3, 16, textCell('B3', name, 2)) + row(4, 5, '') + row(5, 18, textCell('B5', hint, 3)) +
    row(6, 29, columns.map(([label],i) => textCell(addresses[i] + '6', label, 4)).join(''));
  const body = records.map((values,j) => {
    const n = j + 7;
    const cells = values.map((value,i) => {
      const address = addresses[i] + n;
      if (value?.[generated]) {
        const type = typeof value.value === 'number' ? 'n' : 'str';
        return '<c r="' + address + '" s="' + value.style + '" t="' + type + '">' +
          (value.formula ? '<f>' + escape(value.formula) + '</f>' : '') +
          '<v>' + escape(value.value) + '</v></c>';
      }
      if (i === links && /^https?:\/\/[^\s]+$/i.test(String(value)) && value.length <= 2048 &&
          !/[^\u0020-\uFFFD]/u.test(value)) {
        urls.push(['hyperlink',value]);
        pins.push('<hyperlink ref="' + address + '" r:id="rId' + urls.length + '"/>');
        return textCell(address, value, 7);
      }
      return textCell(address, value);
    });
    return row(n, rowHeight(values, widths), cells.join(''));
  });
  if (urls.length) parts['xl/worksheets/_rels/sheet' + number + '.xml.rels'] = relationships(urls);
  return '<worksheet xmlns="' + main + '" xmlns:r="' + rel + '">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="' + freeze +
    '" ySplit="6" topLeftCell="' + first + '" activePane="bottomRight" state="frozen"/>' +
    '<selection pane="bottomRight" activeCell="' + first + '" sqref="' + first + '"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="14"/><cols>' + [2.83203125,...widths].map((w,i) =>
      '<col min="' + (i+1) + '" max="' + (i+1) + '" width="' + w + '" customWidth="1"/>').join('') +
    '</cols><sheetData>' + top + body.join('') + '</sheetData><autoFilter ref="' + range + '"/>' +
    (pins.length ? '<hyperlinks>' + pins.join('') + '</hyperlinks>' : '') +
    '<pageMargins left="0.25" right="0.25" top="0.25" bottom="0.25" header="0" footer="0"/>' +
    '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
}

/** Export confirmed comparisons, their wording, and any document scan hits. */
export function makeWorkbook(rows, mentions = []) {
  const sheets = [{
    name:'Reference', title:'ClaimCheck calculations', freeze:3, links:11,
    hint:'A factor above 1× means improvement. Relative and point changes use the baseline as the starting value. Status reflects the original wording at export.',
    columns:[['ID',16],['Metric',31],['Baseline',21],['Base rate',14],['Target',21],['Target rate',15],
      ['Better',13],['Factor',14],['Relative change',18],['Change (pts)',17],['Status',20],['Source',34],['Page',11],['Figure',20]],
    records:rows.map(reference)
  },{
    name:'Notes', title:'Summaries and editorial notes', freeze:2,
    hint:'Match summaries to calculations by ID. Long entries continue on the next row. Sort by ID and part to restore their order.',
    columns:[['ID',16],['Metric',30],['Submitted summary',76],['Editorial notes',52],['Part',10]],
    records:rows.flatMap(noteRows)
  }];
  if (mentions.length) sheets.push({
    name:'Mentions', title:'Document scan results', freeze:3, links:0,
    hint:'Check the surrounding text to confirm which metric and baseline each passage refers to.',
    columns:[['Document',26],['Page',11],['Match',19],['Type',21],['Review',22],['Passage',74],['Search terms',26]],
    records:mentions.map(m => [m.document,page(m.page),m.hit,m.kind,m.review,m.excerpt,m.query])
  });
  const parts = {};
  const types = ['workbook.xml','styles.xml'];
  sheets.forEach((sheet,i) => {
    const filename = 'worksheets/sheet' + (i+1) + '.xml';
    types.push(filename);
    parts['xl/' + filename] = worksheet(sheet, parts, i+1);
  });
  parts['xl/styles.xml'] = styles();
  parts['xl/theme/theme1.xml'] = theme();
  parts['xl/workbook.xml'] = '<workbook xmlns="' + main + '" xmlns:r="' + rel + '"><bookViews><workbookView/></bookViews><sheets>' +
    sheets.map((s,i) => '<sheet name="' + s.name + '" sheetId="' + (i+1) + '" r:id="rId' + (i+1) + '"/>').join('') +
    '</sheets><definedNames>' + sheets.map((s,i) => '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">' +
      "'" + s.name + "'!$1:$6</definedName>").join('') + '</definedNames>' +
    '<calcPr calcMode="autoNoTable" fullCalcOnLoad="1" iterate="1" iterateCount="100" iterateDelta="0.001"/></workbook>';
  parts['_rels/.rels'] = relationships([['officeDocument','xl/workbook.xml']]);
  parts['xl/_rels/workbook.xml.rels'] = relationships([...types.slice(2).map(f => ['worksheet',f]),['styles','styles.xml'],['theme','theme/theme1.xml']]);
  parts['[Content_Types].xml'] = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' + types.map((path,i) =>
      '<Override PartName="/xl/' + path + '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.' +
      (i === 0 ? 'sheet.main' : i === 1 ? 'styles' : 'worksheet') + '+xml"/>').join('') + '</Types>';
  return zip(parts);
}
