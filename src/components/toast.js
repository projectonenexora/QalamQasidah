/**
 * Notifikasi toast ringan dalam Bahasa Indonesia.
 */

let containerEl = null;

function ensureContainer() {
  if (containerEl && document.body.contains(containerEl)) return containerEl;
  containerEl = document.createElement('div');
  containerEl.className = 'toast-container';
  containerEl.setAttribute('aria-live', 'polite');
  document.body.appendChild(containerEl);
  return containerEl;
}

export function showToast(message, type = 'info', durationMs = 2800) {
  if (typeof document === 'undefined') return;
  const host = ensureContainer();
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = String(message || '');
  host.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, durationMs);
}
