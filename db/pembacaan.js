// Adapter untuk bentuk data React v0.2. Semua relasi di database menggunakan ID.
const iso = (value) => (value ? new Date(value.replace(" ", "T") + "Z").toISOString() : "");
const tanggal = new Intl.DateTimeFormat("id-ID", {
  timeZone: "UTC",
  day: "2-digit",
  month: "long",
  year: "numeric",
});
export async function baca(c, role) {
  const groups = (await c.query("SELECT id,nama FROM rombel ORDER BY urutan")).map((g) => ({
    id: g.id,
    name: g.nama,
    students: [],
  }));
  const byGroup = new Map(groups.map((g) => [g.id, g]));
  const ids = new Map();
  const data = await c.query(`SELECT r.rombel_id,a.id,a.nama FROM anggota_rombel r
   JOIN siswa s ON s.id=r.siswa_id JOIN akun a ON a.id=s.id ORDER BY s.nis`);
  for (const row of data) {
    ids.set(row.nama, row.id);
    byGroup.get(row.rombel_id).students.push(row.nama);
  }
  const courses = (
    await c.query(`SELECT k.id,k.nama,k.rombel_id,k.sampul,k.arsip,u.kode,u.kedaluwarsa
  FROM kelas k LEFT JOIN undangan u ON u.kelas_id=k.id ORDER BY k.urutan`)
  ).map((k) => ({
    id: k.id,
    name: k.nama,
    group: k.rombel_id ?? "",
    art: k.sampul,
    archived: Boolean(k.arsip),
    extra: [],
    ...(k.kode ? { invite: { code: k.kode, expires: Date.parse(iso(k.kedaluwarsa)) } } : {}),
  }));
  const byClass = new Map(courses.map((k) => [k.id, k]));
  for (const row of await c.query(
    "SELECT t.kelas_id,a.nama FROM anggota_tambahan t JOIN akun a ON a.id=t.siswa_id ORDER BY t.masuk_pada",
  )) {
    byClass.get(row.kelas_id).extra.push(row.nama);
  }
  const works = (await c.query("SELECT * FROM konten ORDER BY urutan")).map((w) => ({
    id: w.id,
    course: w.kelas_id,
    type: w.jenis,
    title: w.judul,
    body: w.isi,
    due: iso(w.tenggat),
  }));
  const answers = (
    await c.query(`SELECT j.konten_id,a.nama,j.isi,n.skor,n.catatan FROM jawaban j
  JOIN akun a ON a.id=j.siswa_id LEFT JOIN nilai n ON n.konten_id=j.konten_id AND n.siswa_id=j.siswa_id
  ORDER BY j.dikirim,j.konten_id`)
  ).map((a) => ({ work: a.konten_id, student: a.nama, answer: a.isi, grade: a.skor, note: a.catatan ?? "" }));
  const payments = [];
  let child = null;
  if (role === "Orang tua") {
    const [linked] = await c.query(
      "SELECT a.nama FROM wali_anak w JOIN akun a ON a.id=w.siswa_id WHERE w.wali_id=? ORDER BY a.nama LIMIT 1",
      ["wali"],
    );
    child = linked?.nama;
    if (!child) throw Error("Belum ada hubungan siswa untuk wali demo.");
    const rows = await c.query(
      `SELECT p.judul,p.jumlah_rupiah,p.dibayar FROM pembayaran p
    JOIN wali_anak w ON w.siswa_id=p.siswa_id WHERE w.wali_id=? AND p.siswa_id=? ORDER BY p.dibayar`,
      ["wali", ids.get(child)],
    );
    for (const p of rows)
      payments.push({
        student: child,
        title: p.judul,
        amount: p.jumlah_rupiah,
        date: tanggal.format(new Date(p.dibayar + "T00:00:00Z")),
      });
  }
  const logs =
    role === "Super admin"
      ? (await c.query("SELECT * FROM aktivitas ORDER BY id DESC")).map((l) => ({
          time: iso(l.waktu),
          role: l.peran,
          action: l.tindakan,
        }))
      : [];
  return { s: { groups, courses, works, answers, payments, logs }, ids, child };
}
