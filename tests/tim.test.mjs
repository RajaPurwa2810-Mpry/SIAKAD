import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buka } from "../db/demo.js";
import { muat } from "../src/api.js";

test("SQLite tetap memuat kelas setelah dibuka ulang dan mendeteksi revisi lama", () => {
  const dir = mkdtempSync(join(tmpdir(), "siakad-"));
  const path = join(dir, "uji.sqlite");
  let db = buka(path);
  try {
    const u = { role: "Guru", revision: 0, form: { action: "kelas", mode: "mandiri", name: "Kelas baru" } };
    db.handle(u);
    db.close();
    db = buka(path);
    assert.equal(db.handle({ role: "Guru" }).s.courses[0].name, "Kelas baru");
    assert.throws(() => db.handle(u), /tab lain/);
    const q = db.handle({
      role: "Guru",
      revision: 1,
      form: { action: "undang", course: "c1", minutes: "10" },
    });
    const code = q.s.courses.find((c) => c.id === "c1").invite.code;
    const result = db.handle({
      role: "Siswa",
      student: "Nadia Utami",
      revision: 0,
      form: { action: "gabung", code },
    });
    assert(result.s.courses.some((c) => c.id === "c1"));
    assert.equal(db.handle({ role: "Orang tua", student: "Rangga Putra" }).student, "Nadia Utami");
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("Mode file menyimpan perubahan di browser simulasi", async () => {
  const map = new Map();
  Object.defineProperty(globalThis, "location", { value: { protocol: "file:" } });
  Object.defineProperty(globalThis, "localStorage", {
    value: { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) },
  });
  const initial = await muat({ role: "Guru" });
  await muat({
    role: "Guru",
    revision: initial.revision,
    form: { action: "kelas", mode: "mandiri", name: "Robotika" },
  });
  assert.equal((await muat({ role: "Guru" })).s.courses[0].name, "Robotika");
});
test("Skema SQLite menerapkan relasi wali, nilai, keanggotaan unik dan jawaban tunggal", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../db/rancangan.sql", import.meta.url), "utf8"));
  db.exec(`INSERT INTO akun(id,nama,login,sandi_hash,peran) VALUES
 (1,'Guru','g','uji','Guru'),(2,'Siswa A','a','uji','Siswa'),(3,'Siswa B','b','uji','Siswa'),(4,'Wali A','w','uji','Orang tua');
 INSERT INTO siswa VALUES(2,'A'),(3,'B');
 INSERT INTO wali_anak VALUES(4,2);
 INSERT INTO rombel VALUES(1,'XI','2026');
 INSERT INTO anggota_rombel VALUES(1,2);
 INSERT INTO kelas VALUES(1,1,1,'Web','2026',0);
 INSERT INTO anggota_tambahan VALUES(1,2,'guru',0),(1,3,'undangan',0);
 INSERT INTO konten VALUES(1,1,'Ujian','Ujian','Soal',NULL);
 INSERT INTO jawaban VALUES(1,2,'A',0,90,''),(1,3,'B',0,85,'');`);
  assert.equal(db.prepare("SELECT count(*) AS n FROM anggota_kelas").get().n, 2);
  assert.deepEqual(
    db
      .prepare("SELECT siswa_id FROM hasil_wali WHERE wali_id=?")
      .all(4)
      .map((r) => r.siswa_id),
    [2],
  );
  assert.throws(() => db.exec("UPDATE jawaban SET nilai=101"));
  assert.throws(() => db.exec("INSERT INTO jawaban VALUES(1,2,'X',0,80,'')"));
  assert.throws(() => db.exec("INSERT INTO wali_anak VALUES(4,1000)"));
  db.close();
});
