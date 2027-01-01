# Arsitektur Sistem — QASIDAH STUDIO

## Ringkasan
QASIDAH STUDIO adalah aplikasi **Android-first Progressive Web App (PWA)** yang bersifat **offline-first**, ringan, modular, dan tanpa backend wajib. Dirancang untuk penggunaan pribadi dan kelompok kecil **Hajir Marawis Bondowoso**.

## Teknologi Inti
- **Build Tool**: Vite `7.3.8` (dengan code splitting & lazy loading otomatis per tampilan)
- **Antarmuka**: HTML5, CSS3 (Light/Dark theme tokens), JavaScript ES Modules
- **Penyimpanan Lokal**: IndexedDB (`qasidah_studio_db`, v1, 11 object stores)
- **Offline Layer**: Web App Manifest + Vanilla Service Worker (`public/sw.js`)
- **Keamanan Integritas**: Checksum SHA-256 via Web Crypto API (`crypto.subtle`)

## Keputusan Proyek yang Dipertahankan
- **DEC-01 & DEC-05**: Hybrid OCR (Local first, Cloud opsional) dengan persetujuan manusia wajib.
- **DEC-02**: Offline-first local persistence + `sync_queue` siap untuk sinkronisasi opsional masa depan.
- **DEC-03 & DEC-06**: Ruang kerja Pribadi & Kelompok terpisah; berbagi membutuhkan persetujuan eksplisit.
- **DEC-04**: Dua jenis ekspor PDF (Arabic Text PDF selectable & Manuscript Image PDF).
- **DEC-07**: Conflict preservation (kedua versi disimpan sebagai revisi, tanpa silent last-write-wins).
- **DEC-08**: Backup & Restore JSON dengan manifest, checksum SHA-256, validasi, dan pratinjau.
- **DEC-09 s.d. DEC-12**: Hybrid Arabic Editor (RTL, harakat toolbar tepat kursor, 4 mode keyboard, font khat & custom font `TTF`/`OTF`/`WOFF2`).
- **DEC-13**: Antarmuka Bahasa Indonesia, konten qasidah Bahasa Arab.
- **DEC-15**: Android-first PWA tanpa fitur komersial.

## 11 Object Stores IndexedDB
1. `documents` — metadata & isi dokumen qasidah
2. `revisions` — seluruh riwayat revisi & konflik (tidak pernah dihapus otomatis)
3. `settings` — preferensi tema, font, keyboard, dan editor
4. `metadata` — informasi versi skema & backup terakhir
5. `manuscripts` — gambar manuskrip asli (`isOriginal: true`, immutable) & turunan (`parentId`)
6. `ocr_results` — hasil OCR terpisah beserta penanda ketidakpastian & status approval
7. `attachments` — font kustom (`TTF`, `OTF`, `WOFF2`) & lampiran lokal
8. `groups` — data kelompok
9. `group_members` — anggota kelompok & peran (`owner`, `editor`, `viewer`)
10. `sharing_permissions` — izin berbagi eksplisit pemilik
11. `sync_queue` — antrean perubahan lokal untuk kesiapan sinkronisasi masa depan
