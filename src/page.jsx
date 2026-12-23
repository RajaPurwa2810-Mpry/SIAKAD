// Komponen utama aplikasi SIAKAD untuk seluruh 7 peran simulasi.
// Khusus peran "Yayasan", tampilan didelegasikan ke komponen DashboardYayasan agar terpisah rapi.

import { useEffect, useRef, useState } from "react";
import {
  School as SchoolIcon,
  BookOpen,
  ClipboardList,
  Archive,
  Users,
  Plus,
  Search,
  LayoutGrid,
  List,
  Ellipsis,
  ChevronDown,
  ChevronLeft,
  Menu,
  X,
  ArrowLeftRight,
  GraduationCap,
  FileText,
  Check,
  ReceiptText,
  BookMarked,
  ChartColumn,
  NotebookPen,
  History,
  Info,
} from "lucide-react";
import { muat } from "./api.js";
import { Daftar, Tambah, Undang, Gabung } from "./Undangan.jsx";
import { roles, types, groupOf, members } from "./sekolah.js";
import { Cover } from "./Sampul.jsx";
import DashboardYayasan from "./yayasan/DashboardYayasan.jsx";

// =========================================================================
// Konstanta Navigasi, Ikon Menu, dan Fungsi Format Pembantu
// =========================================================================

const IKON_MENU = {
  "Kelas saya": BookOpen,
  "Tugas & ujian": ClipboardList,
  Penilaian: NotebookPen,
  "Arsip kelas": Archive,
  Nilai: BookMarked,
  Pembayaran: ReceiptText,
  "Data rombel": Users,
  Ringkasan: ChartColumn,
  "Log aktivitas": History,
};

const MENU_PER_PERAN = {
  Guru: ["Kelas saya", "Tugas & ujian", "Penilaian", "Arsip kelas"],
  Operator: ["Data rombel"],
  Siswa: ["Kelas saya", "Tugas & ujian", "Nilai"],
  "Orang tua": ["Nilai", "Pembayaran"],
  "Kepala sekolah": ["Ringkasan"],
  Yayasan: ["Ringkasan"],
  "Super admin": ["Ringkasan", "Log aktivitas"],
};

const NAMA_PER_PERAN = [
  "Dimas Pratama",
  "",
  "Wali",
  "Rina Lestari",
  "Budi Santoso",
  "Ayu Wijaya",
  "Admin TI",
];

/**
 * Mengecek apakah sebuah konten merupakan Tugas atau Ujian (membutuhkan jawaban siswa).
 */
function adalahTugasAtauUjian(konten) {
  return ["Tugas", "Ujian"].includes(konten.type);
}

/**
 * Memformat tanggal/waktu ISO ke tampilan singkat zona waktu Indonesia Barat (WIB).
 */
function formatWaktuWib(nilaiWaktu) {
  const hasil = new Date(nilaiWaktu).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
  return `${hasil} WIB`;
}

/**
 * Mengambil dua huruf inisial dari nama pengguna untuk avatar header.
 */
function ambilInisialNama(namaLengkap) {
  return namaLengkap
    .split(" ")
    .slice(0, 2)
    .map((kata) => kata[0])
    .join("");
}

/**
 * Menentukan label status pengiriman pada baris daftar tugas/ujian.
 */
function labelStatusKonten(konten, daftarJawaban, adalahGuru) {
  if (adalahGuru) {
    return `${daftarJawaban.length} jawaban`;
  }
  if (daftarJawaban.length > 0) {
    return "Terkirim";
  }
  if (konten.due && Date.parse(konten.due) <= Date.now()) {
    return "Ditutup";
  }
  return "Belum dikirim";
}

// =========================================================================
// Komponen Dialog Modal Native (<dialog>)
// =========================================================================

function Modal({ title, close, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  return (
    <dialog ref={dialogRef} aria-label={title} onCancel={close}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Tutup" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

// =========================================================================
// Komponen Utama Aplikasi SIAKAD
// =========================================================================

export default function App() {
  // State data server dan status komunikasi jaringan
  const [data, setData] = useState();
  const [busy, setBusy] = useState(false);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // State navigasi halaman, drawer mobile, dan modal aktif
  const [page, setPage] = useState("Kelas saya");
  const [modal, setModal] = useState("");
  const [drawer, setDrawer] = useState(false);

  // State filter daftar kelas dan tampilan kisi/daftar
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [list, setList] = useState(false);

  // State detail kelas, tab aktif, dan target aksi form
  const [mode, setMode] = useState("rombel");
  const [courseId, setCourse] = useState("");
  const [tab, setTab] = useState("Semua");
  const [target, setTarget] = useState("");
  const [workId, setWork] = useState("");
  const [kind, setKind] = useState("Materi");
  const [groupId, setGroup] = useState("");

  const role = data?.role ?? "Guru";
  const student = data?.student ?? "Nadia Utami";
  const adalahGuru = role === "Guru";
  const adalahSiswa = role === "Siswa";

  /**
   * Membuka modal tertentu (atau menutup modal bila dipanggil tanpa argumen).
   */
  function bukaModal(namaModal = "") {
    setError("");
    if (namaModal === "kelas") {
      setMode("rombel");
    }
    setModal(namaModal);
    setDrawer(false);
  }

  /**
   * Berpindah menu utama atau masuk ke halaman detail satu kelas.
   */
  function pindahHalaman(halamanTujuan, idKelas = "") {
    setPage(halamanTujuan);
    setQuery("");
    setFilter("");
    setCourse(idKelas);
    setTab("Semua");
    bukaModal();
  }

  /**
   * Mengirim permintaan baca/tulis ke endpoint /api/sekolah dan memperbarui tampilan.
   */
  async function kirimPermintaan(peranTujuan, siswaTujuan, form) {
    if (busy) return;

    setBusy(true);
    setError("");
    setToast("");

    try {
      const hasil = await muat({
        role: peranTujuan,
        student: siswaTujuan,
        revision: data?.revision,
        form,
      });

      setData(hasil);
      setOffset(hasil.serverTime - Date.now());
      bukaModal();

      if (!form) {
        pindahHalaman(MENU_PER_PERAN[hasil.role][0]);
        if (hasil.demo) {
          sessionStorage.setItem("profil", JSON.stringify([hasil.role, hasil.student]));
        }
      } else {
        if (["kelas", "arsip"].includes(String(form.action))) {
          pindahHalaman("Kelas saya");
        }
        if (form.action === "undang") {
          bukaModal("undang");
        }
        if (form.action === "gabung") {
          pindahHalaman("Kelas saya");
        }
        if (form.action !== "undang") {
          setToast(hasil.message);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Muat profil terakhir dari sessionStorage saat halaman pertama kali dibuka
  useEffect(() => {
    const [peranAwal, siswaAwal] = JSON.parse(
      sessionStorage.getItem("profil") || '["Guru","Nadia Utami"]',
    );
    void kirimPermintaan(peranAwal, siswaAwal);
  }, []);

  // Hilangkan notifikasi toast secara otomatis setelah 3,5 detik
  useEffect(() => {
    if (!toast) return;
    const idTimer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(idTimer);
  }, [toast]);

  // Tampilan awal saat data dari server masih dimuat atau gagal terhubung
  if (!data) {
    return (
      <main>
        <h2>SIAKAD</h2>
        {error ? (
          <>
            <p>{error}</p>
            <button className="primary" onClick={() => kirimPermintaan("Guru", student)}>
              Coba lagi
            </button>
          </>
        ) : (
          "Memuat kelas…"
        )}
      </main>
    );
  }

  // =========================================================================
  // Data Turunan untuk Tampilan Halaman Aktif
  // =========================================================================

  const { s, people, stats } = data;

  let namaTampil = NAMA_PER_PERAN[roles.indexOf(role)];
  if (adalahSiswa) {
    namaTampil = student;
  } else if (role === "Orang tua") {
    namaTampil = `Wali ${student}`;
  }

  const cariKelas = (id) => s.courses.find((item) => item.id === id);
  const namaRombelKelas = (kelasItem) => groupOf(s, kelasItem.group)?.name ?? "Kelas mandiri";
  const kirimAksi = (form) => kirimPermintaan(role, student, form);

  const kelasAktif = cariKelas(courseId);
  const kelasDipilih = cariKelas(target);
  const kontenAktif = s.works.find((item) => item.id === workId);
  const rombelDipilih = groupOf(s, groupId);

  const kataCariBersih = query.trim().toLowerCase();
  const kelasCocok = s.courses.filter((item) => {
    const cocokStatusArsip = item.archived === (page === "Arsip kelas");
    const cocokFilterRombel = !filter || filter === (item.group || "mandiri");
    const cocokKata = `${item.name} ${namaRombelKelas(item)}`
      .toLowerCase()
      .includes(kataCariBersih);
    return cocokStatusArsip && cocokFilterRombel && cocokKata;
  });

  const daftarKonten = s.works.filter((item) =>
    kelasAktif
      ? item.course === kelasAktif.id
      : adalahTugasAtauUjian(item) && !cariKelas(item.course).archived,
  );

  const daftarJawaban = s.answers.filter((item) =>
    s.works.some((w) => w.id === item.work && (page === "Nilai" || !cariKelas(w.course).archived)),
  );

  const daftarNilai =
    page === "Nilai" ? daftarJawaban.filter((item) => item.grade !== null) : daftarJawaban;

  const jawabanAktif = s.answers.find(
    (item) => item.work === workId && item.student === (adalahGuru ? target : student),
  );

  const halamanDaftarKelas = ["Kelas saya", "Arsip kelas"].includes(page);
  const judulHalamanAktif = kelasAktif?.name ?? page;

  const judulModalMap = {
    tambah: "Tambah siswa ke kelas",
    undang: "Undangan kelas",
    gabung: "Gabung kelas",
    profil: "Ganti akun demo",
    kelas: "Buat kelas",
    opsi: kelasDipilih?.name,
    posting: "Tambah konten",
    baca: kontenAktif?.title ?? "",
    nilai: "Penilaian",
    siswa: "Tambah siswa",
    rombel: "Buat rombel",
    info: "Panduan demo",
    arsip: kelasDipilih?.archived ? "Pulihkan kelas?" : "Arsipkan kelas?",
  };

  // =========================================================================
  // Handler Aksi Formulir dan Pembuka Modal
  // =========================================================================

  function tanganiSubmitForm(e) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      ...Object.fromEntries(formData),
      action: modal,
      groups: formData.getAll("groups"),
      target,
      group: groupId,
      course: kontenAktif?.course ?? courseId,
      work: workId,
      type: kind,
    };

    if (payload.due) {
      payload.due = new Date(`${payload.due}:00+07:00`).toISOString();
    }

    void kirimPermintaan(role, student, payload);
  }

  function bukaPenilaian(jawabanItem) {
    setWork(jawabanItem.work);
    setTarget(jawabanItem.student);
    bukaModal("nilai");
  }

  function bukaDetailKonten(kontenItem) {
    setWork(kontenItem.id);
    bukaModal("baca");
  }

  function bukaFormPosting() {
    setWork("");
    setKind("Materi");
    bukaModal("posting");
  }

  function bukaOpsiKelas(kelasItem) {
    setWork("");
    setTarget(kelasItem.id);
    bukaModal("opsi");
  }

  // =========================================================================
  // Helper Render Bagian Berulang
  // =========================================================================

  const tampilkanKosong = (teks) => <p className="empty">{teks}</p>;

  const tombolSimpan = (label) => (
    <button className="primary" type="submit" disabled={busy}>
      {busy ? "Menyimpan…" : label}
    </button>
  );

  const daftarOpsiRombel = s.groups.map((rombel) => (
    <option key={rombel.id} value={rombel.id}>
      {rombel.name}
    </option>
  ));

  function renderDaftarKonten(daftarItem) {
    if (daftarItem.length === 0) {
      return tampilkanKosong("Belum ada konten di bagian ini.");
    }

    return daftarItem.map((item) => {
      const jawabanKonten = s.answers.filter((a) => a.work === item.id);
      const kelasInduk = cariKelas(item.course);

      return (
        <button className="entry" key={item.id} onClick={() => bukaDetailKonten(item)}>
          <FileText />
          <div>
            <small>
              {item.type}
              {!kelasAktif && ` · ${kelasInduk.name} · ${namaRombelKelas(kelasInduk)}`}
            </small>
            <h3>{item.title}</h3>
            {item.due && <small>Batas {formatWaktuWib(item.due)}</small>}
          </div>
          {adalahTugasAtauUjian(item) && (
            <small className="end">{labelStatusKonten(item, jawabanKonten, adalahGuru)}</small>
          )}
        </button>
      );
    });
  }

  function renderDaftarSiswaRombel(idRombel) {
    const daftarSiswa = groupOf(s, idRombel).students;
    return (
      <section className="panel">
        {daftarSiswa.map((namaSiswa) => (
          <div className="entry" key={namaSiswa}>
            <GraduationCap />
            {namaSiswa}
          </div>
        ))}
        {daftarSiswa.length === 0 && tampilkanKosong("Belum ada siswa di rombel ini.")}
      </section>
    );
  }

  function pesanKelasKosong() {
    if (query || filter) {
      return "Kelas tidak ditemukan. Coba kata kunci atau rombel lain.";
    }
    if (page === "Arsip kelas") {
      return "Belum ada kelas yang diarsipkan.";
    }
    return "Belum ada kelas aktif untuk rombel ini.";
  }

  // =========================================================================
  // Render Utama Antarmuka
  // =========================================================================

  return (
    <>
      {role === "Yayasan" ? (
        <DashboardYayasan
          mode="integrasi"
          namaPengguna={namaTampil}
          peran={role}
          demo={data.demo}
          onGantiAkun={() => bukaModal("profil")}
          onBukaInfo={() => bukaModal("info")}
        />
      ) : (
        <>
          {/* Latar gelap saat drawer menu mobile terbuka */}
          {drawer && (
            <button
              className="shade"
              aria-label="Tutup menu"
              onClick={() => setDrawer(false)}
            />
          )}

          {/* Sidebar navigasi kiri */}
          <aside className={drawer ? "show" : ""}>
            <div className="brand">
              <img src="./favicon.svg" alt="" width="38" />
              SIAKAD
            </div>

            <small className="label">Menu utama</small>
            {MENU_PER_PERAN[role].map((namaMenu) => {
              const Ikon = IKON_MENU[namaMenu];
              return (
                <button
                  key={namaMenu}
                  aria-current={page === namaMenu ? "page" : undefined}
                  onClick={() => pindahHalaman(namaMenu)}
                >
                  <Ikon />
                  {namaMenu}
                </button>
              );
            })}

            <div className="bottom">
              <button onClick={() => bukaModal("info")}>
                <Info />
                Panduan demo
              </button>
              {data.demo && (
                <button onClick={() => bukaModal("profil")}>
                  <ArrowLeftRight />
                  Ganti akun demo
                </button>
              )}
            </div>
          </aside>

          {/* Header atas */}
          <header>
            <button className="mobile" aria-label="Buka menu" onClick={() => setDrawer(true)}>
              <Menu />
            </button>

            <span className="school">
              <SchoolIcon />
              SMK Nusantara
            </span>

            <button className="account" disabled={!data.demo} onClick={() => bukaModal("profil")}>
              <b>{ambilInisialNama(namaTampil)}</b>
              <span>
                {namaTampil}
                <small>{role}</small>
              </span>
              {data.demo && <ChevronDown />}
            </button>
          </header>

          {/* Area konten utama */}
          <main>
            {kelasAktif && (
              <button className="back" onClick={() => pindahHalaman(page)}>
                <ChevronLeft />
                {page}
              </button>
            )}

            <div className="row heading">
              <div>
                <h1>{judulHalamanAktif}</h1>
                <small>
                  {kelasAktif
                    ? namaRombelKelas(kelasAktif)
                    : role === "Orang tua"
                      ? student
                      : "Semester Ganjil 2026/2027"}
                </small>
              </div>

              {adalahSiswa && !kelasAktif && page === "Kelas saya" && (
                <button className="primary" onClick={() => bukaModal("gabung")}>
                  <Plus />
                  Gabung kelas
                </button>
              )}

              {adalahGuru && page === "Kelas saya" && (
                <button
                  className="primary"
                  onClick={kelasAktif ? bukaFormPosting : () => bukaModal("kelas")}
                >
                  <Plus />
                  {kelasAktif ? "Tambah konten" : "Buat kelas"}
                </button>
              )}

              {role === "Operator" && (
                <button className="primary" onClick={() => bukaModal("rombel")}>
                  <Plus />
                  Buat rombel
                </button>
              )}
            </div>

            {role === "Orang tua" && (
              <p className="hint">Akun wali ini hanya terhubung ke {student}.</p>
            )}

            {role === "Super admin" && page === "Ringkasan" && (
              <div className="panel system">
                <h3>Status sistem</h3>
                <p>
                  Versi 0.3.0 · MariaDB · {data.demo ? "Simulasi sekolah" : "Akun sekolah"} ·
                  Revisi data {data.revision}
                </p>
                <small>
                  Periksa kelas kosong, undangan aktif, dan riwayat perubahan melalui Log aktivitas.
                  Kode undangan tidak ditampilkan di sini.
                </small>
              </div>
            )}

            {!modal && error && <p role="alert">{error}</p>}

            {/* Halaman Daftar Kelas / Arsip Kelas */}
            {halamanDaftarKelas && !kelasAktif && (
              <>
                <div className="tools">
                  <label className="search">
                    <Search />
                    <input
                      type="search"
                      aria-label="Cari kelas"
                      placeholder="Cari kelas..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>

                  <select
                    aria-label="Filter rombel"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Semua rombel</option>
                    {daftarOpsiRombel}
                    {s.courses.some((item) => !item.group) && (
                      <option value="mandiri">Kelas mandiri</option>
                    )}
                  </select>

                  <div className="switch">
                    <button
                      aria-label="Tampilan kisi"
                      aria-pressed={!list}
                      onClick={() => setList(false)}
                    >
                      <LayoutGrid />
                    </button>
                    <button
                      aria-label="Tampilan daftar"
                      aria-pressed={list}
                      onClick={() => setList(true)}
                    >
                      <List />
                    </button>
                  </div>
                </div>

                <div className={list ? "stack" : "cards"}>
                  {kelasCocok.map((item) => {
                    const jumlahTugas = s.works.filter(
                      (w) => w.course === item.id && w.type === "Tugas",
                    ).length;
                    const jumlahUjian = s.works.filter(
                      (w) => w.course === item.id && w.type === "Ujian",
                    ).length;

                    return (
                      <article key={item.id}>
                        <button className="card" onClick={() => pindahHalaman(page, item.id)}>
                          <Cover art={item.art} />
                          <div className="subject">
                            <h3>{item.name}</h3>
                            <small>{namaRombelKelas(item)}</small>
                          </div>
                          <div className="meta">
                            {adalahGuru && (
                              <span>
                                <Users />
                                {members(s, item).length} siswa
                              </span>
                            )}
                            <span>
                              <NotebookPen />
                              {jumlahTugas} tugas
                            </span>
                            {adalahSiswa && (
                              <span>
                                <FileText />
                                {jumlahUjian} ujian
                              </span>
                            )}
                          </div>
                        </button>

                        {adalahGuru && (
                          <button
                            className="more"
                            aria-label={`Opsi ${item.name}`}
                            onClick={() => bukaOpsiKelas(item)}
                          >
                            <Ellipsis />
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>

                {kelasCocok.length === 0 && tampilkanKosong(pesanKelasKosong())}
              </>
            )}

            {/* Halaman Detail Satu Kelas */}
            {kelasAktif && (
              <>
                {adalahGuru && !kelasAktif.archived && tab !== "Siswa" && (
                  <button className="outline manage" onClick={() => setTab("Siswa")}>
                    <Users />
                    Kelola siswa &amp; undangan
                  </button>
                )}

                <div className="tabs">
                  {["Semua", ...types, ...(adalahGuru ? ["Siswa"] : [])].map((namaTab) => (
                    <button
                      key={namaTab}
                      aria-pressed={tab === namaTab}
                      onClick={() => setTab(namaTab)}
                    >
                      {namaTab}
                    </button>
                  ))}
                </div>

                {tab === "Siswa" ? (
                  <Daftar s={s} c={kelasAktif} open={bukaModal} />
                ) : (
                  <section className="panel">
                    {renderDaftarKonten(
                      daftarKonten.filter((w) => tab === "Semua" || w.type === tab),
                    )}
                  </section>
                )}
              </>
            )}

            {/* Halaman Tugas & Ujian */}
            {page === "Tugas & ujian" && (
              <section className="panel">{renderDaftarKonten(daftarKonten)}</section>
            )}

            {/* Halaman Penilaian (Guru) dan Nilai (Siswa / Orang tua) */}
            {["Penilaian", "Nilai"].includes(page) && (
              <section className="panel">
                {daftarNilai.map((item) => {
                  const kontenTerkait = s.works.find((w) => w.id === item.work);
                  return (
                    <div className="entry" key={item.work + item.student}>
                      <div>
                        <small>
                          {cariKelas(kontenTerkait.course).name} · {kontenTerkait.type}
                        </small>
                        <h3>
                          {adalahGuru ? `${item.student} — ` : ""}
                          {kontenTerkait.title}
                        </h3>
                        {item.note && <p>{item.note}</p>}
                      </div>

                      <strong className="end">
                        {item.grade === null ? "Belum dinilai" : `${item.grade}/100`}
                      </strong>

                      {adalahGuru && (
                        <button className="outline" onClick={() => bukaPenilaian(item)}>
                          {item.grade === null ? "Nilai" : "Ubah"}
                        </button>
                      )}
                    </div>
                  );
                })}

                {daftarNilai.length === 0 &&
                  tampilkanKosong(`Belum ada ${adalahGuru ? "jawaban." : "nilai."}`)}
              </section>
            )}

            {/* Halaman Riwayat Pembayaran (Orang tua) */}
            {page === "Pembayaran" && (
              <section className="panel">
                {s.payments
                  .slice()
                  .reverse()
                  .map((bayar) => (
                    <div className="entry" key={bayar.title}>
                      <div>
                        <h3>{bayar.title}</h3>
                        <small>Lunas · {bayar.date}</small>
                      </div>
                      <strong className="end">Rp{bayar.amount.toLocaleString("id-ID")}</strong>
                    </div>
                  ))}
                {s.payments.length === 0 && tampilkanKosong("Belum ada riwayat pembayaran.")}
              </section>
            )}

            {/* Halaman Data Rombel (Operator) */}
            {page === "Data rombel" && (
              <>
                {s.groups.map((rombel) => (
                  <details key={rombel.id}>
                    <summary>
                      {rombel.name} · {rombel.students.length} siswa
                    </summary>
                    <button
                      className="outline"
                      onClick={() => {
                        setGroup(rombel.id);
                        bukaModal("siswa");
                      }}
                    >
                      <Plus />
                      Tambah siswa
                    </button>
                    {renderDaftarSiswaRombel(rombel.id)}
                  </details>
                ))}
              </>
            )}

            {/* Halaman Ringkasan (Kepala sekolah & Super admin) */}
            {page === "Ringkasan" && (
              <section className="panel">
                {Object.entries(stats).map(([label, nilai]) => (
                  <div className="entry" key={label}>
                    {label}
                    <strong className="end">{nilai}</strong>
                  </div>
                ))}
              </section>
            )}

            {/* Halaman Log Aktivitas (Super admin) */}
            {page === "Log aktivitas" && (
              <section className="panel">
                {s.logs.map((log, indeks) => (
                  <div className="entry" key={indeks}>
                    <History />
                    <div>
                      {log.action}
                      <small>
                        {log.role} · {formatWaktuWib(log.time)}
                      </small>
                    </div>
                  </div>
                ))}
                {s.logs.length === 0 &&
                  tampilkanKosong("Aktivitas akan muncul setelah ada perubahan.")}
              </section>
            )}
          </main>

          {/* Notifikasi singkat di bagian bawah layar */}
          {toast && (
            <div className="toast" role="status">
              <Check />
              {toast}
            </div>
          )}
        </>
      )}

      {/* Dialog Modal Bersama (dipakai lintas peran, termasuk tombol ganti akun dari Dashboard Yayasan) */}
      {modal && (
        <Modal title={judulModalMap[modal]} close={() => bukaModal()}>
          {modal === "gabung" && adalahSiswa && <Gabung send={kirimAksi} busy={busy} />}

          {modal === "tambah" && kelasAktif && adalahGuru && (
            <Tambah s={s} c={kelasAktif} send={kirimAksi} busy={busy} />
          )}

          {modal === "undang" && kelasAktif && adalahGuru && (
            <Undang c={kelasAktif} send={kirimAksi} busy={busy} offset={offset} />
          )}

          {modal === "profil" && data.demo && (
            <>
              <p>Coba peran lain di sekolah simulasi. Gunakan data fiktif saja.</p>

              {adalahSiswa && (
                <label>
                  Siswa yang ditampilkan
                  <select
                    value={student}
                    onChange={(e) => kirimPermintaan(role, e.target.value)}
                  >
                    {people.map((siswaItem) => (
                      <option key={siswaItem.name} value={siswaItem.name}>
                        {siswaItem.name} · {siswaItem.group}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {roles.map((namaPeran) => (
                <button
                  className="entry"
                  key={namaPeran}
                  disabled={busy}
                  onClick={() => kirimPermintaan(namaPeran, student)}
                >
                  {namaPeran}
                  {namaPeran === role && <Check className="end" />}
                </button>
              ))}
            </>
          )}

          {modal === "info" && (
            <>
              <p>Data sekolah ini fiktif. Setiap perubahan tersimpan di MariaDB lokal.</p>
              <ol>
                <li>Di akun Guru, pilih Buat kelas. Pilih rombel atau buat kelas mandiri.</li>
                <li>
                  Buka kelas, lalu pilih Tambah konten untuk membagikan materi, kisi-kisi, tugas,
                  atau ujian.
                </li>
                <li>
                  Di tab Siswa, tambahkan anggota langsung atau buat Kode &amp; QR. Ganti akun ke
                  Siswa, pilih Gabung kelas lalu masukkan kode sebelum waktu habis.
                </li>
                <li>Kirim jawaban, lalu kembali ke Guru dan buka Penilaian.</li>
                <li>
                  Akun Orang tua mengikuti relasi wali di database. Pemilihan profil siswa tidak
                  mengubah hubungan wali.
                </li>
              </ol>
              <p>
                Operator mengelola rombel. Kepala sekolah dan Yayasan melihat ringkasan. Super admin
                dapat melihat log aktivitas.
              </p>
            </>
          )}

          {modal === "opsi" && (
            <>
              <p>{namaRombelKelas(kelasDipilih)}</p>
              <button className="entry" onClick={() => pindahHalaman(page, target)}>
                <BookOpen />
                Buka kelas
              </button>
              <button className="entry" onClick={() => bukaModal("arsip")}>
                <Archive />
                {kelasDipilih.archived ? "Pulihkan" : "Arsipkan"} kelas
              </button>
            </>
          )}

          {modal === "arsip" && (
            <>
              <p>
                {kelasDipilih.name} · {namaRombelKelas(kelasDipilih)}
              </p>
              <p>
                {kelasDipilih.archived
                  ? "Siswa bisa mengakses kelas ini lagi."
                  : "Kelas akan disembunyikan dari siswa. Konten dan nilai tetap tersimpan."}
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => kirimPermintaan(role, student, { action: "arsip", course: target })}
              >
                {kelasDipilih.archived ? "Pulihkan" : "Arsipkan"}
              </button>
            </>
          )}

          {modal === "kelas" && (
            <form onSubmit={tanganiSubmitForm}>
              <label>
                Nama kelas
                <input
                  required
                  name="name"
                  maxLength={60}
                  placeholder="Contoh: Pemrograman Mobile"
                />
              </label>

              <label>
                Keanggotaan
                <select name="mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="rombel">Otomatis dari rombel</option>
                  <option value="mandiri">Mandiri · undang siswa sendiri</option>
                </select>
              </label>

              {mode === "rombel" ? (
                <fieldset>
                  <legend>Pilih rombel</legend>
                  <small>Setiap rombel mendapat kelas terpisah. Siswa otomatis tergabung.</small>
                  {s.groups.map((rombel) => (
                    <label className="choice" key={rombel.id}>
                      <input type="checkbox" name="groups" value={rombel.id} />
                      {rombel.name}
                      <small className="end">{rombel.students.length} siswa</small>
                    </label>
                  ))}
                </fieldset>
              ) : (
                <small>
                  Kelas dimulai tanpa siswa. Buka tab Siswa untuk menambah anggota atau membagikan
                  kode dan QR.
                </small>
              )}

              {tombolSimpan("Buat kelas")}
            </form>
          )}

          {["rombel", "siswa"].includes(modal) && (
            <form onSubmit={tanganiSubmitForm}>
              <label>
                {modal === "siswa" ? `Nama siswa fiktif di ${rombelDipilih.name}` : "Nama rombel"}
                <input name="name" required maxLength={modal === "siswa" ? 50 : 35} />
              </label>
              {tombolSimpan("Simpan")}
            </form>
          )}

          {modal === "posting" && (
            <form onSubmit={tanganiSubmitForm}>
              <label>
                Jenis konten
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {types.map((jenisKonten) => (
                    <option key={jenisKonten}>{jenisKonten}</option>
                  ))}
                </select>
              </label>

              <label>
                Judul
                <input name="title" required maxLength={80} />
              </label>

              <label>
                {["Ujian", "Tugas"].includes(kind) ? "Soal atau instruksi" : "Isi"}
                <textarea required name="body" maxLength={5000} />
              </label>

              {["Ujian", "Tugas"].includes(kind) && (
                <label>
                  Batas waktu (WIB, opsional)
                  <input type="datetime-local" name="due" />
                </label>
              )}

              {tombolSimpan("Terbitkan")}
            </form>
          )}

          {modal === "baca" && kontenAktif && (
            <>
              <small>
                {cariKelas(kontenAktif.course).name} · {kontenAktif.type}
              </small>
              <p>{kontenAktif.body}</p>
              {kontenAktif.due && <small>Batas {formatWaktuWib(kontenAktif.due)}</small>}

              {/* Daftar jawaban siswa yang terlihat oleh Guru */}
              {adalahTugasAtauUjian(kontenAktif) && adalahGuru && (
                <>
                  <h3>Jawaban siswa</h3>
                  {!s.answers.some((a) => a.work === kontenAktif.id) && <p>Belum ada jawaban.</p>}
                  {s.answers
                    .filter((a) => a.work === kontenAktif.id)
                    .map((a) => (
                      <button
                        disabled={cariKelas(kontenAktif.course).archived}
                        className="entry"
                        key={a.student}
                        onClick={() => bukaPenilaian(a)}
                      >
                        {a.student}
                        <strong className="end">{a.grade ?? "Beri nilai"}</strong>
                      </button>
                    ))}
                </>
              )}

              {/* Status jawaban atau formulir pengumpulan untuk Siswa */}
              {adalahTugasAtauUjian(kontenAktif) &&
                adalahSiswa &&
                (jawabanAktif ? (
                  <>
                    <h3>Jawaban terkirim</h3>
                    <p>{jawabanAktif.answer}</p>
                    <strong>
                      {jawabanAktif.grade === null
                        ? "Menunggu penilaian"
                        : `Nilai ${jawabanAktif.grade}/100`}
                    </strong>
                    <p>{jawabanAktif.note}</p>
                  </>
                ) : kontenAktif.due && Date.parse(kontenAktif.due) <= Date.now() ? (
                  <p>Batas waktu sudah lewat.</p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void kirimPermintaan(role, student, {
                        action: "jawab",
                        course: kontenAktif.course,
                        work: kontenAktif.id,
                        answer: new FormData(e.currentTarget).get("answer"),
                      });
                    }}
                  >
                    <label>
                      Jawabanmu
                      <textarea name="answer" maxLength={5000} required />
                    </label>
                    <small>Jawaban hanya bisa dikirim sekali.</small>
                    {tombolSimpan("Kirim jawaban")}
                  </form>
                ))}
            </>
          )}

          {modal === "nilai" && jawabanAktif && kontenAktif && (
            <form onSubmit={tanganiSubmitForm}>
              <strong>
                {target} · {kontenAktif.title}
              </strong>
              <p>{kontenAktif.body}</p>
              <div>
                Jawaban siswa
                <p>{jawabanAktif.answer}</p>
              </div>
              <label>
                Nilai (0–100)
                <input
                  name="grade"
                  type="number"
                  required
                  min="0"
                  max="100"
                  defaultValue={jawabanAktif.grade ?? ""}
                />
              </label>
              <label>
                Catatan (opsional)
                <textarea name="note" maxLength={500} defaultValue={jawabanAktif.note} />
              </label>
              {tombolSimpan("Simpan nilai")}
            </form>
          )}

          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </>
  );
}
