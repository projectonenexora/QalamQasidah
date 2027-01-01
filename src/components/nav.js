/**
 * Komponen navigasi responsif (header desktop & 5-tab bottom bar Android-first).
 */

import { getNetworkStatus } from '../services/network.js';

const NAV_ITEMS = [
  {
    id: 'beranda',
    label: 'Beranda',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/></svg>`,
  },
  {
    id: 'dokumen',
    label: 'Dokumen',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/></svg>`,
  },
  {
    id: 'editor',
    label: 'Editor',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  },
  {
    id: 'manuskrip',
    label: 'Manuskrip',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5L5 20"/></svg>`,
  },
  {
    id: 'pengaturan',
    label: 'Setelan',
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>`,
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
          <img src="${import.meta.env.BASE_URL}assets/logo.svg" alt="" class="brand__logo" width="36" height="36" />
          <span class="brand__text">
            <span class="brand__name">QASIDAH STUDIO</span>
            <span class="brand__sub">PWA Offline-First &middot; Arab</span>
          </span>
        </a>
        <nav class="nav-desktop" aria-label="Navigasi utama">
          ${desktopLinks}
        </nav>
        <div class="header-actions">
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
