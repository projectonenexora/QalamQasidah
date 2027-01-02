/**
 * Modul Inti — Hybrid Arabic Editor (2-Step UX: Persiapan → Fullscreen Bebas Gangguan).
 * - Membuka #/editor tanpa ?id menampilkan layar persiapan (Judul WAJIB, Kategori, Ruang Kerja, Tag).
 * - Membuka dokumen lama (#/editor?id=...) langsung masuk mode tulis Fullscreen.
 * - Semua pengaturan (Keyboard, Font, Ukuran, Spasi, Perataan, +Font Kustom, Revisi, PDF)
 *   berada dalam floating sheet yang dibuka dari tombol "Aa" di bar atas tipis agar tidak mengganggu visual.
 */

import {
  getDocument,
  createDocument,
  saveDocument,
  listRevisions,
  restoreRevision,
  DOC_STATUS,
} from '../../../services/documents.js';
import { WORKSPACES } from '../../../services/workspace.js';
import { loadSettings, saveSettings } from '../../../services/settings.js';
import {
  ARABIC_HARAKAT,
  ARABIC_PUNCTUATION,
  ARABIC_VIRTUAL_KEYS,
  ARABIC_QWERTY_KEYS,
  ARABIC_QWERTY_SHIFT_KEYS,
  DEFAULT_QASIDAH_PHRASES,
  splitArabicClusters,
  joinArabicClusters,
  isArabicCombiningMark,
  getMarksBeforeCursor,
  applyHarakatLimit,
  insertAtCursor,
  backspaceAtCursor,
  inspectArabicSequence,
} from '../../../utils/arabic.js';
import {
  getAllAvailableFonts,
  resolveFontCss,
  uploadCustomFont,
} from '../typography/fonts.js';
import {
  buildArabicTextPdfHtml,
  openPrintablePdfWindow,
  PAGE_SIZES,
} from '../../../services/pdf.js';
import { escapeHtml } from '../../../utils/dom.js';
import { formatTanggalID } from '../../../utils/id.js';
import { navigateTo } from '../../../app/router.js';
import { showToast } from '../../../components/toast.js';

const CATEGORIES = ['Umum', 'Maulid', 'Shalawat', 'Qasidah', 'Transkripsi OCR', 'Kelompok', 'Uji Simulasi'];

export async function renderEditorView(container, params) {
  const settings = await loadSettings();
  const fonts = await getAllAvailableFonts();

  let doc = null;
  const docId = params?.get('id');
  if (docId) {
    doc = await getDocument(docId);
  }

  let viewMode = doc ? 'fullscreen' : 'setup'; // 'setup' | 'fullscreen'
  let subPanel = null; // null | 'settings' | 'preview' | 'revisions' | 'pdf' | 'info'
  let keyboardMode = settings.defaultKeyboard || 'arabic';
  let vkbLayout = 'qwerty'; // 'qwerty' | 'arabic101'
  let vkbShift = false;
  let tashkeelMode = false; // Mode Pemberian Harakat (berlaku untuk SEMUA mode keyboard)
  let enableTapVowelize = Boolean(settings.enableTapVowelize); // default false: mode biasa (kursor + harakat)
  let enablePhraseStrip = Boolean(settings.enablePhraseStrip);
  let customPhrases = Array.isArray(settings.customPhrases) ? [...settings.customPhrases] : [];
  let tkLineIdx = 0;
  let tkClusterIdx = 0;
  let fontId = settings.defaultFont || 'naskh';
  let harakatFontId = settings.defaultHarakatFont || 'follow'; // 'follow' | fontId (tersimpan di IndexedDB)
  let fontSize = Number(settings.fontSize) || 28;
  let lineHeight = Number(settings.lineHeight) || 2.1;
  let textAlign = settings.textAlign || 'right';
  let autosaveTimer = null;
  let undoStack = [doc?.content || ''];
  let redoStack = [];
  let isDirty = false;
  let savedStatusText = doc ? `v${doc.version || 1}` : '';

  function syncFullscreenClass() {
    if (typeof document === 'undefined') return;
    document.body.classList.toggle('editor-fullscreen', viewMode === 'fullscreen');
  }

  async function doSave(note = 'Simpan manual', source = 'manual', force = false) {
    if (!doc) return;
    const areaEl = container.querySelector('#ed-textarea');
    const content = areaEl ? areaEl.value : doc.content;

    try {
      const res = await saveDocument(
        doc.id,
        { title: doc.title, content, category: doc.category, tags: doc.tags, workspace: doc.workspace },
        {
          expectedVersion: doc.version,
          note,
          source,
          skipRevisionIfUnchanged: !force,
        }
      );
      doc = res.document;
      isDirty = false;
      if (res.conflict) {
        savedStatusText = 'Konflik!';
        showToast('Konflik revisi terdeteksi! Kedua versi aman di Riwayat Revisi.', 'warn', 4000);
      } else {
        savedStatusText = `Tersimpan v${doc.version}`;
      }
      const badge = container.querySelector('#ed-save-status');
      if (badge) badge.textContent = savedStatusText;
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan dokumen.', 'error');
    }
  }

  function scheduleAutosave() {
    if (!doc || !settings.autosaveEnabled) return;
    clearTimeout(autosaveTimer);
    isDirty = true;
    const badge = container.querySelector('#ed-save-status');
    if (badge) badge.textContent = 'Menyimpan...';
    autosaveTimer = setTimeout(() => {
      if (isDirty) doSave('Simpan otomatis', 'autosave');
    }, settings.autosaveDelayMs || 1200);
  }

  function syncUndoRedoButtons() {
    const canUndo = undoStack.length > 1;
    const canRedo = redoStack.length > 0;
    const topUndo = container.querySelector('#ed-top-undo');
    const topRedo = container.querySelector('#ed-top-redo');
    if (topUndo) topUndo.disabled = !canUndo;
    if (topRedo) topRedo.disabled = !canRedo;
  }

  function pushUndo(value) {
    if (undoStack[undoStack.length - 1] !== value) {
      undoStack.push(value);
      if (undoStack.length > 60) undoStack.shift();
      redoStack = [];
    }
    syncUndoRedoButtons();
  }

  function performUndo() {
    if (undoStack.length <= 1) return;
    redoStack.push(undoStack.pop());
    doc.content = undoStack[undoStack.length - 1];
    const areaEl = container.querySelector('#ed-textarea');
    if (areaEl) {
      const prevScroll = areaEl.scrollTop;
      areaEl.value = doc.content;
      areaEl.scrollTop = prevScroll;
      updateStats();
      scheduleAutosave();
      syncUndoRedoButtons();
    } else {
      scheduleAutosave();
      renderFullscreen();
    }
  }

  function performRedo() {
    if (redoStack.length === 0) return;
    const next = redoStack.pop();
    undoStack.push(next);
    doc.content = next;
    const areaEl = container.querySelector('#ed-textarea');
    if (areaEl) {
      const prevScroll = areaEl.scrollTop;
      areaEl.value = doc.content;
      areaEl.scrollTop = prevScroll;
      updateStats();
      scheduleAutosave();
      syncUndoRedoButtons();
    } else {
      scheduleAutosave();
      renderFullscreen();
    }
  }

  function getActiveHarakatFontCss() {
    if (harakatFontId === 'follow') return resolveFontCss(fontId, fonts);
    return resolveFontCss(harakatFontId, fonts);
  }

  function applyTextareaStyle() {
    const area = container.querySelector('#ed-textarea');
    const cssFont = resolveFontCss(fontId, fonts);
    const harakatCss = getActiveHarakatFontCss();
    const combinedFont = harakatFontId === 'follow' ? cssFont : `${cssFont}, ${harakatCss}`;
    if (area) {
      area.style.fontFamily = combinedFont;
      area.style.fontSize = `${fontSize}px`;
      area.style.lineHeight = String(lineHeight);
      area.style.textAlign = textAlign;
      area.setAttribute('dir', keyboardMode === 'standard' ? 'ltr' : 'rtl');
      area.setAttribute('lang', keyboardMode === 'standard' ? 'id' : 'ar');
      area.setAttribute('inputmode', keyboardMode === 'virtual' ? 'none' : 'text');
    }
    container.querySelectorAll('.harakat-btn span[lang="ar"]').forEach((sp) => {
      sp.style.fontFamily = harakatCss;
    });
    container.querySelectorAll('.tashkeel-token, .tashkeel-punct').forEach((el) => {
      el.style.fontFamily = combinedFont;
    });
  }

  function updateStats() {
    const area = container.querySelector('#ed-textarea');
    const statsEl = container.querySelector('#ed-stats');
    if (!area || !statsEl) return;
    const info = inspectArabicSequence(area.value);
    statsEl.textContent = `${info.wordCount} kata · ${info.charCount} karakter · ${info.harakatCount} harakat`;
    const warnEl = container.querySelector('#ed-unicode-warn');
    if (warnEl) {
      warnEl.textContent = info.warnings.length ? info.warnings[0] : '';
      warnEl.style.display = info.warnings.length ? 'inline' : 'none';
    }
  }

  function handleInsert(textToInsert) {
    const area = container.querySelector('#ed-textarea');
    if (!area || !doc) return;
    if (doc.locked) {
      showToast('Dokumen terkunci. Buka kunci di menu Aa.', 'warn');
      return;
    }
    const prevScrollTop = area.scrollTop;
    const start = area.selectionStart ?? area.value.length;
    const end = area.selectionEnd ?? start;

    // Aturan: maksimal 2 harakat per huruf (hanya berlaku bila menyisipkan harakat tunggal)
    if (isArabicCombiningMark(textToInsert)) {
      const existingMarks = getMarksBeforeCursor(area.value, start);
      const check = applyHarakatLimit(existingMarks, textToInsert);
      if (!check.allowed) {
        showToast(check.reason, 'warn');
        return;
      }
    }

    pushUndo(area.value);

    if (typeof area.setRangeText === 'function') {
      area.setRangeText(textToInsert, start, end, 'end');
    } else {
      const { value, cursorStart, cursorEnd } = insertAtCursor(area.value, textToInsert, start, end);
      area.value = value;
      area.setSelectionRange(cursorStart, cursorEnd);
    }

    doc.content = area.value;
    pushUndo(area.value);
    area.scrollTop = prevScrollTop;
    requestAnimationFrame(() => {
      area.scrollTop = prevScrollTop;
    });
    updateStats();
    scheduleAutosave();
  }

  function handleBackspace() {
    const area = container.querySelector('#ed-textarea');
    if (!area || !doc || doc.locked) return;
    const prevScrollTop = area.scrollTop;
    const start = area.selectionStart ?? area.value.length;
    const end = area.selectionEnd ?? start;
    pushUndo(area.value);

    const { value, cursorStart, cursorEnd } = backspaceAtCursor(area.value, start, end);
    if (typeof area.setRangeText === 'function') {
      const delStart = end > start ? start : cursorStart;
      area.setRangeText('', delStart, end, 'start');
    } else {
      area.value = value;
      area.setSelectionRange(cursorStart, cursorEnd);
    }

    doc.content = area.value;
    pushUndo(area.value);
    area.scrollTop = prevScrollTop;
    requestAnimationFrame(() => {
      area.scrollTop = prevScrollTop;
    });
    updateStats();
    scheduleAutosave();
  }

  function moveCursorVisual(direction) {
    // Dalam teks Arab RTL: geser visual KIRI = index + 1 (karakter berikutnya),
    // geser visual KANAN = index - 1 (karakter sebelumnya).
    const area = container.querySelector('#ed-textarea');
    if (!area) return;
    const prevScrollTop = area.scrollTop;
    const text = area.value;
    const isRtl = area.getAttribute('dir') !== 'ltr';
    const delta = isRtl ? (direction === 'left' ? 1 : -1) : (direction === 'left' ? -1 : 1);

    const pos = area.selectionStart ?? text.length;
    let nextPos = pos + delta;
    if (nextPos < 0) nextPos = 0;
    if (nextPos > text.length) nextPos = text.length;

    // Hindari memotong pasangan surrogate UTF-16
    if (nextPos > 0 && nextPos < text.length) {
      const code = text.charCodeAt(nextPos);
      if (code >= 0xdc00 && code <= 0xdfff) {
        nextPos += delta >= 0 ? 1 : -1;
      }
    }

    area.focus();
    area.setSelectionRange(nextPos, nextPos);
    area.scrollTop = prevScrollTop;
    requestAnimationFrame(() => {
      area.scrollTop = prevScrollTop;
    });
  }

  function renderSymbolOnlyBar() {
    const p = ARABIC_PUNCTUATION.map(
      (x) => `
        <button type="button" class="symbol-btn" data-insert="${escapeHtml(x.char)}" title="${escapeHtml(x.label)}">
          <span lang="ar">${escapeHtml(x.char)}</span>
        </button>
      `
    ).join('');
    return `
      <div class="symbol-bar" aria-label="Simbol Syair dan Tombol Beri Harakat">
        <div class="symbol-bar__symbols">${p}</div>
        <button type="button" class="symbol-bar__tashkeel" id="ed-enter-tashkeel" title="Masuk Mode Pemberian Harakat">
          Beri Harakat
        </button>
      </div>
    `;
  }

  function renderHarakatStyleRow() {
    return `
      <div class="tk-style-row">
        <label class="tk-style-row__label" for="tk-harakat-font">Style Harakat:</label>
        <select class="select tk-style-row__select" id="tk-harakat-font">
          <option value="follow" ${harakatFontId === 'follow' ? 'selected' : ''}>Ikuti Font Utama</option>
          ${fonts
            .map((f) => `<option value="${escapeHtml(f.id)}" ${harakatFontId === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`)
            .join('')}
        </select>
        <button type="button" class="btn btn--secondary btn--sm" id="tk-sync-font" title="Samakan font &amp; harakat seluruh teks dari awal sampai akhir">Sinkron</button>
      </div>
    `;
  }

  function renderAllHarakatOnlyButtons() {
    const harakatCssEsc = escapeHtml(getActiveHarakatFontCss());
    return ARABIC_HARAKAT.map(
      (x) => `
        <button type="button" class="harakat-btn harakat-btn--lg" data-tk-harakat="${escapeHtml(x.char)}" title="${escapeHtml(x.label)}">
          <span lang="ar" style="font-family:${harakatCssEsc};">${escapeHtml(x.hint)}</span>
          <small>${escapeHtml(x.short || x.label)}</small>
        </button>
      `
    ).join('');
  }

  function renderVkbKeysHtml() {
    if (vkbLayout === 'qwerty') {
      const rows = vkbShift ? ARABIC_QWERTY_SHIFT_KEYS : ARABIC_QWERTY_KEYS;
      const r0 = `<div class="vkb__row vkb__row--ltr">${rows[0]
        .map(
          (item) =>
            `<button type="button" class="vkb__key vkb__key--hint" data-insert="${escapeHtml(item.k)}"><span class="vkb__hint">${escapeHtml(item.h)}</span><span>${escapeHtml(item.k)}</span></button>`
        )
        .join('')}</div>`;
      const r1 = `<div class="vkb__row vkb__row--ltr vkb__row--indent">${rows[1]
        .map(
          (item) =>
            `<button type="button" class="vkb__key vkb__key--hint" data-insert="${escapeHtml(item.k)}"><span class="vkb__hint">${escapeHtml(item.h)}</span><span>${escapeHtml(item.k)}</span></button>`
        )
        .join('')}</div>`;
      const r2 = `<div class="vkb__row vkb__row--ltr">
        <button type="button" class="vkb__key vkb__key--action ${vkbShift ? 'vkb__key--active' : ''}" id="vkb-shift" aria-label="Shift">⇧</button>
        ${rows[2]
          .map(
            (item) =>
              `<button type="button" class="vkb__key vkb__key--hint" data-insert="${escapeHtml(item.k)}"><span class="vkb__hint">${escapeHtml(item.h)}</span><span>${escapeHtml(item.k)}</span></button>`
          )
          .join('')}
        <button type="button" class="vkb__key vkb__key--action" id="vkb-backspace" aria-label="Hapus">⌫</button>
      </div>`;
      const r3 = `<div class="vkb__row vkb__row--ltr">
        <button type="button" class="vkb__key vkb__key--toggle" id="vkb-layout-toggle">101</button>
        <button type="button" class="vkb__key vkb__key--arrow" data-cursor="left" aria-label="Geser kursor ke kiri" title="Geser kiri">◀</button>
        <button type="button" class="vkb__key vkb__key--arrow" data-cursor="right" aria-label="Geser kursor ke kanan" title="Geser kanan">▶</button>
        <button type="button" class="vkb__key vkb__key--space" data-insert=" ">Spasi</button>
        <button type="button" class="vkb__key vkb__key--punct" data-insert="،">،</button>
        <button type="button" class="vkb__key vkb__key--punct" data-insert="؟">؟</button>
        <button type="button" class="vkb__key vkb__key--action" id="vkb-enter" aria-label="Baris Baru">↵</button>
      </div>`;
      return r0 + r1 + r2 + r3;
    }

    const stdRows = ARABIC_VIRTUAL_KEYS.slice(0, 3)
      .map(
        (row) => `
          <div class="vkb__row">
            ${row
              .map(
                (k) =>
                  `<button type="button" class="vkb__key" data-insert="${escapeHtml(k)}">${escapeHtml(k)}</button>`
              )
              .join('')}
          </div>
        `
      )
      .join('');
    const extraRow = `
      <div class="vkb__row">
        ${['أ', 'إ', 'آ', 'گ', 'چ', 'پ', 'ڤ', '،', '؛', '؟']
          .map(
            (k) =>
              `<button type="button" class="vkb__key" data-insert="${escapeHtml(k)}">${escapeHtml(k)}</button>`
          )
          .join('')}
      </div>
    `;
    const bottom = `<div class="vkb__row vkb__row--ltr">
      <button type="button" class="vkb__key vkb__key--toggle" id="vkb-layout-toggle">QW</button>
      <button type="button" class="vkb__key vkb__key--action" id="vkb-backspace" aria-label="Hapus">⌫</button>
      <button type="button" class="vkb__key vkb__key--arrow" data-cursor="left" aria-label="Geser kursor ke kiri" title="Geser kiri">◀</button>
      <button type="button" class="vkb__key vkb__key--arrow" data-cursor="right" aria-label="Geser kursor ke kanan" title="Geser kanan">▶</button>
      <button type="button" class="vkb__key vkb__key--space" data-insert=" ">Spasi</button>
      <button type="button" class="vkb__key vkb__key--action" id="vkb-enter" aria-label="Baris Baru">↵</button>
    </div>`;
    return stdRows + extraRow + bottom;
  }

  async function renderSetupScreen() {
    syncFullscreenClass();
    container.innerHTML = `
      <section class="view ed-setup" aria-labelledby="setup-title">
        <div class="section-header">
          <div>
            <h1 id="setup-title" class="section-title">Mulai Qasidah Baru</h1>
            <p class="section-desc">Tentukan judul, kategori, dan ruang kerja sebelum masuk ke ruang tulis layar penuh.</p>
          </div>
        </div>

        <form id="ed-setup-form" class="card" style="display:flex;flex-direction:column;gap:0.9rem;">
          <div class="field">
            <label class="field__label" for="setup-doc-title">Judul Qasidah <span style="color:var(--color-danger);">*</span></label>
            <input class="input" id="setup-doc-title" placeholder="Contoh: Ya Nabi Salam Alaika" required autofocus />
          </div>
          <div class="grid grid--2" style="gap:0.75rem;">
            <div class="field">
              <label class="field__label" for="setup-doc-cat">Kategori</label>
              <select class="select" id="setup-doc-cat">
                ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field__label" for="setup-doc-ws">Ruang Kerja</label>
              <select class="select" id="setup-doc-ws">
                <option value="personal">Pribadi</option>
                <option value="group">Kelompok</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label class="field__label" for="setup-doc-tags">Tag (opsional, pisah koma)</label>
            <input class="input" id="setup-doc-tags" placeholder="shalawat, maulid" />
          </div>
          <p id="setup-error" style="color:var(--color-danger);font-size:0.84rem;display:none;"></p>
          <div class="row" style="margin-top:0.25rem;">
            <button type="submit" class="btn btn--primary">Mulai Menulis</button>
            <a href="#/dokumen" class="btn btn--secondary">Buka Dokumen Lama</a>
          </div>
        </form>
      </section>
    `;

    container.querySelector('#ed-setup-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const titleInput = container.querySelector('#setup-doc-title');
      const errEl = container.querySelector('#setup-error');
      const title = (titleInput?.value || '').trim();
      if (!title) {
        if (errEl) {
          errEl.textContent = 'Judul qasidah wajib diisi sebelum mulai menulis.';
          errEl.style.display = 'block';
        }
        titleInput?.focus();
        return;
      }
      const category = container.querySelector('#setup-doc-cat').value;
      const workspace = container.querySelector('#setup-doc-ws').value;
      const tags = container.querySelector('#setup-doc-tags').value;

      doc = await createDocument({
        title,
        content: '',
        category,
        workspace,
        tags,
        note: 'Dokumen dibuat dari layar persiapan editor.',
      });
      undoStack = [''];
      redoStack = [];
      savedStatusText = `Tersimpan v${doc.version || 1}`;
      viewMode = 'fullscreen';
      subPanel = null;
      // Update URL without triggering route reset
      history.replaceState(null, '', `#/editor?id=${encodeURIComponent(doc.id)}`);
      await renderFullscreen();
    });
  }

  async function renderSubPanelHtml() {
    if (!subPanel) return '';
    const cssFont = resolveFontCss(fontId, fonts);

    if (subPanel === 'settings') {
      return `
        <div class="ed-sheet-backdrop" id="ed-sheet-backdrop">
          <aside class="ed-sheet" role="dialog" aria-label="Pengaturan Editor">
            <div class="row row--between" style="margin-bottom:0.75rem;">
              <strong style="font-size:0.98rem;">Setelan Penulisan</strong>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-sheet-close">Tutup</button>
            </div>
            <div class="grid grid--2" style="gap:0.6rem;margin-bottom:0.75rem;">
              <div class="field">
                <label class="field__label" for="ed-kb-mode">Mode Keyboard</label>
                <select class="select" id="ed-kb-mode">
                  <option value="standard" ${keyboardMode === 'standard' ? 'selected' : ''}>Standard (LTR)</option>
                  <option value="regular" ${keyboardMode === 'regular' ? 'selected' : ''}>Regular (RTL)</option>
                  <option value="arabic" ${keyboardMode === 'arabic' ? 'selected' : ''}>Arabic (RTL + Harakat)</option>
                  <option value="virtual" ${keyboardMode === 'virtual' ? 'selected' : ''}>Virtual Keyboard</option>
                </select>
              </div>
              <div class="field">
                <label class="field__label" for="ed-font">Font Arab (Khat)</label>
                <select class="select" id="ed-font">
                  ${fonts.map((f) => `<option value="${escapeHtml(f.id)}" ${fontId === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field__label" for="ed-harakat-font">Style Harakat (Manual)</label>
                <div class="row" style="gap:0.3rem;flex-wrap:nowrap;">
                  <select class="select" id="ed-harakat-font" style="flex:1;min-width:0;">
                    <option value="follow" ${harakatFontId === 'follow' ? 'selected' : ''}>Ikuti Font Utama</option>
                    ${fonts.map((f) => `<option value="${escapeHtml(f.id)}" ${harakatFontId === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
                  </select>
                  <button type="button" class="btn btn--secondary btn--sm" id="ed-sync-font" title="Samakan seluruh huruf &amp; harakat">Sinkron</button>
                </div>
              </div>
              <div class="field">
                <label class="field__label" for="ed-font-size">Ukuran: <strong id="ed-font-size-val">${fontSize}px</strong></label>
                <div class="row" style="gap:0.35rem;">
                  <button type="button" class="btn btn--secondary btn--sm" id="ed-size-dec" aria-label="Perkecil font">−</button>
                  <input type="range" id="ed-font-size" min="14" max="72" step="1" value="${fontSize}" style="flex:1;min-width:60px;" />
                  <button type="button" class="btn btn--secondary btn--sm" id="ed-size-inc" aria-label="Perbesar font">+</button>
                </div>
              </div>
              <div class="field">
                <label class="field__label" for="ed-line-height">Spasi Baris: <strong id="ed-line-height-val">${lineHeight}</strong></label>
                <input type="range" id="ed-line-height" min="1.2" max="3.5" step="0.1" value="${lineHeight}" style="width:100%;" />
              </div>
              <div class="field">
                <label class="field__label" for="ed-align">Perataan</label>
                <select class="select" id="ed-align">
                  <option value="right" ${textAlign === 'right' ? 'selected' : ''}>Kanan</option>
                  <option value="center" ${textAlign === 'center' ? 'selected' : ''}>Tengah</option>
                  <option value="left" ${textAlign === 'left' ? 'selected' : ''}>Kiri</option>
                  <option value="justify" ${textAlign === 'justify' ? 'selected' : ''}>Rata Kiri-Kanan</option>
                </select>
              </div>
              <div class="field" style="justify-content:flex-end;">
                <label class="btn btn--secondary btn--sm" for="ed-font-upload" style="cursor:pointer;">+ Font Kustom</label>
                <input type="file" id="ed-font-upload" accept=".ttf,.otf,.woff2" style="display:none;" />
              </div>
            </div>
            <div class="field" style="margin-bottom:0.65rem;">
              <div id="ed-style-sample" dir="rtl" lang="ar" style="padding:0.5rem 0.7rem;border-radius:8px;border:1px solid var(--color-border);background:var(--color-surface-muted);font-family:${escapeHtml(cssFont)};font-size:${fontSize}px;line-height:${lineHeight};text-align:${textAlign};max-height:92px;overflow:hidden;">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</div>
            </div>
            <div class="toggle-box" aria-label="Fitur Bantu Penulisan">
              <label class="toggle-row">
                <span>Mode Ketuk Huruf (Chip) saat Beri Harakat</span>
                <input type="checkbox" id="ed-toggle-tashkeel-chip" ${enableTapVowelize ? 'checked' : ''} />
              </label>
              ${
                keyboardMode === 'virtual'
                  ? `
                    <label class="toggle-row">
                      <span>Chip Frasa Qasidah (1-Tap)</span>
                      <input type="checkbox" id="ed-toggle-phrases" ${enablePhraseStrip ? 'checked' : ''} />
                    </label>
                  `
                  : ''
              }
            </div>
            <div class="row" style="gap:0.4rem;">
              <button type="button" class="btn btn--secondary btn--sm" id="ed-undo">Urungkan</button>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-redo">Ulangi</button>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-open-preview">Pratinjau</button>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-open-revs">Revisi</button>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-open-pdf">PDF Teks</button>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-open-info">Info</button>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-lock">${doc.locked ? 'Buka Kunci' : 'Kunci Teks'}</button>
            </div>
          </aside>
        </div>
      `;
    }

    if (subPanel === 'preview') {
      return `
        <div class="ed-sheet-backdrop" id="ed-sheet-backdrop">
          <aside class="ed-sheet ed-sheet--wide" role="dialog" aria-label="Pratinjau Qasidah">
            <div class="row row--between" style="margin-bottom:0.75rem;">
              <strong style="font-size:0.98rem;">Pratinjau</strong>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-sheet-close">Tutup</button>
            </div>
            <h2 style="text-align:center;margin-bottom:0.85rem;font-family:${escapeHtml(cssFont)};font-size:${fontSize + 4}px;" dir="rtl">${escapeHtml(doc.title)}</h2>
            <div class="arabic-preview" style="font-family:${escapeHtml(cssFont)};font-size:${fontSize}px;line-height:${lineHeight};text-align:${textAlign};">${escapeHtml(doc.content || '')}</div>
          </aside>
        </div>
      `;
    }

    if (subPanel === 'revisions') {
      const revisions = await listRevisions(doc.id);
      return `
        <div class="ed-sheet-backdrop" id="ed-sheet-backdrop">
          <aside class="ed-sheet ed-sheet--wide" role="dialog" aria-label="Riwayat Revisi">
            <div class="row row--between" style="margin-bottom:0.75rem;">
              <strong style="font-size:0.98rem;">Riwayat Revisi (${revisions.length})</strong>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-sheet-close">Tutup</button>
            </div>
            <div class="doc-list" style="max-height:60vh;overflow:auto;">
              ${
                revisions.length
                  ? revisions
                      .map(
                        (r) => `
                          <article class="doc-card">
                            <div class="row row--between">
                              <strong style="font-size:0.86rem;">v${r.version} &middot; ${escapeHtml(r.note)}</strong>
                              <span class="badge ${r.conflict ? 'badge--danger' : 'badge--neutral'}">${r.conflict ? 'Konflik' : escapeHtml(r.source)}</span>
                            </div>
                            <div class="doc-card__meta">${escapeHtml(formatTanggalID(r.createdAt))}</div>
                            <div class="doc-card__preview" lang="ar">${escapeHtml((r.content || '').slice(0, 180))}</div>
                            <div class="doc-card__actions">
                              <button type="button" class="btn btn--secondary btn--sm" data-restore-rev="${escapeHtml(r.id)}">Pulihkan sebagai Revisi Baru</button>
                            </div>
                          </article>
                        `
                      )
                      .join('')
                  : `<div class="empty-state">Belum ada riwayat revisi.</div>`
              }
            </div>
          </aside>
        </div>
      `;
    }

    if (subPanel === 'pdf') {
      return `
        <div class="ed-sheet-backdrop" id="ed-sheet-backdrop">
          <aside class="ed-sheet" role="dialog" aria-label="Ekspor PDF Teks Arab">
            <div class="row row--between" style="margin-bottom:0.75rem;">
              <strong style="font-size:0.98rem;">Ekspor Arabic Text PDF</strong>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-sheet-close">Tutup</button>
            </div>
            <div class="grid grid--2" style="gap:0.6rem;margin-bottom:0.85rem;">
              <div class="field">
                <label class="field__label" for="pdf-page-size">Ukuran Halaman</label>
                <select class="select" id="pdf-page-size">
                  ${Object.entries(PAGE_SIZES).map(([k, v]) => `<option value="${k}">${escapeHtml(v.label)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="field__label" for="pdf-margin">Margin (mm)</label>
                <input class="input" type="number" id="pdf-margin" min="8" max="40" value="18" />
              </div>
              <div class="field">
                <label class="field__label" for="pdf-header">Header</label>
                <input class="input" id="pdf-header" value="QASIDAH STUDIO" />
              </div>
              <div class="field">
                <label class="field__label" for="pdf-footer">Footer</label>
                <input class="input" id="pdf-footer" value="${escapeHtml(doc.category)}" />
              </div>
            </div>
            <button type="button" class="btn btn--primary btn--sm" id="ed-export-pdf-btn">Buka Pratinjau &amp; Cetak PDF</button>
          </aside>
        </div>
      `;
    }

    if (subPanel === 'info') {
      return `
        <div class="ed-sheet-backdrop" id="ed-sheet-backdrop">
          <aside class="ed-sheet" role="dialog" aria-label="Info Dokumen">
            <div class="row row--between" style="margin-bottom:0.75rem;">
              <strong style="font-size:0.98rem;">Ubah Info Dokumen</strong>
              <button type="button" class="btn btn--secondary btn--sm" id="ed-sheet-close">Tutup</button>
            </div>
            <form id="ed-info-form" style="display:flex;flex-direction:column;gap:0.65rem;">
              <div class="field">
                <label class="field__label" for="info-title">Judul Qasidah</label>
                <input class="input" id="info-title" value="${escapeHtml(doc.title)}" required />
              </div>
              <div class="grid grid--2" style="gap:0.6rem;">
                <div class="field">
                  <label class="field__label" for="info-cat">Kategori</label>
                  <select class="select" id="info-cat">
                    ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${doc.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label class="field__label" for="info-ws">Ruang Kerja</label>
                  <select class="select" id="info-ws">
                    <option value="personal" ${doc.workspace === WORKSPACES.PERSONAL ? 'selected' : ''}>Pribadi</option>
                    <option value="group" ${doc.workspace === WORKSPACES.GROUP ? 'selected' : ''}>Kelompok</option>
                  </select>
                </div>
              </div>
              <div class="field">
                <label class="field__label" for="info-tags">Tag (pisah koma)</label>
                <input class="input" id="info-tags" value="${escapeHtml((doc.tags || []).join(', '))}" />
              </div>
              <button type="submit" class="btn btn--primary btn--sm">Simpan Info</button>
            </form>
          </aside>
        </div>
      `;
    }
    return '';
  }

  function renderPhraseStripHtml() {
    if (!enablePhraseStrip || keyboardMode !== 'virtual') return '';
    const defaultsHtml = DEFAULT_QASIDAH_PHRASES.map(
      (p) => `<button type="button" class="phrase-chip" data-phrase="${escapeHtml(p)}">${escapeHtml(p)}</button>`
    ).join('');
    const customsHtml = customPhrases
      .map(
        (p, i) =>
          `<span class="phrase-chip"><button type="button" data-phrase="${escapeHtml(p)}" style="font:inherit;">${escapeHtml(p)}</button><button type="button" class="phrase-chip__del" data-del-phrase="${i}" aria-label="Hapus frasa">×</button></span>`
      )
      .join('');
    return `
      <div class="phrase-strip" aria-label="Chip Frasa Qasidah 1-Tap">
        ${customsHtml}
        ${defaultsHtml}
        <button type="button" class="phrase-chip phrase-chip--add" id="phrase-add-btn">+ Simpan Frasa</button>
      </div>
    `;
  }

  function renderTashkeelBodyHtml() {
    const cssFontEsc = escapeHtml(resolveFontCss(fontId, fonts));

    // Mode Biasa (DEFAULT): tetap memakai textarea & kursor biasa, keyboard virtual tertutup,
    // seluruh 12 tombol harakat besar + tombol geser kursor ◀ (Kiri) / ▶ (Kanan) tepat di bawah.
    if (!enableTapVowelize) {
      return `
        <textarea
          id="ed-textarea"
          class="ed-canvas"
          dir="${keyboardMode === 'standard' ? 'ltr' : 'rtl'}"
          lang="${keyboardMode === 'standard' ? 'id' : 'ar'}"
          inputmode="none"
          placeholder="اكتب القصيدة هنا..."
          ${doc.locked ? 'readonly' : ''}
          style="font-family:${cssFontEsc};font-size:${fontSize}px;line-height:${lineHeight};text-align:${textAlign};"
        >${escapeHtml(doc.content || '')}</textarea>
        <div class="ed-statusbar">
          <span id="ed-stats"></span>
          <span id="ed-unicode-warn" style="color:var(--color-accent);display:none;"></span>
        </div>
        <div class="vkb-dock vkb-dock--flush" aria-label="Panel Pemberian Harakat">
          ${renderHarakatStyleRow()}
          <div class="harakat-bar harakat-grid-6">
            ${renderAllHarakatOnlyButtons()}
          </div>
          <div class="tashkeel-controls">
            <button type="button" class="btn btn--secondary tashkeel-btn-icon" id="tk-undo" title="Urungkan">↩</button>
            <button type="button" class="btn btn--secondary tashkeel-btn-icon" id="tk-next-char" title="Geser kursor ke kiri (huruf berikutnya)">◀</button>
            <button type="button" class="btn btn--secondary tashkeel-btn-icon" id="tk-prev-char" title="Geser kursor ke kanan (huruf sebelumnya)">▶</button>
            <button type="button" class="btn btn--secondary" id="tk-backspace">⌫ Hapus</button>
            <button type="button" class="btn btn--primary" id="tk-done">Selesai ✓</button>
          </div>
        </div>
      `;
    }

    const lines = String(doc.content || '').split('\n');
    if (tkLineIdx >= lines.length) tkLineIdx = Math.max(0, lines.length - 1);
    const currentLine = lines[tkLineIdx] || '';
    const clusters = splitArabicClusters(currentLine);

    if (!clusters.some((c) => c.isArabicLetter)) {
      tkClusterIdx = 0;
    } else if (!clusters[tkClusterIdx] || !clusters[tkClusterIdx].isArabicLetter) {
      const next = clusters.findIndex((c) => c.isArabicLetter);
      tkClusterIdx = next >= 0 ? next : 0;
    }

    const tokensHtml = clusters.length
      ? clusters
          .map((c, idx) => {
            if (c.base === ' ') return `<span class="tashkeel-space" aria-hidden="true"></span>`;
            if (!c.isArabicLetter) {
              return `<span class="tashkeel-punct" style="font-family:${cssFontEsc};font-size:${fontSize}px;">${escapeHtml(c.base + c.marks)}</span>`;
            }
            const active = idx === tkClusterIdx ? 'tashkeel-token--active' : '';
            return `<button type="button" class="tashkeel-token ${active}" data-tk-idx="${idx}" style="font-family:${cssFontEsc};font-size:${fontSize}px;" lang="ar">${escapeHtml(c.base + c.marks)}</button>`;
          })
          .join('')
      : `<div class="empty-state" style="width:100%;">Baris kosong. Kembali ke mode tulis atau pindah ke baris lain.</div>`;

    return `
      <div class="tashkeel-view">
        <div class="tashkeel-nav">
          <button type="button" class="btn btn--secondary btn--sm" id="tk-prev-line" ${tkLineIdx <= 0 ? 'disabled' : ''}>↑ Baris Sebelumnya</button>
          <strong>Baris ${tkLineIdx + 1} / ${lines.length}</strong>
          <button type="button" class="btn btn--secondary btn--sm" id="tk-next-line" ${tkLineIdx >= lines.length - 1 ? 'disabled' : ''}>Baris Berikutnya ↓</button>
        </div>
        <div class="tashkeel-canvas" lang="ar">${tokensHtml}</div>
      </div>
      <div class="vkb-dock vkb-dock--flush" aria-label="Panel Pemberian Harakat">
        ${renderHarakatStyleRow()}
        <div class="harakat-bar harakat-grid-6">
          ${renderAllHarakatOnlyButtons()}
        </div>
        <div class="tashkeel-controls">
          <button type="button" class="btn btn--secondary tashkeel-btn-icon" id="tk-undo" title="Urungkan">↩</button>
          <button type="button" class="btn btn--secondary tashkeel-btn-icon" id="tk-next-char" title="Geser ke kiri (huruf berikutnya)">◀</button>
          <button type="button" class="btn btn--secondary tashkeel-btn-icon" id="tk-prev-char" title="Geser ke kanan (huruf sebelumnya)">▶</button>
          <button type="button" class="btn btn--secondary" id="tk-clear-marks">Hapus Harakat</button>
          <button type="button" class="btn btn--primary" id="tk-done">Selesai ✓</button>
        </div>
      </div>
    `;
  }

  async function renderFullscreen() {
    syncFullscreenClass();
    const cssFont = resolveFontCss(fontId, fonts);
    const panelHtml = await renderSubPanelHtml();
    const isTashkeelActive = tashkeelMode;

    container.innerHTML = `
      <div class="ed-fullscreen">
        <header class="ed-topbar">
          <button type="button" class="ed-topbar__btn" id="ed-back-btn" aria-label="Kembali">←</button>
          <div class="ed-topbar__meta">
            <span class="ed-topbar__title">${escapeHtml(doc.title)}</span>
            <span class="ed-topbar__status" id="ed-save-status">${escapeHtml(savedStatusText)}${doc.locked ? ' · Terkunci' : ''}${isTashkeelActive ? ' · Pemberian Harakat' : ''}</span>
          </div>
          <div class="ed-topbar__actions">
            <button type="button" class="ed-topbar__btn ed-topbar__btn--icon" id="ed-top-undo" title="Urungkan (Undo)" aria-label="Urungkan" ${undoStack.length <= 1 ? 'disabled' : ''}>↩</button>
            <button type="button" class="ed-topbar__btn ed-topbar__btn--icon" id="ed-top-redo" title="Ulangi (Redo)" aria-label="Ulangi" ${redoStack.length === 0 ? 'disabled' : ''}>↪</button>
            <button type="button" class="ed-topbar__btn ed-topbar__btn--floating" id="ed-settings-toggle" title="Setelan Keyboard, Font, Ukuran & Lainnya" aria-label="Setelan Editor">Aa</button>
            <button type="button" class="ed-topbar__save" id="ed-save-btn">Simpan</button>
          </div>
        </header>

        ${
          isTashkeelActive
            ? renderTashkeelBodyHtml()
            : `
              ${keyboardMode !== 'virtual' ? renderSymbolOnlyBar() : ''}

              <textarea
                id="ed-textarea"
                class="ed-canvas"
                dir="${keyboardMode === 'standard' ? 'ltr' : 'rtl'}"
                lang="${keyboardMode === 'standard' ? 'id' : 'ar'}"
                inputmode="${keyboardMode === 'virtual' ? 'none' : 'text'}"
                placeholder="اكتب القصيدة هنا..."
                ${doc.locked ? 'readonly' : ''}
                style="font-family:${escapeHtml(cssFont)};font-size:${fontSize}px;line-height:${lineHeight};text-align:${textAlign};"
              >${escapeHtml(doc.content || '')}</textarea>

              <div class="ed-statusbar">
                <span id="ed-stats"></span>
                <span id="ed-unicode-warn" style="color:var(--color-accent);display:none;"></span>
              </div>

              ${
                keyboardMode === 'virtual'
                  ? `
                    <div class="vkb-dock vkb-dock--flush" aria-label="Keyboard Virtual Arab">
                      ${renderPhraseStripHtml()}
                      ${renderSymbolOnlyBar()}
                      <div class="vkb">
                        ${renderVkbKeysHtml()}
                      </div>
                    </div>
                  `
                  : ''
              }
            `
        }

        ${panelHtml}
      </div>
    `;

    const area = container.querySelector('#ed-textarea');
    if (area) {
      applyTextareaStyle();
      area.addEventListener('input', () => {
        pushUndo(area.value);
        doc.content = area.value;
        updateStats();
        scheduleAutosave();
      });
      updateStats();
    }

    container.querySelector('#ed-back-btn')?.addEventListener('click', async () => {
      if (isDirty) await doSave('Simpan saat keluar', 'autosave');
      document.body.classList.remove('editor-fullscreen');
      navigateTo('dokumen');
    });

    container.querySelector('#ed-save-btn')?.addEventListener('click', () => {
      doSave('Simpan manual', 'manual', true);
    });

    container.querySelector('#ed-settings-toggle')?.addEventListener('click', () => {
      if (area) doc.content = area.value;
      subPanel = subPanel === 'settings' ? null : 'settings';
      renderFullscreen();
    });

    container.querySelector('#ed-sheet-close')?.addEventListener('click', () => {
      subPanel = null;
      renderFullscreen();
    });
    container.querySelector('#ed-sheet-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'ed-sheet-backdrop') {
        subPanel = null;
        renderFullscreen();
      }
    });

    const updateFontSize = (val) => {
      const num = Number(val);
      if (!Number.isFinite(num)) return;
      fontSize = Math.max(14, Math.min(72, Math.round(num)));
      const inputEl = container.querySelector('#ed-font-size');
      const valEl = container.querySelector('#ed-font-size-val');
      if (inputEl) inputEl.value = String(fontSize);
      if (valEl) valEl.textContent = `${fontSize}px`;
      applyTextareaStyle();
      const sample = container.querySelector('#ed-style-sample');
      if (sample) sample.style.fontSize = `${fontSize}px`;
    };

    const updateLineHeight = (val) => {
      const num = Number(val);
      if (!Number.isFinite(num)) return;
      lineHeight = Math.max(1.2, Math.min(3.5, Math.round(num * 10) / 10));
      const valEl = container.querySelector('#ed-line-height-val');
      if (valEl) valEl.textContent = String(lineHeight);
      applyTextareaStyle();
      const sample = container.querySelector('#ed-style-sample');
      if (sample) sample.style.lineHeight = String(lineHeight);
    };

    // Settings controls inside floating sheet
    container.querySelector('#ed-kb-mode')?.addEventListener('change', (e) => {
      keyboardMode = e.target.value;
      renderFullscreen();
    });
    const applyManualHarakatFont = async (selected) => {
      harakatFontId = selected;
      await saveSettings({ defaultHarakatFont: harakatFontId });
      applyTextareaStyle();
      const edSel = container.querySelector('#ed-harakat-font');
      if (edSel) edSel.value = harakatFontId;
      const tkSel = container.querySelector('#tk-harakat-font');
      if (tkSel) tkSel.value = harakatFontId;
      const picked = fonts.find((f) => f.id === selected);
      showToast(
        selected === 'follow'
          ? 'Style harakat mengikuti font utama dokumen.'
          : `Style harakat manual: ${picked?.name || selected}. Tekan Sinkron untuk menyamakan seluruh teks.`,
        'info'
      );
    };
    const syncFontAndHarakat = async () => {
      const targetFont = harakatFontId === 'follow' ? fontId : harakatFontId;
      fontId = targetFont;
      harakatFontId = 'follow';
      await saveSettings({ defaultFont: fontId, defaultHarakatFont: 'follow' });
      const edFontSel = container.querySelector('#ed-font');
      if (edFontSel) edFontSel.value = fontId;
      const edHarakatSel = container.querySelector('#ed-harakat-font');
      if (edHarakatSel) edHarakatSel.value = 'follow';
      const tkHarakatSel = container.querySelector('#tk-harakat-font');
      if (tkHarakatSel) tkHarakatSel.value = 'follow';
      applyTextareaStyle();
      const sample = container.querySelector('#ed-style-sample');
      if (sample) sample.style.fontFamily = resolveFontCss(fontId, fonts);
      const picked = fonts.find((f) => f.id === fontId);
      showToast(`Seluruh huruf & harakat disinkronkan ke ${picked?.name || fontId}.`, 'success');
    };

    container.querySelector('#ed-font')?.addEventListener('change', async (e) => {
      fontId = e.target.value;
      harakatFontId = 'follow';
      await saveSettings({ defaultFont: fontId, defaultHarakatFont: 'follow' });
      const edHarakatSel = container.querySelector('#ed-harakat-font');
      if (edHarakatSel) edHarakatSel.value = 'follow';
      const tkHarakatSel = container.querySelector('#tk-harakat-font');
      if (tkHarakatSel) tkHarakatSel.value = 'follow';
      applyTextareaStyle();
      const sample = container.querySelector('#ed-style-sample');
      if (sample) sample.style.fontFamily = resolveFontCss(fontId, fonts);
    });
    container.querySelector('#ed-harakat-font')?.addEventListener('change', (e) => applyManualHarakatFont(e.target.value));
    container.querySelector('#tk-harakat-font')?.addEventListener('change', (e) => applyManualHarakatFont(e.target.value));
    container.querySelector('#ed-sync-font')?.addEventListener('click', syncFontAndHarakat);
    container.querySelector('#tk-sync-font')?.addEventListener('click', syncFontAndHarakat);
    container.querySelector('#ed-font-size')?.addEventListener('input', (e) => updateFontSize(e.target.value));
    container.querySelector('#ed-font-size')?.addEventListener('change', (e) => updateFontSize(e.target.value));
    container.querySelector('#ed-size-dec')?.addEventListener('click', () => updateFontSize(fontSize - 2));
    container.querySelector('#ed-size-inc')?.addEventListener('click', () => updateFontSize(fontSize + 2));
    container.querySelector('#ed-line-height')?.addEventListener('input', (e) => updateLineHeight(e.target.value));
    container.querySelector('#ed-line-height')?.addEventListener('change', (e) => updateLineHeight(e.target.value));
    container.querySelector('#ed-align')?.addEventListener('change', (e) => {
      textAlign = e.target.value;
      applyTextareaStyle();
      const sample = container.querySelector('#ed-style-sample');
      if (sample) sample.style.textAlign = textAlign;
    });
    container.querySelector('#ed-font-upload')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const uploaded = await uploadCustomFont(file);
        fonts.push({
          id: uploaded.id,
          name: `${uploaded.name} (Kustom)`,
          cssFamily: `"${uploaded.fontFamily}", "Traditional Arabic", serif`,
        });
        fontId = uploaded.id;
        showToast(`Font "${uploaded.name}" dimuat & disimpan lokal.`, 'success');
        renderFullscreen();
      } catch (err) {
        showToast(err?.message || 'Gagal memuat font kustom.', 'error');
      }
    });

    container.querySelector('#ed-top-undo')?.addEventListener('pointerdown', (e) => e.preventDefault());
    container.querySelector('#ed-top-undo')?.addEventListener('click', performUndo);
    container.querySelector('#ed-top-redo')?.addEventListener('pointerdown', (e) => e.preventDefault());
    container.querySelector('#ed-top-redo')?.addEventListener('click', performRedo);

    container.querySelector('#ed-undo')?.addEventListener('click', performUndo);
    container.querySelector('#ed-redo')?.addEventListener('click', performRedo);
    container.querySelector('#ed-open-preview')?.addEventListener('click', () => { subPanel = 'preview'; renderFullscreen(); });
    container.querySelector('#ed-open-revs')?.addEventListener('click', () => { subPanel = 'revisions'; renderFullscreen(); });
    container.querySelector('#ed-open-pdf')?.addEventListener('click', () => { subPanel = 'pdf'; renderFullscreen(); });
    container.querySelector('#ed-open-info')?.addEventListener('click', () => { subPanel = 'info'; renderFullscreen(); });
    container.querySelector('#ed-lock')?.addEventListener('click', async () => {
      const nextLocked = !doc.locked;
      const res = await saveDocument(
        doc.id,
        { locked: nextLocked, status: nextLocked ? DOC_STATUS.LOCKED : DOC_STATUS.DRAFT },
        { note: nextLocked ? 'Dokumen dikunci' : 'Kunci dokumen dibuka', source: 'unlock', skipRevisionIfUnchanged: false }
      );
      doc = res.document;
      subPanel = null;
      showToast(nextLocked ? 'Teks dikunci.' : 'Kunci teks dibuka.', 'info');
      renderFullscreen();
    });

    container.querySelectorAll('[data-restore-rev]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await restoreRevision(doc.id, btn.dataset.restoreRev);
        doc = res.document;
        savedStatusText = `Tersimpan v${doc.version}`;
        subPanel = null;
        showToast(`Revisi dipulihkan sebagai v${doc.version}.`, 'success');
        renderFullscreen();
      });
    });

    container.querySelector('#ed-export-pdf-btn')?.addEventListener('click', () => {
      try {
        const html = buildArabicTextPdfHtml({
          title: doc.title,
          content: doc.content,
          fontFamily: resolveFontCss(fontId, fonts),
          fontSize,
          lineHeight,
          textAlign,
          pageSize: container.querySelector('#pdf-page-size').value,
          marginMm: container.querySelector('#pdf-margin').value,
          headerText: container.querySelector('#pdf-header').value,
          footerText: container.querySelector('#pdf-footer').value,
        });
        openPrintablePdfWindow(html);
        showToast('Pratinjau PDF terbuka.', 'success');
      } catch (err) {
        showToast(err?.message || 'Gagal membuka pratinjau PDF.', 'error');
      }
    });

    container.querySelector('#ed-info-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nextTitle = (container.querySelector('#info-title').value || '').trim();
      if (!nextTitle) {
        showToast('Judul tidak boleh kosong.', 'warn');
        return;
      }
      const res = await saveDocument(
        doc.id,
        {
          title: nextTitle,
          category: container.querySelector('#info-cat').value,
          workspace: container.querySelector('#info-ws').value,
          tags: container.querySelector('#info-tags').value,
        },
        { note: 'Info dokumen diperbarui', source: 'manual', skipRevisionIfUnchanged: true }
      );
      doc = res.document;
      subPanel = null;
      showToast('Info dokumen diperbarui.', 'success');
      renderFullscreen();
    });

    // Virtual keyboard & harakat events (preventDefault on pointerdown menjaga fokus & scroll posisi kursor)
    const bindVkbKeysOnly = () => {
      const vkbRoot = container.querySelector('.vkb');
      if (!vkbRoot) return;
      vkbRoot.querySelectorAll('[data-insert]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.preventDefault());
        btn.addEventListener('click', () => handleInsert(btn.dataset.insert));
      });
      vkbRoot.querySelectorAll('[data-cursor]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.preventDefault());
        btn.addEventListener('click', () => moveCursorVisual(btn.dataset.cursor));
      });
      vkbRoot.querySelector('#vkb-enter')?.addEventListener('pointerdown', (e) => e.preventDefault());
      vkbRoot.querySelector('#vkb-enter')?.addEventListener('click', () => handleInsert('\n'));
      vkbRoot.querySelector('#vkb-backspace')?.addEventListener('pointerdown', (e) => e.preventDefault());
      vkbRoot.querySelector('#vkb-backspace')?.addEventListener('click', handleBackspace);
      vkbRoot.querySelector('#vkb-shift')?.addEventListener('pointerdown', (e) => e.preventDefault());
      vkbRoot.querySelector('#vkb-shift')?.addEventListener('click', () => {
        // Hanya render ulang tombol keyboard — JANGAN destroy #ed-textarea agar posisi kursor tetap!
        vkbShift = !vkbShift;
        vkbRoot.innerHTML = renderVkbKeysHtml();
        bindVkbKeysOnly();
      });
      vkbRoot.querySelector('#vkb-layout-toggle')?.addEventListener('pointerdown', (e) => e.preventDefault());
      vkbRoot.querySelector('#vkb-layout-toggle')?.addEventListener('click', () => {
        vkbLayout = vkbLayout === 'qwerty' ? 'arabic101' : 'qwerty';
        vkbShift = false;
        vkbRoot.innerHTML = renderVkbKeysHtml();
        bindVkbKeysOnly();
      });
    };

    container.querySelector('#ed-enter-tashkeel')?.addEventListener('click', () => {
      if (area) {
        doc.content = area.value;
        const pos = area.selectionStart ?? area.value.length;
        tkLineIdx = Math.max(0, area.value.slice(0, pos).split('\n').length - 1);
        area.blur();
      }
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      tkClusterIdx = 0;
      tashkeelMode = true;
      subPanel = null;
      renderFullscreen();
    });
    container.querySelector('#ed-toggle-tashkeel-chip')?.addEventListener('change', async (e) => {
      enableTapVowelize = e.target.checked;
      await saveSettings({ enableTapVowelize });
      renderFullscreen();
    });
    container.querySelector('#ed-toggle-phrases')?.addEventListener('change', async (e) => {
      enablePhraseStrip = e.target.checked;
      await saveSettings({ enablePhraseStrip });
      renderFullscreen();
    });

    // Phrase Strip 1-Tap listeners
    container.querySelectorAll('[data-phrase]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => e.preventDefault());
      btn.addEventListener('click', () => handleInsert(`${btn.dataset.phrase} `));
    });
    container.querySelectorAll('[data-del-phrase]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.delPhrase);
        customPhrases.splice(idx, 1);
        await saveSettings({ customPhrases });
        renderFullscreen();
      });
    });
    container.querySelector('#phrase-add-btn')?.addEventListener('click', async () => {
      const selectedText = area ? area.value.slice(area.selectionStart, area.selectionEnd).trim() : '';
      const phrase = (window.prompt('Masukkan frasa Arab berharakat untuk disimpan sebagai chip 1-tap:', selectedText) || '').trim();
      if (!phrase) return;
      customPhrases.unshift(phrase);
      await saveSettings({ customPhrases });
      showToast('Frasa tersimpan di IndexedDB.', 'success');
      renderFullscreen();
    });

    // Mode Pemberian Harakat listeners (baik mode Biasa/default maupun mode Ketuk Huruf/chip)
    if (isTashkeelActive && !enableTapVowelize) {
      container.querySelectorAll('[data-tk-harakat]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.preventDefault());
        btn.addEventListener('click', () => handleInsert(btn.dataset.tkHarakat));
      });
      container.querySelector('#tk-next-char')?.addEventListener('pointerdown', (e) => e.preventDefault());
      container.querySelector('#tk-next-char')?.addEventListener('click', () => moveCursorVisual('left'));
      container.querySelector('#tk-prev-char')?.addEventListener('pointerdown', (e) => e.preventDefault());
      container.querySelector('#tk-prev-char')?.addEventListener('click', () => moveCursorVisual('right'));
      container.querySelector('#tk-backspace')?.addEventListener('pointerdown', (e) => e.preventDefault());
      container.querySelector('#tk-backspace')?.addEventListener('click', handleBackspace);
      container.querySelector('#tk-undo')?.addEventListener('pointerdown', (e) => e.preventDefault());
      container.querySelector('#tk-undo')?.addEventListener('click', () => {
        if (undoStack.length <= 1) return;
        redoStack.push(undoStack.pop());
        doc.content = undoStack[undoStack.length - 1];
        if (area) area.value = doc.content;
        updateStats();
        scheduleAutosave();
      });
      container.querySelector('#tk-done')?.addEventListener('click', () => {
        tashkeelMode = false;
        renderFullscreen();
      });
    } else if (isTashkeelActive && enableTapVowelize) {
      const getCurrentClusters = () => {
        const lines = String(doc.content || '').split('\n');
        const clusters = splitArabicClusters(lines[tkLineIdx] || '');
        return { lines, clusters };
      };
      const commitClusters = (lines, clusters) => {
        lines[tkLineIdx] = joinArabicClusters(clusters);
        pushUndo(doc.content);
        doc.content = lines.join('\n');
        pushUndo(doc.content);
        scheduleAutosave();
      };
      const advanceLetter = (clusters, dir = 1) => {
        let i = tkClusterIdx + dir;
        while (i >= 0 && i < clusters.length && !clusters[i].isArabicLetter) i += dir;
        if (i >= 0 && i < clusters.length) {
          tkClusterIdx = i;
        }
      };

      container.querySelectorAll('[data-tk-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          tkClusterIdx = Number(btn.dataset.tkIdx);
          renderFullscreen();
        });
      });
      container.querySelector('#tk-prev-line')?.addEventListener('click', () => {
        if (tkLineIdx > 0) { tkLineIdx--; tkClusterIdx = 0; renderFullscreen(); }
      });
      container.querySelector('#tk-next-line')?.addEventListener('click', () => {
        const lines = String(doc.content || '').split('\n');
        if (tkLineIdx < lines.length - 1) { tkLineIdx++; tkClusterIdx = 0; renderFullscreen(); }
      });
      container.querySelector('#tk-prev-char')?.addEventListener('click', () => {
        const { clusters } = getCurrentClusters();
        advanceLetter(clusters, -1);
        renderFullscreen();
      });
      container.querySelector('#tk-next-char')?.addEventListener('click', () => {
        const { clusters } = getCurrentClusters();
        advanceLetter(clusters, 1);
        renderFullscreen();
      });
      container.querySelector('#tk-clear-marks')?.addEventListener('click', () => {
        if (doc.locked) { showToast('Dokumen terkunci.', 'warn'); return; }
        const { lines, clusters } = getCurrentClusters();
        if (clusters[tkClusterIdx]?.isArabicLetter) {
          clusters[tkClusterIdx].marks = '';
          commitClusters(lines, clusters);
        }
        renderFullscreen();
      });
      container.querySelector('#tk-undo')?.addEventListener('click', () => {
        if (undoStack.length <= 1) return;
        redoStack.push(undoStack.pop());
        doc.content = undoStack[undoStack.length - 1];
        scheduleAutosave();
        renderFullscreen();
      });
      container.querySelector('#tk-done')?.addEventListener('click', () => {
        tashkeelMode = false;
        renderFullscreen();
      });
      container.querySelectorAll('[data-tk-harakat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (doc.locked) { showToast('Dokumen terkunci.', 'warn'); return; }
          const ch = btn.dataset.tkHarakat;
          const { lines, clusters } = getCurrentClusters();
          const target = clusters[tkClusterIdx];
          if (!target || !target.isArabicLetter) return;

          if (ch === '\u0651') {
            // Shaddah: tambahkan tanpa auto-advance, tetap patuhi batas maks 2 harakat per huruf
            const check = applyHarakatLimit(target.marks, ch);
            if (!check.allowed) {
              showToast(check.reason, 'warn');
              return;
            }
            target.marks = `\u0651${target.marks}`;
          } else {
            const check = applyHarakatLimit(target.marks, ch);
            if (!check.allowed) {
              showToast(check.reason, 'warn');
              return;
            }
            target.marks = check.marks;
            commitClusters(lines, clusters);
            advanceLetter(clusters, 1);
            renderFullscreen();
            return;
          }
          commitClusters(lines, clusters);
          renderFullscreen();
        });
      });
    } else {
      container.querySelectorAll('.symbol-bar [data-insert]').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => e.preventDefault());
        btn.addEventListener('click', () => handleInsert(btn.dataset.insert));
      });
      bindVkbKeysOnly();
    }
  }

  if (viewMode === 'setup') {
    await renderSetupScreen();
  } else {
    await renderFullscreen();
  }
}
