import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ARABIC_HARAKAT,
  splitArabicClusters,
  joinArabicClusters,
  getMarksBeforeCursor,
  applyHarakatLimit,
  insertAtCursor,
  backspaceAtCursor,
  normalizeArabicForSearch,
  inspectArabicSequence,
} from '../../src/utils/arabic.js';
import {
  computeChecksum,
  canonicalizeData,
  BACKUP_FORMAT,
  validateBackup,
} from '../../src/services/backup.js';
import {
  buildArabicTextPdfHtml,
  buildManuscriptPdfHtml,
} from '../../src/services/pdf.js';
import { detectUncertainSpans } from '../../src/services/ocr.js';
import { validateFontFile } from '../../src/modules/arabic-editor/typography/fonts.js';
import { validateImageFile } from '../../src/services/manuscripts.js';
import {
  buildWordDocHtml,
  buildTxtContent,
  buildMarkdownContent,
} from '../../src/services/exporter.js';
import { buildDocxBytes } from '../../src/services/docx.js';

test('Unicode & Harakat: menyisipkan fathah tepat pada posisi kursor tanpa merusak huruf', () => {
  const base = 'بسم';
  const fathah = ARABIC_HARAKAT.find((h) => h.id === 'fathah').char; // \u064E
  const res = insertAtCursor(base, fathah, 1, 1);
  assert.equal(res.value, 'ب\u064Eسم');
  assert.equal(res.cursorStart, 2);
  assert.equal(res.cursorEnd, 2);
});

test('Unicode & Harakat: tidak menghapus harakat sebelumnya saat menyisipkan shaddah + fathah', () => {
  const kasrah = ARABIC_HARAKAT.find((h) => h.id === 'kasrah').char;
  const shaddah = ARABIC_HARAKAT.find((h) => h.id === 'shaddah').char;
  const fathah = ARABIC_HARAKAT.find((h) => h.id === 'fathah').char;
  let state = insertAtCursor('رب', shaddah, 2, 2);
  state = insertAtCursor(state.value, fathah, state.cursorStart, state.cursorEnd);
  state = insertAtCursor(state.value, kasrah, state.cursorStart, state.cursorEnd);
  assert.equal(state.value, `رب${shaddah}${fathah}${kasrah}`);
  assert.equal(inspectArabicSequence(state.value).harakatCount, 3);
});

test('Backspace aman pada posisi kursor & rentang seleksi', () => {
  const r1 = backspaceAtCursor('مرحبا', 2, 2);
  assert.equal(r1.value, 'محبا');
  assert.equal(r1.cursorStart, 1);
  const r2 = backspaceAtCursor('مرحبا', 1, 4);
  assert.equal(r2.value, 'ما');
});

test('Normalisasi pencarian Arab tidak mengubah teks asli', () => {
  const original = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ';
  const norm = normalizeArabicForSearch(original, true);
  assert.equal(original, 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ');
  assert.ok(norm.includes('بسم'));
  assert.ok(norm.includes('الرحمن'));
});

test('Validasi backup menerima checksum SHA-256 valid dan menolak file termodifikasi', async () => {
  const data = {
    documents: [{ id: 'doc_1', title: 'Uji', content: 'سلام' }],
    revisions: [],
    settings: [],
    metadata: [],
    manuscripts: [],
    ocr_results: [],
    attachments: [],
    groups: [],
    group_members: [],
    sharing_permissions: [],
    sync_queue: [],
  };
  const checksum = await computeChecksum(canonicalizeData(data));
  const validBackup = {
    manifest: {
      format: BACKUP_FORMAT,
      formatVersion: 1,
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      checksum,
    },
    data,
  };

  const ok = await validateBackup(JSON.stringify(validBackup));
  assert.equal(ok.valid, true);
  assert.equal(ok.checksumVerified, true);
  assert.equal(ok.totalRecords, 1);

  // Tamper test
  const tampered = structuredClone(validBackup);
  tampered.data.documents[0].title = 'Diubah!';
  const bad = await validateBackup(JSON.stringify(tampered));
  assert.equal(bad.valid, false);
  assert.match(bad.error, /Checksum tidak cocok/);

  // Corrupt JSON test
  const corrupt = await validateBackup('{bukan json');
  assert.equal(corrupt.valid, false);
});

test('Deteksi karakter OCR tidak pasti', () => {
  const spans = detectUncertainSpans('سَلامٌ [?] وَرَحْمَةُ __');
  assert.equal(spans.length, 2);
  assert.equal(spans[0].token, '[?]');
  assert.equal(spans[1].token, '__');
});

test('Generator PDF menghasilkan HTML RTL Arab selectable & PDF manuskrip multi-halaman', () => {
  const txtPdf = buildArabicTextPdfHtml({
    title: 'Uji Qasidah',
    content: 'بِسْمِ اللّٰهِ',
    pageSize: 'A4',
  });
  assert.ok(txtPdf.includes('dir="rtl"'));
  assert.ok(txtPdf.includes('بِسْمِ اللّٰهِ'));
  assert.ok(txtPdf.includes('size: A4'));

  const msPdf = buildManuscriptPdfHtml({
    title: 'Manuskrip Uji',
    pages: [
      { title: 'Hal 1', dataUrl: 'data:image/png;base64,AA==', isOriginal: true },
      { title: 'Hal 2', dataUrl: 'data:image/png;base64,AA==', isOriginal: false },
    ],
  });
  assert.ok(msPdf.includes('Asli (Immutable)'));
  assert.ok(msPdf.includes('Turunan Hasil Proses'));
});

test('Validasi format font & gambar', () => {
  assert.equal(validateFontFile({ name: 'Amiri.ttf', size: 1024 }).valid, true);
  assert.equal(validateFontFile({ name: 'Kufi.woff2', size: 2048 }).valid, true);
  assert.equal(validateFontFile({ name: 'malware.exe', size: 100 }).valid, false);

  assert.equal(validateImageFile({ type: 'image/png', size: 1024 }).valid, true);
  assert.equal(validateImageFile({ type: 'image/svg+xml', size: 1024 }).valid, false);
});

test('Cluster huruf Arab (Tap-to-Vowelize) menjaga round-trip Unicode utuh', () => {
  const sample = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ';
  const clusters = splitArabicClusters(sample);
  assert.equal(joinArabicClusters(clusters), sample);
  const shaddahCluster = clusters.find((c) => c.marks.includes('\u0651'));
  assert.ok(shaddahCluster);
  assert.equal(shaddahCluster.isArabicLetter, true);
});

test('Batas maksimal 2 harakat per huruf', () => {
  const shaddah = '\u0651';
  const fathah = '\u064E';
  const kasrah = '\u0650';
  const r1 = applyHarakatLimit('', shaddah);
  assert.equal(r1.allowed, true);
  const r2 = applyHarakatLimit(r1.marks, fathah);
  assert.equal(r2.allowed, true);
  assert.equal(r2.marks, `${shaddah}${fathah}`);
  const dup = applyHarakatLimit(r1.marks, shaddah);
  assert.equal(dup.allowed, false);
  const r3 = applyHarakatLimit(r2.marks, kasrah);
  assert.equal(r3.allowed, false);
  assert.match(r3.reason, /Maksimal 2 harakat/);
  assert.equal(getMarksBeforeCursor(`ب${shaddah}${fathah}`, 3), `${shaddah}${fathah}`);
});

test('Ekspor Word (.doc A4 RTL), TXT, dan Markdown', () => {
  const doc = { title: 'Uji Ekspor', category: 'Shalawat', tags: ['uji'], version: 2, content: 'بِسْمِ اللّٰهِ' };
  const word = buildWordDocHtml(doc, { fontName: 'Scheherazade New', harakatFontName: 'Amiri (Naskh Klasik)' });
  assert.ok(word.includes('210mm 297mm'));
  assert.ok(word.includes('dir="rtl"'));
  assert.ok(word.includes('بِسْمِ اللّٰهِ'));
  assert.ok(word.includes('Font: Scheherazade New'));
  assert.ok(word.includes('Style Harakat: Amiri (Naskh Klasik)'));
  assert.ok(buildTxtContent(doc, { fontName: 'Scheherazade New' }).includes('Font: Scheherazade New'));
  assert.ok(buildMarkdownContent(doc, { fontName: 'Scheherazade New' }).includes('Font**: Scheherazade New'));
});

test('Generator .docx (OOXML) menghasilkan arsip ZIP valid A4 RTL dengan info font', () => {
  const bytes = buildDocxBytes(
    { title: 'Qasidah DOCX', category: 'Maulid', tags: ['a'], version: 1, content: 'بِسْمِ اللّٰهِ' },
    { pageSize: 'A4', fontName: 'Amiri (Naskh Klasik)', harakatFontName: 'Scheherazade New' }
  );
  // Verifikasi header magic ZIP: PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes('word/document.xml'));
  assert.ok(text.includes('w:w="11906" w:h="16838"'));
  assert.ok(text.includes('<w:bidi/>'));
  assert.ok(text.includes('بِسْمِ اللّٰهِ'));
  assert.ok(text.includes('Font: Amiri (Naskh Klasik)'));
  assert.ok(text.includes('Style Harakat: Scheherazade New'));
});
