import { readdirSync, readFileSync } from "node:fs";
import { database } from "./koneksi.js";
import { createHash } from "node:crypto";

export async function migrasi(pool) {
  const c = await pool.getConnection();
  const lock = "skema:" + database;
  try {
    const [info] = await c.query("SELECT VERSION() AS versi");
    if (!/mariadb/i.test(info.versi))
      throw Error("Mesin yang terhubung bukan MariaDB. Periksa host dan port.");
    if (!(await c.query("SELECT GET_LOCK(?,20) AS ok", [lock]))[0].ok)
      throw Error("Migrasi lain sedang berjalan.");
    const tables = await c.query(
      "SELECT TABLE_NAME AS nama FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()",
    );
    if (tables.length && !tables.some((t) => t.nama === "riwayat_migrasi"))
      throw Error("Database sudah berisi tabel lain. Pilih database kosong khusus SIAKAD.");
    await c.query(
      "CREATE TABLE IF NOT EXISTS riwayat_migrasi (berkas VARCHAR(120) PRIMARY KEY, checksum CHAR(64) NOT NULL, diterapkan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB",
    );
    const dir = new URL("./migrations/", import.meta.url);
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    const history = await c.query("SELECT berkas,checksum FROM riwayat_migrasi ORDER BY berkas");
    if (history.some((h, i) => h.berkas !== files[i]))
      throw Error("Urutan migrasi berbeda. Perbarui kode sebelum melanjutkan.");
    for (const [i, file] of files.entries()) {
      const sql = readFileSync(new URL(file, dir), "utf8").replaceAll("\r\n", "\n");
      const sum = createHash("sha256").update(sql).digest("hex");
      if (history[i]) {
        if (history[i].checksum !== sum)
          throw Error("Migrasi lama berubah: " + file + ". Pulihkan file dan buat migrasi berikutnya.");
        continue;
      }
      // Satu pernyataan per query. Format untuk DDL sederhana, tanpa prosedur tersimpan.
      const statements = sql.replace(/^\s*--.*$/gm, "").split(/;\s*(?:\n|$)/);
      for (const q of statements) if (q.trim()) await c.query(q.trim());
      await c.query("INSERT INTO riwayat_migrasi (berkas,checksum) VALUES (?,?)", [file, sum]);
      console.log("Migrasi selesai:", file);
    }
    return info.versi;
  } finally {
    try {
      await c.query("SELECT RELEASE_LOCK(?)", [lock]);
    } finally {
      c.release();
    }
  }
}
