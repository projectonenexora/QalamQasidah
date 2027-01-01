/**
 * Router hash SPA ringan dengan dukungan parameter ID (mis. #/editor?id=doc_...).
 */

export const DEFAULT_ROUTE = 'beranda';

export const ROUTES = ['beranda', 'dokumen', 'editor', 'manuskrip', 'pengaturan'];

export function parseRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const [pathPart, queryPart] = raw.split('?');
  const route = ROUTES.includes((pathPart || '').toLowerCase())
    ? pathPart.toLowerCase()
    : DEFAULT_ROUTE;
  const params = new URLSearchParams(queryPart || '');
  return { route, params };
}

export function getCurrentRoute() {
  return parseRoute().route;
}

export function navigateTo(route, params = {}) {
  const target = ROUTES.includes(route) ? route : DEFAULT_ROUTE;
  const qs = new URLSearchParams(params).toString();
  window.location.hash = qs ? `#/${target}?${qs}` : `#/${target}`;
}

export function onRouteChange(handler) {
  const listener = () => handler(parseRoute());
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}
