/**
 * Sistem Backup & Restore JSON dengan Manifest dan Checksum SHA-256 (DEC-08).
 * - Tidak pernah menimpa data asli tanpa konfirmasi / pilihan mode yang eksplisit.
 * - Memvalidasi integritas checksum sebelum proses restore.
 */

import {
  ALL_STORE_NAMES,
  getAllRecords,
  putRecord,
  clearStore,
  STORAGE_DB_NAME,
  STORAGE_DB_VERSION,
  STORES,
} from './storage.js';
import { nowIso } from '../utils/id.js';

export const BACKUP_FORMAT = 'qasidah-studio-backup';
export const BACKUP_FORMAT_VERSION = 1;

/**
 * Menghitung checksum SHA-256 (hex) menggunakan Web Crypto API.
 */
export async function computeChecksum(text) {
  const encoded = new TextEncoder().encode(text);
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const hashBuf = await crypto.subtle.digest('SHA-256', encoded);
    return [...new Uint8Array(hashBuf)]
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministik ringan jika crypto.subtle tidak tersedia (mis. non-HTTPS lama)
  let h = 0x811c9dc5;
  for (let i = 0; i < encoded.length; i++) {
    h ^= encoded[i];
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

export function canonicalizeData(dataObj) {
  const sorted = {};
  for (const key of Object.keys(dataObj).sort()) {
    sorted[key] = dataObj[key];
  }
  return JSON.stringify(sorted);
}

export async function createBackupObject() {
  const data = {};
  const storeCounts = {};
  let totalRecords = 0;

  for (const storeName of ALL_STORE_NAMES) {
    const records = await getAllRecords(storeName);
    data[storeName] = records;
    storeCounts[storeName] = records.length;
    totalRecords += records.length;
  }

  const checksum = await computeChecksum(canonicalizeData(data));

  return {
    manifest: {
      format: BACKUP_FORMAT,
      formatVersion: BACKUP_FORMAT_VERSION,
      app: 'QASIDAH STUDIO',
      dbName: STORAGE_DB_NAME,
      schemaVersion: STORAGE_DB_VERSION,
      createdAt: nowIso(),
      storeCounts,
      totalRecords,
      checksumAlgorithm: checksum.startsWith('fnv1a_') ? 'FNV-1a' : 'SHA-256',
      checksum,
    },
    data,
  };
}

export async function exportBackupToFile() {
  const backup = await createBackupObject();
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const stamp = backup.manifest.createdAt.replace(/[-:T]/g, '').slice(0, 12);
  const filename = `qasidah-backup-${stamp}.json`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  await putRecord(STORES.METADATA, {
    key: 'lastBackup',
    filename,
    createdAt: backup.manifest.createdAt,
    totalRecords: backup.manifest.totalRecords,
    checksum: backup.manifest.checksum,
  });

  return { filename, manifest: backup.manifest };
}

export async function validateBackup(rawInput) {
  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return { valid: false, error: 'File backup bukan format JSON yang valid.' };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Struktur backup tidak valid.' };
  }

  const { manifest, data } = parsed;
  if (!manifest || manifest.format !== BACKUP_FORMAT) {
    return { valid: false, error: 'Manifest backup tidak dikenali sebagai backup QASIDAH STUDIO.' };
  }

  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Bagian data backup tidak ditemukan.' };
  }

  for (const storeName of Object.keys(data)) {
    if (!Array.isArray(data[storeName])) {
      return { valid: false, error: `Data store "${storeName}" rusak (bukan array).` };
    }
  }

  const expectedChecksum = manifest.checksum;
  if (!expectedChecksum || typeof expectedChecksum !== 'string') {
    return { valid: false, error: 'Checksum backup tidak ditemukan.' };
  }

  const actualChecksum = await computeChecksum(canonicalizeData(data));
  if (actualChecksum !== expectedChecksum) {
    return {
      valid: false,
      error: 'Checksum tidak cocok — file backup mungkin rusak atau telah diubah.',
      expectedChecksum,
      actualChecksum,
    };
  }

  const storeCounts = {};
  let totalRecords = 0;
  for (const storeName of ALL_STORE_NAMES) {
    const count = Array.isArray(data[storeName]) ? data[storeName].length : 0;
    storeCounts[storeName] = count;
    totalRecords += count;
  }

  return {
    valid: true,
    manifest,
    storeCounts,
    totalRecords,
    checksumVerified: true,
  };
}

export async function restoreBackup(rawInput, { mode = 'merge', confirmReplace = false } = {}) {
  const check = await validateBackup(rawInput);
  if (!check.valid) {
    throw new Error(check.error || 'Validasi backup gagal.');
  }

  if (mode === 'replace' && !confirmReplace) {
    throw new Error('Mode ganti total membutuhkan konfirmasi eksplisit.');
  }

  const parsed = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
  const { data } = parsed;

  const report = {
    mode,
    restoredAt: nowIso(),
    added: 0,
    skipped: 0,
    replaced: 0,
    errors: [],
    perStore: {},
  };

  for (const storeName of ALL_STORE_NAMES) {
    const incoming = Array.isArray(data[storeName]) ? data[storeName] : [];
    const storeStats = { added: 0, skipped: 0, replaced: 0 };

    if (mode === 'replace') {
      await clearStore(storeName);
      for (const record of incoming) {
        try {
          await putRecord(storeName, record);
          storeStats.replaced++;
          report.replaced++;
        } catch (err) {
          report.errors.push(`${storeName}: ${err?.message || 'gagal menyimpan record'}`);
        }
      }
    } else {
      const existing = await getAllRecords(storeName);
      const keyName = storeName === STORES.SETTINGS || storeName === STORES.METADATA ? 'key' : 'id';
      const existingKeys = new Set(existing.map((r) => r[keyName]));

      for (const record of incoming) {
        const key = record?.[keyName];
        if (!key) {
          storeStats.skipped++;
          report.skipped++;
          continue;
        }
        if (existingKeys.has(key)) {
          // Mode merge tidak pernah menimpa data asli secara diam-diam.
          storeStats.skipped++;
          report.skipped++;
        } else {
          try {
            await putRecord(storeName, record);
            storeStats.added++;
            report.added++;
          } catch (err) {
            report.errors.push(`${storeName}: ${err?.message || 'gagal menyimpan record'}`);
          }
        }
      }
    }

    report.perStore[storeName] = storeStats;
  }

  return report;
}
