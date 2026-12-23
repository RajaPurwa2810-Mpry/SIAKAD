-- SIAKAD 0.3 · Migrasi 004: Dukungan Dual Mode Yayasan di MariaDB (Mode Data Asli & Mode Data Dummy).
-- Data asli (tabel operasional + yayasan_*) terpisah secara fisik dari tabel dummy (yayasan_dummy_*)
-- sehingga perpindahan mode tidak pernah menghapus atau mencampur data asli sekolah.
-- Pernyataan dipisahkan oleh tanda titik koma pada akhir baris.

-- A. Tambahkan kolom mode aktif pada profil Yayasan (bawaan: 'asli').
ALTER TABLE yayasan_profil
  ADD COLUMN IF NOT EXISTS mode_aktif ENUM('asli', 'dummy') NOT NULL DEFAULT 'asli';

-- B. Tabel master sekolah untuk Mode Dummy di MariaDB.
CREATE TABLE IF NOT EXISTS yayasan_dummy_sekolah (
  id VARCHAR(24) PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  jenjang VARCHAR(16) NOT NULL,
  kepala VARCHAR(80) NOT NULL,
  email VARCHAR(120) NOT NULL,
  alamat VARCHAR(200) NOT NULL,
  urutan INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- C. Tabel rekap tahunan untuk Mode Dummy di MariaDB.
CREATE TABLE IF NOT EXISTS yayasan_dummy_tahunan (
  tahun_ajaran VARCHAR(16) NOT NULL,
  sekolah_id VARCHAR(24) NOT NULL,
  siswa INT UNSIGNED NOT NULL,
  guru INT UNSIGNED NOT NULL,
  rombel INT UNSIGNED NOT NULL,
  PRIMARY KEY (tahun_ajaran, sekolah_id),
  CONSTRAINT fk_ydt_sekolah FOREIGN KEY (sekolah_id) REFERENCES yayasan_dummy_sekolah(id)
) ENGINE=InnoDB;

-- D. Tabel induk laporan bulanan untuk Mode Dummy di MariaDB.
CREATE TABLE IF NOT EXISTS yayasan_dummy_laporan_bulanan (
  sekolah_id VARCHAR(24) NOT NULL,
  tahun_ajaran VARCHAR(16) NOT NULL,
  bulan CHAR(7) NOT NULL,
  diperbarui_pada DATETIME(3) NULL,
  PRIMARY KEY (sekolah_id, tahun_ajaran, bulan),
  INDEX ix_ydlb_periode (tahun_ajaran, bulan),
  CONSTRAINT fk_ydlb_sekolah FOREIGN KEY (sekolah_id) REFERENCES yayasan_dummy_sekolah(id)
) ENGINE=InnoDB;

-- E. Tabel arus kas bulanan untuk Mode Dummy di MariaDB.
CREATE TABLE IF NOT EXISTS yayasan_dummy_kas (
  sekolah_id VARCHAR(24) NOT NULL,
  tahun_ajaran VARCHAR(16) NOT NULL,
  bulan CHAR(7) NOT NULL,
  saldo_awal BIGINT NOT NULL,
  pemasukan BIGINT NOT NULL,
  pengeluaran BIGINT NOT NULL,
  PRIMARY KEY (sekolah_id, tahun_ajaran, bulan),
  CONSTRAINT fk_ydk_laporan FOREIGN KEY (sekolah_id, tahun_ajaran, bulan)
    REFERENCES yayasan_dummy_laporan_bulanan(sekolah_id, tahun_ajaran, bulan)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- F. Tabel status tagihan SPP bulanan untuk Mode Dummy di MariaDB.
CREATE TABLE IF NOT EXISTS yayasan_dummy_spp (
  sekolah_id VARCHAR(24) NOT NULL,
  tahun_ajaran VARCHAR(16) NOT NULL,
  bulan CHAR(7) NOT NULL,
  lunas INT UNSIGNED NOT NULL,
  belum_jatuh_tempo INT UNSIGNED NOT NULL,
  menunggak INT UNSIGNED NOT NULL,
  tarif INT UNSIGNED NOT NULL,
  PRIMARY KEY (sekolah_id, tahun_ajaran, bulan),
  CONSTRAINT fk_yds_laporan FOREIGN KEY (sekolah_id, tahun_ajaran, bulan)
    REFERENCES yayasan_dummy_laporan_bulanan(sekolah_id, tahun_ajaran, bulan)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- G. Tabel indikator akademik bulanan untuk Mode Dummy di MariaDB.
CREATE TABLE IF NOT EXISTS yayasan_dummy_akademik (
  sekolah_id VARCHAR(24) NOT NULL,
  tahun_ajaran VARCHAR(16) NOT NULL,
  bulan CHAR(7) NOT NULL,
  hadir INT UNSIGNED NOT NULL,
  kesempatan_hadir INT UNSIGNED NOT NULL,
  tugas_wajib INT UNSIGNED NOT NULL,
  jawaban_masuk INT UNSIGNED NOT NULL,
  jawaban_dinilai INT UNSIGNED NOT NULL,
  total_skor BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (sekolah_id, tahun_ajaran, bulan),
  CONSTRAINT fk_yda_laporan FOREIGN KEY (sekolah_id, tahun_ajaran, bulan)
    REFERENCES yayasan_dummy_laporan_bulanan(sekolah_id, tahun_ajaran, bulan)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- H. View gabungan untuk memudahkan pemeriksaan data bulanan Mode Dummy di MariaDB.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW rekap_bulanan_yayasan_dummy AS
  SELECT
    lb.sekolah_id,
    s.nama AS nama_sekolah,
    s.jenjang,
    lb.tahun_ajaran,
    lb.bulan,
    lb.diperbarui_pada,
    k.saldo_awal,
    k.pemasukan,
    k.pengeluaran,
    sp.lunas AS spp_lunas,
    sp.belum_jatuh_tempo AS spp_belum_jatuh_tempo,
    sp.menunggak AS spp_menunggak,
    sp.tarif AS spp_tarif,
    ak.hadir AS ak_hadir,
    ak.kesempatan_hadir AS ak_kesempatan_hadir,
    ak.tugas_wajib AS ak_tugas_wajib,
    ak.jawaban_masuk AS ak_jawaban_masuk,
    ak.jawaban_dinilai AS ak_jawaban_dinilai,
    ak.total_skor AS ak_total_skor
  FROM yayasan_dummy_laporan_bulanan lb
  JOIN yayasan_dummy_sekolah s
    ON s.id = lb.sekolah_id
  LEFT JOIN yayasan_dummy_kas k
    ON k.sekolah_id = lb.sekolah_id
   AND k.tahun_ajaran = lb.tahun_ajaran
   AND k.bulan = lb.bulan
  LEFT JOIN yayasan_dummy_spp sp
    ON sp.sekolah_id = lb.sekolah_id
   AND sp.tahun_ajaran = lb.tahun_ajaran
   AND sp.bulan = lb.bulan
  LEFT JOIN yayasan_dummy_akademik ak
    ON ak.sekolah_id = lb.sekolah_id
   AND ak.tahun_ajaran = lb.tahun_ajaran
   AND ak.bulan = lb.bulan;
