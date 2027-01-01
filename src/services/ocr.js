/**
 * Engine OCR Hybrid — Local OCR First, Cloud OCR Opsional (DEC-01, DEC-05).
 * ATURAN MUTLAK:
 * - Hasil OCR disimpan terpisah di object store "ocr_results".
 * - AI/OCR tidak boleh dianggap sumber kebenaran dan tidak boleh mengesahkan transkripsi.
 * - Setiap hasil OCR wajib diperiksa & disetujui manusia sebelum masuk sebagai revisi baru.
 * - Tidak menebak teks Arab yang tidak terbaca.
 */

import { getAllRecords, getRecord, putRecord, STORES } from './storage.js';
import { generateId, nowIso } from '../utils/id.js';
import { saveDocument, createDocument } from './documents.js';

export const OCR_STATUS = Object.freeze({
  DRAFT_UNVERIFIED: 'draft_unverified',
  MANUAL_EDITED: 'manual_edited',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

export const OCR_ENGINES = Object.freeze({
  LOCAL: 'local',
  CLOUD: 'cloud',
});

export async function listOcrResults({ manuscriptId = null, documentId = null } = {}) {
  const all = await getAllRecords(STORES.OCR_RESULTS);
  return all
    .filter((r) => {
      if (manuscriptId && r.manuscriptId !== manuscriptId) return false;
      if (documentId && r.documentId !== documentId) return false;
      return true;
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function getOcrResult(id) {
  return getRecord(STORES.OCR_RESULTS, id);
}

/**
 * Menandai rentang karakter tidak pasti (mis. tanda "[?]" atau karakter non-standar).
 */
export function detectUncertainSpans(text) {
  const str = String(text || '');
  const spans = [];
  const regex = /\[\?\]|\uFFFD+|_{2,}/g;
  let match;
  while ((match = regex.exec(str)) !== null) {
    spans.push({
      start: match.index,
      end: match.index + match[0].length,
      token: match[0],
      reason: 'Karakter ditandai tidak pasti — wajib diperiksa manusia.',
    });
  }
  return spans;
}

/**
 * Menjalankan adapter OCR Lokal (offline-first).
 * Karena model OCR Arab berukuran besar tidak dibundel ke app shell ringan,
 * mode lokal membuat ruang transkripsi terpisah dan melaporkan ketersediaan engine secara jujur.
 */
export async function runLocalOcr({ manuscriptId, documentId = null, initialText = '', notes = '' }) {
  if (!manuscriptId) throw new Error('Pilih halaman manuskrip terlebih dahulu.');

  const result = {
    id: generateId('ocr'),
    manuscriptId,
    documentId,
    engine: OCR_ENGINES.LOCAL,
    engineLabel: 'OCR Lokal (Offline / Manual Review)',
    status: OCR_STATUS.DRAFT_UNVERIFIED,
    rawText: String(initialText || ''),
    editedText: String(initialText || ''),
    lowConfidenceSpans: detectUncertainSpans(initialText),
    confidenceNote: initialText
      ? 'Hasil perlu pemeriksaan manusia sebelum disetujui.'
      : 'Model OCR Arab lokal belum dimuat (menjaga ukuran PWA tetap ringan). Anda dapat mengetik transkripsi manual di sini atau menghubungkan adapter cloud opsional.',
    notes: String(notes || ''),
    approvedBy: null,
    approvedAt: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  await putRecord(STORES.OCR_RESULTS, result);
  return result;
}

/**
 * Adapter OCR Cloud opsional (tidak aktif secara default dan membutuhkan izin eksplisit).
 */
export async function runCloudOcr({
  manuscriptId,
  documentId = null,
  endpointUrl = '',
  imageDataUrl = '',
  consent = false,
}) {
  if (!consent) {
    throw new Error('Pengiriman gambar manuskrip ke layanan cloud OCR membutuhkan persetujuan eksplisit.');
  }
  if (!endpointUrl || !/^https?:\/\//i.test(endpointUrl)) {
    throw new Error('Endpoint Cloud OCR opsional belum dikonfigurasi dengan URL yang valid.');
  }

  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: imageDataUrl, language: 'ara' }),
  });
  if (!response.ok) {
    throw new Error(`Layanan Cloud OCR mengembalikan HTTP ${response.status}.`);
  }
  const payload = await response.json();
  const rawText = String(payload?.text || '');

  const result = {
    id: generateId('ocr'),
    manuscriptId,
    documentId,
    engine: OCR_ENGINES.CLOUD,
    engineLabel: `OCR Cloud Opsional (${endpointUrl})`,
    status: OCR_STATUS.DRAFT_UNVERIFIED,
    rawText,
    editedText: rawText,
    lowConfidenceSpans: detectUncertainSpans(rawText),
    confidenceNote: 'Hasil Cloud OCR wajib diperiksa dan disahkan oleh manusia.',
    notes: '',
    approvedBy: null,
    approvedAt: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };

  await putRecord(STORES.OCR_RESULTS, result);
  return result;
}

export async function updateOcrDraft(ocrId, editedText, notes = '') {
  const rec = await getOcrResult(ocrId);
  if (!rec) throw new Error('Hasil OCR tidak ditemukan.');
  const updated = {
    ...rec,
    editedText: String(editedText || ''),
    lowConfidenceSpans: detectUncertainSpans(editedText),
    notes: notes !== undefined ? String(notes) : rec.notes,
    status: OCR_STATUS.MANUAL_EDITED,
    updatedAt: nowIso(),
  };
  await putRecord(STORES.OCR_RESULTS, updated);
  return updated;
}

/**
 * Pengesahan transkripsi oleh MANUSIA dan simpan sebagai revisi baru (DEC-05).
 */
export async function approveOcrToDocument(ocrId, {
  targetDocumentId = null,
  newDocumentTitle = 'Transkripsi Manuskrip',
  approverName = 'Pemilik Lokal',
  humanConfirmed = false,
} = {}) {
  if (!humanConfirmed) {
    throw new Error('Transkripsi OCR hanya boleh disetujui setelah konfirmasi pemeriksaan manusia.');
  }
  const rec = await getOcrResult(ocrId);
  if (!rec) throw new Error('Hasil OCR tidak ditemukan.');
  const finalText = String(rec.editedText || rec.rawText || '');

  let savedDoc;
  if (targetDocumentId) {
    const res = await saveDocument(
      targetDocumentId,
      { content: finalText },
      {
        authorId: approverName,
        note: `Transkripsi OCR disetujui manusia (${rec.engineLabel})`,
        source: 'ocr_approved',
        skipRevisionIfUnchanged: false,
      }
    );
    savedDoc = res.document;
  } else {
    savedDoc = await createDocument({
      title: newDocumentTitle,
      content: finalText,
      category: 'Transkripsi OCR',
      tags: ['ocr', rec.engine],
      note: `Dibuat dari transkripsi OCR yang disetujui manusia (${rec.engineLabel})`,
    });
  }

  const approved = {
    ...rec,
    documentId: savedDoc.id,
    status: OCR_STATUS.APPROVED,
    approvedBy: approverName,
    approvedAt: nowIso(),
    updatedAt: nowIso(),
  };
  await putRecord(STORES.OCR_RESULTS, approved);
  return { ocr: approved, document: savedDoc };
}

export async function rejectOcrResult(ocrId, reason = '') {
  const rec = await getOcrResult(ocrId);
  if (!rec) throw new Error('Hasil OCR tidak ditemukan.');
  const updated = {
    ...rec,
    status: OCR_STATUS.REJECTED,
    notes: reason ? `${rec.notes}\nDitolak: ${reason}`.trim() : rec.notes,
    updatedAt: nowIso(),
  };
  await putRecord(STORES.OCR_RESULTS, updated);
  return updated;
}
