// Penyedia data simulasi Yayasan di sisi server.
// Saat integrasi MariaDB nanti, tim cukup membuat modul penyedia baru dengan kontrak method
// yang sama tanpa perlu mengubah logika perhitungan maupun tampilan UI.

import { readFileSync } from "node:fs";
import { URUTAN_SEKOLAH } from "./aturan.js";

const JALUR_FIXTURE = new URL("./data-simulasi.json", import.meta.url);
const POSISI_SEKOLAH = new Map(URUTAN_SEKOLAH.map((id, indeks) => [id, indeks]));

let cacheFixtureMentah = null;

/**
 * Membaca data simulasi JSON sekali dari disk (cache di memori),
 * lalu mengembalikan salinan bersih agar perubahan di luar tidak merusak cache.
 */
export function muatFixtureMentah() {
  if (!cacheFixtureMentah) {
    cacheFixtureMentah = JSON.parse(readFileSync(JALUR_FIXTURE, "utf8"));
  }
  return structuredClone(cacheFixtureMentah);
}

/**
 * Mengurutkan daftar sekolah sesuai urutan resmi yayasan (SMK, SMA, SMP, SD).
 */
function urutkanSekolah(daftarSekolah) {
  const ambilUrutan = (id) => POSISI_SEKOLAH.get(id) ?? 999;
  return [...daftarSekolah].sort(
    (a, b) => ambilUrutan(a.id) - ambilUrutan(b.id) || a.nama.localeCompare(b.nama, "id"),
  );
}

/**
 * Kontrak penyedia data Yayasan:
 * - ambilMetadata(): { versi, simulasi, yayasan, skenario, zonaWaktu, pilihanAwal }
 * - ambilSekolah(): Array<{ id, nama, jenjang, kepala, email, alamat }>
 * - ambilTahunan(): Array<{ tahunAjaran, sekolah, siswa, guru, rombel }>
 * - ambilBulanan(): Array<{ sekolah, tahunAjaran, bulan, diperbaruiPada, kas, spp, akademik }>
 *
 * Catatan: field `skenarioUji` pada fixture TIDAK pernah dikembalikan ke laporan atau API.
 */
export function buatSumberSimulasi(dataKustom) {
  const sumber = dataKustom ? structuredClone(dataKustom) : muatFixtureMentah();
  const sekolahTerurut = urutkanSekolah(Array.isArray(sumber.sekolah) ? sumber.sekolah : []);
  const dataTahunan = Array.isArray(sumber.tahunan) ? sumber.tahunan : [];
  const dataBulanan = Array.isArray(sumber.bulanan) ? sumber.bulanan : [];

  const metadata = {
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

  return {
    jenis: "simulasi",

    ambilMetadata() {
      return structuredClone(metadata);
    },

    ambilSekolah() {
      return structuredClone(sekolahTerurut);
    },

    ambilTahunan() {
      return structuredClone(dataTahunan);
    },

    ambilBulanan() {
      return structuredClone(dataBulanan);
    },
  };
}
