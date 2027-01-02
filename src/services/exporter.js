/**
 * Layanan Ekspor Dokumen Qasidah (100% offline, ukuran kertas default A4).
 * Format yang didukung:
 * - Microsoft Word (.docx — OOXML asli, ukuran A4, RTL)
 * - PDF (.pdf — melalui jendela cetak browser RTL selectable, ukuran A4)
 * - HTML mandiri (.html — RTL, ukuran A4)
 * - Teks Biasa (.txt — UTF-8 dengan BOM agar nyaman di Windows/Notepad)
 * - Markdown (.md — UTF-8)
 * - JSON (.json — dokumen lengkap dengan riwayat revisi)
 */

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
