// Jalur lokal untuk MariaDB yang sudah terpasang. Tidak menyimpan sandi admin.
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import mariadb from "mariadb";
import { address, options, database, pesan, poolDB } from "../db/koneksi.js";
import { migrasi } from "../db/migrasi.js";
import { bootstrap } from "../db/transfer.js";

async function siapkanAkun() {
  if (!["127.0.0.1", "localhost"].includes(address.host))
    throw Error("Gunakan .env untuk database yang telah disiapkan.");
  let user = process.env.DB_ADMIN_USER,
    password = process.env.DB_ADMIN_PASSWORD;
  let port = address.port;
  if (password === undefined) {
    if (!process.stdin.isTTY) throw Error("Buka terminal interaktif untuk menjalankan npm run setup.");
    const ask = createInterface({ input: process.stdin, output: process.stdout });
    port = Number((await ask.question("Port MariaDB [" + port + "]: ")).trim() || port);
    user = (await ask.question("Akun pengelola MariaDB [root]: ")).trim() || "root";
    ask.close();
    const silent = createInterface({
      input: process.stdin,
      output: new Writable({
        write(_chunk, _enc, cb) {
          cb();
        },
      }),
      terminal: true,
    });
    process.stdout.write("Sandi pengelola (tidak tampil, Enter jika kosong): ");
    password = await silent.question("");
    silent.close();
    console.log();
  }
  const account = "siakad_" + randomBytes(5).toString("hex");
  const secret = randomBytes(25).toString("hex");
  const admin = await mariadb.createConnection({
    host: "127.0.0.1",
    port,
    user: user || "root",
    password,
    connectTimeout: 5000,
  });
  try {
    const [info] = await admin.query("SELECT VERSION() versi");
    if (!/mariadb/i.test(info.versi)) throw Error("Pilih port MariaDB, bukan server database lain.");
    const db = "`" + database + "`";
    await admin.query(
      "CREATE DATABASE IF NOT EXISTS " + db + " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    const tables = await admin.query(
      "SELECT TABLE_NAME AS nama FROM information_schema.tables WHERE TABLE_SCHEMA=?",
      [database],
    );
    if (tables.length && !tables.some((t) => t.nama === "riwayat_migrasi"))
      throw Error("Database dipakai proyek lain. Gunakan DB_NAME berbeda.");
    const principal = "'" + account + "'@'127.0.0.1'";
    await admin.query("CREATE USER " + principal + " IDENTIFIED BY ?", [secret]);
    await admin.query(
      "GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,INDEX,DROP,CREATE VIEW,SHOW VIEW,REFERENCES ON " +
        db +
        ".* TO " +
        principal,
    );
    writeFileSync(
      ".env",
      [
        "PORT=3000",
        "DB_HOST=127.0.0.1",
        "DB_PORT=" + port,
        "DB_NAME=" + database,
        "DB_USER=" + account,
        "DB_PASSWORD=" + secret,
        "",
      ].join("\n"),
      { flag: "wx", mode: 0o600 },
    );
    options.user = account;
    options.password = secret;
    options.port = port;
    console.log("Akun aplikasi lokal dibuat. Jangan membagikan .env.");
  } finally {
    await admin.end();
  }
}
try {
  if (!existsSync(".env") && !options.password) await siapkanAkun();
  const pool = poolDB();
  try {
    console.log("Terhubung:", await migrasi(pool));
    await bootstrap(pool);
    console.log("Siap. Jalankan npm start.");
  } finally {
    await pool.end();
  }
} catch (e) {
  console.error(pesan(e));
  process.exitCode = 1;
}
