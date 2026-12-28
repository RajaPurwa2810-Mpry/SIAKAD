// Skrip CLI untuk mencadangkan (backup), memulihkan (restore), atau mengimpor (import) database SIAKAD.

import { poolDB, pesan } from "../db/koneksi.js";
import { migrasi } from "../db/migrasi.js";
import { backup, bootstrap } from "../db/transfer.js";

try {
  const [mode, jalurBerkas] = process.argv.slice(2);
  const pool = poolDB();

  try {
    if (mode === "backup") {
      await backup(pool);
    } else if (["import", "restore"].includes(mode) && jalurBerkas) {
      await migrasi(pool);
      await bootstrap(pool, mode, jalurBerkas);
    } else {
      throw new Error("Sertakan jalur berkas yang ingin dipindahkan.");
    }
  } finally {
    await pool.end();
  }
} catch (err) {
  console.error(pesan(err));
  process.exitCode = 1;
}
