import { poolDB, pesan } from "../db/koneksi.js";
try {
  const pool = poolDB();
  try {
    const [row] = await pool.query(`SELECT VERSION() AS mesin,DATABASE() AS basis_data,
   (SELECT COUNT(*) FROM siswa) AS siswa,(SELECT COUNT(*) FROM kelas) AS kelas,
   (SELECT COUNT(*) FROM anggota_kelas) AS keanggotaan,
   (SELECT COUNT(*) FROM jawaban) AS jawaban,(SELECT COUNT(*) FROM nilai) AS nilai,
   (SELECT sumber FROM status_aplikasi WHERE id=1) AS sumber, (SELECT revisi FROM status_aplikasi WHERE id=1) AS revisi`);
    console.table([
      Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "bigint" ? Number(v) : v])),
    ]);
  } finally {
    await pool.end();
  }
} catch (e) {
  console.error(pesan(e));
  process.exitCode = 1;
}
