/**
 * Pencatat error & diagnostik ringan untuk QASIDAH STUDIO.
 * - Tidak pernah mencatat isi dokumen pribadi pengguna.
 * - Menyimpan maksimal 100 entri terakhir di memori & localStorage.
 */

const LOG_KEY = 'qasidah_error_logs';
const MAX_LOGS = 100;

let memoryLogs = [];
let initialized = false;

function loadLogs() {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_LOGS) : [];
  } catch {
    return [];
  }
}

function persistLogs() {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(memoryLogs.slice(-MAX_LOGS)));
  } catch {
    // Abaikan jika penyimpanan sementara penuh atau dibatasi browser.
  }
}

export function logEvent(level, source, message, detail = '') {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    source: String(source || 'app').slice(0, 80),
    message: String(message || '').slice(0, 400),
    detail: detail ? String(detail).slice(0, 500) : '',
  };
  memoryLogs.push(entry);
  if (memoryLogs.length > MAX_LOGS) {
    memoryLogs = memoryLogs.slice(-MAX_LOGS);
  }
  persistLogs();
  return entry;
}

export function getLogs() {
  if (!initialized) {
    memoryLogs = loadLogs();
  }
  return [...memoryLogs].reverse();
}

export function clearLogs() {
  memoryLogs = [];
  persistLogs();
}

export function initErrorLogger() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  memoryLogs = loadLogs();

  window.addEventListener('error', (event) => {
    logEvent(
      'error',
      event.filename || 'window.error',
      event.message || 'Kesalahan JavaScript tidak terduga.',
      event.lineno ? `Baris ${event.lineno}:${event.colno || 0}` : ''
    );
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message =
      reason instanceof Error ? reason.message : String(reason || 'Promise ditolak');
    logEvent('error', 'unhandledrejection', message);
  });
}
