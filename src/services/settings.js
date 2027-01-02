/**
 * Layanan pengaturan lokal aplikasi (disimpan di object store "settings").
 */

import { getRecord, putRecord, STORES } from './storage.js';
import { nowIso } from '../utils/id.js';

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'light', // 'light' | 'dark'
  defaultFont: 'naskh',
  defaultHarakatFont: 'follow', // 'follow' | fontId
  fontSize: 28,
  lineHeight: 2.1,
  paragraphSpacing: 16,
  textAlign: 'right',
  defaultKeyboard: 'arabic', // 'standard' | 'regular' | 'arabic' | 'virtual'
  enableTapVowelize: false, // false = mode biasa (kursor + harakat), true = mode ketuk huruf (chip)
  enablePhraseStrip: false,
  customPhrases: [],
  autosaveEnabled: true,
  autosaveDelayMs: 1200,
  ignoreHarakatInSearch: true,
  currentUserId: 'user_owner_local',
  currentUserName: 'Pemilik Lokal',
});

export async function loadSettings() {
  try {
    const saved = await getRecord(STORES.SETTINGS, 'app_settings');
    return {
      ...DEFAULT_SETTINGS,
      ...(saved?.value || {}),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(partial) {
  const current = await loadSettings();
  const next = { ...current, ...partial };
  await putRecord(STORES.SETTINGS, {
    key: 'app_settings',
    value: next,
    updatedAt: nowIso(),
  });
  applyTheme(next.theme);
  return next;
}

export function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  const resolved = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#0B2E27' : '#0F5C4E');
  }
}
