// Dapat dijalankan sesudah npm run setup. Perubahan uji tidak pernah di-commit.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { poolDB, transaksi } from "../db/koneksi.js";
import { handle } from "../db/layanan.js";
const pool = poolDB();
after(() => pool.end());
test("Mesin MariaDB, tabel, dan view tersedia", async () => {
  const [row] = await pool.query("SELECT VERSION() AS versi");
  assert.match(row.versi, /MariaDB/i);
  const tables = await pool.query("SHOW FULL TABLES");
  assert(tables.length >= 17);
  await pool.query("SELECT * FROM hasil_wali LIMIT 1");
  await pool.query("SELECT * FROM anggota_kelas LIMIT 1");
});
test("Ketujuh peran dapat memuat dashboard", async () => {
  for (const role of ["Guru", "Siswa", "Orang tua", "Operator", "Yayasan", "Kepala sekolah", "Super admin"]) {
    const res = await handle(pool, { role });
    assert.equal(res.role, role);
    assert.equal(typeof res.revision, "number");
  }
});
test("Nama kiriman dari klien tidak mengubah hubungan wali", async () => {
  const [child] = await pool.query(
    "SELECT a.nama FROM wali_anak w JOIN akun a ON w.siswa_id=a.id WHERE w.wali_id='wali' ORDER BY a.nama LIMIT 1",
  );
  const r = await handle(pool, { role: "Orang tua", student: "Siswa lain" });
  assert.equal(r.student, child.nama);
  assert.deepEqual(r.people, []);
  assert(r.s.answers.every((a) => a.answer === "" && a.student === child.nama));
  assert(r.s.payments.every((p) => p.student === child.nama));
});
test("Rollback dan foreign key bekerja tanpa meninggalkan data uji", async () => {
  const id = randomUUID();
  await assert.rejects(
    transaksi(pool, async (c) => {
      await c.query("INSERT INTO akun(id,nama,peran) VALUES(?,?,'Siswa')", [id, id]);
      await c.query("INSERT INTO siswa(id,nis) VALUES(?,?)", [randomUUID(), id.slice(0, 24)]);
    }),
    (e) => e.errno === 1452,
  );
  assert.equal((await pool.query("SELECT id FROM akun WHERE id=?", [id])).length, 0);
});
