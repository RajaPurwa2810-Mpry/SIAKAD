// Router API HTTP khusus modul Yayasan (dipakai bersama oleh server utama MariaDB dan server preview).
// Mendukung dua jenis penyedia data tanpa membaca .env atau membuka pool MariaDB secara langsung:
// 1. Penyedia MariaDB dual-mode asinkron (memiliki muatSnapshot, ubahMode, resetDummy) -> dipakai server.js.
// 2. Penyedia simulasi JSON sinkron -> dipakai oleh preview-yayasan.js dan uji unit tanpa database.

import { buatSumberSimulasi } from "./sumber-simulasi.js";
import { ambilPilihan, hitungRingkasan, hitungDetailSekolah } from "./hitung.js";
import { buatBufferXlsx, JENIS_LAPORAN_VALID } from "./xlsx.js";
import { ATURAN_PERINGATAN } from "./aturan.js";

const POLA_ROUTE_SEKOLAH = /^\/api\/yayasan\/sekolah\/([a-z0-9-]+)$/i;
const BATAS_BODY_POST = 4_096; // Maksimal 4 KB untuk permintaan ganti mode / reset

/**
 * Mengirim respons JSON dengan header no-store agar data selalu terbaru.
 */
function kirimJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

/**
 * Membaca body JSON permintaan POST dengan batas ukuran aman.
 */
async function bacaBodyJson(req) {
  let isi = "";
  req.setEncoding("utf8");

  for await (const potongan of req) {
    isi += potongan;
    if (isi.length > BATAS_BODY_POST) {
      const err = new Error("Permintaan terlalu besar.");
      err.status = 413;
      throw err;
    }
  }

  if (!isi.trim()) return {};

  try {
    return JSON.parse(isi);
  } catch {
    const err = new Error("Format data JSON tidak valid.");
    err.status = 400;
    throw err;
  }
}

/**
 * Memastikan permintaan POST berasal dari origin yang sama (perlindungan CSRF lokal).
 */
function cekKeamananPost(req) {
  const asal = req.headers.origin;
  if (asal && req.headers.host && asal !== `http://${req.headers.host}`) {
    const err = new Error("Asal permintaan tidak cocok.");
    err.status = 403;
    throw err;
  }
}

/**
 * Mengambil snapshot sinkron dari penyedia data.
 * Jika penyedia berbasis MariaDB (memiliki muatSnapshot), kueri dijalankan setiap permintaan
 * tanpa fallback diam-diam ke data simulasi apabila database bermasalah.
 */
async function siapkanSumberAktif(sumber) {
  if (typeof sumber.muatSnapshot === "function") {
    return await sumber.muatSnapshot();
  }
  return sumber;
}

/**
 * Mengambil peta data kas per sekolah pada tahun ajaran dan bulan tertentu.
 */
function ekstrakKasPerSekolah(sumberAktif, tahunAjaran, bulan) {
  const petaKas = {};
  const dataBulanan = sumberAktif.ambilBulanan();

  for (const baris of dataBulanan) {
    if (baris.tahunAjaran === tahunAjaran && baris.bulan === bulan && baris.kas) {
      petaKas[baris.sekolah] = baris.kas;
    }
  }

  return petaKas;
}

/**
 * Melampirkan rincian kas per sekolah ke objek hasil ringkasan/detail
 * agar tabel keuangan dan hasil ekspor Excel selalu konsisten.
 */
function lampirkanKasPerSekolah(hasil, sumberAktif) {
  const petaKas = ekstrakKasPerSekolah(sumberAktif, hasil.filter.tahunAjaran, hasil.filter.bulan);

  hasil.kas.perSekolah = hasil.tabelSekolah.map((sekolah) => {
    const kasMentah = petaKas[sekolah.id];
    return {
      id: sekolah.id,
      nama: sekolah.nama,
      jenjang: sekolah.jenjang,
      tersedia: Boolean(kasMentah && typeof kasMentah.saldoAwal === "number"),
      saldoAwal: kasMentah?.saldoAwal ?? null,
      pemasukan: kasMentah?.pemasukan ?? null,
      pengeluaran: kasMentah?.pengeluaran ?? null,
      selisih: sekolah.selisihKas,
      saldoAkhir: sekolah.saldoAkhir,
    };
  });
}

/**
 * Menentukan kode status HTTP dan pesan galat yang aman untuk klien API Yayasan.
 */
function petakanGalatYayasan(err) {
  if ([400, 403, 405, 413, 415, 503].includes(err.status)) {
    return { status: err.status, error: err.message };
  }

  return { status: 500, error: "Terjadi kendala saat menyiapkan data Yayasan." };
}

/**
 * Membentuk handler HTTP untuk seluruh endpoint di bawah /api/yayasan/*.
 */
export function buatHandlerYayasan(sumberOpsional, aturan = ATURAN_PERINGATAN) {
  const sumber = sumberOpsional || buatSumberSimulasi();

  return async function tanganiYayasan(req, res) {
    const url = new URL(req.url, "http://127.0.0.1");
    const pathname = url.pathname;

    if (!pathname.startsWith("/api/yayasan/")) {
      return false;
    }

    try {
      // =====================================================================
      // Endpoint POST (khusus penyedia MariaDB dual-mode): ganti mode & reset dummy
      // =====================================================================
      if (pathname === "/api/yayasan/mode") {
        if (req.method !== "POST") {
          kirimJson(res, 405, { error: "Gunakan metode POST untuk mengganti mode data." });
          return true;
        }
        if (typeof sumber.ubahMode !== "function") {
          kirimJson(res, 403, { error: "Pergantian mode hanya tersedia pada server MariaDB." });
          return true;
        }

        cekKeamananPost(req);
        const tipeKonten = req.headers["content-type"] || "";
        if (!tipeKonten.startsWith("application/json")) {
          kirimJson(res, 415, { error: "Gunakan Content-Type application/json." });
          return true;
        }

        const body = await bacaBodyJson(req);
        const hasil = await sumber.ubahMode(body.mode);
        kirimJson(res, 200, hasil);
        return true;
      }

      if (pathname === "/api/yayasan/reset-dummy") {
        if (req.method !== "POST") {
          kirimJson(res, 405, { error: "Gunakan metode POST untuk mereset data dummy." });
          return true;
        }
        if (typeof sumber.resetDummy !== "function") {
          kirimJson(res, 403, { error: "Reset data dummy hanya tersedia pada server MariaDB." });
          return true;
        }

        cekKeamananPost(req);
        const hasil = await sumber.resetDummy();
        kirimJson(res, 200, hasil);
        return true;
      }

      // =====================================================================
      // Endpoint GET: baca pilihan, ringkasan, detail sekolah, dan ekspor XLSX
      // =====================================================================
      if (req.method !== "GET") {
        kirimJson(res, 405, { error: "Metode HTTP tidak diizinkan. Gunakan GET." });
        return true;
      }

      // 1. Daftar pilihan filter (sekolah, tahun ajaran, bulan, aturan, status mode)
      if (pathname === "/api/yayasan/pilihan") {
        const sumberAktif = await siapkanSumberAktif(sumber);
        kirimJson(res, 200, ambilPilihan(sumberAktif, aturan));
        return true;
      }

      const filterParams = {
        sekolah: url.searchParams.get("sekolah") || undefined,
        tahunAjaran: url.searchParams.get("tahunAjaran") || undefined,
        bulan: url.searchParams.get("bulan") || undefined,
      };

      // 2. Ringkasan lengkap Dashboard Yayasan
      if (pathname === "/api/yayasan/ringkasan") {
        const sumberAktif = await siapkanSumberAktif(sumber);
        const hasil = hitungRingkasan(sumberAktif, filterParams, aturan);
        lampirkanKasPerSekolah(hasil, sumberAktif);
        kirimJson(res, 200, hasil);
        return true;
      }

      // 3. Detail profil & laporan per satu sekolah
      const cocokSekolah = pathname.match(POLA_ROUTE_SEKOLAH);
      if (cocokSekolah) {
        const idSekolah = cocokSekolah[1].toLowerCase();
        const sumberAktif = await siapkanSumberAktif(sumber);
        const detail = hitungDetailSekolah(sumberAktif, idSekolah, filterParams, aturan);
        lampirkanKasPerSekolah(detail, sumberAktif);
        kirimJson(res, 200, detail);
        return true;
      }

      // 4. Ekspor laporan ke format Excel (.xlsx) asli
      if (pathname === "/api/yayasan/ekspor") {
        const jenis = (url.searchParams.get("jenis") || "ringkasan").toLowerCase();
        if (!JENIS_LAPORAN_VALID.includes(jenis)) {
          kirimJson(res, 400, {
            error: `Jenis laporan "${jenis}" tidak valid. Pilih: ${JENIS_LAPORAN_VALID.join(", ")}.`,
          });
          return true;
        }

        const sumberAktif = await siapkanSumberAktif(sumber);
        const ringkasan = hitungRingkasan(sumberAktif, filterParams, aturan);
        const petaKas = ekstrakKasPerSekolah(
          sumberAktif,
          ringkasan.filter.tahunAjaran,
          ringkasan.filter.bulan,
        );
        const bufferExcel = buatBufferXlsx(ringkasan, jenis, petaKas);
        const namaFile = `laporan-yayasan-${jenis}-${ringkasan.filter.sekolah}-${ringkasan.filter.bulan || "kosong"}.xlsx`;

        res.writeHead(200, {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${namaFile}"`,
          "Content-Length": String(bufferExcel.length),
          "Cache-Control": "no-store",
        });
        res.end(bufferExcel);
        return true;
      }

      kirimJson(res, 404, { error: "Endpoint Yayasan tidak ditemukan." });
      return true;
    } catch (err) {
      const { status, error } = petakanGalatYayasan(err);
      kirimJson(res, status, { error });
      return true;
    }
  };
}
