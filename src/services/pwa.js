/**
 * Layanan registrasi Service Worker, manajemen pembaruan PWA, dan prompt instalasi.
 * - Hanya mendaftarkan Service Worker pada mode production (import.meta.env.PROD).
 * - Tidak pernah memaksa reload saat pengguna sedang bekerja.
 * - Mendukung beforeinstallprompt agar aplikasi mudah dipasang di Android/Desktop.
 */

import { logEvent } from './logger.js';

let deferredInstallPrompt = null;
let isAppInstalled = false;
const installListeners = new Set();

export function isServiceWorkerSupported() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator;
}

export function getInstallState() {
  const standalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator?.standalone === true);
  return {
    installed: isAppInstalled || Boolean(standalone),
    canInstall: Boolean(deferredInstallPrompt),
  };
}

function notifyInstallListeners() {
  const state = getInstallState();
  for (const fn of installListeners) {
    try {
      fn(state);
    } catch {
      // Abaikan error dari listener UI
    }
  }
}

export function onInstallStateChange(handler) {
  if (typeof handler !== 'function') return () => {};
  installListeners.add(handler);
  return () => installListeners.delete(handler);
}

export async function promptInstall() {
  if (!deferredInstallPrompt) return { outcome: 'unavailable' };
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  if (choice.outcome === 'accepted') {
    isAppInstalled = true;
  }
  notifyInstallListeners();
  return choice;
}

export function initInstallPrompt() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    notifyInstallListeners();
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    isAppInstalled = true;
    logEvent('info', 'pwa', 'Aplikasi PWA berhasil dipasang di perangkat.');
    notifyInstallListeners();
  });
}

export function registerPWA({ onUpdateAvailable } = {}) {
  initInstallPrompt();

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

  const doRegister = () => {
    const baseUrl = import.meta.env.BASE_URL || '/';
    navigator.serviceWorker
      .register(`${baseUrl}sw.js`, { scope: baseUrl })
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
        logEvent('warn', 'pwa.register', 'Registrasi Service Worker gagal.', error?.message);
      });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }

  return { registered: true, reason: 'Registrasi Service Worker dijadwalkan pada production.' };
}
