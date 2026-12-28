// Modul perhitungan murni untuk Dashboard Yayasan.
// Mencakup agregasi berbobot, deteksi data sebagian/kosong, pembuatan peringatan,
// kesimpulan otomatis, dan penyusunan struktur data grafik serta tabel.

import { ATURAN_PERINGATAN, labelBulan, labelTanggalPosisi } from "./aturan.js";

// =========================================================================
// Formatter Angka Internal dan Fungsi Matematika Aman
// =========================================================================

const formatAngkaId = new Intl.NumberFormat("id-ID");
const formatDesimalId = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const formatRupiahId = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function buatGalatValidasi(pesan) {
  const err = new Error(pesan);
  err.status = 400;
  return err;
}

/**
 * Memastikan nilai adalah angka valid (bukan null, undefined, NaN, atau Infinity).
 */
export function isAngkaValid(nilai) {
  return typeof nilai === "number" && Number.isFinite(nilai);
}

/**
 * Membagi dua angka secara aman. Mengembalikan null jika penyebut nol atau angka tidak valid.
 */
export function bagiAman(pembilang, penyebut) {
  if (!isAngkaValid(pembilang) || !isAngkaValid(penyebut) || penyebut === 0) {
    return null;
  }
  return pembilang / penyebut;
}

/**
 * Menghitung persentase (0-100) secara aman dari pembilang dan penyebut.
 */
export function persenAman(pembilang, penyebut) {
  const rasio = bagiAman(pembilang, penyebut);
  return rasio === null ? null : rasio * 100;
}

function formatRupiahTeks(nilai) {
  if (!isAngkaValid(nilai)) return "belum tersedia";
  return formatRupiahId.format(Math.round(nilai)).replace(/\s+/g, "");
}

function formatPersenTeks(nilai) {
  if (!isAngkaValid(nilai)) return "belum tersedia";
  return `${formatDesimalId.format(nilai)}%`;
}

function cariTahunSebelumnya(daftarTahunUrut, tahunDipilih) {
  const indeks = daftarTahunUrut.indexOf(tahunDipilih);
  return indeks > 0 ? daftarTahunUrut[indeks - 1] : null;
}

// =========================================================================
// Validasi Struktur Data Mentah per Bidang
// =========================================================================

function cekKasValid(kas) {
  return Boolean(
    kas &&
      isAngkaValid(kas.saldoAwal) &&
      isAngkaValid(kas.pemasukan) &&
      isAngkaValid(kas.pengeluaran),
  );
}

function cekSppValid(spp) {
  return Boolean(
    spp &&
      isAngkaValid(spp.lunas) &&
      isAngkaValid(spp.belumJatuhTempo) &&
      isAngkaValid(spp.menunggak) &&
      isAngkaValid(spp.tarif),
  );
}

function cekAkademikValid(akademik) {
  return Boolean(
    akademik &&
      isAngkaValid(akademik.hadir) &&
      isAngkaValid(akademik.kesempatanHadir) &&
      isAngkaValid(akademik.tugasWajib) &&
      isAngkaValid(akademik.jawabanMasuk) &&
      isAngkaValid(akademik.jawabanDinilai) &&
      isAngkaValid(akademik.totalSkor),
  );
}

// =========================================================================
// Struktur Waktu, Pilihan Filter, dan Validasi Filter
// =========================================================================

/**
 * Mengekstrak daftar tahun ajaran yang punya laporan bulanan, daftar bulan per tahun,
 * dan seluruh tahun riwayat untuk grafik tren 5 tahun.
 */
function ekstrakStrukturWaktu(bulanan, tahunan) {
  const petaBulanPerTahun = new Map();

  for (const baris of bulanan) {
    if (!baris?.tahunAjaran || !baris?.bulan) continue;
    if (!petaBulanPerTahun.has(baris.tahunAjaran)) {
      petaBulanPerTahun.set(baris.tahunAjaran, new Set());
    }
    petaBulanPerTahun.get(baris.tahunAjaran).add(baris.bulan);
  }

  // Filter utama hanya menampilkan tahun ajaran yang memiliki laporan bulanan
  const tahunLaporan = [...petaBulanPerTahun.keys()].sort();
  const bulanPerTahun = {};

  for (const tahun of tahunLaporan) {
    const daftarKodeBulan = [...petaBulanPerTahun.get(tahun)].sort();
    bulanPerTahun[tahun] = daftarKodeBulan.map((kode) => ({
      kode,
      label: labelBulan(kode),
      labelSingkat: labelBulan(kode).split(" ")[0].slice(0, 3),
      tanggalPosisi: labelTanggalPosisi(kode),
    }));
  }

  const semuaTahunRiwayat = [
    ...new Set(tahunan.map((baris) => baris.tahunAjaran).filter(Boolean)),
  ].sort();

  return { tahunLaporan, bulanPerTahun, semuaTahunRiwayat };
}

function formatKonteksJenjang(daftarSekolah) {
  if (daftarSekolah.length === 0) return "Belum ada unit sekolah";
  if (daftarSekolah.length === 1) return daftarSekolah[0].nama;
  if (daftarSekolah.length === 2) return `${daftarSekolah[0].nama} & ${daftarSekolah[1].nama}`;

  const daftarJenjang = [...new Set(daftarSekolah.map((s) => s.jenjang).filter(Boolean))];
  if (daftarJenjang.length === 1) {
    return `${daftarSekolah.length} unit ${daftarJenjang[0]}`;
  }

  // Tampilkan urutan SD, SMP, SMA, dan SMK bila beberapa jenjang tersedia
  const urutanTampil = [...daftarJenjang].reverse();
  const terakhir = urutanTampil.pop();
  return `${urutanTampil.join(", ")}, dan ${terakhir}`;
}

function sesuaikanAturanUntukMode(aturan, isSimulasi) {
  if (isSimulasi) return aturan;
  return {
    ...aturan,
    catatan:
      "Ambang peringatan aktif: defisit kas < Rp0, kehadiran < 90%, tunggakan SPP ≥ 8% siswa tertagih, serta kelengkapan laporan bulanan.",
  };
}

/**
 * Membentuk objek pilihan filter dari data yang sudah dimuat agar tidak perlu membaca sumber berulang kali.
 */
function ambilPilihanDariData(meta, sekolah, strukturWaktu, aturan = ATURAN_PERINGATAN) {
  const { tahunLaporan, bulanPerTahun } = strukturWaktu;
  const aturanAktif = sesuaikanAturanUntukMode(aturan, meta.simulasi);

  let defaultTahun = meta.pilihanAwal.tahunAjaran;
  if (!tahunLaporan.includes(defaultTahun)) {
    defaultTahun = tahunLaporan.at(-1) || "";
  }

  const daftarBulanDefault = bulanPerTahun[defaultTahun] || [];
  let defaultBulan = meta.pilihanAwal.bulan;
  if (!daftarBulanDefault.some((bulan) => bulan.kode === defaultBulan)) {
    defaultBulan = daftarBulanDefault.at(-1)?.kode || "";
  }

  let defaultSekolah = meta.pilihanAwal.sekolah;
  if (defaultSekolah !== "semua" && !sekolah.some((item) => item.id === defaultSekolah)) {
    defaultSekolah = "semua";
  }

  return {
    simulasi: meta.simulasi,
    modeData: meta.modeData || (meta.simulasi ? "dummy" : "asli"),
    bisaGantiMode: Boolean(meta.bisaGantiMode),
    sumberDb: meta.sumberDb || (meta.simulasi ? "simulasi-json" : "mariadb"),
    yayasan: meta.yayasan,
    skenario: meta.skenario,
    zonaWaktu: meta.zonaWaktu,
    sekolah: sekolah.map((item) => ({
      id: item.id,
      nama: item.nama,
      jenjang: item.jenjang,
    })),
    tahunAjaran: [...tahunLaporan].reverse(),
    bulanPerTahun,
    pilihanAwal: {
      sekolah: defaultSekolah,
      tahunAjaran: defaultTahun,
      bulan: defaultBulan,
    },
    aturanPeringatan: aturanAktif,
  };
}

/**
 * Memvalidasi kombinasi filter sekolah, tahun ajaran, dan bulan terhadap data pilihan.
 */
function validasiFilterDariPilihan(pilihan, query = {}) {
  const sekolah = query.sekolah ?? pilihan.pilihanAwal.sekolah;
  const tahunAjaran = query.tahunAjaran ?? pilihan.pilihanAwal.tahunAjaran;
  const bulan = query.bulan ?? pilihan.pilihanAwal.bulan;

  if (sekolah !== "semua" && !pilihan.sekolah.some((item) => item.id === sekolah)) {
    throw buatGalatValidasi(`Pilihan sekolah "${sekolah}" tidak ditemukan.`);
  }

  if (pilihan.tahunAjaran.length === 0) {
    return {
      sekolah,
      tahunAjaran: tahunAjaran || "",
      bulan: bulan || "",
      pilihan,
      tanpaLaporan: true,
    };
  }

  if (!pilihan.tahunAjaran.includes(tahunAjaran)) {
    throw buatGalatValidasi(
      `Tahun ajaran "${tahunAjaran}" belum memiliki laporan bulanan. Pilih salah satu: ${pilihan.tahunAjaran.join(", ")}.`,
    );
  }

  const bulanValid = pilihan.bulanPerTahun[tahunAjaran] || [];
  if (!bulanValid.some((item) => item.kode === bulan)) {
    throw buatGalatValidasi(
      `Bulan "${bulan}" tidak tersedia pada tahun ajaran ${tahunAjaran}. Bulan tersedia: ${bulanValid.map((item) => item.label).join(", ")}.`,
    );
  }

  return { sekolah, tahunAjaran, bulan, pilihan, tanpaLaporan: false };
}

/**
 * Mengembalikan seluruh pilihan filter (sekolah, tahun ajaran, bulan) dan ambang peringatan aktif.
 */
export function ambilPilihan(sumber, aturan = ATURAN_PERINGATAN) {
  const meta = sumber.ambilMetadata();
  const sekolah = sumber.ambilSekolah();
  const tahunan = sumber.ambilTahunan();
  const bulanan = sumber.ambilBulanan();
  const strukturWaktu = ekstrakStrukturWaktu(bulanan, tahunan);

  return ambilPilihanDariData(meta, sekolah, strukturWaktu, aturan);
}

/**
 * Memvalidasi filter query dari sumber data. Melempar error status 400 jika kombinasi tidak valid.
 */
export function validasiFilter(sumber, query = {}) {
  const pilihan = ambilPilihan(sumber);
  return validasiFilterDariPilihan(pilihan, query);
}

// =========================================================================
// Perhitungan Metrik per Sekolah (Akademik, SPP, Kas, dan Cakupan)
// =========================================================================

function hitungMetrikAkademik(raw) {
  if (!cekAkademikValid(raw)) {
    return {
      tersedia: false,
      hadir: null,
      kesempatanHadir: null,
      kehadiranPersen: null,
      tugasWajib: null,
      jawabanMasuk: null,
      pengumpulanPersen: null,
      jawabanDinilai: null,
      proporsiDinilaiPersen: null,
      totalSkor: null,
      rataNilai: null,
    };
  }

  return {
    tersedia: true,
    hadir: raw.hadir,
    kesempatanHadir: raw.kesempatanHadir,
    kehadiranPersen: persenAman(raw.hadir, raw.kesempatanHadir),
    tugasWajib: raw.tugasWajib,
    jawabanMasuk: raw.jawabanMasuk,
    pengumpulanPersen: persenAman(raw.jawabanMasuk, raw.tugasWajib),
    jawabanDinilai: raw.jawabanDinilai,
    proporsiDinilaiPersen: persenAman(raw.jawabanDinilai, raw.jawabanMasuk),
    totalSkor: raw.totalSkor,
    rataNilai: bagiAman(raw.totalSkor, raw.jawabanDinilai),
  };
}

function hitungMetrikSpp(raw) {
  if (!cekSppValid(raw)) {
    return {
      tersedia: false,
      lunas: null,
      belumJatuhTempo: null,
      menunggak: null,
      totalTertagih: null,
      tarif: null,
      persenLunas: null,
      persenBelumJatuhTempo: null,
      persenMenunggak: null,
      totalTagihan: null,
      pembayaranTercatat: null,
      nominalBelumJatuhTempo: null,
      nominalTunggakan: null,
      sisaBelumDibayar: null,
    };
  }

  const totalTertagih = raw.lunas + raw.belumJatuhTempo + raw.menunggak;
  const totalTagihan = totalTertagih * raw.tarif;
  const pembayaranTercatat = raw.lunas * raw.tarif;
  const nominalBelumJatuhTempo = raw.belumJatuhTempo * raw.tarif;
  const nominalTunggakan = raw.menunggak * raw.tarif;
  const sisaBelumDibayar = nominalBelumJatuhTempo + nominalTunggakan;

  return {
    tersedia: true,
    lunas: raw.lunas,
    belumJatuhTempo: raw.belumJatuhTempo,
    menunggak: raw.menunggak,
    totalTertagih,
    tarif: raw.tarif,
    persenLunas: persenAman(raw.lunas, totalTertagih),
    persenBelumJatuhTempo: persenAman(raw.belumJatuhTempo, totalTertagih),
    persenMenunggak: persenAman(raw.menunggak, totalTertagih),
    totalTagihan,
    pembayaranTercatat,
    nominalBelumJatuhTempo,
    nominalTunggakan,
    sisaBelumDibayar,
  };
}

function hitungMetrikKas(raw) {
  if (raw?.hanyaPemasukan && isAngkaValid(raw.pemasukan)) {
    return {
      tersedia: true, hanyaPemasukan: true, pemasukan: raw.pemasukan,
      saldoAwal: null, pengeluaran: null, selisih: null, saldoAkhir: null, status: "terbatas",
    };
  }
  if (!cekKasValid(raw)) {
    return {
      tersedia: false,
      saldoAwal: null,
      pemasukan: null,
      pengeluaran: null,
      selisih: null,
      saldoAkhir: null,
      status: "belum-tersedia",
    };
  }

  const selisih = raw.pemasukan - raw.pengeluaran;
  const saldoAkhir = raw.saldoAwal + selisih;
  let status = "seimbang";
  if (selisih < 0) status = "defisit";
  else if (selisih > 0) status = "surplus";

  return {
    tersedia: true,
    saldoAwal: raw.saldoAwal,
    pemasukan: raw.pemasukan,
    pengeluaran: raw.pengeluaran,
    selisih,
    saldoAkhir,
    status,
  };
}

function buatCakupan(targetSekolah, daftarIdTersedia) {
  const setTersedia = new Set(daftarIdTersedia);
  const sekolahKurang = targetSekolah
    .filter((sekolah) => !setTersedia.has(sekolah.id))
    .map((sekolah) => sekolah.nama);

  const tersedia = targetSekolah.length - sekolahKurang.length;
  const total = targetSekolah.length;

  let label;
  if (tersedia === 0) {
    label = "Belum ada data pada periode ini";
  } else if (tersedia === total) {
    label = `Lengkap (${total} dari ${total} sekolah)`;
  } else {
    label = `Data ${tersedia} dari ${total} sekolah`;
  }

  return {
    tersedia,
    total,
    lengkap: tersedia === total && total > 0,
    kosong: tersedia === 0,
    sekolahKurang,
    label,
  };
}

function cekCatatanPembulatanPersen(persen1, persen2, persen3) {
  if (!isAngkaValid(persen1) || !isAngkaValid(persen2) || !isAngkaValid(persen3)) {
    return null;
  }

  const jumlahBulat = Number(persen1.toFixed(1)) + Number(persen2.toFixed(1)) + Number(persen3.toFixed(1));
  if (Math.abs(jumlahBulat - 100) >= 0.05) {
    return `Jumlah tampilan persentase (${formatDesimalId.format(jumlahBulat)}%) berbeda tipis dari 100% karena pembulatan satu angka desimal; perhitungan asli tetap tepat 100%.`;
  }

  return null;
}

// =========================================================================
// Helper Indeks dan Agregasi per Bagian (Memecah hitungRingkasan agar Rapi)
// =========================================================================

function bangunIndeksTahunan(dataTahunan) {
  const indeks = new Map();

  for (const baris of dataTahunan) {
    if (!indeks.has(baris.tahunAjaran)) {
      indeks.set(baris.tahunAjaran, new Map());
    }
    indeks.get(baris.tahunAjaran).set(baris.sekolah, baris);
  }

  return indeks;
}

function bangunIndeksBulanan(dataBulanan, tahunAjaran) {
  const indeks = new Map();

  for (const baris of dataBulanan) {
    if (baris.tahunAjaran !== tahunAjaran) continue;
    if (!indeks.has(baris.bulan)) {
      indeks.set(baris.bulan, new Map());
    }
    indeks.get(baris.bulan).set(baris.sekolah, baris);
  }

  return indeks;
}

/**
 * Menghitung agregasi siswa, guru, rombel, dan perbandingan tahun ajaran sebelumnya.
 */
function hitungAgregasiTahunan(targetSekolah, petaTahunanIni, petaTahunanLalu, tahunSebelumnya) {
  let totalSiswa = 0;
  let totalGuru = 0;
  let totalRombel = 0;
  let jumlahTahunanAda = 0;

  let totalSiswaLalu = 0;
  let totalGuruLalu = 0;
  let jumlahTahunanLaluAda = 0;

  for (const sekolah of targetSekolah) {
    const dataIni = petaTahunanIni.get(sekolah.id);
    if (dataIni && isAngkaValid(dataIni.siswa) && isAngkaValid(dataIni.guru) && isAngkaValid(dataIni.rombel)) {
      totalSiswa += dataIni.siswa;
      totalGuru += dataIni.guru;
      totalRombel += dataIni.rombel;
      jumlahTahunanAda += 1;
    }

    const dataLalu = petaTahunanLalu.get(sekolah.id);
    if (dataLalu && isAngkaValid(dataLalu.siswa) && isAngkaValid(dataLalu.guru)) {
      totalSiswaLalu += dataLalu.siswa;
      totalGuruLalu += dataLalu.guru;
      jumlahTahunanLaluAda += 1;
    }
  }

  const tahunanLengkap = jumlahTahunanAda === targetSekolah.length && targetSekolah.length > 0;
  const pembandingTahunanAda =
    Boolean(tahunSebelumnya) && jumlahTahunanLaluAda === targetSekolah.length && tahunanLengkap;

  const siswaDelta = pembandingTahunanAda ? totalSiswa - totalSiswaLalu : null;
  const siswaDeltaPersen = pembandingTahunanAda ? persenAman(siswaDelta, totalSiswaLalu) : null;
  const guruDelta = pembandingTahunanAda ? totalGuru - totalGuruLalu : null;
  const guruDeltaPersen = pembandingTahunanAda ? persenAman(guruDelta, totalGuruLalu) : null;

  return {
    totalSiswa,
    totalGuru,
    totalRombel,
    totalSiswaLalu,
    totalGuruLalu,
    tahunanLengkap,
    pembandingTahunanAda,
    siswaDelta,
    siswaDeltaPersen,
    guruDelta,
    guruDeltaPersen,
  };
}

/**
 * Menyusun data metrik lengkap per sekolah (tahunan + kas + SPP + akademik + delta bulan lalu).
 */
function hitungDetailPerSekolah({
  targetSekolah,
  petaTahunanIni,
  petaTahunanLalu,
  petaBulanIni,
  petaBulanLalu,
  tanpaLaporan,
  bulanSebelumnyaKode,
}) {
  return targetSekolah.map((sekolah) => {
    const tIni = petaTahunanIni.get(sekolah.id);
    const tLalu = petaTahunanLalu.get(sekolah.id);
    const bIni = tanpaLaporan ? null : petaBulanIni.get(sekolah.id) || null;
    const bLalu = !tanpaLaporan && bulanSebelumnyaKode ? petaBulanLalu.get(sekolah.id) || null : null;

    const kas = hitungMetrikKas(bIni?.kas);
    const kasLalu = hitungMetrikKas(bLalu?.kas);
    const spp = hitungMetrikSpp(bIni?.spp);
    const akademik = hitungMetrikAkademik(bIni?.akademik);
    const akademikLalu = hitungMetrikAkademik(bLalu?.akademik);

    const siswa = isAngkaValid(tIni?.siswa) ? tIni.siswa : null;
    const guru = isAngkaValid(tIni?.guru) ? tIni.guru : null;
    const rombel = isAngkaValid(tIni?.rombel) ? tIni.rombel : null;
    const siswaLalu = isAngkaValid(tLalu?.siswa) ? tLalu.siswa : null;
    const siswaDelta = siswa !== null && siswaLalu !== null ? siswa - siswaLalu : null;
    const siswaDeltaPersen = siswaDelta !== null ? persenAman(siswaDelta, siswaLalu) : null;

    const hitungSelisih = (sekarang, sebelumnya) =>
      sekarang !== null && sebelumnya !== null ? sekarang - sebelumnya : null;

    const bagianKurang = [];
    if (!kas.tersedia) bagianKurang.push("keuangan");
    else if (kas.hanyaPemasukan) bagianKurang.push("saldo awal dan pengeluaran");
    if (!spp.tersedia) bagianKurang.push("SPP");
    if (!akademik.tersedia) bagianKurang.push("akademik");

    return {
      ...sekolah,
      diperbaruiPada: bIni?.diperbaruiPada || null,
      keterbatasan: bIni?.keterbatasan || null,
      siswa,
      siswaLalu,
      siswaDelta,
      siswaDeltaPersen,
      guru,
      rombel,
      rasioSiswaGuru: bagiAman(siswa, guru),
      rataSiswaPerRombel: bagiAman(siswa, rombel),
      kas,
      kasLalu,
      spp,
      akademik,
      akademikLalu,
      perubahanBulanLalu: {
        kehadiranPp: hitungSelisih(akademik.kehadiranPersen, akademikLalu.kehadiranPersen),
        pengumpulanPp: hitungSelisih(akademik.pengumpulanPersen, akademikLalu.pengumpulanPersen),
        dinilaiPp: hitungSelisih(akademik.proporsiDinilaiPersen, akademikLalu.proporsiDinilaiPersen),
        rataNilai: hitungSelisih(akademik.rataNilai, akademikLalu.rataNilai),
      },
      bagianKurang,
      laporanLengkap: bagianKurang.length === 0,
    };
  });
}

/**
 * Menjumlahkan kas dari seluruh sekolah yang memiliki data lengkap dalam satu kali iterasi.
 */
function hitungAgregasiKas({
  perSekolahDetail,
  targetSekolah,
  cakupanKas,
  bulanSebelumnyaKode,
  bulanLabel,
  tahunAjaran,
}) {
  let sumSaldoAwal = 0;
  let sumPemasukan = 0;
  let sumPengeluaran = 0;

  let jumlahKasLaluAda = 0;
  let saldoAkhirBulanLalu = 0;
  let selisihBulanLalu = 0;

  for (const detail of perSekolahDetail) {
    if (detail.kas.tersedia) {
      sumPemasukan += detail.kas.pemasukan;
      if (!detail.kas.hanyaPemasukan) {
        sumSaldoAwal += detail.kas.saldoAwal;
        sumPengeluaran += detail.kas.pengeluaran;
      }
    }

    if (detail.kasLalu.tersedia && !detail.kasLalu.hanyaPemasukan) {
      jumlahKasLaluAda += 1;
      saldoAkhirBulanLalu += detail.kasLalu.saldoAkhir;
      selisihBulanLalu += detail.kasLalu.selisih;
    }
  }

  const sumSelisih = sumPemasukan - sumPengeluaran;
  const sumSaldoAkhir = sumSaldoAwal + sumSelisih;
  const kasBulanLaluLengkap = Boolean(bulanSebelumnyaKode) && jumlahKasLaluAda === targetSekolah.length;

  const terbatas = perSekolahDetail.some((d) => d.kas.hanyaPemasukan);
  let statusKas;
  if (!cakupanKas.lengkap) {
    statusKas = cakupanKas.kosong ? "kosong" : "sebagian";
  } else if (terbatas) {
    statusKas = "terbatas";
  } else if (sumSelisih < 0) {
    statusKas = "defisit";
  } else if (sumSelisih > 0) {
    statusKas = "surplus";
  } else {
    statusKas = "seimbang";
  }

  const subtotalTersedia =
    !cakupanKas.lengkap && !cakupanKas.kosong
      ? {
          saldoAwal: terbatas ? null : sumSaldoAwal,
          pemasukan: sumPemasukan,
          pengeluaran: terbatas ? null : sumPengeluaran,
          selisih: terbatas ? null : sumSelisih,
          saldoAkhir: terbatas ? null : sumSaldoAkhir,
          labelCakupan: cakupanKas.label,
          sekolahKurang: cakupanKas.sekolahKurang,
        }
      : null;

  const pembandingBulanLalu =
    cakupanKas.lengkap && !terbatas && kasBulanLaluLengkap
      ? {
          bulan: bulanSebelumnyaKode,
          labelBulan: labelBulan(bulanSebelumnyaKode),
          saldoAkhirLalu: saldoAkhirBulanLalu,
          perubahanSaldoAkhir: sumSaldoAkhir - saldoAkhirBulanLalu,
          selisihLalu: selisihBulanLalu,
          perubahanSelisih: sumSelisih - selisihBulanLalu,
        }
      : null;

  let alasanTanpaPembanding = null;
  if (!bulanSebelumnyaKode) {
    alasanTanpaPembanding = `${bulanLabel} adalah bulan awal tahun ajaran ${tahunAjaran} pada data ini, sehingga belum memiliki pembanding bulan sebelumnya dalam periode yang sama.`;
  } else if (!cakupanKas.lengkap || !kasBulanLaluLengkap) {
    alasanTanpaPembanding =
      "Perbandingan dengan bulan sebelumnya belum dapat dihitung penuh karena sebagian laporan keuangan belum lengkap.";
  }

  return {
    sumSelisih,
    sumSaldoAkhir,
    ringkasan: {
      cakupan: cakupanKas,
      saldoAwal: cakupanKas.lengkap && !terbatas ? sumSaldoAwal : null,
      pemasukan: cakupanKas.lengkap ? sumPemasukan : null,
      pengeluaran: cakupanKas.lengkap && !terbatas ? sumPengeluaran : null,
      selisih: cakupanKas.lengkap && !terbatas ? sumSelisih : null,
      saldoAkhir: cakupanKas.lengkap && !terbatas ? sumSaldoAkhir : null,
      status: statusKas,
      subtotalTersedia,
      pembandingBulanLalu,
      alasanTanpaPembanding,
    },
  };
}

/**
 * Membangun seri grafik kas bulanan dari bulan pertama tahun ajaran sampai bulan terpilih.
 */
function hitungSeriKasBulanan({
  tanpaLaporan,
  daftarBulanTahunIni,
  indeksBulanTerpilih,
  indeksBulanan,
  targetSekolah,
  bulanTerpilih,
}) {
  if (tanpaLaporan) return [];

  return daftarBulanTahunIni.slice(0, indeksBulanTerpilih + 1).map((itemBulan) => {
    const petaBulan = indeksBulanan.get(itemBulan.kode) || new Map();
    const kurangNama = [];
    let jumlahTersedia = 0;
    let terbatas = false;
    let pemasukan = 0;
    let pengeluaran = 0;
    let saldoAwal = 0;

    for (const sekolah of targetSekolah) {
      const baris = petaBulan.get(sekolah.id);
      const metrikKas = hitungMetrikKas(baris?.kas);
      if (metrikKas.tersedia) {
        jumlahTersedia += 1;
        if (metrikKas.hanyaPemasukan) terbatas = true;
        pemasukan += metrikKas.pemasukan;
        if (!metrikKas.hanyaPemasukan) {
          pengeluaran += metrikKas.pengeluaran;
          saldoAwal += metrikKas.saldoAwal;
        }
      } else {
        kurangNama.push(sekolah.nama);
      }
    }

    const lengkap = jumlahTersedia === targetSekolah.length && targetSekolah.length > 0;
    const kosong = jumlahTersedia === 0;
    const selisih = pemasukan - pengeluaran;
    const saldoAkhir = saldoAwal + selisih;

    return {
      bulan: itemBulan.kode,
      label: itemBulan.label,
      labelSingkat: itemBulan.labelSingkat,
      terpilih: itemBulan.kode === bulanTerpilih,
      lengkap,
      kosong,
      tersedia: jumlahTersedia,
      totalSekolah: targetSekolah.length,
      sekolahKurang: kurangNama,
      pemasukan: lengkap ? pemasukan : null,
      pengeluaran: lengkap && !terbatas ? pengeluaran : null,
      selisih: lengkap && !terbatas ? selisih : null,
      saldoAwal: lengkap && !terbatas ? saldoAwal : null,
      saldoAkhir: lengkap && !terbatas ? saldoAkhir : null,
      subtotalPemasukan: !lengkap && !kosong ? pemasukan : null,
      subtotalPengeluaran: !terbatas && !lengkap && !kosong ? pengeluaran : null,
      subtotalSelisih: !terbatas && !lengkap && !kosong ? selisih : null,
      defisit: kosong || terbatas ? false : selisih < 0,
    };
  });
}

/**
 * Menjumlahkan metrik SPP seluruh sekolah dalam satu iterasi dan menghitung persentase berbobot.
 */
function hitungAgregasiSpp(perSekolahDetail, cakupanSpp, isSimulasi = true) {
  let sumLunas = 0;
  let sumBelumJatuhTempo = 0;
  let sumMenunggak = 0;
  let sumTotalTagihan = 0;
  let sumPembayaranTercatat = 0;
  let sumNominalBelumJatuhTempo = 0;
  let sumNominalTunggakan = 0;

  for (const detail of perSekolahDetail) {
    if (!detail.spp.tersedia) continue;
    sumLunas += detail.spp.lunas;
    sumBelumJatuhTempo += detail.spp.belumJatuhTempo;
    sumMenunggak += detail.spp.menunggak;
    sumTotalTagihan += detail.spp.totalTagihan;
    sumPembayaranTercatat += detail.spp.pembayaranTercatat;
    sumNominalBelumJatuhTempo += detail.spp.nominalBelumJatuhTempo;
    sumNominalTunggakan += detail.spp.nominalTunggakan;
  }

  const sumTertagih = sumLunas + sumBelumJatuhTempo + sumMenunggak;
  const sumSisaBelumDibayar = sumNominalBelumJatuhTempo + sumNominalTunggakan;

  const persenLunas = persenAman(sumLunas, sumTertagih);
  const persenBelumJatuhTempo = persenAman(sumBelumJatuhTempo, sumTertagih);
  const persenMenunggak = persenAman(sumMenunggak, sumTertagih);

  const subtotalTersedia =
    !cakupanSpp.lengkap && !cakupanSpp.kosong
      ? {
          lunas: sumLunas,
          belumJatuhTempo: sumBelumJatuhTempo,
          menunggak: sumMenunggak,
          totalTertagih: sumTertagih,
          persenLunas,
          persenBelumJatuhTempo,
          persenMenunggak,
          totalTagihan: sumTotalTagihan,
          pembayaranTercatat: sumPembayaranTercatat,
          nominalBelumJatuhTempo: sumNominalBelumJatuhTempo,
          nominalTunggakan: sumNominalTunggakan,
          sisaBelumDibayar: sumSisaBelumDibayar,
          labelCakupan: cakupanSpp.label,
          sekolahKurang: cakupanSpp.sekolahKurang,
        }
      : null;

  return {
    sumMenunggak,
    sumTertagih,
    sumNominalTunggakan,
    persenMenunggak,
    ringkasan: {
      cakupan: cakupanSpp,
      lunas: cakupanSpp.lengkap ? sumLunas : null,
      belumJatuhTempo: cakupanSpp.lengkap ? sumBelumJatuhTempo : null,
      menunggak: cakupanSpp.lengkap ? sumMenunggak : null,
      totalTertagih: cakupanSpp.lengkap ? sumTertagih : null,
      persenLunas: cakupanSpp.lengkap ? persenLunas : null,
      persenBelumJatuhTempo: cakupanSpp.lengkap ? persenBelumJatuhTempo : null,
      persenMenunggak: cakupanSpp.lengkap ? persenMenunggak : null,
      totalTagihan: cakupanSpp.lengkap ? sumTotalTagihan : null,
      pembayaranTercatat: cakupanSpp.lengkap ? sumPembayaranTercatat : null,
      nominalBelumJatuhTempo: cakupanSpp.lengkap ? sumNominalBelumJatuhTempo : null,
      nominalTunggakan: cakupanSpp.lengkap ? sumNominalTunggakan : null,
      sisaBelumDibayar: cakupanSpp.lengkap ? sumSisaBelumDibayar : null,
      subtotalTersedia,
      catatanPembulatan: cakupanSpp.lengkap
        ? cekCatatanPembulatanPersen(persenLunas, persenBelumJatuhTempo, persenMenunggak)
        : null,
      batasan: isSimulasi
        ? "Pada simulasi ini, setiap siswa memiliki satu tagihan SPP utuh per bulan tanpa cicilan. Pembayaran SPP tercatat sudah termasuk di dalam pemasukan kas dan tidak dijumlahkan ulang."
        : "Pembayaran SPP tercatat dihitung dari tabel pembayaran database dan sudah termasuk di dalam pemasukan kas (tidak dijumlahkan ulang).",
      perSekolah: perSekolahDetail.map((detail) => ({
        id: detail.id,
        nama: detail.nama,
        jenjang: detail.jenjang,
        ...detail.spp,
      })),
    },
  };
}

/**
 * Menjumlahkan metrik akademik secara berbobot (total pembilang / total penyebut),
 * bukan merata-ratakan persentase antar sekolah.
 */
function hitungAgregasiAkademik({ perSekolahDetail, targetSekolah, cakupanAkademik, bulanSebelumnyaKode }) {
  let sumHadir = 0;
  let sumKesempatan = 0;
  let sumTugas = 0;
  let sumMasuk = 0;
  let sumDinilai = 0;
  let sumSkor = 0;

  let jumlahLaluAda = 0;
  let laluHadir = 0;
  let laluKesempatan = 0;
  let laluTugas = 0;
  let laluMasuk = 0;
  let laluDinilai = 0;
  let laluSkor = 0;

  for (const detail of perSekolahDetail) {
    if (detail.akademik.tersedia) {
      sumHadir += detail.akademik.hadir;
      sumKesempatan += detail.akademik.kesempatanHadir;
      sumTugas += detail.akademik.tugasWajib;
      sumMasuk += detail.akademik.jawabanMasuk;
      sumDinilai += detail.akademik.jawabanDinilai;
      sumSkor += detail.akademik.totalSkor;
    }

    if (detail.akademikLalu.tersedia) {
      jumlahLaluAda += 1;
      laluHadir += detail.akademikLalu.hadir;
      laluKesempatan += detail.akademikLalu.kesempatanHadir;
      laluTugas += detail.akademikLalu.tugasWajib;
      laluMasuk += detail.akademikLalu.jawabanMasuk;
      laluDinilai += detail.akademikLalu.jawabanDinilai;
      laluSkor += detail.akademikLalu.totalSkor;
    }
  }

  const kehadiranGabungan = persenAman(sumHadir, sumKesempatan);
  const pengumpulanGabungan = persenAman(sumMasuk, sumTugas);
  const dinilaiGabungan = persenAman(sumDinilai, sumMasuk);
  const rataNilaiGabungan = bagiAman(sumSkor, sumDinilai);

  const akLaluLengkap = Boolean(bulanSebelumnyaKode) && jumlahLaluAda === targetSekolah.length;
  let pembandingBulanLalu = null;

  if (cakupanAkademik.lengkap && akLaluLengkap) {
    const laluKehadiran = persenAman(laluHadir, laluKesempatan);
    const laluPengumpulan = persenAman(laluMasuk, laluTugas);
    const laluPersenDinilai = persenAman(laluDinilai, laluMasuk);
    const laluRataNilai = bagiAman(laluSkor, laluDinilai);

    pembandingBulanLalu = {
      bulan: bulanSebelumnyaKode,
      labelBulan: labelBulan(bulanSebelumnyaKode),
      kehadiranPp:
        kehadiranGabungan !== null && laluKehadiran !== null ? kehadiranGabungan - laluKehadiran : null,
      pengumpulanPp:
        pengumpulanGabungan !== null && laluPengumpulan !== null
          ? pengumpulanGabungan - laluPengumpulan
          : null,
      dinilaiPp:
        dinilaiGabungan !== null && laluPersenDinilai !== null ? dinilaiGabungan - laluPersenDinilai : null,
      rataNilai:
        rataNilaiGabungan !== null && laluRataNilai !== null ? rataNilaiGabungan - laluRataNilai : null,
    };
  }

  const subtotalTersedia =
    !cakupanAkademik.lengkap && !cakupanAkademik.kosong
      ? {
          hadir: sumHadir,
          kesempatanHadir: sumKesempatan,
          kehadiranPersen: kehadiranGabungan,
          tugasWajib: sumTugas,
          jawabanMasuk: sumMasuk,
          pengumpulanPersen: pengumpulanGabungan,
          jawabanDinilai: sumDinilai,
          proporsiDinilaiPersen: dinilaiGabungan,
          totalSkor: sumSkor,
          rataNilai: rataNilaiGabungan,
          labelCakupan: cakupanAkademik.label,
          sekolahKurang: cakupanAkademik.sekolahKurang,
        }
      : null;

  return {
    sumHadir,
    sumKesempatan,
    sumMasuk,
    sumTugas,
    kehadiranGabungan,
    pengumpulanGabungan,
    ringkasan: {
      cakupan: cakupanAkademik,
      hadir: cakupanAkademik.lengkap ? sumHadir : null,
      kesempatanHadir: cakupanAkademik.lengkap ? sumKesempatan : null,
      kehadiranPersen: cakupanAkademik.lengkap ? kehadiranGabungan : null,
      tugasWajib: cakupanAkademik.lengkap ? sumTugas : null,
      jawabanMasuk: cakupanAkademik.lengkap ? sumMasuk : null,
      pengumpulanPersen: cakupanAkademik.lengkap ? pengumpulanGabungan : null,
      jawabanDinilai: cakupanAkademik.lengkap ? sumDinilai : null,
      proporsiDinilaiPersen: cakupanAkademik.lengkap ? dinilaiGabungan : null,
      totalSkor: cakupanAkademik.lengkap ? sumSkor : null,
      rataNilai: cakupanAkademik.lengkap ? rataNilaiGabungan : null,
      subtotalTersedia,
      pembandingBulanLalu,
      penjelasanRumus: {
        kehadiran:
          "Setiap siswa dijadwalkan hadir satu kali per hari belajar. Misalnya, 30 siswa selama 20 hari berarti 600 kesempatan hadir. Jika tercatat 570 kehadiran, tingkat kehadiran mencapai 95%. Untuk beberapa sekolah, jumlahkan seluruh kehadiran lalu bagi dengan seluruh kesempatan hadir.",
        pengumpulan:
          "Persentase ini membandingkan jumlah jawaban yang masuk dengan jumlah jawaban yang diwajibkan. Satu tugas untuk 30 siswa berarti ada 30 jawaban yang diharapkan.",
        dinilai:
          "Dari semua jawaban yang masuk, berapa persen yang sudah diberi nilai? Jika belum ada yang mengumpulkan tugas, persentase ini belum dapat dihitung.",
        rataNilai:
          "Total skor dibagi jumlah jawaban yang sudah dinilai. Saat membandingkan sekolah, perhatikan perbedaan mata pelajaran dan tingkat kesulitan tiap jenjang.",
      },
      perSekolah: perSekolahDetail.map((detail) => ({
        id: detail.id,
        nama: detail.nama,
        jenjang: detail.jenjang,
        ...detail.akademik,
        perubahanBulanLalu: detail.perubahanBulanLalu,
      })),
    },
  };
}

/**
 * Menyusun daftar peringatan per sekolah sesuai ambang simulasi.
 * Peringatan dihitung per sekolah agar defisit atau penurunan di satu sekolah tidak tertutup total gabungan.
 */
function buatDaftarPeringatan({
  perSekolahDetail,
  targetSekolah,
  bulan,
  bulanLabel,
  bulanSebelumnyaKode,
  aturan,
  isSimulasi,
}) {
  const peringatan = [];
  const peringatanPerSekolah = new Map(targetSekolah.map((sekolah) => [sekolah.id, []]));

  const tambahPeringatan = (item) => {
    peringatan.push(item);
    peringatanPerSekolah.get(item.sekolahId).push(item);
  };

  for (const d of perSekolahDetail) {
    // Prioritas 1: Laporan bagian tertentu belum masuk
    if (aturan.peringatanDataKurang && d.bagianKurang.length > 0) {
      tambahPeringatan({
        id: `kelengkapan-${d.id}-${bulan}`,
        tingkat: "tinggi",
        prioritas: 1,
        kategori: "kelengkapan",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Laporan ${d.bagianKurang.join(" & ")} ${d.nama} belum masuk`,
        judulRingkas: `Laporan ${d.bagianKurang.join(" & ")} belum masuk`,
        angkaUtama: "Belum tersedia",
        periodeLabel: bulanLabel,
        penjelasan: `Minta ${d.nama} melengkapi rekap ${bulanLabel}. Angka yang belum dilaporkan tidak dihitung sebagai nol.`,
        labelAksi: "Lihat rincian",
        tujuanMenu: "sekolah",
        tujuanSekolah: d.id,
        fokusBagian: "detail",
      });
    }

    // Prioritas 2: Defisit kas bulanan
    if (isAngkaValid(d.kas.selisih) && d.kas.selisih < aturan.kasDefisitBatas) {
      const nominalDefisit = Math.abs(d.kas.selisih);
      const nominalSingkat =
        nominalDefisit >= 1_000_000
          ? `Rp${Number.isInteger(nominalDefisit / 1_000_000) ? formatAngkaId.format(nominalDefisit / 1_000_000) : formatDesimalId.format(nominalDefisit / 1_000_000)} juta`
          : formatRupiahTeks(nominalDefisit);
      tambahPeringatan({
        id: `defisit-${d.id}-${bulan}`,
        tingkat: "tinggi",
        prioritas: 2,
        kategori: "keuangan",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Defisit kas ${d.nama}`,
        judulRingkas: `Defisit kas ${nominalSingkat}`,
        angkaUtama: `-${formatRupiahTeks(nominalDefisit)}`,
        periodeLabel: bulanLabel,
        penjelasan: `Pengeluaran ${formatRupiahTeks(d.kas.pengeluaran)} melebihi pemasukan ${formatRupiahTeks(d.kas.pemasukan)}. Saldo kas turun dari ${formatRupiahTeks(d.kas.saldoAwal)} menjadi ${formatRupiahTeks(d.kas.saldoAkhir)}.`,
        labelAksi: "Lihat arus kas",
        tujuanMenu: "keuangan",
        tujuanSekolah: d.id,
        fokusBagian: "kas",
      });
    }

    // Prioritas 3: Kehadiran siswa di bawah ambang minimal
    if (
      d.akademik.tersedia &&
      d.akademik.kehadiranPersen !== null &&
      d.akademik.kehadiranPersen < aturan.kehadiranMinPersen
    ) {
      const perubahanKehadiran = d.perubahanBulanLalu.kehadiranPp;
      const kehadiranLalu = d.akademikLalu?.kehadiranPersen;
      const lalu = formatPersenTeks(kehadiranLalu);
      const kini = formatPersenTeks(d.akademik.kehadiranPersen);
      const turun = isAngkaValid(kehadiranLalu) && perubahanKehadiran < 0 && lalu !== kini;
      const judulRingkas = turun
        ? `Kehadiran turun dari ${lalu} ke ${kini}`
        : `Kehadiran tercatat ${kini}`;
      const infoTurun = turun
        ? `Turun ${formatDesimalId.format(Math.abs(perubahanKehadiran))} poin persentase sejak ${labelBulan(bulanSebelumnyaKode)}. `
        : "";

      tambahPeringatan({
        id: `kehadiran-${d.id}-${bulan}`,
        tingkat: "sedang",
        prioritas: 3,
        kategori: "akademik",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Kehadiran ${d.nama} di bawah ${aturan.kehadiranMinPersen}%`,
        judulRingkas,
        angkaUtama: formatPersenTeks(d.akademik.kehadiranPersen),
        periodeLabel: bulanLabel,
        penjelasan: `${infoTurun}Karena kehadiran di bawah ${aturan.kehadiranMinPersen}%, periksa rekap absensi bersama sekolah.`,
        labelAksi: "Lihat kehadiran",
        tujuanMenu: "akademik",
        tujuanSekolah: d.id,
        fokusBagian: "kehadiran",
      });
    }

    // Prioritas 4: Persentase siswa menunggak SPP melewati ambang
    if (
      d.spp.tersedia &&
      d.spp.persenMenunggak !== null &&
      d.spp.persenMenunggak >= aturan.tunggakanMinPersen
    ) {
      tambahPeringatan({
        id: `spp-${d.id}-${bulan}`,
        tingkat: "sedang",
        prioritas: 4,
        kategori: "spp",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Tunggakan SPP ${d.nama} mencapai ${formatPersenTeks(d.spp.persenMenunggak)}`,
        judulRingkas: `${formatAngkaId.format(d.spp.menunggak)} siswa menunggak SPP`,
        angkaUtama: `${formatAngkaId.format(d.spp.menunggak)} siswa (${formatRupiahTeks(d.spp.nominalTunggakan)})`,
        periodeLabel: bulanLabel,
        penjelasan: `Total tunggakan ${formatRupiahTeks(d.spp.nominalTunggakan)}. Jumlah penunggak mencapai ${formatPersenTeks(d.spp.persenMenunggak)} dari ${formatAngkaId.format(d.spp.totalTertagih)} siswa yang ditagih. Batas peringatan ${aturan.tunggakanMinPersen}%.`,
        labelAksi: "Lihat SPP",
        tujuanMenu: "keuangan",
        tujuanSekolah: d.id,
        fokusBagian: "spp",
      });
    }
  }

  peringatan.sort((a, b) => a.prioritas - b.prioritas);
  const jumlahSekolahTerdampak = new Set(peringatan.map((item) => item.sekolahId)).size;
  return {
    peringatan,
    peringatanPerSekolah,
    ringkasanPeringatan: {
      totalTemuan: peringatan.length,
      jumlahSekolahTerdampak,
    },
  };
}

/**
 * Menyusun baris tabel kondisi operasional setiap sekolah beserta status ringkasnya.
 */
function buatTabelSekolah(perSekolahDetail, peringatanPerSekolah, isSimulasi = true) {
  return perSekolahDetail.map((d) => {
    const daftarAlert = peringatanPerSekolah.get(d.id) || [];

    let status = "aman";
    let labelStatus = "Aman";
    let alasanStatus = isSimulasi
      ? "Kas surplus/seimbang, kehadiran dan tunggakan dalam batas simulasi."
      : "Kas surplus/seimbang, kehadiran dan tunggakan dalam batas normal.";

    if (!d.laporanLengkap) {
      status = "data-kurang";
      labelStatus = "Data belum lengkap";
      alasanStatus = `Laporan ${d.bagianKurang.join(" & ")} belum tersedia.`;
    } else if (daftarAlert.some((item) => item.tingkat === "tinggi")) {
      status = "penting";
      labelStatus = "Perlu tindakan";
      alasanStatus = daftarAlert.map((item) => item.judul).join("; ");
    } else if (daftarAlert.length > 0) {
      status = "perlu-ditinjau";
      labelStatus = "Perlu ditinjau";
      alasanStatus = daftarAlert.map((item) => item.judul).join("; ");
    }

    if (status === "aman" && Object.values(d.keterbatasan || {}).some(Boolean)) {
      status = "data-kurang";
      labelStatus = "Data terbatas";
      alasanStatus = "Sebagian indikator belum dapat dinilai dari catatan yang tersedia.";
    }

    return {
      id: d.id,
      nama: d.nama,
      jenjang: d.jenjang,
      kepala: d.kepala,
      email: d.email,
      alamat: d.alamat,
      siswa: d.siswa,
      siswaLalu: d.siswaLalu,
      siswaDelta: d.siswaDelta,
      siswaDeltaPersen: d.siswaDeltaPersen,
      guru: d.guru,
      rombel: d.rombel,
      rasioSiswaGuru: d.rasioSiswaGuru,
      rataSiswaPerRombel: d.rataSiswaPerRombel,
      kehadiranPersen: d.akademik.kehadiranPersen,
      kehadiranDeltaPp: d.perubahanBulanLalu.kehadiranPp,
      selisihKas: d.kas.selisih,
      saldoAkhir: d.kas.saldoAkhir,
      menunggakSiswa: d.spp.menunggak,
      menunggakRupiah: d.spp.nominalTunggakan,
      menunggakPersen: d.spp.persenMenunggak,
      status,
      labelStatus,
      alasanStatus,
      jumlahPeringatan: daftarAlert.length,
      diperbaruiPada: d.diperbaruiPada,
    };
  });
}

/**
 * Menyusun kalimat kesimpulan otomatis untuk 4 bidang (keuangan, SPP, siswa, akademik).
 */
function buatKesimpulanOtomatis({
  modeTunggal,
  sekolahAktif,
  perSekolahDetail,
  bulanLabel,
  tahunAjaran,
  tahunSebelumnya,
  aturan,
  cakupanKas,
  cakupanSpp,
  cakupanAkademik,
  agregasiTahunan,
  agregasiKas,
  agregasiSpp,
  agregasiAkademik,
}) {
  // 1. Kesimpulan Keuangan
  const kasTerbatas = perSekolahDetail.some((d) => Boolean(d.kas.hanyaPemasukan));
  const sekolahDefisit = perSekolahDetail.filter((d) => d.kas.tersedia && d.kas.selisih < 0);
  let keuangan;

  if (cakupanKas.kosong) {
    keuangan = `Belum ada laporan keuangan pada ${bulanLabel}.`;
  } else if (!cakupanKas.lengkap) {
    keuangan = `Laporan keuangan baru tersedia untuk ${cakupanKas.tersedia} dari ${cakupanKas.total} sekolah (${cakupanKas.sekolahKurang.join(", ")} belum masuk), sehingga saldo gabungan penuh belum ditampilkan.`;
  } else if (kasTerbatas) {
    keuangan = `Pemasukan ${bulanLabel} sebesar ${formatRupiahTeks(agregasiKas.ringkasan.pemasukan)}. Surplus atau defisit baru bisa dihitung setelah sekolah melaporkan pengeluaran.`;
  } else if (modeTunggal) {
    const kasSekolah = perSekolahDetail[0].kas;
    if (kasSekolah.selisih < 0) {
      keuangan = `Pada ${bulanLabel}, ${sekolahAktif.nama} defisit ${formatRupiahTeks(Math.abs(kasSekolah.selisih))} (pemasukan ${formatRupiahTeks(kasSekolah.pemasukan)}, pengeluaran ${formatRupiahTeks(kasSekolah.pengeluaran)}). Saldo kas akhir masih ${formatRupiahTeks(kasSekolah.saldoAkhir)}.`;
    } else {
      const labelSelisih = kasSekolah.selisih > 0 ? "surplus" : "seimbang";
      keuangan = `Pada ${bulanLabel}, ${sekolahAktif.nama} ${labelSelisih} ${formatRupiahTeks(kasSekolah.selisih)} dengan saldo kas akhir ${formatRupiahTeks(kasSekolah.saldoAkhir)}.`;
    }
  } else if (sekolahDefisit.length > 0) {
    const daftarDefisit = sekolahDefisit
      .map((d) => `${d.nama} (${formatRupiahTeks(Math.abs(d.kas.selisih))})`)
      .join(", ");
    const labelGabungan = agregasiKas.sumSelisih === 0 ? "seimbang" : agregasiKas.sumSelisih > 0 ? "surplus" : "defisit";
    keuangan = `Pada ${bulanLabel}, kas gabungan ${perSekolahDetail.length} sekolah ${labelGabungan} ${formatRupiahTeks(Math.abs(agregasiKas.sumSelisih))}. Saldo akhir ${formatRupiahTeks(agregasiKas.sumSaldoAkhir)}. Defisit terjadi di ${daftarDefisit}.`;
  } else {
    keuangan = `Pada ${bulanLabel}, seluruh sekolah tidak mengalami defisit. ${agregasiKas.sumSelisih === 0 ? "Kas seimbang" : `Total surplus ${formatRupiahTeks(agregasiKas.sumSelisih)}`} dengan saldo kas akhir ${formatRupiahTeks(agregasiKas.sumSaldoAkhir)}.`;
  }

  // 2. Kesimpulan SPP
  let spp;
  if (cakupanSpp.kosong) {
    spp = `Belum ada data tagihan SPP pada ${bulanLabel}.`;
  } else if (!cakupanSpp.lengkap) {
    spp = `Data SPP baru tersedia untuk ${cakupanSpp.tersedia} dari ${cakupanSpp.total} sekolah (${cakupanSpp.sekolahKurang.join(", ")} belum masuk).`;
  } else if (agregasiSpp.sumMenunggak === 0) {
    spp = `Pada ${bulanLabel}, tidak ada siswa yang menunggak SPP (tunggakan Rp0 dari ${formatAngkaId.format(agregasiSpp.sumTertagih)} siswa tertagih).`;
  } else if (modeTunggal) {
    spp = `Pada ${bulanLabel}, ${formatAngkaId.format(agregasiSpp.sumMenunggak)} siswa (${formatPersenTeks(agregasiSpp.persenMenunggak)}) di ${sekolahAktif.nama} menunggak SPP sebesar ${formatRupiahTeks(agregasiSpp.sumNominalTunggakan)}.`;
  } else {
    const terbesar = [...perSekolahDetail]
      .filter((d) => d.spp.tersedia)
      .sort((a, b) => b.spp.nominalTunggakan - a.spp.nominalTunggakan)[0];
    spp = `Pada ${bulanLabel}, ${formatAngkaId.format(agregasiSpp.sumMenunggak)} siswa (${formatPersenTeks(agregasiSpp.persenMenunggak)}) menunggak SPP senilai ${formatRupiahTeks(agregasiSpp.sumNominalTunggakan)}; nominal terbesar berada di ${terbesar.nama} (${formatAngkaId.format(terbesar.spp.menunggak)} siswa, ${formatRupiahTeks(terbesar.spp.nominalTunggakan)}).`;
  }

  // 3. Kesimpulan Siswa
  const { totalSiswa, tahunanLengkap, pembandingTahunanAda, siswaDelta, siswaDeltaPersen } = agregasiTahunan;
  let siswa;

  if (!tahunanLengkap) {
    siswa = `Data jumlah siswa tahun ajaran ${tahunAjaran} belum lengkap.`;
  } else if (!pembandingTahunanAda) {
    siswa = `Jumlah siswa tahun ajaran ${tahunAjaran} tercatat ${formatAngkaId.format(totalSiswa)} siswa (belum ada data tahun ajaran pembanding).`;
  } else {
    const arah = siswaDelta > 0 ? "bertambah" : siswaDelta < 0 ? "turun" : "tetap";
    const tanda = siswaDelta >= 0 ? "+" : "";

    if (modeTunggal) {
      siswa = `${sekolahAktif.nama} memiliki ${formatAngkaId.format(totalSiswa)} siswa pada ${tahunAjaran}, ${arah} ${formatAngkaId.format(Math.abs(siswaDelta))} siswa (${tanda}${formatPersenTeks(siswaDeltaPersen)}) dibanding ${tahunSebelumnya}.`;
    } else {
      const naikTerbesar = [...perSekolahDetail]
        .filter((d) => d.siswaDelta !== null)
        .sort((a, b) => b.siswaDelta - a.siswaDelta)[0];
      const daftarTurun = perSekolahDetail.filter((d) => d.siswaDelta !== null && d.siswaDelta < 0);
      const infoTurun = daftarTurun.length
        ? `, sedangkan ${daftarTurun.map((d) => `${d.nama} turun ${formatAngkaId.format(Math.abs(d.siswaDelta))} siswa`).join(", ")}`
        : "";
      siswa = `Total siswa ${tahunAjaran} mencapai ${formatAngkaId.format(totalSiswa)} siswa, ${arah} ${formatAngkaId.format(Math.abs(siswaDelta))} siswa (${tanda}${formatPersenTeks(siswaDeltaPersen)}) dibanding ${tahunSebelumnya}. Perubahan positif terbesar di ${naikTerbesar.nama} (+${formatAngkaId.format(naikTerbesar.siswaDelta)} siswa)${infoTurun}.`;
    }
  }

  // 4. Kesimpulan Akademik
  let akademik;
  if (cakupanAkademik.kosong) {
    akademik = `Belum ada data akademik pada ${bulanLabel}.`;
  } else if (!cakupanAkademik.lengkap) {
    akademik = `Data akademik baru tersedia untuk ${cakupanAkademik.tersedia} dari ${cakupanAkademik.total} sekolah.`;
  } else if (agregasiAkademik.kehadiranGabungan === null) {
    akademik = `Data kehadiran belum tercatat pada ${bulanLabel}. Pengumpulan tugas tercatat ${formatPersenTeks(agregasiAkademik.pengumpulanGabungan)} (${formatAngkaId.format(agregasiAkademik.sumMasuk)} dari ${formatAngkaId.format(agregasiAkademik.sumTugas)} tugas wajib).`;
  } else {
    const sekolahRendah = perSekolahDetail.filter(
      (d) => d.akademik.kehadiranPersen !== null && d.akademik.kehadiranPersen < aturan.kehadiranMinPersen,
    );
    const infoRendah = sekolahRendah.length
      ? ` ${sekolahRendah.map((d) => `${d.nama} (${formatPersenTeks(d.akademik.kehadiranPersen)})`).join(", ")} berada di bawah ambang ${aturan.kehadiranMinPersen}% dan perlu ditinjau.`
      : ` Tidak ada catatan kehadiran di bawah ${aturan.kehadiranMinPersen}%.`;

    const namaCakupan = modeTunggal ? sekolahAktif.nama : "gabungan";
    akademik = `Kehadiran ${namaCakupan} ${bulanLabel} tercatat ${formatPersenTeks(agregasiAkademik.kehadiranGabungan)} (${formatAngkaId.format(agregasiAkademik.sumHadir)} dari ${formatAngkaId.format(agregasiAkademik.sumKesempatan)} kesempatan hadir).${infoRendah}`;
  }

  return { keuangan, spp, siswa, akademik };
}

// =========================================================================
// Fungsi Publik Utama: Ringkasan Yayasan & Detail Sekolah
// =========================================================================

/**
 * Menghitung seluruh ringkasan Dashboard Yayasan sesuai filter (sekolah, tahun ajaran, bulan).
 * Seluruh data sumber hanya diambil satu kali per pemanggilan agar hemat memori dan cepat.
 */
export function hitungRingkasan(sumber, query = {}, aturan = ATURAN_PERINGATAN) {
  // 1. Ambil seluruh data mentah satu kali saja untuk menghindari kloning berulang
  const meta = sumber.ambilMetadata();
  const semuaSekolah = sumber.ambilSekolah();
  const dataTahunan = sumber.ambilTahunan();
  const dataBulanan = sumber.ambilBulanan();

  // 2. Bangun struktur waktu, pilihan filter, dan validasi parameter query
  const strukturWaktu = ekstrakStrukturWaktu(dataBulanan, dataTahunan);
  const pilihan = ambilPilihanDariData(meta, semuaSekolah, strukturWaktu, aturan);
  const { sekolah: filterSekolah, tahunAjaran, bulan, tanpaLaporan } = validasiFilterDariPilihan(
    pilihan,
    query,
  );

  const { bulanPerTahun, semuaTahunRiwayat } = strukturWaktu;
  const targetSekolah =
    filterSekolah === "semua" ? semuaSekolah : semuaSekolah.filter((item) => item.id === filterSekolah);
  const modeTunggal = filterSekolah !== "semua";
  const sekolahAktif = modeTunggal ? targetSekolah[0] : null;

  // 3. Bangun indeks pencarian cepat O(1) per tahun ajaran dan per bulan
  const indeksTahunan = bangunIndeksTahunan(dataTahunan);
  const indeksBulanan = bangunIndeksBulanan(dataBulanan, tahunAjaran);

  const daftarBulanTahunIni = bulanPerTahun[tahunAjaran] || [];
  const indeksBulanTerpilih = daftarBulanTahunIni.findIndex((item) => item.kode === bulan);
  const bulanSebelumnyaKode =
    indeksBulanTerpilih > 0 ? daftarBulanTahunIni[indeksBulanTerpilih - 1].kode : null;

  const bulanLabel = labelBulan(bulan);
  const tanggalPosisi = labelTanggalPosisi(bulan);
  const tahunSebelumnya = cariTahunSebelumnya(semuaTahunRiwayat, tahunAjaran);

  // 4. Hitung agregasi tahunan dan rincian per sekolah
  const petaTahunanIni = indeksTahunan.get(tahunAjaran) || new Map();
  const petaTahunanLalu = tahunSebelumnya ? indeksTahunan.get(tahunSebelumnya) || new Map() : new Map();
  const petaBulanIni = indeksBulanan.get(bulan) || new Map();
  const petaBulanLalu = bulanSebelumnyaKode ? indeksBulanan.get(bulanSebelumnyaKode) || new Map() : new Map();

  const agregasiTahunan = hitungAgregasiTahunan(
    targetSekolah,
    petaTahunanIni,
    petaTahunanLalu,
    tahunSebelumnya,
  );

  const perSekolahDetail = hitungDetailPerSekolah({
    targetSekolah,
    petaTahunanIni,
    petaTahunanLalu,
    petaBulanIni,
    petaBulanLalu,
    tanpaLaporan,
    bulanSebelumnyaKode,
  });

  // 5. Hitung kelengkapan cakupan data tiap bidang (termasuk tahunan dan pelaporan lengkap)
  const cakupanTahunan = buatCakupan(
    targetSekolah,
    perSekolahDetail
      .filter((d) => isAngkaValid(d.siswa) && isAngkaValid(d.guru) && isAngkaValid(d.rombel))
      .map((d) => d.id),
  );
  const cakupanKas = buatCakupan(
    targetSekolah,
    perSekolahDetail.filter((d) => d.kas.tersedia).map((d) => d.id),
  );
  const cakupanSpp = buatCakupan(
    targetSekolah,
    perSekolahDetail.filter((d) => d.spp.tersedia).map((d) => d.id),
  );
  const cakupanAkademik = buatCakupan(
    targetSekolah,
    perSekolahDetail.filter((d) => d.akademik.tersedia).map((d) => d.id),
  );
  const cakupanPelaporan = buatCakupan(
    targetSekolah,
    perSekolahDetail.filter((d) => d.laporanLengkap).map((d) => d.id),
  );

  // Kumpulkan catatan keterbatasan sumber operasional (mis. pembayaran tanpa daftar tagihan / tanpa presensi)
  const catatanSumberSet = new Set();
  if (Array.isArray(meta.catatanKeterbatasan)) {
    for (const c of meta.catatanKeterbatasan) catatanSumberSet.add(c);
  }
  for (const d of perSekolahDetail) {
    if (!d.keterbatasan) continue;
    for (const teks of Object.values(d.keterbatasan)) {
      if (teks) catatanSumberSet.add(teks);
    }
  }
  const catatanSumber = [...catatanSumberSet];

  let statusData = "sebagian";
  if (cakupanKas.kosong && cakupanSpp.kosong && cakupanAkademik.kosong) {
    statusData = "kosong";
  } else if (cakupanPelaporan.lengkap && cakupanKas.lengkap && cakupanSpp.lengkap && cakupanAkademik.lengkap) {
    statusData = "lengkap";
  }

  const semuaWaktuUpdate = perSekolahDetail
    .map((d) => d.diperbaruiPada)
    .filter(Boolean)
    .sort();
  const diperbaruiTerakhir = semuaWaktuUpdate.at(-1) || null;

  // 6. Hitung agregasi kas, seri kas bulanan, SPP, dan akademik berbobot
  const agregasiKas = hitungAgregasiKas({
    perSekolahDetail,
    targetSekolah,
    cakupanKas,
    bulanSebelumnyaKode,
    bulanLabel,
    tahunAjaran,
  });

  const seriKasBulanan = hitungSeriKasBulanan({
    tanpaLaporan,
    daftarBulanTahunIni,
    indeksBulanTerpilih,
    indeksBulanan,
    targetSekolah,
    bulanTerpilih: bulan,
  });

  const agregasiSpp = hitungAgregasiSpp(perSekolahDetail, cakupanSpp, meta.simulasi);
  const agregasiAkademik = hitungAgregasiAkademik({
    perSekolahDetail,
    targetSekolah,
    cakupanAkademik,
    bulanSebelumnyaKode,
  });

  // 7. Hitung data grafik tren siswa (maksimal 5 tahun terakhir sampai tahun terpilih) & persebaran siswa
  const tahunSampaiIni = semuaTahunRiwayat.filter((th) => th <= tahunAjaran).slice(-5);
  const trenSiswa = tahunSampaiIni.map((th) => {
    const petaTahun = indeksTahunan.get(th) || new Map();
    const perSekolah = {};
    let total = 0;
    let lengkap = true;

    for (const sekolah of targetSekolah) {
      const baris = petaTahun.get(sekolah.id);
      if (baris && isAngkaValid(baris.siswa)) {
        perSekolah[sekolah.id] = baris.siswa;
        total += baris.siswa;
      } else {
        perSekolah[sekolah.id] = null;
        lengkap = false;
      }
    }

    return {
      tahunAjaran: th,
      terpilih: th === tahunAjaran,
      total: lengkap ? total : null,
      perSekolah,
    };
  });

  const {
    totalSiswa,
    totalGuru,
    totalRombel,
    totalSiswaLalu,
    totalGuruLalu,
    tahunanLengkap,
    pembandingTahunanAda,
    siswaDelta,
    siswaDeltaPersen,
    guruDelta,
    guruDeltaPersen,
  } = agregasiTahunan;

  const persebaranSiswa = modeTunggal
    ? {
        mode: "perbandingan-tahunan",
        sekolahNama: sekolahAktif.nama,
        tahunIni: tahunAjaran,
        siswaTahunIni: perSekolahDetail[0]?.siswa ?? null,
        tahunSebelumnya,
        siswaTahunSebelumnya: perSekolahDetail[0]?.siswaLalu ?? null,
        selisih: perSekolahDetail[0]?.siswaDelta ?? null,
        persen: perSekolahDetail[0]?.siswaDeltaPersen ?? null,
      }
    : {
        mode: "donat",
        total: tahunanLengkap ? totalSiswa : null,
        item: perSekolahDetail.map((d) => ({
          id: d.id,
          nama: d.nama,
          jenjang: d.jenjang,
          siswa: d.siswa,
          persen: tahunanLengkap ? persenAman(d.siswa, totalSiswa) : null,
        })),
      };

  // 8. Susun peringatan, tabel kondisi sekolah, kesimpulan otomatis, dan kartu KPI
  const aturanAktif = sesuaikanAturanUntukMode(aturan, meta.simulasi);
  const { peringatan, peringatanPerSekolah, ringkasanPeringatan } = buatDaftarPeringatan({
    perSekolahDetail,
    targetSekolah,
    bulan,
    bulanLabel,
    bulanSebelumnyaKode,
    aturan: aturanAktif,
    isSimulasi: meta.simulasi,
  });

  const tabelSekolah = buatTabelSekolah(perSekolahDetail, peringatanPerSekolah, meta.simulasi);

  const kesimpulanOtomatis = buatKesimpulanOtomatis({
    modeTunggal,
    sekolahAktif,
    perSekolahDetail,
    bulanLabel,
    tahunAjaran,
    tahunSebelumnya,
    aturan,
    cakupanKas,
    cakupanSpp,
    cakupanAkademik,
    agregasiTahunan,
    agregasiKas,
    agregasiSpp,
    agregasiAkademik,
  });

  const siswaGuruRingkasan = {
    tahunAjaran,
    tahunSebelumnya: pembandingTahunanAda ? tahunSebelumnya : null,
    siswa: tahunanLengkap ? totalSiswa : null,
    siswaLalu: pembandingTahunanAda ? totalSiswaLalu : null,
    siswaDelta,
    siswaDeltaPersen,
    guru: tahunanLengkap ? totalGuru : null,
    guruLalu: pembandingTahunanAda ? totalGuruLalu : null,
    guruDelta,
    guruDeltaPersen,
    rombel: tahunanLengkap ? totalRombel : null,
    rasioSiswaGuru: tahunanLengkap ? bagiAman(totalSiswa, totalGuru) : null,
    rataSiswaPerRombel: tahunanLengkap ? bagiAman(totalSiswa, totalRombel) : null,
    penjelasanRasio:
      "Rasio siswa per guru menunjukkan berapa siswa untuk setiap guru di sekolah. Rata-rata isi rombel menunjukkan berapa siswa dalam satu kelompok belajar. Keduanya memakai jumlah siswa yang sama, tetapi pembaginya berbeda.",
    perSekolah: perSekolahDetail.map((d) => ({
      id: d.id,
      nama: d.nama,
      jenjang: d.jenjang,
      siswa: d.siswa,
      siswaLalu: d.siswaLalu,
      siswaDelta: d.siswaDelta,
      siswaDeltaPersen: d.siswaDeltaPersen,
      guru: d.guru,
      rombel: d.rombel,
      rasioSiswaGuru: d.rasioSiswaGuru,
      rataSiswaPerRombel: d.rataSiswaPerRombel,
    })),
  };

  const kpi = {
    kartuPertama: modeTunggal
      ? {
          id: "rombel",
          judul: "Jumlah rombel",
          nilai: tahunanLengkap ? totalRombel : null,
          satuan: "rombel",
          konteks: `Tahun ajaran ${tahunAjaran}`,
          tujuanMenu: "siswa-guru",
        }
      : {
          id: "sekolah",
          judul: "Sekolah",
          nilai: targetSekolah.length,
          satuan: "sekolah",
          konteks: formatKonteksJenjang(targetSekolah),
          tujuanMenu: "sekolah",
        },
    siswa: {
      judul: "Siswa",
      nilai: tahunanLengkap ? totalSiswa : null,
      satuan: "siswa",
      perubahan: siswaDelta,
      perubahanPersen: siswaDeltaPersen,
      tahunPembanding: pembandingTahunanAda ? tahunSebelumnya : null,
      konteks: `Tahun ajaran ${tahunAjaran}`,
      tujuanMenu: "siswa-guru",
    },
    guru: {
      judul: "Guru",
      nilai: tahunanLengkap ? totalGuru : null,
      satuan: "guru",
      perubahan: guruDelta,
      perubahanPersen: guruDeltaPersen,
      tahunPembanding: pembandingTahunanAda ? tahunSebelumnya : null,
      konteks: `Tahun ajaran ${tahunAjaran}`,
      tujuanMenu: "siswa-guru",
    },
    saldoKas: {
      judul: "Saldo kas akhir",
      nilai: agregasiKas.ringkasan.saldoAkhir,
      selisihBulan: agregasiKas.ringkasan.selisih,
      statusBulan: agregasiKas.ringkasan.status,
      subtotalTersedia: agregasiKas.ringkasan.subtotalTersedia,
      cakupan: cakupanKas,
      satuan: "rupiah",
      konteks: `Posisi akhir ${bulanLabel}`,
      tujuanMenu: "keuangan",
    },
  };

  return {
    simulasi: meta.simulasi,
    modeData: meta.modeData || (meta.simulasi ? "dummy" : "asli"),
    bisaGantiMode: Boolean(meta.bisaGantiMode),
    sumberDb: meta.sumberDb || (meta.simulasi ? "simulasi-json" : "mariadb"),
    yayasan: meta.yayasan,
    skenario: meta.skenario,
    zonaWaktu: meta.zonaWaktu,
    filter: {
      sekolah: filterSekolah,
      namaCakupan: modeTunggal ? sekolahAktif.nama : `Semua sekolah (${targetSekolah.length} sekolah)`,
      tahunAjaran,
      bulan,
      labelBulan: bulanLabel,
      tanggalPosisi,
      periodeTertutup: true,
    },
    diperbaruiTerakhir,
    statusData,
    catatanSumber,
    kasTerbatas: perSekolahDetail.some((d) => Boolean(d.kas.hanyaPemasukan)),
    cakupan: {
      tahunan: cakupanTahunan,
      pelaporan: cakupanPelaporan,
      kas: cakupanKas,
      spp: cakupanSpp,
      akademik: cakupanAkademik,
    },
    aturanPeringatan: aturanAktif,
    kpi,
    peringatan,
    ringkasanPeringatan,
    kesimpulanOtomatis,
    grafik: {
      trenSiswa,
      persebaranSiswa,
      kasBulanan: seriKasBulanan,
    },
    kas: agregasiKas.ringkasan,
    spp: agregasiSpp.ringkasan,
    akademik: agregasiAkademik.ringkasan,
    siswaGuru: siswaGuruRingkasan,
    tabelSekolah,
    pilihanRingkas: {
      tahunTersedia: pilihan.tahunAjaran,
      bulanTahunIni: daftarBulanTahunIni,
    },
  };
}

/**
 * Menghitung ringkasan khusus satu sekolah lengkap dengan objek profil sekolahnya.
 */
export function hitungDetailSekolah(sumber, idSekolah, query = {}, aturan = ATURAN_PERINGATAN) {
  const daftarSekolah = sumber.ambilSekolah();
  const profilSekolah = daftarSekolah.find((item) => item.id === idSekolah);

  if (!profilSekolah) {
    throw buatGalatValidasi(`Sekolah dengan ID "${idSekolah}" tidak ditemukan.`);
  }

  const ringkasan = hitungRingkasan(sumber, { ...query, sekolah: idSekolah }, aturan);
  return {
    ...ringkasan,
    profilSekolah,
  };
}
