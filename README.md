# QASIDAH STUDIO

Aplikasi **Progressive Web App (PWA) Android-first**, **offline-first**, ringan, dan modular untuk penulisan, pengelolaan, digitalisasi manuskrip, OCR hybrid, dan dokumentasi qasidah Arab (penggunaan pribadi & kelompok kecil **Hajir Marawis Bondowoso**).

## Fitur Utama
- **PWA Installable & Offline-First**: Web App Manifest, ikon PNG (`192x192` & `512x512`), Service Worker vanilla dengan update terkendali pengguna (`Muat Ulang` / `Nanti`), indikator `Online`/`Offline`.
- **IndexedDB Storage Engine**: 11 object stores terversi (`documents`, `revisions`, `settings`, `metadata`, `manuscripts`, `ocr_results`, `attachments`, `groups`, `group_members`, `sharing_permissions`, `sync_queue`) + pemeriksaan integritas.
- **Backup & Restore JSON (DEC-08)**: Manifest + checksum SHA-256 + validasi + pratinjau + mode gabung aman (default tidak menimpa data asli).
- **Manajemen Dokumen & Ruang Kerja**: Pribadi & Kelompok dengan izin berbagi eksplisit (**DEC-06**), arsip, duplikasi, hapus terkonfirmasi, pencarian Unicode Arab (opsi abaikan harakat khusus pencarian), dan riwayat revisi + perlindungan konflik (**DEC-07**).
- **Hybrid Arabic Editor**: RTL, UTF-8, toolbar harakat & tanda baca tepat di posisi kursor, 4 mode keyboard (`Standard`, `Regular`, `Arabic`, `Virtual`), undo/redo, autosave, preset khat (`Naskh`, `Thuluth`, `Diwani`, `Ruq'ah`, `Kufi`) + unggah font kustom (`TTF`, `OTF`, `WOFF2`), preview, dan kunci teks.
- **Digitalisasi Manuskrip**: Import multi-halaman & kamera; gambar asli *immutable*; enhancement Canvas non-destruktif (crop, rotate, deskew, brightness, contrast, denoise, sharpen, grayscale) disimpan sebagai turunan terpisah.
- **OCR Hybrid (DEC-01, DEC-05)**: Local OCR first, penanda bagian tidak pasti (`[?]`), koreksi manual, wajib persetujuan manusia sebelum disimpan sebagai revisi baru.
- **Ekspor 2 Jenis PDF (DEC-04)**: *Arabic Text PDF* (selectable/searchable RTL) & *Manuscript Image PDF* (memilih sumber Asli atau Turunan secara eksplisit).
- **Pengaturan & UX**: Tema Terang/Gelap, preferensi editor, log error diagnostik, dataset simulasi terpisah, dan navigasi responsif satu tangan untuk Android.

## Perintah Menjalankan
```bash
npm install      # Instalasi dependency (PowerShell: npm.cmd install)
npm test         # Menjalankan unit test suite
npm run dev      # Server pengembangan (http://localhost:5173)
npm run build    # Build produksi ke dist/
npm run preview  # Pratinjau produksi dengan Service Worker (http://localhost:4173)
```

## Dokumentasi Lanjutan
- [Arsitektur Sistem](docs/architecture/SYSTEM.md)
- [Panduan Simulasi & Pengujian](docs/audit/SIMULATION_GUIDE.md)
