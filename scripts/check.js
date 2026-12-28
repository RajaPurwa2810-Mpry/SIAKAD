// Skrip pemeriksaan kesehatan database MariaDB dan jumlah data aplikasi SIAKAD (inti + Yayasan Dual-Mode).

import { poolDB, pesan } from "../db/koneksi.js";

/**
 * Mengubah nilai bertipe BigInt dari hasil COUNT() MariaDB menjadi Number biasa agar rapi di console.table.
 */
function normalisasiAngkaBaris(baris) {
  return Object.fromEntries(
    Object.entries(baris).map(([kunci, nilai]) => [
      kunci,
      typeof nilai === "bigint" ? Number(nilai) : nilai,
    ]),
  );
}

try {
  const pool = poolDB();

  try {
    const [ringkasan] = await pool.query(`
      SELECT
        VERSION() AS mesin,
        DATABASE() AS basis_data,
        (SELECT COUNT(*) FROM siswa) AS siswa,
        (SELECT COUNT(*) FROM kelas) AS kelas,
        (SELECT COUNT(*) FROM jawaban) AS jawaban,
        (SELECT COUNT(*) FROM nilai) AS nilai,
        (SELECT mode_aktif FROM yayasan_profil WHERE id = 1) AS mode_yayasan,
        (SELECT COUNT(*) FROM yayasan_sekolah) AS sekolah_asli,
        (SELECT COUNT(*) FROM yayasan_dummy_sekolah) AS sekolah_dummy,
        (SELECT COUNT(*) FROM yayasan_dummy_laporan_bulanan) AS laporan_dummy,
        (SELECT revisi FROM status_aplikasi WHERE id = 1) AS revisi
    `);

    console.table([normalisasiAngkaBaris(ringkasan)]);
  } finally {
    await pool.end();
  }
} catch (err) {
  console.error(pesan(err));
  process.exitCode = 1;
}
