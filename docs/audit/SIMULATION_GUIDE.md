# Panduan Simulasi & Pengujian — QASIDAH STUDIO

## 1. Menjalankan Aplikasi
- **Mode Pengembangan**: `npm run dev` (`http://localhost:5173`)
- **Build Produksi**: `npm run build`
- **Production Preview (dengan Service Worker aktif)**: `npm run preview` (`http://localhost:4173`)
- **Unit Tests**: `npm test`

## 2. Memuat Data Simulasi (Terpisah dari Data Asli)
1. Buka halaman **Beranda**.
2. Klik tombol **Muat Data Simulasi**.
3. Sistem akan membuat 2 dokumen uji bertanda **`[SIMULASI]`** (bukan teks qasidah asli) dan 1 gambar manuskrip simulasi agar seluruh alur dapat dicoba tanpa mencampur data pengguna.

## 3. Skenario Pengujian Utama
- **Arabic Editor & Harakat**: Buka menu **Editor**, pilih mode `Arabic` atau `Virtual Keyboard`, klik posisi tengah kata Arab, lalu tekan tombol harakat (mis. Fathah/Shaddah/Kasrah). Pastikan harakat masuk tepat di posisi kursor.
- **Font Kustom**: Klik **+ Font Kustom** dan pilih file `.ttf`, `.otf`, atau `.woff2`. Pastikan teks Arab tidak berubah saat font berganti.
- **Manuskrip & Immutability**: Buka menu **Manuskrip**, pilih gambar simulasi, ubah slider *Putar/Deskew/Kontras/Grayscale*, klik **Terapkan Pratinjau**, lalu **Simpan sebagai Turunan Baru**. Pastikan gambar asli tetap utuh berbadge **Asli**.
- **OCR Hybrid**: Di tab **OCR Hybrid**, klik **Buat Draf Transkripsi Lokal**, ketik contoh teks dengan penanda `[?]`, simpan koreksi, lalu uji tombol **Setujui Manusia & Simpan ke Dokumen**.
- **PDF Ganda**: Uji tab **Ekspor PDF Teks** di Editor (selectable RTL Arabic PDF) dan tab **PDF Manuskrip** di Manuskrip (pilih sumber Asli atau Turunan).
- **Offline Mode**: Muat `http://localhost:4173/` saat online, buka Chrome DevTools → `Network` → aktifkan **Offline**, lalu reload halaman. Aplikasi harus tetap terbuka, chip header berubah menjadi **Offline**, dan penyimpanan IndexedDB tetap berjalan.
- **Backup & Restore**: Buka menu **Setelan** → klik **Ekspor Backup JSON**. Pilih kembali file tersebut untuk melihat validasi checksum SHA-256 & pratinjau, lalu uji mode **Pulihkan (Gabung Aman)**.

## 4. Reset Database Khusus Simulasi
Di menu **Setelan** → klik **Reset Database (Khusus Simulasi)** untuk membersihkan IndexedDB setelah pengujian selesai.

## 5. Cara Melaporkan Bug
1. Buka menu **Setelan** → periksa bagian **Log Error & Diagnostik**.
2. Catat langkah reproduksi, halaman/menu tempat bug muncul, pesan log error, dan perangkat/browser yang digunakan.
