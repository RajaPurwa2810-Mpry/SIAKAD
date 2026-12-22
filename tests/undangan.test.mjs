import test from "node:test";
import assert from "node:assert/strict";
import { seed, members, dashboard } from "../src/sekolah.js";
import { change } from "../src/aksi.js";
import qrcode from "qrcode-generator";
import jsQR from "jsqr";
const nama = "Nadia Utami";
const issue = { action: "undang", course: "c1", minutes: 5 };
function setup() {
  const s = seed();
  change(s, "Guru", nama, issue);
  return { s, c: s.courses[1], join: { action: "gabung", code: s.courses[1].invite.code } };
}
test("Guru dapat memasukkan siswa baru ke kelas lama lintas rombel, tanpa duplikasi", () => {
  const s = seed();
  change(s, "Operator", nama, { action: "siswa", name: "Dara Uji", group: "g2" });
  const form = { action: "tambah", name: "Dara Uji", course: "c0" };
  assert.throws(() => change(s, "Siswa", nama, form));
  change(s, "Guru", nama, form);
  assert.throws(() => change(s, "Guru", nama, form));
  assert.equal(members(s, s.courses[0]).length, 33);
  assert(!s.groups[0].students.includes(form.name));
  assert(s.groups[2].students.includes(form.name));
  change(s, "Siswa", form.name, { action: "jawab", course: "c0", work: "w3", answer: "Jawaban uji" });
});
test("Kelas mandiri tanpa rombel, kode berlaku untuk beberapa siswa", () => {
  const s = seed();
  change(s, "Guru", nama, { action: "kelas", name: "Klub", mode: "mandiri" });
  const c = s.courses[0];
  assert.equal(members(s, c).length, 0);
  change(s, "Guru", nama, { ...issue, course: c.id });
  const join = { action: "gabung", code: c.invite.code.toLowerCase() };
  for (const name of [nama, "Rangga Putra"]) change(s, "Siswa", name, join);
  assert.equal(members(s, c).length, 2);
  assert.throws(() => change(s, "Siswa", nama, join));
  assert(dashboard(s, "Siswa", nama).s.courses.some((k) => k.id === c.id));
  assert(!JSON.stringify(dashboard(s, "Siswa", nama)).includes(c.invite.code));
});
test("Kode kadaluarsa, ditutup, diganti atau diarsipkan ditolak", () => {
  const { s, c, join } = setup();
  assert.throws(() => change(s, "Guru", nama, join));
  assert.throws(() => change(s, "Siswa", nama, issue));
  assert.throws(() => change(s, "Guru", nama, { ...issue, minutes: 100 }));
  c.invite.expires = Date.now() - 1;
  assert.throws(() => change(s, "Siswa", nama, join));
  change(s, "Guru", nama, issue);
  assert.throws(() => change(s, "Siswa", nama, join));
  join.code = c.invite.code;
  change(s, "Guru", nama, { action: "cabut", course: c.id });
  assert.throws(() => change(s, "Siswa", nama, join));
  change(s, "Guru", nama, issue);
  join.code = c.invite.code;
  for (let i = 0; i < 2; i++) change(s, "Guru", nama, { action: "arsip", course: c.id });
  assert.throws(() => change(s, "Siswa", nama, join));
});
test("Wali hanya melihat nilai dan pembayaran anak terhubung meski nama permintaan diganti", () => {
  const { s } = setup();
  s.answers[1].grade = 77;
  s.payments.push({ student: "Rangga Putra", amount: 1000, title: "Khusus", date: "2026" });
  const result = dashboard(s, "Orang tua", "Rangga Putra");
  assert.equal(result.student, nama);
  assert.deepEqual(result.people, []);
  assert.equal(result.s.answers.length, 1);
  assert.equal(result.s.answers[0].answer, "");
  assert(!JSON.stringify(result).includes("Rangga Putra"));
  assert.equal(result.s.payments.length, 3);
});
test("Gambar QR dibaca jsQR dan kodenya diterima oleh kelas yang tepat", () => {
  const { s, c, join } = setup();
  const qr = qrcode(0, "M");
  qr.addData(join.code, "Alphanumeric");
  qr.make();
  const width = (qr.getModuleCount() + 8) * 10;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (let i = 0; i < width * width; i++) {
    const r = Math.floor(i / width / 10) - 4,
      col = Math.floor((i % width) / 10) - 4;
    if (Math.min(r, col) >= 0 && Math.max(r, col) < qr.getModuleCount() && qr.isDark(r, col))
      pixels.fill(0, i * 4, i * 4 + 3);
  }
  const code = jsQR(pixels, width, width).data;
  assert.equal(code, join.code);
  change(s, "Siswa", nama, { action: "gabung", code });
  assert(members(s, c).includes(nama));
  assert(!JSON.stringify(dashboard(s, "Super admin", nama)).includes(code));
});
