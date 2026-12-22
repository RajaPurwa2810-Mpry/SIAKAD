-- SIAKAD 0.3 · satu sekolah dan satu periode demo.
-- ID eksternal tetap sama saat pindah perangkat. Semua tanggal dan jam disimpan dalam UTC.
-- Pernyataan dipisahkan oleh tanda titik koma pada akhir baris.

-- A. Identitas. Akun di sini hanya profil pengujian, tanpa kredensial login.
CREATE TABLE IF NOT EXISTS akun (
  id VARCHAR(40) PRIMARY KEY,
  nama VARCHAR(80) NOT NULL,
  peran ENUM('Guru','Siswa','Orang tua','Operator','Kepala sekolah','Yayasan','Super admin') NOT NULL,
  UNIQUE KEY uq_nama_peran_demo (peran, nama)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS siswa (
  id VARCHAR(40) PRIMARY KEY,
  nis VARCHAR(32) NOT NULL UNIQUE,
  CONSTRAINT fk_siswa_akun FOREIGN KEY (id) REFERENCES akun(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wali_anak (
  wali_id VARCHAR(40) NOT NULL,
  siswa_id VARCHAR(40) NOT NULL,
  PRIMARY KEY (wali_id, siswa_id),
  CONSTRAINT fk_wali FOREIGN KEY (wali_id) REFERENCES akun(id),
  CONSTRAINT fk_anak FOREIGN KEY (siswa_id) REFERENCES siswa(id)
) ENGINE=InnoDB;

-- B. Rombel adalah kelompok resmi dari operator. Kelas dibuat guru.
CREATE TABLE IF NOT EXISTS rombel (
  id VARCHAR(40) PRIMARY KEY,
  nama VARCHAR(35) NOT NULL,
  periode VARCHAR(24) NOT NULL,
  urutan INT NOT NULL,
  UNIQUE KEY uq_rombel (periode, nama)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS anggota_rombel (
  rombel_id VARCHAR(40) NOT NULL,
  siswa_id VARCHAR(40) NOT NULL,
  PRIMARY KEY (rombel_id, siswa_id),
  UNIQUE KEY uq_satu_rombel_demo (siswa_id),
  CONSTRAINT fk_ar_rombel FOREIGN KEY (rombel_id) REFERENCES rombel(id),
  CONSTRAINT fk_ar_siswa FOREIGN KEY (siswa_id) REFERENCES siswa(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS kelas (
  id VARCHAR(40) PRIMARY KEY,
  guru_id VARCHAR(40) NOT NULL,
  rombel_id VARCHAR(40) NULL COMMENT 'NULL untuk kelas mandiri',
  nama VARCHAR(60) NOT NULL,
  periode VARCHAR(24) NOT NULL,
  sampul TINYINT UNSIGNED NOT NULL CHECK (sampul BETWEEN 0 AND 5),
  arsip BOOLEAN NOT NULL DEFAULT FALSE,
  urutan INT NOT NULL,
  kunci_aktif VARCHAR(40) AS (IF(arsip, NULL, COALESCE(rombel_id, ''))) STORED,
  UNIQUE KEY uq_kelas_aktif (guru_id, periode, nama, kunci_aktif),
  CONSTRAINT fk_kelas_guru FOREIGN KEY (guru_id) REFERENCES akun(id),
  CONSTRAINT fk_kelas_rombel FOREIGN KEY (rombel_id) REFERENCES rombel(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS anggota_tambahan (
  kelas_id VARCHAR(40) NOT NULL,
  siswa_id VARCHAR(40) NOT NULL,
  metode ENUM('guru','undangan','impor') NOT NULL,
  masuk_pada DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (kelas_id, siswa_id),
  CONSTRAINT fk_at_kelas FOREIGN KEY (kelas_id) REFERENCES kelas(id),
  CONSTRAINT fk_at_siswa FOREIGN KEY (siswa_id) REFERENCES siswa(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS undangan (
  kelas_id VARCHAR(40) PRIMARY KEY,
  kode CHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  kedaluwarsa DATETIME(3) NOT NULL,
  CONSTRAINT fk_undangan_kelas FOREIGN KEY (kelas_id) REFERENCES kelas(id)
) ENGINE=InnoDB;

-- C. Pembelajaran. Maksimal satu jawaban untuk setiap pasangan siswa dan konten.
CREATE TABLE IF NOT EXISTS konten (
  id VARCHAR(40) PRIMARY KEY,
  kelas_id VARCHAR(40) NOT NULL,
  jenis ENUM('Materi','Kisi-kisi','Tugas','Ujian') NOT NULL,
  judul VARCHAR(80) NOT NULL,
  isi TEXT NOT NULL,
  tenggat DATETIME(3) NULL,
  urutan INT NOT NULL,
  CONSTRAINT fk_konten_kelas FOREIGN KEY (kelas_id) REFERENCES kelas(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS jawaban (
  konten_id VARCHAR(40) NOT NULL,
  siswa_id VARCHAR(40) NOT NULL,
  isi TEXT NOT NULL,
  dikirim DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (konten_id, siswa_id),
  CONSTRAINT fk_jawaban_konten FOREIGN KEY (konten_id) REFERENCES konten(id),
  CONSTRAINT fk_jawaban_siswa FOREIGN KEY (siswa_id) REFERENCES siswa(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS nilai (
  konten_id VARCHAR(40) NOT NULL,
  siswa_id VARCHAR(40) NOT NULL,
  guru_id VARCHAR(40) NOT NULL,
  skor TINYINT UNSIGNED NOT NULL CHECK (skor <= 100),
  catatan VARCHAR(500) NOT NULL DEFAULT '',
  diperbarui DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (konten_id, siswa_id),
  CONSTRAINT fk_nilai_jawaban FOREIGN KEY (konten_id, siswa_id) REFERENCES jawaban(konten_id, siswa_id),
  CONSTRAINT fk_nilai_guru FOREIGN KEY (guru_id) REFERENCES akun(id)
) ENGINE=InnoDB;

-- D. Riwayat dan revisi data.
CREATE TABLE IF NOT EXISTS pembayaran (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  siswa_id VARCHAR(40) NOT NULL,
  judul VARCHAR(100) NOT NULL,
  jumlah_rupiah INT UNSIGNED NOT NULL,
  dibayar DATE NOT NULL,
  CONSTRAINT fk_bayar_siswa FOREIGN KEY (siswa_id) REFERENCES siswa(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS aktivitas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  waktu DATETIME(3) NOT NULL,
  peran VARCHAR(25) NOT NULL,
  tindakan TEXT NOT NULL,
  INDEX ix_waktu (waktu)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS status_aplikasi (
  id TINYINT PRIMARY KEY CHECK (id = 1),
  revisi INT UNSIGNED NOT NULL,
  sumber VARCHAR(30) NOT NULL,
  dibuat DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

-- E. View untuk pengecekan dan laporan tim.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW anggota_kelas AS
  SELECT k.id AS kelas_id, ar.siswa_id
  FROM kelas k JOIN anggota_rombel ar ON ar.rombel_id = k.rombel_id
  UNION
  SELECT kelas_id, siswa_id FROM anggota_tambahan;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW hasil_wali AS
  SELECT w.wali_id, n.siswa_id, k.kelas_id, k.judul, n.skor, n.catatan
  FROM wali_anak w
  JOIN nilai n ON n.siswa_id = w.siswa_id
  JOIN konten k ON k.id = n.konten_id;
