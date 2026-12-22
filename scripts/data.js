import { poolDB, pesan } from "../db/koneksi.js";
import { migrasi } from "../db/migrasi.js";
import { backup, bootstrap } from "../db/transfer.js";
try {
  const [mode, path] = process.argv.slice(2);
  const pool = poolDB();
  try {
    if (mode === "backup") await backup(pool);
    else if (["import", "restore"].includes(mode) && path) {
      await migrasi(pool);
      await bootstrap(pool, mode, path);
    } else throw Error("Sertakan jalur berkas yang ingin dipindahkan.");
  } finally {
    await pool.end();
  }
} catch (e) {
  console.error(pesan(e));
  process.exitCode = 1;
}
