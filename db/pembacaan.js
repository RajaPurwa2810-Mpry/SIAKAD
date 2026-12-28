// Adapter pembacaan MariaDB menuju bentuk data React v0.2.
// Semua relasi di database menggunakan ID, lalu dipetakan menjadi objek tampilan yang seragam.

const formatTanggalId = new Intl.DateTimeFormat("id-ID", {
  timeZone: "UTC",
  day: "2-digit",
  month: "long",
  year: "numeric",
});

/**
 * Mengubah string waktu MariaDB ("YYYY-MM-DD HH:mm:ss") menjadi string ISO UTC.
 */
function ubahKeIso(nilaiWaktu) {
  if (!nilaiWaktu) return "";
  return new Date(`${nilaiWaktu.replace(" ", "T")}Z`).toISOString();
}

/**
 * Memuat daftar rombel beserta siswa anggota masing-masing rombel dan peta nama -> ID siswa.
 */
async function muatRombelDanSiswa(koneksi) {
  const barisRombel = await koneksi.query("SELECT id, nama FROM rombel ORDER BY urutan");
  const groups = barisRombel.map((baris) => ({
    id: baris.id,
    name: baris.nama,
    students: [],
  }));

  const petaRombel = new Map(groups.map((rombel) => [rombel.id, rombel]));
  const ids = new Map();

  const barisAnggota = await koneksi.query(`
    SELECT r.rombel_id, a.id, a.nama
    FROM anggota_rombel r
    JOIN siswa s ON s.id = r.siswa_id
    JOIN akun a ON a.id = s.id
    ORDER BY s.nis
  `);

  for (const baris of barisAnggota) {
    ids.set(baris.nama, baris.id);
    petaRombel.get(baris.rombel_id).students.push(baris.nama);
  }

  return { groups, ids };
}

/**
 * Memuat daftar kelas, informasi undangan aktif (jika ada), dan siswa tambahan lintas rombel.
 */
async function muatKelasDanAnggota(koneksi) {
  const barisKelas = await koneksi.query(`
    SELECT k.id, k.nama, k.rombel_id, k.sampul, k.arsip, u.kode, u.kedaluwarsa
    FROM kelas k
    LEFT JOIN undangan u ON u.kelas_id = k.id
    ORDER BY k.urutan
  `);

  const courses = barisKelas.map((baris) => {
    const kelas = {
      id: baris.id,
      name: baris.nama,
      group: baris.rombel_id ?? "",
      art: baris.sampul,
      archived: Boolean(baris.arsip),
      extra: [],
    };

    if (baris.kode) {
      kelas.invite = {
        code: baris.kode,
        expires: Date.parse(ubahKeIso(baris.kedaluwarsa)),
      };
    }

    return kelas;
  });

  const petaKelas = new Map(courses.map((kelas) => [kelas.id, kelas]));
  const barisTambahan = await koneksi.query(`
    SELECT t.kelas_id, a.nama
    FROM anggota_tambahan t
    JOIN akun a ON a.id = t.siswa_id
    ORDER BY t.masuk_pada
  `);

  for (const baris of barisTambahan) {
    petaKelas.get(baris.kelas_id).extra.push(baris.nama);
  }

  return courses;
}

/**
 * Memuat seluruh konten pembelajaran (materi, kisi-kisi, tugas, ujian) dan jawaban beserta nilainya.
 */
async function muatKontenDanJawaban(koneksi) {
  const barisKonten = await koneksi.query(
    "SELECT id, kelas_id, jenis, judul, isi, tenggat FROM konten ORDER BY urutan",
  );
  const works = barisKonten.map((baris) => ({
    id: baris.id,
    course: baris.kelas_id,
    type: baris.jenis,
    title: baris.judul,
    body: baris.isi,
    due: ubahKeIso(baris.tenggat),
  }));

  const barisJawaban = await koneksi.query(`
    SELECT j.konten_id, a.nama, j.isi, n.skor, n.catatan
    FROM jawaban j
    JOIN akun a ON a.id = j.siswa_id
    LEFT JOIN nilai n ON n.konten_id = j.konten_id AND n.siswa_id = j.siswa_id
    ORDER BY j.dikirim, j.konten_id
  `);
  const answers = barisJawaban.map((baris) => ({
    work: baris.konten_id,
    student: baris.nama,
    answer: baris.isi,
    grade: baris.skor,
    note: baris.catatan ?? "",
  }));

  return { works, answers };
}

/**
 * Memuat data anak yang terhubung dengan akun wali demo beserta riwayat pembayarannya.
 */
async function muatPembayaranWali(koneksi, petaIdSiswa) {
  const [anakTerhubung] = await koneksi.query(
    `
      SELECT a.nama
      FROM wali_anak w
      JOIN akun a ON a.id = w.siswa_id
      WHERE w.wali_id = ?
      ORDER BY a.nama
      LIMIT 1
    `,
    ["wali"],
  );

  const namaAnak = anakTerhubung?.nama;
  if (!namaAnak) {
    throw new Error("Belum ada hubungan siswa untuk wali demo.");
  }

  const barisPembayaran = await koneksi.query(
    `
      SELECT p.judul, p.jumlah_rupiah, p.dibayar
      FROM pembayaran p
      JOIN wali_anak w ON w.siswa_id = p.siswa_id
      WHERE w.wali_id = ? AND p.siswa_id = ?
      ORDER BY p.dibayar
    `,
    ["wali", petaIdSiswa.get(namaAnak)],
  );

  const payments = barisPembayaran.map((baris) => ({
    student: namaAnak,
    title: baris.judul,
    amount: baris.jumlah_rupiah,
    date: formatTanggalId.format(new Date(`${baris.dibayar}T00:00:00Z`)),
  }));

  return { child: namaAnak, payments };
}

/**
 * Membaca data sekolah dari MariaDB sesuai peran aktif.
 * Riwayat pembayaran hanya dibaca untuk peran "Orang tua", dan log aktivitas hanya untuk "Super admin".
 */
export async function baca(koneksi, role) {
  const { groups, ids } = await muatRombelDanSiswa(koneksi);
  const courses = await muatKelasDanAnggota(koneksi);
  const { works, answers } = await muatKontenDanJawaban(koneksi);

  let payments = [];
  let child = null;

  if (role === "Orang tua") {
    const hasilWali = await muatPembayaranWali(koneksi, ids);
    child = hasilWali.child;
    payments = hasilWali.payments;
  }

  let logs = [];
  if (role === "Super admin") {
    const barisLog = await koneksi.query(
      "SELECT waktu, peran, tindakan FROM aktivitas ORDER BY id DESC",
    );
    logs = barisLog.map((baris) => ({
      time: ubahKeIso(baris.waktu),
      role: baris.peran,
      action: baris.tindakan,
    }));
  }

  return {
    s: { groups, courses, works, answers, payments, logs },
    ids,
    child,
  };
}
