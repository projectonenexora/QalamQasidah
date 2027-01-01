/**
 * Engine penyimpanan lokal IndexedDB untuk QASIDAH STUDIO (Phase 2).
 * Offline-first, transaksi aman, migrasi terversi, pemeriksaan integritas,
 * dan pemulihan aman tanpa pernah menghapus data secara otomatis.
 */

import { logEvent } from './logger.js';

export const STORAGE_DB_NAME = 'qasidah_studio_db';
export const STORAGE_DB_VERSION = 1;

export const STORES = Object.freeze({
  DOCUMENTS: 'documents',
  REVISIONS: 'revisions',
  SETTINGS: 'settings',
  METADATA: 'metadata',
  MANUSCRIPTS: 'manuscripts',
  OCR_RESULTS: 'ocr_results',
  ATTACHMENTS: 'attachments',
  GROUPS: 'groups',
  GROUP_MEMBERS: 'group_members',
  SHARING_PERMISSIONS: 'sharing_permissions',
  SYNC_QUEUE: 'sync_queue',
});

export const ALL_STORE_NAMES = Object.freeze(Object.values(STORES));

const SCHEMA_DEF = {
  [STORES.DOCUMENTS]: {
    keyPath: 'id',
    indexes: [
      ['workspace', 'workspace', false],
      ['category', 'category', false],
      ['status', 'status', false],
      ['updatedAt', 'updatedAt', false],
      ['ownerId', 'ownerId', false],
      ['groupId', 'groupId', false],
    ],
  },
  [STORES.REVISIONS]: {
    keyPath: 'id',
    indexes: [
      ['documentId', 'documentId', false],
      ['createdAt', 'createdAt', false],
    ],
  },
  [STORES.SETTINGS]: { keyPath: 'key', indexes: [] },
  [STORES.METADATA]: { keyPath: 'key', indexes: [] },
  [STORES.MANUSCRIPTS]: {
    keyPath: 'id',
    indexes: [
      ['documentId', 'documentId', false],
      ['parentId', 'parentId', false],
      ['isOriginal', 'isOriginal', false],
      ['workspace', 'workspace', false],
      ['createdAt', 'createdAt', false],
    ],
  },
  [STORES.OCR_RESULTS]: {
    keyPath: 'id',
    indexes: [
      ['manuscriptId', 'manuscriptId', false],
      ['documentId', 'documentId', false],
      ['status', 'status', false],
      ['createdAt', 'createdAt', false],
    ],
  },
  [STORES.ATTACHMENTS]: {
    keyPath: 'id',
    indexes: [
      ['ownerType', 'ownerType', false],
      ['ownerId', 'ownerId', false],
      ['createdAt', 'createdAt', false],
    ],
  },
  [STORES.GROUPS]: {
    keyPath: 'id',
    indexes: [
      ['name', 'name', false],
      ['createdAt', 'createdAt', false],
    ],
  },
  [STORES.GROUP_MEMBERS]: {
    keyPath: 'id',
    indexes: [
      ['groupId', 'groupId', false],
      ['userId', 'userId', false],
      ['role', 'role', false],
    ],
  },
  [STORES.SHARING_PERMISSIONS]: {
    keyPath: 'id',
    indexes: [
      ['documentId', 'documentId', false],
      ['groupId', 'groupId', false],
      ['grantedBy', 'grantedBy', false],
    ],
  },
  [STORES.SYNC_QUEUE]: {
    keyPath: 'id',
    indexes: [
      ['status', 'status', false],
      ['entityType', 'entityType', false],
      ['entityId', 'entityId', false],
      ['createdAt', 'createdAt', false],
    ],
  },
};

let dbPromise = null;
let lastDbState = 'uninitialized';

export function isIndexedDBSupported() {
  return typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
}

export function getStorageStatus() {
  if (!isIndexedDBSupported()) {
    return {
      supported: false,
      ready: false,
      label: 'IndexedDB tidak tersedia di lingkungan ini',
    };
  }
  if (lastDbState === 'ready') {
    return {
      supported: true,
      ready: true,
      label: `IndexedDB aktif (${STORAGE_DB_NAME} v${STORAGE_DB_VERSION})`,
    };
  }
  if (lastDbState === 'error') {
    return {
      supported: true,
      ready: false,
      label: 'IndexedDB mengalami kendala pembukaan database',
    };
  }
  return {
    supported: true,
    ready: false,
    label: 'IndexedDB tersedia (menunggu inisialisasi)',
  };
}

function applySchemaMigration(db, transaction, oldVersion) {
  // Migrasi aman & idempotent: hanya membuat object store/indeks yang belum ada.
  for (const [storeName, spec] of Object.entries(SCHEMA_DEF)) {
    let store;
    if (!db.objectStoreNames.contains(storeName)) {
      store = db.createObjectStore(storeName, { keyPath: spec.keyPath });
    } else {
      store = transaction.objectStore(storeName);
    }
    for (const [idxName, keyPath, unique] of spec.indexes) {
      if (!store.indexNames.contains(idxName)) {
        store.createIndex(idxName, keyPath, { unique: Boolean(unique) });
      }
    }
  }

  if (oldVersion < 1) {
    const metaStore = transaction.objectStore(STORES.METADATA);
    metaStore.put({
      key: 'schema',
      version: STORAGE_DB_VERSION,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
}

export function openDatabase() {
  if (!isIndexedDBSupported()) {
    lastDbState = 'error';
    return Promise.reject(new Error('IndexedDB tidak didukung di browser ini.'));
  }

  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    let request;
    try {
      request = window.indexedDB.open(STORAGE_DB_NAME, STORAGE_DB_VERSION);
    } catch (err) {
      lastDbState = 'error';
      dbPromise = null;
      logEvent('error', 'storage.open', 'Gagal memanggil indexedDB.open', err?.message);
      reject(err);
      return;
    }

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      const tx = event.target.transaction;
      try {
        applySchemaMigration(db, tx, event.oldVersion);
        logEvent('info', 'storage.migrate', `Migrasi IndexedDB dari v${event.oldVersion} ke v${STORAGE_DB_VERSION}`);
      } catch (err) {
        logEvent('error', 'storage.migrate', 'Gagal melakukan migrasi skema', err?.message);
      }
    };

    request.onblocked = () => {
      logEvent('warn', 'storage.blocked', 'Pembukaan/upgrade database terblokir oleh tab lain.');
    };

    request.onerror = () => {
      lastDbState = 'error';
      dbPromise = null;
      const err = request.error || new Error('Gagal membuka database IndexedDB.');
      logEvent('error', 'storage.open', err.message);
      reject(err);
    };

    request.onsuccess = () => {
      const db = request.result;
      lastDbState = 'ready';

      db.onversionchange = () => {
        db.close();
        dbPromise = null;
        lastDbState = 'uninitialized';
        logEvent('warn', 'storage.versionchange', 'Koneksi database ditutup karena ada versi baru di tab lain.');
      };

      resolve(db);
    };
  });

  return dbPromise;
}

function wrapRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Operasi IndexedDB gagal.'));
  });
}

export async function runTransaction(storeNames, mode, operation) {
  const db = await openDatabase();
  const names = Array.isArray(storeNames) ? storeNames : [storeNames];

  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(names, mode);
    } catch (err) {
      logEvent('error', 'storage.tx', 'Gagal membuat transaksi IndexedDB', err?.message);
      reject(err);
      return;
    }

    let opResult;
    let opFailed = false;

    tx.oncomplete = () => {
      if (!opFailed) resolve(opResult);
    };
    tx.onerror = () => {
      opFailed = true;
      const err = tx.error || new Error('Transaksi IndexedDB gagal.');
      logEvent('error', 'storage.tx', err.message);
      reject(err);
    };
    tx.onabort = () => {
      opFailed = true;
      const err = tx.error || new Error('Transaksi IndexedDB dibatalkan.');
      logEvent('warn', 'storage.tx', err.message);
      reject(err);
    };

    Promise.resolve()
      .then(() => operation(tx))
      .then((res) => {
        opResult = res;
      })
      .catch((err) => {
        opFailed = true;
        try {
          tx.abort();
        } catch {
          // Abaikan jika transaksi sudah selesai
        }
        reject(err);
      });
  });
}

export async function putRecord(storeName, record) {
  return runTransaction(storeName, 'readwrite', async (tx) => {
    const store = tx.objectStore(storeName);
    await wrapRequest(store.put(record));
    return record;
  });
}

export async function getRecord(storeName, key) {
  return runTransaction(storeName, 'readonly', (tx) =>
    wrapRequest(tx.objectStore(storeName).get(key))
  );
}

export async function getAllRecords(storeName) {
  return runTransaction(storeName, 'readonly', (tx) =>
    wrapRequest(tx.objectStore(storeName).getAll())
  );
}

export async function getByIndex(storeName, indexName, query) {
  return runTransaction(storeName, 'readonly', (tx) =>
    wrapRequest(tx.objectStore(storeName).index(indexName).getAll(query))
  );
}

export async function deleteRecord(storeName, key) {
  return runTransaction(storeName, 'readwrite', async (tx) => {
    await wrapRequest(tx.objectStore(storeName).delete(key));
    return true;
  });
}

export async function countRecords(storeName) {
  return runTransaction(storeName, 'readonly', (tx) =>
    wrapRequest(tx.objectStore(storeName).count())
  );
}

export async function clearStore(storeName) {
  return runTransaction(storeName, 'readwrite', async (tx) => {
    await wrapRequest(tx.objectStore(storeName).clear());
    return true;
  });
}

export async function checkDatabaseIntegrity() {
  const db = await openDatabase();
  const missingStores = ALL_STORE_NAMES.filter(
    (name) => !db.objectStoreNames.contains(name)
  );
  const counts = {};
  let totalRecords = 0;

  for (const name of ALL_STORE_NAMES) {
    if (db.objectStoreNames.contains(name)) {
      const c = await countRecords(name);
      counts[name] = c;
      totalRecords += c;
    } else {
      counts[name] = null;
    }
  }

  return {
    ok: missingStores.length === 0,
    dbName: STORAGE_DB_NAME,
    version: db.version,
    missingStores,
    storeCounts: counts,
    totalRecords,
    checkedAt: new Date().toISOString(),
  };
}

export async function getStorageEstimate() {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        supported: true,
        usage: est.usage || 0,
        quota: est.quota || 0,
      };
    } catch {
      return { supported: false, usage: 0, quota: 0 };
    }
  }
  return { supported: false, usage: 0, quota: 0 };
}

/**
 * Reset database khusus mode development/simulasi (membutuhkan konfirmasi eksplisit).
 */
export async function resetDatabaseForSimulation(confirmed = false) {
  if (!confirmed) {
    throw new Error('Reset database membutuhkan konfirmasi eksplisit.');
  }
  return runTransaction(ALL_STORE_NAMES, 'readwrite', async (tx) => {
    for (const name of ALL_STORE_NAMES) {
      await wrapRequest(tx.objectStore(name).clear());
    }
    tx.objectStore(STORES.METADATA).put({
      key: 'schema',
      version: STORAGE_DB_VERSION,
      resetAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return true;
  });
}
