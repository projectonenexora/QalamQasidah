/**
 * Halaman Digitalisasi Manuskrip, Hybrid OCR (DEC-01, DEC-05), & PDF Manuskrip (DEC-04).
 * ATURAN MUTLAK: Gambar manuskrip asli tidak pernah diubah; enhancement menghasilkan turunan.
 */

import {
  listManuscripts,
  importManuscriptFile,
  processImageDataUrl,
  saveDerivedManuscript,
  deleteManuscript,
} from '../services/manuscripts.js';
import {
  listOcrResults,
  runLocalOcr,
  updateOcrDraft,
  approveOcrToDocument,
  rejectOcrResult,
  OCR_STATUS,
} from '../services/ocr.js';
import {
  buildManuscriptPdfHtml,
  openPrintablePdfWindow,
  PAGE_SIZES,
} from '../services/pdf.js';
import { escapeHtml } from '../utils/dom.js';
import { formatBytes, formatTanggalID } from '../utils/id.js';
import { navigateTo } from '../app/router.js';
import { showToast } from './toast.js';

function highlightUncertainHtml(text) {
  return escapeHtml(text).replace(
    /(\[\?\]|\uFFFD+|_{2,})/g,
    '<mark class="highlight-uncertain">$1</mark>'
  );
}

export async function renderManuscriptsView(container) {
  let selectedId = null;
  let activeTab = 'enhance'; // 'enhance' | 'ocr' | 'pdf'
  let previewUrl = null;
  let params = {
    rotate: 0,
    deskew: 0,
    brightness: 0,
    contrast: 0,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    cropLeft: 0,
    grayscale: false,
    denoise: false,
    sharpen: false,
  };

  async function render() {
    const manuscripts = await listManuscripts();
    if (!selectedId && manuscripts.length > 0) {
      selectedId = manuscripts.find((m) => m.isOriginal)?.id || manuscripts[0].id;
    }
    const selected = manuscripts.find((m) => m.id === selectedId) || null;
    const ocrResults = selected ? await listOcrResults({ manuscriptId: selected.id }) : [];

    const cards = manuscripts.length
      ? manuscripts
          .map(
            (m) => `
              <article class="doc-card" style="${m.id === selectedId ? 'border-color:var(--color-primary);' : ''}">
                <img class="ms-thumb" src="${m.dataUrl}" alt="${escapeHtml(m.title)}" />
                <div class="row row--between">
                  <strong style="font-size:0.88rem;">${escapeHtml(m.title)}</strong>
                  <span class="badge ${m.isOriginal ? 'badge--ready' : 'badge--neutral'}">${m.isOriginal ? 'Asli' : 'Turunan'}</span>
                </div>
                <div class="doc-card__meta">${m.width}×${m.height} &middot; ${formatBytes(m.sizeBytes)}</div>
                <div class="doc-card__actions">
                  <button type="button" class="btn btn--primary btn--sm" data-select-ms="${escapeHtml(m.id)}">Pilih</button>
                  <button type="button" class="btn btn--danger btn--sm" data-del-ms="${escapeHtml(m.id)}">Hapus</button>
                </div>
              </article>
            `
          )
          .join('')
      : `<div class="empty-state">Belum ada gambar manuskrip. Gunakan tombol <strong>Import Gambar</strong> atau <strong>Kamera</strong> di atas.</div>`;

    container.innerHTML = `
      <section class="view" aria-labelledby="ms-title">
        <div class="section-header">
          <div>
            <h1 id="ms-title" class="section-title">Manuskrip &amp; OCR</h1>
            <p class="section-desc">Gambar asli bersifat immutable; hasil proses disimpan sebagai turunan terpisah.</p>
          </div>
          <div class="row">
            <label class="btn btn--primary btn--sm" for="ms-import-file" style="cursor:pointer;">+ Import Gambar</label>
            <input type="file" id="ms-import-file" accept="image/jpeg,image/png,image/webp" multiple style="display:none;" />
            <label class="btn btn--secondary btn--sm" for="ms-camera-file" style="cursor:pointer;">Kamera</label>
            <input type="file" id="ms-camera-file" accept="image/*" capture="environment" style="display:none;" />
          </div>
        </div>

        <div class="ms-grid">${cards}</div>

        ${
          selected
            ? `
              <div class="card">
                <div class="row row--between" style="margin-bottom:0.7rem;">
                  <div>
                    <h2 class="section-title" style="font-size:1.05rem;">${escapeHtml(selected.title)}</h2>
                    <span class="badge ${selected.isOriginal ? 'badge--ready' : 'badge--neutral'}">${selected.isOriginal ? 'Asli (Immutable)' : 'Turunan Hasil Proses'}</span>
                  </div>
                  <div class="tabs">
                    <button type="button" class="tab ${activeTab === 'enhance' ? 'tab--active' : ''}" data-ms-tab="enhance">Enhancement</button>
                    <button type="button" class="tab ${activeTab === 'ocr' ? 'tab--active' : ''}" data-ms-tab="ocr">OCR Hybrid</button>
                    <button type="button" class="tab ${activeTab === 'pdf' ? 'tab--active' : ''}" data-ms-tab="pdf">PDF Manuskrip</button>
                  </div>
                </div>

                ${
                  activeTab === 'enhance'
                    ? `
                      <img class="ms-img" id="ms-preview-img" src="${previewUrl || selected.dataUrl}" alt="Pratinjau manuskrip" style="margin-bottom:0.85rem;" />
                      <div class="grid grid--2" style="gap:0.55rem;margin-bottom:0.85rem;">
                        <label class="range-row">Putar (°): <input type="range" id="p-rotate" min="-180" max="180" step="90" value="${params.rotate}" /><span>${params.rotate}</span></label>
                        <label class="range-row">Deskew (°): <input type="range" id="p-deskew" min="-10" max="10" step="0.5" value="${params.deskew}" /><span>${params.deskew}</span></label>
                        <label class="range-row">Terang: <input type="range" id="p-bright" min="-80" max="80" value="${params.brightness}" /><span>${params.brightness}</span></label>
                        <label class="range-row">Kontras: <input type="range" id="p-contrast" min="-80" max="80" value="${params.contrast}" /><span>${params.contrast}</span></label>
                        <label class="range-row">Crop Atas %: <input type="range" id="p-ct" min="0" max="35" value="${params.cropTop}" /><span>${params.cropTop}</span></label>
                        <label class="range-row">Crop Bawah %: <input type="range" id="p-cb" min="0" max="35" value="${params.cropBottom}" /><span>${params.cropBottom}</span></label>
                        <label class="range-row">Crop Kiri %: <input type="range" id="p-cl" min="0" max="35" value="${params.cropLeft}" /><span>${params.cropLeft}</span></label>
                        <label class="range-row">Crop Kanan %: <input type="range" id="p-cr" min="0" max="35" value="${params.cropRight}" /><span>${params.cropRight}</span></label>
                      </div>
                      <div class="row" style="margin-bottom:0.85rem;font-size:0.85rem;">
                        <label><input type="checkbox" id="p-gray" ${params.grayscale ? 'checked' : ''} /> Grayscale</label>
                        <label><input type="checkbox" id="p-denoise" ${params.denoise ? 'checked' : ''} /> Kurangi Noise</label>
                        <label><input type="checkbox" id="p-sharpen" ${params.sharpen ? 'checked' : ''} /> Pertajam</label>
                      </div>
                      <div class="row">
                        <button type="button" class="btn btn--secondary btn--sm" id="ms-apply-preview">Terapkan Pratinjau</button>
                        <button type="button" class="btn btn--primary btn--sm" id="ms-save-derived">Simpan sebagai Turunan Baru</button>
                        <button type="button" class="btn btn--secondary btn--sm" id="ms-reset-params">Reset Filter</button>
                      </div>
                    `
                    : ''
                }

                ${
                  activeTab === 'ocr'
                    ? `
                      <div class="notice" style="margin-bottom:0.8rem;">
                        <p class="notice__title">Local OCR First (DEC-05)</p>
                        <p class="notice__body">Hasil OCR disimpan terpisah, menandai karakter tidak pasti (<code>[?]</code>), dan <strong>wajib disetujui manusia</strong> sebelum masuk ke dokumen sebagai revisi baru.</p>
                      </div>
                      <div class="row" style="margin-bottom:0.85rem;">
                        <button type="button" class="btn btn--primary btn--sm" id="ocr-run-local">Buat Draf Transkripsi Lokal</button>
                      </div>
                      <div class="doc-list">
                        ${
                          ocrResults.length
                            ? ocrResults
                                .map(
                                  (r) => `
                                    <article class="doc-card">
                                      <div class="row row--between">
                                        <strong>${escapeHtml(r.engineLabel)}</strong>
                                        <span class="badge ${r.status === OCR_STATUS.APPROVED ? 'badge--ready' : r.status === OCR_STATUS.REJECTED ? 'badge--danger' : 'badge--pending'}">${escapeHtml(r.status)}</span>
                                      </div>
                                      <p class="card__note">${escapeHtml(r.confidenceNote)}</p>
                                      <div class="doc-card__meta">${escapeHtml(formatTanggalID(r.createdAt))}</div>
                                      <textarea class="textarea" dir="rtl" lang="ar" rows="4" data-ocr-text="${escapeHtml(r.id)}" placeholder="Ketik/koreksi transkripsi Arab di sini... Tandai bagian ragu dengan [?]">${escapeHtml(r.editedText || r.rawText)}</textarea>
                                      ${
                                        r.lowConfidenceSpans?.length
                                          ? `<div class="notice"><p class="notice__title">${r.lowConfidenceSpans.length} bagian ditandai tidak pasti:</p><p class="notice__body" dir="rtl" lang="ar">${highlightUncertainHtml(r.editedText || r.rawText)}</p></div>`
                                          : ''
                                      }
                                      <div class="doc-card__actions">
                                        <button type="button" class="btn btn--secondary btn--sm" data-ocr-save="${escapeHtml(r.id)}">Simpan Koreksi</button>
                                        <button type="button" class="btn btn--primary btn--sm" data-ocr-approve="${escapeHtml(r.id)}">Setujui Manusia &amp; Simpan ke Dokumen</button>
                                        <button type="button" class="btn btn--danger btn--sm" data-ocr-reject="${escapeHtml(r.id)}">Tolak</button>
                                      </div>
                                    </article>
                                  `
                                )
                                .join('')
                            : `<div class="empty-state">Belum ada hasil OCR untuk halaman ini.</div>`
                        }
                      </div>
                    `
                    : ''
                }

                ${
                  activeTab === 'pdf'
                    ? `
                      <p class="section-desc" style="margin-bottom:0.75rem;">Ekspor PDF berdasarkan sumber gambar yang dipilih secara eksplisit (${selected.isOriginal ? 'Asli' : 'Turunan'}).</p>
                      <div class="grid grid--2" style="gap:0.65rem;margin-bottom:0.85rem;">
                        <div class="field">
                          <label class="field__label" for="ms-pdf-source">Sumber Halaman</label>
                          <select class="select" id="ms-pdf-source">
                            <option value="selected">Hanya halaman terpilih (${escapeHtml(selected.title)})</option>
                            <option value="originals">Semua halaman ASLI</option>
                            <option value="derived">Semua halaman TURUNAN</option>
                          </select>
                        </div>
                        <div class="field">
                          <label class="field__label" for="ms-pdf-size">Ukuran Halaman</label>
                          <select class="select" id="ms-pdf-size">
                            ${Object.entries(PAGE_SIZES).map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`).join('')}
                          </select>
                        </div>
                      </div>
                      <button type="button" class="btn btn--primary btn--sm" id="ms-export-pdf-btn">Buka Pratinjau &amp; Cetak PDF Manuskrip</button>
                    `
                    : ''
                }
              </div>
            `
            : ''
        }
      </section>
    `;

    const handleImport = async (files) => {
      let count = 0;
      for (const file of files) {
        try {
          const ms = await importManuscriptFile(file, { pageNumber: count + 1 });
          selectedId = ms.id;
          count++;
        } catch (err) {
          showToast(err?.message || 'Gagal mengimpor gambar.', 'error');
        }
      }
      if (count > 0) {
        showToast(`${count} halaman manuskrip asli diimpor (immutable).`, 'success');
        previewUrl = null;
        render();
      }
    };

    container.querySelector('#ms-import-file')?.addEventListener('change', (e) => handleImport(e.target.files));
    container.querySelector('#ms-camera-file')?.addEventListener('change', (e) => handleImport(e.target.files));

    container.querySelectorAll('[data-select-ms]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedId = btn.dataset.selectMs;
        previewUrl = null;
        render();
      });
    });

    container.querySelectorAll('[data-del-ms]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.confirm('Hapus gambar manuskrip ini?')) return;
        await deleteManuscript(btn.dataset.delMs, { confirmed: true });
        if (selectedId === btn.dataset.delMs) selectedId = null;
        showToast('Manuskrip dihapus.', 'warn');
        render();
      });
    });

    container.querySelectorAll('[data-ms-tab]').forEach((btn) => {
      btn.addEventListener('click', () => { activeTab = btn.dataset.msTab; render(); });
    });

    const readParams = () => {
      params.rotate = Number(container.querySelector('#p-rotate')?.value || 0);
      params.deskew = Number(container.querySelector('#p-deskew')?.value || 0);
      params.brightness = Number(container.querySelector('#p-bright')?.value || 0);
      params.contrast = Number(container.querySelector('#p-contrast')?.value || 0);
      params.cropTop = Number(container.querySelector('#p-ct')?.value || 0);
      params.cropBottom = Number(container.querySelector('#p-cb')?.value || 0);
      params.cropLeft = Number(container.querySelector('#p-cl')?.value || 0);
      params.cropRight = Number(container.querySelector('#p-cr')?.value || 0);
      params.grayscale = Boolean(container.querySelector('#p-gray')?.checked);
      params.denoise = Boolean(container.querySelector('#p-denoise')?.checked);
      params.sharpen = Boolean(container.querySelector('#p-sharpen')?.checked);
    };

    container.querySelector('#ms-apply-preview')?.addEventListener('click', async () => {
      readParams();
      const res = await processImageDataUrl(selected.dataUrl, params);
      previewUrl = res.dataUrl;
      render();
    });

    container.querySelector('#ms-save-derived')?.addEventListener('click', async () => {
      readParams();
      try {
        await saveDerivedManuscript(selected.id, params, 'Enhanced');
        showToast('Hasil enhancement disimpan sebagai file turunan baru. File asli tetap utuh.', 'success');
        previewUrl = null;
        render();
      } catch (err) {
        showToast(err?.message || 'Gagal menyimpan turunan.', 'error');
      }
    });

    container.querySelector('#ms-reset-params')?.addEventListener('click', () => {
      params = { rotate: 0, deskew: 0, brightness: 0, contrast: 0, cropTop: 0, cropRight: 0, cropBottom: 0, cropLeft: 0, grayscale: false, denoise: false, sharpen: false };
      previewUrl = null;
      render();
    });

    container.querySelector('#ocr-run-local')?.addEventListener('click', async () => {
      await runLocalOcr({ manuscriptId: selected.id, documentId: selected.documentId });
      showToast('Draf OCR lokal dibuat. Silakan periksa & ketik koreksi.', 'info');
      render();
    });

    container.querySelectorAll('[data-ocr-save]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.ocrSave;
        const txt = container.querySelector(`[data-ocr-text="${id}"]`)?.value || '';
        await updateOcrDraft(id, txt);
        showToast('Koreksi OCR disimpan.', 'success');
        render();
      });
    });

    container.querySelectorAll('[data-ocr-approve]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.ocrApprove;
        const txt = container.querySelector(`[data-ocr-text="${id}"]`)?.value || '';
        await updateOcrDraft(id, txt);
        const ok = window.confirm('Persetujuan Manusia (DEC-05):\nApakah Anda sudah memeriksa teks ini dan menyetujui untuk disimpan sebagai revisi dokumen baru?');
        if (!ok) return;
        const res = await approveOcrToDocument(id, {
          targetDocumentId: selected.documentId,
          newDocumentTitle: `Transkripsi — ${selected.title}`,
          humanConfirmed: true,
        });
        showToast('Transkripsi disetujui & disimpan sebagai revisi baru.', 'success');
        navigateTo('editor', { id: res.document.id });
      });
    });

    container.querySelectorAll('[data-ocr-reject]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await rejectOcrResult(btn.dataset.ocrReject);
        showToast('Hasil OCR ditandai ditolak.', 'warn');
        render();
      });
    });

    container.querySelector('#ms-export-pdf-btn')?.addEventListener('click', () => {
      const mode = container.querySelector('#ms-pdf-source').value;
      const pages =
        mode === 'originals'
          ? manuscripts.filter((m) => m.isOriginal)
          : mode === 'derived'
            ? manuscripts.filter((m) => !m.isOriginal)
            : [selected];
      if (!pages.length) {
        showToast('Tidak ada halaman manuskrip pada sumber yang dipilih.', 'warn');
        return;
      }
      try {
        const html = buildManuscriptPdfHtml({
          title: selected.title,
          pages,
          pageSize: container.querySelector('#ms-pdf-size').value,
        });
        openPrintablePdfWindow(html);
        showToast('Pratinjau PDF manuskrip terbuka.', 'success');
      } catch (err) {
        showToast(err?.message || 'Gagal membuka pratinjau PDF.', 'error');
      }
    });
  }

  await render();
}
