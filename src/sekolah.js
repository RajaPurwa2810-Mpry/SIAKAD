// Data sekolah simulasi dan fungsi pembentuk tampilan per peran (role).
// Kelas berbasis rombel mengikuti anggota rombel saat ini, sedangkan kelas mandiri memiliki group kosong.

export const roles = [
  "Guru",
  "Siswa",
  "Orang tua",
  "Operator",
  "Kepala sekolah",
  "Yayasan",
  "Super admin",
];

export const types = ["Materi", "Kisi-kisi", "Tugas", "Ujian"];

// Nama siswa fiktif yang terhubung dengan akun wali demo.
// Pada login sekolah asli, relasi anak dicari berdasarkan sesi login di server.
export const anakDemo = "Nadia Utami";

// =========================================================================
// Pembuat Data Contoh (Seed) untuk Instalasi Baru
// =========================================================================

const NAMA_DEPAN = [
  "Nadia", "Rangga", "Yusuf", "Keisha", "Nanda", "Dimas", "Tari", "Putri", "Tio",
  "Raka", "Sari", "Vina", "Zahra", "Ilham", "Rizal", "Lala", "Naufal", "Hani",
  "Andi", "Dian", "Tania", "Salsa", "Rania", "Rafi", "Bagas", "Indah", "Adit",
  "Chika", "Arum", "Fikri", "Yani", "Bima", "Ines", "Aldi", "Nisa", "Riko",
];

const NAMA_BELAKANG = [
  "Utami", "Putra", "Saputra", "Lestari", "Pratama", "Permana",
  "Wibowo", "Ramadhan", "Santoso", "Ananda", "Wijaya", "Rahma",
];

const DAFTAR_ROMBEL_AWAL = [
  { nama: "XI PPLG 1", jumlahSiswa: 32 },
  { nama: "XI PPLG 2", jumlahSiswa: 30 },
  { nama: "X DKV 1", jumlahSiswa: 28 },
  { nama: "X PPLG 1", jumlahSiswa: 34 },
  { nama: "X TKJ 1", jumlahSiswa: 31 },
  { nama: "X PPLG 2", jumlahSiswa: 32 },
];

const DAFTAR_KELAS_AWAL = [
  { nama: "Pemrograman Web", indeksRombel: 0 },
  { nama: "Basis Data", indeksRombel: 1 },
  { nama: "Desain Grafis", indeksRombel: 2 },
  { nama: "Pemrograman Java", indeksRombel: 0 },
  { nama: "Jaringan Komputer", indeksRombel: 4 },
  { nama: "Informatika", indeksRombel: 3 },
];

const DAFTAR_KONTEN_AWAL = [
  [
    0,
    "Materi",
    "Struktur dasar HTML",
    "Elemen head memuat informasi halaman, seperti judul tab. Elemen body memuat isi yang tampak di browser. Di dalam body, gunakan h1 untuk judul utama dan p untuk paragraf.",
  ],
  [
    0,
    "Tugas",
    "Halaman profil sederhana",
    "Tulis potongan HTML berisi judul utama, paragraf perkenalan, dan daftar dua hobi. Gunakan identitas rekaan.",
  ],
  [
    0,
    "Kisi-kisi",
    "Persiapan ujian HTML",
    "Pelajari fungsi head dan body, perbedaan h1 dan p, serta cara menyusun daftar dengan ul dan li.",
  ],
  [
    0,
    "Ujian",
    "Dasar HTML",
    "Jelaskan perbedaan head dan body. Berikan satu contoh elemen di dalam masing-masing bagian.",
  ],
  [
    1,
    "Materi",
    "Kunci utama",
    "Primary key membedakan setiap baris dalam tabel. Nilainya unik dan tidak boleh kosong.",
  ],
  [
    1,
    "Tugas",
    "Tabel siswa",
    "Tuliskan tiga kolom tabel siswa lalu tentukan kunci utamanya. Jelaskan alasanmu.",
  ],
  [
    2,
    "Tugas",
    "Palet warna",
    "Pilih tiga warna untuk poster sekolah. Jelaskan fungsi setiap warna dalam komposisi.",
  ],
  [
    3,
    "Materi",
    "Variabel dan tipe data",
    "Gunakan int untuk bilangan bulat, String untuk teks, dan boolean untuk nilai benar atau salah.",
  ],
  [
    3,
    "Tugas",
    "Deklarasi variabel",
    "Buat tiga variabel Java untuk judul buku, jumlah halaman, dan status peminjaman.",
  ],
  [
    4,
    "Tugas",
    "Topologi jaringan",
    "Jelaskan fungsi switch dalam topologi bintang dan dampaknya jika switch rusak.",
  ],
  [
    5,
    "Materi",
    "Algoritma",
    "Algoritma adalah urutan langkah yang jelas untuk menyelesaikan suatu masalah. Contohnya mencari nilai terbesar dengan membandingkan angka satu per satu.",
  ],
  [
    5,
    "Tugas",
    "Urutan langkah",
    "Susun algoritma untuk menentukan nilai terbesar dari tiga bilangan.",
  ],
];

/**
 * Menghasilkan objek data awal simulasi sekolah (6 rombel, 187 siswa, 6 kelas, 12 konten, 2 jawaban, 3 pembayaran).
 */
export function seed() {
  const groups = DAFTAR_ROMBEL_AWAL.map((item, indeksRombel) => ({
    id: `g${indeksRombel}`,
    name: item.nama,
    students: NAMA_DEPAN.slice(0, item.jumlahSiswa).map(
      (namaDepan, indeksSiswa) =>
        `${namaDepan} ${NAMA_BELAKANG[(indeksRombel + indeksSiswa) % NAMA_BELAKANG.length]}`,
    ),
  }));

  const courses = DAFTAR_KELAS_AWAL.map((item, indeksKelas) => ({
    id: `c${indeksKelas}`,
    name: item.nama,
    group: groups[item.indeksRombel].id,
    art: indeksKelas,
    archived: false,
  }));

  const works = DAFTAR_KONTEN_AWAL.map(([indeksKelas, type, title, body], indeksKonten) => ({
    id: `w${indeksKonten}`,
    course: `c${indeksKelas}`,
    type,
    title,
    body,
    due: "",
  }));

  const answers = [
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
  ];

  const payments = ["September", "Oktober", "November"].map((bulan) => ({
    title: `SPP ${bulan} 2026`,
    amount: 250_000,
    student: "Nadia Utami",
    date: `05 ${bulan} 2026`,
  }));

  return { groups, courses, works, logs: [], answers, payments };
}

// =========================================================================
// Helper Pencarian & Penyaringan Data Berdasarkan Peran
// =========================================================================

/**
 * Mencari objek rombel berdasarkan ID-nya.
 */
export function groupOf(state, groupId) {
  return state.groups.find((rombel) => rombel.id === groupId);
}

/**
 * Mengembalikan daftar unik seluruh nama siswa anggota sebuah kelas
 * (gabungan anggota rombel utama + siswa tambahan lintas rombel/undangan).
 */
export function members(state, course) {
  const anggotaRombel = groupOf(state, course.group)?.students ?? [];
  const anggotaTambahan = course.extra ?? [];
  return Array.from(new Set([...anggotaRombel, ...anggotaTambahan]));
}

/**
 * Menentukan nama siswa aktif untuk mode demo.
 * Untuk peran "Orang tua", selalu dikunci ke anak yang terhubung agar wali tidak dapat melihat anak lain.
 */
export function demoStudent(state, role, requested, child = anakDemo) {
  if (role === "Orang tua") {
    return child;
  }

  const terdaftar = state.groups.some((rombel) => rombel.students.includes(requested));
  return terdaftar ? requested : anakDemo;
}

/**
 * Menghitung ringkasan statistik jumlah rombel, siswa, kelas aktif, jawaban masuk, dan yang sudah dinilai.
 */
export function counts(state) {
  const totalSiswa = state.groups.reduce((jumlah, rombel) => jumlah + rombel.students.length, 0);
  const kelasAktif = state.courses.filter((kelas) => !kelas.archived).length;
  const sudahDinilai = state.answers.filter((jawaban) => jawaban.grade !== null).length;

  return {
    Rombel: state.groups.length,
    Siswa: totalSiswa,
    "Kelas aktif": kelasAktif,
    "Jawaban masuk": state.answers.length,
    "Sudah dinilai": sudahDinilai,
  };
}

/**
 * Menyaring data sekolah sesuai hak akses peran aktif.
 * Menjamin kode undangan, jawaban siswa lain, pembayaran orang lain, dan log admin tidak bocor.
 */
export function view(state, role, student, child = anakDemo) {
  const kosong = {
    groups: [],
    courses: [],
    works: [],
    answers: [],
    payments: [],
    logs: [],
  };

  if (role === "Guru") {
    return { ...state, payments: [], logs: [] };
  }

  if (role === "Operator") {
    return { ...kosong, groups: state.groups };
  }

  if (role === "Super admin") {
    return { ...kosong, logs: state.logs };
  }

  if (role === "Siswa" || role === "Orang tua") {
    const siswaTarget = role === "Orang tua" ? child : student;

    // Ambil hanya kelas yang diikuti siswa target (tanpa menyertakan kode undangan/extra)
    const courses = state.courses
      .filter((kelas) => members(state, kelas).includes(siswaTarget))
      .map(({ id, name, group, art, archived }) => ({ id, name, group, art, archived }));

    const idKelasDiikuti = new Set(courses.map((kelas) => kelas.id));
    const idRombelTerkait = new Set(courses.map((kelas) => kelas.group));

    const groups = state.groups
      .filter((rombel) => idRombelTerkait.has(rombel.id) || rombel.students.includes(siswaTarget))
      .map((rombel) => ({ id: rombel.id, name: rombel.name, students: [] }));

    const works = state.works.filter((konten) => idKelasDiikuti.has(konten.course));
    const idKontenTerkait = new Set(works.map((konten) => konten.id));
    const answers = state.answers.filter(
      (jawaban) => jawaban.student === siswaTarget && idKontenTerkait.has(jawaban.work),
    );

    if (role === "Orang tua") {
      // Wali hanya melihat nilai yang sudah diberikan (tanpa isi teks jawaban) dan riwayat pembayaran anaknya
      const sudahDinilai = answers
        .filter((jawaban) => jawaban.grade !== null)
        .map((jawaban) => ({ ...jawaban, answer: "" }));

      const idKontenDinilai = new Set(sudahDinilai.map((jawaban) => jawaban.work));
      const kontenDinilai = works
        .filter((konten) => idKontenDinilai.has(konten.id))
        .map((konten) => ({ ...konten, body: "", due: "" }));

      const idKelasDinilai = new Set(kontenDinilai.map((konten) => konten.course));

      return {
        ...kosong,
        answers: sudahDinilai,
        works: kontenDinilai,
        courses: courses.filter((kelas) => idKelasDinilai.has(kelas.id)),
        payments: state.payments.filter((bayar) => bayar.student === siswaTarget),
      };
    }

    return { ...kosong, groups, courses, works, answers };
  }

  return kosong;
}

/**
 * Menyusun paket respons lengkap untuk tampilan dashboard klien sesuai peran aktif.
 */
export function dashboard(state, role, student, child = anakDemo) {
  const butuhStatistik = ["Yayasan", "Kepala sekolah", "Super admin"].includes(role);
  const stats = butuhStatistik ? counts(state) : {};

  if (role === "Super admin") {
    const sekarang = Date.now();
    stats["Undangan aktif"] = state.courses.filter(
      (kelas) => !kelas.archived && (kelas.invite?.expires ?? 0) > sekarang,
    ).length;
    stats["Kelas tanpa siswa"] = state.courses.filter(
      (kelas) => !kelas.archived && members(state, kelas).length === 0,
    ).length;
    stats["Aktivitas tercatat"] = state.logs.length;
  }

  // Daftar seluruh siswa hanya dikirim ke pemilih profil saat berada di peran Siswa
  const people =
    role === "Siswa"
      ? state.groups.flatMap((rombel) =>
          rombel.students.map((name) => ({ name, group: rombel.name })),
        )
      : [];

  return {
    s: view(state, role, student, child),
    role,
    student: demoStudent(state, role, student, child),
    people,
    stats,
    serverTime: Date.now(),
    demo: true,
  };
}
