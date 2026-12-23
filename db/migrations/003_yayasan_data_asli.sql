-- SIAKAD 0.3 · Migrasi 003: Beralih dari data simulasi ke data asli database MariaDB pada modul Yayasan.
-- Membersihkan data simulasi lama (jika masih ada dari versi sebelumnya) dan mematikan status simulasi.
-- Pernyataan dipisahkan oleh tanda titik koma pada akhir baris.

-- 1. Hapus baris contoh simulasi pada tabel anak Yayasan bila profil masih bertanda simulasi = 1.
DELETE FROM yayasan_akademik_bulanan
WHERE EXISTS (SELECT 1 FROM yayasan_profil WHERE id = 1 AND simulasi = 1);

DELETE FROM yayasan_spp_bulanan
WHERE EXISTS (SELECT 1 FROM yayasan_profil WHERE id = 1 AND simulasi = 1);

DELETE FROM yayasan_kas_bulanan
WHERE EXISTS (SELECT 1 FROM yayasan_profil WHERE id = 1 AND simulasi = 1);

DELETE FROM yayasan_laporan_bulanan
WHERE EXISTS (SELECT 1 FROM yayasan_profil WHERE id = 1 AND simulasi = 1);

DELETE FROM yayasan_rekap_tahunan
WHERE EXISTS (SELECT 1 FROM yayasan_profil WHERE id = 1 AND simulasi = 1);

-- 2. Hapus unit sekolah fiktif lain (SMA/SMP/SD contoh) bila berasal dari seed simulasi lama.
DELETE FROM yayasan_sekolah
WHERE id IN ('sma', 'smp', 'sd')
  AND EXISTS (SELECT 1 FROM yayasan_profil WHERE id = 1 AND simulasi = 1);

-- 3. Bersihkan alamat/email placeholder simulasi pada unit SMK utama jika masih berisi teks simulasi.
UPDATE yayasan_sekolah
SET
  email = '',
  alamat = ''
WHERE id = 'smk'
  AND alamat LIKE '%Simulasi%';

-- 4. Matikan penanda simulasi pada profil Yayasan agar aplikasi menggunakan status data database asli.
UPDATE yayasan_profil
SET
  simulasi = 0,
  skenario = 'Data diambil langsung dari database MariaDB SIAKAD.'
WHERE id = 1;
