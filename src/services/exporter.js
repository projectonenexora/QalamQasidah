/**
 * Layanan Ekspor Dokumen Qasidah (100% offline, ukuran kertas default A4).
 * Format yang didukung:
 * - Microsoft Word (.doc — Word-compatible HTML RTL, ukuran A4)
 * - PDF (.pdf — melalui jendela cetak browser RTL selectable, ukuran A4)
 * - HTML mandiri (.html — RTL, ukuran A4)
 * - Teks Biasa (.txt — UTF-8 dengan BOM agar nyaman di Windows/Notepad)
 * - Markdown (.md — UTF-8)
 * - JSON (.json — dokumen lengkap dengan riwayat revisi)
 */

import { escapeHtml } from '../utils/dom.js';
import { formatTanggalID } from '../utils/id.js';
import { buildArabicTextPdfHtml, openPrintablePdfWindow } from './pdf.js';
import { buildDocxBytes } from './docx.js';

function sanitizeFilename(title) {
  return (
    String(title || 'qasidah')
      .replace(/[\\/:*?"<>|]+/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'qasidah'
  );
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildWordDocHtml(
  doc,
  {
    pageSize = 'A4',
    fontName = 'Amiri (Naskh Klasik)',
    fontCss = "'Amiri','Traditional Arabic','Noto Naskh Arabic',serif",
    harakatFontName = 'Ikuti Font Utama',
  } = {}
) {
  const safeTitle = escapeHtml(doc?.title || 'Qasidah');
  const safeCategory = escapeHtml(doc?.category || 'Umum');
  const safeFontName = escapeHtml(fontName);
  const safeHarakatName = escapeHtml(harakatFontName);
  const tags = Array.isArray(doc?.tags) && doc.tags.length ? escapeHtml(doc.tags.join(', ')) : '—';
  const paragraphs = String(doc?.content || '')
    .split(/\n/)
    .map(
      (line) =>
        `<p dir="rtl" style="font-family:${escapeHtml(fontCss)};font-size:20pt;line-height:2;text-align:right;margin:0 0 8pt 0;">${escapeHtml(line) || '&nbsp;'}</p>`
    )
    .join('\n');

  // Word-compatible A4 XML namespace & @page sizing
  const sizeCss = pageSize === 'A5' ? '148mm 210mm' : pageSize === 'Letter' ? '216mm 279mm' : '210mm 297mm';

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40" lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page {
      size: ${sizeCss};
      margin: 20mm 18mm 20mm 18mm;
    }
    body {
      font-family: ${escapeHtml(fontCss)};
      direction: rtl;
      color: #111111;
    }
    .doc-header {
      text-align: center;
      border-bottom: 1pt solid #CCCCCC;
      padding-bottom: 8pt;
      margin-bottom: 16pt;
    }
    .doc-title {
      font-size: 24pt;
      font-weight: bold;
      margin: 0 0 4pt 0;
    }
    .doc-meta {
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 8.5pt;
      color: #555555;
      direction: ltr;
      margin: 0;
    }
    .doc-footer {
      margin-top: 24pt;
      padding-top: 6pt;
      border-top: 0.75pt solid #DDDDDD;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 8pt;
      color: #666666;
      direction: ltr;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="doc-header">
    <h1 class="doc-title" dir="rtl">${safeTitle}</h1>
    <p class="doc-meta">Kategori: ${safeCategory} | Tag: ${tags} | Versi: v${doc?.version || 1} | Kertas: ${pageSize}</p>
  </div>
  ${paragraphs}
  <div class="doc-footer">
    Font: ${safeFontName} &middot; Style Harakat: ${safeHarakatName} &middot; Kertas: ${pageSize}<br/>
    Jika tampilan huruf berubah saat dibuka di Word, instal font "${safeFontName}" pada perangkat Anda.
  </div>
</body>
</html>`;
}

export function buildTxtContent(
  doc,
  { fontName = 'Amiri (Naskh Klasik)', harakatFontName = 'Ikuti Font Utama' } = {}
) {
  return [
    doc?.title || 'Qasidah',
    `Kategori: ${doc?.category || 'Umum'} | Versi: v${doc?.version || 1}`,
    `Font: ${fontName} | Style Harakat: ${harakatFontName}`,
    `Diperbarui: ${formatTanggalID(doc?.updatedAt)}`,
    '—'.repeat(32),
    '',
    doc?.content || '',
  ].join('\n');
}

export function buildMarkdownContent(
  doc,
  { fontName = 'Amiri (Naskh Klasik)', harakatFontName = 'Ikuti Font Utama' } = {}
) {
  const tags = Array.isArray(doc?.tags) && doc.tags.length ? doc.tags.join(', ') : '—';
  return [
    `# ${doc?.title || 'Qasidah'}`,
    '',
    `- **Kategori**: ${doc?.category || 'Umum'}`,
    `- **Tag**: ${tags}`,
    `- **Font**: ${fontName} (Harakat: ${harakatFontName})`,
    `- **Versi**: v${doc?.version || 1}`,
    `- **Diperbarui**: ${formatTanggalID(doc?.updatedAt)}`,
    '',
    '---',
    '',
    doc?.content || '',
    '',
  ].join('\n');
}

export function exportDocument(
  doc,
  format,
  {
    revisions = [],
    pageSize = 'A4',
    fontName = 'Amiri (Naskh Klasik)',
    fontCss = "'Amiri','Traditional Arabic','Noto Naskh Arabic',serif",
    harakatFontName = 'Ikuti Font Utama',
  } = {}
) {
  if (!doc) throw new Error('Dokumen tidak ditemukan.');
  const base = sanitizeFilename(doc.title);
  const footerInfo = `${doc.category || 'Umum'} | Font: ${fontName} (Harakat: ${harakatFontName})`;

  switch (format) {
    case 'docx': {
      const bytes = buildDocxBytes(doc, { pageSize, fontName, fontCss, harakatFontName });
      triggerDownload(
        new Blob([bytes], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
        `${base}.docx`
      );
      return `${base}.docx`;
    }
    case 'word': {
      const html = '\ufeff' + buildWordDocHtml(doc, { pageSize, fontName, fontCss, harakatFontName });
      triggerDownload(
        new Blob([html], { type: 'application/msword;charset=utf-8' }),
        `${base}.doc`
      );
      return `${base}.doc`;
    }
    case 'pdf': {
      const html = buildArabicTextPdfHtml({
        title: doc.title,
        content: doc.content,
        fontFamily: fontCss,
        pageSize,
        marginMm: 18,
        headerText: 'QASIDAH STUDIO',
        footerText: footerInfo,
      });
      openPrintablePdfWindow(html);
      return `${base}.pdf (pratinjau cetak)`;
    }
    case 'html': {
      const html = buildArabicTextPdfHtml({
        title: doc.title,
        content: doc.content,
        fontFamily: fontCss,
        pageSize,
        marginMm: 18,
        headerText: 'QASIDAH STUDIO',
        footerText: footerInfo,
      });
      triggerDownload(
        new Blob([html], { type: 'text/html;charset=utf-8' }),
        `${base}.html`
      );
      return `${base}.html`;
    }
    case 'txt': {
      const txt = '\ufeff' + buildTxtContent(doc, { fontName, harakatFontName });
      triggerDownload(
        new Blob([txt], { type: 'text/plain;charset=utf-8' }),
        `${base}.txt`
      );
      return `${base}.txt`;
    }
    case 'md': {
      const md = buildMarkdownContent(doc, { fontName, harakatFontName });
      triggerDownload(
        new Blob([md], { type: 'text/markdown;charset=utf-8' }),
        `${base}.md`
      );
      return `${base}.md`;
    }
    case 'json': {
      const payload = {
        format: 'qasidah-studio-document',
        exportedAt: new Date().toISOString(),
        typography: { pageSize, fontName, harakatFontName },
        document: doc,
        revisions,
      };
      triggerDownload(
        new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
        `${base}.json`
      );
      return `${base}.json`;
    }
    default:
      throw new Error(`Format ekspor tidak dikenali: ${format}`);
  }
}
