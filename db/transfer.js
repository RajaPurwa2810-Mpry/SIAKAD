// Alat cadangan (backup), pemulihan (restore), impor SQLite v0.2, dan inisialisasi data awal (bootstrap).
// Mencakup seluruh tabel inti sekolah (migrasi 001) serta tabel modul Yayasan (migrasi 002).

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { transaksi, database } from "./koneksi.js";
import { isiAwal } from "./penulisan.js";
import { TABEL_YAYASAN, isiAwalYayasan, pastikanDataDummyYayasan } from "./yayasan/sumber-mariadb.js";
import { seed } from "../src/sekolah.js";

// Urutan tabel inti mengikuti dependensi foreign key (tabel induk dulu, baru tabel anak)
const DAFTAR_TABEL_INTI = [
  "akun",
  "siswa",
  "wali_anak",
  "rombel",
  "anggota_rombel",
  "kelas",
  "anggota_tambahan",
  "konten",
  "jawaban",
  "nilai",
  "pembayaran",
  "aktivitas",
];

// Gabungan seluruh tabel yang ikut dicadangkan dan dipulihkan
const SEMUA_TABEL_DATA = [...DAFTAR_TABEL_INTI, ...TABEL_YAYASAN];

const FORMAT_CADANGAN = "siakad-mariadb/1";

/**
 * Mengambil daftar nama kolom non-generated dari suatu tabel MariaDB.
 */
async function ambilKolomTabel(koneksi, namaTabel) {
  const daftarKolom = await koneksi.query(`SHOW COLUMNS FROM \`${namaTabel}\``);
  return daftarKolom
    .filter((kolom) => !kolom.Extra.includes("GENERATED"))
    .map((kolom) => kolom.Field);
}

/**
 * Menyisipkan seluruh baris cadangan ke satu tabel menggunakan batch insert setelah memvalidasi tipe kolom.
 */
async function pulihkanSatuTabel(koneksi, namaTabel, daftarBaris) {
  if (!Array.isArray(daftarBaris)) {
    throw new Error(`Tabel tidak ditemukan: ${namaTabel}`);
  }

  if (daftarBaris.length === 0) {
    return;
  }

  const daftarKolom = await ambilKolomTabel(koneksi, namaTabel);
  const kolomSql = daftarKolom.map((kolom) => `\`${kolom}\``).join(", ");
  const tandaTanyaSql = daftarKolom.map(() => "?").join(", ");
  const sqlInsert = `INSERT INTO \`${namaTabel}\` (${kolomSql}) VALUES (${tandaTanyaSql})`;

  const semuaNilai = daftarBaris.map((baris) => {
    const nilaiBaris = daftarKolom.map((kolom) => baris[kolom]);
    const adaNilaiTidakSah = nilaiBaris.some(
      (nilai) => nilai !== null && typeof nilai !== "string" && typeof nilai !== "number",
    );
    if (adaNilaiTidakSah) {
      throw new Error(`Kolom tidak lengkap pada ${namaTabel}`);
    }
    return nilaiBaris;
  });

  await koneksi.batch(sqlInsert, semuaNilai);
}

/**
 * Mengonversi nilai BigInt hasil kueri BIGINT MariaDB menjadi Number biasa agar bisa disimpan ke JSON.
 */
function normalisasiBarisJson(daftarBaris) {
  return daftarBaris.map((baris) =>
    Object.fromEntries(
      Object.entries(baris).map(([kunci, nilai]) => [
        kunci,
        typeof nilai === "bigint" ? Number(nilai) : nilai,
      ]),
    ),
  );
}

/**
 * Memastikan tabel Yayasan sudah memiliki data awal di MariaDB (berguna saat upgrade dari migrasi 001 ke 002).
 */
async function pastikanDataYayasanTerisi(koneksi) {
  const [profil] = await koneksi.query("SELECT id FROM yayasan_profil WHERE id = 1");
  if (!profil) {
    await isiAwalYayasan(koneksi);
    console.log("Data awal Yayasan diisi ke MariaDB.");
  } else {
    await pastikanDataDummyYayasan(koneksi);
  }
}

/**
 * Membuat file cadangan JSON dari seluruh tabel SIAKAD (inti + Yayasan) ke folder transfer/.
 * Mengembalikan path absolut berkas cadangan yang dibuat.
 */
export async function backup(pool) {
  const hasilBackup = await transaksi(pool, async (koneksi) => {
    const [status] = await koneksi.query("SELECT revisi FROM status_aplikasi WHERE id = 1");
    if (!status) {
      throw new Error("Database belum diisi.");
    }

    const dataTabel = {};

    for (const namaTabel of SEMUA_TABEL_DATA) {
      const daftarKolom = await ambilKolomTabel(koneksi, namaTabel);
      const daftarKolomSql = daftarKolom.map((kolom) => `\`${kolom}\``).join(", ");
      const baris = await koneksi.query(`SELECT ${daftarKolomSql} FROM \`${namaTabel}\``);
      dataTabel[namaTabel] = normalisasiBarisJson(baris);
    }

    return {
      format: FORMAT_CADANGAN,
      revision: status.revisi,
      time: new Date().toISOString(),
      data: dataTabel,
    };
  });

  mkdirSync("transfer", { recursive: true });
  const stempelWaktu = hasilBackup.time.replace(/[:.]/g, "-");
  const jalurBerkas = resolve("transfer", `siakad-${stempelWaktu}.backup.json`);

  writeFileSync(jalurBerkas, JSON.stringify(hasilBackup, null, 2), { flag: "wx", mode: 0o600 });
  console.log(`Cadangan untuk revisi ${hasilBackup.revision}: ${jalurBerkas}`);

  return jalurBerkas;
}

/**
 * Memulihkan seluruh tabel dari file cadangan JSON menggunakan batch insert.
 * Tetap kompatibel dengan file cadangan lama yang belum memuat tabel Yayasan.
 */
async function pulihkanDariJson(koneksi, jalurBerkas) {
  const berkas = JSON.parse(readFileSync(jalurBerkas, "utf8"));

  const formatValid =
    berkas.format === FORMAT_CADANGAN &&
    Number.isSafeInteger(berkas.revision) &&
    berkas.revision >= 0;

  if (!formatValid) {
    throw new Error("Format cadangan tidak cocok.");
  }

  // 1. Pulihkan seluruh tabel inti sekolah
  for (const namaTabel of DAFTAR_TABEL_INTI) {
    await pulihkanSatuTabel(koneksi, namaTabel, berkas.data?.[namaTabel]);
  }

  // 2. Pulihkan tabel Yayasan jika ada di file cadangan; bila tidak ada (cadangan lama), isi data awal Yayasan
  const adaDataYayasan = Array.isArray(berkas.data?.yayasan_profil);
  if (adaDataYayasan) {
    for (const namaTabel of TABEL_YAYASAN) {
      await pulihkanSatuTabel(koneksi, namaTabel, berkas.data?.[namaTabel]);
    }
    await pastikanDataDummyYayasan(koneksi);
  } else {
    await isiAwalYayasan(koneksi);
  }

  // 3. Pastikan profil demo inti (guru, wali, dan relasi wali_anak) tetap utuh
  const akunDemoInti = await koneksi.query(
    "SELECT id FROM akun WHERE (id = 'guru' AND peran = 'Guru') OR (id = 'wali' AND peran = 'Orang tua')",
  );
  const waliTerhubung = berkas.data.wali_anak.some((baris) => baris.wali_id === "wali");

  if (akunDemoInti.length !== 2 || !waliTerhubung) {
    throw new Error("Profil demo belum lengkap.");
  }

  return berkas.revision;
}

/**
 * Mengimpor data dari file SQLite versi 0.2 lama ke dalam struktur MariaDB baru
 * sekaligus mengisi tabel Yayasan awal.
 */
async function imporDariSqlite(koneksi, jalurBerkas) {
  const { DatabaseSync } = await import("node:sqlite");
  const dbLama = new DatabaseSync(jalurBerkas, { readOnly: true });

  try {
    const baris = dbLama.prepare("SELECT data FROM simulasi WHERE id = 1").get();
    if (!baris) {
      throw new Error("Database v0.2 belum menyimpan perubahan. Gunakan data contoh.");
    }

    const dataLama = JSON.parse(baris.data);
    await isiAwal(koneksi, dataLama.s);
    await isiAwalYayasan(koneksi);
    return dataLama.revision;
  } finally {
    dbLama.close();
  }
}

/**
 * Menentukan sumber data otomatis saat instalasi baru (restore JSON, impor SQLite, atau data contoh).
 */
function tentukanSumberOtomatis() {
  const berkasJson = "transfer/masuk.json";
  const berkasSqlite = "transfer/demo.sqlite";

  if (existsSync(berkasJson) && existsSync(berkasSqlite)) {
    throw new Error("Pilih satu: transfer/masuk.json atau transfer/demo.sqlite.");
  }

  if (existsSync(berkasJson)) {
    return { modeTerpilih: "restore", berkasTerpilih: berkasJson };
  }

  if (existsSync(berkasSqlite)) {
    return { modeTerpilih: "import", berkasTerpilih: berkasSqlite };
  }

  if (existsSync("data/demo.sqlite")) {
    throw new Error(
      "Data v0.2 ditemukan. Salin ke transfer/demo.sqlite sebelum memulai, atau gunakan folder baru.",
    );
  }

  return { modeTerpilih: "contoh", berkasTerpilih: undefined };
}

/**
 * Menyiapkan data awal database jika masih kosong.
 * Menggunakan advisory lock agar proses inisialisasi tidak berjalan ganda secara bersamaan.
 */
export async function bootstrap(pool, mode = "auto", file) {
  const koneksiKunci = await pool.getConnection();
  const namaKunci = `data:${database}`;

  try {
    const [hasilKunci] = await koneksiKunci.query("SELECT GET_LOCK(?, 30) AS ok", [namaKunci]);
    if (!hasilKunci.ok) {
      throw new Error("Database sedang disiapkan.");
    }

    return await transaksi(pool, async (koneksi) => {
      // 1. Jika database sudah pernah diinisialisasi, pertahankan data lama dan lengkapi data Yayasan bila belum ada
      const status = await koneksi.query("SELECT revisi FROM status_aplikasi WHERE id = 1");
      if (status.length > 0) {
        if (mode !== "auto") {
          throw new Error("Tujuan sudah berisi data. Gunakan database baru agar data lama tetap utuh.");
        }
        await pastikanDataYayasanTerisi(koneksi);
        console.log("Data lama dipertahankan. Revisi:", status[0].revisi);
        return;
      }

      // 2. Pastikan seluruh tabel benar-benar kosong sebelum mengisi data awal
      for (const namaTabel of [...SEMUA_TABEL_DATA, "undangan"]) {
        const isiTabel = await koneksi.query(`SELECT 1 FROM \`${namaTabel}\` LIMIT 1`);
        if (isiTabel.length > 0) {
          throw new Error(`Tabel ${namaTabel} tidak kosong. Inisialisasi dibatalkan.`);
        }
      }

      // 3. Tentukan sumber data yang akan dimasukkan
      let modeAktif = mode;
      let berkasAktif = file;

      if (modeAktif === "auto") {
        const otomatis = tentukanSumberOtomatis();
        modeAktif = otomatis.modeTerpilih;
        berkasAktif = otomatis.berkasTerpilih;
      }

      // 4. Jalankan proses pengisian sesuai mode
      let revisiAwal = 0;
      if (modeAktif === "restore") {
        revisiAwal = await pulihkanDariJson(koneksi, berkasAktif);
      } else if (modeAktif === "import") {
        revisiAwal = await imporDariSqlite(koneksi, berkasAktif);
      } else if (modeAktif === "contoh") {
        await isiAwal(koneksi, seed());
        await isiAwalYayasan(koneksi);
      } else {
        throw new Error("Mode inisialisasi tidak dikenal.");
      }

      // 5. Simpan penanda status inisialisasi aplikasi
      await koneksi.query(
        "INSERT INTO status_aplikasi (id, revisi, sumber) VALUES (1, ?, ?)",
        [revisiAwal, modeAktif],
      );
      console.log("Sumber data awal:", modeAktif);
    });
  } finally {
    try {
      await koneksiKunci.query("SELECT RELEASE_LOCK(?)", [namaKunci]);
    } finally {
      koneksiKunci.release();
    }
  }
}
