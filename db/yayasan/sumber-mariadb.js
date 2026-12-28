// Penyedia data MariaDB Dual-Mode untuk modul Dashboard Yayasan:
// - Mode "asli"  : membaca data operasional nyata dari tabel sekolah (siswa, akun, rombel,
//                  pembayaran, konten, jawaban, nilai) + tabel yayasan_*. Status simulasi = false.
// - Mode "dummy" : membaca data simulasi lengkap (4 sekolah, 5 tahun, 48 laporan bulanan)
//                  yang tersimpan di tabel yayasan_dummy_* di MariaDB. Status simulasi = true.
//
// Kedua mode terpisah secara fisik di database sehingga berpindah mode tidak pernah
// menghapus atau mencampur data asli sekolah. Set SIAKAD_YAYASAN_KUNCI_ASLI=1 di .env
// pada lingkungan produksi agar mode terkunci ke "asli".

import { transaksi, pesan } from "../koneksi.js";
import { waktu } from "../penulisan.js";
import { URUTAN_SEKOLAH } from "./aturan.js";
import { muatFixtureMentah } from "./sumber-simulasi.js";

const POSISI_SEKOLAH = new Map(URUTAN_SEKOLAH.map((id, indeks) => [id, indeks]));
const ID_SEKOLAH_UTAMA = "smk";

export const MODE_DATA_VALID = Object.freeze(["asli", "dummy"]);

// Daftar tabel Yayasan untuk data asli (ikut dalam backup/restore)
export const TABEL_YAYASAN = [
  "yayasan_profil",
  "yayasan_sekolah",
  "yayasan_rekap_tahunan",
  "yayasan_laporan_bulanan",
  "yayasan_kas_bulanan",
  "yayasan_spp_bulanan",
  "yayasan_akademik_bulanan",
];

// Daftar tabel khusus Mode Dummy (terpisah dari data asli)
export const TABEL_YAYASAN_DUMMY = [
  "yayasan_dummy_sekolah",
  "yayasan_dummy_tahunan",
  "yayasan_dummy_laporan_bulanan",
  "yayasan_dummy_kas",
  "yayasan_dummy_spp",
  "yayasan_dummy_akademik",
];

/**
 * Mengecek apakah mode dikunci ke "asli" melalui variabel lingkungan produksi.
 */
export function apakahModeTerkunciAsli() {
  return process.env.SIAKAD_YAYASAN_KUNCI_ASLI === "1";
}

// =========================================================================
// Helper Konversi Tipe Data MariaDB <-> JavaScript
// =========================================================================

function keAngkaAtauNull(nilai) {
  if (nilai === null || nilai === undefined) return null;
  const hasil = Number(nilai);
  return Number.isFinite(hasil) ? hasil : null;
}

function ubahWaktuDbKeIso(nilaiWaktu) {
  if (!nilaiWaktu) return null;
  const teks = String(nilaiWaktu).trim();
  if (!teks) return null;
  if (teks.includes("T")) return teks;
  if (/^\d{4}-\d{2}-\d{2}$/.test(teks)) {
    return new Date(`${teks}T00:00:00Z`).toISOString();
  }
  return new Date(`${teks.replace(" ", "T")}Z`).toISOString();
}

function ekstrakTahunAjaran(teksPeriode, fallback = "2026/2027") {
  const cocok = String(teksPeriode || "").match(/\d{4}\/\d{4}/);
  return cocok ? cocok[0] : fallback;
}

function tahunAjaranDariBulan(kodeBulan, fallback = "2026/2027") {
  const cocok = String(kodeBulan || "").match(/^(\d{4})-(\d{2})$/);
  if (!cocok) return fallback;
  const tahun = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  return bulan >= 7 ? `${tahun}/${tahun + 1}` : `${tahun - 1}/${tahun}`;
}

function urutanBawaanSekolah(idSekolah, indeksFallback) {
  return POSISI_SEKOLAH.has(idSekolah) ? POSISI_SEKOLAH.get(idSekolah) : 100 + indeksFallback;
}

async function sisipkanBatch(koneksi, sql, daftarBaris) {
  if (daftarBaris.length === 0) return;
  await koneksi.batch(sql, daftarBaris);
}

// =========================================================================
// Pengisian Data Awal (Profil Asli + Dataset Dummy di MariaDB)
// =========================================================================

/**
 * Mengisi tabel yayasan_dummy_* di MariaDB dari data-simulasi.json secara batch.
 * Dapat dipanggil ulang untuk mereset dataset dummy tanpa menyentuh tabel data asli.
 */
export async function isiDataDummyYayasan(koneksi, dataMentah = muatFixtureMentah()) {
  // Hapus isi lama tabel dummy dari anak ke induk agar bersih sebelum diisi ulang
  await koneksi.query("DELETE FROM yayasan_dummy_akademik");
  await koneksi.query("DELETE FROM yayasan_dummy_spp");
  await koneksi.query("DELETE FROM yayasan_dummy_kas");
  await koneksi.query("DELETE FROM yayasan_dummy_laporan_bulanan");
  await koneksi.query("DELETE FROM yayasan_dummy_tahunan");
  await koneksi.query("DELETE FROM yayasan_dummy_sekolah");

  // 1. Master sekolah dummy (SMK, SMA, SMP, SD Nusantara)
  const daftarSekolah = Array.isArray(dataMentah.sekolah) ? dataMentah.sekolah : [];
  const barisSekolah = daftarSekolah.map((sekolah, indeks) => [
    sekolah.id,
    sekolah.nama,
    sekolah.jenjang,
    sekolah.kepala,
    sekolah.email,
    sekolah.alamat,
    urutanBawaanSekolah(sekolah.id, indeks),
  ]);

  await sisipkanBatch(
    koneksi,
    "INSERT INTO yayasan_dummy_sekolah (id, nama, jenjang, kepala, email, alamat, urutan) VALUES (?, ?, ?, ?, ?, ?, ?)",
    barisSekolah,
  );

  // 2. Rekap tahunan dummy (5 tahun ajaran × 4 sekolah)
  const daftarTahunan = Array.isArray(dataMentah.tahunan) ? dataMentah.tahunan : [];
  const barisTahunan = daftarTahunan.map((baris) => [
    baris.tahunAjaran,
    baris.sekolah,
    baris.siswa,
    baris.guru,
    baris.rombel,
  ]);

  await sisipkanBatch(
    koneksi,
    "INSERT INTO yayasan_dummy_tahunan (tahun_ajaran, sekolah_id, siswa, guru, rombel) VALUES (?, ?, ?, ?, ?)",
    barisTahunan,
  );

  // 3. Laporan bulanan dummy beserta tabel anak kas, SPP, dan akademik
  const daftarBulanan = Array.isArray(dataMentah.bulanan) ? dataMentah.bulanan : [];
  const barisLaporan = [];
  const barisKas = [];
  const barisSpp = [];
  const barisAkademik = [];

  for (const item of daftarBulanan) {
    const waktuUpdateSql = item.diperbaruiPada ? waktu(item.diperbaruiPada) : null;
    barisLaporan.push([item.sekolah, item.tahunAjaran, item.bulan, waktuUpdateSql]);

    if (item.kas) {
      barisKas.push([
        item.sekolah,
        item.tahunAjaran,
        item.bulan,
        item.kas.saldoAwal,
        item.kas.pemasukan,
        item.kas.pengeluaran,
      ]);
    }

    if (item.spp) {
      barisSpp.push([
        item.sekolah,
        item.tahunAjaran,
        item.bulan,
        item.spp.lunas,
        item.spp.belumJatuhTempo,
        item.spp.menunggak,
        item.spp.tarif,
      ]);
    }

    if (item.akademik) {
      barisAkademik.push([
        item.sekolah,
        item.tahunAjaran,
        item.bulan,
        item.akademik.hadir,
        item.akademik.kesempatanHadir,
        item.akademik.tugasWajib,
        item.akademik.jawabanMasuk,
        item.akademik.jawabanDinilai,
        item.akademik.totalSkor,
      ]);
    }
  }

  await sisipkanBatch(
    koneksi,
    "INSERT INTO yayasan_dummy_laporan_bulanan (sekolah_id, tahun_ajaran, bulan, diperbarui_pada) VALUES (?, ?, ?, ?)",
    barisLaporan,
  );
  await sisipkanBatch(
    koneksi,
    "INSERT INTO yayasan_dummy_kas (sekolah_id, tahun_ajaran, bulan, saldo_awal, pemasukan, pengeluaran) VALUES (?, ?, ?, ?, ?, ?)",
    barisKas,
  );
  await sisipkanBatch(
    koneksi,
    "INSERT INTO yayasan_dummy_spp (sekolah_id, tahun_ajaran, bulan, lunas, belum_jatuh_tempo, menunggak, tarif) VALUES (?, ?, ?, ?, ?, ?, ?)",
    barisSpp,
  );
  await sisipkanBatch(
    koneksi,
    "INSERT INTO yayasan_dummy_akademik (sekolah_id, tahun_ajaran, bulan, hadir, kesempatan_hadir, tugas_wajib, jawaban_masuk, jawaban_dinilai, total_skor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    barisAkademik,
  );
}

/**
 * Memastikan tabel yayasan_dummy_* sudah terisi di MariaDB (tidak menimpa bila sudah ada isinya).
 */
export async function pastikanDataDummyYayasan(koneksi) {
  const [adaSekolahDummy] = await koneksi.query("SELECT id FROM yayasan_dummy_sekolah LIMIT 1");
  if (!adaSekolahDummy) {
    await isiDataDummyYayasan(koneksi);
    console.log("Dataset dummy Yayasan (4 sekolah) diisi ke MariaDB.");
  }
}

/**
 * Mengisi profil awal Yayasan (mode bawaan: 'asli'), unit sekolah utama, dan dataset dummy di MariaDB.
 */
export async function isiAwalYayasan(koneksi) {
  const [kepsek] = await koneksi.query(
    "SELECT nama FROM akun WHERE peran = 'Kepala sekolah' ORDER BY id LIMIT 1",
  );
  const [rombelAwal] = await koneksi.query("SELECT periode FROM rombel ORDER BY urutan LIMIT 1");
  const tahunAjaranAwal = ekstrakTahunAjaran(rombelAwal?.periode, "2026/2027");

  await koneksi.query(
    `
      INSERT INTO yayasan_profil (
        id, versi, simulasi, mode_aktif, nama, skenario, zona_waktu,
        pilihan_sekolah, pilihan_tahun_ajaran, pilihan_bulan
      ) VALUES (1, 1, 0, 'asli', ?, ?, 'Asia/Jakarta', 'semua', ?, '')
    `,
    [
      "Yayasan Nusantara",
      "Data diambil langsung dari database MariaDB SIAKAD.",
      tahunAjaranAwal,
    ],
  );

  await koneksi.query(
    `
      INSERT INTO yayasan_sekolah (id, nama, jenjang, kepala, email, alamat, urutan)
      VALUES (?, ?, ?, ?, '', '', 0)
    `,
    [ID_SEKOLAH_UTAMA, "SMK Nusantara", "SMK", kepsek?.nama || "-"],
  );

  await pastikanDataDummyYayasan(koneksi);
}

// =========================================================================
// Helper Penulisan / Pembaruan Data Asli Yayasan di MariaDB
// =========================================================================

export async function simpanSekolahYayasan(koneksi, sekolah) {
  await koneksi.query(
    `
      INSERT INTO yayasan_sekolah (id, nama, jenjang, kepala, email, alamat, urutan)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        nama = VALUES(nama),
        jenjang = VALUES(jenjang),
        kepala = VALUES(kepala),
        email = VALUES(email),
        alamat = VALUES(alamat),
        urutan = VALUES(urutan)
    `,
    [
      sekolah.id,
      sekolah.nama,
      sekolah.jenjang,
      sekolah.kepala,
      sekolah.email ?? "",
      sekolah.alamat ?? "",
      sekolah.urutan ?? urutanBawaanSekolah(sekolah.id, 0),
    ],
  );
}

export async function simpanRekapTahunanYayasan(koneksi, rekap) {
  await koneksi.query(
    `
      INSERT INTO yayasan_rekap_tahunan (tahun_ajaran, sekolah_id, siswa, guru, rombel)
      VALUES (?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        siswa = VALUES(siswa),
        guru = VALUES(guru),
        rombel = VALUES(rombel)
    `,
    [rekap.tahunAjaran, rekap.sekolah, rekap.siswa, rekap.guru, rekap.rombel],
  );
}

export async function simpanLaporanBulananYayasan(koneksi, laporan) {
  const waktuUpdateSql = laporan.diperbaruiPada ? waktu(laporan.diperbaruiPada) : waktu(Date.now());

  await koneksi.query(
    `
      INSERT INTO yayasan_laporan_bulanan (sekolah_id, tahun_ajaran, bulan, diperbarui_pada)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE diperbarui_pada = VALUES(diperbarui_pada)
    `,
    [laporan.sekolah, laporan.tahunAjaran, laporan.bulan, waktuUpdateSql],
  );

  if (laporan.kas) {
    await koneksi.query(
      `
        INSERT INTO yayasan_kas_bulanan (sekolah_id, tahun_ajaran, bulan, saldo_awal, pemasukan, pengeluaran)
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          saldo_awal = VALUES(saldo_awal),
          pemasukan = VALUES(pemasukan),
          pengeluaran = VALUES(pengeluaran)
      `,
      [
        laporan.sekolah,
        laporan.tahunAjaran,
        laporan.bulan,
        laporan.kas.saldoAwal,
        laporan.kas.pemasukan,
        laporan.kas.pengeluaran,
      ],
    );
  } else if (laporan.kas === null) {
    await koneksi.query(
      "DELETE FROM yayasan_kas_bulanan WHERE sekolah_id = ? AND tahun_ajaran = ? AND bulan = ?",
      [laporan.sekolah, laporan.tahunAjaran, laporan.bulan],
    );
  }

  if (laporan.spp) {
    await koneksi.query(
      `
        INSERT INTO yayasan_spp_bulanan (sekolah_id, tahun_ajaran, bulan, lunas, belum_jatuh_tempo, menunggak, tarif)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          lunas = VALUES(lunas),
          belum_jatuh_tempo = VALUES(belum_jatuh_tempo),
          menunggak = VALUES(menunggak),
          tarif = VALUES(tarif)
      `,
      [
        laporan.sekolah,
        laporan.tahunAjaran,
        laporan.bulan,
        laporan.spp.lunas,
        laporan.spp.belumJatuhTempo,
        laporan.spp.menunggak,
        laporan.spp.tarif,
      ],
    );
  } else if (laporan.spp === null) {
    await koneksi.query(
      "DELETE FROM yayasan_spp_bulanan WHERE sekolah_id = ? AND tahun_ajaran = ? AND bulan = ?",
      [laporan.sekolah, laporan.tahunAjaran, laporan.bulan],
    );
  }

  if (laporan.akademik) {
    await koneksi.query(
      `
        INSERT INTO yayasan_akademik_bulanan (
          sekolah_id, tahun_ajaran, bulan,
          hadir, kesempatan_hadir, tugas_wajib, jawaban_masuk, jawaban_dinilai, total_skor
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          hadir = VALUES(hadir),
          kesempatan_hadir = VALUES(kesempatan_hadir),
          tugas_wajib = VALUES(tugas_wajib),
          jawaban_masuk = VALUES(jawaban_masuk),
          jawaban_dinilai = VALUES(jawaban_dinilai),
          total_skor = VALUES(total_skor)
      `,
      [
        laporan.sekolah,
        laporan.tahunAjaran,
        laporan.bulan,
        laporan.akademik.hadir,
        laporan.akademik.kesempatanHadir,
        laporan.akademik.tugasWajib,
        laporan.akademik.jawabanMasuk,
        laporan.akademik.jawabanDinilai,
        laporan.akademik.totalSkor,
      ],
    );
  } else if (laporan.akademik === null) {
    await koneksi.query(
      "DELETE FROM yayasan_akademik_bulanan WHERE sekolah_id = ? AND tahun_ajaran = ? AND bulan = ?",
      [laporan.sekolah, laporan.tahunAjaran, laporan.bulan],
    );
  }
}

// =========================================================================
// Pembacaan Snapshot MariaDB (Mendukung Mode "asli" dan Mode "dummy")
// =========================================================================

function petakanBarisBulanan(baris) {
  const saldoAwal = keAngkaAtauNull(baris.saldo_awal);
  const pemasukan = keAngkaAtauNull(baris.pemasukan);
  const pengeluaran = keAngkaAtauNull(baris.pengeluaran);
  const kas =
    saldoAwal !== null && pemasukan !== null && pengeluaran !== null
      ? { saldoAwal, pemasukan, pengeluaran }
      : null;

  const lunas = keAngkaAtauNull(baris.spp_lunas);
  const belumJatuhTempo = keAngkaAtauNull(baris.spp_belum_jatuh_tempo);
  const menunggak = keAngkaAtauNull(baris.spp_menunggak);
  const tarif = keAngkaAtauNull(baris.spp_tarif);
  const spp =
    lunas !== null && belumJatuhTempo !== null && menunggak !== null && tarif !== null
      ? { lunas, belumJatuhTempo, menunggak, tarif }
      : null;

  const hadir = keAngkaAtauNull(baris.ak_hadir);
  const kesempatanHadir = keAngkaAtauNull(baris.ak_kesempatan_hadir);
  const tugasWajib = keAngkaAtauNull(baris.ak_tugas_wajib);
  const jawabanMasuk = keAngkaAtauNull(baris.ak_jawaban_masuk);
  const jawabanDinilai = keAngkaAtauNull(baris.ak_jawaban_dinilai);
  const totalSkor = keAngkaAtauNull(baris.ak_total_skor);
  const akademik =
    hadir !== null &&
    kesempatanHadir !== null &&
    tugasWajib !== null &&
    jawabanMasuk !== null &&
    jawabanDinilai !== null &&
    totalSkor !== null
      ? { hadir, kesempatanHadir, tugasWajib, jawabanMasuk, jawabanDinilai, totalSkor }
      : null;

  return {
    sekolah: baris.sekolah_id,
    tahunAjaran: baris.tahun_ajaran,
    bulan: baris.bulan,
    diperbaruiPada: ubahWaktuDbKeIso(baris.diperbarui_pada),
    kas,
    spp,
    akademik,
  };
}

function gabungkanLaporanBulananLive({
  idSekolahUtama,
  tahunAjaranAktif,
  tugasWajibAktif,
  barisPembayaranBulanan,
  barisAkademikBulanan,
  barisEksplisitYayasan,
  waktuUpdateTerakhir,
}) {
  const petaBulanan = new Map();

  for (const item of barisEksplisitYayasan) {
    const kunci = `${item.sekolah}|${item.tahunAjaran}|${item.bulan}`;
    petaBulanan.set(kunci, item);
  }

  for (const bayar of barisPembayaranBulanan) {
    const kodeBulan = bayar.bulan;
    const tahunAjaran = tahunAjaranDariBulan(kodeBulan, tahunAjaranAktif);
    const kunci = `${idSekolahUtama}|${tahunAjaran}|${kodeBulan}`;
    const totalRupiah = keAngkaAtauNull(bayar.total_rupiah) ?? 0;
    const jumlahPembayar = keAngkaAtauNull(bayar.jumlah_lunas) ?? 0;
    // Pembayaran hanya membuktikan uang masuk. Saldo awal, biaya dan tagihan perlu rekap tersendiri.
    const kasLive = { hanyaPemasukan: true, saldoAwal: null, pemasukan: totalRupiah, pengeluaran: null };

    const sudahAda = petaBulanan.get(kunci);
    const batasBayar = {
      kas: "Catatan pembayaran hanya menunjukkan pemasukan. Saldo awal dan pengeluaran belum tersedia, sehingga selisih dan saldo akhir belum dapat dihitung.",
      spp: `Pembayaran dari ${jumlahPembayar} siswa tercatat. Status lunas dan tunggakan SPP menunggu daftar tagihan sekolah.`,
    };
    if (sudahAda) {
      if (!sudahAda.kas) {
        sudahAda.kas = kasLive;
        sudahAda.keterbatasan = { ...(sudahAda.keterbatasan || {}), kas: batasBayar.kas };
      }
      if (!sudahAda.spp) {
        sudahAda.keterbatasan = { ...(sudahAda.keterbatasan || {}), spp: batasBayar.spp };
      }
      if (!sudahAda.diperbaruiPada) sudahAda.diperbaruiPada = ubahWaktuDbKeIso(bayar.tanggal_terakhir);
    } else {
      petaBulanan.set(kunci, {
        sekolah: idSekolahUtama,
        tahunAjaran,
        bulan: kodeBulan,
        diperbaruiPada: ubahWaktuDbKeIso(bayar.tanggal_terakhir) || waktuUpdateTerakhir,
        kas: kasLive,
        spp: null,
        akademik: null,
        keterbatasan: batasBayar,
      });
    }
  }

  for (const ak of barisAkademikBulanan) {
    const kodeBulan = ak.bulan;
    const tahunAjaran = tahunAjaranDariBulan(kodeBulan, tahunAjaranAktif);
    const kunci = `${idSekolahUtama}|${tahunAjaran}|${kodeBulan}`;

    const akademikLive = {
      hadir: 0,
      kesempatanHadir: 0,
      tugasWajib: tugasWajibAktif,
      jawabanMasuk: keAngkaAtauNull(ak.jawaban_masuk) ?? 0,
      jawabanDinilai: keAngkaAtauNull(ak.jawaban_dinilai) ?? 0,
      totalSkor: keAngkaAtauNull(ak.total_skor) ?? 0,
    };

    const waktuAk = ubahWaktuDbKeIso(ak.terakhir) || waktuUpdateTerakhir;
    const batasAkademik =
      "Rekap operasional dari tabel jawaban dan nilai belum memuat presensi kehadiran siswa.";
    const sudahAda = petaBulanan.get(kunci);
    if (sudahAda) {
      if (!sudahAda.akademik) {
        sudahAda.akademik = akademikLive;
        sudahAda.keterbatasan = { ...(sudahAda.keterbatasan || {}), akademik: batasAkademik };
      }
      if (waktuAk && (!sudahAda.diperbaruiPada || waktuAk > sudahAda.diperbaruiPada)) {
        sudahAda.diperbaruiPada = waktuAk;
      }
    } else {
      petaBulanan.set(kunci, {
        sekolah: idSekolahUtama,
        tahunAjaran,
        bulan: kodeBulan,
        diperbaruiPada: waktuAk,
        kas: null,
        spp: null,
        akademik: akademikLive,
        keterbatasan: { akademik: batasAkademik },
      });
    }
  }

  return [...petaBulanan.values()].sort(
    (a, b) =>
      a.tahunAjaran.localeCompare(b.tahunAjaran) ||
      a.bulan.localeCompare(b.bulan) ||
      a.sekolah.localeCompare(b.sekolah),
  );
}

/**
 * Membaca data Mode Dummy langsung dari tabel yayasan_dummy_* di MariaDB.
 */
async function bacaModeDummy(koneksi, profil, bisaGantiMode) {
  const barisSekolah = await koneksi.query(`
    SELECT id, nama, jenjang, kepala, email, alamat
    FROM yayasan_dummy_sekolah
    ORDER BY urutan, nama
  `);

  const sekolah = barisSekolah.map((baris) => ({
    id: baris.id,
    nama: baris.nama,
    jenjang: baris.jenjang,
    kepala: baris.kepala,
    email: baris.email || "",
    alamat: baris.alamat || "",
  }));

  const barisTahunan = await koneksi.query(`
    SELECT tahun_ajaran, sekolah_id, siswa, guru, rombel
    FROM yayasan_dummy_tahunan
    ORDER BY tahun_ajaran, sekolah_id
  `);

  const tahunan = barisTahunan.map((baris) => ({
    tahunAjaran: baris.tahun_ajaran,
    sekolah: baris.sekolah_id,
    siswa: keAngkaAtauNull(baris.siswa),
    guru: keAngkaAtauNull(baris.guru),
    rombel: keAngkaAtauNull(baris.rombel),
  }));

  const barisBulanan = await koneksi.query(`
    SELECT
      lb.sekolah_id,
      lb.tahun_ajaran,
      lb.bulan,
      lb.diperbarui_pada,
      k.saldo_awal,
      k.pemasukan,
      k.pengeluaran,
      sp.lunas AS spp_lunas,
      sp.belum_jatuh_tempo AS spp_belum_jatuh_tempo,
      sp.menunggak AS spp_menunggak,
      sp.tarif AS spp_tarif,
      ak.hadir AS ak_hadir,
      ak.kesempatan_hadir AS ak_kesempatan_hadir,
      ak.tugas_wajib AS ak_tugas_wajib,
      ak.jawaban_masuk AS ak_jawaban_masuk,
      ak.jawaban_dinilai AS ak_jawaban_dinilai,
      ak.total_skor AS ak_total_skor
    FROM yayasan_dummy_laporan_bulanan lb
    LEFT JOIN yayasan_dummy_kas k
      ON k.sekolah_id = lb.sekolah_id
     AND k.tahun_ajaran = lb.tahun_ajaran
     AND k.bulan = lb.bulan
    LEFT JOIN yayasan_dummy_spp sp
      ON sp.sekolah_id = lb.sekolah_id
     AND sp.tahun_ajaran = lb.tahun_ajaran
     AND sp.bulan = lb.bulan
    LEFT JOIN yayasan_dummy_akademik ak
      ON ak.sekolah_id = lb.sekolah_id
     AND ak.tahun_ajaran = lb.tahun_ajaran
     AND ak.bulan = lb.bulan
    ORDER BY lb.tahun_ajaran, lb.bulan, lb.sekolah_id
  `);

  const bulanan = barisBulanan.map(petakanBarisBulanan);

  const metadata = {
    versi: keAngkaAtauNull(profil.versi) ?? 1,
    simulasi: true,
    modeData: "dummy",
    bisaGantiMode,
    sumberDb: "mariadb",
    yayasan: profil.nama,
    skenario:
      "Mode Data Dummy (tersimpan di MariaDB) untuk pengujian dan pengembangan. Seluruh angka pada mode ini bersifat simulasi dan terpisah dari data asli.",
    zonaWaktu: profil.zona_waktu || "Asia/Jakarta",
    pilihanAwal: {
      sekolah: "semua",
      tahunAjaran: "2026/2027",
      bulan: "2026-12",
    },
  };

  return {
    jenis: "mariadb",
    ambilMetadata: () => structuredClone(metadata),
    ambilSekolah: () => structuredClone(sekolah),
    ambilTahunan: () => structuredClone(tahunan),
    ambilBulanan: () => structuredClone(bulanan),
  };
}

/**
 * Membaca data Mode Asli langsung dari tabel operasional sekolah + tabel yayasan_* di MariaDB.
 */
async function bacaModeAsli(koneksi, profil, bisaGantiMode) {
  const [statistikInti] = await koneksi.query(`
    SELECT
      (SELECT COUNT(*) FROM siswa) AS total_siswa,
      (SELECT COUNT(*) FROM akun WHERE peran = 'Guru') AS total_guru,
      (SELECT COUNT(*) FROM rombel) AS total_rombel,
      (SELECT periode FROM rombel ORDER BY urutan LIMIT 1) AS periode_aktif,
      (SELECT nama FROM akun WHERE peran = 'Kepala sekolah' ORDER BY id LIMIT 1) AS nama_kepsek,
      (
        SELECT COUNT(*)
        FROM konten k
        JOIN kelas cl ON cl.id = k.kelas_id
        JOIN anggota_kelas ak ON ak.kelas_id = cl.id
        WHERE cl.arsip = 0 AND k.jenis IN ('Tugas', 'Ujian')
      ) AS tugas_wajib,
      (SELECT MAX(waktu) FROM aktivitas) AS aktivitas_terakhir,
      (SELECT dibuat FROM status_aplikasi WHERE id = 1) AS dibuat_pada
  `);

  const totalSiswaLive = keAngkaAtauNull(statistikInti?.total_siswa) ?? 0;
  const totalGuruLive = keAngkaAtauNull(statistikInti?.total_guru) ?? 0;
  const totalRombelLive = keAngkaAtauNull(statistikInti?.total_rombel) ?? 0;
  const tugasWajibLive = keAngkaAtauNull(statistikInti?.tugas_wajib) ?? 0;
  const tahunAjaranAktif = ekstrakTahunAjaran(
    statistikInti?.periode_aktif,
    profil.pilihan_tahun_ajaran || "2026/2027",
  );
  const waktuUpdateTerakhir =
    ubahWaktuDbKeIso(statistikInti?.aktivitas_terakhir) ||
    ubahWaktuDbKeIso(statistikInti?.dibuat_pada) ||
    null;

  const barisSekolah = await koneksi.query(`
    SELECT id, nama, jenjang, kepala, email, alamat
    FROM yayasan_sekolah
    ORDER BY urutan, nama
  `);

  const sekolah = barisSekolah.map((baris) => ({
    id: baris.id,
    nama: baris.nama,
    jenjang: baris.jenjang,
    kepala:
      baris.id === ID_SEKOLAH_UTAMA && statistikInti?.nama_kepsek
        ? statistikInti.nama_kepsek
        : baris.kepala,
    email: baris.email || "",
    alamat: baris.alamat || "",
  }));

  if (sekolah.length === 0) {
    sekolah.push({
      id: ID_SEKOLAH_UTAMA,
      nama: "SMK Nusantara",
      jenjang: "SMK",
      kepala: statistikInti?.nama_kepsek || "-",
      email: "",
      alamat: "",
    });
  }

  const idSekolahUtama = sekolah[0].id;

  const barisTahunanDb = await koneksi.query(`
    SELECT tahun_ajaran, sekolah_id, siswa, guru, rombel
    FROM yayasan_rekap_tahunan
    ORDER BY tahun_ajaran, sekolah_id
  `);

  const petaTahunan = new Map();
  for (const baris of barisTahunanDb) {
    petaTahunan.set(`${baris.tahun_ajaran}|${baris.sekolah_id}`, {
      tahunAjaran: baris.tahun_ajaran,
      sekolah: baris.sekolah_id,
      siswa: keAngkaAtauNull(baris.siswa),
      guru: keAngkaAtauNull(baris.guru),
      rombel: keAngkaAtauNull(baris.rombel),
    });
  }

  petaTahunan.set(`${tahunAjaranAktif}|${idSekolahUtama}`, {
    tahunAjaran: tahunAjaranAktif,
    sekolah: idSekolahUtama,
    siswa: totalSiswaLive,
    guru: totalGuruLive,
    rombel: totalRombelLive,
  });

  const tahunan = [...petaTahunan.values()].sort(
    (a, b) => a.tahunAjaran.localeCompare(b.tahunAjaran) || a.sekolah.localeCompare(b.sekolah),
  );

  const barisBulananDb = await koneksi.query(`
    SELECT
      lb.sekolah_id,
      lb.tahun_ajaran,
      lb.bulan,
      lb.diperbarui_pada,
      k.saldo_awal,
      k.pemasukan,
      k.pengeluaran,
      sp.lunas AS spp_lunas,
      sp.belum_jatuh_tempo AS spp_belum_jatuh_tempo,
      sp.menunggak AS spp_menunggak,
      sp.tarif AS spp_tarif,
      ak.hadir AS ak_hadir,
      ak.kesempatan_hadir AS ak_kesempatan_hadir,
      ak.tugas_wajib AS ak_tugas_wajib,
      ak.jawaban_masuk AS ak_jawaban_masuk,
      ak.jawaban_dinilai AS ak_jawaban_dinilai,
      ak.total_skor AS ak_total_skor
    FROM yayasan_laporan_bulanan lb
    LEFT JOIN yayasan_kas_bulanan k
      ON k.sekolah_id = lb.sekolah_id
     AND k.tahun_ajaran = lb.tahun_ajaran
     AND k.bulan = lb.bulan
    LEFT JOIN yayasan_spp_bulanan sp
      ON sp.sekolah_id = lb.sekolah_id
     AND sp.tahun_ajaran = lb.tahun_ajaran
     AND sp.bulan = lb.bulan
    LEFT JOIN yayasan_akademik_bulanan ak
      ON ak.sekolah_id = lb.sekolah_id
     AND ak.tahun_ajaran = lb.tahun_ajaran
     AND ak.bulan = lb.bulan
    ORDER BY lb.tahun_ajaran, lb.bulan, lb.sekolah_id
  `);

  const barisPembayaranBulanan = await koneksi.query(`
    SELECT
      DATE_FORMAT(dibayar, '%Y-%m') AS bulan,
      COUNT(DISTINCT siswa_id) AS jumlah_lunas,
      COALESCE(SUM(jumlah_rupiah), 0) AS total_rupiah,
      COALESCE(ROUND(AVG(jumlah_rupiah)), 0) AS rata_tarif,
      MAX(dibayar) AS tanggal_terakhir
    FROM pembayaran
    GROUP BY DATE_FORMAT(dibayar, '%Y-%m')
    ORDER BY bulan
  `);

  const barisAkademikBulanan = await koneksi.query(`
    SELECT
      DATE_FORMAT(j.dikirim, '%Y-%m') AS bulan,
      COUNT(*) AS jawaban_masuk,
      COUNT(n.skor) AS jawaban_dinilai,
      COALESCE(SUM(n.skor), 0) AS total_skor,
      MAX(COALESCE(n.diperbarui, j.dikirim)) AS terakhir
    FROM jawaban j
    JOIN konten k ON k.id = j.konten_id
    JOIN kelas cl ON cl.id = k.kelas_id
    LEFT JOIN nilai n ON n.konten_id = j.konten_id AND n.siswa_id = j.siswa_id
    WHERE cl.arsip = 0
    GROUP BY DATE_FORMAT(j.dikirim, '%Y-%m')
    ORDER BY bulan
  `);

  const bulanan = gabungkanLaporanBulananLive({
    idSekolahUtama,
    tahunAjaranAktif,
    tugasWajibAktif: tugasWajibLive,
    barisPembayaranBulanan,
    barisAkademikBulanan,
    barisEksplisitYayasan: barisBulananDb.map(petakanBarisBulanan),
    waktuUpdateTerakhir,
  });

  const catatanKeterbatasan = [];
  if (barisBulananDb.length === 0) {
    catatanKeterbatasan.push(
      `Mode Data Asli membaca rekap langsung dari tabel operasional dan mengaitkannya ke unit utama (${sekolah[0]?.nama || "SMK Nusantara"}) karena tabel operasional belum menyimpan kolom sekolah_id lintas unit.`,
    );
  }

  const metadata = {
    versi: keAngkaAtauNull(profil.versi) ?? 1,
    simulasi: false,
    modeData: "asli",
    bisaGantiMode,
    sumberDb: "mariadb",
    catatanKeterbatasan,
    yayasan: profil.nama,
    skenario: "Data diambil langsung dari database MariaDB SIAKAD.",
    zonaWaktu: profil.zona_waktu || "Asia/Jakarta",
    pilihanAwal: {
      sekolah: profil.pilihan_sekolah || "semua",
      tahunAjaran: profil.pilihan_tahun_ajaran || tahunAjaranAktif,
      bulan: profil.pilihan_bulan || bulanan.at(-1)?.bulan || "",
    },
  };

  return {
    jenis: "mariadb",
    ambilMetadata: () => structuredClone(metadata),
    ambilSekolah: () => structuredClone(sekolah),
    ambilTahunan: () => structuredClone(tahunan),
    ambilBulanan: () => structuredClone(bulanan),
  };
}

/**
 * Membaca snapshot Yayasan dari MariaDB sesuai mode aktif pada tabel yayasan_profil.
 * Jika SIAKAD_YAYASAN_KUNCI_ASLI=1 aktif, selalu memaksa mode "asli".
 */
export async function bacaSnapshotYayasan(koneksi) {
  const [profil] = await koneksi.query(`
    SELECT
      versi, simulasi, mode_aktif, nama, skenario, zona_waktu,
      pilihan_sekolah, pilihan_tahun_ajaran, pilihan_bulan
    FROM yayasan_profil
    WHERE id = 1
  `);

  if (!profil) {
    const err = new Error("Data Yayasan di MariaDB belum diinisialisasi. Jalankan npm run setup.");
    err.status = 503;
    throw err;
  }

  const terkunciAsli = apakahModeTerkunciAsli();
  const modeAktif = terkunciAsli ? "asli" : profil.mode_aktif === "dummy" ? "dummy" : "asli";
  const bisaGantiMode = !terkunciAsli;

  if (modeAktif === "dummy") {
    return bacaModeDummy(koneksi, profil, bisaGantiMode);
  }

  return bacaModeAsli(koneksi, profil, bisaGantiMode);
}

// =========================================================================
// Pergantian Mode Data & Reset Dataset Dummy di MariaDB
// =========================================================================

/**
 * Mengganti mode data Yayasan di MariaDB antara "asli" dan "dummy" secara aman di dalam transaksi.
 * Juga mencatat riwayat perubahan mode ke tabel aktivitas agar mudah diaudit Super Admin.
 */
export async function ubahModeYayasan(pool, modeBaru) {
  if (!MODE_DATA_VALID.includes(modeBaru)) {
    const err = new Error(`Mode data "${modeBaru}" tidak valid. Pilih: asli atau dummy.`);
    err.status = 400;
    throw err;
  }

  if (apakahModeTerkunciAsli() && modeBaru !== "asli") {
    const err = new Error("Mode data dikunci ke Data Asli untuk lingkungan produksi.");
    err.status = 403;
    throw err;
  }

  return transaksi(pool, async (koneksi) => {
    const [profil] = await koneksi.query(
      "SELECT mode_aktif FROM yayasan_profil WHERE id = 1 FOR UPDATE",
    );

    if (!profil) {
      const err = new Error("Data Yayasan di MariaDB belum diinisialisasi. Jalankan npm run setup.");
      err.status = 503;
      throw err;
    }

    // Jika beralih ke dummy, pastikan dataset dummy di MariaDB sudah siap
    if (modeBaru === "dummy") {
      await pastikanDataDummyYayasan(koneksi);
    }

    const adalahSimulasi = modeBaru === "dummy";
    const teksSkenario = adalahSimulasi
      ? "Mode Data Dummy (tersimpan di MariaDB) untuk pengujian dan pengembangan. Seluruh angka pada mode ini bersifat simulasi dan terpisah dari data asli."
      : "Data diambil langsung dari database MariaDB SIAKAD.";

    await koneksi.query(
      "UPDATE yayasan_profil SET mode_aktif = ?, simulasi = ?, skenario = ? WHERE id = 1",
      [modeBaru, Number(adalahSimulasi), teksSkenario],
    );

    const pesanAktivitas = adalahSimulasi
      ? "Mengubah mode Dashboard Yayasan ke Data Dummy (MariaDB)"
      : "Mengubah mode Dashboard Yayasan ke Data Asli (MariaDB)";

    await koneksi.query(
      "INSERT INTO aktivitas (waktu, peran, tindakan) VALUES (?, 'Yayasan', ?)",
      [waktu(Date.now()), pesanAktivitas],
    );

    return {
      ok: true,
      modeData: modeBaru,
      simulasi: adalahSimulasi,
      message: adalahSimulasi
        ? "Beralih ke Mode Data Dummy (MariaDB) untuk pengujian & pengembangan."
        : "Beralih ke Mode Data Asli (MariaDB) sesuai data operasional sekolah.",
    };
  });
}

/**
 * Mengembalikan isi seluruh tabel yayasan_dummy_* ke data simulasi awal tanpa menyentuh data asli.
 */
export async function resetDataDummyYayasan(pool) {
  if (apakahModeTerkunciAsli()) {
    const err = new Error("Reset data dummy dinonaktifkan saat mode dikunci ke Data Asli.");
    err.status = 403;
    throw err;
  }

  return transaksi(pool, async (koneksi) => {
    await isiDataDummyYayasan(koneksi);
    await koneksi.query(
      "INSERT INTO aktivitas (waktu, peran, tindakan) VALUES (?, 'Yayasan', ?)",
      [waktu(Date.now()), "Mereset dataset dummy Dashboard Yayasan di MariaDB"],
    );

    return {
      ok: true,
      message: "Data dummy Yayasan di MariaDB berhasil dikembalikan ke kondisi awal.",
    };
  });
}

/**
 * Membuat penyedia data Yayasan berbasis connection pool MariaDB (mendukung dual-mode).
 */
export function buatSumberMariaDb(pool) {
  if (!pool || typeof pool.getConnection !== "function") {
    throw new Error("Pool MariaDB tidak valid untuk penyedia data Yayasan.");
  }

  return {
    jenis: "mariadb",

    async muatSnapshot() {
      try {
        return await transaksi(pool, async (koneksi) => bacaSnapshotYayasan(koneksi));
      } catch (err) {
        if (err.status) throw err;
        const galatDb = new Error(pesan(err));
        galatDb.status = 503;
        galatDb.cause = err;
        throw galatDb;
      }
    },

    async ubahMode(modeBaru) {
      try {
        return await ubahModeYayasan(pool, modeBaru);
      } catch (err) {
        if (err.status) throw err;
        const galatDb = new Error(pesan(err));
        galatDb.status = 503;
        galatDb.cause = err;
        throw galatDb;
      }
    },

    async resetDummy() {
      try {
        return await resetDataDummyYayasan(pool);
      } catch (err) {
        if (err.status) throw err;
        const galatDb = new Error(pesan(err));
        galatDb.status = 503;
        galatDb.cause = err;
        throw galatDb;
      }
    },
  };
}
