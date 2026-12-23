// Perhitungan murni, agregasi berbobot, deteksi data sebagian/kosong,
// dan pembuat peringatan untuk modul Dashboard Yayasan.

import { ATURAN_PERINGATAN, labelBulan, labelTanggalPosisi } from "./aturan.js";

const fmtAngka = new Intl.NumberFormat("id-ID");
const fmtDesimal1 = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtRupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function galatValidasi(pesan) {
  const err = new Error(pesan);
  err.status = 400;
  return err;
}

export function isAngkaValid(v) {
  return typeof v === "number" && Number.isFinite(v);
}

export function bagiAman(pembilang, penyebut) {
  if (!isAngkaValid(pembilang) || !isAngkaValid(penyebut) || penyebut === 0) return null;
  return pembilang / penyebut;
}

export function persenAman(pembilang, penyebut) {
  const rasio = bagiAman(pembilang, penyebut);
  return rasio === null ? null : rasio * 100;
}

function formatRupiahTeks(nilai) {
  if (!isAngkaValid(nilai)) return "belum tersedia";
  return fmtRupiah.format(Math.round(nilai)).replace(/\s+/g, "");
}

function formatPersenTeks(nilai) {
  if (!isAngkaValid(nilai)) return "belum tersedia";
  return `${fmtDesimal1.format(nilai)}%`;
}

function hitungTahunSebelumnya(daftarTahunUrut, tahunDipilih) {
  const idx = daftarTahunUrut.indexOf(tahunDipilih);
  return idx > 0 ? daftarTahunUrut[idx - 1] : null;
}

function cekKasValid(kas) {
  return Boolean(
    kas && isAngkaValid(kas.saldoAwal) && isAngkaValid(kas.pemasukan) && isAngkaValid(kas.pengeluaran),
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

function cekAkademikValid(ak) {
  return Boolean(
    ak &&
      isAngkaValid(ak.hadir) &&
      isAngkaValid(ak.kesempatanHadir) &&
      isAngkaValid(ak.tugasWajib) &&
      isAngkaValid(ak.jawabanMasuk) &&
      isAngkaValid(ak.jawabanDinilai) &&
      isAngkaValid(ak.totalSkor),
  );
}

function ekstrakStrukturWaktu(bulanan, tahunan) {
  const bulanPerTahunMap = new Map();
  for (const row of bulanan) {
    if (!row?.tahunAjaran || !row?.bulan) continue;
    if (!bulanPerTahunMap.has(row.tahunAjaran)) bulanPerTahunMap.set(row.tahunAjaran, new Set());
    bulanPerTahunMap.get(row.tahunAjaran).add(row.bulan);
  }
  // Hanya tahun ajaran yang punya laporan bulanan untuk filter utama.
  const tahunLaporan = [...bulanPerTahunMap.keys()].sort();
  const bulanPerTahun = {};
  for (const th of tahunLaporan) {
    const daftar = [...bulanPerTahunMap.get(th)].sort();
    bulanPerTahun[th] = daftar.map((kode) => ({
      kode,
      label: labelBulan(kode),
      labelSingkat: labelBulan(kode).split(" ")[0].slice(0, 3),
      tanggalPosisi: labelTanggalPosisi(kode),
    }));
  }
  const semuaTahunRiwayat = [...new Set(tahunan.map((t) => t.tahunAjaran).filter(Boolean))].sort();
  return { tahunLaporan, bulanPerTahun, semuaTahunRiwayat };
}

export function ambilPilihan(sumber, aturan = ATURAN_PERINGATAN) {
  const meta = sumber.ambilMetadata();
  const sekolah = sumber.ambilSekolah();
  const tahunan = sumber.ambilTahunan();
  const bulanan = sumber.ambilBulanan();
  const { tahunLaporan, bulanPerTahun } = ekstrakStrukturWaktu(bulanan, tahunan);

  let defaultTahun = meta.pilihanAwal.tahunAjaran;
  if (!tahunLaporan.includes(defaultTahun)) defaultTahun = tahunLaporan.at(-1) || "";
  const daftarBulanDefault = bulanPerTahun[defaultTahun] || [];
  let defaultBulan = meta.pilihanAwal.bulan;
  if (!daftarBulanDefault.some((b) => b.kode === defaultBulan)) {
    defaultBulan = daftarBulanDefault.at(-1)?.kode || "";
  }
  let defaultSekolah = meta.pilihanAwal.sekolah;
  if (defaultSekolah !== "semua" && !sekolah.some((s) => s.id === defaultSekolah)) {
    defaultSekolah = "semua";
  }

  return {
    simulasi: meta.simulasi,
    yayasan: meta.yayasan,
    skenario: meta.skenario,
    zonaWaktu: meta.zonaWaktu,
    sekolah: sekolah.map((s) => ({
      id: s.id,
      nama: s.nama,
      jenjang: s.jenjang,
    })),
    tahunAjaran: [...tahunLaporan].reverse(),
    bulanPerTahun,
    pilihanAwal: {
      sekolah: defaultSekolah,
      tahunAjaran: defaultTahun,
      bulan: defaultBulan,
    },
    aturanPeringatan: aturan,
  };
}

export function validasiFilter(sumber, query = {}) {
  const pilihan = ambilPilihan(sumber);
  const sekolah = query.sekolah ?? pilihan.pilihanAwal.sekolah;
  const tahunAjaran = query.tahunAjaran ?? pilihan.pilihanAwal.tahunAjaran;
  const bulan = query.bulan ?? pilihan.pilihanAwal.bulan;

  if (sekolah !== "semua" && !pilihan.sekolah.some((s) => s.id === sekolah)) {
    throw galatValidasi(`Pilihan sekolah "${sekolah}" tidak ditemukan.`);
  }
  if (!pilihan.tahunAjaran.length) {
    return { sekolah, tahunAjaran: tahunAjaran || "", bulan: bulan || "", pilihan, tanpaLaporan: true };
  }
  if (!pilihan.tahunAjaran.includes(tahunAjaran)) {
    throw galatValidasi(
      `Tahun ajaran "${tahunAjaran}" belum memiliki laporan bulanan. Pilih salah satu: ${pilihan.tahunAjaran.join(", ")}.`,
    );
  }
  const bulanValid = pilihan.bulanPerTahun[tahunAjaran] || [];
  if (!bulanValid.some((b) => b.kode === bulan)) {
    throw galatValidasi(
      `Bulan "${bulan}" tidak tersedia pada tahun ajaran ${tahunAjaran}. Bulan tersedia: ${bulanValid.map((b) => b.label).join(", ")}.`,
    );
  }
  return { sekolah, tahunAjaran, bulan, pilihan, tanpaLaporan: false };
}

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
  return {
    tersedia: true,
    saldoAwal: raw.saldoAwal,
    pemasukan: raw.pemasukan,
    pengeluaran: raw.pengeluaran,
    selisih,
    saldoAkhir,
    status: selisih < 0 ? "defisit" : selisih > 0 ? "surplus" : "seimbang",
  };
}

function buatCakupan(targetSekolah, daftarAdaIds) {
  const setAda = new Set(daftarAdaIds);
  const kurang = targetSekolah.filter((s) => !setAda.has(s.id)).map((s) => s.nama);
  const tersedia = targetSekolah.length - kurang.length;
  const total = targetSekolah.length;
  return {
    tersedia,
    total,
    lengkap: tersedia === total && total > 0,
    kosong: tersedia === 0,
    sekolahKurang: kurang,
    label:
      tersedia === 0
        ? "Belum ada data pada periode ini"
        : tersedia === total
          ? `Lengkap (${total} dari ${total} sekolah)`
          : `Data ${tersedia} dari ${total} sekolah`,
  };
}

function cekPembulatanPersen(p1, p2, p3) {
  if (!isAngkaValid(p1) || !isAngkaValid(p2) || !isAngkaValid(p3)) return null;
  const jumlahBulat = Number(p1.toFixed(1)) + Number(p2.toFixed(1)) + Number(p3.toFixed(1));
  if (Math.abs(jumlahBulat - 100) >= 0.05) {
    return `Jumlah tampilan persentase (${fmtDesimal1.format(jumlahBulat)}%) berbeda tipis dari 100% karena pembulatan satu angka desimal; perhitungan asli tetap tepat 100%.`;
  }
  return null;
}

export function hitungRingkasan(sumber, query = {}, aturan = ATURAN_PERINGATAN) {
  const { sekolah: filterSekolah, tahunAjaran, bulan, pilihan, tanpaLaporan } = validasiFilter(sumber, query);
  const meta = sumber.ambilMetadata();
  const semuaSekolah = sumber.ambilSekolah();
  const tahunan = sumber.ambilTahunan();
  const bulanan = sumber.ambilBulanan();
  const { bulanPerTahun, semuaTahunRiwayat } = ekstrakStrukturWaktu(bulanan, tahunan);

  const targetSekolah =
    filterSekolah === "semua" ? semuaSekolah : semuaSekolah.filter((s) => s.id === filterSekolah);
  const targetIds = new Set(targetSekolah.map((s) => s.id));
  const modeTunggal = filterSekolah !== "semua";
  const sekolahAktif = modeTunggal ? targetSekolah[0] : null;

  // Indeks tahunan: tahunAjaran -> sekolahId -> row
  const indeksTahunan = new Map();
  for (const row of tahunan) {
    if (!indeksTahunan.has(row.tahunAjaran)) indeksTahunan.set(row.tahunAjaran, new Map());
    indeksTahunan.get(row.tahunAjaran).set(row.sekolah, row);
  }

  // Indeks bulanan: bulan -> sekolahId -> row (khusus tahunAjaran terpilih)
  const indeksBulanan = new Map();
  for (const row of bulanan) {
    if (row.tahunAjaran !== tahunAjaran) continue;
    if (!indeksBulanan.has(row.bulan)) indeksBulanan.set(row.bulan, new Map());
    indeksBulanan.get(row.bulan).set(row.sekolah, row);
  }

  const daftarBulanTahunIni = bulanPerTahun[tahunAjaran] || [];
  const indeksBulanTerpilih = daftarBulanTahunIni.findIndex((b) => b.kode === bulan);
  const bulanSebelumnyaKode = indeksBulanTerpilih > 0 ? daftarBulanTahunIni[indeksBulanTerpilih - 1].kode : null;
  const bulanLabel = labelBulan(bulan);
  const tanggalPosisi = labelTanggalPosisi(bulan);
  const tahunSebelumnya = hitungTahunSebelumnya(semuaTahunRiwayat, tahunAjaran);

  // Data tahunan pada tahun ajaran terpilih dan sebelumnya
  const petaTahunanIni = indeksTahunan.get(tahunAjaran) || new Map();
  const petaTahunanLalu = tahunSebelumnya ? indeksTahunan.get(tahunSebelumnya) || new Map() : new Map();

  let totalSiswa = 0;
  let totalGuru = 0;
  let totalRombel = 0;
  let jumlahTahunanAda = 0;
  let totalSiswaLalu = 0;
  let totalGuruLalu = 0;
  let jumlahTahunanLaluAda = 0;

  for (const s of targetSekolah) {
    const tIni = petaTahunanIni.get(s.id);
    if (tIni && isAngkaValid(tIni.siswa) && isAngkaValid(tIni.guru) && isAngkaValid(tIni.rombel)) {
      totalSiswa += tIni.siswa;
      totalGuru += tIni.guru;
      totalRombel += tIni.rombel;
      jumlahTahunanAda++;
    }
    const tLalu = petaTahunanLalu.get(s.id);
    if (tLalu && isAngkaValid(tLalu.siswa) && isAngkaValid(tLalu.guru)) {
      totalSiswaLalu += tLalu.siswa;
      totalGuruLalu += tLalu.guru;
      jumlahTahunanLaluAda++;
    }
  }

  const tahunanLengkap = jumlahTahunanAda === targetSekolah.length && targetSekolah.length > 0;
  const pembandingTahunanAda =
    Boolean(tahunSebelumnya) && jumlahTahunanLaluAda === targetSekolah.length && tahunanLengkap;

  const siswaDelta = pembandingTahunanAda ? totalSiswa - totalSiswaLalu : null;
  const siswaDeltaPersen = pembandingTahunanAda ? persenAman(siswaDelta, totalSiswaLalu) : null;
  const guruDelta = pembandingTahunanAda ? totalGuru - totalGuruLalu : null;
  const guruDeltaPersen = pembandingTahunanAda ? persenAman(guruDelta, totalGuruLalu) : null;

  // Data bulanan pada bulan terpilih dan bulan sebelumnya
  const petaBulanIni = indeksBulanan.get(bulan) || new Map();
  const petaBulanLalu = bulanSebelumnyaKode ? indeksBulanan.get(bulanSebelumnyaKode) || new Map() : new Map();

  const perSekolahDetail = targetSekolah.map((s) => {
    const tIni = petaTahunanIni.get(s.id);
    const tLalu = petaTahunanLalu.get(s.id);
    const bIni = tanpaLaporan ? null : petaBulanIni.get(s.id) || null;
    const bLalu = !tanpaLaporan && bulanSebelumnyaKode ? petaBulanLalu.get(s.id) || null : null;

    const kas = hitungMetrikKas(bIni?.kas);
    const kasLalu = hitungMetrikKas(bLalu?.kas);
    const spp = hitungMetrikSpp(bIni?.spp);
    const akademik = hitungMetrikAkademik(bIni?.akademik);
    const akademikLalu = hitungMetrikAkademik(bLalu?.akademik);

    const siswa = isAngkaValid(tIni?.siswa) ? tIni.siswa : null;
    const guru = isAngkaValid(tIni?.guru) ? tIni.guru : null;
    const rombel = isAngkaValid(tIni?.rombel) ? tIni.rombel : null;
    const siswaLalu = isAngkaValid(tLalu?.siswa) ? tLalu.siswa : null;
    const siswaPerubahan = siswa !== null && siswaLalu !== null ? siswa - siswaLalu : null;
    const siswaPerubahanPersen = siswaPerubahan !== null ? persenAman(siswaPerubahan, siswaLalu) : null;

    const kehadiranDeltaPp =
      akademik.kehadiranPersen !== null && akademikLalu.kehadiranPersen !== null
        ? akademik.kehadiranPersen - akademikLalu.kehadiranPersen
        : null;
    const pengumpulanDeltaPp =
      akademik.pengumpulanPersen !== null && akademikLalu.pengumpulanPersen !== null
        ? akademik.pengumpulanPersen - akademikLalu.pengumpulanPersen
        : null;
    const dinilaiDeltaPp =
      akademik.proporsiDinilaiPersen !== null && akademikLalu.proporsiDinilaiPersen !== null
        ? akademik.proporsiDinilaiPersen - akademikLalu.proporsiDinilaiPersen
        : null;
    const rataNilaiDelta =
      akademik.rataNilai !== null && akademikLalu.rataNilai !== null
        ? akademik.rataNilai - akademikLalu.rataNilai
        : null;

    const bagianKurang = [];
    if (!kas.tersedia) bagianKurang.push("keuangan");
    if (!spp.tersedia) bagianKurang.push("SPP");
    if (!akademik.tersedia) bagianKurang.push("akademik");

    return {
      ...s,
      diperbaruiPada: bIni?.diperbaruiPada || null,
      siswa,
      siswaLalu,
      siswaDelta: siswaPerubahan,
      siswaDeltaPersen: siswaPerubahanPersen,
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
        kehadiranPp: kehadiranDeltaPp,
        pengumpulanPp: pengumpulanDeltaPp,
        dinilaiPp: dinilaiDeltaPp,
        rataNilai: rataNilaiDelta,
      },
      bagianKurang,
      laporanLengkap: bagianKurang.length === 0,
    };
  });

  // Cakupan data per bidang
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

  const statusData =
    cakupanKas.kosong && cakupanSpp.kosong && cakupanAkademik.kosong
      ? "kosong"
      : cakupanKas.lengkap && cakupanSpp.lengkap && cakupanAkademik.lengkap
        ? "lengkap"
        : "sebagian";

  const semuaWaktuUpdate = perSekolahDetail
    .map((d) => d.diperbaruiPada)
    .filter(Boolean)
    .sort();
  const diperbaruiTerakhir = semuaWaktuUpdate.at(-1) || null;

  // Agregasi KAS bulan terpilih
  const daftarKasAda = perSekolahDetail.filter((d) => d.kas.tersedia);
  const sumSaldoAwal = daftarKasAda.reduce((acc, d) => acc + d.kas.saldoAwal, 0);
  const sumPemasukan = daftarKasAda.reduce((acc, d) => acc + d.kas.pemasukan, 0);
  const sumPengeluaran = daftarKasAda.reduce((acc, d) => acc + d.kas.pengeluaran, 0);
  const sumSelisih = sumPemasukan - sumPengeluaran;
  const sumSaldoAkhir = sumSaldoAwal + sumSelisih;

  // Pembanding kas bulan lalu hanya sah jika lengkap pada kedua bulan untuk cakupan sama
  const daftarKasLaluAda = perSekolahDetail.filter((d) => d.kasLalu.tersedia);
  const kasBulanLaluLengkap = Boolean(bulanSebelumnyaKode) && daftarKasLaluAda.length === targetSekolah.length;
  const saldoAkhirBulanLalu = kasBulanLaluLengkap
    ? daftarKasLaluAda.reduce((acc, d) => acc + d.kasLalu.saldoAkhir, 0)
    : null;
  const selisihBulanLalu = kasBulanLaluLengkap
    ? daftarKasLaluAda.reduce((acc, d) => acc + d.kasLalu.selisih, 0)
    : null;

  const kasRingkasan = {
    cakupan: cakupanKas,
    saldoAwal: cakupanKas.lengkap ? sumSaldoAwal : null,
    pemasukan: cakupanKas.lengkap ? sumPemasukan : null,
    pengeluaran: cakupanKas.lengkap ? sumPengeluaran : null,
    selisih: cakupanKas.lengkap ? sumSelisih : null,
    saldoAkhir: cakupanKas.lengkap ? sumSaldoAkhir : null,
    status: !cakupanKas.lengkap
      ? cakupanKas.kosong
        ? "kosong"
        : "sebagian"
      : sumSelisih < 0
        ? "defisit"
        : sumSelisih > 0
          ? "surplus"
          : "seimbang",
    subtotalTersedia:
      !cakupanKas.lengkap && !cakupanKas.kosong
        ? {
            saldoAwal: sumSaldoAwal,
            pemasukan: sumPemasukan,
            pengeluaran: sumPengeluaran,
            selisih: sumSelisih,
            saldoAkhir: sumSaldoAkhir,
            labelCakupan: cakupanKas.label,
            sekolahKurang: cakupanKas.sekolahKurang,
          }
        : null,
    pembandingBulanLalu:
      cakupanKas.lengkap && kasBulanLaluLengkap
        ? {
            bulan: bulanSebelumnyaKode,
            labelBulan: labelBulan(bulanSebelumnyaKode),
            saldoAkhirLalu: saldoAkhirBulanLalu,
            perubahanSaldoAkhir: sumSaldoAkhir - saldoAkhirBulanLalu,
            selisihLalu: selisihBulanLalu,
            perubahanSelisih: sumSelisih - selisihBulanLalu,
          }
        : null,
    alasanTanpaPembanding: !bulanSebelumnyaKode
      ? `${bulanLabel} adalah bulan awal tahun ajaran ${tahunAjaran} pada data ini, sehingga belum memiliki pembanding bulan sebelumnya dalam periode yang sama.`
      : !cakupanKas.lengkap || !kasBulanLaluLengkap
        ? "Perbandingan dengan bulan sebelumnya belum dapat dihitung penuh karena sebagian laporan keuangan belum lengkap."
        : null,
  };

  // Seri KAS Bulanan (Juli s.d. bulan terpilih)
  const seriKasBulanan = tanpaLaporan
    ? []
    : daftarBulanTahunIni.slice(0, indeksBulanTerpilih + 1).map((itemBulan) => {
        const peta = indeksBulanan.get(itemBulan.kode) || new Map();
        const tersediaList = [];
        const kurangNama = [];
        for (const s of targetSekolah) {
          const row = peta.get(s.id);
          const mk = hitungMetrikKas(row?.kas);
          if (mk.tersedia) tersediaList.push(mk);
          else kurangNama.push(s.nama);
        }
        const lengkap = tersediaList.length === targetSekolah.length && targetSekolah.length > 0;
        const kosong = tersediaList.length === 0;
        const pms = tersediaList.reduce((a, x) => a + x.pemasukan, 0);
        const pgl = tersediaList.reduce((a, x) => a + x.pengeluaran, 0);
        const saw = tersediaList.reduce((a, x) => a + x.saldoAwal, 0);
        const sls = pms - pgl;
        const sak = saw + sls;
        return {
          bulan: itemBulan.kode,
          label: itemBulan.label,
          labelSingkat: itemBulan.labelSingkat,
          terpilih: itemBulan.kode === bulan,
          lengkap,
          kosong,
          tersedia: tersediaList.length,
          totalSekolah: targetSekolah.length,
          sekolahKurang: kurangNama,
          pemasukan: lengkap ? pms : null,
          pengeluaran: lengkap ? pgl : null,
          selisih: lengkap ? sls : null,
          saldoAwal: lengkap ? saw : null,
          saldoAkhir: lengkap ? sak : null,
          subtotalPemasukan: !lengkap && !kosong ? pms : null,
          subtotalPengeluaran: !lengkap && !kosong ? pgl : null,
          subtotalSelisih: !lengkap && !kosong ? sls : null,
          defisit: lengkap ? sls < 0 : !kosong ? sls < 0 : false,
        };
      });

  // Agregasi SPP bulan terpilih
  const daftarSppAda = perSekolahDetail.filter((d) => d.spp.tersedia);
  const sumLunas = daftarSppAda.reduce((a, d) => a + d.spp.lunas, 0);
  const sumBelumJatuhTempo = daftarSppAda.reduce((a, d) => a + d.spp.belumJatuhTempo, 0);
  const sumMenunggak = daftarSppAda.reduce((a, d) => a + d.spp.menunggak, 0);
  const sumTertagih = sumLunas + sumBelumJatuhTempo + sumMenunggak;
  const sumTotalTagihan = daftarSppAda.reduce((a, d) => a + d.spp.totalTagihan, 0);
  const sumPembayaranTercatat = daftarSppAda.reduce((a, d) => a + d.spp.pembayaranTercatat, 0);
  const sumNominalBelumJatuhTempo = daftarSppAda.reduce((a, d) => a + d.spp.nominalBelumJatuhTempo, 0);
  const sumNominalTunggakan = daftarSppAda.reduce((a, d) => a + d.spp.nominalTunggakan, 0);
  const sumSisaBelumDibayar = sumNominalBelumJatuhTempo + sumNominalTunggakan;

  const pLunas = persenAman(sumLunas, sumTertagih);
  const pBelum = persenAman(sumBelumJatuhTempo, sumTertagih);
  const pMenunggak = persenAman(sumMenunggak, sumTertagih);

  const sppRingkasan = {
    cakupan: cakupanSpp,
    lunas: cakupanSpp.lengkap ? sumLunas : null,
    belumJatuhTempo: cakupanSpp.lengkap ? sumBelumJatuhTempo : null,
    menunggak: cakupanSpp.lengkap ? sumMenunggak : null,
    totalTertagih: cakupanSpp.lengkap ? sumTertagih : null,
    persenLunas: cakupanSpp.lengkap ? pLunas : null,
    persenBelumJatuhTempo: cakupanSpp.lengkap ? pBelum : null,
    persenMenunggak: cakupanSpp.lengkap ? pMenunggak : null,
    totalTagihan: cakupanSpp.lengkap ? sumTotalTagihan : null,
    pembayaranTercatat: cakupanSpp.lengkap ? sumPembayaranTercatat : null,
    nominalBelumJatuhTempo: cakupanSpp.lengkap ? sumNominalBelumJatuhTempo : null,
    nominalTunggakan: cakupanSpp.lengkap ? sumNominalTunggakan : null,
    sisaBelumDibayar: cakupanSpp.lengkap ? sumSisaBelumDibayar : null,
    subtotalTersedia:
      !cakupanSpp.lengkap && !cakupanSpp.kosong
        ? {
            lunas: sumLunas,
            belumJatuhTempo: sumBelumJatuhTempo,
            menunggak: sumMenunggak,
            totalTertagih: sumTertagih,
            persenLunas: pLunas,
            persenBelumJatuhTempo: pBelum,
            persenMenunggak: pMenunggak,
            totalTagihan: sumTotalTagihan,
            pembayaranTercatat: sumPembayaranTercatat,
            nominalBelumJatuhTempo: sumNominalBelumJatuhTempo,
            nominalTunggakan: sumNominalTunggakan,
            sisaBelumDibayar: sumSisaBelumDibayar,
            labelCakupan: cakupanSpp.label,
            sekolahKurang: cakupanSpp.sekolahKurang,
          }
        : null,
    catatanPembulatan: cakupanSpp.lengkap ? cekPembulatanPersen(pLunas, pBelum, pMenunggak) : null,
    batasan:
      "Pada simulasi ini, setiap siswa memiliki satu tagihan SPP utuh per bulan tanpa cicilan. Pembayaran SPP tercatat sudah termasuk di dalam pemasukan kas dan tidak dijumlahkan ulang.",
    perSekolah: perSekolahDetail.map((d) => ({
      id: d.id,
      nama: d.nama,
      jenjang: d.jenjang,
      ...d.spp,
    })),
  };

  // Agregasi AKADEMIK (berbobot dari total pembilang / total penyebut!)
  const daftarAkAda = perSekolahDetail.filter((d) => d.akademik.tersedia);
  const sumHadir = daftarAkAda.reduce((a, d) => a + d.akademik.hadir, 0);
  const sumKesempatan = daftarAkAda.reduce((a, d) => a + d.akademik.kesempatanHadir, 0);
  const sumTugas = daftarAkAda.reduce((a, d) => a + d.akademik.tugasWajib, 0);
  const sumMasuk = daftarAkAda.reduce((a, d) => a + d.akademik.jawabanMasuk, 0);
  const sumDinilai = daftarAkAda.reduce((a, d) => a + d.akademik.jawabanDinilai, 0);
  const sumSkor = daftarAkAda.reduce((a, d) => a + d.akademik.totalSkor, 0);

  const daftarAkLaluAda = perSekolahDetail.filter((d) => d.akademikLalu.tersedia);
  const akLaluLengkap = Boolean(bulanSebelumnyaKode) && daftarAkLaluAda.length === targetSekolah.length;
  const kehadiranGabungan = persenAman(sumHadir, sumKesempatan);
  const pengumpulanGabungan = persenAman(sumMasuk, sumTugas);
  const dinilaiGabungan = persenAman(sumDinilai, sumMasuk);
  const rataNilaiGabungan = bagiAman(sumSkor, sumDinilai);

  let akPembanding = null;
  if (cakupanAkademik.lengkap && akLaluLengkap) {
    const lHadir = daftarAkLaluAda.reduce((a, d) => a + d.akademikLalu.hadir, 0);
    const lKesempatan = daftarAkLaluAda.reduce((a, d) => a + d.akademikLalu.kesempatanHadir, 0);
    const lTugas = daftarAkLaluAda.reduce((a, d) => a + d.akademikLalu.tugasWajib, 0);
    const lMasuk = daftarAkLaluAda.reduce((a, d) => a + d.akademikLalu.jawabanMasuk, 0);
    const lDinilai = daftarAkLaluAda.reduce((a, d) => a + d.akademikLalu.jawabanDinilai, 0);
    const lSkor = daftarAkLaluAda.reduce((a, d) => a + d.akademikLalu.totalSkor, 0);
    const lKeh = persenAman(lHadir, lKesempatan);
    const lPeng = persenAman(lMasuk, lTugas);
    const lDin = persenAman(lDinilai, lMasuk);
    const lNilai = bagiAman(lSkor, lDinilai);
    akPembanding = {
      bulan: bulanSebelumnyaKode,
      labelBulan: labelBulan(bulanSebelumnyaKode),
      kehadiranPp: kehadiranGabungan !== null && lKeh !== null ? kehadiranGabungan - lKeh : null,
      pengumpulanPp: pengumpulanGabungan !== null && lPeng !== null ? pengumpulanGabungan - lPeng : null,
      dinilaiPp: dinilaiGabungan !== null && lDin !== null ? dinilaiGabungan - lDin : null,
      rataNilai: rataNilaiGabungan !== null && lNilai !== null ? rataNilaiGabungan - lNilai : null,
    };
  }

  const akademikRingkasan = {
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
    subtotalTersedia:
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
        : null,
    pembandingBulanLalu: akPembanding,
    penjelasanRumus: {
      kehadiran:
        "Kehadiran = total kehadiran dibagi total kesempatan hadir (jumlah siswa × hari belajar), lalu dikali 100%. Untuk gabungan yayasan, pembilang dan penyebut dijumlahkan dulu agar sekolah bersiswa lebih banyak terhitung proporsional.",
      pengumpulan:
        "Pengumpulan tugas = jumlah jawaban masuk dibagi jumlah tugas wajib dikali 100%. Dihitung berbobot dari total jawaban seluruh sekolah.",
      dinilai:
        "Jawaban dinilai = jumlah jawaban yang sudah diberi nilai dibagi jumlah jawaban masuk dikali 100%. Jika jawaban masuk 0, tampil 'Belum ada data'.",
      rataNilai:
        "Rata-rata nilai = total skor dibagi jumlah jawaban yang sudah dinilai. Nilai lintas jenjang (SD hingga SMK) tidak boleh dipakai untuk menentukan peringkat sekolah terbaik karena mata pelajaran dan tingkat kesulitannya berbeda.",
    },
    perSekolah: perSekolahDetail.map((d) => ({
      id: d.id,
      nama: d.nama,
      jenjang: d.jenjang,
      ...d.akademik,
      perubahanBulanLalu: d.perubahanBulanLalu,
    })),
  };

  // Tren siswa 5 tahun ajaran sampai tahun terpilih (tanpa mengarang tahun yang tidak ada)
  const tahunSampaiIni = semuaTahunRiwayat.filter((th) => th <= tahunAjaran).slice(-5);
  const trenSiswa = tahunSampaiIni.map((th) => {
    const peta = indeksTahunan.get(th) || new Map();
    const perSekolah = {};
    let total = 0;
    let lengkap = true;
    for (const s of targetSekolah) {
      const r = peta.get(s.id);
      if (r && isAngkaValid(r.siswa)) {
        perSekolah[s.id] = r.siswa;
        total += r.siswa;
      } else {
        perSekolah[s.id] = null;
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

  // Persebaran siswa (donat untuk semua sekolah, perbandingan tahunan untuk 1 sekolah)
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

  // Pembuatan daftar peringatan per sekolah (tidak boleh tertutup surplus gabungan!)
  const peringatan = [];
  const peringatanPerSekolah = new Map(targetSekolah.map((s) => [s.id, []]));

  for (const d of perSekolahDetail) {
    if (aturan.peringatanDataKurang && d.bagianKurang.length > 0) {
      const item = {
        id: `kelengkapan-${d.id}-${bulan}`,
        tingkat: "tinggi",
        prioritas: 1,
        kategori: "kelengkapan",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Laporan ${d.bagianKurang.join(" & ")} ${d.nama} belum masuk`,
        angkaUtama: `Belum tersedia`,
        periodeLabel: bulanLabel,
        penjelasan: `Bagian ${d.bagianKurang.join(", ")} untuk ${d.nama} pada ${bulanLabel} belum tersedia, sehingga total gabungan tidak dihitung penuh.`,
        labelAksi: `Cek data ${d.jenjang}`,
        tujuanMenu: "sekolah",
        tujuanSekolah: d.id,
        fokusBagian: "detail",
      };
      peringatan.push(item);
      peringatanPerSekolah.get(d.id).push(item);
    }

    if (d.kas.tersedia && d.kas.selisih < aturan.kasDefisitBatas) {
      const nominalDefisit = Math.abs(d.kas.selisih);
      const item = {
        id: `defisit-${d.id}-${bulan}`,
        tingkat: "tinggi",
        prioritas: 2,
        kategori: "keuangan",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Defisit kas ${d.nama}`,
        angkaUtama: `-${formatRupiahTeks(nominalDefisit)}`,
        periodeLabel: bulanLabel,
        penjelasan: `Pengeluaran ${formatRupiahTeks(d.kas.pengeluaran)} melebihi pemasukan ${formatRupiahTeks(d.kas.pemasukan)} (defisit ${formatRupiahTeks(nominalDefisit)}). Saldo kas akhir masih ${formatRupiahTeks(d.kas.saldoAkhir)}.`,
        labelAksi: `Cek keuangan ${d.jenjang}`,
        tujuanMenu: "keuangan",
        tujuanSekolah: d.id,
        fokusBagian: "kas",
      };
      peringatan.push(item);
      peringatanPerSekolah.get(d.id).push(item);
    }

    if (
      d.akademik.tersedia &&
      d.akademik.kehadiranPersen !== null &&
      d.akademik.kehadiranPersen < aturan.kehadiranMinPersen
    ) {
      const infoTurun =
        d.perubahanBulanLalu.kehadiranPp !== null && d.perubahanBulanLalu.kehadiranPp < 0
          ? `, turun ${fmtDesimal1.format(Math.abs(d.perubahanBulanLalu.kehadiranPp))} poin persentase dari ${labelBulan(bulanSebelumnyaKode)}`
          : "";
      const item = {
        id: `kehadiran-${d.id}-${bulan}`,
        tingkat: "sedang",
        prioritas: 3,
        kategori: "akademik",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Kehadiran ${d.nama} di bawah ${aturan.kehadiranMinPersen}%`,
        angkaUtama: formatPersenTeks(d.akademik.kehadiranPersen),
        periodeLabel: bulanLabel,
        penjelasan: `Kehadiran tercatat ${formatPersenTeks(d.akademik.kehadiranPersen)} (${fmtAngka.format(d.akademik.hadir)} dari ${fmtAngka.format(d.akademik.kesempatanHadir)} kesempatan hadir)${infoTurun}. Perlu dicek bersama pihak sekolah.`,
        labelAksi: `Cek akademik ${d.jenjang}`,
        tujuanMenu: "akademik",
        tujuanSekolah: d.id,
        fokusBagian: "kehadiran",
      };
      peringatan.push(item);
      peringatanPerSekolah.get(d.id).push(item);
    }

    if (
      d.spp.tersedia &&
      d.spp.persenMenunggak !== null &&
      d.spp.persenMenunggak >= aturan.tunggakanMinPersen
    ) {
      const item = {
        id: `spp-${d.id}-${bulan}`,
        tingkat: "sedang",
        prioritas: 4,
        kategori: "spp",
        sekolahId: d.id,
        sekolahNama: d.nama,
        jenjang: d.jenjang,
        judul: `Tunggakan SPP ${d.nama} mencapai ${formatPersenTeks(d.spp.persenMenunggak)}`,
        angkaUtama: `${fmtAngka.format(d.spp.menunggak)} siswa (${formatRupiahTeks(d.spp.nominalTunggakan)})`,
        periodeLabel: bulanLabel,
        penjelasan: `${fmtAngka.format(d.spp.menunggak)} dari ${fmtAngka.format(d.spp.totalTertagih)} siswa (${formatPersenTeks(d.spp.persenMenunggak)}) menunggak SPP sebesar ${formatRupiahTeks(d.spp.nominalTunggakan)}, melewati ambang simulasi ${aturan.tunggakanMinPersen}%.`,
        labelAksi: `Cek SPP ${d.jenjang}`,
        tujuanMenu: "keuangan",
        tujuanSekolah: d.id,
        fokusBagian: "spp",
      };
      peringatan.push(item);
      peringatanPerSekolah.get(d.id).push(item);
    }
  }

  peringatan.sort((a, b) => a.prioritas - b.prioritas);

  // Tabel kondisi sekolah
  const tabelSekolah = perSekolahDetail.map((d) => {
    const daftarAlert = peringatanPerSekolah.get(d.id) || [];
    let status = "aman";
    let labelStatus = "Aman";
    let alasanStatus = "Kas surplus/seimbang, kehadiran dan tunggakan dalam batas simulasi.";
    if (!d.laporanLengkap) {
      status = "data-kurang";
      labelStatus = "Data belum lengkap";
      alasanStatus = `Laporan ${d.bagianKurang.join(" & ")} belum tersedia.`;
    } else if (daftarAlert.some((p) => p.tingkat === "tinggi")) {
      status = "penting";
      labelStatus = "Perlu tindakan";
      alasanStatus = daftarAlert.map((p) => p.judul).join("; ");
    } else if (daftarAlert.length > 0) {
      status = "perlu-ditinjau";
      labelStatus = "Perlu ditinjau";
      alasanStatus = daftarAlert.map((p) => p.judul).join("; ");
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

  // Kesimpulan singkat otomatis yang menjawab 3 pertanyaan inti berdasarkan angka nyata
  const sekolahDefisit = perSekolahDetail.filter((d) => d.kas.tersedia && d.kas.selisih < 0);
  let kesimpulanKeuangan = "";
  if (cakupanKas.kosong) {
    kesimpulanKeuangan = `Belum ada laporan keuangan pada ${bulanLabel}.`;
  } else if (!cakupanKas.lengkap) {
    kesimpulanKeuangan = `Laporan keuangan baru tersedia untuk ${cakupanKas.tersedia} dari ${cakupanKas.total} sekolah (${cakupanKas.sekolahKurang.join(", ")} belum masuk), sehingga saldo gabungan penuh belum ditampilkan.`;
  } else if (modeTunggal) {
    const k = perSekolahDetail[0].kas;
    kesimpulanKeuangan =
      k.selisih < 0
        ? `Pada ${bulanLabel}, ${sekolahAktif.nama} defisit ${formatRupiahTeks(Math.abs(k.selisih))} (pemasukan ${formatRupiahTeks(k.pemasukan)}, pengeluaran ${formatRupiahTeks(k.pengeluaran)}). Saldo kas akhir masih ${formatRupiahTeks(k.saldoAkhir)}.`
        : `Pada ${bulanLabel}, ${sekolahAktif.nama} ${k.selisih > 0 ? "surplus" : "seimbang"} ${formatRupiahTeks(k.selisih)} dengan saldo kas akhir ${formatRupiahTeks(k.saldoAkhir)}.`;
  } else if (sekolahDefisit.length > 0) {
    const daftarDefisit = sekolahDefisit
      .map((d) => `${d.nama} (${formatRupiahTeks(Math.abs(d.kas.selisih))})`)
      .join(", ");
    kesimpulanKeuangan = `Pada ${bulanLabel}, gabungan 4 sekolah ${sumSelisih >= 0 ? "surplus" : "defisit"} ${formatRupiahTeks(Math.abs(sumSelisih))} (saldo akhir ${formatRupiahTeks(sumSaldoAkhir)}), namun ${daftarDefisit} mengalami pengeluaran lebih besar dari pemasukan.`;
  } else {
    kesimpulanKeuangan = `Pada ${bulanLabel}, seluruh sekolah tidak mengalami defisit. Total surplus ${formatRupiahTeks(sumSelisih)} dengan saldo kas akhir ${formatRupiahTeks(sumSaldoAkhir)}.`;
  }

  let kesimpulanSpp = "";
  if (cakupanSpp.kosong) {
    kesimpulanSpp = `Belum ada data tagihan SPP pada ${bulanLabel}.`;
  } else if (!cakupanSpp.lengkap) {
    kesimpulanSpp = `Data SPP baru tersedia untuk ${cakupanSpp.tersedia} dari ${cakupanSpp.total} sekolah (${cakupanSpp.sekolahKurang.join(", ")} belum masuk).`;
  } else if (sumMenunggak === 0) {
    kesimpulanSpp = `Pada ${bulanLabel}, tidak ada siswa yang menunggak SPP (tunggakan Rp0 dari ${fmtAngka.format(sumTertagih)} siswa tertagih).`;
  } else if (modeTunggal) {
    kesimpulanSpp = `Pada ${bulanLabel}, ${fmtAngka.format(sumMenunggak)} siswa (${formatPersenTeks(pMenunggak)}) di ${sekolahAktif.nama} menunggak SPP sebesar ${formatRupiahTeks(sumNominalTunggakan)}.`;
  } else {
    const terbesar = [...perSekolahDetail]
      .filter((d) => d.spp.tersedia)
      .sort((a, b) => b.spp.nominalTunggakan - a.spp.nominalTunggakan)[0];
    kesimpulanSpp = `Pada ${bulanLabel}, ${fmtAngka.format(sumMenunggak)} siswa (${formatPersenTeks(pMenunggak)}) menunggak SPP senilai ${formatRupiahTeks(sumNominalTunggakan)}; nominal terbesar berada di ${terbesar.nama} (${fmtAngka.format(terbesar.spp.menunggak)} siswa, ${formatRupiahTeks(terbesar.spp.nominalTunggakan)}).`;
  }

  let kesimpulanSiswa = "";
  if (!tahunanLengkap) {
    kesimpulanSiswa = `Data jumlah siswa tahun ajaran ${tahunAjaran} belum lengkap.`;
  } else if (!pembandingTahunanAda) {
    kesimpulanSiswa = `Jumlah siswa tahun ajaran ${tahunAjaran} tercatat ${fmtAngka.format(totalSiswa)} siswa (belum ada data tahun ajaran pembanding).`;
  } else if (modeTunggal) {
    const arah = siswaDelta > 0 ? "bertambah" : siswaDelta < 0 ? "turun" : "tetap";
    kesimpulanSiswa = `${sekolahAktif.nama} memiliki ${fmtAngka.format(totalSiswa)} siswa pada ${tahunAjaran}, ${arah} ${fmtAngka.format(Math.abs(siswaDelta))} siswa (${siswaDelta >= 0 ? "+" : ""}${formatPersenTeks(siswaDeltaPersen)}) dibanding ${tahunSebelumnya}.`;
  } else {
    const arah = siswaDelta > 0 ? "bertambah" : siswaDelta < 0 ? "turun" : "tetap";
    const naikTerbesar = [...perSekolahDetail]
      .filter((d) => d.siswaDelta !== null)
      .sort((a, b) => b.siswaDelta - a.siswaDelta)[0];
    const turunList = perSekolahDetail.filter((d) => d.siswaDelta !== null && d.siswaDelta < 0);
    const infoTurun = turunList.length
      ? `, sedangkan ${turunList.map((d) => `${d.nama} turun ${fmtAngka.format(Math.abs(d.siswaDelta))} siswa`).join(", ")}`
      : "";
    kesimpulanSiswa = `Total siswa ${tahunAjaran} mencapai ${fmtAngka.format(totalSiswa)} siswa, ${arah} ${fmtAngka.format(Math.abs(siswaDelta))} siswa (${siswaDelta >= 0 ? "+" : ""}${formatPersenTeks(siswaDeltaPersen)}) dibanding ${tahunSebelumnya}. Perubahan positif terbesar di ${naikTerbesar.nama} (+${fmtAngka.format(naikTerbesar.siswaDelta)} siswa)${infoTurun}.`;
  }

  let kesimpulanAkademik = "";
  if (cakupanAkademik.kosong) {
    kesimpulanAkademik = `Belum ada data akademik pada ${bulanLabel}.`;
  } else if (!cakupanAkademik.lengkap) {
    kesimpulanAkademik = `Data akademik baru tersedia untuk ${cakupanAkademik.tersedia} dari ${cakupanAkademik.total} sekolah.`;
  } else {
    const rendah = perSekolahDetail.filter(
      (d) => d.akademik.kehadiranPersen !== null && d.akademik.kehadiranPersen < aturan.kehadiranMinPersen,
    );
    const infoRendah = rendah.length
      ? ` ${rendah.map((d) => `${d.nama} (${formatPersenTeks(d.akademik.kehadiranPersen)})`).join(", ")} berada di bawah ambang ${aturan.kehadiranMinPersen}% dan perlu ditinjau.`
      : ` Seluruh sekolah berada di atas ambang kehadiran ${aturan.kehadiranMinPersen}%.`;
    kesimpulanAkademik = `Kehadiran ${modeTunggal ? sekolahAktif.nama : "gabungan"} ${bulanLabel} tercatat ${formatPersenTeks(kehadiranGabungan)} (${fmtAngka.format(sumHadir)} dari ${fmtAngka.format(sumKesempatan)} kesempatan hadir).${infoRendah}`;
  }

  // Siswa & guru ringkasan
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
      "Rasio siswa per guru dihitung dari jumlah siswa dibagi jumlah guru (menggambarkan beban rata-rata guru). Angka ini berbeda dari rata-rata isi rombel yang dihitung dari jumlah siswa dibagi jumlah rombongan belajar (menggambarkan kepadatan ruang kelas).",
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

  // KPI 4 kartu utama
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
          konteks: "SD, SMP, SMA, dan SMK",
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
      nilai: kasRingkasan.saldoAkhir,
      selisihBulan: kasRingkasan.selisih,
      statusBulan: kasRingkasan.status,
      subtotalTersedia: kasRingkasan.subtotalTersedia,
      cakupan: cakupanKas,
      satuan: "rupiah",
      konteks: `Posisi akhir ${bulanLabel}`,
      tujuanMenu: "keuangan",
    },
  };

  return {
    simulasi: meta.simulasi,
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
    cakupan: {
      kas: cakupanKas,
      spp: cakupanSpp,
      akademik: cakupanAkademik,
    },
    aturanPeringatan: aturan,
    kpi,
    peringatan,
    kesimpulanOtomatis: {
      keuangan: kesimpulanKeuangan,
      spp: kesimpulanSpp,
      siswa: kesimpulanSiswa,
      akademik: kesimpulanAkademik,
    },
    grafik: {
      trenSiswa,
      persebaranSiswa,
      kasBulanan: seriKasBulanan,
    },
    kas: kasRingkasan,
    spp: sppRingkasan,
    akademik: akademikRingkasan,
    siswaGuru: siswaGuruRingkasan,
    tabelSekolah,
    pilihanRingkas: {
      tahunTersedia: pilihan.tahunAjaran,
      bulanTahunIni: daftarBulanTahunIni,
    },
  };
}

export function hitungDetailSekolah(sumber, idSekolah, query = {}, aturan = ATURAN_PERINGATAN) {
  const daftar = sumber.ambilSekolah();
  const profil = daftar.find((s) => s.id === idSekolah);
  if (!profil) {
    throw galatValidasi(`Sekolah dengan ID "${idSekolah}" tidak ditemukan.`);
  }
  const ringkasan = hitungRingkasan(sumber, { ...query, sekolah: idSekolah }, aturan);
  return {
    ...ringkasan,
    profilSekolah: profil,
  };
}
