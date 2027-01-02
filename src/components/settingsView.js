/**
 * Halaman Pengaturan, Tema Light/Dark, Integritas IndexedDB,
 * Backup & Restore ber-Checksum SHA-256 (DEC-08), Status PWA, dan Log Error.
 */

import { loadSettings, saveSettings } from '../services/settings.js';
import {
  checkDatabaseIntegrity,
  getStorageEstimate,
  getStorageStatus,
  resetDatabaseForSimulation,
} from '../services/storage.js';
import { loadSimulationDataset } from '../services/simulation.js';
import {
  exportBackupToFile,
  validateBackup,
  restoreBackup,
} from '../services/backup.js';
import { getNetworkStatus } from '../services/network.js';
import { getLogs, clearLogs } from '../services/logger.js';
import { getAllAvailableFonts } from '../modules/arabic-editor/typography/fonts.js';
import { escapeHtml } from '../utils/dom.js';
import { formatBytes, formatTanggalID } from '../utils/id.js';
import { showToast } from './toast.js';

export async function renderSettingsView(container) {
  let pendingBackupText = null;
  let pendingBackupPreview = null;

  async function render() {
    const [settings, integrity, estimate, fonts] = await Promise.all([
      loadSettings(),
      checkDatabaseIntegrity(),
      getStorageEstimate(),
      getAllAvailableFonts(),
    ]);
    const net = getNetworkStatus();
    const storageStatus = getStorageStatus();
    const logs = getLogs();

    container.innerHTML = `
      <section class="view" aria-labelledby="set-title">
        <div class="section-header">
          <div>
            <h1 id="set-title" class="section-title">Pengaturan</h1>
            <p class="section-desc">Tema, preferensi editor, integritas IndexedDB, backup/restore, dan diagnostik.</p>
          </div>
        </div>

        <div class="card">
          <h2 class="section-title" style="font-size:1rem;margin-bottom:0.7rem;">Tampilan &amp; Editor</h2>
          <div class="grid grid--2" style="gap:0.65rem;">
            <div class="field">
              <label class="field__label" for="s-theme">Tema Aplikasi</label>
              <select class="select" id="s-theme">
                <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Terang (Light)</option>
                <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>Gelap (Dark)</option>
              </select>
            </div>
            <div class="field">
              <label class="field__label" for="s-font">Font Arab Default</label>
              <select class="select" id="s-font">
                ${fonts.map((f) => `<option value="${escapeHtml(f.id)}" ${settings.defaultFont === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field__label" for="s-kb">Keyboard Default</label>
              <select class="select" id="s-kb">
                <option value="standard" ${settings.defaultKeyboard === 'standard' ? 'selected' : ''}>Standard (LTR)</option>
                <option value="regular" ${settings.defaultKeyboard === 'regular' ? 'selected' : ''}>Regular (RTL)</option>
                <option value="arabic" ${settings.defaultKeyboard === 'arabic' ? 'selected' : ''}>Arabic (RTL + Harakat)</option>
                <option value="virtual" ${settings.defaultKeyboard === 'virtual' ? 'selected' : ''}>Virtual Keyboard</option>
              </select>
            </div>
            <div class="field">
              <label class="field__label" for="s-size">Ukuran Teks Default (px)</label>
              <input class="input" type="number" id="s-size" min="14" max="72" value="${settings.fontSize}" />
            </div>
          </div>
          <div class="row" style="margin-top:0.85rem;">
            <button type="button" class="btn btn--primary btn--sm" id="s-save-btn">Simpan Pengaturan</button>
          </div>
        </div>

        <div class="card">
          <h2 class="section-title" style="font-size:1rem;margin-bottom:0.65rem;">Backup &amp; Restore (DEC-08)</h2>
          <p class="section-desc" style="margin-bottom:0.75rem;">File backup berformat JSON dilengkapi manifest &amp; checksum SHA-256. Restore memiliki pratinjau dan default mode <strong>Gabung (aman, tidak menimpa data asli)</strong>.</p>
          <div class="row" style="margin-bottom:0.75rem;">
            <button type="button" class="btn btn--primary btn--sm" id="bk-export">Ekspor Backup JSON</button>
            <label class="btn btn--secondary btn--sm" for="bk-import-file" style="cursor:pointer;">Pilih File Backup untuk Pratinjau</label>
            <input type="file" id="bk-import-file" accept=".json,application/json" style="display:none;" />
          </div>
          ${
            pendingBackupPreview
              ? `
                <div class="notice ${pendingBackupPreview.valid ? '' : 'notice--danger'}">
                  <p class="notice__title">${pendingBackupPreview.valid ? 'Backup Valid (Checksum Terverifikasi)' : 'Validasi Backup Gagal'}</p>
                  ${
                    pendingBackupPreview.valid
                      ? `
                        <p class="notice__body">
                          Total record: <strong>${pendingBackupPreview.totalRecords}</strong> &middot;
                          Skema: v${pendingBackupPreview.manifest.schemaVersion} &middot;
                          Dibuat: ${escapeHtml(formatTanggalID(pendingBackupPreview.manifest.createdAt))}
                        </p>
                        <div class="row" style="margin-top:0.5rem;">
                          <button type="button" class="btn btn--primary btn--sm" id="bk-restore-merge">Pulihkan (Gabung Aman)</button>
                          <button type="button" class="btn btn--danger btn--sm" id="bk-restore-replace">Ganti Total (Konfirmasi)</button>
                        </div>
                      `
                      : `<p class="notice__body">${escapeHtml(pendingBackupPreview.error)}</p>`
                  }
                </div>
              `
              : ''
          }
        </div>

        <div class="card">
          <h2 class="section-title" style="font-size:1rem;margin-bottom:0.65rem;">Status Penyimpanan &amp; Keamanan Data</h2>
          <div class="notice" style="margin-bottom:0.75rem;">
            <p class="notice__body">
              ${escapeHtml(storageStatus.label)}. Seluruh dokumen pribadi tetap lokal di perangkat,
              tidak dikirim ke server tanpa izin eksplisit, dan dapat di-backup dalam format JSON
              ber-checksum SHA-256.
            </p>
          </div>
          <div class="info-list">
            <div class="info-row">
              <span class="info-row__key">Database IndexedDB</span>
              <span class="badge ${integrity.ok ? 'badge--ready' : 'badge--danger'}">${integrity.ok ? 'Integritas OK (11 store)' : 'Perlu Pemeriksaan'}</span>
            </div>
            <div class="info-row">
              <span class="info-row__key">Total Record Lokal</span>
              <span class="info-row__val">${integrity.totalRecords}</span>
            </div>
            <div class="info-row">
              <span class="info-row__key">Estimasi Penggunaan</span>
              <span class="info-row__val">${estimate.supported ? `${formatBytes(estimate.usage)} / ${formatBytes(estimate.quota)}` : 'Tidak tersedia'}</span>
            </div>
            <div class="info-row">
              <span class="info-row__key">Status Jaringan</span>
              <span class="badge ${net.online ? 'badge--ready' : 'badge--pending'}">${escapeHtml(net.label)}</span>
            </div>
            <div class="info-row">
              <span class="info-row__key">Versi Aplikasi</span>
              <span class="info-row__val">0.1.0 (PWA Android-First)</span>
            </div>
          </div>
          <div class="row" style="margin-top:0.85rem;">
            <button type="button" class="btn btn--secondary btn--sm" id="s-load-sim">Muat Data Simulasi</button>
            <button type="button" class="btn btn--danger btn--sm" id="s-reset-db">Reset Database (Khusus Simulasi)</button>
          </div>
          <p class="card__note" style="margin-top:0.45rem;">Data simulasi bertanda <strong>[SIMULASI]</strong> (bukan teks qasidah asli) untuk mencoba seluruh fitur.</p>
        </div>

        <div class="card">
          <div class="row row--between" style="margin-bottom:0.5rem;">
            <h2 class="section-title" style="font-size:1rem;">Log Error &amp; Diagnostik (${logs.length})</h2>
            <button type="button" class="btn btn--secondary btn--sm" id="s-clear-logs">Bersihkan Log</button>
          </div>
          ${
            logs.length
              ? `<div class="info-list">${logs.slice(0, 12).map((l) => `<div class="info-row"><span class="info-row__key code-mono">[${escapeHtml(l.level)}] ${escapeHtml(l.source)}: ${escapeHtml(l.message)}</span><span class="info-row__val" style="font-size:0.72rem;">${escapeHtml(formatTanggalID(l.timestamp))}</span></div>`).join('')}</div>`
              : `<p class="card__note">Tidak ada error yang tercatat.</p>`
          }
        </div>
      </section>
    `;

    container.querySelector('#s-save-btn')?.addEventListener('click', async () => {
      await saveSettings({
        theme: container.querySelector('#s-theme').value,
        defaultFont: container.querySelector('#s-font').value,
        defaultKeyboard: container.querySelector('#s-kb').value,
        fontSize: Number(container.querySelector('#s-size').value) || 28,
      });
      showToast('Pengaturan disimpan.', 'success');
      render();
    });

    container.querySelector('#bk-export')?.addEventListener('click', async () => {
      try {
        const res = await exportBackupToFile();
        showToast(`Backup diekspor: ${res.filename} (${res.manifest.totalRecords} record).`, 'success');
      } catch (err) {
        showToast(err?.message || 'Gagal mengekspor backup.', 'error');
      }
    });

    container.querySelector('#bk-import-file')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      pendingBackupText = await file.text();
      pendingBackupPreview = await validateBackup(pendingBackupText);
      render();
    });

    container.querySelector('#bk-restore-merge')?.addEventListener('click', async () => {
      try {
        const report = await restoreBackup(pendingBackupText, { mode: 'merge' });
        pendingBackupText = null;
        pendingBackupPreview = null;
        showToast(`Restore selesai: +${report.added} ditambah, ${report.skipped} dilewati (aman).`, 'success');
        render();
      } catch (err) {
        showToast(err?.message || 'Restore gagal.', 'error');
      }
    });

    container.querySelector('#bk-restore-replace')?.addEventListener('click', async () => {
      const ok = window.confirm('PERINGATAN: Mode Ganti Total akan mengganti seluruh isi database lokal dengan isi backup ini. Lanjutkan?');
      if (!ok) return;
      try {
        const report = await restoreBackup(pendingBackupText, { mode: 'replace', confirmReplace: true });
        pendingBackupText = null;
        pendingBackupPreview = null;
        showToast(`Restore ganti total selesai: ${report.replaced} record dipulihkan.`, 'warn');
        render();
      } catch (err) {
        showToast(err?.message || 'Restore gagal.', 'error');
      }
    });

    container.querySelector('#s-load-sim')?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      try {
        await loadSimulationDataset();
        showToast('Data simulasi berhasil dimuat ke IndexedDB.', 'success');
        render();
      } catch (err) {
        showToast(err?.message || 'Gagal memuat data simulasi.', 'error');
        e.currentTarget.disabled = false;
      }
    });

    container.querySelector('#s-reset-db')?.addEventListener('click', async () => {
      const ok = window.confirm('Hapus SELURUH data lokal IndexedDB untuk keperluan simulasi/pengujian? Pastikan Anda sudah membuat backup jika diperlukan.');
      if (!ok) return;
      await resetDatabaseForSimulation(true);
      showToast('Database lokal direset untuk simulasi.', 'warn');
      render();
    });

    container.querySelector('#s-clear-logs')?.addEventListener('click', () => {
      clearLogs();
      showToast('Log diagnostik dibersihkan.', 'info');
      render();
    });
  }

  await render();
}
