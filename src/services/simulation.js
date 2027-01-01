/**
 * Dataset Simulasi Terpisah (Phase 12).
 * - Semua data diberi tanda isSimulation: true agar terpisah jelas dari data asli pengguna.
 * - Tidak memuat teks qasidah asli yang tidak diberikan atau disetujui Owner.
 */

import { createDocument } from './documents.js';
import { ensureDefaultGroup, WORKSPACES } from './workspace.js';
import { putRecord, STORES } from './storage.js';
import { generateId, nowIso } from '../utils/id.js';

export async function loadSimulationDataset() {
  const group = await ensureDefaultGroup();

  const doc1 = await createDocument({
    title: '[SIMULASI] Lembar Uji Harakat & RTL',
    content: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ\nمِثَالُ نَصٍّ عَرَبِيٍّ لِاخْتِبَارِ الْحَرَكَاتِ وَالْمُحَاذَاةِ.\nقَصِيدَةٌ تَجْرِيبِيَّةٌ — لَيْسَتْ نَصًّا حَقِيقِيًّا.',
    category: 'Uji Simulasi',
    tags: ['simulasi', 'harakat', 'rtl'],
    workspace: WORKSPACES.PERSONAL,
    isSimulation: true,
    note: 'Data simulasi untuk pengujian editor, harakat, pencarian, dan PDF.',
  });

  const doc2 = await createDocument({
    title: '[SIMULASI] Dokumen Kelompok',
    content: 'نَصٌّ تَجْرِيبِيٌّ لِاخْتِبَارِ مِسَاحَةِ الْعَمَلِ الْجَمَاعِيِّ.\nبَارَكَ اللّٰهُ فِيكُمْ.',
    category: 'Kelompok',
    tags: ['simulasi', 'kelompok'],
    workspace: WORKSPACES.GROUP,
    groupId: group.id,
    isSimulation: true,
    note: 'Data simulasi untuk pengujian ruang kerja kelompok.',
  });

  // Buat gambar manuskrip simulasi sederhana via Canvas (untuk uji alur Enhancement & OCR)
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F5EFE2';
  ctx.fillRect(0, 0, 640, 420);
  ctx.strokeStyle = '#C9B99B';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 600, 380);
  ctx.fillStyle = '#2B241A';
  ctx.font = 'bold 34px "Traditional Arabic", "Segoe UI", serif';
  ctx.textAlign = 'center';
  ctx.fillText('بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ', 320, 160);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillStyle = '#6B5C47';
  ctx.fillText('[GAMBAR SIMULASI — BUKAN MANUSKRIP ASLI]', 320, 230);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Gunakan untuk uji Crop, Rotate, Contrast, OCR & PDF.', 320, 275);
  const dataUrl = canvas.toDataURL('image/png');

  const ms = {
    id: generateId('ms_sim'),
    parentId: null,
    isOriginal: true,
    immutable: true,
    title: '[SIMULASI] Lembar Uji Manuskrip',
    filename: 'simulasi-manuskrip.png',
    mimeType: 'image/png',
    sizeBytes: Math.round((dataUrl.length * 3) / 4),
    width: 640,
    height: 420,
    pageNumber: 1,
    documentId: doc1.id,
    workspace: WORKSPACES.PERSONAL,
    ownerId: 'user_owner_local',
    isSimulation: true,
    processingParams: null,
    dataUrl,
    createdAt: nowIso(),
  };
  await putRecord(STORES.MANUSCRIPTS, ms);

  return { documents: [doc1, doc2], manuscript: ms };
}
