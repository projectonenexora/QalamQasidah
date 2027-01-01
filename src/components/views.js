/**
 * Tampilan halaman awal QASIDAH STUDIO (Beranda, Modul, Tentang).
 * Tidak memuat data contoh pengguna atau fitur yang belum dispesifikasikan.
 */

import { getStorageStatus, STORAGE_DB_NAME } from '../services/storage.js';
import { escapeHtml } from '../utils/dom.js';

const ARABIC_EDITOR_SLOTS = [
  {
    title: 'Engine',
    path: 'src/modules/arabic-editor/engine/',
    desc: 'Slot kerangka mesin editor teks Arab.',
  },
  {
    title: 'Keyboard',
    path: 'src/modules/arabic-editor/keyboard/',
    desc: 'Slot kerangka papan ketik Arab.',
  },
  {
    title: 'Typography',
    path: 'src/modules/arabic-editor/typography/',
    desc: 'Slot kerangka pengaturan tipografi dan font lokal.',
  },
  {
    title: 'Workspace',
    path: 'src/modules/arabic-editor/workspace/',
    desc: 'Slot kerangka ruang kerja editor.',
  },
  {
    title: 'Storage',
    path: 'src/modules/arabic-editor/storage/',
    desc: 'Slot kerangka integrasi penyimpanan lokal IndexedDB.',
  },
];

export function renderBerandaView() {
  const storage = getStorageStatus();

  return `
    <section class="view" aria-labelledby="beranda-title">
      <div class="hero">
        <p class="hero__eyebrow">Inisialisasi Proyek &middot; v0.1.0</p>
        <h1 id="beranda-title" class="hero__title">QASIDAH STUDIO</h1>
        <p class="hero__subtitle">
          Fondasi aplikasi Progressive Web App (PWA) offline-first dengan arsitektur modular
          untuk Android sebagai prioritas utama dan Web sebagai platform sekunder.
        </p>
        <div class="hero__actions">
          <a href="#/modul" class="btn btn--light">Lihat Struktur Modul</a>
          <a href="#/tentang" class="btn btn--ghost-light">Detail Proyek</a>
        </div>
      </div>

      <div class="notice" role="status">
        <p class="notice__title">Tahap Saat Ini: Project Initialization</p>
        <p class="notice__body">
          Halaman awal, navigasi responsif, konfigurasi Vite, dan struktur folder modular telah
          disiapkan dengan arah PWA Android-first (DEC-15). Implementasi fitur PWA lanjutan,
          database IndexedDB, dan Arabic Editor belum dimulai hingga tahap ini selesai diperiksa.
        </p>
      </div>

      <div class="section-header">
        <h2 class="section-title">Ringkasan Fondasi</h2>
        <p class="section-desc">Ketentuan teknis utama yang diterapkan pada inisialisasi awal.</p>
      </div>

      <div class="grid grid--4">
        <article class="card">
          <p class="card__label">Platform Prioritas</p>
          <p class="card__value">PWA Android-First</p>
          <p class="card__note">Dirancang untuk dipasang melalui browser Android. Web desktop sebagai platform sekunder.</p>
        </article>
        <article class="card">
          <p class="card__label">Mode Operasi</p>
          <p class="card__value">Offline-First</p>
          <p class="card__note">Tanpa backend atau layanan cloud pada tahap awal.</p>
        </article>
        <article class="card">
          <p class="card__label">Penyimpanan Lokal</p>
          <p class="card__value">${storage.supported ? 'API Tersedia' : 'Tidak Tersedia'}</p>
          <p class="card__note">${escapeHtml(storage.label)}.</p>
        </article>
        <article class="card">
          <p class="card__label">Bahasa Antarmuka</p>
          <p class="card__value">Bahasa Indonesia</p>
          <p class="card__note">Seluruh label navigasi dan dokumentasi awal berbahasa Indonesia.</p>
        </article>
      </div>
    </section>
  `;
}

export function renderModulView() {
  const items = ARABIC_EDITOR_SLOTS.map(
    (slot) => `
      <li class="module-item">
        <div>
          <h3 class="module-item__title">${escapeHtml(slot.title)}</h3>
          <p class="module-item__path">${escapeHtml(slot.path)}</p>
          <p class="module-item__desc">${escapeHtml(slot.desc)}</p>
        </div>
        <span class="badge badge--pending">Kerangka Awal</span>
      </li>
    `
  ).join('');

  return `
    <section class="view" aria-labelledby="modul-title">
      <div class="section-header">
        <h1 id="modul-title" class="section-title">Struktur Modul</h1>
        <p class="section-desc">
          Direktori modul telah disiapkan sesuai spesifikasi awal. Belum ada fitur editor
          maupun data pengguna yang diimplementasikan.
        </p>
      </div>

      <div class="card">
        <div class="info-list">
          <div class="info-row">
            <span class="info-row__key">Modul Utama</span>
            <span class="info-row__val">arabic-editor</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Lokasi Direktori</span>
            <span class="info-row__val" style="font-family: var(--font-mono); font-size: 0.82rem;">src/modules/arabic-editor/</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Status Implementasi</span>
            <span class="badge badge--pending">Menunggu Persetujuan Tahap Berikutnya</span>
          </div>
        </div>
      </div>

      <ul class="module-list">
        ${items}
      </ul>
    </section>
  `;
}

export function renderTentangView() {
  const storage = getStorageStatus();

  return `
    <section class="view" aria-labelledby="tentang-title">
      <div class="section-header">
        <h1 id="tentang-title" class="section-title">Tentang Proyek</h1>
        <p class="section-desc">Informasi konfigurasi dasar dan teknologi yang digunakan.</p>
      </div>

      <div class="card">
        <div class="info-list">
          <div class="info-row">
            <span class="info-row__key">Nama Proyek</span>
            <span class="info-row__val">QASIDAH STUDIO</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Versi Awal</span>
            <span class="info-row__val">0.1.0 (Greenfield)</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Teknologi Inti</span>
            <span class="info-row__val">HTML5, CSS3, JavaScript ES Modules</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Build Tool</span>
            <span class="info-row__val">Vite</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Target Aplikasi</span>
            <span class="info-row__val">Progressive Web App (PWA) — Android-First</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Status IndexedDB</span>
            <span class="badge badge--pending">${escapeHtml(storage.label)}</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Nama Basis Data Lokal</span>
            <span class="info-row__val" style="font-family: var(--font-mono); font-size: 0.84rem;">${escapeHtml(STORAGE_DB_NAME)}</span>
          </div>
          <div class="info-row">
            <span class="info-row__key">Backend / Cloud</span>
            <span class="info-row__val">Tidak digunakan pada tahap awal</span>
          </div>
        </div>
      </div>

      <div class="grid grid--2">
        <article class="card">
          <p class="card__label">Dokumentasi</p>
          <p class="card__value">docs/</p>
          <p class="card__note">Tersedia folder governance, architecture, specifications, dan audit.</p>
        </article>
        <article class="card">
          <p class="card__label">Pengujian</p>
          <p class="card__value">tests/</p>
          <p class="card__note">Tersedia folder unit, integration, dan acceptance untuk tahap berikutnya.</p>
        </article>
      </div>
    </section>
  `;
}

export function renderView(route) {
  switch (route) {
    case 'modul':
      return renderModulView();
    case 'tentang':
      return renderTentangView();
    case 'beranda':
    default:
      return renderBerandaView();
  }
}
