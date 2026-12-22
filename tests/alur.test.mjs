import test from "node:test";
import assert from "node:assert/strict";
import { seed, view, counts } from "../src/sekolah.js";
import { change } from "../src/aksi.js";

const nama = "Nadia Utami";
const kelas = { action: "kelas", name: "Mobile", groups: ["g0", "g1"] };
const kirim = { action: "jawab", course: "c0", work: "w3", answer: "Contoh jawaban" };
test("Guru bisa membuat dua kelas sekaligus dan siswa hanya melihat rombel sendiri", () => {
  const s = seed();
  change(s, "Guru", nama, kelas);
  assert.equal(s.courses.length, 8);
  assert.equal(view(s, "Siswa", nama).courses.filter((c) => c.name === "Mobile").length, 1);
  assert.throws(() => change(s, "Guru", nama, { ...kelas, groups: ["g0", "g2"] }));
  assert.equal(s.courses.length, 8);
});
test("Rombel baru terhubung ketika siswa ditambah sesudah kelas dibuat", () => {
  const s = seed();
  change(s, "Operator", nama, { action: "rombel", name: "XI Baru" });
  const group = s.groups.at(-1).id;
  change(s, "Guru", nama, { ...kelas, groups: [group] });
  change(s, "Operator", nama, { action: "siswa", group, name: "Gita Uji" });
  assert.equal(view(s, "Siswa", "Gita Uji").courses[0].name, "Mobile");
  assert.equal(counts(s).Siswa, 188);
});
test("Siswa tidak dapat membuat kelas atau mengirim jawaban di luar rombel", () => {
  const s = seed();
  assert.throws(() => change(s, "Siswa", nama, kelas));
  assert.throws(() => change(s, "Siswa", nama, { ...kirim, course: "c1", work: "w5" }));
  assert.throws(() => change(s, "Siswa", nama, { ...kirim, work: "w2" }));
});
test("Empat jenis konten dan tenggat waktu", () => {
  const s = seed();
  for (const type of ["Materi", "Kisi-kisi", "Tugas", "Ujian"]) {
    change(s, "Guru", nama, { action: "posting", course: "c0", type, title: "Topik", body: "Isi" });
    assert.equal(s.works[0].type, type);
  }
  s.works[0].due = "2000-10-01T10:00:00.000Z";
  assert.throws(() => change(s, "Siswa", nama, { ...kirim, work: s.works[0].id }));
});
test("Kirim sekali, nilai 0–100, hanya wali terkait dapat membaca hasil", () => {
  const s = seed();
  change(s, "Siswa", nama, kirim);
  assert.throws(() => change(s, "Siswa", nama, kirim));
  const input = { action: "nilai", course: "c0", work: "w3", target: nama, grade: "95", note: "Contoh" };
  assert.throws(() => change(s, "Siswa", nama, input));
  assert.throws(() => change(s, "Guru", nama, { ...input, grade: "101" }));
  change(s, "Guru", nama, input);
  assert.equal(view(s, "Orang tua", nama).answers.at(-1).grade, 95);
  assert.deepEqual(view(s, "Orang tua", "Rangga Putra"), view(s, "Orang tua", nama));
  assert.equal(view(s, "Orang tua", nama).payments.length, 3);
  assert.equal(view(s, "Guru", nama).payments.length, 0);
  change(s, "Guru", nama, { ...input, grade: "0" });
  assert.equal(view(s, "Siswa", nama).answers.at(-1).grade, 0);
});
test("Arsip memblokir pengumpulan dan pemulihan membuka akses kembali", () => {
  const s = seed(),
    form = { action: "arsip", course: "c0" };
  change(s, "Guru", nama, form);
  assert.throws(() => change(s, "Siswa", nama, kirim));
  change(s, "Guru", nama, form);
  change(s, "Siswa", nama, kirim);
  assert.equal(view(s, "Super admin", nama).logs.length, 3);
  assert.equal(view(s, "Yayasan", nama).answers.length, 0);
});
