# Dashboard Yayasan · Tinjauan MVP

28 Desember 2026 · Acuan GitHub `main` pada `c39df01` · Cabang kerja `wiframe`

**Siap ditinjau tim dan dipakai untuk demonstrasi dengan data contoh.** Pengembangan halaman berikutnya bisa berjalan sambil tim mengecek pemisahan data antarunit. Untuk data sekolah sungguhan, selesaikan pemisahan per sekolah dan hak akses akun terlebih dahulu.

## Temuan tambahan saat mengikuti README dari ZIP

Pratinjau pada port 3100 berhasil setelah `npm ci` dan `npm run build:yayasan`. Pada salinan bersih, setup interaktif memakai nama database baru `siakad_uji_tim01` dan MariaDB lokal. Keempat migrasi berhasil. Aplikasi utama dibuka di Chromium pada port 3000, dihentikan, lalu dijalankan lagi. Status API menunjukkan MariaDB dan dashboard tetap menampilkan 187 siswa. Pengujian ini menggunakan Linux. Skrip Windows dan Docker belum dijalankan.

### Bug yang harus diperbaiki sebelum tes memakai database bersama

- **Lokasi** — [tests/mariadb.integration.js](../tests/mariadb.integration.js), blok `finally` pada pengujian dua mode. Penghapusan berdasarkan peran dan awalan teks tindakan juga menjangkau catatan lama.
- **Reproduksi khusus database sekali pakai** — Ganti mode dari Asli ke Dummy lalu kembali ke Asli. Pastikan ada dua catatan pergantian mode pada tabel `aktivitas`. Jalankan `npm run test:db` pada database sekali pakai tersebut dan hitung lagi.
- **Teramati** — Kedua riwayat tadi hilang, dari 2 menjadi 0. Seluruh 8 tes tetap lulus. Hasil rollback pada tes siswa dan rekap tidak berlaku untuk seluruh rangkaian tes.
- **Kriteria selesai** — Setelah tes, kedua catatan awal masih ada dengan ID yang sama, mode kembali seperti semula dan hanya catatan yang dibuat oleh tes yang dibersihkan. Tambahkan pengujian untuk kondisi ini. Sampai ada perbaikan, hindari pengujian integrasi pada database yang menyimpan riwayat penting.

## Apa yang berubah setelah ditinjau

| Temuan | Hasil perbaikan |
| --- | --- |
| Judul indikator berubah, uraian masih tentang kehadiran | Keempat tab Akademik menjelaskan indikator masing-masing. Contoh 30 siswa × 20 hari menjelaskan 600 kesempatan hadir. |
| “Defisit bulan ini” membingungkan saat filter bulan lama aktif | Periode mengikuti filter. Pada simulasi SMP Desember, saldo turun dari Rp87 juta menjadi Rp82 juta karena selisih Rp5 juta. |
| Singkatan pp dan nominal tunggakan kurang konteks | Tabel menjelaskan poin persentase. Peringatan SPP menyebut total rupiah, proporsi siswa dan batas peringatan. |
| Data uang masuk bisa tampak sebagai surplus dan semua tagihan lunas | Jika sumber hanya memuat pembayaran, tampilkan pemasukan dan jumlah pembayar. Biarkan nilai yang belum diketahui kosong pada antarmuka, laporan dan Excel. Selisih kas yang benar-benar nol disebut seimbang. |

Susunan utama tetap mendahulukan peringatan, lalu gambaran umum dan satu grafik pilihan. Pada layar 360 dan 390 piksel, tindakan pertama terlihat di layar awal. Tabel lebar tetap perlu digeser di dalam panel. Pengaturan bebas posisi kartu dapat menunggu sampai alur operasional selesai.

## Pengujian yang dijalankan

Pengujian memakai Linux, Node.js 24, Chromium tanpa antarmuka grafis dan MariaDB 11.8.9 lokal yang terisolasi. Database diisi data contoh. Pada pemeriksaan awal digunakan port 3105 untuk pratinjau, 3011 untuk server utama dan 3012 untuk server dengan penguncian mode. Port bawaan di README tetap berlaku.

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run build` dan `npm test` | Kedua bundel berhasil dibuat. 24 dari 24 tes lulus. |
| Inisialisasi dan `npm run db:check` | Migrasi 001–004 berjalan. Terbaca 187 siswa, 6 kelas, 1 sekolah operasional, 4 sekolah simulasi dan 48 laporan simulasi. |
| `npm run test:db` | 8 dari 8 tes lulus, termasuk memuat dasbor 7 peran, hubungan wali, perubahan rekap, rollback, pergantian mode dan kunci server. |
| Chromium pada lebar 360, 390, 1024 dan 1366 piksel | Tidak ditemukan luapan horizontal seluruh halaman yang diperiksa. Tiga tombol peringatan menuju bagian kas, kehadiran dan SPP. Pilihan grafik tetap tersimpan saat kembali. |
| Navigasi Yayasan | Membuka seluruh menu, detail sekolah, batal dan terapkan filter, 4 grafik beserta tabel, 4 tab Akademik, pencarian Bantuan, fokus dan Escape pada tooltip, serta preferensi setelah muat ulang. |
| Data dan laporan | Beralih Asli → Dummy → Asli, reset dummy di database uji, dan cek penguncian. Empat jenis Excel simulasi serta satu contoh operasional dapat dibaca dengan openpyxl. Empat cetakan PDF berhasil dibuat dari Chromium. |

openpyxl memberi peringatan gaya bawaan Excel dan memakai gaya pengganti. Uji tampilan cetak fisik, Excel desktop, perangkat HP fisik, XAMPP Windows dan database milik tim masih perlu dilakukan. Uji tujuh peran memeriksa pemuatan dashboard, belum semua operasi pengguna.

## Pemeriksaan untuk pengelola database

Gunakan database uji terpisah sesuai [petunjuk instalasi](../README.md). Hindari reset atau migrasi pada database kerja tim. Tidak perlu membuat ulang database hanya karena susunan dashboard berubah.

| Urutan | Coba | Hasil yang diharapkan |
| --- | --- | --- |
| 1 | Buka SIAKAD utama dan pilih Yayasan → Pengaturan → Data Asli. | Sumber MariaDB terlihat. Data awal bisa berupa contoh. Port pratinjau hanya memakai JSON. |
| 2 | Pada data awal, pilih November 2026, lalu Keuangan dan ekspor Excel. | Pemasukan Rp250.000 dari satu pembayar. Tanpa rekap pengeluaran dan tagihan, saldo, selisih, status lunas dan tunggakan belum tersedia. |
| 3 | Periksa Desember 2026 dengan laporan kas lengkap di database uji. | Dengan saldo awal Rp1 juta, pemasukan Rp500 ribu dan biaya Rp200 ribu, selisih Rp300 ribu dan saldo akhir Rp1,3 juta. Uji integrasi mengembalikan perubahan ini dengan rollback. |
| 4 | Pilih Data Dummy, semua sekolah, Desember 2026. | 4 sekolah, 2.486 siswa, 168 guru, saldo Rp482,5 juta. Ada 3 sekolah yang perlu perhatian. Peringatan SMP tetap terlihat meski total gabungan surplus. |
| 5 | Periksa dua unit sejenjang dan asal setiap transaksi sebelum menambah sekolah operasional. | Filter, API dan ekspor harus memisahkan unit berdasarkan ID sekolah. Pastikan pengguna yayasan hanya dapat membaca sekolah yang berada di bawahnya. Langkah ini masih membutuhkan pekerjaan lanjutan. |

**Batas saat ini.** Tabel rekap Yayasan mendukung beberapa sekolah. Sumber operasional inti masih memetakan catatan ke satu unit utama karena identitas sekolah belum tersedia di seluruh tabel transaksi. Simulasi dua SD membuktikan pemisahan pada lapisan rekap saja. Pemilih akun masih mode demo. Pastikan autentikasi dan otorisasi sisi server tersedia sebelum memasukkan data pribadi.

Berkas yang paling relevan untuk ditinjau adalah [pembacaan MariaDB](../db/yayasan/sumber-mariadb.js), [perhitungan](../db/yayasan/hitung.js), [ekspor](../db/yayasan/xlsx.js), [migrasi](../db/migrations/) dan [uji integrasi](../tests/mariadb.integration.js).
