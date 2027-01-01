/**
 * Layanan Ekspor Dua Jenis PDF (DEC-04):
 * A. Arabic Text PDF — teks Arab selectable & searchable (shaping HarfBuzz/RTL native browser).
 * B. Manuscript Image PDF — berdasarkan gambar manuskrip asli atau turunan yang dipilih eksplisit.
 */

import { escapeHtml } from '../utils/dom.js';

export const PAGE_SIZES = Object.freeze({
  A4: { label: 'A4 (210 × 297 mm)', css: 'A4' },
  A5: { label: 'A5 (148 × 210 mm)', css: 'A5' },
  Letter: { label: 'Letter (216 × 279 mm)', css: 'Letter' },
});

export function buildArabicTextPdfHtml({
  title = 'Qasidah',
  content = '',
  fontFamily = '"Amiri", "Traditional Arabic", "Noto Naskh Arabic", serif',
  fontSize = 24,
  lineHeight = 2.1,
  textAlign = 'right',
  pageSize = 'A4',
  marginMm = 18,
  headerText = 'QASIDAH STUDIO',
  footerText = '',
  showPageNumbers = true,
}) {
  const safeSize = PAGE_SIZES[pageSize]?.css || 'A4';
  const safeMargin = Math.max(8, Math.min(40, Number(marginMm) || 18));
  const paragraphs = String(content || '')
    .split(/\n{1,}/)
    .map((line) => `<p class="pdf-line">${escapeHtml(line) || '&nbsp;'}</p>`)
    .join('\n');

  return `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)} — Arabic Text PDF</title>
    <style>
      @page {
        size: ${safeSize};
        margin: ${safeMargin}mm;
        @top-center {
          content: "${escapeHtml(headerText).replaceAll('"', '\\"')}";
          font-family: system-ui, sans-serif;
          font-size: 9pt;
          color: #555;
        }
        @bottom-center {
          content: "${escapeHtml(footerText).replaceAll('"', '\\"')}${showPageNumbers ? '  —  Halaman ' : ''}" ${showPageNumbers ? 'counter(page) " / " counter(pages)' : ''};
          font-family: system-ui, sans-serif;
          font-size: 9pt;
          color: #555;
        }
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        padding: 0;
        color: #111;
        background: #fff;
        direction: rtl;
        unicode-bidi: isolate;
        font-family: ${fontFamily};
      }
      .pdf-title {
        text-align: center;
        font-size: ${Math.max(18, Number(fontSize) + 4)}pt;
        margin: 0 0 14pt;
        padding-bottom: 8pt;
        border-bottom: 1px solid #ccc;
      }
      .pdf-body {
        font-size: ${Math.max(12, Number(fontSize) * 0.75)}pt;
        line-height: ${lineHeight};
        text-align: ${textAlign};
      }
      .pdf-line {
        margin: 0 0 8pt;
        white-space: pre-wrap;
      }
      @media screen {
        body { max-width: 210mm; margin: 16px auto; padding: 18mm; box-shadow: 0 4px 20px rgba(0,0,0,.1); }
      }
    </style>
  </head>
  <body>
    <h1 class="pdf-title">${escapeHtml(title)}</h1>
    <main class="pdf-body">${paragraphs}</main>
  </body>
</html>`;
}

export function buildManuscriptPdfHtml({
  title = 'Manuskrip Qasidah',
  pages = [], // [{ title, dataUrl, isOriginal, pageNumber }]
  pageSize = 'A4',
  marginMm = 12,
  showCaption = true,
}) {
  const safeSize = PAGE_SIZES[pageSize]?.css || 'A4';
  const safeMargin = Math.max(5, Math.min(35, Number(marginMm) || 12));
  const pageBlocks = pages
    .map(
      (p, idx) => `
        <section class="ms-page">
          <img src="${p.dataUrl}" alt="${escapeHtml(p.title || `Halaman ${idx + 1}`)}" />
          ${
            showCaption
              ? `<p class="ms-caption">Halaman ${idx + 1}: ${escapeHtml(p.title || '')} &middot; ${p.isOriginal ? 'Sumber: Asli (Immutable)' : 'Sumber: Turunan Hasil Proses'}</p>`
              : ''
          }
        </section>
      `
    )
    .join('\n');

  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)} — Manuscript Image PDF</title>
    <style>
      @page { size: ${safeSize}; margin: ${safeMargin}mm; }
      * { box-sizing: border-box; }
      body { margin: 0; padding: 0; background: #fff; color: #111; font-family: system-ui, sans-serif; }
      .ms-page {
        page-break-after: always;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 92vh;
      }
      .ms-page:last-child { page-break-after: auto; }
      .ms-page img {
        max-width: 100%;
        max-height: 86vh;
        object-fit: contain;
        border: 1px solid #ddd;
      }
      .ms-caption {
        margin: 8pt 0 0;
        font-size: 9pt;
        color: #555;
        text-align: center;
      }
    </style>
  </head>
  <body>
    ${pageBlocks}
  </body>
</html>`;
}

export function openPrintablePdfWindow(htmlContent) {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    throw new Error('Popup diblokir browser. Izinkan popup sementara untuk menyimpan sebagai PDF.');
  }
  win.document.open();
  win.document.write(htmlContent);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try {
      win.print();
    } catch {
      // Pengguna tetap dapat menekan Ctrl+P secara manual.
    }
  }, 450);
  return true;
}
