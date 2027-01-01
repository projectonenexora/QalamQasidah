# QASIDAH STUDIO

Inisialisasi proyek **QASIDAH STUDIO** (Greenfield Project) dengan pendekatan **offline-first**, arsitektur modular berbasis **HTML5, CSS3, JavaScript ES Modules, Vite**, dan kesiapan **Capacitor Android**.

## Ketentuan Utama

- **Platform prioritas**: Android (melalui Capacitor).
- **Platform sekunder**: Web browser.
- **Bahasa antarmuka**: Bahasa Indonesia.
- **Arsitektur**: Modular dan mudah dikembangkan.
- **Penyimpanan**: Lokal di perangkat menggunakan IndexedDB (offline-first).
- **Backend / Cloud**: Tidak digunakan pada tahap awal.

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
│   ├── services/         # Layanan inti (mis. fondasi IndexedDB)
│   ├── styles/           # Gaya CSS modular dan tema antarmuka
│   └── utils/            # Utilitas umum
├── public/
│   ├── fonts/            # Aset font lokal (offline-first)
│   └── assets/           # Aset statis aplikasi
├── tests/
│   ├── unit/             # Pengujian unit
│   ├── integration/      # Pengujian integrasi
│   └── acceptance/       # Pengujian penerimaan
├── capacitor.config.json
├── index.html
├── package.json
└── vite.config.js
```

## Prasyarat

- Node.js `>=24.0.0` (terverifikasi pada `v26.15.1`).
- npm `>=10` (terverifikasi pada `11.21.3`).
- Git untuk version control.

### Persiapan Lingkungan Android (Belum Terpasang di Mesin Saat Ini)

Platform Android (`android/`) **belum ditambahkan** pada proyek ini. Sebelum menjalankan `npm run cap:add`, siapkan komponen berikut agar sesuai dengan kebutuhan **Capacitor 9.2.1**:

- **JDK 21 LTS** (`sourceCompatibility` & `targetCompatibility` = `JavaVersion.VERSION_21`).
- **Android Studio** (versi terbaru yang mendukung API 37).
- **Android SDK**:
  - `compileSdk`: **37**
  - `minSdkVersion`: **26** (Android 8.0)
- **Environment variables Windows**:
  - `JAVA_HOME` mengarah ke folder instalasi JDK 21 LTS.
  - `ANDROID_HOME` (atau `ANDROID_SDK_ROOT`) mengarah ke lokasi Android SDK (umumnya `%LOCALAPPDATA%\Android\Sdk`).
  - Tambahkan `%JAVA_HOME%\bin` dan `%ANDROID_HOME%\platform-tools` ke `PATH`.

## Catatan Versi Build Tool

Proyek ini menggunakan **`vite@7.3.8`** (bukan `vite@8.x`). Pada pengujian awal di lingkungan Windows dengan Node.js `v26.15.1`, `vite@8.4.6` gagal saat build karena native binding `@rolldown/binding-win32-x64-msvc` tidak terpasang otomatis oleh npm. `vite@7.3.8` dipilih karena stabil, kompatibel penuh dengan Node.js `v26.15.1`, dan berhasil membangun proyek tanpa error.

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

5. **Integrasi Android dengan Capacitor** (hanya setelah JDK 21, Android Studio, dan Android SDK siap):
   ```bash
   npm run cap:add    # Menambahkan folder platform android/
   npm run build      # Membangun aset web ke dist/
   npm run cap:sync   # Menyinkronkan dist/ ke proyek Android
   npm run cap:open   # Membuka proyek di Android Studio
   ```

> Catatan: Pada Windows PowerShell dengan *Execution Policy* yang membatasi skrip `.ps1`, gunakan `npm.cmd` dan `npx.cmd` sebagai pengganti `npm` dan `npx`.

## Status Tahap Saat Ini

Proyek berada pada tahap **Project Initialization (pasca-remediasi)**. Halaman awal, navigasi responsif, struktur folder modular, konfigurasi Vite (`7.3.8`), konfigurasi Capacitor (`9.2.1`), dan Git telah disiapkan.
- Dukungan API `IndexedDB` terdeteksi di browser, namun **database aplikasi belum diimplementasikan**.
- Platform **Android** belum ditambahkan hingga lingkungan Android lokal siap.
- Implementasi fitur **Arabic Editor** belum dimulai dan menunggu peninjauan owner.
