/**
 * Router hash sederhana untuk navigasi awal tanpa dependency eksternal.
 */

export const DEFAULT_ROUTE = 'beranda';

export const ROUTES = ['beranda', 'modul', 'tentang'];

export function getCurrentRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return ROUTES.includes(raw) ? raw : DEFAULT_ROUTE;
}

export function navigateTo(route) {
  const target = ROUTES.includes(route) ? route : DEFAULT_ROUTE;
  window.location.hash = `#/${target}`;
}

export function onRouteChange(handler) {
  const listener = () => handler(getCurrentRoute());
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}
