/**
 * Orkestrasi utama aplikasi QASIDAH STUDIO.
 * - Menginisialisasi error logger, tema lokal, IndexedDB, PWA, dan status jaringan.
 * - Menggunakan lazy loading (dynamic import) untuk modul berat agar app shell ringan.
 */

import { renderHeader, renderMobileNav } from '../components/nav.js';
import { getNetworkStatus, onNetworkChange } from '../services/network.js';
import { registerPWA } from '../services/pwa.js';
import { initErrorLogger, logEvent } from '../services/logger.js';
import { openDatabase } from '../services/storage.js';
import { loadSettings, applyTheme } from '../services/settings.js';
import { escapeHtml, qs } from '../utils/dom.js';
import { parseRoute, onRouteChange } from './router.js';

async function loadView(route, container, params) {
  switch (route) {
    case 'dokumen': {
      const { renderDocumentsView } = await import('../components/documentsView.js');
      return renderDocumentsView(container, params);
    }
    case 'editor': {
      const { renderEditorView } = await import('../modules/arabic-editor/workspace/editorView.js');
      return renderEditorView(container, params);
    }
    case 'manuskrip': {
      const { renderManuscriptsView } = await import('../components/manuscriptsView.js');
      return renderManuscriptsView(container, params);
    }
    case 'pengaturan': {
      const { renderSettingsView } = await import('../components/settingsView.js');
      return renderSettingsView(container, params);
    }
    case 'beranda':
    default: {
      const { renderHomeView } = await import('../components/homeView.js');
      return renderHomeView(container, params);
    }
  }
}

export async function mountApp(rootElement) {
  if (!rootElement) {
    throw new Error('Elemen root #app tidak ditemukan.');
  }

  initErrorLogger();

  let currentNetwork = getNetworkStatus();
  let pendingUpdate = null;

  // Inisialisasi database & tema secara aman tanpa memblokir tampilan awal
  openDatabase()
    .then(() => loadSettings())
    .then((settings) => applyTheme(settings.theme))
    .catch((err) => {
      logEvent('error', 'app.bootstrap', 'Gagal menginisialisasi IndexedDB', err?.message);
    });

  const updateNetworkChip = (status) => {
    currentNetwork = status;
    const chip = qs('#network-status-chip', rootElement);
    if (!chip) return;
    chip.className = status.online ? 'status-chip' : 'status-chip status-chip--offline';
    chip.setAttribute('title', status.detail);
    const label = qs('.status-chip__label', chip);
    if (label) label.textContent = status.label;
  };

  const renderUpdateBanner = () => {
    if (!pendingUpdate) return '';
    return `
      <aside class="update-banner" role="alert" aria-live="polite">
        <p class="update-banner__text">${escapeHtml(pendingUpdate.message)}</p>
        <div class="update-banner__actions">
          <button type="button" class="update-banner__btn update-banner__btn--primary" id="pwa-apply-update">
            Muat Ulang
          </button>
          <button type="button" class="update-banner__btn update-banner__btn--ghost" id="pwa-dismiss-update">
            Nanti
          </button>
        </div>
      </aside>
    `;
  };

  const bindUpdateBanner = () => {
    const applyBtn = qs('#pwa-apply-update', rootElement);
    const dismissBtn = qs('#pwa-dismiss-update', rootElement);
    if (applyBtn && pendingUpdate) {
      applyBtn.addEventListener('click', () => pendingUpdate.applyUpdate());
    }
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        pendingUpdate = null;
        const banner = qs('.update-banner', rootElement);
        if (banner) banner.remove();
      });
    }
  };

  const render = async ({ route, params }) => {
    if (route !== 'editor') {
      document.body.classList.remove('editor-fullscreen');
    }
    rootElement.innerHTML = `
      <div class="app-shell">
        ${renderHeader(route, currentNetwork)}
        ${renderUpdateBanner()}
        <main class="app-main" id="main-content">
          <div class="empty-state">Memuat tampilan...</div>
        </main>
        ${renderMobileNav(route)}
      </div>
    `;
    bindUpdateBanner();

    const mainEl = qs('#main-content', rootElement);
    try {
      await loadView(route, mainEl, params);
    } catch (err) {
      logEvent('error', `view.${route}`, err?.message || 'Gagal memuat tampilan');
      if (mainEl) {
        mainEl.innerHTML = `
          <div class="notice notice--danger">
            <p class="notice__title">Gagal memuat tampilan</p>
            <p class="notice__body">${escapeHtml(err?.message || 'Terjadi kesalahan.')}</p>
          </div>
        `;
      }
    }
  };

  await render(parseRoute());
  onRouteChange(render);
  onNetworkChange(updateNetworkChip);

  registerPWA({
    onUpdateAvailable: (update) => {
      pendingUpdate = update;
      render(parseRoute());
    },
  });
}
