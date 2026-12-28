// Satu sumber definisi bersama untuk Tooltip Istilah dan Pusat Bantuan Yayasan.
// Seluruh pencarian berjalan secara lokal tanpa layanan eksternal.

export const KAMUS_ISTILAH = Object.freeze({
  rombel: {
    id: "rombel",
    istilah: "Rombel",
    penjelasan: "Rombongan belajar adalah kelompok resmi siswa pada tahun ajaran tertentu.",
    sinonim: ["rombongan belajar", "kelas resmi", "jurusan"],
  },
  "defisit-kas": {
    id: "defisit-kas",
    istilah: "Defisit kas",
    penjelasan: "Pengeluaran pada periode terpilih lebih besar dari pemasukan. Saldo akhir masih bisa positif.",
    sinonim: ["defisit", "rugi", "minus", "kas kurang", "pengeluaran lebih besar"],
  },
  "surplus-kas": {
    id: "surplus-kas",
    istilah: "Surplus kas",
    penjelasan: "Pemasukan pada periode terpilih lebih besar dari pengeluaran.",
    sinonim: ["surplus", "lebih", "positif", "kas bertambah"],
  },
  "saldo-akhir": {
    id: "saldo-akhir",
    istilah: "Saldo akhir",
    penjelasan: "Saldo awal ditambah pemasukan dan dikurangi pengeluaran pada periode terpilih.",
    sinonim: ["saldo kas", "kas akhir", "sisa uang", "uang kas"],
  },
  spp: {
    id: "spp",
    istilah: "SPP",
    penjelasan: "Sumbangan Pembinaan Pendidikan. Status pembayaran mengikuti tagihan dan tanggal jatuh tempo.",
    sinonim: ["pembayaran", "iuran", "uang sekolah", "tagihan", "lunas", "belum jatuh tempo"],
  },
  menunggak: {
    id: "menunggak",
    istilah: "Menunggak",
    penjelasan: "Tagihan belum lunas dan telah melewati batas pembayaran.",
    sinonim: ["tunggakan", "telat", "terlambat", "belum bayar", "jatuh tempo", "spp"],
  },
  "cakupan-data": {
    id: "cakupan-data",
    istilah: "Cakupan data",
    penjelasan: "Jumlah sekolah yang datanya tersedia dibandingkan dengan jumlah sekolah yang dipilih.",
    sinonim: ["kelengkapan", "subtotal", "belum melapor", "sebagian", "pelaporan"],
  },
  "rasio-siswa-guru": {
    id: "rasio-siswa-guru",
    istilah: "Rasio siswa per guru",
    penjelasan: "Jumlah siswa dibagi jumlah guru pada cakupan yang sama. Berbeda dari rata-rata isi satu rombel.",
    sinonim: ["rasio", "beban guru", "perbandingan guru", "isi rombel"],
  },
  "poin-persentase": {
    id: "poin-persentase",
    istilah: "Poin persentase",
    penjelasan: "Selisih langsung dua persentase. Dari 94% ke 86% berarti turun 8 poin persentase.",
    sinonim: ["pp", "persen", "penurunan kehadiran", "selisih persen"],
  },
  "data-simulasi": {
    id: "data-simulasi",
    istilah: "Data simulasi",
    penjelasan: "Contoh untuk mencoba fitur. Angka ini tidak menggambarkan sekolah yang sebenarnya.",
    sinonim: ["dummy", "contoh", "fiktif", "demo", "pratinjau"],
  },
});

export const DAFTAR_KAMUS = Object.freeze(Object.values(KAMUS_ISTILAH));

export const PANDUAN_PENGGUNAAN = Object.freeze([
  {
    id: "pilih-sekolah",
    pertanyaan: "Bagaimana memilih satu sekolah?",
    jawaban: "Buka Ubah filter. Pilih sekolah, tahun ajaran, dan bulan lalu tekan Terapkan. Periksa nama sekolah pada bagian atas.",
    langkah: [
      "Tekan tombol Ubah filter di kanan atas ringkasan.",
      "Pilih sekolah yang ingin ditinjau, lalu tentukan tahun ajaran dan bulan laporan.",
      "Pilih Terapkan. Gunakan Batal bila ingin menutup tanpa mengubah tampilan.",
    ],
    catatan: "Pilihan filter dipertahankan saat berpindah menu atau kembali dari rincian.",
    sinonim: ["unit", "cabang", "periode", "filter", "ganti sekolah", "saring"],
  },
  {
    id: "periksa-masalah",
    pertanyaan: "Bagaimana memeriksa masalah sekolah?",
    jawaban: "Pada bagian Perlu perhatian, pilih tindakan di samping temuan. Periksa nama sekolah dan periode, lalu gunakan Kembali untuk melanjutkan dari posisi semula.",
    langkah: [
      "Baca daftar prioritas di bagian Perlu perhatian pada halaman Dashboard.",
      "Pilih tombol tindakan di samping temuan (misalnya Lihat arus kas, Lihat kehadiran, atau Lihat SPP).",
      "Setelah selesai mengecek rincian, pilih Kembali untuk memulihkan filter, grafik, dan posisi gulir semula.",
    ],
    catatan: "Daftar peringatan yang sama juga tersedia lewat ikon Notifikasi di bilah atas.",
    sinonim: ["peringatan", "notifikasi", "defisit", "masalah", "tindakan", "kembali"],
  },
  {
    id: "lihat-spp",
    pertanyaan: "Di mana saya melihat tunggakan SPP?",
    jawaban: "Pilih Lihat SPP pada peringatan atau buka menu Keuangan lalu gulir ke bagian tagihan SPP. Periksa tanggal jatuh tempo dan cakupan data.",
    langkah: [
      "Dari peringatan SPP di Dashboard, pilih Lihat SPP untuk langsung diarahkan ke bagian tagihan SPP sekolah terkait.",
      "Atau buka menu Keuangan di sidebar lalu tinjau bagian Rincian tagihan SPP.",
      "Perhatikan pemisahan jumlah siswa dan nominal rupiah untuk status Lunas, Belum jatuh tempo, dan Menunggak.",
    ],
    catatan: "Pembayaran SPP yang lunas sudah termasuk di dalam pemasukan kas dan tidak dijumlahkan ulang.",
    sinonim: ["pembayaran", "tagihan", "terlambat", "menunggak", "spp", "tunggakan", "lunas"],
  },
  {
    id: "siswa-tetap",
    pertanyaan: "Mengapa jumlah siswa tetap saat bulan berganti?",
    jawaban: "Jumlah siswa, guru, dan rombel menggunakan data per tahun ajaran, sedangkan saldo kas, SPP, dan akademik mengikuti bulan laporan.",
    langkah: [
      "Buka Ubah filter di bagian atas halaman.",
      "Ganti Tahun ajaran (misalnya dari 2026/2027 ke 2025/2026) lalu tekan Terapkan.",
      "Bandingkan perubahan jumlah siswa tahunan pada Gambaran umum atau menu Siswa & guru.",
    ],
    sinonim: ["statistik", "murid", "siswa", "guru", "rombel", "tahun ajaran"],
  },
  {
    id: "ganti-grafik",
    pertanyaan: "Bagaimana mengganti grafik?",
    jawaban: "Buka pemilih indikator di sudut kanan panel grafik di bawah Gambaran umum. Pilih Arus kas, Jumlah siswa, Kehadiran, atau Status SPP.",
    langkah: [
      "Buka bagian grafik di bawah Gambaran umum pada halaman Dashboard.",
      "Pilih salah satu indikator: Arus kas, Jumlah siswa, Kehadiran, atau Status SPP.",
      "Gunakan tombol Lihat tabel di panel grafik jika ingin membaca angka dalam bentuk tabel.",
    ],
    catatan: "Pilihan grafik disimpan pada browser agar tetap nyaman saat dibuka kembali.",
    sinonim: ["tren", "diagram", "indikator", "kas", "kehadiran", "grafik", "tabel"],
  },
  {
    id: "grafik-kosong",
    pertanyaan: "Mengapa grafik kosong atau data baru sebagian?",
    jawaban: "Periksa filter sekolah dan periode yang aktif, lalu cek kelengkapan laporan. Jika muncul galat koneksi, pilih Coba lagi.",
    langkah: [
      "Periksa baris status cakupan data (misalnya Data 3 dari 4 sekolah).",
      "Buka Ubah filter untuk mencoba bulan atau tahun ajaran yang telah memiliki laporan.",
      "Bila muncul pesan gagal memuat, tekan Coba lagi atau pilih indikator lain yang datanya tersedia.",
    ],
    catatan: "Laporan yang belum masuk tidak pernah ditampilkan sebagai angka nol agar tidak menyesatkan.",
    sinonim: ["data hilang", "kosong", "gagal", "error", "belum ada data", "sebagian", "subtotal"],
  },
  {
    id: "simpan-pdf",
    pertanyaan: "Bagaimana cara menyimpan laporan PDF?",
    jawaban: "Pilih sekolah dan periode, buka menu Laporan, pilih jenis laporan, periksa pratinjau, lalu pilih Cetak / Simpan PDF dan Simpan sebagai PDF di dialog cetak.",
    langkah: [
      "Pilih sekolah dan periode laporan melalui Ubah filter.",
      "Buka menu Laporan, lalu pilih jenis laporan yang diperlukan (Ringkasan, Keuangan, Akademik, atau Siswa & Guru).",
      "Pilih Cetak / Simpan PDF. Pada dialog cetak browser, pilih Simpan sebagai PDF pada kertas A4.",
    ],
    catatan: "Cek kembali nama sekolah, periode, dan status simulasi pada pratinjau sebelum menyimpan.",
    sinonim: ["unduh", "cetak", "download", "pdf", "print", "unduh laporan", "laporan"],
  },
  {
    id: "unduh-excel",
    pertanyaan: "Bagaimana cara mengunduh laporan Excel?",
    jawaban: "Buka menu Laporan, periksa sekolah, periode, dan jenis laporan pada pratinjau, lalu pilih Unduh Excel (.xlsx).",
    langkah: [
      "Pastikan filter sekolah dan periode di bagian atas sudah sesuai.",
      "Buka menu Laporan dan pilih jenis laporan yang dibutuhkan.",
      "Tekan tombol Unduh Excel (.xlsx) untuk menyimpan berkas lembar kerja dengan angka numerik asli.",
    ],
    catatan: "Berkas yang diunduh berformat .xlsx asli sehingga angka dapat langsung diolah di Excel.",
    sinonim: ["unduh", "lembar kerja", "spreadsheet", "xlsx", "excel", "unduh laporan", "ekspor", "laporan"],
  },
  {
    id: "matikan-tooltip",
    pertanyaan: "Bagaimana mematikan penjelasan istilah?",
    jawaban: "Buka menu Pengaturan di bagian bawah sidebar lalu matikan sakelar Penjelasan istilah. Kamus istilah tetap tersedia di Pusat Bantuan.",
    langkah: [
      "Pilih menu Pengaturan pada sidebar kiri.",
      "Matikan sakelar Penjelasan istilah.",
      "Garis bawah titik-titik akan disembunyikan, namun peringatan dan status kelengkapan tetap tampil.",
    ],
    sinonim: ["tooltip", "info", "hover", "istilah", "garis bawah", "penjelasan"],
  },
  {
    id: "perbesar-tulisan",
    pertanyaan: "Bagaimana memperbesar tulisan?",
    jawaban: "Pilih menu Pengaturan lalu bagian Ukuran teks. Pilih Normal, Besar, atau Sangat besar.",
    langkah: [
      "Buka menu Pengaturan dari sidebar kiri.",
      "Pada bagian Ukuran teks, pilih Normal, Besar, atau Sangat besar.",
      "Perubahan ukuran berlaku langsung di seluruh halaman Yayasan dan disimpan di browser.",
    ],
    sinonim: ["font", "huruf", "aksesibilitas", "ukuran teks", "besar", "kecil"],
  },
]);

export const PANDUAN_MODE_DEMO = Object.freeze({
  id: "panduan-mode-demo",
  pertanyaan: "Bagaimana cara kerja mode demo & ganti peran di SIAKAD?",
  jawaban: "Selama mode demo aktif, Anda dapat berpindah antara 7 peran (Guru, Siswa, Orang tua, Operator, Kepala sekolah, Yayasan, Super admin) untuk mencoba alur sekolah fiktif.",
  langkah: [
    "Gunakan tombol Ganti akun demo di bagian bawah sidebar atau klik profil akun di kanan atas.",
    "Pada server MariaDB dengan dua mode Yayasan, perpindahan antara Data Asli dan Data Dummy tersedia di Pengaturan (bila tidak dikunci produksi).",
    "Gunakan data fiktif saja sampai autentikasi akun sekolah nyata dipasang.",
  ],
  catatan: "Pratinjau lokal hanya memakai data simulasi. Untuk berganti peran, buka aplikasi utama SIAKAD.",
  sinonim: ["demo", "simulasi", "ganti akun", "peran", "role", "dummy", "data asli"],
});

/**
 * Menormalkan teks pencarian: huruf kecil, spasi tunggal, tanpa tanda baca berlebih.
 */
export function normalisasiKataKunci(teks) {
  return String(teks || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Mencari panduan dan kamus istilah secara lokal.
 * Mengabaikan kapital & spasi berlebih, mendukung pencocokan judul, isi, langkah, dan sinonim.
 */
export function cariKontenBantuan(kataKunci, { sertakanDemo = false } = {}) {
  const daftarPanduan = sertakanDemo ? [...PANDUAN_PENGGUNAAN, PANDUAN_MODE_DEMO] : [...PANDUAN_PENGGUNAAN];
  const normal = normalisasiKataKunci(kataKunci);

  if (!normal) {
    return {
      kueri: "",
      panduan: daftarPanduan,
      kamus: [...DAFTAR_KAMUS],
      totalHasil: daftarPanduan.length + DAFTAR_KAMUS.length,
    };
  }

  const token = normal.split(" ").filter(Boolean);

  const hitungSkor = (bidangJudul, bidangIsi) => {
    const teksJudul = normalisasiKataKunci(bidangJudul.join(" "));
    const teksSemua = normalisasiKataKunci([...bidangJudul, ...bidangIsi].join(" "));
    if (!token.every((kata) => teksSemua.includes(kata))) return 0;

    let skor = 1;
    if (teksSemua.includes(normal)) skor += 2;
    if (teksJudul.includes(normal)) skor += 4;
    else if (token.every((kata) => teksJudul.includes(kata))) skor += 3;
    else if (token.some((kata) => teksJudul.includes(kata))) skor += 1;
    return skor;
  };

  const panduan = daftarPanduan
    .map((item) => ({
      item,
      skor: hitungSkor(
        [item.pertanyaan, ...(item.sinonim || [])],
        [item.jawaban, ...(item.langkah || []), item.catatan || ""],
      ),
    }))
    .filter((x) => x.skor > 0)
    .sort((a, b) => b.skor - a.skor)
    .map((x) => x.item);

  const kamus = DAFTAR_KAMUS.map((item) => ({
    item,
    skor: hitungSkor([item.istilah, ...(item.sinonim || [])], [item.penjelasan]),
  }))
    .filter((x) => x.skor > 0)
    .sort((a, b) => b.skor - a.skor)
    .map((x) => x.item);

  return {
    kueri: kataKunci.trim(),
    panduan,
    kamus,
    totalHasil: panduan.length + kamus.length,
  };
}
