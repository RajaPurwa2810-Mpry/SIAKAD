-- Skema calon basis data untuk SATU sekolah. Uji di database SQLite kosong.
-- Lihat docs/INTEGRASI.md sebelum mengganti penyimpanan demo.
PRAGMA foreign_keys = ON;
CREATE TABLE akun (
  id INTEGER PRIMARY KEY, nama TEXT NOT NULL, login TEXT NOT NULL UNIQUE,
  sandi_hash TEXT NOT NULL,
  peran TEXT NOT NULL CHECK (peran IN ('Guru','Siswa','Orang tua','Operator','Kepala sekolah','Yayasan','Super admin')),
  aktif INTEGER NOT NULL DEFAULT 1 CHECK(aktif IN(0,1))
);
CREATE TABLE siswa (
  id INTEGER PRIMARY KEY REFERENCES akun(id), nis TEXT NOT NULL UNIQUE
);
CREATE TABLE wali_anak (
  wali_id INTEGER NOT NULL REFERENCES akun(id), siswa_id INTEGER NOT NULL REFERENCES siswa(id),
  PRIMARY KEY(wali_id,siswa_id)
);
CREATE TABLE rombel (
  id INTEGER PRIMARY KEY, nama TEXT NOT NULL, periode TEXT NOT NULL, UNIQUE(nama,periode)
);
CREATE TABLE anggota_rombel (
  rombel_id INTEGER NOT NULL REFERENCES rombel(id), siswa_id INTEGER NOT NULL REFERENCES siswa(id),
  PRIMARY KEY(rombel_id,siswa_id)
);
CREATE TABLE kelas (
  id INTEGER PRIMARY KEY, guru_id INTEGER NOT NULL REFERENCES akun(id),
  rombel_id INTEGER REFERENCES rombel(id), nama TEXT NOT NULL COLLATE NOCASE,
  periode TEXT NOT NULL, arsip INTEGER NOT NULL DEFAULT 0 CHECK (arsip IN(0,1))
);
CREATE UNIQUE INDEX kelas_aktif ON kelas(guru_id,nama,periode,coalesce(rombel_id,-1)) WHERE arsip=0;
CREATE TABLE anggota_tambahan (
  kelas_id INTEGER NOT NULL REFERENCES kelas(id), siswa_id INTEGER NOT NULL REFERENCES siswa(id),
  metode TEXT NOT NULL CHECK(metode IN ('guru','undangan')), masuk_pada INTEGER NOT NULL,
  PRIMARY KEY(kelas_id,siswa_id)
);
-- UNION mencegah duplikat jika keanggotaan muncul dari dua jalur.
CREATE VIEW anggota_kelas AS
 SELECT k.id AS kelas_id,ar.siswa_id FROM kelas k JOIN anggota_rombel ar ON k.rombel_id=ar.rombel_id
 UNION SELECT kelas_id,siswa_id FROM anggota_tambahan;
CREATE TABLE undangan (
  kelas_id INTEGER PRIMARY KEY REFERENCES kelas(id), kode_hash TEXT NOT NULL UNIQUE,
  kedaluwarsa INTEGER NOT NULL, ditutup INTEGER
);
CREATE TABLE konten (
  id INTEGER PRIMARY KEY,kelas_id INTEGER NOT NULL REFERENCES kelas(id),
  jenis TEXT NOT NULL CHECK(jenis IN ('Materi','Kisi-kisi','Tugas','Ujian')),
  judul TEXT NOT NULL, isi TEXT NOT NULL,tenggat INTEGER
);
CREATE TABLE jawaban (
  konten_id INTEGER NOT NULL REFERENCES konten(id),siswa_id INTEGER NOT NULL REFERENCES siswa(id),
  isi TEXT NOT NULL, dikirim INTEGER NOT NULL, nilai INTEGER CHECK(typeof(nilai)='null' OR (typeof(nilai)='integer' AND nilai BETWEEN 0 AND 100)),
  catatan TEXT, PRIMARY KEY(konten_id,siswa_id)
);
CREATE TABLE pembayaran (
  id INTEGER PRIMARY KEY,siswa_id INTEGER NOT NULL REFERENCES siswa(id),
  judul TEXT NOT NULL,jumlah_rupiah INTEGER NOT NULL CHECK(jumlah_rupiah>=0),dibayar INTEGER NOT NULL
);
CREATE TABLE aktivitas (
  id INTEGER PRIMARY KEY,akun_id INTEGER NOT NULL REFERENCES akun(id),
  waktu INTEGER NOT NULL, tindakan TEXT NOT NULL, objek TEXT
);
CREATE INDEX per_siswa ON jawaban(siswa_id);
CREATE INDEX spp_siswa ON pembayaran(siswa_id);
CREATE VIEW hasil_wali AS
 SELECT w.wali_id,j.siswa_id,k.judul,k.jenis,k.kelas_id,j.nilai,j.catatan
 FROM wali_anak w JOIN jawaban j ON j.siswa_id=w.siswa_id
 JOIN konten k ON k.id=j.konten_id WHERE j.nilai IS NOT NULL;
