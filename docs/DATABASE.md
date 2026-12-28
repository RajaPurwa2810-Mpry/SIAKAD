# Cara membaca database SIAKAD 0.3

Buka [diagram relasi](relasi.svg) di browser. Panah menunjuk ke tabel yang menyimpan foreign key. Kotak akun dan siswa diulang agar tiap bagian mudah dibaca. Sumber gambar tersedia di relasi.dot. Untuk melihat kolom lengkap, buka [migrasi awal](../db/migrations/001_sekolah.sql). Jangan menjalankan file itu secara manual sebelum setup karena aplikasi juga mencatat riwayat migrasi.

## Menelusuri satu aksi

1. Operator menambah siswa. React di src/page.jsx meneruskan formulir lewat src/api.js ke POST /api/sekolah. Hanya server yang membuka koneksi MariaDB.
2. server.js memanggil db/layanan.js. Modul db/koneksi.js menyediakan pool lima koneksi dan membungkus operasi sebagai transaksi. Saat ada perubahan, layanan mengunci baris status_aplikasi dan memeriksa nomor revisi. Aksi gabung memeriksa ulang undangan terkini tanpa mewajibkan nomor revisi yang sama.
3. db/pembacaan.js membaca data untuk simulasi. src/aksi.js memeriksa peran, rombel serta nama. db/penulisan.js membuat akun, siswa dan anggota_rombel, lalu mencatat aktivitas dan menaikkan revisi. Bila ada kegagalan, transaksi dibatalkan.
4. Kelas yang mengacu ke rombel mengikuti daftar anggota saat ini. Buka ulang halaman guru setelah perubahan dari tab lain. src/sekolah.js menyusun tampilan per peran. Untuk membandingkan hasilnya dengan SQL, pilih database uji sesuai kolom basis_data pada npm run db:check dan jalankan bagian kedua [contoh kueri](../db/contoh-baca.sql).
5. Untuk memeriksa koneksi, gunakan GET /api/status. Jalankan **npm run db:check** untuk mengetahui nama database aktif, versi server, sumber data, revisi, dan jumlah data.

## Kamus 15 tabel

PK adalah kunci utama yang mengidentifikasi satu baris. FK merujuk baris pada tabel lain. Tanda tambah menunjukkan beberapa kolom yang bersama-sama membentuk PK. Nama adalah label tampilan. Relasi disimpan dengan ID.

| Tabel | PK | Isi dan batasan |
| --- | --- | --- |
| akun | id | Nama dan peran simulasi. Nama unik dalam satu peran selama demo. |
| siswa | id | ID juga FK ke akun. NIS contoh bersifat unik. |
| wali_anak | wali_id + siswa_id | Pasangan akun wali dan siswa. Tampilan demo memakai satu anak. |
| rombel | id | Kelompok resmi operator. Nama unik per periode. |
| anggota_rombel | rombel_id + siswa_id | Siswa hanya boleh punya satu rombel dalam versi satu periode ini. |
| kelas | id | Guru wajib diisi. rombel_id kosong untuk kelas mandiri. Nama kelas aktif unik per guru, periode dan rombel. Arsip tidak menghapus riwayat. |
| anggota_tambahan | kelas_id + siswa_id | Masuk manual oleh guru, lewat undangan, atau hasil impor. Tidak mengubah rombel. |
| undangan | kelas_id | Maksimal satu kode per kelas. Kode unik 8 karakter dengan waktu kedaluwarsa. Kode baru mengganti yang lama. |
| konten | id | Materi, kisi-kisi, tugas, atau ujian yang dimiliki kelas. Tenggat opsional. |
| jawaban | konten_id + siswa_id | Satu pengumpulan per siswa untuk satu konten. |
| nilai | konten_id + siswa_id | FK gabungan ke jawaban. Berisi guru, skor 0 sampai 100 dan catatan. Belum dinilai berarti baris belum ada. |
| pembayaran | id | Riwayat contoh per siswa. Nominal rupiah bulat dan tanggal bayar. Hanya ditampilkan dalam demo. |
| aktivitas | id | Waktu, peran dan tindakan yang berhasil. |
| status_aplikasi | id | Satu baris dengan ID 1. Menyimpan revisi dan asal inisialisasi data. |
| riwayat_migrasi | berkas | Dibuat oleh db/migrasi.js. Menyimpan checksum dan tanggal penerapan tiap file SQL. |

Kolom waktu DATETIME menggunakan UTC. Kolom DATE pembayaran tidak memakai jam. Koneksi menggunakan utf8mb4 agar nama dan teks Unicode dapat ditulis. Seluruh tabel memakai InnoDB.

## Dua view untuk laporan

- **anggota_kelas** menggabungkan peserta dari rombel dan anggota tambahan dengan UNION. Satu siswa tetap dihitung sekali per kelas. Filter kelas.arsip bila hanya memerlukan kelas aktif.
- **hasil_wali** menggabungkan relasi keluarga, konten, dan nilai. View memuat semua pasangan yang cocok. Filter wali_id berdasarkan identitas sesi ketika login asli tersedia. View sendiri tidak mengautentikasi pengguna.

## Perubahan skema untuk tim

Buat backup, lalu tambah migrasi dengan nomor berikutnya, misalnya 005_absensi.sql jika 005 belum dipakai. Pertahankan file lama karena aplikasi memeriksa checksum setiap mulai. Akhiri setiap pernyataan dengan titik koma di akhir baris dan gunakan komentar satu baris tersendiri dengan dua tanda minus. Pakai DDL yang aman untuk dijalankan ulang karena perubahan struktur dapat berlaku meski pernyataan berikutnya gagal. Hindari DELIMITER dan prosedur tersimpan. Uji pada database baru dan salinan database sebelumnya.

Perbarui db/pembacaan.js, db/penulisan.js, dan daftar tabel di db/transfer.js bila menambah data. Sesuaikan versi format cadangan jika ada kolom wajib baru. Perbarui diagram, contoh kueri, tes dan CATATAN.md. Jalankan `npm test`. Batasi `npm run test:db` pada database sekali pakai karena [bug pembersihan riwayat](REVIEW-MVP.md).

## Batas sebelum digunakan di sekolah

Versi ini untuk pengembangan lokal satu sekolah dan satu periode. Server membaca kumpulan data demo untuk setiap permintaan. Untuk skala sekolah, gunakan kueri per pengguna dan paginasi. UI masih menggunakan nama unik untuk memilih siswa. Gunakan ID untuk login, izinkan nama ganda dan sesuaikan aturan rombel per periode.

Peran masih dapat dipilih dari browser. Profil guru dan wali menggunakan ID demo tetap. Sebelum menyimpan data nyata, ganti profil dengan sesi server, batasi kelas milik guru dan cek hubungan wali untuk setiap permintaan. Pisahkan izin migrasi dari akun runtime produksi. Uji dengan minimal dua keluarga dan dua guru. Lihat [panduan pindah data](PINDAH.md) untuk batas dukungan versi lama.
