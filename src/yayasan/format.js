// Formatter angka Indonesia, rupiah, waktu WIB, warna konsisten, dan preferensi tampilan non-sensitif.

const fmtInt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const fmtDec1 = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtRupiahPenuh = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export const WARNA_SEKOLAH = Object.freeze({
  smk: "#2563EB",
  sma: "#0F766E",
  smp: "#D97706",
  sd: "#7C3AED",
});

export function warnaSekolah(id) {
  return WARNA_SEKOLAH[id] || "#183153";
}

export function isAngka(v) {
  return typeof v === "number" && Number.isFinite(v);
}

export function formatAngka(v, fallback = "Belum ada data") {
  return isAngka(v) ? fmtInt.format(Math.round(v)) : fallback;
}

export function formatDesimal(v, fallback = "Belum ada data") {
  return isAngka(v) ? fmtDec1.format(v) : fallback;
}

export function formatPersen(v, fallback = "Belum ada data") {
  return isAngka(v) ? `${fmtDec1.format(v)}%` : fallback;
}

export function formatPoinPersentase(v, fallback = "Belum ada pembanding") {
  if (!isAngka(v)) return fallback;
  const tanda = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${tanda}${fmtDec1.format(Math.abs(v))} poin persentase`;
}

export function formatRupiah(v, fallback = "Belum ada data") {
  if (!isAngka(v)) return fallback;
  const negatif = v < 0;
  const teks = fmtRupiahPenuh.format(Math.abs(Math.round(v))).replace(/\s+/g, "");
  return negatif ? `-${teks}` : teks;
}

export function formatRupiahSingkat(v, fallback = "Belum ada data") {
  if (!isAngka(v)) return fallback;
  const abs = Math.abs(v);
  const tanda = v < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${tanda}Rp${fmtDec1.format(abs / 1_000_000_000)} M`;
  }
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    const teksJt = Number.isInteger(jt) ? fmtInt.format(jt) : fmtDec1.format(jt);
    return `${tanda}Rp${teksJt} jt`;
  }
  if (abs >= 1_000) {
    return `${tanda}Rp${fmtInt.format(Math.round(abs / 1_000))} rb`;
  }
  return `${tanda}Rp${fmtInt.format(Math.round(abs))}`;
}

export function formatWaktuWib(isoString) {
  if (!isoString) return "Belum tersedia";
  const tgl = new Date(isoString);
  if (Number.isNaN(tgl.getTime())) return String(isoString);
  return (
    tgl.toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }) + " WIB"
  );
}

// Preferensi tampilan non-sensitif (HANYA ukuran teks dan mode ringkas/lengkap).
// Tidak pernah menyimpan data laporan atau informasi akun.
const KUNCI_PREF = "siakad_yayasan_tampilan_v1";

export function bacaPreferensiTampilan() {
  const bawaan = { modeTampilan: "lengkap", skalaTeks: "normal" };
  try {
    const mentah = localStorage.getItem(KUNCI_PREF);
    if (!mentah) return bawaan;
    const parsed = JSON.parse(mentah);
    return {
      modeTampilan: ["ringkas", "lengkap"].includes(parsed?.modeTampilan) ? parsed.modeTampilan : "lengkap",
      skalaTeks: ["normal", "besar", "sangat-besar"].includes(parsed?.skalaTeks) ? parsed.skalaTeks : "normal",
    };
  } catch {
    return bawaan;
  }
}

export function simpanPreferensiTampilan(pref) {
  try {
    localStorage.setItem(
      KUNCI_PREF,
      JSON.stringify({
        modeTampilan: pref.modeTampilan,
        skalaTeks: pref.skalaTeks,
      }),
    );
  } catch {
    // Abaikan bila penyimpanan browser dibatasi.
  }
}
