/**
 * Halaman Manajemen Dokumen, Pencarian Unicode Arab, Ruang Kerja Pribadi/Kelompok,
 * dan Izin Berbagi Eksplisit (DEC-03, DEC-06).
 */

import {
  searchDocuments,
  duplicateDocument,
  archiveDocument,
  deleteDocument,
  listDeletedDocumentsFromRevisions,
  restoreDeletedDocument,
  listRevisions,
  DOC_STATUS,
} from '../services/documents.js';
import { exportDocument } from '../services/exporter.js';
import { loadSettings } from '../services/settings.js';
import { getAllAvailableFonts, resolveFontCss } from '../modules/arabic-editor/typography/fonts.js';
import {
  WORKSPACES,
  ensureDefaultGroup,
  listGroupMembers,
  addGroupMember,
  removeGroupMember,
  listSharingPermissions,
  grantSharingPermission,
  revokeSharingPermission,
  ROLES,
} from '../services/workspace.js';
import { escapeHtml } from '../utils/dom.js';
import { formatTanggalID } from '../utils/id.js';
import { navigateTo } from '../app/router.js';
import { showToast } from './toast.js';

export async function renderDocumentsView(container) {
  const group = await ensureDefaultGroup();
  let state = {
    workspace: 'all',
    query: '',
    category: 'all',
    status: 'all',
    ignoreHarakat: true,
    dateFrom: '',
    dateTo: '',
    tab: 'docs', // 'docs' | 'group' | 'trash'
    exportDocId: null,
  };

  async function render() {
    const [docs, deletedDocs, members, perms] = await Promise.all([
      searchDocuments({
        query: state.query,
        workspace: state.workspace,
        category: state.category,
        status: state.status,
        dateFrom: state.dateFrom,
        dateTo: state.dateTo,
        ignoreHarakat: state.ignoreHarakat,
      }),
      listDeletedDocumentsFromRevisions(),
      listGroupMembers(group.id),
      listSharingPermissions(),
    ]);

    const shareByDoc = new Map();
    for (const p of perms) {
      shareByDoc.set(p.documentId, p);
    }

    const categories = ['all', 'Umum', 'Maulid', 'Shalawat', 'Qasidah', 'Transkripsi OCR', 'Kelompok', 'Uji Simulasi'];

    const docCards = docs.length
      ? docs
          .map((doc) => {
            const share = shareByDoc.get(doc.id);
            const wsBadge =
              doc.workspace === WORKSPACES.GROUP
                ? `<span class="badge badge--ready">Kelompok</span>`
                : `<span class="badge badge--neutral">Pribadi</span>`;
            const statusBadge =
              doc.status === DOC_STATUS.ARCHIVED
                ? `<span class="badge badge--pending">Arsip</span>`
                : doc.locked
                  ? `<span class="badge badge--pending">Terkunci</span>`
                  : '';
            const simBadge = doc.isSimulation
              ? `<span class="badge badge--pending">Simulasi</span>`
              : '';
            const conflictBadge = doc.hasConflict
              ? `<span class="badge badge--danger">Ada Konflik</span>`
              : '';
            const sharedBadge = share
              ? `<span class="badge badge--ready">Dibagikan (${escapeHtml(share.access)})</span>`
              : '';

            return `
              <article class="doc-card" data-doc-id="${escapeHtml(doc.id)}">
                <div class="row row--between">
                  <h3 class="doc-card__title">${escapeHtml(doc.title)}</h3>
                  <div class="row" style="gap:0.3rem;">
                    ${wsBadge}${statusBadge}${simBadge}${conflictBadge}${sharedBadge}
                  </div>
                </div>
                ${
                  doc.content
                    ? `<div class="doc-card__preview" lang="ar">${escapeHtml(doc.content.slice(0, 220))}</div>`
                    : ''
                }
                <div class="doc-card__meta">
                  <span>Kategori: ${escapeHtml(doc.category)}</span>
                  <span>&middot;</span>
                  <span>v${doc.version || 1}</span>
                  <span>&middot;</span>
                  <span>Diperbarui: ${escapeHtml(formatTanggalID(doc.updatedAt))}</span>
                  ${doc.tags?.length ? `<span>&middot; Tag: ${escapeHtml(doc.tags.join(', '))}</span>` : ''}
                </div>
                <div class="doc-card__actions">
                  <button type="button" class="btn btn--primary btn--sm" data-action="edit" data-id="${escapeHtml(doc.id)}">Buka Editor</button>
                  <button type="button" class="btn btn--secondary btn--sm" data-action="export" data-id="${escapeHtml(doc.id)}">Ekspor</button>
                  <button type="button" class="btn btn--secondary btn--sm" data-action="dup" data-id="${escapeHtml(doc.id)}">Gandakan</button>
                  <button type="button" class="btn btn--secondary btn--sm" data-action="archive" data-id="${escapeHtml(doc.id)}" data-archived="${doc.status === DOC_STATUS.ARCHIVED}">
                    ${doc.status === DOC_STATUS.ARCHIVED ? 'Aktifkan' : 'Arsipkan'}
                  </button>
                  ${
                    doc.workspace === WORKSPACES.PERSONAL && !share
                      ? `<button type="button" class="btn btn--secondary btn--sm" data-action="share" data-id="${escapeHtml(doc.id)}">Bagikan ke Kelompok</button>`
                      : ''
                  }
                  ${
                    share
                      ? `<button type="button" class="btn btn--secondary btn--sm" data-action="unshare" data-share-id="${escapeHtml(share.id)}">Cabut Berbagi</button>`
                      : ''
                  }
                  <button type="button" class="btn btn--danger btn--sm" data-action="delete" data-id="${escapeHtml(doc.id)}">Hapus</button>
                </div>
              </article>
            `;
          })
          .join('')
      : `<div class="empty-state">Belum ada dokumen yang cocok dengan filter. Klik <strong>Buat Dokumen</strong> untuk mulai menulis.</div>`;

    const memberRows = members
      .map(
        (m) => `
          <div class="info-row">
            <span class="info-row__key">${escapeHtml(m.displayName)}</span>
            <div class="row" style="gap:0.4rem;">
              <span class="badge ${m.role === ROLES.OWNER ? 'badge--ready' : 'badge--neutral'}">${escapeHtml(m.role)}</span>
              ${
                m.role !== ROLES.OWNER
                  ? `<button type="button" class="btn btn--danger btn--sm" data-remove-member="${escapeHtml(m.id)}">Hapus</button>`
                  : ''
              }
            </div>
          </div>
        `
      )
      .join('');

    container.innerHTML = `
      <section class="view" aria-labelledby="dokumen-title">
        <div class="section-header">
          <div>
            <h1 id="dokumen-title" class="section-title">Dokumen Qasidah</h1>
            <p class="section-desc">Kelola ruang kerja pribadi &amp; kelompok, pencarian Arab, dan izin berbagi eksplisit.</p>
          </div>
          <div class="row">
            <button type="button" class="btn btn--primary btn--sm" id="doc-create-btn">+ Buat Dokumen</button>
          </div>
        </div>

        <div class="tabs">
          <button type="button" class="tab ${state.tab === 'docs' ? 'tab--active' : ''}" data-tab="docs">Daftar Dokumen (${docs.length})</button>
          <button type="button" class="tab ${state.tab === 'group' ? 'tab--active' : ''}" data-tab="group">Kelompok (${members.length})</button>
          <button type="button" class="tab ${state.tab === 'trash' ? 'tab--active' : ''}" data-tab="trash">Terhapus (${deletedDocs.length})</button>
        </div>

        ${
          state.tab === 'docs'
            ? `
              <div class="card">
                <div class="grid grid--2" style="gap:0.65rem;">
                  <div class="field">
                    <label class="field__label" for="doc-search">Cari judul, isi Arab, atau tag</label>
                    <input class="input" id="doc-search" type="search" placeholder="Ketik kata kunci Arab atau Latin..." value="${escapeHtml(state.query)}" />
                  </div>
                  <div class="row" style="align-items:flex-end;">
                    <div class="field" style="flex:1; min-width:120px;">
                      <label class="field__label" for="doc-ws">Ruang Kerja</label>
                      <select class="select" id="doc-ws">
                        <option value="all" ${state.workspace === 'all' ? 'selected' : ''}>Semua</option>
                        <option value="personal" ${state.workspace === 'personal' ? 'selected' : ''}>Pribadi</option>
                        <option value="group" ${state.workspace === 'group' ? 'selected' : ''}>Kelompok</option>
                      </select>
                    </div>
                    <div class="field" style="flex:1; min-width:120px;">
                      <label class="field__label" for="doc-cat">Kategori</label>
                      <select class="select" id="doc-cat">
                        ${categories.map((c) => `<option value="${escapeHtml(c)}" ${state.category === c ? 'selected' : ''}>${c === 'all' ? 'Semua' : escapeHtml(c)}</option>`).join('')}
                      </select>
                    </div>
                    <div class="field" style="flex:1; min-width:120px;">
                      <label class="field__label" for="doc-status">Status</label>
                      <select class="select" id="doc-status">
                        <option value="all" ${state.status === 'all' ? 'selected' : ''}>Semua</option>
                        <option value="draft" ${state.status === 'draft' ? 'selected' : ''}>Draf</option>
                        <option value="archived" ${state.status === 'archived' ? 'selected' : ''}>Arsip</option>
                        <option value="locked" ${state.status === 'locked' ? 'selected' : ''}>Terkunci</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div class="row" style="margin-top:0.65rem; font-size:0.82rem;">
                  <label style="display:inline-flex;align-items:center;gap:0.4rem;">
                    <input type="checkbox" id="doc-ignore-harakat" ${state.ignoreHarakat ? 'checked' : ''} />
                    Abaikan harakat saat mencari (tidak mengubah teks asli)
                  </label>
                </div>
              </div>
              <div class="doc-list">${docCards}</div>
            `
            : state.tab === 'trash'
              ? `
                <div class="notice">
                  <p class="notice__title">Riwayat Dokumen yang Dihapus</p>
                  <p class="notice__body">Dokumen yang dihapus tetap menyimpan seluruh riwayat revisinya di IndexedDB. Anda dapat memulihkannya kapan saja dengan 1 ketuk.</p>
                </div>
                <div class="doc-list">
                  ${
                    deletedDocs.length
                      ? deletedDocs
                          .map(
                            (d) => `
                              <article class="doc-card">
                                <div class="row row--between">
                                  <h3 class="doc-card__title">${escapeHtml(d.title)}</h3>
                                  <span class="badge badge--pending">${d.revisionCount} revisi tersimpan</span>
                                </div>
                                ${
                                  d.content
                                    ? `<div class="doc-card__preview" lang="ar">${escapeHtml(d.content.slice(0, 220))}</div>`
                                    : ''
                                }
                                <div class="doc-card__meta">
                                  <span>Versi terakhir: v${d.version}</span>
                                  <span>&middot;</span>
                                  <span>Tersimpan: ${escapeHtml(formatTanggalID(d.lastUpdatedAt))}</span>
                                </div>
                                <div class="doc-card__actions">
                                  <button type="button" class="btn btn--primary btn--sm" data-restore-deleted="${escapeHtml(d.documentId)}">Pulihkan Dokumen</button>
                                </div>
                              </article>
                            `
                          )
                          .join('')
                      : `<div class="empty-state">Tidak ada dokumen terhapus.</div>`
                  }
                </div>
              `
              : `
              <div class="card">
                <h2 class="section-title" style="font-size:1.05rem;">${escapeHtml(group.name)}</h2>
                <p class="section-desc" style="margin-bottom:0.8rem;">${escapeHtml(group.description)}</p>
                <div class="notice" style="margin-bottom:0.9rem;">
                  <p class="notice__title">Aturan Privasi (DEC-06)</p>
                  <p class="notice__body">Dokumen pribadi tidak pernah terlihat oleh kelompok secara otomatis. Berbagi hanya dilakukan melalui tombol <strong>Bagikan ke Kelompok</strong> dengan persetujuan eksplisit pemilik.</p>
                </div>
                <div class="info-list">${memberRows}</div>
              </div>
              <div class="card">
                <h3 class="section-title" style="font-size:0.98rem;margin-bottom:0.6rem;">Tambah Anggota Kelompok</h3>
                <form id="member-add-form" class="row">
                  <input class="input" style="flex:2;min-width:160px;" id="member-name" placeholder="Nama anggota" required />
                  <select class="select" style="flex:1;min-width:120px;" id="member-role">
                    <option value="viewer">Viewer (Baca)</option>
                    <option value="editor">Editor (Sunting)</option>
                  </select>
                  <button type="submit" class="btn btn--primary btn--sm">Tambah</button>
                </form>
              </div>
            `
        }
      </section>
      ${
        state.exportDocId
          ? (() => {
              const target = docs.find((d) => d.id === state.exportDocId);
              if (!target) return '';
              return `
                <div class="ed-sheet-backdrop" id="export-modal-backdrop">
                  <aside class="ed-sheet" role="dialog" aria-label="Ekspor Dokumen">
                    <div class="row row--between" style="margin-bottom:0.65rem;">
                      <strong style="font-size:0.96rem;">Ekspor Dokumen (Kertas A4)</strong>
                      <button type="button" class="btn btn--secondary btn--sm" id="export-modal-close">Tutup</button>
                    </div>
                    <p class="section-desc" style="margin-bottom:0.75rem;">${escapeHtml(target.title)}</p>
                    <div class="grid grid--2" style="gap:0.5rem;">
                      <button type="button" class="btn btn--primary btn--sm" data-export-fmt="docx">Word (.docx)</button>
                      <button type="button" class="btn btn--primary btn--sm" data-export-fmt="pdf">PDF (.pdf)</button>
                      <button type="button" class="btn btn--secondary btn--sm" data-export-fmt="word">Word Lama (.doc)</button>
                      <button type="button" class="btn btn--secondary btn--sm" data-export-fmt="html">HTML (.html)</button>
                      <button type="button" class="btn btn--secondary btn--sm" data-export-fmt="txt">Teks (.txt)</button>
                      <button type="button" class="btn btn--secondary btn--sm" data-export-fmt="md">Markdown (.md)</button>
                      <button type="button" class="btn btn--secondary btn--sm" data-export-fmt="json">JSON (.json)</button>
                    </div>
                  </aside>
                </div>
              `;
            })()
          : ''
      }
    `;

    // Bind events
    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.tab;
        render();
      });
    });

    container.querySelector('#doc-create-btn')?.addEventListener('click', () => {
      navigateTo('editor');
    });

    container.querySelector('#doc-search')?.addEventListener('input', (e) => {
      state.query = e.target.value;
      clearTimeout(container._searchTimer);
      container._searchTimer = setTimeout(render, 180);
    });
    container.querySelector('#doc-ws')?.addEventListener('change', (e) => { state.workspace = e.target.value; render(); });
    container.querySelector('#doc-cat')?.addEventListener('change', (e) => { state.category = e.target.value; render(); });
    container.querySelector('#doc-status')?.addEventListener('change', (e) => { state.status = e.target.value; render(); });
    container.querySelector('#doc-ignore-harakat')?.addEventListener('change', (e) => { state.ignoreHarakat = e.target.checked; render(); });

    container.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const action = btn.dataset.action;
        const id = btn.dataset.id;
        try {
          if (action === 'edit') {
            navigateTo('editor', { id });
          } else if (action === 'export') {
            state.exportDocId = id;
            render();
          } else if (action === 'dup') {
            await duplicateDocument(id);
            showToast('Dokumen berhasil digandakan.', 'success');
            render();
          } else if (action === 'archive') {
            const isArchived = btn.dataset.archived === 'true';
            await archiveDocument(id, !isArchived);
            showToast(isArchived ? 'Dokumen diaktifkan kembali.' : 'Dokumen diarsipkan.', 'success');
            render();
          } else if (action === 'share') {
            const ok = window.confirm(
              'Persetujuan Berbagi (DEC-06):\nApakah Anda secara eksplisit menyetujui dokumen pribadi ini dibagikan ke kelompok Hajir Marawis Bondowoso?'
            );
            if (!ok) return;
            await grantSharingPermission({ documentId: id, groupId: group.id, access: ROLES.VIEWER, consent: true });
            showToast('Dokumen dibagikan dengan persetujuan eksplisit.', 'success');
            render();
          } else if (action === 'unshare') {
            await revokeSharingPermission(btn.dataset.shareId);
            showToast('Izin berbagi dicabut.', 'success');
            render();
          } else if (action === 'delete') {
            const ok = window.confirm('Yakin ingin menghapus dokumen ini dari daftar? Riwayat revisi lama tetap disimpan untuk keamanan.');
            if (!ok) return;
            await deleteDocument(id, { confirmed: true });
            showToast('Dokumen dihapus.', 'warn');
            render();
          }
        } catch (err) {
          showToast(err?.message || 'Aksi gagal.', 'error');
        }
      });
    });

    container.querySelector('#export-modal-close')?.addEventListener('click', () => {
      state.exportDocId = null;
      render();
    });
    container.querySelector('#export-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'export-modal-backdrop') {
        state.exportDocId = null;
        render();
      }
    });
    container.querySelectorAll('[data-export-fmt]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const doc = docs.find((d) => d.id === state.exportDocId);
        const fmt = btn.dataset.exportFmt;
        try {
          const [settings, fonts] = await Promise.all([loadSettings(), getAllAvailableFonts()]);
          const fontObj = fonts.find((f) => f.id === settings.defaultFont) || fonts[0];
          const harakatObj =
            settings.defaultHarakatFont && settings.defaultHarakatFont !== 'follow'
              ? fonts.find((f) => f.id === settings.defaultHarakatFont)
              : null;
          const revisions = fmt === 'json' ? await listRevisions(doc.id) : [];
          const outName = exportDocument(doc, fmt, {
            revisions,
            pageSize: 'A4',
            fontName: fontObj?.name || 'Amiri (Naskh Klasik)',
            fontCss: resolveFontCss(fontObj?.id, fonts),
            harakatFontName: harakatObj ? harakatObj.name : 'Ikuti Font Utama',
          });
          state.exportDocId = null;
          showToast(`Ekspor berhasil: ${outName}`, 'success');
          render();
        } catch (err) {
          showToast(err?.message || 'Gagal mengekspor dokumen.', 'error');
        }
      });
    });

    container.querySelector('#member-add-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = container.querySelector('#member-name').value;
      const role = container.querySelector('#member-role').value;
      try {
        await addGroupMember({ groupId: group.id, displayName: name, role });
        showToast('Anggota kelompok ditambahkan.', 'success');
        render();
      } catch (err) {
        showToast(err?.message || 'Gagal menambah anggota.', 'error');
      }
    });

    container.querySelectorAll('[data-restore-deleted]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const restored = await restoreDeletedDocument(btn.dataset.restoreDeleted);
          showToast(`Dokumen "${restored.title}" berhasil dipulihkan.`, 'success');
          state.tab = 'docs';
          render();
        } catch (err) {
          showToast(err?.message || 'Gagal memulihkan dokumen.', 'error');
        }
      });
    });

    container.querySelectorAll('[data-remove-member]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await removeGroupMember(btn.dataset.removeMember);
          showToast('Anggota dihapus.', 'warn');
          render();
        } catch (err) {
          showToast(err?.message || 'Gagal menghapus anggota.', 'error');
        }
      });
    });
  }

  await render();
}
