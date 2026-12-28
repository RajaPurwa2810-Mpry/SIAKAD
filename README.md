# SIAKAD Tim 0.3.0 · Dashboard Yayasan

**Status MVP per 28 Desember 2026** — Siap untuk demo lokal dan pemeriksaan tim dengan data fiktif. Aplikasi utama memakai React, Node.js dan MariaDB. Satu sekolah terhubung ke data operasional. Empat sekolah tersedia untuk simulasi.

> [!WARNING]
> **Jangan jalankan `npm run test:db` pada database kerja atau bersama.** Saat pengujian diulang, dua catatan pergantian mode Yayasan yang sudah ada ikut terhapus meski 8 tes lulus. Untuk sekadar melihat tampilan, gunakan [pratinjau tanpa database](#pratinjau-yayasan). Untuk menguji MariaDB, siapkan [database uji terpisah](#aplikasi-utama-dengan-mariadb). Folder baru tetap bisa terhubung ke database lama.

## Perubahan di cabang wiframe

- **Dashboard** menampilkan peringatan lebih dulu, disusul empat angka ringkasan dan satu grafik pilihan. Tombol peringatan membuka bagian terkait dengan sekolah dan periode yang sesuai.
- **Akademik** menjelaskan indikator sesuai tab aktif. Peringatan kehadiran menyebut bulan pembanding. Peringatan SPP membedakan jumlah siswa dan total rupiah.
- **Keuangan** tetap menampilkan pemasukan yang tercatat. Tanpa rekap kas atau tagihan, angka yang belum diketahui tampil sebagai belum tersedia di layar dan ekspor. Selisih kas nol pada laporan lengkap berarti seimbang.
- **Bantuan dan Pengaturan** menyediakan pencarian panduan, penjelasan istilah, ukuran teks, dan pilihan sumber data jika diizinkan server.
- **Database** tetap memakai [empat migrasi 001–004](db/migrations/). Perubahan ada di pembacaan data, perhitungan dan ekspor. Tidak perlu membuat ulang database kerja untuk pembaruan tampilan.

## Daftar pemeriksaan tim

| Prioritas | Yang perlu dicek | Kapan bisa dicentang |
| --- | --- | --- |
| 1 · Bug terkonfirmasi | [Pembersihan log tes](tests/mariadb.integration.js) pada blok `finally` pengujian dua mode | Dua riwayat perubahan mode yang dibuat sebelum tes tetap ada sesudah tes. Hanya catatan milik tes yang dibersihkan. |
| 2 · Database | [Pemetaan sekolah](db/yayasan/sumber-mariadb.js) masih mengarahkan data inti ke satu unit | Dua sekolah sejenjang memiliki ID berbeda. Perubahan di sekolah A tidak ikut mengubah angka sekolah B di dashboard, API atau Excel. |
| 3 · Angka laporan | [Perhitungan kas dan SPP](db/yayasan/hitung.js) dan [ekspor](db/yayasan/xlsx.js) | Pada data awal mode Asli, November 2026 menunjukkan pemasukan Rp250.000. Pengeluaran, saldo akhir dan tunggakan belum tersedia. Cocokkan dengan Excel. |
| 4 · Hak akses | Pemilih tujuh peran masih berupa demo | Sebelum memakai data nyata, pastikan server memeriksa identitas dan membatasi akses tiap akun ke sekolah atau yayasan yang berhak dilihatnya. |
| 5 · Perangkat tim | Windows, XAMPP, Docker, HP fisik dan Excel desktop | Jalankan cara instalasi yang dipakai tim, buka ulang server, periksa tombol peringatan di HP, lalu buka hasil unduhan dan pratinjau cetak. |

Jika menemukan masalah, catat mode data, sekolah, periode, langkah pemicu, hasil yang diharapkan dan hasil aktual. Gunakan angka fiktif saat melampirkan bukti. [Rincian skenario dan angka acuan](docs/REVIEW-MVP.md) tersedia untuk peninjau.

## Hasil uji terakhir

| Pemeriksaan | Hasil |
| --- | --- |
| Instalasi bersih di Linux dengan Node.js 24 dan MariaDB 11.8.9 | Pratinjau port 3100 dan aplikasi utama port 3000 terbuka di Chromium. Setup interaktif, empat migrasi dan mulai ulang server berhasil. |
| `npm test` tanpa database | 24/24 lulus. |
| `npm run test:db` pada database khusus uji | 8/8 lulus, termasuk pemuatan dashboard 7 peran. Tes belum melindungi riwayat pergantian mode yang sudah ada. |
| Browser dan laporan | Filter, tiga tombol peringatan, empat pilihan grafik, bantuan, pengaturan, Excel dan cetak PDF diuji. Lebar layar yang diperiksa 360, 390, 1024 dan 1366 piksel. |

Pengujian ini belum mencakup semua tindakan tiap peran, data milik tim atau kesiapan produksi.

## Cara menjalankan

Ekstrak ZIP ke folder baru. Buka terminal di folder yang berisi `package.json`. Untuk perintah npm, gunakan [Node.js 24](https://nodejs.org/en/download). Di PowerShell gunakan `npm.cmd` jika `npm.ps1` dibatasi. Jalankan satu pilihan di bawah. Jangan membuka `index.html` secara langsung.

### Pratinjau Yayasan

Pilih ini untuk memeriksa antarmuka dengan data JSON. Tidak perlu MariaDB atau berkas `.env`.

```bash
npm ci
npm run build:yayasan
npm run preview:yayasan
```

Buka [pratinjau lokal](http://127.0.0.1:3100). Pilih **Semua sekolah → 2026/2027 → Desember 2026**. Harus muncul 3 sekolah perlu perhatian, 2.486 siswa dan 168 guru. Tekan **Lihat arus kas** pada SMP Nusantara. Defisit Rp5 juta menurunkan saldo dari Rp87 juta menjadi Rp82 juta. Kembali ke dashboard dan uji **Lihat kehadiran** dan **Lihat SPP**.

Jika port 3100 dipakai, jalankan `set "YAYASAN_PORT=3105"` di CMD atau `$env:YAYASAN_PORT="3105"` di PowerShell, lalu ulangi `npm run preview:yayasan`. Buka [port 3105](http://127.0.0.1:3105). Tekan Ctrl+C untuk berhenti.

<img src="docs/img/yayasan-desktop.png" alt="Dashboard Yayasan dengan tiga peringatan pada data simulasi Desember 2026" width="840">

<details>
<summary>Lihat tampilan HP 390 × 844</summary>

<img src="docs/img/yayasan-hp.png" alt="Peringatan prioritas dan tombol Lihat arus kas di HP" width="320">

</details>

### Aplikasi utama dengan MariaDB

Gunakan [MariaDB Server](https://mariadb.org/download/) yang sudah menyala. Jika memakai XAMPP, pastikan layanan MySQL menjalankan MariaDB. Apache tidak diperlukan.

1. Untuk uji baru, gunakan folder tanpa `.env` dan tanpa berkas impor di `transfer/`. Jangan salin `.env` dari laptop lain. Jika ingin membawa data lama, baca [panduan cadangan dan pemindahan](docs/PINDAH.md) lebih dahulu.
2. Pilih nama database yang **belum dipakai**. Contoh di bawah memakai `siakad_uji_tim01`. Ganti bila nama itu sudah ada. Tanpa pengaturan ini, setup memakai `siakad_pkl`. Setup dan server dapat menjalankan migrasi otomatis pada database yang dituju.
3. Jalankan perintah sesuai terminal di bawah. Saat setup meminta port dan akun pengelola MariaDB lokal, isi sesuai instalasi. Sandi tidak tampil saat diketik. Setup membuat akun aplikasi, menyimpan konfigurasi di `.env` dan mengisi data contoh. Jika akun pengelola tidak dapat membuat akun baru, gunakan [cara manual](docs/PINDAH.md).
4. Pada hasil `db:check`, pastikan kolom `basis_data` menunjukkan nama database uji. Data awal memuat 187 siswa, 6 kelas, 1 sekolah operasional dan 4 sekolah simulasi.

**Windows CMD**

```bat
set "DB_NAME=siakad_uji_tim01"
npm ci
npm run setup
npm run db:check
```

**PowerShell, Linux atau macOS** — Di PowerShell tetapkan `$env:DB_NAME="siakad_uji_tim01"`. Di Linux atau macOS gunakan `export DB_NAME=siakad_uji_tim01`. Lanjutkan di terminal yang sama.

```bash
npm ci
npm run setup
npm run db:check
```

Jika pemeriksaan sesuai, jalankan **`npm start`**. Buka [aplikasi utama](http://127.0.0.1:3000) dan [status koneksi](http://127.0.0.1:3000/api/status). Status yang diharapkan adalah `ok` bernilai `true` dan `database` bernilai `MariaDB`. Pilih **Ganti akun demo → Yayasan → Pengaturan**. Mode **Data Asli** membaca tabel operasional yang mula-mula berisi contoh. **Data Dummy** memakai tabel simulasi terpisah. Pergantian mode berlaku bagi pengguna database yang sama dan dapat dikunci dengan `SIAKAD_YAYASAN_KUNCI_ASLI=1`.

Tekan Ctrl+C untuk berhenti. Pada sesi berikutnya cukup jalankan `npm start` atau buka **Mulai.bat** di Windows setelah konfigurasi lokal benar. Jika belum ada `.env`, file tersebut dapat menjalankan setup dengan nama database bawaan. Setelah mengedit JSX, jalankan `npm run build` dan muat ulang browser.

### Alternatif Docker Compose

Panduan ini belum diuji langsung pada peninjauan terakhir. Siapkan Docker Desktop dengan Linux containers. Dari folder proyek, gunakan nama proyek Compose yang belum dipakai agar volume uji terpisah dari volume lama. Contoh berikut memakai `siakad-uji-tim01`.

```bash
docker compose -p siakad-uji-tim01 up -d --build --wait
docker compose -p siakad-uji-tim01 exec web npm run db:check
```

Buka [aplikasi utama](http://127.0.0.1:3000). Hentikan dengan `docker compose -p siakad-uji-tim01 down` tanpa menghapus volume. Gunakan nama proyek yang sama di semua perintah. Pintasan **Mulai-Docker.bat** memakai nama proyek bawaan Compose. Jangan mencampurnya dengan perintah yang menggunakan `-p` di atas. Hindari menjalankan dua server pada port 3000 bersamaan.

## Dokumen tim

- [Skenario pengujian MVP](docs/REVIEW-MVP.md) dan [panduan Yayasan](docs/YAYASAN.md)
- [Struktur database](docs/DATABASE.md), [diagram relasi](docs/relasi.svg) dan [kueri baca](db/contoh-baca.sql)
- [Backup dan pindah perangkat](docs/PINDAH.md), [GitHub Desktop](docs/GITHUB.md) dan [riwayat revisi](CATATAN.md)
