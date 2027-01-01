/**
 * Modul Inti — Hybrid Arabic Editor (DEC-09, DEC-10, DEC-11, DEC-12).
 * Fitur lengkap: RTL, Unicode UTF-8, toolbar harakat & tanda baca pada posisi kursor tepat,
 * 4 mode keyboard (standard, regular, arabic, virtual), undo/redo, autosave + manual save,
 * font selector + upload font kustom (TTF/OTF/WOFF2), ukuran/spasi/perataan, preview,
 * riwayat revisi + pulihkan revisi + deteksi konflik (DEC-07), dan ekspor Arabic Text PDF.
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
import { loadSettings } from '../../../services/settings.js';
import {
  ARABIC_HARAKAT,
  ARABIC_PUNCTUATION,
  ARABIC_VIRTUAL_KEYS,
  ARABIC_QWERTY_KEYS,
  ARABIC_QWERTY_SHIFT_KEYS,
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
import { showToast } from '../../../components/toast.js';

export async function renderEditorView(container, params) {
  const settings = await loadSettings();
  const fonts = await getAllAvailableFonts();

  let doc = null;
  const docId = params?.get('id');
  if (docId) {
    doc = await getDocument(docId);
  }
  if (!doc) {
    doc = await createDocument({
      title: 'Qasidah Baru',
      content: '',
      category: 'Umum',
      workspace: WORKSPACES.PERSONAL,
      note: 'Dokumen baru dibuka dari Editor.',
    });
  }

  let activeTab = 'write'; // 'write' | 'preview' | 'revisions' | 'pdf'
  let keyboardMode = settings.defaultKeyboard || 'arabic';
  let vkbLayout = 'qwerty'; // 'qwerty' | 'arabic101'
  let vkbShift = false;
  let fontId = settings.defaultFont || 'naskh';
  let fontSize = Number(settings.fontSize) || 28;
  let lineHeight = Number(settings.lineHeight) || 2.1;
  let paragraphSpacing = Number(settings.paragraphSpacing) || 16;
  let textAlign = settings.textAlign || 'right';
  let autosaveTimer = null;
  let undoStack = [doc.content || ''];
  let redoStack = [];
  let isDirty = false;
  let savedStatusText = `Tersimpan (v${doc.version || 1})`;

  async function doSave(note = 'Simpan manual', source = 'manual', force = false) {
    const titleEl = container.querySelector('#ed-title');
    const areaEl = container.querySelector('#ed-textarea');
    const catEl = container.querySelector('#ed-category');
    const tagsEl = container.querySelector('#ed-tags');
    const wsEl = container.querySelector('#ed-workspace');

    const title = titleEl ? titleEl.value : doc.title;
    const content = areaEl ? areaEl.value : doc.content;
    const category = catEl ? catEl.value : doc.category;
    const tags = tagsEl ? tagsEl.value : (doc.tags || []).join(', ');
    const workspace = wsEl ? wsEl.value : doc.workspace;

    try {
      const res = await saveDocument(
        doc.id,
        { title, content, category, tags, workspace },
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
        savedStatusText = 'KONFLIK TERDETEKSI — kedua versi tersimpan';
        showToast('Konflik revisi terdeteksi! Kedua versi aman di Riwayat Revisi.', 'warn', 4000);
      } else {
        savedStatusText = `Tersimpan (v${doc.version})`;
      }
      const badge = container.querySelector('#ed-save-status');
      if (badge) badge.textContent = savedStatusText;
    } catch (err) {
      showToast(err?.message || 'Gagal menyimpan dokumen.', 'error');
    }
  }

  function scheduleAutosave() {
    if (!settings.autosaveEnabled) return;
    clearTimeout(autosaveTimer);
    isDirty = true;
    const badge = container.querySelector('#ed-save-status');
    if (badge) badge.textContent = 'Menyimpan otomatis...';
    autosaveTimer = setTimeout(() => {
      if (isDirty) doSave('Simpan otomatis', 'autosave');
    }, settings.autosaveDelayMs || 1200);
  }

  function pushUndo(value) {
    if (undoStack[undoStack.length - 1] !== value) {
      undoStack.push(value);
      if (undoStack.length > 60) undoStack.shift();
      redoStack = [];
    }
  }

  function applyTextareaStyle() {
    const area = container.querySelector('#ed-textarea');
    const preview = container.querySelector('#ed-preview');
    const cssFont = resolveFontCss(fontId, fonts);
    if (area) {
      area.style.fontFamily = cssFont;
      area.style.fontSize = `${fontSize}px`;
      area.style.lineHeight = String(lineHeight);
      area.style.textAlign = textAlign;
      area.setAttribute('dir', keyboardMode === 'standard' ? 'ltr' : 'rtl');
      area.setAttribute('lang', keyboardMode === 'standard' ? 'id' : 'ar');
      area.setAttribute('inputmode', keyboardMode === 'virtual' ? 'none' : 'text');
    }
    if (preview) {
      preview.style.fontFamily = cssFont;
      preview.style.fontSize = `${fontSize}px`;
      preview.style.lineHeight = String(lineHeight);
      preview.style.textAlign = textAlign;
    }
  }

  function updateStats() {
    const area = container.querySelector('#ed-textarea');
    const statsEl = container.querySelector('#ed-stats');
    if (!area || !statsEl) return;
    const info = inspectArabicSequence(area.value);
    statsEl.textContent = `${info.wordCount} kata · ${info.charCount} karakter · ${info.harakatCount} harakat`;
    const warnEl = container.querySelector('#ed-unicode-warn');
    if (warnEl) {
      warnEl.textContent = info.warnings.length ? `Catatan Unicode: ${info.warnings[0]}` : '';
      warnEl.style.display = info.warnings.length ? 'block' : 'none';
    }
  }

  function handleInsert(textToInsert) {
    const area = container.querySelector('#ed-textarea');
    if (!area) return;
    if (doc.locked) {
      showToast('Dokumen terkunci. Buka kunci terlebih dahulu untuk menyunting.', 'warn');
      return;
    }
    pushUndo(area.value);
    const { value, cursorStart, cursorEnd } = insertAtCursor(
      area.value,
      textToInsert,
      area.selectionStart,
      area.selectionEnd
    );
    area.value = value;
    doc.content = value;
    pushUndo(value);
    area.focus();
    area.setSelectionRange(cursorStart, cursorEnd);
    updateStats();
    scheduleAutosave();
  }

  function handleBackspace() {
    const area = container.querySelector('#ed-textarea');
    if (!area || doc.locked) return;
    pushUndo(area.value);
    const { value, cursorStart, cursorEnd } = backspaceAtCursor(
      area.value,
      area.selectionStart,
      area.selectionEnd
    );
    area.value = value;
    doc.content = value;
    pushUndo(value);
    area.focus();
    area.setSelectionRange(cursorStart, cursorEnd);
    updateStats();
    scheduleAutosave();
  }

  async function render() {
    const revisions = activeTab === 'revisions' ? await listRevisions(doc.id) : [];
    const cssFont = resolveFontCss(fontId, fonts);

    const harakatButtons = ARABIC_HARAKAT.map(
      (h) => `
        <button type="button" class="harakat-btn" data-insert="${escapeHtml(h.char)}" title="${escapeHtml(h.label)}">
          <span lang="ar">${escapeHtml(h.hint)}</span>
          <small>${escapeHtml(h.short || h.label)}</small>
        </button>
      `
    ).join('');

    const punctButtons = ARABIC_PUNCTUATION.map(
      (p) => `
        <button type="button" class="harakat-btn" data-insert="${escapeHtml(p.char)}" title="${escapeHtml(p.label)}">
          <span lang="ar">${escapeHtml(p.char)}</span>
          <small>${escapeHtml(p.short || p.label)}</small>
        </button>
      `
    ).join('');

    const renderVkbKeysHtml = () => {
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
          <button type="button" class="vkb__key vkb__key--punct" data-insert="،">،</button>
          <button type="button" class="vkb__key vkb__key--space" data-insert=" ">Spasi (QWERTY)</button>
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
      const bottom = `<div class="vkb__row">
        <button type="button" class="vkb__key vkb__key--toggle" id="vkb-layout-toggle">QW</button>
        <button type="button" class="vkb__key vkb__key--action" id="vkb-backspace" aria-label="Hapus">⌫</button>
        <button type="button" class="vkb__key vkb__key--space" data-insert=" ">Spasi (101)</button>
        <button type="button" class="vkb__key vkb__key--action" id="vkb-enter" aria-label="Baris Baru">↵</button>
      </div>`;
      return stdRows + extraRow + bottom;
    };

    container.innerHTML = `
      <section class="view" aria-labelledby="editor-title">
        <div class="section-header">
          <div>
            <h1 id="editor-title" class="section-title">Arabic Editor</h1>
            <p class="section-desc">
              <span id="ed-save-status" class="badge ${doc.hasConflict ? 'badge--danger' : 'badge--ready'}">${escapeHtml(savedStatusText)}</span>
              ${doc.locked ? `<span class="badge badge--pending">Terkunci</span>` : ''}
            </p>
          </div>
          <div class="row">
            <button type="button" class="btn btn--secondary btn--sm" id="ed-undo">Urungkan</button>
            <button type="button" class="btn btn--secondary btn--sm" id="ed-redo">Ulangi</button>
            <button type="button" class="btn btn--secondary btn--sm" id="ed-lock">${doc.locked ? 'Buka Kunci' : 'Kunci Teks'}</button>
            <button type="button" class="btn btn--primary btn--sm" id="ed-save-btn">Simpan</button>
          </div>
        </div>

        <div class="card">
          <div class="grid grid--2" style="gap:0.65rem;">
            <div class="field">
              <label class="field__label" for="ed-title">Judul Qasidah</label>
              <input class="input" id="ed-title" value="${escapeHtml(doc.title)}" ${doc.locked ? 'readonly' : ''} />
            </div>
            <div class="row">
              <div class="field" style="flex:1;min-width:110px;">
                <label class="field__label" for="ed-category">Kategori</label>
                <select class="select" id="ed-category">
                  ${['Umum', 'Maulid', 'Shalawat', 'Qasidah', 'Transkripsi OCR', 'Kelompok', 'Uji Simulasi']
                    .map((c) => `<option value="${escapeHtml(c)}" ${doc.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field" style="flex:1;min-width:110px;">
                <label class="field__label" for="ed-workspace">Ruang Kerja</label>
                <select class="select" id="ed-workspace">
                  <option value="personal" ${doc.workspace === WORKSPACES.PERSONAL ? 'selected' : ''}>Pribadi</option>
                  <option value="group" ${doc.workspace === WORKSPACES.GROUP ? 'selected' : ''}>Kelompok</option>
                </select>
              </div>
              <div class="field" style="flex:1;min-width:120px;">
                <label class="field__label" for="ed-tags">Tag (pisah koma)</label>
                <input class="input" id="ed-tags" value="${escapeHtml((doc.tags || []).join(', '))}" />
              </div>
            </div>
          </div>
        </div>

        <div class="tabs">
          <button type="button" class="tab ${activeTab === 'write' ? 'tab--active' : ''}" data-ed-tab="write">Menulis</button>
          <button type="button" class="tab ${activeTab === 'preview' ? 'tab--active' : ''}" data-ed-tab="preview">Pratinjau</button>
          <button type="button" class="tab ${activeTab === 'revisions' ? 'tab--active' : ''}" data-ed-tab="revisions">Riwayat Revisi</button>
          <button type="button" class="tab ${activeTab === 'pdf' ? 'tab--active' : ''}" data-ed-tab="pdf">Ekspor PDF Teks</button>
        </div>

        ${
          activeTab === 'write'
            ? `
              <div class="editor-toolbar">
                <div class="field" style="min-width:130px;">
                  <label class="field__label" for="ed-kb-mode">Mode Keyboard</label>
                  <select class="select" id="ed-kb-mode">
                    <option value="standard" ${keyboardMode === 'standard' ? 'selected' : ''}>Standard (LTR)</option>
                    <option value="regular" ${keyboardMode === 'regular' ? 'selected' : ''}>Regular (RTL)</option>
                    <option value="arabic" ${keyboardMode === 'arabic' ? 'selected' : ''}>Arabic (RTL + Harakat)</option>
                    <option value="virtual" ${keyboardMode === 'virtual' ? 'selected' : ''}>Virtual Keyboard</option>
                  </select>
                </div>
                <div class="field" style="min-width:155px;">
                  <label class="field__label" for="ed-font">Font Arab (Khat)</label>
                  <select class="select" id="ed-font">
                    ${fonts.map((f) => `<option value="${escapeHtml(f.id)}" ${fontId === f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="field" style="width:92px;">
                  <label class="field__label" for="ed-font-size">Ukuran (px)</label>
                  <input class="input" type="number" id="ed-font-size" min="14" max="72" value="${fontSize}" />
                </div>
                <div class="field" style="width:92px;">
                  <label class="field__label" for="ed-line-height">Spasi Baris</label>
                  <input class="input" type="number" id="ed-line-height" min="1.2" max="3.5" step="0.1" value="${lineHeight}" />
                </div>
                <div class="field" style="min-width:110px;">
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

              ${
                keyboardMode === 'arabic'
                  ? `
                    <div class="harakat-bar" aria-label="Toolbar Harakat dan Tanda Baca Arab">
                      ${harakatButtons}
                      ${punctButtons}
                    </div>
                  `
                  : ''
              }

              <textarea
                id="ed-textarea"
                class="arabic-editor-area ${keyboardMode === 'virtual' ? 'arabic-editor-area--compact' : ''}"
                dir="${keyboardMode === 'standard' ? 'ltr' : 'rtl'}"
                lang="${keyboardMode === 'standard' ? 'id' : 'ar'}"
                inputmode="${keyboardMode === 'virtual' ? 'none' : 'text'}"
                placeholder="اكتب القصيدة هنا..."
                ${doc.locked ? 'readonly' : ''}
                style="font-family:${cssFont};font-size:${fontSize}px;line-height:${lineHeight};text-align:${textAlign};"
              >${escapeHtml(doc.content || '')}</textarea>

              <div class="row row--between" style="font-size:0.78rem;color:var(--color-text-muted);margin-top:-0.35rem;">
                <span id="ed-stats"></span>
                <span id="ed-unicode-warn" style="color:var(--color-accent);display:none;"></span>
              </div>

              ${
                keyboardMode === 'virtual'
                  ? `
                    <div class="vkb-dock" aria-label="Keyboard Virtual Arab dan Harakat">
                      <div class="harakat-bar harakat-bar--compact" aria-label="Toolbar Harakat dan Tanda Baca Arab">
                        ${harakatButtons}
                        ${punctButtons}
                      </div>
                      <div class="vkb">
                        ${renderVkbKeysHtml()}
                      </div>
                    </div>
                  `
                  : ''
              }
            `
            : ''
        }

        ${
          activeTab === 'preview'
            ? `
              <div class="card">
                <h2 style="text-align:center;margin-bottom:1rem;font-family:${cssFont};font-size:${fontSize + 4}px;" dir="rtl">${escapeHtml(doc.title)}</h2>
                <div id="ed-preview" class="arabic-preview" style="font-family:${cssFont};font-size:${fontSize}px;line-height:${lineHeight};text-align:${textAlign};">${escapeHtml(doc.content || '')}</div>
              </div>
            `
            : ''
        }

        ${
          activeTab === 'revisions'
            ? `
              <div class="doc-list">
                ${
                  revisions.length
                    ? revisions
                        .map(
                          (r) => `
                            <article class="doc-card">
                              <div class="row row--between">
                                <strong>v${r.version} &middot; ${escapeHtml(r.note)}</strong>
                                <div class="row" style="gap:0.35rem;">
                                  ${r.conflict ? `<span class="badge badge--danger">Konflik Tersimpan</span>` : ''}
                                  <span class="badge badge--neutral">${escapeHtml(r.source)}</span>
                                </div>
                              </div>
                              <div class="doc-card__meta">${escapeHtml(formatTanggalID(r.createdAt))} &middot; Oleh: ${escapeHtml(r.authorId)}</div>
                              <div class="doc-card__preview" lang="ar">${escapeHtml((r.content || '').slice(0, 240))}</div>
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
            `
            : ''
        }

        ${
          activeTab === 'pdf'
            ? `
              <div class="card">
                <h2 class="section-title" style="font-size:1rem;margin-bottom:0.4rem;">Ekspor Arabic Text PDF (Selectable &amp; Searchable)</h2>
                <p class="section-desc" style="margin-bottom:0.9rem;">Menggunakan mesin shaping RTL browser agar teks Arab &amp; harakat tetap utuh, dapat diseleksi, dan dapat dicari.</p>
                <div class="grid grid--2" style="gap:0.65rem;margin-bottom:0.9rem;">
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
                <button type="button" class="btn btn--primary" id="ed-export-pdf-btn">Buka Pratinjau &amp; Cetak PDF</button>
              </div>
            `
            : ''
        }
      </section>
    `;

    // Bind tab switching
    container.querySelectorAll('[data-ed-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const area = container.querySelector('#ed-textarea');
        if (area) doc.content = area.value;
        const titleEl = container.querySelector('#ed-title');
        if (titleEl) doc.title = titleEl.value;
        activeTab = btn.dataset.edTab;
        render();
      });
    });

    container.querySelector('#ed-save-btn')?.addEventListener('click', () => {
      doSave('Simpan manual', 'manual', true);
    });

    container.querySelector('#ed-lock')?.addEventListener('click', async () => {
      const nextLocked = !doc.locked;
      const res = await saveDocument(
        doc.id,
        { locked: nextLocked, status: nextLocked ? DOC_STATUS.LOCKED : DOC_STATUS.DRAFT },
        { note: nextLocked ? 'Dokumen dikunci' : 'Kunci dokumen dibuka', source: 'unlock', skipRevisionIfUnchanged: false }
      );
      doc = res.document;
      showToast(nextLocked ? 'Teks dikunci.' : 'Kunci teks dibuka.', 'info');
      render();
    });

    container.querySelector('#ed-undo')?.addEventListener('click', () => {
      const area = container.querySelector('#ed-textarea');
      if (!area || undoStack.length <= 1) return;
      redoStack.push(undoStack.pop());
      area.value = undoStack[undoStack.length - 1];
      doc.content = area.value;
      updateStats();
      scheduleAutosave();
    });

    container.querySelector('#ed-redo')?.addEventListener('click', () => {
      const area = container.querySelector('#ed-textarea');
      if (!area || redoStack.length === 0) return;
      const next = redoStack.pop();
      undoStack.push(next);
      area.value = next;
      doc.content = next;
      updateStats();
      scheduleAutosave();
    });

    const area = container.querySelector('#ed-textarea');
    if (area) {
      area.addEventListener('input', () => {
        pushUndo(area.value);
        doc.content = area.value;
        updateStats();
        scheduleAutosave();
      });
      updateStats();
    }

    container.querySelector('#ed-title')?.addEventListener('input', scheduleAutosave);
    container.querySelector('#ed-kb-mode')?.addEventListener('change', (e) => {
      keyboardMode = e.target.value;
      if (area) doc.content = area.value;
      render();
    });
    container.querySelector('#ed-font')?.addEventListener('change', (e) => {
      fontId = e.target.value;
      applyTextareaStyle();
    });
    container.querySelector('#ed-font-size')?.addEventListener('input', (e) => {
      fontSize = Math.max(14, Math.min(72, Number(e.target.value) || 28));
      applyTextareaStyle();
    });
    container.querySelector('#ed-line-height')?.addEventListener('input', (e) => {
      lineHeight = Math.max(1.2, Math.min(3.5, Number(e.target.value) || 2.1));
      applyTextareaStyle();
    });
    container.querySelector('#ed-align')?.addEventListener('change', (e) => {
      textAlign = e.target.value;
      applyTextareaStyle();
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
        showToast(`Font "${uploaded.name}" berhasil dimuat & disimpan lokal.`, 'success');
        render();
      } catch (err) {
        showToast(err?.message || 'Gagal memuat font kustom.', 'error');
      }
    });

    container.querySelectorAll('[data-insert]').forEach((btn) => {
      btn.addEventListener('click', () => handleInsert(btn.dataset.insert));
    });
    container.querySelector('#vkb-enter')?.addEventListener('click', () => handleInsert('\n'));
    container.querySelector('#vkb-backspace')?.addEventListener('click', handleBackspace);
    container.querySelector('#vkb-shift')?.addEventListener('click', () => {
      if (area) doc.content = area.value;
      vkbShift = !vkbShift;
      render();
    });
    container.querySelector('#vkb-layout-toggle')?.addEventListener('click', () => {
      if (area) doc.content = area.value;
      vkbLayout = vkbLayout === 'qwerty' ? 'arabic101' : 'qwerty';
      vkbShift = false;
      render();
    });

    container.querySelectorAll('[data-restore-rev]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await restoreRevision(doc.id, btn.dataset.restoreRev);
        doc = res.document;
        showToast(`Revisi dipulihkan sebagai versi baru v${doc.version}.`, 'success');
        activeTab = 'write';
        render();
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
        showToast('Pratinjau PDF terbuka. Pilih "Save as PDF".', 'success');
      } catch (err) {
        showToast(err?.message || 'Gagal membuka pratinjau PDF.', 'error');
      }
    });
  }

  await render();
}
