// Kumpulan fungsi pemformat angka Indonesia, Rupiah, waktu WIB, warna konsisten,
// serta penyimpanan preferensi tampilan non-sensitif di browser.

const formatBulatId = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const formatDesimal1Id = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const formatRupiahPenuhId = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

// Warna identitas konsisten per sekolah (mendukung >4 sekolah secara deterministik)
export const WARNA_SEKOLAH = Object.freeze({
  smk: "#08665F",
  sma: "#2E6F95",
  smp: "#C26D1F",
  sd: "#6D55A8",
});

const PALET_CADANGAN = ["#08665F", "#2E6F95", "#C26D1F", "#6D55A8", "#2B7A4B", "#8F4F6E"];

/**
 * Mengembalikan kode warna hex yang konsisten untuk ID sekolah unik apa pun.
 */
export function warnaSekolah(id) {
  if (WARNA_SEKOLAH[id]) return WARNA_SEKOLAH[id];
  const teks = String(id || "");
  let hash = 0;
  for (let i = 0; i < teks.length; i++) hash = (hash * 31 + teks.charCodeAt(i)) >>> 0;
  return PALET_CADANGAN[hash % PALET_CADANGAN.length];
}

/**
 * Mengecek apakah nilai merupakan angka valid (bukan null, undefined, NaN, atau Infinity).
 */
export function isAngka(nilai) {
  return typeof nilai === "number" && Number.isFinite(nilai);
}

/**
 * Memformat bilangan bulat dengan pemisah ribuan Indonesia (contoh: 2.486).
 */
export function formatAngka(nilai, fallback = "Belum ada data") {
  return isAngka(nilai) ? formatBulatId.format(Math.round(nilai)) : fallback;
}

/**
 * Memformat angka desimal satu angka di belakang koma (contoh: 14,8).
 */
export function formatDesimal(nilai, fallback = "Belum ada data") {
  return isAngka(nilai) ? formatDesimal1Id.format(nilai) : fallback;
}

/**
 * Memformat persentase satu desimal (contoh: 92,5%).
 */
export function formatPersen(nilai, fallback = "Belum ada data") {
  return isAngka(nilai) ? `${formatDesimal1Id.format(nilai)}%` : fallback;
}

/**
 * Memformat selisih antar persentase menggunakan satuan "poin persentase" agar tidak rancu.
 */
export function formatPoinPersentase(nilai, fallback = "Belum ada data periode sebelumnya") {
  if (!isAngka(nilai)) return fallback;

  let tanda = "";
  if (nilai > 0) tanda = "+";
  else if (nilai < 0) tanda = "-";

  return `${tanda}${formatDesimal1Id.format(Math.abs(nilai))} poin persentase`;
}

/**
 * Memformat nominal Rupiah penuh tanpa spasi setelah "Rp" (contoh: Rp482.500.000 atau -Rp5.000.000).
 */
export function formatRupiah(nilai, fallback = "Belum ada data") {
  if (!isAngka(nilai)) return fallback;

  const negatif = nilai < 0;
  const teks = formatRupiahPenuhId.format(Math.abs(Math.round(nilai))).replace(/\s+/g, "");
  return negatif ? `-${teks}` : teks;
}

/**
 * Memformat nominal Rupiah ringkas untuk kartu KPI dan sumbu grafik (contoh: Rp482,5 jt, Rp1,2 M).
 */
export function formatRupiahSingkat(nilai, fallback = "Belum ada data") {
  if (!isAngka(nilai)) return fallback;

  const absolut = Math.abs(nilai);
  const tanda = nilai < 0 ? "-" : "";

  if (absolut >= 1_000_000_000) {
    return `${tanda}Rp${formatDesimal1Id.format(absolut / 1_000_000_000)} M`;
  }

  if (absolut >= 1_000_000) {
    const dalamJuta = absolut / 1_000_000;
    const teksJuta = Number.isInteger(dalamJuta)
      ? formatBulatId.format(dalamJuta)
      : formatDesimal1Id.format(dalamJuta);
    return `${tanda}Rp${teksJuta} jt`;
  }

  if (absolut >= 1_000) {
    return `${tanda}Rp${formatBulatId.format(Math.round(absolut / 1_000))} rb`;
  }

  return `${tanda}Rp${formatBulatId.format(Math.round(absolut))}`;
}

/**
 * Memformat string tanggal ISO menjadi tampilan waktu lokal WIB.
 */
export function formatWaktuWib(isoString) {
  if (!isoString) return "Belum tersedia";

  const tanggal = new Date(isoString);
  if (Number.isNaN(tanggal.getTime())) return String(isoString);

  const hasil = tanggal.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
  return `${hasil} WIB`;
}

// =========================================================================
// Preferensi Tampilan Non-Sensitif (skala teks, penjelasan istilah, indikator grafik)
// Membaca kunci lama siakad_yayasan_tampilan_v1 secara aman: mengabaikan modeTampilan
// lama sambil tetap memulihkan skalaTeks. Tidak pernah menyimpan data laporan/akun.
// =========================================================================

export const KUNCI_PREFERENSI = "siakad_yayasan_tampilan_v1";
export const SKALA_TEKS_VALID = Object.freeze(["normal", "besar", "sangat-besar"]);
export const GRAFIK_PILIHAN_VALID = Object.freeze(["arus-kas", "siswa", "kehadiran", "spp"]);

export const PREFERENSI_BAWAAN = Object.freeze({
  skalaTeks: "normal",
  tampilkanTooltip: true,
  grafikPilihan: "arus-kas",
});

export function parsePreferensiTampilan(mentah) {
  if (!mentah) return { ...PREFERENSI_BAWAAN };

  try {
    const parsed = typeof mentah === "string" ? JSON.parse(mentah) : mentah;
    if (!parsed || typeof parsed !== "object") return { ...PREFERENSI_BAWAAN };

    return {
      skalaTeks: SKALA_TEKS_VALID.includes(parsed.skalaTeks)
        ? parsed.skalaTeks
        : PREFERENSI_BAWAAN.skalaTeks,
      tampilkanTooltip:
        typeof parsed.tampilkanTooltip === "boolean"
          ? parsed.tampilkanTooltip
          : PREFERENSI_BAWAAN.tampilkanTooltip,
      grafikPilihan: GRAFIK_PILIHAN_VALID.includes(parsed.grafikPilihan)
        ? parsed.grafikPilihan
        : PREFERENSI_BAWAAN.grafikPilihan,
    };
  } catch {
    return { ...PREFERENSI_BAWAAN };
  }
}

export function bacaPreferensiTampilan(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  try {
    if (!storage) return { ...PREFERENSI_BAWAAN };
    return parsePreferensiTampilan(storage.getItem(KUNCI_PREFERENSI));
  } catch {
    return { ...PREFERENSI_BAWAAN };
  }
}

export function simpanPreferensiTampilan(
  preferensi,
  storage = typeof localStorage !== "undefined" ? localStorage : null,
) {
  try {
    if (!storage) return false;
    const bersih = parsePreferensiTampilan(preferensi);
    storage.setItem(KUNCI_PREFERENSI, JSON.stringify(bersih));
    return true;
  } catch {
    // Abaikan jika browser membatasi atau memblokir penyimpanan lokal
    return false;
  }
}
