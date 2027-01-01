/**
 * Layanan Digitalisasi Manuskrip (Phase 5).
 * ATURAN MUTLAK:
 * - Gambar manuskrip ASLI bersifat immutable (isOriginal: true, tidak pernah ditimpa).
 * - Hasil pemrosesan (crop, rotate, deskew, brightness, contrast, noise, sharpen, grayscale)
 *   selalu disimpan sebagai record TURUNAN baru yang terhubung via parentId.
 * - Tidak menggunakan AI image generation untuk menggambar ulang tulisan Arab.
 */

import { getAllRecords, getRecord, putRecord, deleteRecord, STORES } from './storage.js';
import { generateId, nowIso } from '../utils/id.js';
import { WORKSPACES } from './workspace.js';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB per halaman

export function validateImageFile(file) {
  if (!file) return { valid: false, error: 'File gambar belum dipilih.' };
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP.',
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Ukuran gambar melebihi batas aman 15 MB.' };
  }
  return { valid: true };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar manuskrip.'));
    img.src = dataUrl;
  });
}

export async function listManuscripts({ workspace = 'all', includeDerived = true } = {}) {
  const all = await getAllRecords(STORES.MANUSCRIPTS);
  return all
    .filter((m) => {
      if (workspace !== 'all' && m.workspace !== workspace) return false;
      if (!includeDerived && !m.isOriginal) return false;
      return true;
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function getManuscript(id) {
  return getRecord(STORES.MANUSCRIPTS, id);
}

export async function listDerivedManuscripts(originalId) {
  const all = await getAllRecords(STORES.MANUSCRIPTS);
  return all
    .filter((m) => m.parentId === originalId)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function importManuscriptFile(file, {
  title = '',
  documentId = null,
  pageNumber = 1,
  workspace = WORKSPACES.PERSONAL,
  ownerId = 'user_owner_local',
} = {}) {
  const check = validateImageFile(file);
  if (!check.valid) throw new Error(check.error);

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const record = {
    id: generateId('ms'),
    parentId: null,
    isOriginal: true,
    immutable: true,
    title: String(title || '').trim() || file.name.replace(/\.[^.]+$/, ''),
    filename: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    width: img.naturalWidth,
    height: img.naturalHeight,
    pageNumber: Number(pageNumber) || 1,
    documentId: documentId || null,
    workspace,
    ownerId,
    processingParams: null,
    dataUrl,
    createdAt: nowIso(),
  };

  await putRecord(STORES.MANUSCRIPTS, record);
  return record;
}

/**
 * Menerapkan pemrosesan piksel deterministik (tanpa AI redraw) pada Canvas
 * dan mengembalikan Data URL turunan.
 */
export async function processImageDataUrl(sourceDataUrl, params = {}) {
  const {
    rotate = 0,          // kelipatan 90 derajat
    deskew = 0,          // -10 s.d. +10 derajat
    brightness = 0,      // -100 s.d. +100
    contrast = 0,        // -100 s.d. +100
    grayscale = false,
    denoise = false,
    sharpen = false,
    cropTop = 0,         // persen 0..45
    cropRight = 0,
    cropBottom = 0,
    cropLeft = 0,
  } = params;

  const img = await loadImage(sourceDataUrl);
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;

  const cl = Math.max(0, Math.min(45, Number(cropLeft) || 0)) / 100;
  const cr = Math.max(0, Math.min(45, Number(cropRight) || 0)) / 100;
  const ct = Math.max(0, Math.min(45, Number(cropTop) || 0)) / 100;
  const cb = Math.max(0, Math.min(45, Number(cropBottom) || 0)) / 100;

  const sx = Math.round(sw * cl);
  const sy = Math.round(sh * ct);
  const cw = Math.max(16, Math.round(sw * (1 - cl - cr)));
  const ch = Math.max(16, Math.round(sh * (1 - ct - cb)));

  const totalAngle = ((Number(rotate) || 0) + (Number(deskew) || 0)) * (Math.PI / 180);
  const absCos = Math.abs(Math.cos(totalAngle));
  const absSin = Math.abs(Math.sin(totalAngle));
  const outW = Math.max(16, Math.round(cw * absCos + ch * absSin));
  const outH = Math.max(16, Math.round(cw * absSin + ch * absCos));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate(totalAngle);
  ctx.drawImage(img, sx, sy, cw, ch, -cw / 2, -ch / 2, cw, ch);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const imageData = ctx.getImageData(0, 0, outW, outH);
  const d = imageData.data;

  // Brightness & contrast (deterministik per piksel)
  const bVal = (Number(brightness) || 0) * 2.55;
  const cVal = Math.max(-100, Math.min(100, Number(contrast) || 0));
  const factor = (259 * (cVal + 255)) / (255 * (259 - cVal));

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (grayscale) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = lum;
    }

    r = factor * (r - 128) + 128 + bVal;
    g = factor * (g - 128) + 128 + bVal;
    b = factor * (b - 128) + 128 + bVal;

    d[i] = Math.max(0, Math.min(255, r));
    d[i + 1] = Math.max(0, Math.min(255, g));
    d[i + 2] = Math.max(0, Math.min(255, b));
  }

  // Filter konvolusi ringan: denoise (blur 3x3 halus) atau sharpen (unsharp mask 3x3)
  if (denoise || sharpen) {
    const srcCopy = new Uint8ClampedArray(d);
    const kernel = sharpen
      ? [0, -1, 0, -1, 5, -1, 0, -1, 0]
      : [1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9];

    for (let y = 1; y < outH - 1; y++) {
      for (let x = 1; x < outW - 1; x++) {
        const idx = (y * outW + x) * 4;
        for (let chIdx = 0; chIdx < 3; chIdx++) {
          let sum = 0;
          let k = 0;
          for (let ky = -1; ky <= 1; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
              sum += srcCopy[((y + ky) * outW + (x + kx)) * 4 + chIdx] * kernel[k++];
            }
          }
          d[idx + chIdx] = Math.max(0, Math.min(255, sum));
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: outW,
    height: outH,
  };
}

/**
 * Menyimpan hasil enhancement sebagai file TURUNAN terpisah.
 * File asli tidak pernah diubah.
 */
export async function saveDerivedManuscript(originalId, params = {}, label = 'Hasil Proses') {
  const original = await getManuscript(originalId);
  if (!original) throw new Error('Manuskrip asli tidak ditemukan.');

  const rootOriginalId = original.isOriginal ? original.id : original.parentId || original.id;
  const rootOriginal = await getManuscript(rootOriginalId);
  if (!rootOriginal) throw new Error('Referensi manuskrip asli tidak ditemukan.');

  const processed = await processImageDataUrl(rootOriginal.dataUrl, params);

  const derived = {
    id: generateId('ms_drv'),
    parentId: rootOriginal.id,
    isOriginal: false,
    immutable: false,
    title: `${rootOriginal.title} — ${label}`,
    filename: `${rootOriginal.title.replace(/\s+/g, '_')}_processed.png`,
    mimeType: 'image/png',
    sizeBytes: Math.round((processed.dataUrl.length * 3) / 4),
    width: processed.width,
    height: processed.height,
    pageNumber: rootOriginal.pageNumber,
    documentId: rootOriginal.documentId,
    workspace: rootOriginal.workspace,
    ownerId: rootOriginal.ownerId,
    processingParams: { ...params },
    dataUrl: processed.dataUrl,
    createdAt: nowIso(),
  };

  await putRecord(STORES.MANUSCRIPTS, derived);
  return derived;
}

export async function deleteManuscript(id, { confirmed = false } = {}) {
  if (!confirmed) throw new Error('Penghapusan manuskrip membutuhkan konfirmasi.');
  const ms = await getManuscript(id);
  if (!ms) return false;
  await deleteRecord(STORES.MANUSCRIPTS, id);
  return true;
}
