// Router API HTTP khusus modul Yayasan (bisa dipakai di server utama maupun server preview).
// Tidak membaca .env, tidak membuka pool MariaDB, dan hanya melayani data sesuai penyedia sumber.

import { buatSumberSimulasi } from "./sumber-simulasi.js";
import { ambilPilihan, hitungRingkasan, hitungDetailSekolah } from "./hitung.js";
import { buatBufferXlsx, JENIS_LAPORAN_VALID } from "./xlsx.js";
import { ATURAN_PERINGATAN } from "./aturan.js";

function kirimJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function ekstrakKasPerSekolah(sumber, tahunAjaran, bulan) {
  const hasil = {};
  for (const row of sumber.ambilBulanan()) {
    if (row.tahunAjaran === tahunAjaran && row.bulan === bulan && row.kas) {
      hasil[row.sekolah] = row.kas;
    }
  }
  return hasil;
}

export function buatHandlerYayasan(sumberOpsional, aturan = ATURAN_PERINGATAN) {
  const sumber = sumberOpsional || buatSumberSimulasi();

  return async function tanganiYayasan(req, res) {
    const url = new URL(req.url, "http://127.0.0.1");
    const pathname = url.pathname;
    if (!pathname.startsWith("/api/yayasan/")) return false;

    if (req.method !== "GET") {
      kirimJson(res, 405, { error: "Metode HTTP tidak diizinkan. Gunakan GET." });
      return true;
    }

    try {
      if (pathname === "/api/yayasan/pilihan") {
        kirimJson(res, 200, ambilPilihan(sumber, aturan));
        return true;
      }

      const params = {
        sekolah: url.searchParams.get("sekolah") || undefined,
        tahunAjaran: url.searchParams.get("tahunAjaran") || undefined,
        bulan: url.searchParams.get("bulan") || undefined,
      };

      if (pathname === "/api/yayasan/ringkasan") {
        const hasil = hitungRingkasan(sumber, params, aturan);
        // Lampirkan rincian kas per sekolah pada objek kas agar tabel keuangan & ekspor konsisten
        const petaKas = ekstrakKasPerSekolah(sumber, hasil.filter.tahunAjaran, hasil.filter.bulan);
        hasil.kas.perSekolah = hasil.tabelSekolah.map((s) => {
          const raw = petaKas[s.id];
          return {
            id: s.id,
            nama: s.nama,
            jenjang: s.jenjang,
            tersedia: Boolean(raw && typeof raw.saldoAwal === "number"),
            saldoAwal: raw?.saldoAwal ?? null,
            pemasukan: raw?.pemasukan ?? null,
            pengeluaran: raw?.pengeluaran ?? null,
            selisih: s.selisihKas,
            saldoAkhir: s.saldoAkhir,
          };
        });
        kirimJson(res, 200, hasil);
        return true;
      }

      const cocokSekolah = pathname.match(/^\/api\/yayasan\/sekolah\/([a-z0-9-]+)$/i);
      if (cocokSekolah) {
        const idSekolah = cocokSekolah[1].toLowerCase();
        const detail = hitungDetailSekolah(sumber, idSekolah, params, aturan);
        const petaKas = ekstrakKasPerSekolah(sumber, detail.filter.tahunAjaran, detail.filter.bulan);
        detail.kas.perSekolah = detail.tabelSekolah.map((s) => {
          const raw = petaKas[s.id];
          return {
            id: s.id,
            nama: s.nama,
            jenjang: s.jenjang,
            tersedia: Boolean(raw && typeof raw.saldoAwal === "number"),
            saldoAwal: raw?.saldoAwal ?? null,
            pemasukan: raw?.pemasukan ?? null,
            pengeluaran: raw?.pengeluaran ?? null,
            selisih: s.selisihKas,
            saldoAkhir: s.saldoAkhir,
          };
        });
        kirimJson(res, 200, detail);
        return true;
      }

      if (pathname === "/api/yayasan/ekspor") {
        const jenis = (url.searchParams.get("jenis") || "ringkasan").toLowerCase();
        if (!JENIS_LAPORAN_VALID.includes(jenis)) {
          kirimJson(res, 400, {
            error: `Jenis laporan "${jenis}" tidak valid. Pilih: ${JENIS_LAPORAN_VALID.join(", ")}.`,
          });
          return true;
        }
        const ringkasan = hitungRingkasan(sumber, params, aturan);
        const petaKas = ekstrakKasPerSekolah(sumber, ringkasan.filter.tahunAjaran, ringkasan.filter.bulan);
        const buf = buatBufferXlsx(ringkasan, jenis, petaKas);
        const namaFile = `laporan-yayasan-${jenis}-${ringkasan.filter.sekolah}-${ringkasan.filter.bulan || "kosong"}.xlsx`;
        res.writeHead(200, {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${namaFile}"`,
          "Content-Length": String(buf.length),
          "Cache-Control": "no-store",
        });
        res.end(buf);
        return true;
      }

      kirimJson(res, 404, { error: "Endpoint Yayasan tidak ditemukan." });
      return true;
    } catch (e) {
      const status = e.status || 500;
      kirimJson(res, status, {
        error: status === 400 ? e.message : "Terjadi kendala saat menyiapkan data Yayasan.",
      });
      return true;
    }
  };
}
