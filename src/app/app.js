/**
 * Orkestrasi utama aplikasi QASIDAH STUDIO.
 */

import { renderHeader, renderMobileNav } from '../components/nav.js';
import { renderView } from '../components/views.js';
import { getCurrentRoute, onRouteChange } from './router.js';

export function mountApp(rootElement) {
  if (!rootElement) {
    throw new Error('Elemen root #app tidak ditemukan.');
  }

  const render = (route) => {
    rootElement.innerHTML = `
      <div class="app-shell">
        ${renderHeader(route)}
        <main class="app-main" id="main-content">
          ${renderView(route)}
        </main>
        ${renderMobileNav(route)}
      </div>
    `;
  };

  render(getCurrentRoute());
  onRouteChange(render);
}
