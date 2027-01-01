/**
 * Layanan pemantauan status koneksi jaringan (online/offline).
 * Catatan: status online dari browser tidak menjamin layanan/server eksternal tersedia.
 */

export function getNetworkStatus() {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

  if (online) {
    return {
      online: true,
      label: 'Online',
      detail: 'Status browser online (tidak menjamin ketersediaan server eksternal).',
    };
  }

  return {
    online: false,
    label: 'Offline',
    detail: 'Tidak ada koneksi internet. Aplikasi tetap berjalan secara lokal.',
  };
}

export function onNetworkChange(handler) {
  if (typeof window === 'undefined' || typeof handler !== 'function') {
    return () => {};
  }

  const listener = () => handler(getNetworkStatus());
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);

  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}
