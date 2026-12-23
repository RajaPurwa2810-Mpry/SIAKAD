// Penyedia data simulasi Yayasan di sisi server.
// Nanti saat integrasi MariaDB, tim cukup membuat modul penyedia baru
// dengan kontrak method yang sama tanpa mengubah logika hitung atau UI.

import { readFileSync } from "node:fs";
import { URUTAN_SEKOLAH } from "./aturan.js";

const jalurFixture = new URL("./data-simulasi.json", import.meta.url);
let cacheMentah = null;

export function muatFixtureMentah() {
  if (!cacheMentah) {
    cacheMentah = JSON.parse(readFileSync(jalurFixture, "utf8"));
  }
  return structuredClone(cacheMentah);
}

function urutkanSekolah(daftar) {
  const indeks = (id) => {
    const pos = URUTAN_SEKOLAH.indexOf(id);
    return pos === -1 ? 999 : pos;
  };
  return [...daftar].sort((a, b) => indeks(a.id) - indeks(b.id) || a.nama.localeCompare(b.nama, "id"));
}

/**
 * Kontrak penyedia data Yayasan:
 * - ambilMetadata(): { versi, simulasi, yayasan, skenario, zonaWaktu, pilihanAwal }
 * - ambilSekolah(): Array<{ id, nama, jenjang, kepala, email, alamat }>
 * - ambilTahunan(): Array<{ tahunAjaran, sekolah, siswa, guru, rombel }>
 * - ambilBulanan(): Array<{ sekolah, tahunAjaran, bulan, diperbaruiPada, kas, spp, akademik }>
 *
 * Catatan: field `skenarioUji` pada fixture TIDAK pernah dikembalikan ke laporan/API.
 */
export function buatSumberSimulasi(dataKustom) {
  const sumber = dataKustom ? structuredClone(dataKustom) : muatFixtureMentah();
  const sekolahTerurut = urutkanSekolah(Array.isArray(sumber.sekolah) ? sumber.sekolah : []);
  const tahunan = Array.isArray(sumber.tahunan) ? sumber.tahunan : [];
  const bulanan = Array.isArray(sumber.bulanan) ? sumber.bulanan : [];

  return {
    jenis: "simulasi",
    ambilMetadata() {
      return {
        versi: sumber.versi ?? 1,
        simulasi: sumber.simulasi !== false,
        yayasan: sumber.yayasan || "Yayasan Nusantara",
        skenario:
          sumber.skenario ||
          "Seluruh institusi, angka dan tanggal merupakan simulasi. Posisi akhir periode adalah periode contoh tertutup.",
        zonaWaktu: sumber.zonaWaktu || "Asia/Jakarta",
        pilihanAwal: {
          sekolah: sumber.pilihanAwal?.sekolah || "semua",
          tahunAjaran: sumber.pilihanAwal?.tahunAjaran || "2026/2027",
          bulan: sumber.pilihanAwal?.bulan || "2026-12",
        },
      };
    },
    ambilSekolah() {
      return structuredClone(sekolahTerurut);
    },
    ambilTahunan() {
      return structuredClone(tahunan);
    },
    ambilBulanan() {
      return structuredClone(bulanan);
    },
  };
}
