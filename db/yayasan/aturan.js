// Ambang peringatan simulasi dan konstanta kalender untuk modul Dashboard Yayasan.
// Angka ambang di bawah merupakan usulan demo agar pengurus mudah menyepakati aturan final.

export const ATURAN_PERINGATAN = Object.freeze({
  kasDefisitBatas: 0, // Selisih kas < Rp0 (pengeluaran melebihi pemasukan)
  kehadiranMinPersen: 90, // Kehadiran bulanan < 90%
  tunggakanMinPersen: 8, // Persentase siswa menunggak >= 8% dari siswa tertagih
  peringatanDataKurang: true, // Munculkan peringatan jika laporan bulanan/bagian sekolah belum lengkap
  catatan:
    "Ambang peringatan (defisit kas < Rp0, kehadiran < 90%, tunggakan SPP ≥ 8% siswa tertagih, serta data belum lengkap) merupakan usulan simulasi dan perlu persetujuan pengurus yayasan sebelum dipakai pada data asli.",
});

export const URUTAN_SEKOLAH = Object.freeze(["smk", "sma", "smp", "sd"]);

export const NAMA_BULAN_ID = Object.freeze({
  "01": "Januari",
  "02": "Februari",
  "03": "Maret",
  "04": "April",
  "05": "Mei",
  "06": "Juni",
  "07": "Juli",
  "08": "Agustus",
  "09": "September",
  "10": "Oktober",
  "11": "November",
  "12": "Desember",
});

export const AKHIR_BULAN = Object.freeze({
  "01": 31,
  "02": 28,
  "03": 31,
  "04": 30,
  "05": 31,
  "06": 30,
  "07": 31,
  "08": 31,
  "09": 30,
  "10": 31,
  "11": 30,
  "12": 31,
});

const POLA_KODE_BULAN = /^\d{4}-\d{2}$/;

/**
 * Mengecek apakah sebuah tahun merupakan tahun kabisat (Februari berjumlah 29 hari).
 */
function adalahTahunKabisat(tahun) {
  return (tahun % 4 === 0 && tahun % 100 !== 0) || tahun % 400 === 0;
}

/**
 * Mengubah kode bulan "YYYY-MM" menjadi label bahasa Indonesia, misalnya "Desember 2026".
 */
export function labelBulan(kodeBulan) {
  if (typeof kodeBulan !== "string" || !POLA_KODE_BULAN.test(kodeBulan)) {
    return String(kodeBulan || "");
  }

  const [tahun, kodeBln] = kodeBulan.split("-");
  const namaBulan = NAMA_BULAN_ID[kodeBln] || kodeBln;
  return `${namaBulan} ${tahun}`;
}

/**
 * Mengubah kode bulan "YYYY-MM" menjadi tanggal posisi akhir bulan, misalnya "31 Desember 2026".
 */
export function labelTanggalPosisi(kodeBulan) {
  if (typeof kodeBulan !== "string" || !POLA_KODE_BULAN.test(kodeBulan)) {
    return "";
  }

  const [tahunTeks, kodeBln] = kodeBulan.split("-");
  const tahun = Number(tahunTeks);
  let jumlahHari = AKHIR_BULAN[kodeBln] || 30;

  if (kodeBln === "02" && adalahTahunKabisat(tahun)) {
    jumlahHari = 29;
  }

  const namaBulan = NAMA_BULAN_ID[kodeBln] || kodeBln;
  return `${jumlahHari} ${namaBulan} ${tahun}`;
}
