/**
 * Fondasi layanan penyimpanan lokal berbasis IndexedDB (offline-first).
 * Tidak membuat data contoh dan belum membuka skema tabel modul.
 */

export const STORAGE_DB_NAME = 'qasidah_studio_db';
export const STORAGE_DB_VERSION = 1;

export function isIndexedDBSupported() {
  return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
}

export function getStorageStatus() {
  if (!isIndexedDBSupported()) {
    return {
      supported: false,
      label: 'Dukungan IndexedDB tidak tersedia di lingkungan ini',
    };
  }

  return {
    supported: true,
    label: 'Dukungan IndexedDB tersedia (database aplikasi belum diimplementasikan)',
  };
}
