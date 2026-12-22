// Data sekolah simulasi. Kelas lama tetap mengikuti rombel. Kelas mandiri memiliki group kosong.
export const roles = ["Guru", "Siswa", "Orang tua", "Operator", "Kepala sekolah", "Yayasan", "Super admin"];
export const types = ["Materi", "Kisi-kisi", "Tugas", "Ujian"];
export function seed() {
  const first =
    "Nadia Rangga Yusuf Keisha Nanda Dimas Tari Putri Tio Raka Sari Vina Zahra Ilham Rizal Lala Naufal Hani Andi Dian Tania Salsa Rania Rafi Bagas Indah Adit Chika Arum Fikri Yani Bima Ines Aldi Nisa Riko".split(
      " ",
    );
  const last =
    "Utami Putra Saputra Lestari Pratama Permana Wibowo Ramadhan Santoso Ananda Wijaya Rahma".split(" ");
  const groups = ["XI PPLG 1", "XI PPLG 2", "X DKV 1", "X PPLG 1", "X TKJ 1", "X PPLG 2"].map((name, i) => ({
    id: "g" + i,
    name,
    students: first
      .slice(0, [32, 30, 28, 34, 31, 32][i])
      .map((n, j) => n + " " + last[(i + j) % last.length]),
  }));
  const courses = [
    "Pemrograman Web",
    "Basis Data",
    "Desain Grafis",
    "Pemrograman Java",
    "Jaringan Komputer",
    "Informatika",
  ].map((name, i) => ({
    id: "c" + i,
    name,
    group: groups[[0, 1, 2, 0, 4, 3][i]].id,
    art: i,
    archived: false,
  }));
  const works = [];
  function add(i, type, title, body) {
    works.push({ id: "w" + works.length, course: "c" + i, type, title, body, due: "" });
  }
  add(
    0,
    "Materi",
    "Struktur dasar HTML",
    "Elemen head memuat informasi halaman, seperti judul tab. Elemen body memuat isi yang tampak di browser. Di dalam body, gunakan h1 untuk judul utama dan p untuk paragraf.",
  );
  add(
    0,
    "Tugas",
    "Halaman profil sederhana",
    "Tulis potongan HTML berisi judul utama, paragraf perkenalan, dan daftar dua hobi. Gunakan identitas rekaan.",
  );
  add(
    0,
    "Kisi-kisi",
    "Persiapan ujian HTML",
    "Pelajari fungsi head dan body, perbedaan h1 dan p, serta cara menyusun daftar dengan ul dan li.",
  );
  add(
    0,
    "Ujian",
    "Dasar HTML",
    "Jelaskan perbedaan head dan body. Berikan satu contoh elemen di dalam masing-masing bagian.",
  );
  add(
    1,
    "Materi",
    "Kunci utama",
    "Primary key membedakan setiap baris dalam tabel. Nilainya unik dan tidak boleh kosong.",
  );
  add(
    1,
    "Tugas",
    "Tabel siswa",
    "Tuliskan tiga kolom tabel siswa lalu tentukan kunci utamanya. Jelaskan alasanmu.",
  );
  add(
    2,
    "Tugas",
    "Palet warna",
    "Pilih tiga warna untuk poster sekolah. Jelaskan fungsi setiap warna dalam komposisi.",
  );
  add(
    3,
    "Materi",
    "Variabel dan tipe data",
    "Gunakan int untuk bilangan bulat, String untuk teks, dan boolean untuk nilai benar atau salah.",
  );
  add(
    3,
    "Tugas",
    "Deklarasi variabel",
    "Buat tiga variabel Java untuk judul buku, jumlah halaman, dan status peminjaman.",
  );
  add(
    4,
    "Tugas",
    "Topologi jaringan",
    "Jelaskan fungsi switch dalam topologi bintang dan dampaknya jika switch rusak.",
  );
  add(
    5,
    "Materi",
    "Algoritma",
    "Algoritma adalah urutan langkah yang jelas untuk menyelesaikan suatu masalah. Contohnya mencari nilai terbesar dengan membandingkan angka satu per satu.",
  );
  add(5, "Tugas", "Urutan langkah", "Susun algoritma untuk menentukan nilai terbesar dari tiga bilangan.");
  return {
    groups,
    courses,
    works,
    logs: [],
    answers: [
      {
        work: "w1",
        student: "Nadia Utami",
        answer: "<h1>Nina</h1><p>Saya siswa PPLG.</p><ul><li>Membaca</li><li>Melukis</li></ul>",
        grade: 90,
        note: "Struktur sudah tepat. Coba tambahkan judul tab.",
      },
      {
        work: "w8",
        student: "Rangga Putra",
        answer: 'String judul = "Bumi"; int halaman = 120; boolean dipinjam = false;',
        grade: null,
        note: "",
      },
    ],
    payments: ["September", "Oktober", "November"].map((m, i) => ({
      title: "SPP " + m + " 2026",
      amount: 250000,
      student: "Nadia Utami",
      date: "05 " + m + " 2026",
    })),
  };
}
export function groupOf(s, id) {
  return s.groups.find((g) => g.id === id);
}
// Hanya untuk satu keluarga fiktif di simulasi. Pada login asli, cari relasi dari sesi di server.
export const anakDemo = "Nadia Utami";
export function members(s, c) {
  return Array.from(new Set([...(groupOf(s, c.group)?.students ?? []), ...(c.extra ?? [])]));
}
export function demoStudent(s, role, requested, child = anakDemo) {
  if (role === "Orang tua") return child;
  return s.groups.some((g) => g.students.includes(requested)) ? requested : anakDemo;
}
export function dashboard(s, role, student, child = anakDemo) {
  const stats = ["Yayasan", "Kepala sekolah", "Super admin"].includes(role) ? counts(s) : {};
  if (role === "Super admin") {
    stats["Undangan aktif"] = s.courses.filter(
      (c) => !c.archived && (c.invite?.expires ?? 0) > Date.now(),
    ).length;
    stats["Kelas tanpa siswa"] = s.courses.filter((c) => !c.archived && !members(s, c).length).length;
    stats["Aktivitas tercatat"] = s.logs.length;
  }
  const people =
    role === "Siswa" ? s.groups.flatMap((g) => g.students.map((name) => ({ name, group: g.name }))) : [];
  return {
    s: view(s, role, student, child),
    role,
    student: demoStudent(s, role, student, child),
    people,
    stats,
    serverTime: Date.now(),
    demo: true,
  };
}
export function view(s, role, student, child = anakDemo) {
  const empty = { groups: [], courses: [], works: [], answers: [], payments: [], logs: [] };
  if (role === "Guru") return { ...s, payments: [], logs: [] };
  if (role === "Operator") return { ...empty, groups: s.groups };
  if (role === "Super admin") return { ...empty, logs: s.logs };
  if (role === "Siswa" || role === "Orang tua") {
    if (role === "Orang tua") student = child;
    const courses = s.courses
      .filter((c) => members(s, c).includes(student))
      .map(({ id, name, group, art, archived }) => ({ id, name, group, art, archived }));
    const groups = s.groups
      .filter((g) => courses.some((c) => c.group === g.id) || g.students.includes(student))
      .map((g) => ({ id: g.id, name: g.name, students: [] }));
    const works = s.works.filter((w) => courses.some((c) => c.id === w.course));
    const answers = s.answers.filter((a) => a.student === student && works.some((w) => w.id === a.work));
    if (role === "Orang tua") {
      const graded = answers.filter((a) => a.grade !== null).map((a) => ({ ...a, answer: "" }));
      const titles = works
        .filter((w) => graded.some((a) => a.work === w.id))
        .map((w) => ({ ...w, body: "", due: "" }));
      return {
        ...empty,
        answers: graded,
        works: titles,
        courses: courses.filter((c) => titles.some((w) => w.course === c.id)),
        payments: s.payments.filter((p) => p.student === student),
      };
    }
    return { ...empty, groups, courses, works, answers };
  }
  return empty;
}
export function counts(s) {
  return {
    Rombel: s.groups.length,
    Siswa: s.groups.reduce((n, g) => n + g.students.length, 0),
    "Kelas aktif": s.courses.filter((c) => !c.archived).length,
    "Jawaban masuk": s.answers.length,
    "Sudah dinilai": s.answers.filter((a) => a.grade !== null).length,
  };
}
