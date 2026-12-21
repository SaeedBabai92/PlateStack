import { requireOptionalNativeModule } from 'expo';
import { pdfRows } from './pdfRows.js';

// A custom Android build includes the picker. Expo Go does not.
export async function pickPdf() {
  const reader = requireOptionalNativeModule('TrainingPdf');
  if (!reader) {
    throw Object.assign(new Error('PDF picker unavailable'), { code: 'PDF_UNAVAILABLE' });
  }
  const result = await reader.pickPdf();
  if (!result) return null;
  const {name, pages, ocr, partial} = result;
  const text = pages.map(({cells, raw}) => cells.length ? pdfRows(cells) : raw).join('\f');
  if (!text.trim()) throw Object.assign(new Error('No readable PDF text'), { code: 'PDF_NO_TEXT' });
  return {name, text, ocr, partial};
}
