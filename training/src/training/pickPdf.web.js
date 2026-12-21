// The worker and the PDF reader are bundled with the web app. Never send
// a file name, an object URL or the file itself to a remote PDF service.
import { getDocument } from 'unpdf/pdfjs';
import { pdfRows } from './pdfRows.js';

const limit = { bytes: 32 * 1024 * 1024, pages: 80, characters: 600000 };
const failure = code => Object.assign(new Error(code), { code });

function chooseFile() {
  return new Promise((resolve, reject) => {
    // A new input lets the same document be selected on the next import.
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf,.pdf';
    input.hidden = true;
    document.body.appendChild(input);
    let timer;
    const clear = () => {
      window.removeEventListener('focus', onFocus);
      clearTimeout(timer);
      input.remove();
    };
    const finish = () => {
      const file = input.files?.[0] ?? null;
      clear();
      resolve(file);
    };
    // Some older desktop browsers omit the cancel event. Wait until after
    // the change event has had a chance to deliver the selected file.
    function onFocus() { timer = setTimeout(finish, 600); }
    if (!('oncancel' in input)) window.addEventListener('focus', onFocus, {once:true});
    input.onchange = finish;
    input.oncancel = finish;
    try { input.click(); } catch { clear(); reject(failure('PDF_READ_ERROR')); }
  });
}

async function pageText(page, remaining) {
  const viewport = page.getViewport({ scale: 1 });
  const reader = page.streamTextContent().getReader();
  const cells = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const item of value.items) {
        if (!item.str) continue;
        length += item.str.length;
        if (length > remaining) throw failure('PDF_TOO_LARGE');
        const text = item.str.trim();
        if (!text) continue;
        const [x,y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        cells.push({x,y,text,width:item.width,height:item.height || 10,
          spaceBefore:/^\s/.test(item.str),spaceAfter:/\s$/.test(item.str)});
      }
    }
    return pdfRows(cells);
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
    page.cleanup();
  }
}

export async function readPdf(file) {
  if (file.size > limit.bytes) throw failure('PDF_TOO_LARGE');
  let task;
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    if (!new TextDecoder().decode(data.subarray(0, 1024)).includes('%PDF-')) {
      throw failure('PDF_READ_ERROR');
    }
    task = getDocument({data, useWorkerFetch:false, useWasm:false,
      disableFontFace:true, isEvalSupported:false, verbosity:0});
    const doc = await task.promise;
    if (doc.numPages > limit.pages) throw failure('PDF_TOO_LARGE');
    const pages = [];
    let remaining = limit.characters - doc.numPages + 1;
    for (let i = 1; i <= doc.numPages; i++) {
      const text = await pageText(await doc.getPage(i), remaining);
      remaining -= text.length;
      if (remaining < 0) throw failure('PDF_TOO_LARGE');
      pages.push(text);
    }
    if (!pages.some(Boolean)) throw failure('PDF_NO_TEXT');
    return {name:file.name, text:pages.join('\f'), partial:pages.some(page => !page)};
  } catch (error) {
    if (error?.name === 'PasswordException') throw failure('PDF_ENCRYPTED');
    if (String(error?.code).startsWith('PDF_')) throw error;
    throw failure('PDF_READ_ERROR');
  } finally {
    if (task) await task.destroy().catch(() => {});
  }
}

export async function pickPdf() {
  const file = await chooseFile();
  return file ? readPdf(file) : null;
}
