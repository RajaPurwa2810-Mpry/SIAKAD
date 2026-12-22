import { transaksi } from "./koneksi.js";
import { baca } from "./pembacaan.js";
import { simpan } from "./penulisan.js";
import { change } from "../src/aksi.js";
import { roles, dashboard, demoStudent } from "../src/sekolah.js";

export function handle(pool, input) {
  return transaksi(pool, async (c) => {
    const { role, form } = input ?? {};
    if (!roles.includes(role)) throw Error("Profil demo tidak tersedia.");
    // Serialisasi penulisan untuk satu sekolah demo. GET menggunakan snapshot transaksi.
    const [meta] = await c.query(
      "SELECT revisi FROM status_aplikasi WHERE id=1" + (form ? " FOR UPDATE" : ""),
    );
    if (!meta) throw Error("Jalankan inisialisasi database terlebih dahulu.");
    let revision = meta.revisi;
    if (form && form.action !== "gabung" && revision !== input.revision)
      throw Error("Data berubah di tab lain. Muat ulang halaman.");
    const { s, ids, child } = await baca(c, role);
    const student = demoStudent(s, role, input.student, child);
    let message = "";
    if (form) {
      const previousCount = s.courses.length;
      message = change(s, role, student, form);
      await simpan(c, s, ids, form, student, previousCount);
      revision++;
    }
    return { ...dashboard(s, role, student, child), message, revision };
  });
}
