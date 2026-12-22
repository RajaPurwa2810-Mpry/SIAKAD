# Memindahkan proyek tanpa menimpa data

## Pilih kebutuhan

| Sasaran | Yang dibawa ke perangkat baru |
| --- | --- |
| Kode dan contoh awal yang sama | Clone repositori atau ekstrak ZIP. Jalankan satu cara di README. |
| Data terakhir dari MariaDB 0.3 | Selain kode, buat cadangan dan salin secara privat sebagai transfer/masuk.json sebelum menjalankan aplikasi. |
| Data server lokal SIAKAD Tim 0.2 | Hentikan server lama, salin data/demo.sqlite ke transfer/demo.sqlite sebelum memulai versi baru. |
| Dua laptop mengubah data yang sama secara langsung | Memerlukan satu backend bersama dan autentikasi sekolah. Fitur ini belum diaktifkan. |

Jangan membagikan .env, folder node_modules, direktori internal MariaDB, atau volume Docker. GitHub menyinkronkan kode, skema dan panduan. File transfer berisi data mentah dan harus disimpan privat. Folder transfer disediakan dalam proyek.

## 1. Cadangkan di laptop asal

Di dalam folder proyek, jalankan salah satu perintah berikut sesuai instalasi. Untuk Docker, pastikan web berjalan.

```bash
npm run db:backup
```

```bash
docker compose exec web npm run db:backup
```

Nama berkas akan dicetak, misalnya transfer/siakad-2026-12-22T08-30-00-000Z.backup.json. Catat nomor revisi dan jumlah data dari db:check. Salin satu berkas melalui jalur privat. Simpan berkas asli sampai verifikasi selesai. Cadangan hanya mencakup data aplikasi, tanpa akun server MariaDB, kata sandi dan kode undangan. Buat kode undangan baru setelah pindah.

## 2. Siapkan tujuan sebelum startup pertama

1. Gunakan folder proyek hasil ekstraksi atau clone baru. Pastikan ada folder transfer.
2. Untuk cadangan 0.3, salin berkas lalu ubah nama salinannya menjadi masuk.json. Untuk SQLite 0.2, gunakan demo.sqlite. Aktifkan tampilan ekstensi di Explorer agar nama tidak berakhir .json.json.
3. Letakkan satu berkas saja di transfer. Instal sesuai README. Saat database kosong, aplikasi mendeteksi berkas, mengimpor dalam transaksi, dan mempertahankan data saat dijalankan ulang.
4. Bandingkan revisi, siswa, kelas, nilai dan keanggotaan. Coba akses ulang jawaban. Pindahkan salinan transfer ke penyimpanan privat di luar folder proyek setelah verifikasi.

Jalur SQLite hanya mendukung tabel simulasi dari server Node.js SIAKAD Tim v0.2. Penyimpanan browser, basis data situs privat dan database lain tidak dapat dibaca melalui cara ini. Waktu asli pengiriman jawaban dan metode keanggotaan tambahan tidak tersedia pada format lama. Sistem menandainya dengan waktu impor dan metode impor.

## 3. Jika tujuan telanjur dijalankan

Startup mempertahankan database yang sudah memiliki status. Perintah pemulihan eksplisit menolak tujuan yang terisi. Jangan menghapus tabel lama. Pilih salah satu jalur berikut untuk membuat tujuan terpisah.

- Lokal Windows. Ekstrak proyek di folder baru tanpa .env. Letakkan berkas di transfer. Di PowerShell jalankan `$env:DB_NAME="siakad_pindah_01"`, lalu `npm.cmd ci`, `npm.cmd run setup` dan `npm.cmd start`. Nama database disimpan di .env baru. Tutup terminal setelah selesai.
- Docker. Hentikan proyek yang memakai port 3000. Di folder baru siapkan berkas transfer dan gunakan `docker compose -p siakad-pindah-01 up -d --build --wait`. Sertakan opsi -p yang sama pada perintah berikutnya untuk memilih volume proyek itu.
- Jika database kosong sudah dibuat manual, gunakan konfigurasi .env dan `npm run db:restore -- transfer/masuk.json` atau `npm run db:import -- transfer/demo.sqlite` sebelum menjalankan npm start.

## 4. Bila sudah memiliki akun MariaDB khusus

Minta pengelola membuat database kosong berkarakter utf8mb4 dan akun khusus pada database itu. Izin yang dipakai meliputi SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES, CREATE VIEW dan SHOW VIEW. DROP dibutuhkan untuk penggantian view saat migrasi. Pada instalasi lokal salin .env.example menjadi .env lalu isi DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD dan PORT. Gunakan sandi akun aplikasi. Jalankan npm ci, npm run setup, npm start.

## 5. Masalah yang sering muncul

| Gejala | Pemeriksaan pertama |
| --- | --- |
| Koneksi ditolak | Nyalakan MariaDB dan cocokkan DB_PORT dengan port layanan. 3000 adalah port web. |
| Akses ditolak | Periksa nama pengguna, izin, host, dan sandi. Jangan kirim isi .env di grup. |
| Port web terpakai | Hentikan server lain atau atur PORT di .env lokal. Di Compose ubah port sisi host dan sesuaikan pemeriksaan host di server.js bila perlu. |
| Data lama tidak muncul | Pastikan perangkat menggunakan database atau volume yang benar. Periksa sumber awal dan nomor revisi. |
| PowerShell menolak npm.ps1 | Gunakan Command Prompt, npm.cmd atau Mulai.bat. |
| Checksum migrasi berubah | Kembalikan migrasi yang sudah diterapkan dari Git, lalu buat file migrasi berikutnya. |
| Docker gagal siap | Gunakan docker compose ps dan docker compose logs web. Jangan menyebarkan log berisi rahasia. Pastikan Docker Desktop berjalan. |

Referensi resmi

- https://mariadb.com/docs/connectors/connectors-quickstart-guides/connector-node.js-guide
- https://mariadb.com/docs/server/server-management/automated-mariadb-deployment-and-administration/docker-and-mariadb/using-healthcheck-sh
- https://docs.docker.com/reference/cli/docker/compose/up/

Pada Linux dengan Docker, proses web memakai pengguna node (UID 1000). Jika muncul EACCES saat impor atau pencadangan, beri pengguna tersebut akses baca berkas impor dan akses tulis ke folder transfer saja. Hindari membuka izin untuk seluruh proyek.
