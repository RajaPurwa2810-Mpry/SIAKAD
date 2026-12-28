// Uji unit, skenario data edge-case, dan HTTP lokal terisolasi untuk modul Dashboard Yayasan.
// TIDAK menyentuh database MariaDB, .env, migrasi, atau server utama tim.

import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { inflateRawSync } from "node:zlib";
import { buatSumberSimulasi, muatFixtureMentah } from "../db/yayasan/sumber-simulasi.js";
import { buatSumberMariaDb, bacaSnapshotYayasan } from "../db/yayasan/sumber-mariadb.js";
import { ambilPilihan, hitungRingkasan, hitungDetailSekolah } from "../db/yayasan/hitung.js";
import { buatHandlerYayasan } from "../db/yayasan/handler.js";
import { buatServerPreviewYayasan } from "../scripts/preview-yayasan.js";
import {
  parsePreferensiTampilan,
  bacaPreferensiTampilan,
  simpanPreferensiTampilan,
  PREFERENSI_BAWAAN,
} from "../src/yayasan/format.js";
import { cariKontenBantuan } from "../src/yayasan/kontenBantuan.js";

// Pembaca arsip ZIP sederhana untuk memverifikasi keabsahan berkas .xlsx hasil ekspor.
function bacaEntriZip(buf) {
  assert.equal(buf[0], 0x50, "Harus diawali tanda tangan ZIP 'P'");
  assert.equal(buf[1], 0x4b, "Harus diawali tanda tangan ZIP 'K'");
  const hasil = new Map();
  let off = 0;
  while (off + 30 <= buf.length && buf.readUInt32LE(off) === 0x04034b50) {
    const compMethod = buf.readUInt16LE(off + 8);
    const compSize = buf.readUInt32LE(off + 18);
    const nameLen = buf.readUInt16LE(off + 26);
    const extraLen = buf.readUInt16LE(off + 28);
    const name = buf.subarray(off + 30, off + 30 + nameLen).toString("utf8");
    const dataStart = off + 30 + nameLen + extraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);
    const raw = compMethod === 8 ? inflateRawSync(compData) : compData;
    hasil.set(name, raw.toString("utf8"));
    off = dataStart + compSize;
  }
  return hasil;
}

test("Acuan angka Desember 2026 (semua sekolah) cocok persis dan dihitung otomatis", () => {
  const sumber = buatSumberSimulasi();
  const r = hitungRingkasan(sumber, { sekolah: "semua", tahunAjaran: "2026/2027", bulan: "2026-12" });

  assert.equal(r.simulasi, true);
  assert.equal(r.statusData, "lengkap");
  assert.equal(r.kpi.kartuPertama.id, "sekolah");
  assert.equal(r.kpi.kartuPertama.nilai, 4);

  // Siswa, guru, rombel & pertumbuhan tahunan
  assert.equal(r.siswaGuru.siswa, 2486);
  assert.equal(r.siswaGuru.siswaLalu, 2360);
  assert.equal(r.siswaGuru.siswaDelta, 126);
  assert.ok(Math.abs(r.siswaGuru.siswaDeltaPersen - (126 / 2360) * 100) < 1e-9);
  assert.equal(r.siswaGuru.guru, 168);
  assert.equal(r.siswaGuru.rombel, 79);

  const smk = r.siswaGuru.perSekolah.find((s) => s.id === "smk");
  const sd = r.siswaGuru.perSekolah.find((s) => s.id === "sd");
  assert.equal(smk.siswaDelta, 70);
  assert.equal(sd.siswaDelta, -10);

  // Kas Desember 2026
  assert.equal(r.kas.saldoAwal, 450_000_000);
  assert.equal(r.kas.pemasukan, 195_000_000);
  assert.equal(r.kas.pengeluaran, 162_500_000);
  assert.equal(r.kas.selisih, 32_500_000);
  assert.equal(r.kas.saldoAkhir, 482_500_000);

  // Tren kas Juli-Desember 2026
  assert.deepEqual(
    r.grafik.kasBulanan.map((b) => b.pemasukan / 1_000_000),
    [180, 165, 190, 175, 210, 195],
  );
  assert.deepEqual(
    r.grafik.kasBulanan.map((b) => b.pengeluaran / 1_000_000),
    [145, 150, 155, 182, 170, 162.5],
  );

  // SMP defisit Rp5 juta tidak tertutup surplus gabungan
  const smp = r.tabelSekolah.find((s) => s.id === "smp");
  assert.equal(smp.selisihKas, -5_000_000);
  assert.equal(smp.saldoAkhir, 82_000_000);
  assert.ok(r.peringatan.some((p) => p.kategori === "keuangan" && p.sekolahId === "smp"));

  assert.doesNotMatch(r.peringatan.find((p) => p.kategori === "keuangan").judulRingkas, /bulan ini/i);
  assert.match(r.peringatan.find((p) => p.kategori === "akademik").penjelasan, /November 2026/);
  assert.match(r.peringatan.find((p) => p.kategori === "spp").penjelasan, /Total tunggakan/);
  assert.equal(r.kasTerbatas, false);

  // SPP Desember 2026
  assert.equal(r.spp.lunas, 2050);
  assert.equal(r.spp.belumJatuhTempo, 250);
  assert.equal(r.spp.menunggak, 186);
  assert.equal(r.spp.nominalTunggakan, 13_140_000);
  assert.equal(r.spp.pembayaranTercatat + r.spp.sisaBelumDibayar, r.spp.totalTagihan);
  assert.ok(r.peringatan.some((p) => p.kategori === "spp" && p.sekolahId === "smk"));

  // Kehadiran berbobot + penurunan SMA dalam poin persentase
  assert.equal(r.akademik.hadir, 46006);
  assert.equal(r.akademik.kesempatanHadir, 49720);
  assert.ok(Math.abs(r.akademik.kehadiranPersen - (46006 / 49720) * 100) < 1e-9);
  const smaAk = r.akademik.perSekolah.find((s) => s.id === "sma");
  assert.ok(Math.abs(smaAk.kehadiranPersen - 86) < 0.01);
  assert.ok(Math.abs(smaAk.perubahanBulanLalu.kehadiranPp - -8) < 0.01);
  assert.ok(r.peringatan.some((p) => p.kategori === "akademik" && p.sekolahId === "sma"));
});

test("Persentase gabungan dihitung berbobot (total pembilang / total penyebut), bukan rata-rata persen", () => {
  const klon = muatFixtureMentah();
  // Ubah bulan 2026-12: SMK punya kesempatan sangat besar (90%), SD sangat kecil (50%)
  for (const row of klon.bulanan) {
    if (row.bulan !== "2026-12") continue;
    if (row.sekolah === "smk") {
      row.akademik.hadir = 9000;
      row.akademik.kesempatanHadir = 10000; // 90%
    } else if (row.sekolah === "sma") {
      row.akademik.hadir = 900;
      row.akademik.kesempatanHadir = 1000; // 90%
    } else if (row.sekolah === "smp") {
      row.akademik.hadir = 900;
      row.akademik.kesempatanHadir = 1000; // 90%
    } else if (row.sekolah === "sd") {
      row.akademik.hadir = 50;
      row.akademik.kesempatanHadir = 100; // 50%
    }
  }
  const r = hitungRingkasan(buatSumberSimulasi(klon), {
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });
  const berbobot = ((9000 + 900 + 900 + 50) / (10000 + 1000 + 1000 + 100)) * 100; // 89.669%
  const rataSederhana = (90 + 90 + 90 + 50) / 4; // 80%
  assert.ok(Math.abs(r.akademik.kehadiranPersen - berbobot) < 1e-9);
  assert.ok(Math.abs(r.akademik.kehadiranPersen - rataSederhana) > 5);
});

test("Filter per sekolah mengganti kartu Sekolah jadi Rombel dan donat jadi perbandingan tahunan", () => {
  const sumber = buatSumberSimulasi();
  for (const id of ["smk", "sma", "smp", "sd"]) {
    const r = hitungRingkasan(sumber, { sekolah: id, tahunAjaran: "2026/2027", bulan: "2026-12" });
    assert.equal(r.kpi.kartuPertama.id, "rombel");
    assert.equal(r.grafik.persebaranSiswa.mode, "perbandingan-tahunan");
    assert.equal(r.tabelSekolah.length, 1);
    assert.equal(r.tabelSekolah[0].id, id);
  }
  // Juli tidak punya pembanding bulan lalu di tahun ajaran yang sama
  const juli = hitungRingkasan(sumber, { sekolah: "semua", tahunAjaran: "2026/2027", bulan: "2026-07" });
  assert.equal(juli.kas.pembandingBulanLalu, null);
  assert.ok(juli.kas.alasanTanpaPembanding.includes("Juli"));
  assert.equal(juli.grafik.kasBulanan.length, 1);

  // Tahun ajaran 2025/2026 menampilkan 4 tahun riwayat (2022/2023..2025/2026) tanpa mengarang
  const thLalu = hitungRingkasan(sumber, { sekolah: "semua", tahunAjaran: "2025/2026", bulan: "2025-12" });
  assert.equal(thLalu.grafik.trenSiswa.length, 4);
  assert.equal(thLalu.siswaGuru.siswa, 2360);
});

test("Skenario data sebagian (kas SD hilang): sembunyikan total penuh dan beri label Data 3 dari 4 sekolah", () => {
  const klon = muatFixtureMentah();
  const barisSd = klon.bulanan.find((b) => b.bulan === "2026-12" && b.sekolah === "sd");
  barisSd.kas = null;

  const r = hitungRingkasan(buatSumberSimulasi(klon), {
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });

  assert.equal(r.statusData, "sebagian");
  assert.equal(r.kas.cakupan.lengkap, false);
  assert.equal(r.kas.cakupan.label, "Data 3 dari 4 sekolah");
  assert.deepEqual(r.kas.cakupan.sekolahKurang, ["SD Nusantara"]);
  // Saldo penuh tidak boleh ditampilkan sebagai lengkap
  assert.equal(r.kas.saldoAkhir, null);
  assert.equal(r.kpi.saldoKas.nilai, null);
  // Subtotal tersedia tetap ada dengan label cakupan jelas
  assert.equal(r.kas.subtotalTersedia.labelCakupan, "Data 3 dari 4 sekolah");
  assert.equal(r.kas.subtotalTersedia.saldoAkhir, 482_500_000 - (84_000_000 + 35_000_000 - 29_500_000));
  // SD tidak boleh tampil sebagai Rp0
  const sdRow = r.tabelSekolah.find((s) => s.id === "sd");
  assert.equal(sdRow.selisihKas, null);
  assert.equal(sdRow.saldoAkhir, null);
  assert.equal(sdRow.status, "data-kurang");
  assert.ok(r.peringatan.some((p) => p.kategori === "kelengkapan" && p.sekolahId === "sd"));

  // Pastikan data default asli tetap utuh tidak tercemar
  const asli = hitungRingkasan(buatSumberSimulasi(), { sekolah: "semua", tahunAjaran: "2026/2027", bulan: "2026-12" });
  assert.equal(asli.statusData, "lengkap");
  assert.equal(asli.kas.saldoAkhir, 482_500_000);
});

test("Skenario nilai nol sah vs penyebut 0/0 (Belum ada data)", () => {
  const klon = muatFixtureMentah();
  for (const row of klon.bulanan) {
    if (row.bulan !== "2026-12") continue;
    const total = row.spp.lunas + row.spp.belumJatuhTempo + row.spp.menunggak;
    row.spp.lunas = total;
    row.spp.belumJatuhTempo = 0;
    row.spp.menunggak = 0;
    row.akademik.jawabanMasuk = 0;
    row.akademik.jawabanDinilai = 0;
    row.akademik.totalSkor = 0;
  }
  const r = hitungRingkasan(buatSumberSimulasi(klon), {
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });
  // Nol yang sah tetap 0 (bukan null)
  assert.equal(r.spp.menunggak, 0);
  assert.equal(r.spp.nominalTunggakan, 0);
  assert.equal(r.spp.persenMenunggak, 0);
  // 0/0 wajib null (Belum ada data), bukan NaN atau 0
  assert.equal(r.akademik.proporsiDinilaiPersen, null);
  assert.equal(r.akademik.rataNilai, null);
});

test("Skenario data bulanan kosong tidak memalsukan nilai nol", () => {
  const klon = muatFixtureMentah();
  klon.bulanan = [];
  const r = hitungRingkasan(buatSumberSimulasi(klon), {});
  assert.equal(r.statusData, "kosong");
  assert.equal(r.kas.saldoAkhir, null);
  assert.equal(r.spp.nominalTunggakan, null);
  assert.equal(r.akademik.kehadiranPersen, null);
});

test("Kombinasi filter tidak valid ditolak dengan kode 400", () => {
  const sumber = buatSumberSimulasi();
  assert.throws(
    () => hitungRingkasan(sumber, { sekolah: "tk", tahunAjaran: "2026/2027", bulan: "2026-12" }),
    (e) => e.status === 400,
  );
  assert.throws(
    () => hitungRingkasan(sumber, { sekolah: "semua", tahunAjaran: "2022/2023", bulan: "2022-12" }),
    (e) => e.status === 400,
  );
  assert.throws(
    () => hitungRingkasan(sumber, { sekolah: "semua", tahunAjaran: "2025/2026", bulan: "2026-12" }),
    (e) => e.status === 400,
  );
  assert.throws(() => hitungDetailSekolah(sumber, "tidak-ada", {}), (e) => e.status === 400);

  // Pilihan utama hanya menampilkan tahun ajaran yang punya laporan bulanan
  const pil = ambilPilihan(sumber);
  assert.deepEqual(pil.tahunAjaran, ["2026/2027", "2025/2026"]);
});

test("Server HTTP preview Yayasan: endpoint JSON, validasi, detail, ekspor XLSX valid, dan keamanan aset", async () => {
  const server = buatServerPreviewYayasan({ port: 0 });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Status & Pilihan
    const resPilihan = await fetch(`${base}/api/yayasan/pilihan`);
    assert.equal(resPilihan.status, 200);
    const pil = await resPilihan.json();
    assert.equal(pil.simulasi, true);
    assert.equal(pil.sekolah.length, 4);

    // 2. Ringkasan default + pastikan tidak ada data pribadi siswa / skenarioUji bocor
    const resRing = await fetch(`${base}/api/yayasan/ringkasan?sekolah=semua&tahunAjaran=2026%2F2027&bulan=2026-12`);
    assert.equal(resRing.status, 200);
    const teksRing = await resRing.text();
    assert.ok(!teksRing.includes("skenarioUji"));
    assert.ok(!teksRing.includes("Nadia Utami"));
    assert.ok(!teksRing.includes("DEMO-00001"));
    const ring = JSON.parse(teksRing);
    assert.equal(ring.kas.saldoAkhir, 482_500_000);
    assert.equal(ring.kas.perSekolah.length, 4);

    // 3. Detail sekolah SMP
    const resSmp = await fetch(`${base}/api/yayasan/sekolah/smp?tahunAjaran=2026%2F2027&bulan=2026-12`);
    assert.equal(resSmp.status, 200);
    const smp = await resSmp.json();
    assert.equal(smp.profilSekolah.nama, "SMP Nusantara");
    assert.equal(smp.kas.selisih, -5_000_000);

    // 4. Validasi error 400
    const resSalah = await fetch(`${base}/api/yayasan/ringkasan?sekolah=semua&tahunAjaran=2025%2F2026&bulan=2026-12`);
    assert.equal(resSalah.status, 400);

    // 5. Ekspor XLSX asli (ZIP + OOXML + angka numerik)
    for (const jenis of ["ringkasan", "keuangan", "akademik", "siswa-guru"]) {
      const resXlsx = await fetch(
        `${base}/api/yayasan/ekspor?jenis=${jenis}&sekolah=semua&tahunAjaran=2026%2F2027&bulan=2026-12`,
      );
      assert.equal(resXlsx.status, 200);
      assert.equal(
        resXlsx.headers.get("content-type"),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      const buf = Buffer.from(await resXlsx.arrayBuffer());
      const entri = bacaEntriZip(buf);
      assert.ok(entri.has("[Content_Types].xml"));
      assert.ok(entri.has("xl/workbook.xml"));
      assert.ok(entri.has("xl/styles.xml"));
      assert.ok(entri.has("xl/worksheets/sheet1.xml"));
      const sheet1 = entri.get("xl/worksheets/sheet1.xml");
      assert.ok(sheet1.includes("DATA SIMULASI"));
      if (jenis === "ringkasan" || jenis === "keuangan") {
        assert.ok(sheet1.includes("<v>482500000</v>"), "Saldo akhir harus berupa angka numerik murni di XML");
        assert.ok(sheet1.includes("<v>13140000</v>"), "Tunggakan SPP harus berupa angka numerik murni di XML");
      }
      if (jenis === "siswa-guru") {
        assert.ok(sheet1.includes("<v>2486</v>"), "Total siswa harus berupa angka numerik murni di XML");
      }
    }

    // 6. Keamanan preview: tidak boleh menyajikan isi direktori repo di luar daftar izin
    for (const jalurTerlarang of ["/package.json", "/.env", "/server.js", "/db/yayasan/data-simulasi.json"]) {
      const res = await fetch(`${base}${jalurTerlarang}`);
      assert.equal(res.status, 404, `${jalurTerlarang} wajib ditolak 404`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Adaptor MariaDB Yayasan: baca data asli live, konversi BigInt, data sebagian NULL, dan galat 503 tanpa fallback", async () => {
  // Simulasikan koneksi MariaDB yang mengembalikan data live dari tabel sekolah + BIGINT
  const koneksiPalsu = {
    async query(sql) {
      if (sql.includes("FROM yayasan_profil")) {
        return [
          {
            versi: 1,
            simulasi: 0,
            mode_aktif: "asli",
            nama: "Yayasan Nusantara",
            skenario: "Data diambil langsung dari database MariaDB SIAKAD.",
            zona_waktu: "Asia/Jakarta",
            pilihan_sekolah: "semua",
            pilihan_tahun_ajaran: "2026/2027",
            pilihan_bulan: "",
          },
        ];
      }
      if (sql.includes("AS total_siswa")) {
        return [
          {
            total_siswa: 187n,
            total_guru: 1n,
            total_rombel: 6n,
            periode_aktif: "2026/2027 Ganjil",
            nama_kepsek: "Budi Santoso",
            tugas_wajib: 240n,
            aktivitas_terakhir: "2026-12-23 03:00:00.000",
            dibuat_pada: "2026-12-23 01:00:00.000",
          },
        ];
      }
      if (sql.includes("FROM yayasan_sekolah")) {
        return [
          { id: "smk", nama: "SMK Nusantara", jenjang: "SMK", kepala: "Budi Santoso", email: "", alamat: "" },
        ];
      }
      if (sql.includes("FROM yayasan_rekap_tahunan")) {
        return [];
      }
      if (sql.includes("FROM yayasan_laporan_bulanan")) {
        return [];
      }
      if (sql.includes("FROM pembayaran")) {
        return [
          {
            bulan: "2026-11",
            jumlah_lunas: 1n,
            total_rupiah: 250_000n,
            rata_tarif: 250_000n,
            tanggal_terakhir: "2026-11-05",
          },
        ];
      }
      if (sql.includes("FROM jawaban")) {
        return [
          {
            bulan: "2026-12",
            jawaban_masuk: 2n,
            jawaban_dinilai: 1n,
            total_skor: 90n,
            terakhir: "2026-12-22 06:39:06.706",
          },
        ];
      }
      return [];
    },
  };

  const snapshot = await bacaSnapshotYayasan(koneksiPalsu);
  assert.equal(snapshot.jenis, "mariadb");
  assert.equal(snapshot.ambilMetadata().simulasi, false);

  // Bulan Desember 2026: akademik live (jawaban/nilai), kas & SPP kosong (NULL -> statusData sebagian)
  const hasilDes = hitungRingkasan(snapshot, {
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });
  assert.equal(hasilDes.simulasi, false);
  assert.equal(hasilDes.siswaGuru.siswa, 187);
  assert.equal(hasilDes.siswaGuru.guru, 1);
  assert.equal(hasilDes.siswaGuru.rombel, 6);
  assert.equal(typeof hasilDes.siswaGuru.siswa, "number");
  assert.equal(hasilDes.statusData, "sebagian");
  assert.equal(hasilDes.kas.saldoAkhir, null);
  assert.equal(hasilDes.akademik.kehadiranPersen, null);
  assert.equal(hasilDes.akademik.jawabanMasuk, 2);
  assert.equal(hasilDes.akademik.jawabanDinilai, 1);
  assert.equal(hasilDes.akademik.rataNilai, 90);

  // Bulan November 2026: kas & SPP live dari tabel pembayaran dengan catatan keterbatasan jujur
  const hasilNov = hitungRingkasan(snapshot, {
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-11",
  });
  assert.equal(hasilNov.kasTerbatas, true);
  assert.equal(hasilNov.kas.pemasukan, 250_000);
  // Catatan uang masuk tidak membuktikan saldo akhir, pelunasan atau jumlah penunggak.
  assert.equal(hasilNov.kas.saldoAkhir, null);
  assert.equal(hasilNov.kas.pengeluaran, null);
  assert.equal(hasilNov.kas.selisih, null);
  assert.equal(hasilNov.grafik.kasBulanan.at(-1).selisih, null);
  assert.equal(hasilNov.tabelSekolah[0].selisihKas, null);
  assert.equal(hasilNov.spp.lunas, null);
  assert.equal(hasilNov.spp.menunggak, null);
  assert.ok(hasilNov.catatanSumber.some((s) => s.includes("1 siswa")));
  assert.ok(hasilNov.catatanSumber.length > 0, "Harus menyertakan catatan keterbatasan data operasional live");
  assert.ok(
    !hasilNov.kesimpulanOtomatis.spp.toLowerCase().includes("tidak ada siswa yang menunggak"),
    "Kesimpulan SPP live tanpa tabel tagihan tidak boleh mengklaim nol tunggakan",
  );

  // Uji handler HTTP saat MariaDB gagal terkoneksi: wajib 503, dilarang fallback ke data simulasi
  const poolGagal = {
    async getConnection() {
      const err = new Error("connect ECONNREFUSED");
      err.code = "ECONNREFUSED";
      throw err;
    },
  };

  const tanganiGagal = buatHandlerYayasan(buatSumberMariaDb(poolGagal));
  const server = createServer(async (req, res) => {
    await tanganiGagal(req, res);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/yayasan/ringkasan`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.ok(body.error.includes("MariaDB"));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Dua sekolah pada jenjang sama (2 SD) dihitung terpisah berdasarkan ID unik", () => {
  const klon = muatFixtureMentah();
  klon.sekolah = [
    { id: "sd-1", nama: "SD Nusantara 1", jenjang: "SD", kepala: "Siti Rahma", email: "", alamat: "" },
    { id: "sd-2", nama: "SD Nusantara 2", jenjang: "SD", kepala: "Rudi Hartono", email: "", alamat: "" },
  ];
  klon.tahunan = [
    { tahunAjaran: "2026/2027", sekolah: "sd-1", siswa: 120, guru: 10, rombel: 6 },
    { tahunAjaran: "2026/2027", sekolah: "sd-2", siswa: 81, guru: 8, rombel: 4 },
  ];
  klon.bulanan = [
    {
      tahunAjaran: "2026/2027",
      bulan: "2026-12",
      sekolah: "sd-1",
      diperbaruiPada: "2026-12-20T08:00:00+07:00",
      kas: { saldoAwal: 50_000_000, pemasukan: 20_000_000, pengeluaran: 15_000_000 },
      spp: { tarif: 150_000, lunas: 115, belumJatuhTempo: 5, menunggak: 0 },
      akademik: {
        hadir: 2280,
        kesempatanHadir: 2400,
        tugasWajib: 120,
        jawabanMasuk: 115,
        jawabanDinilai: 115,
        totalSkor: 9430,
      },
    },
    {
      tahunAjaran: "2026/2027",
      bulan: "2026-12",
      sekolah: "sd-2",
      diperbaruiPada: "2026-12-20T08:00:00+07:00",
      kas: null,
      spp: null,
      akademik: null,
    },
  ];

  const r = hitungRingkasan(buatSumberSimulasi(klon), {
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });

  assert.equal(r.kpi.kartuPertama.nilai, 2);
  assert.equal(r.kpi.kartuPertama.konteks, "SD Nusantara 1 & SD Nusantara 2");
  assert.equal(r.siswaGuru.siswa, 201);
  assert.equal(r.siswaGuru.perSekolah.find((s) => s.id === "sd-1").siswa, 120);
  assert.equal(r.siswaGuru.perSekolah.find((s) => s.id === "sd-2").siswa, 81);
  assert.equal(r.statusData, "sebagian");
  assert.equal(r.cakupan.kas.label, "Data 1 dari 2 sekolah");
  assert.deepEqual(r.cakupan.kas.sekolahKurang, ["SD Nusantara 2"]);
});

test("Hitung jumlah sekolah unik pada ringkasanPeringatan meski 1 sekolah memiliki >1 temuan", () => {
  const klon = muatFixtureMentah();
  // Fokus hanya 1 sekolah (SMP) dengan 2 temuan sekaligus: defisit kas dan kehadiran rendah
  const smpDes = klon.bulanan.find((b) => b.bulan === "2026-12" && b.sekolah === "smp");
  smpDes.akademik.hadir = 7000;
  smpDes.akademik.kesempatanHadir = 10000; // 70% (< 90%)

  const rSatu = hitungRingkasan(buatSumberSimulasi(klon), {
    sekolah: "smp",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });
  assert.ok(rSatu.peringatan.length >= 2);
  assert.equal(rSatu.ringkasanPeringatan.totalTemuan, rSatu.peringatan.length);
  assert.equal(rSatu.ringkasanPeringatan.jumlahSekolahTerdampak, 1);

  // Semua sekolah dengan >3 temuan
  const sdDes = klon.bulanan.find((b) => b.bulan === "2026-12" && b.sekolah === "sd");
  sdDes.kas.pengeluaran = sdDes.kas.pemasukan + 2_000_000;
  const rSemua = hitungRingkasan(buatSumberSimulasi(klon), {
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });
  assert.ok(rSemua.peringatan.length > 3);
  assert.equal(
    rSemua.ringkasanPeringatan.jumlahSekolahTerdampak,
    new Set(rSemua.peringatan.map((p) => p.sekolahId)).size,
  );
});

test("Migrasi preferensi tampilan lama, JSON rusak, dan storage diblokir tetap aman", () => {
  // Kunci lama mengandung modeTampilan & skalaTeks
  const migrasi = parsePreferensiTampilan(JSON.stringify({ modeTampilan: "ringkas", skalaTeks: "besar" }));
  assert.deepEqual(migrasi, {
    skalaTeks: "besar",
    tampilkanTooltip: true,
    grafikPilihan: "arus-kas",
  });
  assert.equal("modeTampilan" in migrasi, false);

  // JSON rusak kembali ke bawaan
  assert.deepEqual(parsePreferensiTampilan("{rusak:::"), PREFERENSI_BAWAAN);

  // Storage yang melempar error tidak mematahkan baca/simpan
  const storageDiblokir = {
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {
      throw new Error("QuotaExceededError");
    },
  };
  assert.deepEqual(bacaPreferensiTampilan(storageDiblokir), PREFERENSI_BAWAAN);
  assert.equal(simpanPreferensiTampilan({ skalaTeks: "sangat-besar" }, storageDiblokir), false);
});

test("Pencarian lokal Pusat Bantuan mendukung sinonim, abaikan kapital/spasi, dan tangani hasil kosong", () => {
  const resSpp = cariKontenBantuan("  SPP  ");
  assert.ok(resSpp.panduan.some((p) => p.id === "lihat-spp"));
  assert.ok(resSpp.kamus.some((k) => k.id === "spp"));

  const resUnduh = cariKontenBantuan("UNDUH");
  assert.ok(resUnduh.panduan.some((p) => p.id === "simpan-pdf"));
  assert.ok(resUnduh.panduan.some((p) => p.id === "unduh-excel"));

  const resPdf = cariKontenBantuan("pdf");
  assert.ok(resPdf.panduan.some((p) => p.id === "simpan-pdf"));

  const resKas = cariKontenBantuan("kas");
  assert.ok(resKas.kamus.some((k) => k.id === "defisit-kas"));

  const resKosong = cariKontenBantuan("kata-yang-tidak-ada-xyz999");
  assert.equal(resKosong.totalHasil, 0);

  const tanpaDemo = cariKontenBantuan("ganti akun demo", { sertakanDemo: false });
  const denganDemo = cariKontenBantuan("ganti akun demo", { sertakanDemo: true });
  assert.equal(tanpaDemo.panduan.some((p) => p.id === "panduan-mode-demo"), false);
  assert.equal(denganDemo.panduan.some((p) => p.id === "panduan-mode-demo"), true);
});
