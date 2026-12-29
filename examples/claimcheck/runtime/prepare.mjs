// Ship just the browser engines. No document goes to a remote PDF or OCR service.
import { mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root=fileURLToPath(new URL('.',import.meta.url));
const out=join(root,'../../../public/claimcheck-vendor');
mkdirSync(join(out,'core'),{recursive:true});
const copy=(src,dest)=>copyFileSync(join(root,'node_modules',src),join(out,dest));
for (const name of ['pdf','pdf.worker']) copy('pdfjs-dist/legacy/build/'+name+'.min.mjs',name+'.mjs');
for (const name of ['worker.min.js','tesseract.min.js','worker.min.js.LICENSE.txt','tesseract.min.js.LICENSE.txt']) copy('tesseract.js/dist/'+name,name);
for (const name of ['tesseract-core-lstm','tesseract-core-simd-lstm','tesseract-core','tesseract-core-simd'])
  copy('tesseract.js-core/'+name+'.wasm.js','core/'+name+'.wasm.js');
copy('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz','eng.traineddata.gz');
for (const pkg of ['tesseract.js','pdfjs-dist','tesseract.js-core']) copy(pkg+(pkg==='tesseract.js'?'/LICENSE.md':'/LICENSE'),pkg+'-LICENSE.txt');
copyFileSync(join(root,'../check.js'),join(out,'check.js'));
