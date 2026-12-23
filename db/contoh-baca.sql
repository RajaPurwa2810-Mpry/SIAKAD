-- Pilih database proyek dahulu. Semua contoh hanya membaca data.
-- 1. Verifikasi server dan migrasi.
SELECT VERSION() AS versi, DATABASE() AS database_aktif;
SELECT berkas, diterapkan FROM riwayat_migrasi ORDER BY berkas;

-- 2. Kelas termasuk yang belum memiliki siswa.
SELECT k.nama, COALESCE(r.nama, 'Mandiri') AS rombel, COUNT(m.siswa_id) AS jumlah_siswa
FROM kelas k
LEFT JOIN rombel r ON r.id = k.rombel_id
LEFT JOIN anggota_kelas m ON m.kelas_id = k.id
WHERE k.arsip = 0
GROUP BY k.id, k.nama, r.nama ORDER BY k.nama;

-- 3. LEFT JOIN mempertahankan jawaban yang belum diperiksa.
SELECT a.nama AS siswa, k.judul, j.dikirim, n.skor, n.catatan
FROM jawaban j
JOIN akun a ON a.id = j.siswa_id
JOIN konten k ON k.id = j.konten_id
LEFT JOIN nilai n ON n.konten_id = j.konten_id AND n.siswa_id = j.siswa_id
ORDER BY j.dikirim DESC;

-- 4. ID 'wali' hanya untuk contoh. Login sekolah harus menggunakan sesi di server.
SELECT a.nama AS anak, h.judul, h.skor, h.catatan
FROM hasil_wali h JOIN akun a ON a.id = h.siswa_id
WHERE h.wali_id = 'wali';

-- 5. Undangan aktif tanpa membagikan kode.
SELECT k.nama, u.kedaluwarsa AS batas_utc
FROM undangan u JOIN kelas k ON k.id = u.kelas_id
WHERE u.kedaluwarsa > UTC_TIMESTAMP(3) AND k.arsip = 0;

-- 6. Ringkasan modul Dashboard Yayasan dari MariaDB (migrasi 002).
SELECT id, nama, jenjang, kepala FROM yayasan_sekolah ORDER BY urutan;

SELECT
  nama_sekolah,
  bulan,
  saldo_awal,
  pemasukan,
  pengeluaran,
  (pemasukan - pengeluaran) AS selisih_kas,
  spp_menunggak,
  ak_hadir,
  ak_kesempatan_hadir
FROM rekap_bulanan_yayasan
WHERE tahun_ajaran = '2026/2027' AND bulan = '2026-12'
ORDER BY nama_sekolah;
