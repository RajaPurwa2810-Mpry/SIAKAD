# SIAKAD Tim 0.3.0 — MariaDB

Aplikasi pengembangan lokal untuk satu sekolah fiktif. React mengirim permintaan ke Node.js. Server memakai MariaDB Connector/Node.js (`mariadb` 3.5.6) untuk membaca dan menulis tabel InnoDB. Pemilihan peran masih untuk simulasi. Gunakan data fiktif saja.

**Jika ingin membawa data lama, siapkan berkasnya sebelum menjalankan aplikasi pertama kali.** Lihat [Pindah perangkat](docs/PINDAH.md). Jika tidak ada berkas transfer, instalasi baru otomatis membuat data contoh.

## A. Windows dengan MariaDB yang sudah terpasang

1. Ekstrak ZIP atau clone lewat GitHub Desktop. Buka folder yang langsung memuat package.json.
2. Siapkan [Node.js 24](https://nodejs.org/en/download) dan nyalakan [MariaDB Server](https://mariadb.org/download/). Versi uji 11.8.9. Jika memakai XAMPP, pastikan mesin di balik layanan MySQL benar-benar MariaDB. Apache tidak diperlukan.
3. Buka **Mulai.bat**. Saat pertama kali, npm mengunduh dependensi. Isi port MariaDB, nama akun pengelola lokal dan sandi. Tekan Enter untuk memakai nilai bawaan yang ditampilkan. Ketikan sandi tidak muncul di layar.
4. Buka http://127.0.0.1:3000 setelah alamat muncul di terminal. Untuk berhenti tekan Ctrl+C. Gunakan Mulai.bat lagi pada sesi berikutnya.

Perintah terminal yang setara dari direktori proyek berlaku juga untuk Linux dan macOS.

```bash
npm ci
npm run setup
npm start
```

Setup membuat database siakad_pkl, akun aplikasi khusus, .env, tabel, view, dan data awal. Sandi pengelola tidak disimpan oleh skrip. Akun aplikasi mendapat izin di database proyek saja. Jika admin hanya menerima login socket atau tidak dapat membuat akun, gunakan cara manual pada [Panduan pindah perangkat](docs/PINDAH.md). Jangan menyalin .env.example ke .env bila ingin memakai panduan interaktif.

## B. Windows atau sistem lain dengan Docker Compose

Pilih cara ini bila ingin memaketkan lingkungan aplikasi dan database bersama. Jalankan Docker Desktop dengan Linux containers, lalu klik **Mulai-Docker.bat** atau gunakan perintah berikut dari folder proyek.

```bash
docker compose up -d --build --wait
```

Buka http://127.0.0.1:3000. Perintah awal butuh internet. Docker membuat volume database dan kunci terpisah. Database tidak membuka port ke laptop lain. Tidak perlu menginstal Node.js atau MariaDB pada host. Hentikan dengan `docker compose down` tanpa opsi penghapusan volume. Jangan jalankan cara A dan B bersamaan di port 3000. Keduanya memakai database terpisah.

## Memeriksa hasil

- Buka http://127.0.0.1:3000/api/status untuk memeriksa koneksi. Jalankan `npm run db:check` atau `docker compose exec web npm run db:check` untuk versi mesin dan jumlah data.
- Data contoh terdiri dari 187 siswa, 6 rombel, 6 kelas, 2 jawaban dan 1 nilai. Coba tambah satu siswa sebagai Operator. Muat ulang, cek jumlahnya, lalu buka kelas Guru yang memakai rombel tersebut.
- `npm test` menjalankan 11 uji logika. `npm run test:db` menjalankan 4 uji integrasi pada database yang sudah diinisialisasi. Uji penulisan diakhiri rollback.
- Untuk mengedit JSX, jalankan `npm run build` lalu muat ulang browser. Gunakan `npm run dev` bila ingin membangun ulang sekaligus memulai server. Hentikan server lama terlebih dahulu. Untuk Docker, jalankan ulang perintah build pada bagian B.
- Buka aplikasi lewat alamat HTTP. Klik dua kali index.html atau Live Server biasa tidak menjalankan backend MariaDB.

## Dokumen tim

- [Struktur database, relasi dan urutan kode](docs/DATABASE.md)
- [Diagram relasi dalam format SVG](docs/relasi.svg)
- [Kueri contoh hanya baca](db/contoh-baca.sql)
- [Pindah perangkat, impor SQLite, cadangan dan pemulihan](docs/PINDAH.md)
- [Kerja tim dengan GitHub Desktop](docs/GITHUB.md)
- [Riwayat revisi](CATATAN.md)
