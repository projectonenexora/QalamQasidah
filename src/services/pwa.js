/**
 * Layanan registrasi Service Worker & manajemen pembaruan PWA (QASIDAH STUDIO).
 * - Hanya mendaftarkan Service Worker pada mode production (import.meta.env.PROD).
 * - Tidak pernah memaksa reload saat pengguna sedang bekerja.
 * - Menyediakan callback notifikasi update agar pengguna memegang kendali penuh.
 */

export function isServiceWorkerSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator;
}

export function registerPWA({ onUpdateAvailable } = {}) {
  if (!isServiceWorkerSupported()) {
    return { registered: false, reason: 'Service Worker tidak didukung di browser ini.' };
  }

  if (!import.meta.env.PROD) {
    return { registered: false, reason: 'Registrasi Service Worker dinonaktifkan pada mode development.' };
  }

  let hasReloaded = false;
  let waitingWorker = null;

  const notifyWaiting = (worker) => {
    waitingWorker = worker;
    if (typeof onUpdateAvailable === 'function') {
      onUpdateAvailable({
        message: 'Pembaruan aplikasi tersedia. Terapkan saat Anda siap.',
        applyUpdate: () => {
          if (waitingWorker) {
            waitingWorker.postMessage({ type: 'SKIP_WAITING' });
          }
        },
      });
    }
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hasReloaded) return;
    hasReloaded = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          notifyWaiting(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;

          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifyWaiting(installing);
            }
          });
        });
      })
      .catch((error) => {
        console.warn('Registrasi Service Worker gagal:', error);
      });
  });

  return { registered: true, reason: 'Registrasi Service Worker dijadwalkan pada production.' };
}
