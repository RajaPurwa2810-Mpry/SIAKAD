// Menjalankan berkas migrasi SQL secara berurutan dengan validasi checksum SHA-256.

import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { database } from "./koneksi.js";

const DIREKTORI_MIGRASI = new URL("./migrations/", import.meta.url);

/**
 * Menghitung hash SHA-256 dari isi berkas SQL untuk mendeteksi perubahan migrasi lama.
 */
function hitungChecksum(isiSql) {
  return createHash("sha256").update(isiSql).digest("hex");
}

/**
 * Memecah skrip SQL menjadi daftar pernyataan terpisah (komentar baris diabaikan).
 * Catatan: Format ditujukan untuk DDL sederhana tanpa stored procedure.
 */
function pecahPernyataanSql(isiSql) {
  const tanpaKomentar = isiSql.replace(/^\s*--.*$/gm, "");
  return tanpaKomentar
    .split(/;\s*(?:\n|$)/)
    .map((pernyataan) => pernyataan.trim())
    .filter((pernyataan) => pernyataan.length > 0);
}

/**
 * Memastikan seluruh skema tabel dan view MariaDB sudah diterapkan sesuai folder db/migrations.
 * Mengembalikan string versi mesin MariaDB yang terhubung.
 */
export async function migrasi(pool) {
  const koneksi = await pool.getConnection();
  const namaKunci = `skema:${database}`;

  try {
    // 1. Pastikan server yang terhubung benar-benar MariaDB
    const [infoVersi] = await koneksi.query("SELECT VERSION() AS versi");
    if (!/mariadb/i.test(infoVersi.versi)) {
      throw new Error("Mesin yang terhubung bukan MariaDB. Periksa host dan port.");
    }

    // 2. Ambil advisory lock agar tidak ada dua proses migrasi berjalan bersamaan
    const [hasilKunci] = await koneksi.query("SELECT GET_LOCK(?, 20) AS ok", [namaKunci]);
    if (!hasilKunci.ok) {
      throw new Error("Migrasi lain sedang berjalan.");
    }

    // 3. Cegah migrasi berjalan di database milik proyek lain
    const daftarTabel = await koneksi.query(
      "SELECT TABLE_NAME AS nama FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()",
    );
    const sudahAdaTabelLain =
      daftarTabel.length > 0 && !daftarTabel.some((tabel) => tabel.nama === "riwayat_migrasi");

    if (sudahAdaTabelLain) {
      throw new Error("Database sudah berisi tabel lain. Pilih database kosong khusus SIAKAD.");
    }

    // 4. Siapkan tabel pencatat riwayat migrasi
    await koneksi.query(`
      CREATE TABLE IF NOT EXISTS riwayat_migrasi (
        berkas VARCHAR(120) PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        diterapkan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    // 5. Baca daftar berkas SQL dan bandingkan dengan riwayat di database
    const daftarBerkas = readdirSync(DIREKTORI_MIGRASI)
      .filter((namaBerkas) => namaBerkas.endsWith(".sql"))
      .sort();

    const riwayat = await koneksi.query(
      "SELECT berkas, checksum FROM riwayat_migrasi ORDER BY berkas",
    );

    const urutanBerbeda = riwayat.some((item, indeks) => item.berkas !== daftarBerkas[indeks]);
    if (urutanBerbeda) {
      throw new Error("Urutan migrasi berbeda. Perbarui kode sebelum melanjutkan.");
    }

    // 6. Verifikasi migrasi lama dan terapkan migrasi baru
    for (let indeks = 0; indeks < daftarBerkas.length; indeks++) {
      const namaBerkas = daftarBerkas[indeks];
      const isiSql = readFileSync(new URL(namaBerkas, DIREKTORI_MIGRASI), "utf8").replaceAll("\r\n", "\n");
      const checksum = hitungChecksum(isiSql);

      const sudahDiterapkan = riwayat[indeks];
      if (sudahDiterapkan) {
        if (sudahDiterapkan.checksum !== checksum) {
          throw new Error(
            `Migrasi lama berubah: ${namaBerkas}. Pulihkan file dan buat migrasi berikutnya.`,
          );
        }
        continue;
      }

      const daftarPernyataan = pecahPernyataanSql(isiSql);
      for (const querySql of daftarPernyataan) {
        await koneksi.query(querySql);
      }

      await koneksi.query("INSERT INTO riwayat_migrasi (berkas, checksum) VALUES (?, ?)", [
        namaBerkas,
        checksum,
      ]);
      console.log("Migrasi selesai:", namaBerkas);
    }

    return infoVersi.versi;
  } finally {
    try {
      await koneksi.query("SELECT RELEASE_LOCK(?)", [namaKunci]);
    } finally {
      koneksi.release();
    }
  }
}
