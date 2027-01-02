/**
 * Halaman Beranda — Ringkas, bersih, dan fokus pada aksi utama.
 */

import { countRecords, STORES } from '../services/storage.js';
import { getInstallState, promptInstall } from '../services/pwa.js';
import { showToast } from './toast.js';
import { navigateTo } from '../app/router.js';

export async function renderHomeView(container) {
  const [docCount, revCount, msCount, ocrCount] = await Promise.all([
    countRecords(STORES.DOCUMENTS).catch(() => 0),
    countRecords(STORES.REVISIONS).catch(() => 0),
    countRecords(STORES.MANUSCRIPTS).catch(() => 0),
    countRecords(STORES.OCR_RESULTS).catch(() => 0),
  ]);
  const install = getInstallState();

  container.innerHTML = `
    <section class="view" aria-labelledby="beranda-title">
      <div class="hero">
        <h1 id="beranda-title" class="hero__title">QASIDAH STUDIO</h1>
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
}
