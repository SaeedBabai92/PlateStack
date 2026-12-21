import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfRows } from '../src/training/pdfRows.js';
import { readPdf } from '../src/training/pickPdf.web.js';

// Keep tests independent of personal programs. These tiny ASCII pages form
// a real PDF with its own cross-reference table, not a mock of the PDF reader.
function sample(pages) {
  const refs = pages.map((_, i) => (4 + 2*i) + ' 0 R').join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + refs + '] >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  for (const [i, text] of pages.entries()) {
    const stream = text ? 'BT /F1 12 Tf 25 720 Td (' + text + ') Tj ET\n' : '';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] ' +
      '/Resources << /Font << /F1 3 0 R >> >> /Contents ' + (5 + 2*i) + ' 0 R >>');
    objects.push('<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream');
  }
  let contents = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f '];
  for (const [i, object] of objects.entries()) {
    offsets.push(String(contents.length).padStart(10, '0') + ' 00000 n ');
    contents += (i+1) + ' 0 obj\n' + object + '\nendobj\n';
  }
  const start = contents.length;
  contents += 'xref\n0 ' + offsets.length + '\n' + offsets.join('\n') +
    '\ntrailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n';
  return new File([contents], 'Training.pdf', { type:'application/pdf' });
}

test('a PDF can be read repeatedly, preserving page boundaries and flagging unreadable pages', async () => {
  const file = sample(['A1 Bench press 4 x 8', '', 'A2 Row 4 x 10']);
  const expected = {name:'Training.pdf', text:'A1 Bench press 4 x 8\f\fA2 Row 4 x 10', partial:true};
  assert.deepEqual(await readPdf(file), expected);
  assert.deepEqual(await readPdf(file), expected);
});

test('blank, malformed and oversized PDFs cannot silently become plans', async () => {
  await assert.rejects(readPdf(sample([''])), { code:'PDF_NO_TEXT' });
  await assert.rejects(readPdf(new File(['not a PDF'], 'fake.pdf')), { code:'PDF_READ_ERROR' });
  await assert.rejects(readPdf({size:32*1024*1024+1}), { code:'PDF_TOO_LARGE' });
  await assert.rejects(readPdf(sample(Array(81).fill('Day 1'))), { code:'PDF_TOO_LARGE' });
});

const cell = (x,y,text) => ({x,y,text,width:text.length*5,height:10});

test('a multi-line exercise aligns with its tag, set count and rest, without consuming the next row', () => {
  assert.equal(pdfRows([
    cell(150,10,'4'), cell(48,4,'Bench'), cell(52,16,'press'), cell(15,10,'A1'),
    cell(180,10,'8'), cell(210,10,'-'), cell(15,55,'A2'), cell(50,55,'Row'),
    cell(150,55,'4'), cell(180,55,'10'), cell(210,55,'90')
  ]), 'A1 Bench press 4 8 -\nA2 Row 4 10 90');
});

test('a two-column program reads each exercise with its own sets', () => {
  const rows = pdfRows([
    cell(35,10,'Day 1'), cell(40,40,'1. Press'), cell(245,40,'2. Row'),
    cell(40,55,'Set 1: 10'), cell(245,55,'Set 1: 15'),
    cell(40,70,'Set 2: 8'), cell(245,70,'Set 2: 12')
  ]);
  assert.equal(rows, 'Day 1\n1. Press\nSet 1: 10\nSet 2: 8\n2. Row\nSet 1: 15\nSet 2: 12');
});
