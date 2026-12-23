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

// Warna identitas konsisten per sekolah pada semua grafik Yayasan
export const WARNA_SEKOLAH = Object.freeze({
  smk: "#2563EB",
  sma: "#0F766E",
  smp: "#D97706",
  sd: "#7C3AED",
});

/**
 * Mengembalikan kode warna hex untuk ID sekolah tertentu.
 */
export function warnaSekolah(id) {
  return WARNA_SEKOLAH[id] || "#183153";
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
export function formatPoinPersentase(nilai, fallback = "Belum ada pembanding") {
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
// Preferensi Tampilan Non-Sensitif (HANYA ukuran teks & mode ringkas/lengkap)
// Tidak pernah menyimpan data laporan maupun informasi akun di localStorage.
// =========================================================================

const KUNCI_PREFERENSI = "siakad_yayasan_tampilan_v1";
const PREFERENSI_BAWAAN = { modeTampilan: "lengkap", skalaTeks: "normal" };

export function bacaPreferensiTampilan() {
  try {
    const mentah = localStorage.getItem(KUNCI_PREFERENSI);
    if (!mentah) return { ...PREFERENSI_BAWAAN };

    const hasil = JSON.parse(mentah);
    return {
      modeTampilan: ["ringkas", "lengkap"].includes(hasil?.modeTampilan)
        ? hasil.modeTampilan
        : "lengkap",
      skalaTeks: ["normal", "besar", "sangat-besar"].includes(hasil?.skalaTeks)
        ? hasil.skalaTeks
        : "normal",
    };
  } catch {
    return { ...PREFERENSI_BAWAAN };
  }
}

export function simpanPreferensiTampilan(preferensi) {
  try {
    localStorage.setItem(
      KUNCI_PREFERENSI,
      JSON.stringify({
        modeTampilan: preferensi.modeTampilan,
        skalaTeks: preferensi.skalaTeks,
      }),
    );
  } catch {
    // Abaikan jika browser membatasi akses penyimpanan lokal
  }
}
