// Koordinator layanan backend untuk endpoint /api/sekolah.
// Menggabungkan transaksi MariaDB, validasi aturan bisnis, penyimpanan, dan pembentukan respons tampilan.

import { transaksi } from "./koneksi.js";
import { baca } from "./pembacaan.js";
import { simpan } from "./penulisan.js";
import { change } from "../src/aksi.js";
import { roles, dashboard, demoStudent } from "../src/sekolah.js";

/**
 * Memproses permintaan baca atau tulis dari klien di dalam satu transaksi MariaDB.
 * - Permintaan baca (tanpa form) membaca snapshot transaksi yang konsisten.
 * - Permintaan tulis (dengan form) mengunci baris status_aplikasi (FOR UPDATE) agar perubahan tidak saling menimpa.
 */
export function handle(pool, input) {
  return transaksi(pool, async (koneksi) => {
    const { role, form } = input ?? {};

    if (!roles.includes(role)) {
      throw new Error("Profil demo tidak tersedia.");
    }

    // Kunci baris revisi saat operasi tulis agar penulisan dari beberapa tab tetap aman dan berurutan
    const sqlStatus = form
      ? "SELECT revisi FROM status_aplikasi WHERE id = 1 FOR UPDATE"
      : "SELECT revisi FROM status_aplikasi WHERE id = 1";

    const [statusAplikasi] = await koneksi.query(sqlStatus);
    if (!statusAplikasi) {
      throw new Error("Jalankan inisialisasi database terlebih dahulu.");
    }

    let revisiSaatIni = statusAplikasi.revisi;

    // Deteksi konflik jika data sudah diubah di tab lain (kecuali aksi gabung dengan kode undangan)
    const perluCekRevisi = Boolean(form) && form.action !== "gabung";
    if (perluCekRevisi && revisiSaatIni !== input.revision) {
      throw new Error("Data berubah di tab lain. Muat ulang halaman.");
    }

    // Baca data terkini dari MariaDB dan tentukan profil siswa aktif
    const { s, ids, child } = await baca(koneksi, role);
    const siswaAktif = demoStudent(s, role, input.student, child);

    let pesanHasil = "";

    // Jika ada aksi form, validasi aturan bisnis lalu simpan perubahan ke database
    if (form) {
      const jumlahKelasSebelumnya = s.courses.length;
      pesanHasil = change(s, role, siswaAktif, form);
      await simpan(koneksi, s, ids, form, siswaAktif, jumlahKelasSebelumnya);
      revisiSaatIni += 1;
    }

    return {
      ...dashboard(s, role, siswaAktif, child),
      message: pesanHasil,
      revision: revisiSaatIni,
    };
  });
}
