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
