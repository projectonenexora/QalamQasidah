/**
 * Pengelola font Arab & unggahan font kustom (TTF, OTF, WOFF2) — DEC-11.
 * - Tidak menyertakan file font berlisensi tanpa hak penggunaan.
 * - Mengganti font tidak pernah mengubah isi teks dokumen.
 */

import { getAllRecords, putRecord, deleteRecord, STORES } from '../../../services/storage.js';
import { generateId, nowIso } from '../../../utils/id.js';

export const BUILTIN_FONTS = [
  // Naskh & Mushaf (Klasik)
  { id: 'naskh', name: 'Amiri (Naskh Klasik)', style: 'Naskh', cssFamily: '"Amiri", "Traditional Arabic", serif', description: 'Naskh klasik elegan untuk qasidah & kitab.' },
  { id: 'amiri_quran', name: 'Amiri Quran (Mushaf)', style: 'Mushaf', cssFamily: '"Amiri Quran", "Amiri", serif', description: 'Gaya mushaf Al-Qur’an dengan harakat seimbang.' },
  { id: 'scheherazade', name: 'Scheherazade New (Naskh)', style: 'Naskh', cssFamily: '"Scheherazade New", "Traditional Arabic", serif', description: 'Naskh tradisional jelas dengan harakat lengkap.' },
  { id: 'noto_naskh', name: 'Noto Naskh Arabic', style: 'Naskh', cssFamily: '"Noto Naskh Arabic", "Traditional Arabic", serif', description: 'Naskh modern tajam untuk layar Android.' },
  { id: 'lateef', name: 'Lateef (Naskh Halus)', style: 'Naskh', cssFamily: '"Lateef", "Traditional Arabic", serif', description: 'Naskh klasik ramping dan nyaman dibaca.' },
  { id: 'harmattan', name: 'Harmattan (Naskh Bulat)', style: 'Naskh', cssFamily: '"Harmattan", "Traditional Arabic", sans-serif', description: 'Naskh bulat lembut untuk teks panjang.' },
  { id: 'mirza', name: 'Mirza (Naskh Kaligrafi)', style: 'Naskh', cssFamily: '"Mirza", "Amiri", serif', description: 'Naskh bernuansa kaligrafi klasik.' },
  { id: 'katibeh', name: 'Katibeh (Naskh Puitis)', style: 'Naskh', cssFamily: '"Katibeh", "Amiri", serif', description: 'Anggun untuk judul dan bait syair.' },

  // Ruq'ah & Tulisan Tangan
  { id: 'ruqah', name: "Aref Ruqaa (Ruq'ah)", style: "Ruq'ah", cssFamily: '"Aref Ruqaa", "Traditional Arabic", serif', description: "Kaligrafi Ruq'ah klasik autentik." },
  { id: 'ruqah_ink', name: "Aref Ruqaa Ink (Tinta)", style: "Ruq'ah", cssFamily: '"Aref Ruqaa Ink", "Aref Ruqaa", serif', description: "Ruq'ah dengan efek goresan tinta." },
  { id: 'marhey', name: 'Marhey (Tulisan Tangan)', style: 'Handwriting', cssFamily: '"Marhey", "Aref Ruqaa", sans-serif', description: 'Gaya tulisan tangan santai & artistik.' },

  // Kufi & Geometris
  { id: 'kufi', name: 'Noto Kufi Arabic (Kufi)', style: 'Kufi', cssFamily: '"Noto Kufi Arabic", "Tahoma", sans-serif', description: 'Kufi modern geometris dan tegas.' },
  { id: 'reem_kufi', name: 'Reem Kufi (Kufi Klasik)', style: 'Kufi', cssFamily: '"Reem Kufi", "Noto Kufi Arabic", sans-serif', description: 'Kufi Fatimi klasik untuk judul.' },
  { id: 'reem_kufi_fun', name: 'Reem Kufi Fun', style: 'Kufi', cssFamily: '"Reem Kufi Fun", "Reem Kufi", sans-serif', description: 'Variasi Kufi dekoratif.' },

  // Nastaliq & Klasik Ekspresif
  { id: 'nastaliq', name: 'Noto Nastaliq Urdu', style: 'Nastaliq', cssFamily: '"Noto Nastaliq Urdu", "Amiri", serif', description: 'Gaya Nastaliq mengalir dan berseni.' },
  { id: 'gulzar', name: 'Gulzar (Nastaliq Halus)', style: 'Nastaliq', cssFamily: '"Gulzar", "Noto Nastaliq Urdu", serif', description: 'Nastaliq dekoratif untuk bait istimewa.' },
  { id: 'rakkas', name: 'Rakkas (Klasik Display)', style: 'Display', cssFamily: '"Rakkas", "Amiri", serif', description: 'Display tebal bernuansa klasik Arab.' },
  { id: 'el_messiri', name: 'El Messiri (Elegan)', style: 'Display', cssFamily: '"El Messiri", "Cairo", sans-serif', description: 'Perpaduan kaligrafi dan tipografi modern.' },
  { id: 'lalezar', name: 'Lalezar (Tebal Poster)', style: 'Display', cssFamily: '"Lalezar", "Cairo", sans-serif', description: 'Tebal dan menonjol untuk judul besar.' },
  { id: 'lemonada', name: 'Lemonada (Ekspresif)', style: 'Display', cssFamily: '"Lemonada", "Cairo", sans-serif', description: 'Bulat dan ceria.' },

  // Modern & Bersih (Sans)
  { id: 'cairo', name: 'Cairo (Modern)', style: 'Sans', cssFamily: '"Cairo", "Tahoma", sans-serif', description: 'Modern, bersih, dan sangat jelas.' },
  { id: 'tajawal', name: 'Tajawal (Modern Halus)', style: 'Sans', cssFamily: '"Tajawal", "Cairo", sans-serif', description: 'Ringan dan modern.' },
  { id: 'almarai', name: 'Almarai (Rapi)', style: 'Sans', cssFamily: '"Almarai", "Cairo", sans-serif', description: 'Rapi untuk antarmuka & bacaan cepat.' },
  { id: 'ibm_plex', name: 'IBM Plex Sans Arabic', style: 'Sans', cssFamily: '"IBM Plex Sans Arabic", "Cairo", sans-serif', description: 'Presisi tinggi dan profesional.' },
  { id: 'changa', name: 'Changa (Geometris)', style: 'Sans', cssFamily: '"Changa", "Cairo", sans-serif', description: 'Geometris kokoh.' },
  { id: 'readex', name: 'Readex Pro (Layar HP)', style: 'Sans', cssFamily: '"Readex Pro", "Cairo", sans-serif', description: 'Dirancang khusus agar nyaman dibaca di layar.' },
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
