// Hanya menulis baris yang berubah. Objek tampilan tidak disimpan sebagai JSON.
import { randomUUID } from "node:crypto";

export const periode = "2026/2027 Ganjil";
export const waktu = (v) => new Date(v).toISOString().replace("T", " ").slice(0, 23);
const profil = [
  ["guru", "Dimas Pratama", "Guru"],
  ["wali", "Wali Nadia Utami", "Orang tua"],
  ["operator", "Rina Lestari", "Operator"],
  ["kepsek", "Budi Santoso", "Kepala sekolah"],
  ["yayasan", "Ayu Wijaya", "Yayasan"],
  ["admin", "Admin TI", "Super admin"],
];
const bulan = "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember".split(
  " ",
);

async function rombel(c, g, urutan) {
  await c.query("INSERT INTO rombel(id,nama,periode,urutan) VALUES(?,?,?,?)", [
    g.id,
    g.name,
    periode,
    urutan,
  ]);
}
async function siswa(c, name, group, n) {
  const id = randomUUID();
  await c.query("INSERT INTO akun(id,nama,peran) VALUES(?,?,'Siswa')", [id, name]);
  await c.query("INSERT INTO siswa(id,nis) VALUES(?,?)", [id, "DEMO-" + String(n).padStart(5, "0")]);
  await c.query("INSERT INTO anggota_rombel(rombel_id,siswa_id) VALUES(?,?)", [group, id]);
  return id;
}
async function kelas(c, k, urutan) {
  await c.query(
    "INSERT INTO kelas(id,guru_id,rombel_id,nama,periode,sampul,arsip,urutan) VALUES(?,'guru',?,?,?,?,?,?)",
    [k.id, k.group || null, k.name, periode, k.art, Number(k.archived), urutan],
  );
}
async function konten(c, w, urutan) {
  await c.query("INSERT INTO konten(id,kelas_id,jenis,judul,isi,tenggat,urutan) VALUES(?,?,?,?,?,?,?)", [
    w.id,
    w.course,
    w.type,
    w.title,
    w.body,
    w.due ? waktu(w.due) : null,
    urutan,
  ]);
}
async function tambahan(c, course, id, method) {
  await c.query("INSERT INTO anggota_tambahan(kelas_id,siswa_id,metode) VALUES(?,?,?)", [course, id, method]);
}
async function jawab(c, a, id) {
  await c.query("INSERT INTO jawaban(konten_id,siswa_id,isi) VALUES(?,?,?)", [a.work, id, a.answer]);
}
async function nilai(c, a, id) {
  await c.query(
    `INSERT INTO nilai(konten_id,siswa_id,guru_id,skor,catatan) VALUES(?,?,'guru',?,?)
   ON DUPLICATE KEY UPDATE skor=VALUES(skor),catatan=VALUES(catatan)`,
    [a.work, id, a.grade, a.note],
  );
}
async function aktivitas(c, l) {
  await c.query("INSERT INTO aktivitas(waktu,peran,tindakan) VALUES(?,?,?)", [
    waktu(l.time),
    l.role,
    l.action,
  ]);
}

// Hanya dijalankan satu kali pada basis data baru atau impor 0.2.
export async function isiAwal(c, s) {
  const ids = new Map();
  await c.batch("INSERT INTO akun(id,nama,peran) VALUES(?,?,?)", profil);
  for (const [i, g] of s.groups.entries()) {
    await rombel(c, g, i);
    for (const n of g.students) ids.set(n, await siswa(c, n, g.id, ids.size + 1));
  }
  if (!ids.has("Nadia Utami")) throw Error("Profil siswa untuk wali demo tidak ditemukan.");
  await c.query("INSERT INTO wali_anak(wali_id,siswa_id) VALUES('wali',?)", [ids.get("Nadia Utami")]);
  for (const [i, k] of s.courses.entries()) {
    await kelas(c, k, i);
    for (const n of k.extra ?? []) await tambahan(c, k.id, ids.get(n), "impor");
  }
  for (const [i, w] of s.works.entries()) await konten(c, w, i);
  for (const a of s.answers) {
    await jawab(c, a, ids.get(a.student));
    if (a.grade !== null) await nilai(c, a, ids.get(a.student));
  }
  for (const p of s.payments) {
    const [day, month, year] = p.date.split(" ");
    const date = [year, String(bulan.indexOf(month) + 1).padStart(2, "0"), day.padStart(2, "0")].join("-");
    await c.query("INSERT INTO pembayaran(siswa_id,judul,jumlah_rupiah,dibayar) VALUES(?,?,?,?)", [
      ids.get(p.student),
      p.title,
      p.amount,
      date,
    ]);
  }
  for (const l of [...s.logs].reverse()) await aktivitas(c, l);
}

// change() sudah memvalidasi aksi dan membentuk perubahan untuk ditulis dalam transaksi yang sama.
export async function simpan(c, s, ids, form, student, previousCount) {
  const k = s.courses.find((x) => x.id === form.course);
  switch (form.action) {
    case "rombel":
      await rombel(c, s.groups.at(-1), s.groups.length - 1);
      break;
    case "siswa":
      await siswa(c, form.name.trim(), form.group, ids.size + 1);
      break;
    case "kelas": {
      const total = s.courses.length - previousCount;
      const [row] = await c.query("SELECT COALESCE(MIN(urutan),0) AS awal FROM kelas");
      for (let i = 0; i < total; i++) await kelas(c, s.courses[i], Number(row.awal) - total + i);
      break;
    }
    case "tambah":
      await tambahan(c, k.id, ids.get(form.name.trim()), "guru");
      break;
    case "gabung": {
      const code = form.code.trim().replace(/[ -]/g, "").toUpperCase();
      const room = s.courses.find((x) => x.invite?.code === code);
      await tambahan(c, room.id, ids.get(student), "undangan");
      break;
    }
    case "undang":
      await c.query("DELETE FROM undangan WHERE kelas_id=?", [k.id]);
      await c.query("INSERT INTO undangan(kelas_id,kode,kedaluwarsa) VALUES(?,?,?)", [
        k.id,
        k.invite.code,
        waktu(k.invite.expires),
      ]);
      break;
    case "cabut":
      await c.query("DELETE FROM undangan WHERE kelas_id=?", [k.id]);
      break;
    case "arsip":
      await c.query("UPDATE kelas SET arsip=? WHERE id=?", [Number(k.archived), k.id]);
      await c.query("DELETE FROM undangan WHERE kelas_id=?", [k.id]);
      break;
    case "posting": {
      const [row] = await c.query("SELECT COALESCE(MIN(urutan),0) AS awal FROM konten");
      await konten(c, s.works[0], Number(row.awal) - 1);
      break;
    }
    case "jawab":
      await jawab(c, s.answers.at(-1), ids.get(student));
      break;
    case "nilai":
      await nilai(
        c,
        s.answers.find((a) => a.work === form.work && a.student === form.target),
        ids.get(form.target),
      );
      break;
    default:
      throw Error("Aksi belum memiliki pemetaan MariaDB.");
  }
  await aktivitas(c, s.logs[0]);
  await c.query("UPDATE status_aplikasi SET revisi=revisi+1 WHERE id=1");
}
