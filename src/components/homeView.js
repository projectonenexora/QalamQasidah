/**
 * Halaman Beranda — Ringkasan nyata dari IndexedDB & aksi cepat.
 */

import { escapeHtml } from '../utils/dom.js';
import { getStorageStatus, countRecords, STORES } from '../services/storage.js';
import { getInstallState, promptInstall } from '../services/pwa.js';
import { loadSimulationDataset } from '../services/simulation.js';
import { showToast } from './toast.js';
import { navigateTo } from '../app/router.js';

export async function renderHomeView(container) {
  const [docCount, revCount, msCount, ocrCount] = await Promise.all([
    countRecords(STORES.DOCUMENTS).catch(() => 0),
    countRecords(STORES.REVISIONS).catch(() => 0),
    countRecords(STORES.MANUSCRIPTS).catch(() => 0),
    countRecords(STORES.OCR_RESULTS).catch(() => 0),
  ]);
  const storage = getStorageStatus();
  const install = getInstallState();

  container.innerHTML = `
    <section class="view" aria-labelledby="beranda-title">
      <div class="hero">
        <p class="hero__eyebrow">PWA Offline-First &middot; Android-First</p>
        <h1 id="beranda-title" class="hero__title">QASIDAH STUDIO</h1>
        <p class="hero__subtitle">
          Ruang penulisan, pengelolaan, digitalisasi manuskrip, dan dokumentasi qasidah Arab
          untuk penggunaan pribadi serta kelompok kecil Hajir Marawis Bondowoso.
        </p>
        <div class="hero__actions">
          <button type="button" class="btn btn--light" id="home-new-doc">Tulis Qasidah Baru</button>
          <a href="#/dokumen" class="btn btn--ghost-light">Lihat Dokumen</a>
          <a href="#/manuskrip" class="btn btn--ghost-light">Digitalisasi Manuskrip</a>
          ${
            install.canInstall
              ? `<button type="button" class="btn btn--ghost-light" id="home-install-pwa">Instal Aplikasi</button>`
              : ''
          }
        </div>
      </div>

      <div class="grid grid--4">
        <article class="card">
          <p class="card__label">Dokumen</p>
          <p class="card__value">${docCount}</p>
          <p class="card__note">Tersimpan lokal di perangkat.</p>
        </article>
        <article class="card">
          <p class="card__label">Riwayat Revisi</p>
          <p class="card__value">${revCount}</p>
          <p class="card__note">Revisi lama tidak dihapus otomatis.</p>
        </article>
        <article class="card">
          <p class="card__label">Manuskrip</p>
          <p class="card__value">${msCount}</p>
          <p class="card__note">Gambar asli immutable &amp; turunan.</p>
        </article>
        <article class="card">
          <p class="card__label">Hasil OCR</p>
          <p class="card__value">${ocrCount}</p>
          <p class="card__note">Wajib disetujui manusia (DEC-05).</p>
        </article>
      </div>

      <div class="notice">
        <p class="notice__title">Status Penyimpanan &amp; Keamanan Data</p>
        <p class="notice__body">
          ${escapeHtml(storage.label)}. Seluruh dokumen pribadi tetap lokal di perangkat,
          tidak dikirim ke server tanpa izin eksplisit, dan dapat di-backup dalam format JSON
          ber-checksum SHA-256 melalui menu Setelan.
        </p>
      </div>

      <div class="card">
        <div class="row row--between">
          <div>
            <h2 class="section-title" style="font-size:1rem;">Mode Simulasi &amp; Pengujian</h2>
            <p class="section-desc">
              Muat contoh uji terpisah bertanda <strong>[SIMULASI]</strong> (bukan teks qasidah asli)
              untuk mencoba Editor Arab, harakat, pencarian, manuskrip, OCR, dan PDF.
            </p>
          </div>
          <button type="button" class="btn btn--secondary btn--sm" id="home-load-sim">
            Muat Data Simulasi
          </button>
        </div>
      </div>
    </section>
  `;

  container.querySelector('#home-new-doc')?.addEventListener('click', () => {
    navigateTo('editor');
  });

  container.querySelector('#home-install-pwa')?.addEventListener('click', async () => {
    const res = await promptInstall();
    if (res.outcome === 'accepted') {
      showToast('Aplikasi sedang dipasang ke perangkat.', 'success');
    }
  });

  container.querySelector('#home-load-sim')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    try {
      await loadSimulationDataset();
      showToast('Data simulasi berhasil dimuat ke IndexedDB.', 'success');
      await renderHomeView(container);
    } catch (err) {
      showToast(err?.message || 'Gagal memuat data simulasi.', 'error');
      e.currentTarget.disabled = false;
    }
  });
}
