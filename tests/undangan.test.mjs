// Pengujian unit untuk keanggotaan lintas rombel, kelas mandiri, kode undangan, isolasi wali, dan pemindaian QR.

import test from "node:test";
import assert from "node:assert/strict";
import qrcode from "qrcode-generator";
import jsQR from "jsqr";
import { seed, members, dashboard } from "../src/sekolah.js";
import { change } from "../src/aksi.js";

const namaSiswaDemo = "Nadia Utami";
const formUndang = { action: "undang", course: "c1", minutes: 5 };

/**
 * Menyiapkan state awal dengan satu kelas yang sudah memiliki kode undangan aktif.
 */
function siapkanKelasDenganUndangan() {
  const s = seed();
  change(s, "Guru", namaSiswaDemo, formUndang);
  const kelas = s.courses[1];
  return { s, c: kelas, join: { action: "gabung", code: kelas.invite.code } };
}

test("Guru dapat memasukkan siswa baru ke kelas lama lintas rombel, tanpa duplikasi", () => {
  const s = seed();
  change(s, "Operator", namaSiswaDemo, { action: "siswa", name: "Dara Uji", group: "g2" });

  const formTambah = { action: "tambah", name: "Dara Uji", course: "c0" };
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, formTambah));

  change(s, "Guru", namaSiswaDemo, formTambah);
  assert.throws(() => change(s, "Guru", namaSiswaDemo, formTambah));

  assert.equal(members(s, s.courses[0]).length, 33);
  assert(!s.groups[0].students.includes(formTambah.name));
  assert(s.groups[2].students.includes(formTambah.name));

  change(s, "Siswa", formTambah.name, {
    action: "jawab",
    course: "c0",
    work: "w3",
    answer: "Jawaban uji",
  });
});

test("Kelas mandiri tanpa rombel, kode berlaku untuk beberapa siswa", () => {
  const s = seed();
  change(s, "Guru", namaSiswaDemo, { action: "kelas", name: "Klub", mode: "mandiri" });

  const kelasMandiri = s.courses[0];
  assert.equal(members(s, kelasMandiri).length, 0);

  change(s, "Guru", namaSiswaDemo, { ...formUndang, course: kelasMandiri.id });
  const formGabung = { action: "gabung", code: kelasMandiri.invite.code.toLowerCase() };

  for (const nama of [namaSiswaDemo, "Rangga Putra"]) {
    change(s, "Siswa", nama, formGabung);
  }

  assert.equal(members(s, kelasMandiri).length, 2);
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, formGabung));
  assert(dashboard(s, "Siswa", namaSiswaDemo).s.courses.some((k) => k.id === kelasMandiri.id));
  assert(!JSON.stringify(dashboard(s, "Siswa", namaSiswaDemo)).includes(kelasMandiri.invite.code));
});

test("Kode kadaluarsa, ditutup, diganti atau diarsipkan ditolak", () => {
  const { s, c, join } = siapkanKelasDenganUndangan();

  assert.throws(() => change(s, "Guru", namaSiswaDemo, join));
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, formUndang));
  assert.throws(() => change(s, "Guru", namaSiswaDemo, { ...formUndang, minutes: 100 }));

  // Kode kedaluwarsa ditolak
  c.invite.expires = Date.now() - 1;
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, join));

  // Kode lama yang sudah diganti ditolak
  change(s, "Guru", namaSiswaDemo, formUndang);
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, join));

  // Kode yang ditutup oleh guru ditolak
  join.code = c.invite.code;
  change(s, "Guru", namaSiswaDemo, { action: "cabut", course: c.id });
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, join));

  // Kode dari kelas yang diarsipkan dan dipulihkan ditolak
  change(s, "Guru", namaSiswaDemo, formUndang);
  join.code = c.invite.code;
  for (let i = 0; i < 2; i++) {
    change(s, "Guru", namaSiswaDemo, { action: "arsip", course: c.id });
  }
  assert.throws(() => change(s, "Siswa", namaSiswaDemo, join));
});

test("Wali hanya melihat nilai dan pembayaran anak terhubung meski nama permintaan diganti", () => {
  const { s } = siapkanKelasDenganUndangan();
  s.answers[1].grade = 77;
  s.payments.push({ student: "Rangga Putra", amount: 1000, title: "Khusus", date: "2026" });

  const hasil = dashboard(s, "Orang tua", "Rangga Putra");

  assert.equal(hasil.student, namaSiswaDemo);
  assert.deepEqual(hasil.people, []);
  assert.equal(hasil.s.answers.length, 1);
  assert.equal(hasil.s.answers[0].answer, "");
  assert(!JSON.stringify(hasil).includes("Rangga Putra"));
  assert.equal(hasil.s.payments.length, 3);
});

test("Gambar QR dibaca jsQR dan kodenya diterima oleh kelas yang tepat", () => {
  const { s, c, join } = siapkanKelasDenganUndangan();

  const qr = qrcode(0, "M");
  qr.addData(join.code, "Alphanumeric");
  qr.make();

  // Render matriks QR menjadi piksel RGBA putih-hitam untuk dibaca jsQR
  const lebar = (qr.getModuleCount() + 8) * 10;
  const piksel = new Uint8ClampedArray(lebar * lebar * 4).fill(255);

  for (let i = 0; i < lebar * lebar; i++) {
    const baris = Math.floor(i / lebar / 10) - 4;
    const kolom = Math.floor((i % lebar) / 10) - 4;
    const diDalamQr = Math.min(baris, kolom) >= 0 && Math.max(baris, kolom) < qr.getModuleCount();

    if (diDalamQr && qr.isDark(baris, kolom)) {
      piksel.fill(0, i * 4, i * 4 + 3);
    }
  }

  const kodeTerbaca = jsQR(piksel, lebar, lebar).data;
  assert.equal(kodeTerbaca, join.code);

  change(s, "Siswa", namaSiswaDemo, { action: "gabung", code: kodeTerbaca });
  assert(members(s, c).includes(namaSiswaDemo));
  assert(!JSON.stringify(dashboard(s, "Super admin", namaSiswaDemo)).includes(kodeTerbaca));
});
