# Kerja tim lewat GitHub Desktop

## Jika ada repositori versi 0.2

1. Simpan pekerjaan lama dengan commit dan push. Cadangkan data/demo.sqlite terpisah bila ada.
2. Pilih Current Branch, New Branch, beri nama fitur/mariadb. Buat dari main terbaru. Pilih Publish branch.
3. Bandingkan versi 0.2 tim dengan isi paket 0.3. Pertahankan .git dan karya tim yang belum masuk paket ini. Salin perubahan yang sesuai ke direktori tempat package.json berada. Jangan menyalin folder induk ke dalam folder proyek.
4. Hapus dari branch baru hanya modul lama yang telah digantikan setelah memastikan tidak ada pekerjaan teman yang tertinggal, yaitu db/demo.js, db/rancangan.sql, src/demo.js dan tests/tim.test.mjs. Arsipkan dokumen integrasi lama. Periksa .env lama secara lokal. Skrip setup tidak akan menimpa .env yang sudah ada.
5. Ikuti docs/PINDAH.md jika ingin membawa data. Jalankan npm ci untuk memperbarui dependensi. Ikuti [README](../README.md) untuk setup dan pemeriksaan nama database. Jalankan `npm test` dan coba `npm start`. Gunakan `npm run test:db` hanya pada database sekali pakai karena [bug pembersihan riwayat](REVIEW-MVP.md).
6. Periksa Changes. Pastikan .gitignore, .env.example, migration, skrip dan package-lock.json ikut terkirim. Pastikan .env, data, transfer selain .gitkeep, file .sqlite dan node_modules tidak terlihat. File yang terlanjur dilacak perlu ditangani terpisah sebelum push.
7. Isi Summary, misalnya “Integrasi MariaDB dan migrasi data 0.2”. Klik Commit to fitur/mariadb, Push origin, lalu buat pull request ke main.

## Jika mulai dari nol

Pilih File, New Repository di GitHub Desktop. Buat folder baru, lalu salin isi ZIP yang sudah diekstrak ke dalamnya. Periksa Changes, lakukan commit dan Publish repository dengan Keep this code private aktif. Di GitHub buka Settings, Collaborators, Add people.

## Teman satu tim

Sesudah menerima undangan, buka File, Clone Repository. Pilih repositori dan lokasi lokal. Setelah clone, pilih branch yang benar. Jika pull request sudah digabung gunakan main. Ikuti README. Untuk pembaruan gunakan Fetch origin lalu Pull origin. Lakukan npm ci jika lockfile berubah. Jangan mengubah aplikasi.js secara manual. Edit src lalu npm run build sebelum commit.

## Aturan migrasi

Jangan edit migrasi lama setelah dipakai anggota lain. Tambah file baru, misalnya db/migrations/005_absensi.sql jika 005 belum dipakai. Pilih nomor berikutnya yang belum dipakai. Gunakan DDL yang aman bila dijalankan ulang dan akhiri setiap pernyataan dengan titik koma di akhir baris. Hindari DELIMITER, trigger dan stored procedure pada pemroses ini. Lakukan backup sebelum menerapkan perubahan skema. Periksa perbedaan skema pada branch dan komunikasikan perubahan format cadangan.
