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
