/**
 * Pengelola font Arab & unggahan font kustom (TTF, OTF, WOFF2) — DEC-11.
 * - Tidak menyertakan file font berlisensi tanpa hak penggunaan.
 * - Mengganti font tidak pernah mengubah isi teks dokumen.
 */

import { getAllRecords, putRecord, deleteRecord, STORES } from '../../../services/storage.js';
import { generateId, nowIso } from '../../../utils/id.js';

export const BUILTIN_FONTS = [
  {
    id: 'naskh',
    name: 'Naskh (Standar)',
    style: 'Naskh',
    cssFamily: '"Amiri", "Traditional Arabic", "Noto Naskh Arabic", "Simplified Arabic", "Segoe UI", serif',
    description: 'Jelas dan seimbang untuk penulisan qasidah & bacaan harian.',
  },
  {
    id: 'thuluth',
    name: 'Thuluth',
    style: 'Thuluth',
    cssFamily: '"Aref Ruqaa", "DecoType Thuluth", "Traditional Arabic", "Noto Naskh Arabic", serif',
    description: 'Karakter kaligrafi klasik yang anggun untuk judul dan bait.',
  },
  {
    id: 'diwani',
    name: 'Diwani',
    style: 'Diwani',
    cssFamily: '"Diwani Letter", "DecoType Naskh", "Amiri", "Traditional Arabic", serif',
    description: 'Gaya mengalir untuk tampilan artistik dan undangan.',
  },
  {
    id: 'ruqah',
    name: "Ruq'ah",
    style: "Ruq'ah",
    cssFamily: '"Aref Ruqaa", "Noto Nastaliq Urdu", "Arabic Typesetting", "Traditional Arabic", sans-serif',
    description: 'Ringkas dan menyerupai tulisan tangan rapi.',
  },
  {
    id: 'kufi',
    name: 'Kufi',
    style: 'Kufi',
    cssFamily: '"Noto Kufi Arabic", "Reem Kufi", "Tahoma", "Arial", sans-serif',
    description: 'Geometris dan tegas untuk tajuk serta tata letak modern.',
  },
];

const ALLOWED_EXTENSIONS = ['.ttf', '.otf', '.woff2'];
const MAX_FONT_BYTES = 10 * 1024 * 1024; // 10 MB

const loadedFontIds = new Set();

export function validateFontFile(file) {
  if (!file) return { valid: false, error: 'File font belum dipilih.' };
  const lower = file.name.toLowerCase();
  const matched = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!matched) {
    return {
      valid: false,
      error: 'Format font tidak didukung. Gunakan file .ttf, .otf, atau .woff2.',
    };
  }
  if (file.size > MAX_FONT_BYTES) {
    return { valid: false, error: 'Ukuran font melebihi batas aman 10 MB.' };
  }
  return { valid: true };
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function listCustomFonts() {
  const all = await getAllRecords(STORES.ATTACHMENTS);
  return all.filter((a) => a.ownerType === 'custom_font');
}

export async function registerCustomFontFace(record) {
  if (!record || loadedFontIds.has(record.id)) return true;
  if (typeof FontFace === 'undefined' || !document.fonts) return false;
  try {
    const buffer = base64ToArrayBuffer(record.dataBase64);
    const face = new FontFace(record.fontFamily, buffer);
    await face.load();
    document.fonts.add(face);
    loadedFontIds.add(record.id);
    return true;
  } catch {
    return false;
  }
}

export async function uploadCustomFont(file) {
  const check = validateFontFile(file);
  if (!check.valid) throw new Error(check.error);

  const buffer = await file.arrayBuffer();
  const baseName = file.name.replace(/\.(ttf|otf|woff2)$/i, '').replace(/[^\w\- ]+/g, '').trim() || 'Font Kustom';
  const id = generateId('font');
  const fontFamily = `QasidahCustom_${id.replace(/[^a-zA-Z0-9_]/g, '_')}`;

  const record = {
    id,
    ownerType: 'custom_font',
    ownerId: 'global',
    name: baseName,
    filename: file.name,
    fontFamily,
    mimeType: file.type || 'font/octet-stream',
    sizeBytes: file.size,
    dataBase64: arrayBufferToBase64(buffer),
    createdAt: nowIso(),
  };

  const ok = await registerCustomFontFace(record);
  if (!ok) {
    throw new Error('Browser tidak dapat memuat file font ini. Pastikan file tidak rusak.');
  }

  await putRecord(STORES.ATTACHMENTS, record);
  return record;
}

export async function deleteCustomFont(id) {
  loadedFontIds.delete(id);
  return deleteRecord(STORES.ATTACHMENTS, id);
}

export async function getAllAvailableFonts() {
  const custom = await listCustomFonts();
  for (const font of custom) {
    await registerCustomFontFace(font);
  }
  return [
    ...BUILTIN_FONTS,
    ...custom.map((f) => ({
      id: f.id,
      name: `${f.name} (Kustom)`,
      style: 'Kustom',
      cssFamily: `"${f.fontFamily}", "Traditional Arabic", serif`,
      description: `Font lokal diunggah (${f.filename}).`,
      isCustom: true,
    })),
  ];
}

export function resolveFontCss(fontId, availableFonts = BUILTIN_FONTS) {
  const found = availableFonts.find((f) => f.id === fontId);
  return found ? found.cssFamily : BUILTIN_FONTS[0].cssFamily;
}
