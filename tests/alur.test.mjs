// Pengujian unit untuk alur inti SIAKAD (pembuatan kelas, rombel, konten, penilaian, dan arsip).

import test from "node:test";
import assert from "node:assert/strict";
import { seed, view, counts } from "../src/sekolah.js";
import { change } from "../src/aksi.js";

const namaSiswaDemo = "Nadia Utami";
const formBuatKelas = { action: "kelas", name: "Mobile", groups: ["g0", "g1"] };
const formKirimJawaban = { action: "jawab", course: "c0", work: "w3", answer: "Contoh jawaban" };

test("Guru bisa membuat dua kelas sekaligus dan siswa hanya melihat rombel sendiri", () => {
  const s = seed();
  change(s, "Guru", namaSiswaDemo, formBuatKelas);

  assert.equal(s.courses.length, 8);
  assert.equal(view(s, "Siswa", namaSiswaDemo).courses.filter((c) => c.name === "Mobile").length, 1);

  assert.throws(() => change(s, "Guru", namaSiswaDemo, { ...formBuatKelas, groups: ["g0", "g2"] }));
  assert.equal(s.courses.length, 8);
});

test("Rombel baru terhubung ketika siswa ditambah sesudah kelas dibuat", () => {
  const s = seed();
  change(s, "Operator", namaSiswaDemo, { action: "rombel", name: "XI Baru" });

  const idRombelBaru = s.groups.at(-1).id;
  change(s, "Guru", namaSiswaDemo, { ...formBuatKelas, groups: [idRombelBaru] });
  change(s, "Operator", namaSiswaDemo, { action: "siswa", group: idRombelBaru, name: "Gita Uji" });

  assert.equal(view(s, "Siswa", "Gita Uji").courses[0].name, "Mobile");
  assert.equal(counts(s).Siswa, 188);
});

test("Siswa tidak dapat membuat kelas atau mengirim jawaban di luar rombel", () => {
  const s = seed();

  assert.throws(() => change(s, "Siswa", namaSiswaDemo, formBuatKelas));
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, { ...formKirimJawaban, course: "c1", work: "w5" }));
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, { ...formKirimJawaban, work: "w2" }));
});

test("Empat jenis konten dan tenggat waktu", () => {
  const s = seed();

  for (const type of ["Materi", "Kisi-kisi", "Tugas", "Ujian"]) {
    change(s, "Guru", namaSiswaDemo, {
      action: "posting",
      course: "c0",
      type,
      title: "Topik",
      body: "Isi",
    });
    assert.equal(s.works[0].type, type);
  }

  s.works[0].due = "2000-10-01T10:00:00.000Z";
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, { ...formKirimJawaban, work: s.works[0].id }));
});

test("Kirim sekali, nilai 0–100, hanya wali terkait dapat membaca hasil", () => {
  const s = seed();
  change(s, "Siswa", namaSiswaDemo, formKirimJawaban);
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, formKirimJawaban));

  const formNilai = {
    action: "nilai",
    course: "c0",
    work: "w3",
    target: namaSiswaDemo,
    grade: "95",
    note: "Contoh",
  };

  assert.throws(() => change(s, "Siswa", namaSiswaDemo, formNilai));
  assert.throws(() => change(s, "Guru", namaSiswaDemo, { ...formNilai, grade: "101" }));

  change(s, "Guru", namaSiswaDemo, formNilai);
  assert.equal(view(s, "Orang tua", namaSiswaDemo).answers.at(-1).grade, 95);
  assert.deepEqual(view(s, "Orang tua", "Rangga Putra"), view(s, "Orang tua", namaSiswaDemo));
  assert.equal(view(s, "Orang tua", namaSiswaDemo).payments.length, 3);
  assert.equal(view(s, "Guru", namaSiswaDemo).payments.length, 0);

  change(s, "Guru", namaSiswaDemo, { ...formNilai, grade: "0" });
  assert.equal(view(s, "Siswa", namaSiswaDemo).answers.at(-1).grade, 0);
});

test("Arsip memblokir pengumpulan dan pemulihan membuka akses kembali", () => {
  const s = seed();
  const formArsip = { action: "arsip", course: "c0" };

  change(s, "Guru", namaSiswaDemo, formArsip);
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, formKirimJawaban));

  change(s, "Guru", namaSiswaDemo, formArsip);
  change(s, "Siswa", namaSiswaDemo, formKirimJawaban);

  assert.equal(view(s, "Super admin", namaSiswaDemo).logs.length, 3);
  assert.equal(view(s, "Yayasan", namaSiswaDemo).answers.length, 0);
});
