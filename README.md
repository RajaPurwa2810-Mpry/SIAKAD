# SIAKAD Tim 0.2.0

Prototipe SMS dan LMS satu sekolah fiktif. Untuk latihan dan pengembangan tim. Jangan memasukkan data siswa sungguhan atau menjalankan demo ini sebagai layanan publik.

## Pilih cara menjalankan

| Kebutuhan | Langkah | Penyimpanan |
| --- | --- | --- |
| Coba langsung | Ekstrak seluruh ZIP lalu buka index.html di Chrome atau Edge. | localStorage di profil browser saat ini |
| Demo dengan server | Pasang Node.js 24. Buka Mulai.bat di Windows atau jalankan npm start dari folder proyek. Buka http://127.0.0.1:3000. | SQLite otomatis di data/demo.sqlite |
| Mengedit kode | Jalankan npm ci, npm test, lalu npm run dev. Perintah terakhir membangun UI dan menjalankan server. | SQLite lokal yang sama dengan npm start |

File aplikasi.js sudah disertakan. Paket ini dapat menjalankan npm start dengan Node.js 24 tanpa memasang dependensi tambahan. Setelah mengubah JS atau JSX, bangun ulang memakai npm run build lalu muat ulang halaman. Setelah mengubah server, hentikan proses dengan Ctrl+C dan jalankan kembali. Tidak ada pemantauan otomatis.

Jika PowerShell memblokir npm.ps1, gunakan npm.cmd di terminal atau buka Command Prompt. Bila port 3000 terpakai, salin .env.example menjadi .env, pilih PORT lain, lalu gunakan node --env-file=.env server.js. Server hanya melayani komputer sendiri. Mode HTTP memerlukan API sehingga Live Server biasa tidak cukup.

## Uji kelas lama

1. Operator menambah siswa fiktif pada X DKV 1. Guru membuka kelas lama Pemrograman Web, memilih Siswa, lalu Tambah siswa. Cari nama dan klik Tambah. Rombel asal tetap X DKV 1.
2. Untuk menguji undangan, buka Basis Data di XI PPLG 2. Di tab Siswa pilih Kode & QR, tentukan durasi, buat kode lalu salin atau unduh gambarnya.
3. Ganti ke Siswa, pilih Nadia Utami dari XI PPLG 1. Klik Gabung kelas, masukkan kode atau baca QR lalu tekan Gabung. Gunakan ruang dan penyimpanan yang sama pada kedua langkah.
4. Untuk kelas tanpa rombel, pilih Buat kelas lalu Keanggotaan dan Mandiri. Gunakan tab Siswa untuk mengundang anggota.
5. Ganti profil siswa ke Rangga, lalu buka Orang tua. Hanya hasil dan SPP Nadia yang tampil. Ini simulasi satu akun wali. Login sekolah masih harus dibuat.
6. Lihat Status sistem dan Log aktivitas pada Super admin. Muat ulang untuk memperbarui jumlah setelah aktivitas di tab lain.

QR memuat teks kode, bukan tautan otomatis. Gunakan kamera dari tombol Pindai QR atau pilih gambar yang diunduh. Kode dan QR menggunakan tenggat yang sama. Jika kamera tidak tersedia, gunakan input manual. Akses di dua perangkat membutuhkan satu layanan dan data sekolah bersama. Instalasi baru, server lokal, berkas HTML, dan situs privat tidak saling menyinkronkan data.

## Mulai bekerja bersama

- [Panduan GitHub](docs/GITHUB.md) memuat proses unggah, undang teman, clone, pull dan peninjauan.
- [Pembagian pekerjaan dan kontrak API](docs/INTEGRASI.md) memuat tahapan peralihan ke login dan data relasional.
- [Rancangan SQL](db/rancangan.sql) adalah bahan pengembangan, tidak perlu diimpor untuk demo.
- [Riwayat perubahan](CATATAN.md) membedakan rilis kode dari perubahan data.

Sumber antarmuka ada di src/page.jsx, src/Undangan.jsx, src/Sampul.jsx dan style.css. Jangan menyunting aplikasi.js secara manual. File tersebut dihasilkan oleh esbuild. Lisensi pustaka ada di lisensi/.
