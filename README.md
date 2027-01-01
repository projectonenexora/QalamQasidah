# QASIDAH STUDIO

Aplikasi **QASIDAH STUDIO** dengan pendekatan **Progressive Web App (PWA) Android-first**, **offline-first**, ringan, dan modular berbasis **HTML5, CSS3, JavaScript ES Modules, dan Vite**.

## Arah & Ketentuan Utama (DEC-15)

- **Target utama**: Penggunaan pribadi dan kelompok kecil (bukan produk komersial).
- **Platform prioritas**: PWA di browser Android (Chrome / Edge / browser berbasis Chromium).
- **Platform sekunder**: Web desktop.
- **Bahasa antarmuka**: Bahasa Indonesia.
- **Arsitektur**: Modular, ringan, tanpa framework besar.
- **Penyimpanan**: Lokal di perangkat menggunakan **IndexedDB** (belum diimplementasikan pada tahap ini).
- **Backend / Cloud**: Tidak digunakan pada tahap awal.
- **Keputusan tetap berlaku**: Gate 1, Gate 2, DEC-12, DEC-13, dan DEC-15.

## Struktur Folder

```text
QASIDAH-STUDIO/
├── docs/
│   ├── governance/       # Tata kelola proyek dan keputusan (DEC)
│   ├── architecture/     # Dokumen arsitektur sistem
│   ├── specifications/   # Spesifikasi fitur dan modul
│   └── audit/            # Laporan audit dan verifikasi
├── src/
│   ├── app/              # Inisialisasi aplikasi dan navigasi
│   ├── components/       # Komponen antarmuka yang dapat digunakan ulang
│   ├── modules/
│   │   └── arabic-editor/
│   │       ├── engine/       # Kerangka mesin editor (belum diimplementasikan)
│   │       ├── keyboard/     # Kerangka papan ketik Arab (belum diimplementasikan)
│   │       ├── typography/   # Kerangka tipografi Arab (belum diimplementasikan)
│   │       ├── workspace/    # Kerangka ruang kerja (belum diimplementasikan)
│   │       └── storage/      # Kerangka penyimpanan modul (belum diimplementasikan)
│   ├── services/         # Layanan inti (fondasi cek ketersediaan IndexedDB)
│   ├── styles/           # Gaya CSS modular dan tema antarmuka
│   └── utils/            # Utilitas umum
├── public/
│   ├── fonts/            # Aset font lokal (offline-first)
│   └── assets/           # Aset statis aplikasi
├── tests/
│   ├── unit/             # Pengujian unit
│   ├── integration/      # Pengujian integrasi
│   └── acceptance/       # Pengujian penerimaan
├── index.html
├── package.json
└── vite.config.js
```

## Prasyarat

- Node.js `>=20.19.0` atau `>=22.12.0` (terverifikasi pada `v26.15.1`).
- npm `>=10` (terverifikasi pada `11.21.3`).
- Git untuk version control.

## Catatan Versi Build Tool

Proyek ini menggunakan **`vite@7.3.8`** (bukan `vite@8.x`). Pada pengujian awal di lingkungan Windows dengan Node.js `v26.15.1`, `vite@8.4.6` gagal saat build karena native binding `@rolldown/binding-win32-x64-msvc` tidak terpasang otomatis oleh npm. `vite@7.3.8` dipilih karena stabil, ringan, kompatibel penuh dengan Node.js `v26.15.1`, dan berhasil membangun proyek tanpa error.

## Perintah Menjalankan Proyek

1. **Instalasi dependency**:
   ```bash
   npm install
   ```

2. **Menjalankan server pengembangan (Web)**:
   ```bash
   npm run dev
   ```

3. **Build produksi**:
   ```bash
   npm run build
   ```

4. **Pratinjau hasil build**:
   ```bash
   npm run preview
   ```

> Catatan: Pada Windows PowerShell dengan *Execution Policy* yang membatasi skrip `.ps1`, gunakan `npm.cmd` dan `npx.cmd` sebagai pengganti `npm` dan `npx`.

## Instalasi PWA di Browser Android

Setelah tahap **PWA-2** (Web App Manifest, ikon installable, dan Service Worker) selesai diimplementasikan dan aplikasi disajikan melalui `HTTPS` (atau `localhost`):

1. Buka alamat aplikasi menggunakan **Google Chrome** di perangkat Android.
2. Ketuk menu titik tiga (`⋮`) di pojok kanan atas.
3. Pilih **Instal aplikasi** (*Install app*) atau **Tambahkan ke layar utama** (*Add to Home screen*).
4. Konfirmasi pemasangan. Ikon **QASIDAH STUDIO** akan muncul di layar utama dan terbuka dalam mode aplikasi (*standalone*).

## Status Tahap Saat Ini

Proyek berada pada tahap **PWA-1 — Project Cleanup** di branch `feature/pwa-transition` (di atas baseline commit `c9cfeaf`).
- Ketergantungan Android Native (**Capacitor**) telah dibersihkan.
- Dukungan API `IndexedDB` terdeteksi di browser, namun **database aplikasi belum diimplementasikan**.
- **Web App Manifest** dan **Service Worker** akan ditambahkan pada tahap **PWA-2** setelah persetujuan owner.
- Implementasi fitur **Arabic Editor** belum dimulai dan menunggu peninjauan owner.
