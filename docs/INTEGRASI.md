# Rencana integrasi tim

## Siapa mengerjakan apa

| Penanggung jawab usulan | Area kerja | Hasil yang diperiksa |
| --- | --- | --- |
| Raja, antarmuka | src/page.jsx, src/Undangan.jsx, style.css | Kelas lama, kelas mandiri, undangan dan pesan kesalahan |
| Teman, login dan API | server.js, src/api.js, modul sesi baru | Identitas berasal dari sesi. Peran pengguna tidak dapat diubah lewat permintaan. |
| Teman, data | db/rancangan.sql dan migrasi baru, pengganti db/demo.js | Akun, NIS, relasi keluarga, rombel, kelas, undangan dan nilai tersimpan terpisah. |
| Bersama | tests, CATATAN.md dan pemeriksaan pull request | Uji pembatasan peran, pemasangan dari clone bersih dan kompatibilitas data |

Dua orang dapat menggabungkan tugas API dan data. Usahakan satu perubahan per branch. Sepakati bentuk data sebelum mengubah komponen.

## Batas modul saat ini

1. Komponen memanggil muat(input) di src/api.js. File HTML langsung menggunakan data browser. Jika melalui HTTP, permintaan menuju POST /api/sekolah dengan JSON.
2. server.js hanya menyajikan empat aset dan satu endpoint. db/demo.js menjalankan transaksi SQLite. Satu baris pada tabel simulasi berisi JSON dan revision. Database dibuat otomatis. Jangan commit salinan berisi aktivitas pengguna.
3. src/demo.js mengatur profil fiktif dan revisi. src/aksi.js menangani aturan perubahan. src/sekolah.js menyediakan data fiktif, anggota dan tampilan per peran. Fitur demo masih menggunakan nama unik sebagai identitas siswa.
4. db/rancangan.sql merupakan skema alternatif untuk satu sekolah. Uji di database kosong. npm test menguji tabel, batas nilai, hubungan dan keunikan dengan SQLite di memori. Berkas ini belum menjadi sumber data server.

## Kontrak demo dan target API

Permintaan baca demo berbentuk JSON berikut.

```json
{"role":"Guru","student":"Nadia Utami"}
```

Untuk perubahan, kirim revision dari respons terakhir serta form. Contoh ini mengundang siswa ke kelas contoh Basis Data.

```json
{"role":"Guru","revision":0,"form":{"action":"undang","course":"c1","minutes":10}}
```

| form.action | Isian lain | Peran |
| --- | --- | --- |
| rombel, siswa | name, tambah group untuk siswa | Operator |
| kelas | name dan groups berupa daftar ID atau mode bernilai mandiri | Guru |
| tambah | course dan name | Guru |
| undang, cabut | course dan minutes untuk undang | Guru |
| gabung | code berisi delapan karakter | Siswa |
| posting | course, type, title, body, due opsional | Guru |
| jawab | course, work, answer | Siswa |
| nilai | course, work, target, grade berupa teks angka, note opsional | Guru |
| arsip | course | Guru |

Respons berisi s, role, student, people, stats, revision, message, serverTime dalam milidetik dan demo. s berisi groups, courses, works, answers, payments, logs. Respons gagal berbentuk objek dengan properti error. Revisi lama mendapat 409. Penggabungan melalui kode memeriksa undangan terbaru di dalam transaksi. Tombol ganti profil hanya muncul saat demo bernilai true.

## Urutan perpindahan ke akun sekolah

1. Buat database kosong terpisah dan simpan migrasi di Git. Gunakan ID siswa dan ID akun untuk semua hubungan. NIS unik dapat dipakai untuk mencocokkan data saat impor. Jangan mencocokkan dua orang hanya melalui nama.
2. Tambahkan login, logout dan endpoint sesi. Ubah src/api.js agar hanya membawa tindakan pengguna dan cookie sesi. Server mengambil akun, peran, kelas yang diajar, dan hubungan wali dari database. Abaikan pemasokan role dan student dari klien. Tolak sesi kosong dengan 401 dan akses di luar hak dengan 403. Jangan menerbitkan mode file demo sebagai aplikasi sekolah.
3. Ubah respons menjadi demo bernilai false, kosongkan people dan hilangkan jalur pemilih profil. Tampilkan identitas dan tombol keluar dari sesi. Saat ini SIAKAD_MODE selain demo menghentikan server agar integrasi setengah jadi tidak dianggap login aktif.
4. Untuk wali, hapus ketergantungan pada anakDemo. Gunakan wali_anak dan ID akun sesi. Jika wali tidak punya hubungan, kembalikan daftar kosong. Jika anaknya lebih dari satu, hanya tawarkan anak yang memiliki relasi aktif. Periksa akses pada setiap permintaan. Contoh kueri terparameterisasi untuk wali yang terhubung dengan satu atau beberapa anak ada di bawah.
5. Untuk guru, verifikasi kepemilikan kelas sebelum menambah siswa dan membuat undangan. Gunakan anggota_kelas saat membaca konten dan menyimpan jawaban. Simpan kode dalam bentuk hash di server, periksa tenggat dari jam server, batasi percobaan, dan buat satu transaksi untuk validasi serta penambahan anggota. QR dan teks membawa kode yang sama. Jangan catat nilai kode pada log.
6. Gunakan satu backend bersama untuk uji lintas perangkat setelah login selesai. Simpan konfigurasi setiap lingkungan terpisah. Salin data uji melalui seed fiktif. Git hanya menyinkronkan kode dan rancangan.
7. Sebelum mengaktifkan akun asli, uji dengan dua guru, dua keluarga terpisah, satu wali tanpa anak, kelas yang diarsipkan dan dua siswa yang mengirim kode bersamaan. Periksa juga bahwa mengubah ID pada permintaan tidak memperluas akses.

```sql
SELECT siswa_id, judul, nilai, catatan FROM hasil_wali WHERE wali_id = ?;
SELECT p.siswa_id, p.judul, p.jumlah_rupiah, p.dibayar
FROM pembayaran p JOIN wali_anak w ON p.siswa_id = w.siswa_id
WHERE w.wali_id = ?;
```

Isi parameter dengan ID wali dari sesi. Hubungan peran guru, operator, wali, dan siswa tetap perlu diverifikasi di lapisan layanan. Bila berpindah ke MySQL atau MariaDB, sesuaikan sintaks PRAGMA, indeks parsial, tipe dan kolasi sebelum melakukan migrasi.
