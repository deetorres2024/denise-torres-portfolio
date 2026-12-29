// Only local File objects are read. The extraction libraries load on demand
// from the same origin. Parsed labels and values are proposals for review.
const vendor = '/claimcheck-vendor/';
const tidy = text => text.normalize('NFKC').replace(/[\u00ad\u200b\ufeff]/g, '');
const clean = text => text.trim().replace(/\s+/g, ' ');
const numeric = /^((?:\d{1,3}(?:\.\d+)?|\.\d+))\s*(?:%|percent)?$/i;

function rate(cell) {
  const match = cell.trim().match(numeric);
  if (!match || Number(match[1]) > 100) return '';
  return match[1].replace(/^\./, '0.').replace(/^0+(?=\d)/, '');
}

// Read a pasted spreadsheet row, preserving quoted commas and empty cells.
function splitRow(row) {
  const sep = ['\t', '|', ';', ','].find(s => row.includes(s));
  if (!sep) return [];
  if (sep === '|') row = row.replace(/^\||\|$/g, '');
  const fields = [];
  let quoted = false, cell = '';
  for (let i = 0; i < row.length; i++) {
    if (row[i] === '"') {
      if (quoted && row[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && row[i] === sep) {
      fields.push(clean(cell));
      cell = '';
    } else cell += row[i];
  }
  fields.push(clean(cell));
  return quoted ? [] : fields;
}

// In whitespace tables, a model version often looks like a decimal rate.
// Read marked percentages from the right and preserve the label as printed.
function whitespaceRow(line) {
  line = clean(line).replace(/(\d) (%|percent\b)/gi, '$1$2');
  const tokens = line.split(' ');
  const rates = [];
  while (tokens.length && /(?:%|percent)$/i.test(tokens.at(-1))) {
    const value = rate(tokens.at(-1));
    if (!value) break;
    rates.unshift(value);
    tokens.pop();
  }
  if (rates.length) return [tokens.join(' ').replace(/\s*[:=–—-]$/, ''), ...rates];
  const pair = line.match(/^(.+?)(?:\s*[:=]\s*|\s+)(\d{1,3}(?:\.\d+)?(?:%|percent)?)$/i);
  if (!pair || (/^(?:Claude )?(?:Opus|Sonnet|Haiku|Mythos|Fable|GPT|Gemini)$/i.test(pair[1]) && !/%|percent/i.test(pair[2]))) return [];
  return [pair[1], rate(pair[2])];
}

function parseTable(text) {
  const rows = [];
  let header = [];
  let width = 0;
  const lines = tidy(String(text)).replace(/^(.*?\bMythos)([ \t]+\d[^\n]+)\n+Preview(?=\n|$)/gmi, '$1 Preview$2').split(/\r\n?|\n/);
  for (let raw of lines) {
    if (!raw || raw.length > 2000) continue;
    raw = raw.trim().replace(/\(\s*(?:[±+=x]|\+\/-)\s*[\d.]+\s*%?\s*\)/g, '')
      .replace(/\s*(?:±|\+\/-)\s*[\d.]+\s*%?/g, '')
      .replace(/\*\*/g, '').trim();
    // Some PDF columns have a space between them instead of a tab.
    const fields = raw.includes('\t') && !raw.includes('\t\t') && raw.match(/%/g)?.length > raw.split('\t').length - 1
      ? [] : splitRow(raw);
    const [label, ...cells] = fields.length ? fields : whitespaceRow(raw);
    if (!label || label.length > 90 || !/\p{L}/u.test(label) || /[%!?]/.test(label)
        || (!fields.length && label.split(' ').length > 7)) continue;
    const values = cells.map(rate);
    if (!values.some(Boolean)) {
      if (!rows.length && fields.length > 1 && cells.every(x => /\p{L}/u.test(x))) header = cells;
      continue;
    }
    width = Math.max(width, values.length);
    rows.push({label, values});
  }
  return {rows, columns: Array.from({length: width}, (_, i) => (header.length === width && header[i]) || 'Column ' + (i + 1))};
}

export function rateColumns(text) {
  return parseTable(text).columns;
}

export function parseRates(text, column = 0) {
  return parseTable(text).rows
    .filter(row => row.values[column])
    .map(row => ({label: row.label, value: row.values[column]}));
}

// Cells in a PDF are often stored as unrelated text fragments. Join runs
// on the same baseline and separate columns when there is a wide gap.
function pdfText(items) {
  const lines = [];
  let last;
  for (const item of items) {
    if (!item.str) continue;
    const [, , , , x, y] = item.transform;
    const h = Math.max(Math.abs(item.height), 1);
    const str = tidy(item.str);
    if (!str) continue;
    if (!last || Math.abs(y - last.y) > h * 0.32 || x < last.end - h) {
      last = {y, text: '', end: x};
      lines.push(last);
    }
    const gap = x - last.end;
    if (gap > h * 1.3) last.text += '\t';
    else if (gap > h * 0.1) last.text += ' ';
    last.text += str;
    if (str.trim()) last.end = x + item.width;
  }
  const rows = lines.map(l => l.text.split('\t').map(clean).filter(Boolean).join('\t')).filter(Boolean);
  for (let i = 0; i < rows.length - 1; i++) {
    if (/^\d+(?:\.\d+)?%/.test(rows[i+1]) && /^\p{L}[^%!?]{0,54}$/u.test(rows[i])) {
      // A wrapped model name may sit in a two-line cell beside one value row.
      const oneWord = /^\p{L}+$/u.test(rows[i]);
      if (oneWord && i && /^\p{L}[^%!?]{0,38}$/u.test(rows[i-1])) {
        rows[i] = rows[i-1] + ' ' + rows[i];
        rows[i-1] = '';
      }
      rows[i] += '\t' + rows[i+1];
      rows[i+1] = '';
    }
  }
  return rows.filter(Boolean).join('\n');
}

let loading;
async function getOCR() {
  if (window.Tesseract) return window.Tesseract;
  if (!loading) loading = new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = vendor + 'tesseract.min.js';
    tag.onload = () => resolve(window.Tesseract);
    tag.onerror = () => { loading = null; reject(new Error('Could not load image recognition. Try again or paste the values.')); };
    document.head.append(tag);
  });
  return loading;
}

// For a vertical bar chart, pair printed percentages with centered labels
// below them. Never infer a rate from bar height or from the order of OCR text.
function tsvWords(tsv) {
  const words = [];
  for (const row of tsv.split('\n')) {
    const [level,,,,,, x, y, w, h,, str] = row.split('\t');
    if (level !== '5' || !str?.trim()) continue;
    words.push({x: +x + w/2, y: +y + h/2, h: +h, str: str.trim()});
  }
  return words;
}

function chartRows(labels, numbers = labels) {
  const words = tsvWords(labels);
  const marks = tsvWords(numbers).filter(t => /%$/.test(t.str) && rate(t.str));
  if (marks.length < 2 || marks.length > 80) return '';
  const lines = [];
  for (const word of words.sort((a,b) => a.y - b.y)) {
    let line = lines.at(-1);
    if (!line || word.y - line.y > word.h * 0.7) {
      line = {y: word.y, cells: []};
      lines.push(line);
    }
    line.cells.push(word);
  }
  let best = [];
  for (const [index, line] of lines.entries()) {
    const cells = line.cells.filter(w => /^\p{L}[\p{L}\d.-]*$/u.test(w.str)).sort((a,b) => a.x - b.x);
    if (cells.length < 2 || cells.length > marks.length + 1) continue;
    const picked = [];
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const tol = Math.min(c.h * 2.2, (cells[i+1]?.x - c.x || Infinity)/3, (c.x - cells[i-1]?.x || Infinity)/3);
      const near = w => Math.abs(w.x - c.x) <= tol;
      const above = marks.filter(w => near(w) && c.y - w.y > c.h * 1.25);
      if (above.length !== 1) continue;
      let name = c.str;
      const next = lines[index+1];
      if (next && next.y - c.y < c.h * 2.3) {
        const below = next.cells.filter(near);
        if (below.length === 1 && /^[\p{L}\d.-]+$/u.test(below[0].str)) name += ' ' + below[0].str;
      }
      picked.push({name, value: above[0].str});
    }
    if (picked.length >= 2 && picked.length >= cells.length * .65 && picked.length > best.length
        && new Set(picked.map(w => w.name)).size === picked.length) best = picked;
  }
  return best.map(w => w.name + '\t' + w.value).join('\n');
}

// Thin rules can cause OCR to skip entire table rows. When that happens,
// remove long horizontal and vertical strokes from the working canvas only.
function removeRules(canvas) {
  const {width, height} = canvas;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.getImageData(0,0,width,height);
  const data = pixels.data;
  const dark = new Uint8Array(width * height);
  const lines = new Uint8Array(dark.length);
  for (let i=0; i<dark.length; i++) dark[i] = data[4*i] + data[4*i+1] + data[4*i+2] < 450;
  function detect(offset, stride, count, minimum) {
    let start = 0;
    for (let j=0; j<=count; j++) {
      if (j < count && dark[offset + stride*j]) continue;
      if (j - start > minimum) {
        for (let k=start; k<j; k++) lines[offset + stride*k] = 1;
      }
      start = j + 1;
    }
  }
  for (let y=0; y<height; y++) detect(y*width, 1, width, width*0.075);
  for (let x=0; x<width; x++) detect(x, width, height, Math.max(height*0.038, width*0.04));
  if (!lines.includes(1)) return false;
  for (let i=0; i<dark.length; i++) {
    data[i*4] = data[i*4+1] = data[i*4+2] = dark[i] && !lines[i] ? 0 : 255;
  }
  ctx.putImageData(pixels,0,0);
  return true;
}

async function recognizePages(onProgress, work) {
  onProgress('Loading English text recognition…');
  const ocr = await getOCR();
  const worker = await ocr.createWorker('eng', 1, {
    workerPath: vendor + 'worker.min.js', workerBlobURL: false,
    corePath: vendor + 'core', langPath: vendor.slice(0,-1),
    logger: msg => {
      if (msg.status === 'recognizing text') onProgress('Reading image… ' + Math.round(msg.progress * 100) + '%');
    }
  });
  try {
    await worker.setParameters({tessedit_pageseg_mode: '6'});
    return await work(async canvas => {
      const {data} = await worker.recognize(canvas, {}, {text:true, tsv:true});
      if (!chartRows(data.tsv || '')) {
        const text = tidy(data.text).trim();
        const count = parseRates(text).length;
        if (count >= 2 || !removeRules(canvas)) return text;
        const retry = tidy((await worker.recognize(canvas)).data.text).trim();
        return parseRates(retry).length > count ? retry : text;
      }
      // Sparse text mode handles isolated numerical labels better. Dense
      // mode preserves the small model/version names beneath the bars.
      await worker.setParameters({tessedit_pageseg_mode: '11'});
      const sparse = await worker.recognize(canvas, {}, {text:false, tsv:true});
      await worker.setParameters({tessedit_pageseg_mode: '6'});
      return chartRows(data.tsv, sparse.data.tsv || '') || tidy(data.text).trim();
    });
  } finally {
    await worker.terminate();
  }
}

function imageCanvas(width, height) {
  const scale = Math.min(3200/width, 4000/height, Math.sqrt(9500000/(width*height)), 3);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  return canvas;
}

async function imageText(file, onProgress) {
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const canvas = imageCanvas(image.naturalWidth, image.naturalHeight);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await recognizePages(onProgress, read => read(canvas));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readPdf(file, first, last, ocr, onProgress) {
  onProgress('Opening PDF…');
  const pdf = await import(vendor + 'pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc = vendor + 'pdf.worker.mjs';
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported:false, useWorkerFetch:false, useSystemFonts:true
  });
  try {
    const doc = await task.promise;
    first = Number(first || 1);
    last = Number(last || doc.numPages);
    if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > doc.numPages)
      throw new Error('Choose a page or range from 1 to ' + doc.numPages + '.');
    async function collect(recognize) {
      const pages = [];
      for (let n = first; n <= last; n++) {
        onProgress('Reading page ' + n + ' of ' + last + '…');
        const page = await doc.getPage(n);
        let text;
        if (recognize) {
          const viewport = page.getViewport({scale: 1});
          const canvas = imageCanvas(viewport.width * 2, viewport.height * 2);
          const scaled = page.getViewport({scale: canvas.width / viewport.width});
          await page.render({canvas, canvasContext:canvas.getContext('2d'), viewport:scaled}).promise;
          text = await recognize(canvas);
          canvas.width = canvas.height = 0;
        } else {
          text = pdfText((await page.getTextContent()).items);
        }
        pages.push({page:n, text});
        page.cleanup();
      }
      return pages;
    }
    return ocr ? await recognizePages(onProgress, collect) : await collect(null);
  } finally {
    await task.destroy();
  }
}

export async function readFile(file, {start, end, ocr=false, onProgress=()=>{}} = {}) {
  if (!file) throw new Error('Choose a file to read.');
  const suffix = file.name.split('.').pop().toLowerCase();
  if (file.type === 'application/pdf' || suffix === 'pdf') return readPdf(file, start, end, ocr, onProgress);
  if (['jpg','jpeg','png','webp'].includes(suffix) || /^image\/(png|jpeg|webp)$/.test(file.type))
    return [{page:1, text:await imageText(file, onProgress)}];
  if (!['txt','md','csv','tsv','markdown'].includes(suffix) && !/^text\/(plain|csv|markdown|tab-separated-values)$/.test(file.type))
    throw new Error('Choose a PDF, PNG, JPEG, WebP, text, Markdown, CSV or TSV file.');
  return (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g,'\n').split('\f')
    .map((text, i) => ({page:i+1, text}));
}
