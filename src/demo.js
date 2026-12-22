// Khusus simulasi. Identitas dalam permintaan hanya untuk mencoba peran dengan data fiktif.
import { seed, roles, demoStudent, dashboard } from "./sekolah.js";
import { change } from "./aksi.js";
export function proses(saved, input) {
  const { role, form } = input;
  if (!roles.includes(role)) throw Error("Profil demo tidak tersedia.");
  const state = saved ?? { s: seed(), revision: 0 };
  const student = demoStudent(state.s, role, input.student);
  let message = "";
  if (form) {
    if (form.action !== "gabung" && state.revision !== input.revision)
      throw Error("Data berubah di tab lain. Muat ulang halaman.");
    message = change(state.s, role, student, form);
    state.revision++;
  }
  return { state, response: { ...dashboard(state.s, role, student), revision: state.revision, message } };
}
