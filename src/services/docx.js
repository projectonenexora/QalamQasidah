/**
 * Generator Microsoft Word .docx (OOXML) murni tanpa dependency eksternal.
 * - 100% offline di browser & Android.
 * - Menghasilkan arsip ZIP valid (PK\x03\x04) berisi WordprocessingML standar:
 *   * [Content_Types].xml
 *   * _rels/.rels
 *   * word/_rels/document.xml.rels
 *   * word/document.xml (A4, RTL <w:bidi/> & <w:rtl/>, font Arab aktif, info font footer)
 */

const encoder = new TextEncoder();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c ^= bytes[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function u16(n) {
  return [n & 0xff, (n >>> 8) & 0xff];
}

function u32(n) {
  return [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
}

function concatUint8(arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

/**
 * Membangun arsip ZIP standar (metode STORE / tanpa kompresi — kompatibel 100% dengan OOXML).
 * @param {Array<{name: string, data: string}>} files
 * @returns {Uint8Array}
 */
export function buildZipArchive(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.data);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array([
      0x50, 0x4b, 0x03, 0x04, // local file header signature
      ...u16(20),             // version needed to extract
      ...u16(0x0800),         // UTF-8 filename flag
      ...u16(0),              // compression method: STORE
      ...u16(0), ...u16(0),   // mod time/date
      ...u32(crc),
      ...u32(size),
      ...u32(size),
      ...u16(nameBytes.length),
      ...u16(0),              // extra length
    ]);

    localParts.push(localHeader, nameBytes, dataBytes);

    const centralHeader = new Uint8Array([
      0x50, 0x4b, 0x01, 0x02, // central file header signature
      ...u16(20),             // version made by
      ...u16(20),             // version needed
      ...u16(0x0800),         // UTF-8 filename flag
      ...u16(0),              // compression method: STORE
      ...u16(0), ...u16(0),   // mod time/date
      ...u32(crc),
      ...u32(size),
      ...u32(size),
      ...u16(nameBytes.length),
      ...u16(0),              // extra length
      ...u16(0),              // comment length
      ...u16(0),              // disk start
      ...u16(0),              // internal attrs
      ...u32(0),              // external attrs
      ...u32(offset),
    ]);

    centralParts.push(centralHeader, nameBytes);
    offset += localHeader.length + nameBytes.length + dataBytes.length;
  }

  const centralDir = concatUint8(centralParts);
  const endRecord = new Uint8Array([
    0x50, 0x4b, 0x05, 0x06,   // end of central dir signature
    ...u16(0), ...u16(0),     // disk numbers
    ...u16(files.length),
    ...u16(files.length),
    ...u32(centralDir.length),
    ...u32(offset),
    ...u16(0),                // comment length
  ]);

  return concatUint8([...localParts, centralDir, endRecord]);
}

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function extractPrimaryFontName(fontCss, fallback = 'Amiri') {
  const first = String(fontCss || '').split(',')[0] || '';
  const cleaned = first.replace(/["']/g, '').trim();
  return cleaned || fallback;
}

export function buildDocxBytes(
  doc,
  {
    pageSize = 'A4',
    fontName = 'Amiri (Naskh Klasik)',
    fontCss = "'Amiri','Traditional Arabic',serif",
    harakatFontName = 'Ikuti Font Utama',
  } = {}
) {
  const primaryFont = escapeXml(extractPrimaryFontName(fontCss));
  const safeTitle = escapeXml(doc?.title || 'Qasidah');
  const safeCategory = escapeXml(doc?.category || 'Umum');
  const tags = Array.isArray(doc?.tags) && doc.tags.length ? escapeXml(doc.tags.join(', ')) : '-';
  const safeFontName = escapeXml(fontName);
  const safeHarakatName = escapeXml(harakatFontName);

  // Ukuran kertas dalam twips (1 mm = 56.6929 twips)
  const dims =
    pageSize === 'A5'
      ? { w: 8391, h: 11906 }
      : pageSize === 'Letter'
        ? { w: 12240, h: 15840 }
        : { w: 11906, h: 16838 }; // A4 default (210 × 297 mm)

  const titleXml = `
    <w:p>
      <w:pPr><w:bidi/><w:jc w:val="center"/><w:spacing w:after="120"/></w:pPr>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="${primaryFont}" w:hAnsi="${primaryFont}" w:cs="${primaryFont}"/>
          <w:b/><w:bCs/><w:sz w:val="44"/><w:szCs w:val="44"/><w:rtl/>
        </w:rPr>
        <w:t>${safeTitle}</w:t>
      </w:r>
    </w:p>`;

  const metaXml = `
    <w:p>
      <w:pPr>
        <w:jc w:val="center"/>
        <w:pBdr><w:bottom w:val="single" w:sz="6" w:space="6" w:color="CCCCCC"/></w:pBdr>
        <w:spacing w:after="240"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:cs="Segoe UI"/>
          <w:color w:val="555555"/><w:sz w:val="17"/><w:szCs w:val="17"/>
        </w:rPr>
        <w:t>Kategori: ${safeCategory} | Tag: ${tags} | Versi: v${doc?.version || 1} | Kertas: ${pageSize}</w:t>
      </w:r>
    </w:p>`;

  const bodyLines = String(doc?.content || '')
    .split(/\n/)
    .map(
      (line) => `
    <w:p>
      <w:pPr>
        <w:bidi/>
        <w:jc w:val="right"/>
        <w:spacing w:after="140" w:line="420" w:lineRule="auto"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="${primaryFont}" w:hAnsi="${primaryFont}" w:cs="${primaryFont}"/>
          <w:sz w:val="36"/><w:szCs w:val="36"/><w:rtl/>
        </w:rPr>
        <w:t xml:space="preserve">${escapeXml(line)}</w:t>
      </w:r>
    </w:p>`
    )
    .join('');

  const footerXml = `
    <w:p>
      <w:pPr>
        <w:pBdr><w:top w:val="single" w:sz="4" w:space="6" w:color="DDDDDD"/></w:pBdr>
        <w:jc w:val="center"/>
        <w:spacing w:before="360"/>
      </w:pPr>
      <w:r>
        <w:rPr>
          <w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:cs="Segoe UI"/>
          <w:color w:val="666666"/><w:sz w:val="16"/><w:szCs w:val="16"/>
        </w:rPr>
        <w:t>Font: ${safeFontName} · Style Harakat: ${safeHarakatName} · Kertas: ${pageSize} — Instal font ini jika tampilan berubah di Word.</w:t>
      </w:r>
    </w:p>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${titleXml}
    ${metaXml}
    ${bodyLines}
    ${footerXml}
    <w:sectPr>
      <w:pgSz w:w="${dims.w}" w:h="${dims.h}"/>
      <w:pgMar w:top="1134" w:right="1021" w:bottom="1134" w:left="1021" w:header="708" w:footer="708" w:gutter="0"/>
      <w:bidi/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
</Relationships>`;

  return buildZipArchive([
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'word/_rels/document.xml.rels', data: docRelsXml },
    { name: 'word/document.xml', data: documentXml },
  ]);
}
