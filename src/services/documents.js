/**
 * Repository Dokumen Qasidah, Riwayat Revisi, Resolusi Konflik (DEC-07),
 * dan Pencarian Unicode Arab (tanpa merusak teks asli).
 */

import {
  getAllRecords,
  getByIndex,
  getRecord,
  putRecord,
  deleteRecord,
  STORES,
} from './storage.js';
import { generateId, nowIso } from '../utils/id.js';
import { normalizeArabicForSearch } from '../utils/arabic.js';
import { WORKSPACES, listSharingPermissions } from './workspace.js';

export const DOC_STATUS = Object.freeze({
  DRAFT: 'draft',
  REVIEW: 'review',
  ARCHIVED: 'archived',
  LOCKED: 'locked',
});

async function enqueueSync({ entityType, entityId, action }) {
  const item = {
    id: generateId('sync'),
    entityType,
    entityId,
    action,
    status: 'pending_local',
    createdAt: nowIso(),
  };
  await putRecord(STORES.SYNC_QUEUE, item);
  return item;
}

export async function createRevision({
  documentId,
  title,
  content,
  authorId = 'user_owner_local',
  note = 'Simpan perubahan',
  source = 'manual',
  version = 1,
  conflict = false,
}) {
  const revision = {
    id: generateId('rev'),
    documentId,
    version,
    title: String(title || ''),
    content: String(content || ''),
    authorId,
    note,
    source,
    conflict: Boolean(conflict),
    createdAt: nowIso(),
  };
  await putRecord(STORES.REVISIONS, revision);
  return revision;
}

export async function listRevisions(documentId) {
  const list = await getByIndex(STORES.REVISIONS, 'documentId', documentId);
  return list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function listDocuments() {
  const docs = await getAllRecords(STORES.DOCUMENTS);
  return docs.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function getDocument(id) {
  return getRecord(STORES.DOCUMENTS, id);
}

export async function createDocument({
  title,
  content = '',
  category = 'Umum',
  tags = [],
  workspace = WORKSPACES.PERSONAL,
  groupId = null,
  ownerId = 'user_owner_local',
  status = DOC_STATUS.DRAFT,
  metadata = {},
  isSimulation = false,
  note = 'Dokumen dibuat',
}) {
  const cleanTitle = String(title || '').trim() || 'Qasidah Tanpa Judul';
  const now = nowIso();
  const doc = {
    id: generateId('doc'),
    title: cleanTitle,
    content: String(content || ''),
    category: String(category || 'Umum').trim(),
    tags: Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : String(tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
    workspace: workspace === WORKSPACES.GROUP ? WORKSPACES.GROUP : WORKSPACES.PERSONAL,
    groupId: workspace === WORKSPACES.GROUP ? groupId || 'group_hajir_marawis' : null,
    ownerId,
    status,
    locked: status === DOC_STATUS.LOCKED,
    version: 1,
    hasConflict: false,
    isSimulation: Boolean(isSimulation),
    metadata: { ...metadata },
    createdAt: now,
    updatedAt: now,
  };

  await putRecord(STORES.DOCUMENTS, doc);
  await createRevision({
    documentId: doc.id,
    title: doc.title,
    content: doc.content,
    authorId: ownerId,
    note,
    source: 'create',
    version: 1,
  });
  await enqueueSync({ entityType: 'document', entityId: doc.id, action: 'create' });
  return doc;
}

/**
 * Menyimpan perubahan dokumen dengan perlindungan revisi dan deteksi konflik (DEC-07).
 * - Tidak pernah menghapus revisi lama.
 * - Jika expectedVersion berbeda dari versi saat ini, kedua versi disimpan sebagai revisi
 *   dan flag hasConflict diaktifkan (TIDAK menggunakan silent last-write-wins).
 */
export async function saveDocument(
  id,
  updates,
  {
    expectedVersion = null,
    authorId = 'user_owner_local',
    note = 'Simpan perubahan',
    source = 'manual',
    skipRevisionIfUnchanged = true,
  } = {}
) {
  const current = await getDocument(id);
  if (!current) throw new Error('Dokumen tidak ditemukan.');

  if (current.locked && source !== 'ocr_approved' && source !== 'unlock' && source !== 'restore') {
    throw new Error('Dokumen sedang terkunci. Buka kunci atau buat revisi baru melalui mekanisme resmi.');
  }

  // Deteksi konflik versi (DEC-07)
  if (expectedVersion !== null && Number(expectedVersion) !== Number(current.version)) {
    await createRevision({
      documentId: current.id,
      title: updates.title ?? current.title,
      content: updates.content ?? current.content,
      authorId,
      note: `Konflik versi terdeteksi (diharapkan v${expectedVersion}, tersimpan v${current.version}). Versi masuk dipertahankan.`,
      source: 'conflict_incoming',
      version: current.version,
      conflict: true,
    });
    const flagged = { ...current, hasConflict: true, updatedAt: nowIso() };
    await putRecord(STORES.DOCUMENTS, flagged);
    return { document: flagged, conflict: true };
  }

  const nextTitle = updates.title !== undefined ? String(updates.title).trim() || current.title : current.title;
  const nextContent = updates.content !== undefined ? String(updates.content) : current.content;
  const contentChanged = nextTitle !== current.title || nextContent !== current.content;

  const nextVersion = contentChanged ? Number(current.version || 1) + 1 : Number(current.version || 1);
  const nextTags =
    updates.tags !== undefined
      ? Array.isArray(updates.tags)
        ? updates.tags.map((t) => String(t).trim()).filter(Boolean)
        : String(updates.tags || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
      : current.tags;

  const updated = {
    ...current,
    ...updates,
    id: current.id,
    title: nextTitle,
    content: nextContent,
    tags: nextTags,
    version: nextVersion,
    locked:
      updates.locked !== undefined
        ? Boolean(updates.locked)
        : updates.status === DOC_STATUS.LOCKED
          ? true
          : current.locked,
    updatedAt: nowIso(),
  };

  await putRecord(STORES.DOCUMENTS, updated);

  if (contentChanged || !skipRevisionIfUnchanged) {
    await createRevision({
      documentId: updated.id,
      title: updated.title,
      content: updated.content,
      authorId,
      note,
      source,
      version: nextVersion,
    });
  }

  await enqueueSync({ entityType: 'document', entityId: updated.id, action: 'update' });
  return { document: updated, conflict: false };
}

export async function duplicateDocument(id) {
  const original = await getDocument(id);
  if (!original) throw new Error('Dokumen tidak ditemukan.');
  return createDocument({
    title: `${original.title} (Salinan)`,
    content: original.content,
    category: original.category,
    tags: [...(original.tags || [])],
    workspace: original.workspace,
    groupId: original.groupId,
    ownerId: original.ownerId,
    status: DOC_STATUS.DRAFT,
    metadata: { ...(original.metadata || {}), duplicatedFrom: original.id },
    isSimulation: original.isSimulation,
    note: `Digandakan dari "${original.title}"`,
  });
}

export async function archiveDocument(id, archive = true) {
  const doc = await getDocument(id);
  if (!doc) throw new Error('Dokumen tidak ditemukan.');
  const updated = {
    ...doc,
    status: archive ? DOC_STATUS.ARCHIVED : DOC_STATUS.DRAFT,
    updatedAt: nowIso(),
  };
  await putRecord(STORES.DOCUMENTS, updated);
  await enqueueSync({ entityType: 'document', entityId: id, action: archive ? 'archive' : 'unarchive' });
  return updated;
}

export async function deleteDocument(id, { confirmed = false } = {}) {
  if (!confirmed) {
    throw new Error('Penghapusan dokumen membutuhkan konfirmasi eksplisit.');
  }
  await deleteRecord(STORES.DOCUMENTS, id);
  await enqueueSync({ entityType: 'document', entityId: id, action: 'delete' });
  return true;
}

/**
 * Memulihkan revisi sebelumnya dengan membuat REVISI BARU (tidak menghapus riwayat lama).
 */
export async function restoreRevision(documentId, revisionId, authorId = 'user_owner_local') {
  const rev = await getRecord(STORES.REVISIONS, revisionId);
  if (!rev || rev.documentId !== documentId) {
    throw new Error('Revisi tidak ditemukan untuk dokumen ini.');
  }
  return saveDocument(
    documentId,
    { title: rev.title, content: rev.content, hasConflict: false },
    {
      authorId,
      note: `Dipulihkan dari revisi v${rev.version} (${rev.id.slice(0, 10)})`,
      source: 'restore',
      skipRevisionIfUnchanged: false,
    }
  );
}

/**
 * Mencari dokumen yang sudah dihapus dari store "documents"
 * namun riwayat revisinya masih tersimpan aman di store "revisions".
 */
export async function listDeletedDocumentsFromRevisions() {
  const [docs, allRevs] = await Promise.all([
    getAllRecords(STORES.DOCUMENTS),
    getAllRecords(STORES.REVISIONS),
  ]);
  const activeIds = new Set(docs.map((d) => d.id));
  const grouped = new Map();

  for (const rev of allRevs) {
    if (!rev?.documentId || activeIds.has(rev.documentId)) continue;
    if (!grouped.has(rev.documentId)) grouped.set(rev.documentId, []);
    grouped.get(rev.documentId).push(rev);
  }

  const deleted = [];
  for (const [documentId, revs] of grouped.entries()) {
    revs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    const latest = revs[0];
    const earliest = revs[revs.length - 1];
    deleted.push({
      documentId,
      title: latest.title || 'Dokumen Tanpa Judul',
      content: latest.content || '',
      version: latest.version || 1,
      revisionCount: revs.length,
      createdAt: earliest.createdAt || latest.createdAt,
      lastUpdatedAt: latest.createdAt,
      authorId: latest.authorId || 'user_owner_local',
    });
  }

  return deleted.sort((a, b) => (b.lastUpdatedAt || '').localeCompare(a.lastUpdatedAt || ''));
}

/**
 * Memulihkan dokumen yang terhapus kembali ke store "documents"
 * dengan ID asli sehingga seluruh riwayat revisinya tetap terhubung.
 */
export async function restoreDeletedDocument(documentId, authorId = 'user_owner_local') {
  const existing = await getDocument(documentId);
  if (existing) return existing;

  const revs = await listRevisions(documentId);
  if (!revs.length) {
    throw new Error('Riwayat revisi tidak ditemukan untuk dokumen ini.');
  }
  const latest = revs[0];
  const earliest = revs[revs.length - 1];
  const now = nowIso();
  const nextVersion = Number(latest.version || 1) + 1;

  const restored = {
    id: documentId,
    title: latest.title || 'Dokumen Dipulihkan',
    content: latest.content || '',
    category: 'Umum',
    tags: ['dipulihkan'],
    workspace: WORKSPACES.PERSONAL,
    groupId: null,
    ownerId: authorId,
    status: DOC_STATUS.DRAFT,
    locked: false,
    version: nextVersion,
    hasConflict: false,
    isSimulation: false,
    metadata: { restoredFromTrashAt: now },
    createdAt: earliest.createdAt || now,
    updatedAt: now,
  };

  await putRecord(STORES.DOCUMENTS, restored);
  await createRevision({
    documentId: restored.id,
    title: restored.title,
    content: restored.content,
    authorId,
    note: `Dokumen dipulihkan dari tab Terhapus (berdasarkan v${latest.version || 1})`,
    source: 'restore_deleted',
    version: nextVersion,
  });
  await enqueueSync({ entityType: 'document', entityId: restored.id, action: 'restore_deleted' });
  return restored;
}

/**
 * Pencarian dokumen lintas judul, isi Arab, kategori, tag, pemilik, tanggal, dan ruang kerja.
 * Tidak pernah mengubah teks asli yang tersimpan.
 */
export async function searchDocuments({
  query = '',
  workspace = 'all',
  category = 'all',
  status = 'all',
  ownerId = 'all',
  dateFrom = '',
  dateTo = '',
  ignoreHarakat = true,
  includeShared = true,
} = {}) {
  const all = await listDocuments();
  const sharedIds = new Set();
  if (includeShared && workspace === WORKSPACES.GROUP) {
    const perms = await listSharingPermissions();
    for (const p of perms) sharedIds.add(p.documentId);
  }

  const qNorm = normalizeArabicForSearch(query, ignoreHarakat);

  return all.filter((doc) => {
    if (workspace !== 'all') {
      const inGroup = doc.workspace === WORKSPACES.GROUP || sharedIds.has(doc.id);
      if (workspace === WORKSPACES.GROUP && !inGroup) return false;
      if (workspace === WORKSPACES.PERSONAL && doc.workspace !== WORKSPACES.PERSONAL) return false;
    }
    if (category !== 'all' && doc.category !== category) return false;
    if (status !== 'all' && doc.status !== status) return false;
    if (ownerId !== 'all' && doc.ownerId !== ownerId) return false;
    if (dateFrom && doc.updatedAt < dateFrom) return false;
    if (dateTo && doc.updatedAt.slice(0, 10) > dateTo) return false;

    if (!qNorm) return true;
    const haystack = normalizeArabicForSearch(
      `${doc.title} ${doc.content} ${doc.category} ${(doc.tags || []).join(' ')}`,
      ignoreHarakat
    );
    return haystack.includes(qNorm);
  });
}
