-- SIAKAD 0.3 · Migrasi 002: Tabel dan view MariaDB untuk modul Dashboard Yayasan.
-- Menyimpan profil yayasan, master unit sekolah, rekap tahunan, dan laporan bulanan (kas, SPP, akademik).
-- Pernyataan dipisahkan oleh tanda titik koma pada akhir baris.

-- A. Profil dan konfigurasi tampilan awal Yayasan (hanya satu baris dengan id = 1).
CREATE TABLE IF NOT EXISTS yayasan_profil (
  id TINYINT PRIMARY KEY CHECK (id = 1),
  versi INT UNSIGNED NOT NULL DEFAULT 1,
  simulasi BOOLEAN NOT NULL DEFAULT TRUE,
  nama VARCHAR(100) NOT NULL,
  skenario TEXT NOT NULL,
  zona_waktu VARCHAR(40) NOT NULL DEFAULT 'Asia/Jakarta',
  pilihan_sekolah VARCHAR(24) NOT NULL DEFAULT 'semua',
  pilihan_tahun_ajaran VARCHAR(16) NOT NULL,
  pilihan_bulan CHAR(7) NOT NULL
) ENGINE=InnoDB;

-- B. Daftar unit sekolah di bawah naungan Yayasan (contoh: SMK, SMA, SMP, SD).
CREATE TABLE IF NOT EXISTS yayasan_sekolah (
  id VARCHAR(24) PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  jenjang VARCHAR(16) NOT NULL,
  kepala VARCHAR(80) NOT NULL,
  email VARCHAR(120) NOT NULL,
  alamat VARCHAR(200) NOT NULL,
  urutan INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- C. Rekap jumlah siswa, guru, dan rombel per sekolah untuk setiap tahun ajaran.
CREATE TABLE IF NOT EXISTS yayasan_rekap_tahunan (
  tahun_ajaran VARCHAR(16) NOT NULL,
  sekolah_id VARCHAR(24) NOT NULL,
  siswa INT UNSIGNED NOT NULL,
  guru INT UNSIGNED NOT NULL,
  rombel INT UNSIGNED NOT NULL,
  PRIMARY KEY (tahun_ajaran, sekolah_id),
  CONSTRAINT fk_yt_sekolah FOREIGN KEY (sekolah_id) REFERENCES yayasan_sekolah(id)
) ENGINE=InnoDB;

-- D. Induk laporan bulanan per sekolah, tahun ajaran, dan bulan (format YYYY-MM).
-- Bagian kas, SPP, dan akademik dipisah ke tabel anak agar laporan yang baru sebagian tetap sah disimpan.
CREATE TABLE IF NOT EXISTS yayasan_laporan_bulanan (
  sekolah_id VARCHAR(24) NOT NULL,
  tahun_ajaran VARCHAR(16) NOT NULL,
  bulan CHAR(7) NOT NULL,
  diperbarui_pada DATETIME(3) NULL,
  PRIMARY KEY (sekolah_id, tahun_ajaran, bulan),
  INDEX ix_ylb_periode (tahun_ajaran, bulan),
  CONSTRAINT fk_ylb_sekolah FOREIGN KEY (sekolah_id) REFERENCES yayasan_sekolah(id)
) ENGINE=InnoDB;

-- E. Rincian arus kas bulanan per sekolah (memakai BIGINT agar nominal Rupiah besar aman).
CREATE TABLE IF NOT EXISTS yayasan_kas_bulanan (
  sekolah_id VARCHAR(24) NOT NULL,
  tahun_ajaran VARCHAR(16) NOT NULL,
  bulan CHAR(7) NOT NULL,
  saldo_awal BIGINT NOT NULL,
  pemasukan BIGINT NOT NULL,
  pengeluaran BIGINT NOT NULL,
  PRIMARY KEY (sekolah_id, tahun_ajaran, bulan),
  CONSTRAINT fk_ykb_laporan FOREIGN KEY (sekolah_id, tahun_ajaran, bulan)
    REFERENCES yayasan_laporan_bulanan(sekolah_id, tahun_ajaran, bulan)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- F. Rincian status tagihan SPP bulanan per sekolah.
CREATE TABLE IF NOT EXISTS yayasan_spp_bulanan (
  sekolah_id VARCHAR(24) NOT NULL,
  tahun_ajaran VARCHAR(16) NOT NULL,
  bulan CHAR(7) NOT NULL,
  lunas INT UNSIGNED NOT NULL,
  belum_jatuh_tempo INT UNSIGNED NOT NULL,
  menunggak INT UNSIGNED NOT NULL,
  tarif INT UNSIGNED NOT NULL,
  PRIMARY KEY (sekolah_id, tahun_ajaran, bulan),
  CONSTRAINT fk_ysb_laporan FOREIGN KEY (sekolah_id, tahun_ajaran, bulan)
    REFERENCES yayasan_laporan_bulanan(sekolah_id, tahun_ajaran, bulan)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- G. Rincian indikator akademik bulanan per sekolah (pembilang dan penyebut disimpan utuh untuk agregasi berbobot).
CREATE TABLE IF NOT EXISTS yayasan_akademik_bulanan (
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
  CONSTRAINT fk_yab_laporan FOREIGN KEY (sekolah_id, tahun_ajaran, bulan)
    REFERENCES yayasan_laporan_bulanan(sekolah_id, tahun_ajaran, bulan)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- H. View gabungan untuk memudahkan pemeriksaan data bulanan Yayasan di MariaDB.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW rekap_bulanan_yayasan AS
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
  FROM yayasan_laporan_bulanan lb
  JOIN yayasan_sekolah s
    ON s.id = lb.sekolah_id
  LEFT JOIN yayasan_kas_bulanan k
    ON k.sekolah_id = lb.sekolah_id
   AND k.tahun_ajaran = lb.tahun_ajaran
   AND k.bulan = lb.bulan
  LEFT JOIN yayasan_spp_bulanan sp
    ON sp.sekolah_id = lb.sekolah_id
   AND sp.tahun_ajaran = lb.tahun_ajaran
   AND sp.bulan = lb.bulan
  LEFT JOIN yayasan_akademik_bulanan ak
    ON ak.sekolah_id = lb.sekolah_id
   AND ak.tahun_ajaran = lb.tahun_ajaran
   AND ak.bulan = lb.bulan;
