/**
 * Orkestrasi utama aplikasi QASIDAH STUDIO.
 */

import { renderHeader, renderMobileNav } from '../components/nav.js';
import { renderView } from '../components/views.js';
import { getNetworkStatus, onNetworkChange } from '../services/network.js';
import { registerPWA } from '../services/pwa.js';
import { escapeHtml, qs } from '../utils/dom.js';
import { getCurrentRoute, onRouteChange } from './router.js';

export function mountApp(rootElement) {
  if (!rootElement) {
    throw new Error('Elemen root #app tidak ditemukan.');
  }

  let currentNetwork = getNetworkStatus();
  let pendingUpdate = null;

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

  const render = (route) => {
    rootElement.innerHTML = `
      <div class="app-shell">
        ${renderHeader(route, currentNetwork)}
        ${renderUpdateBanner()}
        <main class="app-main" id="main-content">
          ${renderView(route)}
        </main>
        ${renderMobileNav(route)}
      </div>
    `;
    bindUpdateBanner();
  };

  render(getCurrentRoute());
  onRouteChange(render);
  onNetworkChange(updateNetworkChip);

  registerPWA({
    onUpdateAvailable: (update) => {
      pendingUpdate = update;
      render(getCurrentRoute());
    },
  });
}
