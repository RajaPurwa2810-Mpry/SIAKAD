// Pengujian integrasi MariaDB untuk seluruh modul SIAKAD (inti sekolah + Dashboard Yayasan).
// Dijalankan setelah npm run setup. Perubahan data uji diakhiri rollback sehingga database tetap bersih.

import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { poolDB, transaksi } from "../db/koneksi.js";
import { handle } from "../db/layanan.js";
import {
  buatSumberMariaDb,
  bacaSnapshotYayasan,
  simpanLaporanBulananYayasan,
} from "../db/yayasan/sumber-mariadb.js";
import { hitungRingkasan } from "../db/yayasan/hitung.js";
import { buatHandlerYayasan } from "../db/yayasan/handler.js";

const pool = poolDB();
after(() => pool.end());

test("Mesin MariaDB, tabel inti, tabel Yayasan, dan view tersedia", async () => {
  const [baris] = await pool.query("SELECT VERSION() AS versi");
  assert.match(baris.versi, /MariaDB/i);

  // 15 tabel + 2 view dari migrasi 001, ditambah 7 tabel + 1 view dari migrasi 002
  const daftarTabel = await pool.query("SHOW FULL TABLES");
  assert(daftarTabel.length >= 25);

  await pool.query("SELECT * FROM hasil_wali LIMIT 1");
  await pool.query("SELECT * FROM anggota_kelas LIMIT 1");
  await pool.query("SELECT * FROM rekap_bulanan_yayasan LIMIT 1");
});

test("Ketujuh peran dapat memuat dashboard", async () => {
  const semuaPeran = [
    "Guru",
    "Siswa",
    "Orang tua",
    "Operator",
    "Yayasan",
    "Kepala sekolah",
    "Super admin",
  ];

  for (const role of semuaPeran) {
    const hasil = await handle(pool, { role });
    assert.equal(hasil.role, role);
    assert.equal(typeof hasil.revision, "number");
  }
});

test("Nama kiriman dari klien tidak mengubah hubungan wali", async () => {
  const [anak] = await pool.query(
    "SELECT a.nama FROM wali_anak w JOIN akun a ON w.siswa_id = a.id WHERE w.wali_id = 'wali' ORDER BY a.nama LIMIT 1",
  );

  const hasil = await handle(pool, { role: "Orang tua", student: "Siswa lain" });

  assert.equal(hasil.student, anak.nama);
  assert.deepEqual(hasil.people, []);
  assert(hasil.s.answers.every((a) => a.answer === "" && a.student === anak.nama));
  assert(hasil.s.payments.every((p) => p.student === anak.nama));
});

test("Rollback dan foreign key bekerja tanpa meninggalkan data uji", async () => {
  const idAcak = randomUUID();

  await assert.rejects(
    transaksi(pool, async (koneksi) => {
      await koneksi.query("INSERT INTO akun (id, nama, peran) VALUES (?, ?, 'Siswa')", [
        idAcak,
        idAcak,
      ]);
      // Sengaja memakai UUID berbeda agar foreign key ke tabel akun gagal dan memicu rollback
      await koneksi.query("INSERT INTO siswa (id, nis) VALUES (?, ?)", [
        randomUUID(),
        idAcak.slice(0, 24),
      ]);
    }),
    (err) => err.errno === 1452,
  );

  const sisaData = await pool.query("SELECT id FROM akun WHERE id = ?", [idAcak]);
  assert.equal(sisaData.length, 0);
});

test("Penyedia MariaDB Yayasan membaca data asli live dari tabel sekolah (bukan simulasi)", async () => {
  const [hitungDb] = await pool.query(`
    SELECT
      (SELECT COUNT(*) FROM siswa) AS siswa,
      (SELECT COUNT(*) FROM akun WHERE peran = 'Guru') AS guru,
      (SELECT COUNT(*) FROM rombel) AS rombel
  `);

  const sumberDb = buatSumberMariaDb(pool);
  const snapshot = await sumberDb.muatSnapshot();

  assert.equal(snapshot.jenis, "mariadb");
  assert.equal(snapshot.ambilMetadata().simulasi, false);

  const ringkasan = hitungRingkasan(snapshot, {});
  assert.equal(ringkasan.simulasi, false);
  assert.equal(ringkasan.siswaGuru.siswa, Number(hitungDb.siswa));
  assert.equal(ringkasan.siswaGuru.guru, Number(hitungDb.guru));
  assert.equal(ringkasan.siswaGuru.rombel, Number(hitungDb.rombel));
  assert.equal(typeof ringkasan.siswaGuru.siswa, "number");
});

test("Endpoint HTTP /api/yayasan/* melayani data asli langsung dari MariaDB", async () => {
  const tanganiYayasan = buatHandlerYayasan(buatSumberMariaDb(pool));
  const server = createServer(async (req, res) => {
    const ditangani = await tanganiYayasan(req, res);
    if (!ditangani) {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const resPilihan = await fetch(`${base}/api/yayasan/pilihan`);
    assert.equal(resPilihan.status, 200);
    const pilihan = await resPilihan.json();
    assert.equal(pilihan.simulasi, false);

    const resRingkasan = await fetch(`${base}/api/yayasan/ringkasan`);
    assert.equal(resRingkasan.status, 200);
    const data = await resRingkasan.json();
    assert.equal(data.simulasi, false);
    assert.ok(data.kas.perSekolah.length >= 1);

    const idPertama = pilihan.sekolah[0].id;
    const resDetail = await fetch(`${base}/api/yayasan/sekolah/${idPertama}`);
    assert.equal(resDetail.status, 200);
    const detail = await resDetail.json();
    assert.equal(detail.profilSekolah.id, idPertama);

    const resXlsx = await fetch(`${base}/api/yayasan/ekspor?jenis=ringkasan`);
    assert.equal(resXlsx.status, 200);
    const buf = Buffer.from(await resXlsx.arrayBuffer());
    assert.equal(buf[0], 0x50);
    assert.equal(buf[1], 0x4b);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Perubahan data siswa & laporan bulanan langsung terbaca di Yayasan dan bersih setelah rollback", async () => {
  const galatRollback = new Error("BATAL_UJI_YAYASAN");
  const [awal] = await pool.query("SELECT COUNT(*) AS siswa FROM siswa");
  const jumlahSiswaAwal = Number(awal.siswa);

  await assert.rejects(
    transaksi(pool, async (koneksi) => {
      // 1. Tambah 1 siswa sementara dan pastikan jumlah siswa Yayasan langsung naik +1
      const idSiswaBaru = randomUUID();
      await koneksi.query("INSERT INTO akun (id, nama, peran) VALUES (?, ?, 'Siswa')", [
        idSiswaBaru,
        `Siswa Uji ${idSiswaBaru.slice(0, 8)}`,
      ]);
      await koneksi.query("INSERT INTO siswa (id, nis) VALUES (?, ?)", [
        idSiswaBaru,
        `UJI-${idSiswaBaru.slice(0, 12)}`,
      ]);

      // 2. Simpan kas bulanan uji untuk Desember 2026 dan pastikan terbaca langsung
      await simpanLaporanBulananYayasan(koneksi, {
        sekolah: "smk",
        tahunAjaran: "2026/2027",
        bulan: "2026-12",
        kas: { saldoAwal: 1_000_000, pemasukan: 500_000, pengeluaran: 200_000 },
      });

      const snapshotUji = await bacaSnapshotYayasan(koneksi);
      const hasilUji = hitungRingkasan(snapshotUji, {
        sekolah: "semua",
        tahunAjaran: "2026/2027",
        bulan: "2026-12",
      });

      assert.equal(hasilUji.siswaGuru.siswa, jumlahSiswaAwal + 1);
      assert.equal(hasilUji.kas.saldoAkhir, 1_300_000);
      assert.equal(hasilUji.kas.selisih, 300_000);

      throw galatRollback;
    }),
    (err) => err === galatRollback,
  );

  // Pastikan setelah rollback, jumlah siswa kembali seperti semula
  const snapshotAkhir = await buatSumberMariaDb(pool).muatSnapshot();
  const hasilAkhir = hitungRingkasan(snapshotAkhir, {});
  assert.equal(hasilAkhir.siswaGuru.siswa, jumlahSiswaAwal);
});

test("Dual-Mode Yayasan di MariaDB: pindah Asli <-> Dummy via HTTP, data terpisah, dan pengaman kunci produksi", async () => {
  const [profilAwal] = await pool.query("SELECT mode_aktif FROM yayasan_profil WHERE id = 1");
  const modeSemula = profilAwal.mode_aktif || "asli";

  const sumberDb = buatSumberMariaDb(pool);
  const tanganiYayasan = buatHandlerYayasan(sumberDb);
  const server = createServer(async (req, res) => {
    const ditangani = await tanganiYayasan(req, res);
    if (!ditangani) {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Pindah ke Mode Dummy via POST /api/yayasan/mode
    const resKeDummy = await fetch(`${base}/api/yayasan/mode`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "dummy" }),
    });
    assert.equal(resKeDummy.status, 200);
    const bodyDummy = await resKeDummy.json();
    assert.equal(bodyDummy.modeData, "dummy");
    assert.equal(bodyDummy.simulasi, true);

    // 2. Pastikan data Mode Dummy benar-benar terbaca dari tabel yayasan_dummy_* (4 sekolah, 2486 siswa)
    const resRingDummy = await fetch(`${base}/api/yayasan/ringkasan`);
    assert.equal(resRingDummy.status, 200);
    const ringDummy = await resRingDummy.json();
    assert.equal(ringDummy.modeData, "dummy");
    assert.equal(ringDummy.simulasi, true);
    assert.equal(ringDummy.bisaGantiMode, true);
    assert.equal(ringDummy.kpi.kartuPertama.nilai, 4);
    assert.equal(ringDummy.siswaGuru.siswa, 2486);
    assert.equal(ringDummy.kas.saldoAkhir, 482_500_000);

    // 3. Pindah kembali ke Mode Asli via POST /api/yayasan/mode
    const resKeAsli = await fetch(`${base}/api/yayasan/mode`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "asli" }),
    });
    assert.equal(resKeAsli.status, 200);
    const bodyAsli = await resKeAsli.json();
    assert.equal(bodyAsli.modeData, "asli");
    assert.equal(bodyAsli.simulasi, false);

    // 4. Pastikan data asli tidak terpengaruh sama sekali oleh perpindahan mode
    const resRingAsli = await fetch(`${base}/api/yayasan/ringkasan`);
    assert.equal(resRingAsli.status, 200);
    const ringAsli = await resRingAsli.json();
    assert.equal(ringAsli.modeData, "asli");
    assert.equal(ringAsli.simulasi, false);
    assert.equal(ringAsli.kpi.kartuPertama.nilai, 1);

    // 5. Uji pengaman produksi: SIAKAD_YAYASAN_KUNCI_ASLI=1 menolak pindah ke dummy (403)
    process.env.SIAKAD_YAYASAN_KUNCI_ASLI = "1";
    try {
      const resTerkunci = await fetch(`${base}/api/yayasan/mode`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "dummy" }),
      });
      assert.equal(resTerkunci.status, 403);
    } finally {
      delete process.env.SIAKAD_YAYASAN_KUNCI_ASLI;
    }
  } finally {
    // Kembalikan mode database ke kondisi sebelum pengujian & hapus log uji
    await sumberDb.ubahMode(modeSemula);
    await pool.query(
      "DELETE FROM aktivitas WHERE peran = 'Yayasan' AND tindakan LIKE 'Mengubah mode Dashboard Yayasan%'",
    );
    await new Promise((resolve) => server.close(resolve));
  }
});
