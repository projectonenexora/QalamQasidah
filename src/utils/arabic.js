/**
 * Utilitas teks Arab Unicode (UTF-8) untuk QASIDAH STUDIO.
 * - Penyisipan harakat tepat pada posisi kursor tanpa mengubah huruf / harakat sebelumnya.
 * - Penghapusan harakat HANYA untuk pencocokan pencarian (tidak pernah mengubah teks asli).
 */

export const ARABIC_HARAKAT = [
  // Baris 1: Harakat Utama
  { id: 'fathah', char: '\u064E', label: 'Fathah', short: 'Fathah', hint: 'ـَ' },
  { id: 'kasrah', char: '\u0650', label: 'Kasrah', short: 'Kasrah', hint: 'ـِ' },
  { id: 'dammah', char: '\u064F', label: 'Dammah', short: 'Dammah', hint: 'ـُ' },
  { id: 'sukun', char: '\u0652', label: 'Sukun', short: 'Sukun', hint: 'ـْ' },
  { id: 'shaddah', char: '\u0651', label: 'Shaddah', short: 'Shaddah', hint: 'ـّ' },
  { id: 'jazm_mushaf', char: '\u06E1', label: 'Sukun Mushaf (Jazm)', short: 'Jazm', hint: 'ـۡ' },
  // Baris 2: Tanwin & Mad
  { id: 'tanwin_fathah', char: '\u064B', label: 'Tanwin Fathah (Fathatain)', short: 'Fathatain', hint: 'ـً' },
  { id: 'tanwin_kasrah', char: '\u064D', label: 'Tanwin Kasrah (Kasratain)', short: 'Kasratain', hint: 'ـٍ' },
  { id: 'tanwin_dammah', char: '\u064C', label: 'Tanwin Dammah (Dammatain)', short: 'Dammatain', hint: 'ـٌ' },
  { id: 'maddah', char: '\u0653', label: 'Mad Lazim / Maddah Above', short: 'Mad ~', hint: 'ـٓ' },
  { id: 'superscript_alif', char: '\u0670', label: 'Alif Khanjariyah (Fathah Berdiri)', short: 'Alif ↑', hint: 'ـٰ' },
  { id: 'subscript_alif', char: '\u0656', label: 'Kasrah Berdiri (Subscript Alef)', short: 'Kasrah ↓', hint: 'ـٖ' },
  // Baris 3: Variasi, Hamzah & Shilah
  { id: 'inverted_dammah', char: '\u0657', label: 'Dammah Terbalik (Mad Shilah)', short: 'Dammah ↺', hint: 'ـٗ' },
  { id: 'hamza_above', char: '\u0654', label: 'Hamzah di Atas', short: 'Hamz ↑', hint: 'ـٔ' },
  { id: 'hamza_below', char: '\u0655', label: 'Hamzah di Bawah', short: 'Hamz ↓', hint: 'ـٕ' },
  { id: 'wavy_hamza', char: '\u065F', label: 'Wavy Hamza Below', short: 'Wavy ↓', hint: 'ـٟ' },
  { id: 'noon_ghunna', char: '\u0658', label: 'Tanda Ghunnah (Noon)', short: 'Ghunnah', hint: 'ـ٘' },
  { id: 'small_waw', char: '\u06E5', label: 'Waw Kecil (Mad Shilah)', short: 'Waw', hint: 'ـۥ' },
  // Baris 4: Mushaf & Waqaf
  { id: 'small_ya', char: '\u06E6', label: 'Ya Kecil (Mad Shilah)', short: 'Ya', hint: 'ـۦ' },
  { id: 'rounded_zero', char: '\u06DF', label: 'Sifir Mustadir (Zero)', short: 'Sifir', hint: 'ـ۟' },
  { id: 'high_meem', char: '\u06E2', label: 'Meem Kecil (Iqlab)', short: 'Iqlab', hint: 'ـۢ' },
  { id: 'waqf_la', char: '\u06D9', label: 'Waqaf La (Dilarang Berhenti)', short: 'Waqaf لا', hint: 'ـۙ' },
  { id: 'waqf_qla', char: '\u06D7', label: 'Al-Waqf Aula (Utama Berhenti)', short: 'Qla', hint: 'ـۗ' },
  { id: 'waqf_sla', char: '\u06D6', label: 'Al-Wasl Aula (Utama Lanjut)', short: 'Sla', hint: 'ـۖ' },
];

export const ARABIC_PUNCTUATION = [
  { id: 'comma', char: '\u060C', label: 'Koma Arab', short: 'Koma' },
  { id: 'semicolon', char: '\u061B', label: 'Titik Koma Arab', short: 'T.Koma' },
  { id: 'question', char: '\u061F', label: 'Tanya Arab', short: 'Tanya' },
  { id: 'ayah_orn', char: '\u06DD', label: 'Penanda Ayat', short: 'Ayat' },
  { id: 'open_paren', char: '\uFD3E', label: 'Kurung Ornamen Buka', short: 'Buka' },
  { id: 'close_paren', char: '\uFD3F', label: 'Kurung Ornamen Tutup', short: 'Tutup' },
  { id: 'star', char: '\u06DE', label: 'Rub el Hizb', short: 'Rub' },
  { id: 'tatweel', char: '\u0640', label: 'Tatweel', short: 'Tatweel' },
];

export const ARABIC_VIRTUAL_KEYS = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ', 'ذ'],
  ['أ', 'إ', 'آ', 'گ', 'چ', 'پ', 'ڤ', ' ', '،', '؛', '؟'],
];

// Susunan Virtual Keyboard Arab mengikuti posisi QWERTY standar (fonetik)
export const ARABIC_QWERTY_KEYS = [
  [
    { k: 'ق', h: 'Q' }, { k: 'و', h: 'W' }, { k: 'ة', h: 'E' }, { k: 'ر', h: 'R' },
    { k: 'ت', h: 'T' }, { k: 'ي', h: 'Y' }, { k: 'أ', h: 'U' }, { k: 'إ', h: 'I' },
    { k: 'ؤ', h: 'O' }, { k: 'ش', h: 'P' },
  ],
  [
    { k: 'ا', h: 'A' }, { k: 'س', h: 'S' }, { k: 'د', h: 'D' }, { k: 'ف', h: 'F' },
    { k: 'غ', h: 'G' }, { k: 'ح', h: 'H' }, { k: 'ج', h: 'J' }, { k: 'ك', h: 'K' },
    { k: 'ل', h: 'L' },
  ],
  [
    { k: 'ز', h: 'Z' }, { k: 'خ', h: 'X' }, { k: 'ث', h: 'C' }, { k: 'ذ', h: 'V' },
    { k: 'ب', h: 'B' }, { k: 'ن', h: 'N' }, { k: 'م', h: 'M' },
  ],
];

export const ARABIC_QWERTY_SHIFT_KEYS = [
  [
    { k: 'ق', h: 'Q' }, { k: 'و', h: 'W' }, { k: 'ع', h: 'E' }, { k: 'ر', h: 'R' },
    { k: 'ط', h: 'T' }, { k: 'ى', h: 'Y' }, { k: 'ئ', h: 'U' }, { k: 'ء', h: 'I' },
    { k: 'ؤ', h: 'O' }, { k: 'پ', h: 'P' },
  ],
  [
    { k: 'آ', h: 'A' }, { k: 'ص', h: 'S' }, { k: 'ض', h: 'D' }, { k: 'ف', h: 'F' },
    { k: 'گ', h: 'G' }, { k: 'ه', h: 'H' }, { k: 'چ', h: 'J' }, { k: 'ك', h: 'K' },
    { k: 'لا', h: 'L' },
  ],
  [
    { k: 'ظ', h: 'Z' }, { k: 'خ', h: 'X' }, { k: 'ع', h: 'C' }, { k: 'ڤ', h: 'V' },
    { k: 'ب', h: 'B' }, { k: 'ن', h: 'N' }, { k: 'م', h: 'M' },
  ],
];

// Rentang diakritik Arab (harakat + tanda baca bacaan) — hanya untuk fungsi pencarian.
const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const ARABIC_COMBINING_MARK_REGEX = /^[\u064B-\u065F\u0670\u06D6-\u06ED]$/;

/**
 * Frasa qasidah & maulid umum berharakat lengkap untuk chip 1-tap.
 */
export const DEFAULT_QASIDAH_PHRASES = [
  'بِسْمِ اللّٰهِ',
  'الرَّحْمٰنِ الرَّحِيْمِ',
  'اللّٰهُ',
  'مُحَمَّدٌ',
  'صَلَّى اللّٰهُ عَلَيْهِ وَسَلَّمَ',
  'يَا نَبِي',
  'يَا رَسُولَ اللّٰهِ',
  'سَلَامٌ عَلَيْكَ',
  'عَلَى آلِهِ',
  'وَصَحْبِهِ',
  'الْعَالَمِينَ',
  'سُبْحَانَ اللّٰهِ',
  'الْحَمْدُ لِلّٰهِ',
];

/**
 * Memecah teks satu baris menjadi cluster huruf dasar + harakat yang menempel.
 * Round-trip: joinArabicClusters(splitArabicClusters(line)) === line.
 */
export function splitArabicClusters(text) {
  const chars = [...String(text || '')];
  const clusters = [];
  for (const ch of chars) {
    if (ARABIC_COMBINING_MARK_REGEX.test(ch) && clusters.length > 0) {
      clusters[clusters.length - 1].marks += ch;
    } else {
      clusters.push({
        base: ch,
        marks: '',
        isArabicLetter: isArabicChar(ch) && !/[\u060C\u061B\u061F\u06DD\u06DE\u0640\uFD3E\uFD3F]/.test(ch),
      });
    }
  }
  return clusters;
}

export function joinArabicClusters(clusters) {
  return (clusters || []).map((c) => `${c.base}${c.marks || ''}`).join('');
}

export const MAX_HARAKAT_PER_LETTER = 2;

export function isArabicCombiningMark(ch) {
  return Boolean(ch && ARABIC_COMBINING_MARK_REGEX.test(ch));
}

/**
 * Mengambil seluruh harakat (combining marks) yang menempel pada huruf tepat sebelum kursor.
 */
export function getMarksBeforeCursor(text, cursorPos) {
  const safe = String(text || '');
  const pos = Math.max(0, Math.min(safe.length, Number(cursorPos) || 0));
  let i = pos - 1;
  while (i >= 0 && isArabicCombiningMark(safe[i])) {
    i--;
  }
  return safe.slice(i + 1, pos);
}

/**
 * Menjaga aturan maksimal 2 harakat per huruf (tanpa menghapus harakat yang sudah ada).
 */
export function applyHarakatLimit(existingMarks, newMark, max = MAX_HARAKAT_PER_LETTER) {
  const marks = String(existingMarks || '');
  if (marks.includes(newMark)) {
    return { allowed: false, marks, reason: 'Harakat tersebut sudah ada pada huruf ini.' };
  }
  const count = [...marks].length;
  if (count >= max) {
    return { allowed: false, marks, reason: `Maksimal ${max} harakat per huruf.` };
  }
  return { allowed: true, marks: `${marks}${newMark}`, reason: '' };
}

/**
 * Menyisipkan teks/harakat pada rentang kursor [start, end] tanpa merusak Unicode lain.
 * Mengembalikan { value, cursorStart, cursorEnd }.
 */
export function insertAtCursor(text, insertion, start, end = start) {
  const safeText = typeof text === 'string' ? text : '';
  const safeInsert = typeof insertion === 'string' ? insertion : '';
  const clampedStart = Math.max(0, Math.min(safeText.length, Number(start) || 0));
  const clampedEnd = Math.max(clampedStart, Math.min(safeText.length, Number(end) || clampedStart));

  const nextValue =
    safeText.slice(0, clampedStart) + safeInsert + safeText.slice(clampedEnd);
  const nextCursor = clampedStart + safeInsert.length;

  return {
    value: nextValue,
    cursorStart: nextCursor,
    cursorEnd: nextCursor,
  };
}

/**
 * Menghapus karakter sebelum kursor (1 code point aman, tidak memutus pasangan surrogate).
 */
export function backspaceAtCursor(text, start, end = start) {
  const safeText = typeof text === 'string' ? text : '';
  const clampedStart = Math.max(0, Math.min(safeText.length, Number(start) || 0));
  const clampedEnd = Math.max(clampedStart, Math.min(safeText.length, Number(end) || clampedStart));

  if (clampedEnd > clampedStart) {
    return {
      value: safeText.slice(0, clampedStart) + safeText.slice(clampedEnd),
      cursorStart: clampedStart,
      cursorEnd: clampedStart,
    };
  }

  if (clampedStart === 0) {
    return { value: safeText, cursorStart: 0, cursorEnd: 0 };
  }

  const prevChar = safeText.charCodeAt(clampedStart - 1);
  const deleteLen =
    clampedStart >= 2 && prevChar >= 0xdc00 && prevChar <= 0xdfff ? 2 : 1;
  const nextPos = clampedStart - deleteLen;

  return {
    value: safeText.slice(0, nextPos) + safeText.slice(clampedStart),
    cursorStart: nextPos,
    cursorEnd: nextPos,
  };
}

/**
 * Normalisasi khusus pencarian (TIDAK untuk mengubah data tersimpan).
 */
export function normalizeArabicForSearch(text, ignoreHarakat = true) {
  let out = String(text || '').toLowerCase();
  if (ignoreHarakat) {
    out = out.replace(ARABIC_DIACRITICS_REGEX, '');
    out = out
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي');
  }
  return out.trim();
}

export function isArabicChar(ch) {
  if (!ch) return false;
  const code = ch.codePointAt(0);
  return (
    (code >= 0x0600 && code <= 0x06ff) ||
    (code >= 0x0750 && code <= 0x077f) ||
    (code >= 0x08a0 && code <= 0x08ff) ||
    (code >= 0xfb50 && code <= 0xfdff) ||
    (code >= 0xfe70 && code <= 0xfeff)
  );
}

export function countWordsArabic(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function countHarakat(text) {
  const matches = String(text || '').match(ARABIC_DIACRITICS_REGEX);
  return matches ? matches.length : 0;
}

/**
 * Memeriksa kemungkinan ketidaksesuaian susunan harakat dasar (tanpa mengubah teks).
 */
export function inspectArabicSequence(text) {
  const str = String(text || '');
  const warnings = [];
  const marks = /^[\u064B-\u0652\u0670]/;
  if (marks.test(str)) {
    warnings.push('Teks dimulai dengan harakat tanpa huruf dasar.');
  }
  const doubleVowel = /[\u064B-\u0650\u0652]{2,}/g;
  if (doubleVowel.test(str)) {
    warnings.push('Ditemukan beberapa harakat berurutan tanpa shaddah di antara keduanya.');
  }
  return {
    valid: warnings.length === 0,
    warnings,
    harakatCount: countHarakat(str),
    wordCount: countWordsArabic(str),
    charCount: [...str].length,
  };
}
