// Skrip setup lokal untuk MariaDB yang sudah terpasang.
// Membuat database, akun khusus aplikasi, file .env, lalu menjalankan migrasi dan pengisian data awal.
// Kata sandi pengelola (root/admin) tidak pernah disimpan oleh skrip ini.

import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import mariadb from "mariadb";
import { address, options, database, pesan, poolDB } from "../db/koneksi.js";
import { migrasi } from "../db/migrasi.js";
import { bootstrap } from "../db/transfer.js";

/**
 * Meminta masukan port, nama akun admin, dan kata sandi secara interaktif di terminal.
 */
async function mintaKredensialAdmin(portAwal) {
  if (!process.stdin.isTTY) {
    throw new Error("Buka terminal interaktif untuk menjalankan npm run setup.");
  }

  const rlBiasa = createInterface({ input: process.stdin, output: process.stdout });
  const jawabanPort = (await rlBiasa.question(`Port MariaDB [${portAwal}]: `)).trim();
  const jawabanUser = (await rlBiasa.question("Akun pengelola MariaDB [root]: ")).trim();
  rlBiasa.close();

  // Stream kosong agar ketikan kata sandi tidak tampil di layar terminal
  const rlTersembunyi = createInterface({
    input: process.stdin,
    output: new Writable({
      write(_chunk, _encoding, callback) {
        callback();
      },
    }),
    terminal: true,
  });

  process.stdout.write("Sandi pengelola (tidak tampil, Enter jika kosong): ");
  const password = await rlTersembunyi.question("");
  rlTersembunyi.close();
  console.log();

  return {
    port: Number(jawabanPort || portAwal),
    user: jawabanUser || "root",
    password,
  };
}

/**
 * Membuat database SIAKAD, akun aplikasi terbatas, dan berkas konfigurasi .env.
 */
async function siapkanAkun() {
  if (!["127.0.0.1", "localhost"].includes(address.host)) {
    throw new Error("Gunakan .env untuk database yang telah disiapkan.");
  }

  let user = process.env.DB_ADMIN_USER;
  let password = process.env.DB_ADMIN_PASSWORD;
  let port = address.port;

  if (password === undefined) {
    const kredensial = await mintaKredensialAdmin(port);
    port = kredensial.port;
    user = kredensial.user;
    password = kredensial.password;
  }

  const namaAkun = `siakad_${randomBytes(5).toString("hex")}`;
  const sandiAkun = randomBytes(25).toString("hex");

  const koneksiAdmin = await mariadb.createConnection({
    host: "127.0.0.1",
    port,
    user: user || "root",
    password,
    connectTimeout: 5000,
  });

  try {
    // Pastikan server tujuan benar-benar MariaDB
    const [infoVersi] = await koneksiAdmin.query("SELECT VERSION() AS versi");
    if (!/mariadb/i.test(infoVersi.versi)) {
      throw new Error("Pilih port MariaDB, bukan server database lain.");
    }

    const namaDbSql = `\`${database}\``;
    await koneksiAdmin.query(
      `CREATE DATABASE IF NOT EXISTS ${namaDbSql} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );

    // Pastikan database belum dipakai proyek lain
    const daftarTabel = await koneksiAdmin.query(
      "SELECT TABLE_NAME AS nama FROM information_schema.tables WHERE TABLE_SCHEMA = ?",
      [database],
    );
    const sudahDipakaiLain =
      daftarTabel.length > 0 && !daftarTabel.some((tabel) => tabel.nama === "riwayat_migrasi");

    if (sudahDipakaiLain) {
      throw new Error("Database dipakai proyek lain. Gunakan DB_NAME berbeda.");
    }

    // Buat akun khusus dengan izin hanya pada database SIAKAD
    const identitasAkun = `'${namaAkun}'@'127.0.0.1'`;
    await koneksiAdmin.query(`CREATE USER ${identitasAkun} IDENTIFIED BY ?`, [sandiAkun]);
    await koneksiAdmin.query(
      `GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, CREATE VIEW, SHOW VIEW, REFERENCES ON ${namaDbSql}.* TO ${identitasAkun}`,
    );

    // Tulis file .env dengan izin baca/tulis khusus pemilik (0600)
    const isiEnv = [
      "PORT=3000",
      "DB_HOST=127.0.0.1",
      `DB_PORT=${port}`,
      `DB_NAME=${database}`,
      `DB_USER=${namaAkun}`,
      `DB_PASSWORD=${sandiAkun}`,
      "",
    ].join("\n");

    writeFileSync(".env", isiEnv, { flag: "wx", mode: 0o600 });

    // Perbarui konfigurasi di memori agar langsung bisa dipakai tahap migrasi
    options.user = namaAkun;
    options.password = sandiAkun;
    options.port = port;

    console.log("Akun aplikasi lokal dibuat. Jangan membagikan .env.");
  } finally {
    await koneksiAdmin.end();
  }
}

// Jalankan seluruh tahapan setup
try {
  if (!existsSync(".env") && !options.password) {
    await siapkanAkun();
  }

  const pool = poolDB();
  try {
    const versiDb = await migrasi(pool);
    console.log("Terhubung:", versiDb);
    await bootstrap(pool);
    console.log("Siap. Jalankan npm start.");
  } finally {
    await pool.end();
  }
} catch (err) {
  console.error(pesan(err));
  process.exitCode = 1;
}
