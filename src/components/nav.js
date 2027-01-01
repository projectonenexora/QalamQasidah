/**
 * Komponen navigasi responsif (header desktop & bilah navigasi bawah Android/mobile).
 */

import { getNetworkStatus } from '../services/network.js';

const NAV_ITEMS = [
  {
    id: 'beranda',
    label: 'Beranda',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>`,
  },
  {
    id: 'modul',
    label: 'Modul',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>`,
  },
  {
    id: 'tentang',
    label: 'Tentang',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.5" r="0.8" fill="currentColor" stroke="none"/></svg>`,
  },
];

export function renderHeader(activeRoute, networkStatus = getNetworkStatus()) {
  const desktopLinks = NAV_ITEMS.map(
    (item) => `
      <a
        href="#/${item.id}"
        class="nav-desktop__link"
        ${activeRoute === item.id ? 'aria-current="page"' : ''}
      >
        <span class="nav-desktop__icon">${item.icon}</span>
        <span>${item.label}</span>
      </a>
    `
  ).join('');

  const chipClass = networkStatus.online ? 'status-chip' : 'status-chip status-chip--offline';

  return `
    <header class="app-header">
      <div class="app-header__inner">
        <a href="#/beranda" class="brand" aria-label="QASIDAH STUDIO Beranda">
          <img src="/assets/logo.svg" alt="" class="brand__logo" width="38" height="38" />
          <span class="brand__text">
            <span class="brand__name">QASIDAH STUDIO</span>
            <span class="brand__sub">Offline-First &middot; PWA Android-First</span>
          </span>
        </a>
        <nav class="nav-desktop" aria-label="Navigasi utama">
          ${desktopLinks}
        </nav>
        <span
          class="${chipClass}"
          id="network-status-chip"
          role="status"
          aria-live="polite"
          title="${networkStatus.detail}"
        >
          <span class="status-chip__dot" aria-hidden="true"></span>
          <span class="status-chip__label">${networkStatus.label}</span>
        </span>
      </div>
    </header>
  `;
}

export function renderMobileNav(activeRoute) {
  const mobileLinks = NAV_ITEMS.map(
    (item) => `
      <a
        href="#/${item.id}"
        class="nav-mobile__link"
        ${activeRoute === item.id ? 'aria-current="page"' : ''}
      >
        <span class="nav-mobile__icon">${item.icon}</span>
        <span>${item.label}</span>
      </a>
    `
  ).join('');

  return `
    <nav class="nav-mobile" aria-label="Navigasi bawah">
      ${mobileLinks}
    </nav>
  `;
}
