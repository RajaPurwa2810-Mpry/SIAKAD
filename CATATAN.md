# Tinjauan MVP Yayasan · 28 Desember 2026

- Penjelasan Akademik mengikuti tab aktif. Peringatan kas menyebut perubahan saldo, kehadiran menyebut periode pembanding, dan SPP membedakan total tunggakan dari jumlah siswa.
- Catatan pembayaran saja hanya menjadi bukti pemasukan. Jika rekap keuangan dan daftar tagihan belum ada, saldo, biaya, selisih dan jumlah penunggak tetap kosong. Nilai nol dari laporan lengkap tetap ditampilkan.
- Skema dan migrasi 001–004 tetap sama. Lihat [bukti uji dan pemeriksaan tim database](docs/REVIEW-MVP.md). Catatan versi awal di bawah mendokumentasikan kondisi sebelum pengujian lanjutan.

# SIAKAD 0.3.0 + Revisi Dashboard Yayasan v2 (Tampilan Terpadu, Fokus Langsung, Bantuan & Pengaturan) · 28 Desember 2026

- **Kebutuhan & alasan**: Menyederhanakan Dashboard Yayasan menjadi satu tampilan eksekutif yang tenang, memprioritaskan temuan **Perlu perhatian** sebelum angka rutin (termasuk terlihat langsung tanpa gulir di HP `390×844`), mengganti empat grafik serentak di Dashboard menjadi satu area grafik dengan pemilih indikator, memperbaiki lompatan fokus langsung ke bagian SPP/Kas/Kehadiran pasca-muat data, serta menambahkan **Penjelasan istilah (tooltip)**, **Pusat Bantuan** dengan pencarian lokal, dan halaman **Pengaturan**.
- **File baru**: `src/yayasan/kontenBantuan.js` (sumber tunggal definisi 10 istilah, 10 panduan langkah + panduan mode demo, dan pencarian lokal), `src/yayasan/TooltipIstilah.jsx`, `src/yayasan/HalamanBantuanPengaturan.jsx`, `docs/img/yayasan-desktop.png` (123,6 KB), `docs/img/yayasan-hp.png` (50,4 KB).
- **File yang diperbarui**:
  - Frontend: `src/yayasan/DashboardYayasan.jsx`, `src/yayasan/HalamanDashboard.jsx`, `src/yayasan/HalamanMenu.jsx`, `src/yayasan/KomponenUmum.jsx`, `src/yayasan/Grafik.jsx`, `src/yayasan/format.js`, `yayasan.css` (palet tenang `#F5F7FA` / `#162F46` / `#08665F` / `#A53428`, seluruhnya terisolasi dalam `.yayasan`).
  - Backend & ekspor: `db/yayasan/hitung.js` (dukungan multi-sekolah sejenjang berdasarkan ID unik, hitung sekolah unik pada `ringkasanPeringatan`, judul ringkas & aksi jelas, cakupan pelaporan, kesimpulan jujur saat ada keterbatasan sumber), `db/yayasan/sumber-mariadb.js` (penanda keterbatasan data operasional live tanpa laporan bulanan), `db/yayasan/xlsx.js` (menyertakan catatan keterbatasan sumber di lembar ekspor).
  - Pengujian & dokumentasi: `tests/yayasan.test.mjs`, `README.md`, `docs/YAYASAN.md`, `CATATAN.md`, serta bundel hasil build `aplikasi.js` dan `preview-yayasan.js`.
- **Dampak ke data & tim**: Tidak mengubah skema SQL, berkas migrasi `001–004`, `server.js`, `.env`, `package-lock.json`, maupun tampilan 6 peran SIAKAD lain. Kontrol perpindahan mode MariaDB (`Data Asli | Data Dummy` dan `Reset data dummy`) dipindahkan dari header ke menu **Pengaturan** dan tetap menghormati kunci `SIAKAD_YAYASAN_KUNCI_ASLI=1`. Preferensi lama di `localStorage` (`siakad_yayasan_tampilan_v1`) dimigrasikan secara aman dengan mengabaikan `modeTampilan` lama.
- **Cara uji & hasil teramati**:
  - `npm.cmd run build` → `aplikasi.js` (505,7 KB) dan `preview-yayasan.js` (322,4 KB) lulus tanpa galat; pemeriksaan bundel memastikan `skenarioUji` tidak ikut terbawa ke frontend.
  - `npm.cmd test` → **24/24 uji otomatis lulus** (11 uji SIAKAD inti + 13 uji modul Yayasan termasuk 2 SD pada jenjang sama, hitung sekolah unik vs banyak temuan, migrasi preferensi / JSON rusak / storage diblokir, pencarian lokal Pusat Bantuan, dan kejujuran keterbatasan data live di adaptor MariaDB).
  - Verifikasi browser langsung pada pratinjau lokal `http://127.0.0.1:3105` untuk seluruh alur `U01–U11` (`1366×768`, `1024×768`, `390×844`, `360×800`, serta skala `Sangat besar`): 0 galat konsol, 0 permintaan HTTP gagal, 0 luapan horizontal; masalah #1 SMP Nusantara + tombol **Lihat arus kas** tampil di atas lipatan layar HP `390×844` (`bottom = 539px <= 844px`); dialog **Ubah filter** (*Batal*, *Terapkan*, penyesuaian bulan otomatis, *Atur ulang*) lulus; lompatan **Lihat SPP** (dari Dashboard & Notifikasi) menggulir dan memfokuskan `#bagian-spp` sesudah data dimuat dan **Kembali** memulihkan filter & pilihan grafik; sakelar **Penjelasan istilah** bertahan setelah muat ulang; pencarian **Bantuan** (`"SPP"`, `"unduh"`, `"PDF"`, `"kas"`, kata tidak cocok) lulus; unduhan `.xlsx` mengembalikan HTTP 200 dengan tipe berkas spreadsheet valid.
- **Bagian belum diuji**: Aplikasi utama `npm start` terhadap MariaDB lokal di port `3000`, `npm run test:db`, penguncian `SIAKAD_YAYASAN_KUNCI_ASLI=1` pada server MariaDB nyata (`U12–U15`) sengaja tidak dijalankan pada sesi ini untuk menjaga database tim tetap tidak tersentuh; cetak PDF fisik lewat dialog cetak sistem operasi serta membuka berkas `.xlsx` di Microsoft Excel desktop juga belum diuji langsung.

# SIAKAD 0.3.0 + Dual-Mode MariaDB Yayasan (Data Asli & Data Dummy) · 23 Desember 2026

- **Kebutuhan & alasan**: Menyediakan 2 mode data Yayasan yang sama-sama tersimpan di MariaDB — **Data Asli** (membaca langsung tabel operasional `siswa`, `akun`, `rombel`, `kelas`, `konten`, `jawaban`, `nilai`, `pembayaran` + `yayasan_*` tanpa badge simulasi) dan **Data Dummy** (4 sekolah, 5 tahun riwayat, 48 laporan bulanan di tabel `yayasan_dummy_*` dengan penanda simulasi yang jelas) — lengkap dengan fitur **Change Mode** di antarmuka serta kunci produksi (`SIAKAD_YAYASAN_KUNCI_ASLI=1`).
- **Migrasi baru**: `db/migrations/003_yayasan_data_asli.sql` (pembersihan data simulasi lama dari tabel asli) dan `db/migrations/004_yayasan_dual_mode.sql` (kolom `mode_aktif` pada `yayasan_profil`, 6 tabel `yayasan_dummy_*`, serta view `rekap_bulanan_yayasan_dummy`).
- **Fitur baru**:
  - Endpoint `POST /api/yayasan/mode` (pindah antara `asli` dan `dummy`, tersimpan di MariaDB dan tercatat pada `aktivitas`) dan `POST /api/yayasan/reset-dummy` (mengembalikan dataset dummy ke kondisi awal tanpa menyentuh tabel asli).
  - Kontrol **Data Asli | Dummy** (+ tombol **Reset** saat di mode Dummy) di header `DashboardYayasan.jsx`.
  - Pengaman produksi `SIAKAD_YAYASAN_KUNCI_ASLI=1` di `.env` untuk mengunci aplikasi ke Data Asli dan menyembunyikan tombol ganti mode saat dipakai klien.
  - Skala grafik kas bulanan otomatis menyesuaikan nominal kecil (ratusan ribu) maupun besar (ratusan juta).

# SIAKAD 0.3.0 + Integrasi MariaDB Modul Yayasan & Refactor Kode · 23 Desember 2026

- **Kebutuhan & alasan**: Mengintegrasikan modul Dashboard Yayasan ke database MariaDB agar sejajar dengan alur peran Guru dan peran lainnya (menggunakan pool koneksi, transaksi, migrasi skema, serta backup/restore terpadu), sekaligus merapikan seluruh struktur kode backend dan frontend agar mudah dibaca pemula dan lebih optimal.
- **File baru**: `db/migrations/002_yayasan.sql` (7 tabel Yayasan + view `rekap_bulanan_yayasan`), `db/yayasan/sumber-mariadb.js` (penyedia baca snapshot MariaDB, pengisi data awal batch, dan helper tulis/upsert `simpanSekolahYayasan`, `simpanRekapTahunanYayasan`, `simpanLaporanBulananYayasan`).
- **File yang diperbarui**: `server.js` (menghubungkan `/api/yayasan/*` langsung ke `buatSumberMariaDb(pool)` tanpa fallback diam-diam ke JSON), `db/yayasan/handler.js` (mendukung penyedia asinkron MariaDB & sinkron simulasi tanpa mengimpor `.env`), `db/transfer.js` (dukungan `bootstrap`, `backup`, dan `restore` termasuk upgrade otomatis dari skema 001 dan kompatibilitas cadangan lama), `scripts/check.js`, `db/contoh-baca.sql`, `tests/mariadb.integration.js`, `tests/yayasan.test.mjs`, `docs/YAYASAN.md`, serta perapihan & optimasi menyeluruh pada `db/`, `src/`, `scripts/`, dan `style.css`.
- **Dampak ke data & tim**: File migrasi lama `db/migrations/001_sekolah.sql` tidak diubah sehingga checksum `riwayat_migrasi` tetap utuh. Database tim yang sudah terinisialisasi akan otomatis menjalankan migrasi `002_yayasan.sql` dan mengisi tabel Yayasan saat server mulai tanpa mengubah data sekolah yang sudah ada. Jalur `npm run preview:yayasan` tetap berjalan terisolasi tanpa MariaDB.
- **Cara uji & hasil teramati**:
  - `npm run build` → `aplikasi.js` (473.6kb) dan `preview-yayasan.js` (290.0kb) berhasil dibangun tanpa galat.
  - `npm test` → 20/20 uji otomatis lulus (11 uji SIAKAD inti + 9 uji Yayasan termasuk adaptor MariaDB, konversi BigInt, data sebagian NULL, dan galat 503 tanpa fallback).
  - `npm run test:db` siap dijalankan pada MariaDB lokal sesudah `npm run setup` (7 uji integrasi, termasuk verifikasi tabel/view Yayasan, endpoint HTTP `/api/yayasan/*`, dan uji tulis + rollback).

# SIAKAD 0.3.0 + Modul Dashboard Yayasan (Simulasi) · 23 Desember 2026

- **Kebutuhan & alasan**: Mengembangkan frontend dan backend simulasi khusus peran **Yayasan** (4 sekolah: SMK, SMA, SMP, SD Nusantara) sementara pekerjaan database MariaDB dan login oleh anggota tim lain masih berlangsung, agar tim bisa langsung menguji tampilan, filter, grafik, peringatan, dan laporan tanpa menyentuh database tim.
- **File baru**: `db/yayasan/data-simulasi.json`, `db/yayasan/sumber-simulasi.js`, `db/yayasan/aturan.js`, `db/yayasan/hitung.js`, `db/yayasan/xlsx.js`, `db/yayasan/handler.js`, `src/yayasan/DashboardYayasan.jsx`, `src/yayasan/HalamanDashboard.jsx`, `src/yayasan/HalamanMenu.jsx`, `src/yayasan/Grafik.jsx`, `src/yayasan/KomponenUmum.jsx`, `src/yayasan/api.js`, `src/yayasan/format.js`, `src/preview-yayasan.jsx`, `scripts/preview-yayasan.js`, `preview-yayasan.html`, `yayasan.css`, `tests/yayasan.test.mjs`, `docs/YAYASAN.md`.
- **File lama yang disentuh (minimal)**: `index.html` (link `yayasan.css`), `server.js` (daftar aset `/yayasan.css` & route `GET /api/yayasan/*`), `src/page.jsx` (delegasi render khusus `role === "Yayasan"`, 6 peran lain dan modal demo tetap utuh), `package.json` (script `build:yayasan`, `preview:yayasan`, `test:yayasan`, build kedua bundel), `Dockerfile` (salin `yayasan.css`). Hasil build: `aplikasi.js` dan `preview-yayasan.js`.
- **Dampak ke data & tim**: Tidak ada perubahan skema SQL, migrasi, `db/koneksi.js`, `db/pembacaan.js`, `db/penulisan.js`, `db/layanan.js`, maupun `package-lock.json`. Modul Yayasan memakai penyedia data simulasi terpisah (`db/yayasan/sumber-simulasi.js`) sehingga bagian database cukup membuat penyedia MariaDB dengan kontrak yang sama.
- **Cara uji & hasil teramati**:
  - `npm.cmd run build` → `aplikasi.js` (473.5kb) dan `preview-yayasan.js` (290.2kb) berhasil dibangun tanpa galat.
  - `npm.cmd test` → 19/19 uji otomatis lulus (11 uji SIAKAD lama + 8 uji unit/edge-case/HTTP/XLSX Yayasan, tanpa menyentuh MariaDB).
  - Verifikasi browser langsung di `http://127.0.0.1:3100` (1366×768, 1440×900, 820×1024, 390×844, skala `A`/`A+`/`A++`): 0 console error, 0 failed network request, alur klik peringatan defisit SMP → Keuangan SMP → Kembali ke Dashboard berfungsi, seluruh 6 menu & unduhan Excel `.xlsx` valid terverifikasi.
- **Bagian belum diuji**: Server utama `npm start` terhadap MariaDB/XAMPP nyata, `npm run test:db`, cetak fisik kertas A4/PDF lewat dialog print OS, membuka berkas `.xlsx` langsung di Microsoft Excel desktop, dan uji akses setelah login sesi nyata dipasang.
- **Sisa pekerjaan**: Integrasi penyedia data MariaDB (`sumber-mariadb.js`), otorisasi sesi server khusus peran Yayasan, persetujuan ambang peringatan final oleh pengurus, serta keputusan dukungan multi-sekolah & cicilan SPP pada skema database.

# SIAKAD 0.3.0 · 22 Desember 2026

- Permintaan tim PKL untuk mengganti penyimpanan demo SQLite dengan MariaDB. Versi server lokal memakai driver mariadb 3.5.6. Jalur browser langsung dinonaktifkan agar perubahan tidak terpencar.
- Skema terdiri dari 15 tabel termasuk riwayat migrasi serta dua view. Nilai disimpan terpisah dari jawaban. Keanggotaan langsung dan rombel disatukan di view anggota_kelas.
- Setup interaktif, Docker Compose, pemeriksaan koneksi, backup, pemulihan tujuan kosong, dan impor SQLite server 0.2. Rahasia dan data transfer dikecualikan dari Git.
- Sebelas uji logika dan empat uji integrasi lulus. Alur API, restart, pemulihan ke database terpisah dan impor data lama diuji dengan MariaDB 11.8.9. Konfigurasi Compose divalidasi tanpa menjalankan container.
- Pemilih profil tetap untuk demo. Tahap berikutnya mencakup login tim, identitas berdasarkan sesi, pembatasan guru per kelas, dan pengujian dua keluarga. Versi ini belum ditujukan untuk data sekolah asli.

# SIAKAD 0.2.0

22 Desember 2026. Revisi dari masukan uji coba versi 0.1.0.
- Paket tim menambahkan server Node.js 24 dan SQLite otomatis, mode file, rancangan SQL, panduan GitHub serta 14 pengujian.

- Kelas lama bisa menerima siswa dari rombel lain. Keanggotaan tambahan tidak memindahkan rombel. Opsi kelas mandiri dimulai tanpa anggota.
- Guru dapat membuka dan menutup kode delapan karakter beserta QR. Siswa memilih input teks, kamera, atau gambar. Masa berlaku 1, 5, 10, 15, 30 atau 60 menit. Pengarsipan membatalkan undangan.
- Profil wali simulasi selalu terkait Nadia Utami. Riwayat pembayaran dan nilai dibatasi pada anak tersebut. Daftar seluruh siswa hanya diberikan pada pemilih profil siswa dalam demo.
- Super admin memantau undangan aktif, kelas kosong, revisi dan jumlah aktivitas. Log tidak memuat kode.
- Login sekolah dan hubungan wali resmi menunggu implementasi tim. Pemilih profil hanya ditampilkan jika respons menyatakan demo aktif. Data versi lama tetap dibaca.
- Uji mencakup penerimaan anggota, kirim jawaban, kelas mandiri, masa berlaku, kode yang ditutup dan diganti, isolasi wali serta pembacaan QR digital.

# SIAKAD 0.1.0

22 Desember 2026 · Prototipe untuk satu sekolah fiktif.

- Operator membuat rombel dan menambahkan siswa. Guru memilih beberapa rombel untuk membuat kelas terpisah, tanpa persetujuan operator.
- Guru menerbitkan materi, kisi-kisi, tugas dan ujian esai. Keanggotaan mengikuti rombel saat ini.
- Siswa mengirim satu jawaban. Guru memberi nilai dan komentar. Orang tua melihat nilai dan contoh pembayaran.
- Kepala sekolah dan yayasan melihat rekap. Super admin dapat meninjau log perubahan data.
- Tampilan responsif memakai CSS biasa, dua mode tampilan, pencarian dan filter rombel. Kelas bisa diarsipkan dan dipulihkan.
- Versi daring menggunakan D1, sementara versi lokal awal memakai penyimpanan browser. Gunakan data fiktif. Peran dapat dipilih untuk pengujian saja.

## Menguji perubahan

Jalankan `node --test tests/*.mjs` dengan Node.js 24. Untuk versi berikutnya, tambahkan tanggal, permintaan, alasan perubahan, berkas terkait dan hasil pengujian di atas catatan sebelumnya. Log aktivitas web hanya mencatat operasi data yang berhasil.
