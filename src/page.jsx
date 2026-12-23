import { muat } from "./api.js";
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
import { Daftar, Tambah, Undang, Gabung } from "./Undangan.jsx";
import { roles, types, groupOf, members } from "./sekolah.js";
import { Cover } from "./Sampul.jsx";
import DashboardYayasan from "./yayasan/DashboardYayasan.jsx";
const icons = {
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
const menus = {
  Guru: ["Kelas saya", "Tugas & ujian", "Penilaian", "Arsip kelas"],
  Operator: ["Data rombel"],
  Siswa: ["Kelas saya", "Tugas & ujian", "Nilai"],
  "Orang tua": ["Nilai", "Pembayaran"],
  "Kepala sekolah": ["Ringkasan"],
  Yayasan: ["Ringkasan"],
  "Super admin": ["Ringkasan", "Log aktivitas"],
};
const names = ["Dimas Pratama", "", "Wali", "Rina Lestari", "Budi Santoso", "Ayu Wijaya", "Admin TI"];
const isTask = (w) => ["Tugas", "Ujian"].includes(w.type);
const date = (v) =>
  new Date(v).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }) + " WIB";
function Modal({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close}>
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
export default function App() {
  const [mode, setMode] = useState("rombel");
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState(),
    [busy, setBusy] = useState(false);
  const [page, setPage] = useState("Kelas saya"),
    [modal, setModal] = useState(""),
    [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [list, setList] = useState(false);
  const [courseId, setCourse] = useState(""),
    [tab, setTab] = useState("Semua"),
    [target, setTarget] = useState("");
  const [workId, setWork] = useState(""),
    [kind, setKind] = useState("Materi"),
    [groupId, setGroup] = useState("");
  const [error, setError] = useState(""),
    [toast, setToast] = useState("");
  const role = data?.role ?? "Guru",
    student = data?.student ?? "Nadia Utami";
  const teacher = role === "Guru",
    pupil = role === "Siswa";
  function open(name = "") {
    setError("");
    if (name === "kelas") setMode("rombel");
    setModal(name);
    setDrawer(false);
  }
  function nav(p, id = "") {
    setPage(p);
    setQuery("");
    setFilter("");
    setCourse(id);
    setTab("Semua");
    open();
  }
  async function request(r, person, form) {
    if (busy) return;
    setBusy(true);
    setError("");
    setToast("");
    try {
      const result = await muat({ role: r, student: person, revision: data?.revision, form });
      setData(result);
      setOffset(result.serverTime - Date.now());
      open();
      if (!form) {
        nav(menus[result.role][0]);
        if (result.demo) sessionStorage.setItem("profil", JSON.stringify([result.role, result.student]));
      } else {
        if (["kelas", "arsip"].includes(String(form.action))) nav("Kelas saya");
        if (form.action === "undang") open("undang");
        if (form.action === "gabung") nav("Kelas saya");
        if (form.action !== "undang") setToast(result.message);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const [r, n] = JSON.parse(sessionStorage.getItem("profil") || '["Guru","Nadia Utami"]');
    void request(r, n);
  }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  if (!data)
    return (
      <main>
        <h2>SIAKAD</h2>
        {error ? (
          <>
            <p>{error}</p>
            <button className="primary" onClick={() => request("Guru", student)}>
              Coba lagi
            </button>
          </>
        ) : (
          "Memuat kelas…"
        )}
      </main>
    );
  const { s, people, stats } = data;
  const name = pupil ? student : role === "Orang tua" ? "Wali " + student : names[roles.indexOf(role)];
  const current = s.courses.find((c) => c.id === courseId);
  const course = (id) => s.courses.find((c) => c.id === id);
  const work = s.works.find((w) => w.id === workId);
  const group = groupOf(s, groupId);
  const groupName = (c) => groupOf(s, c.group)?.name ?? "Kelas mandiri";
  const send = (form) => request(role, student, form);
  const matching = s.courses.filter(
    (c) =>
      c.archived === (page === "Arsip kelas") &&
      (!filter || filter === (c.group || "mandiri")) &&
      (c.name + " " + groupName(c)).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const jobs = s.works.filter((w) =>
    current ? w.course === current.id : isTask(w) && !course(w.course).archived,
  );
  const answers = s.answers.filter((a) =>
    s.works.some((w) => w.id === a.work && (page === "Nilai" || !course(w.course).archived)),
  );
  const grades = page === "Nilai" ? answers.filter((a) => a.grade !== null) : answers;
  function submit(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const form = {
      ...Object.fromEntries(fd),
      action: modal,
      groups: fd.getAll("groups"),
      target,
      group: groupId,
      course: work?.course ?? courseId,
      work: workId,
      type: kind,
    };
    if (form.due) form.due = new Date(form.due + ":00+07:00").toISOString();
    void request(role, student, form);
  }
  function grade(a) {
    setWork(a.work);
    setTarget(a.student);
    open("nilai");
  }
  function task(w) {
    setWork(w.id);
    open("baca");
  }
  function post() {
    setWork("");
    setKind("Materi");
    open("posting");
  }
  function options(c) {
    setWork("");
    setTarget(c.id);
    open("opsi");
  }
  const selected = course(target);
  const answer = s.answers.find((a) => a.work === workId && a.student === (teacher ? target : student));
  const empty = (text) => <p className="empty">{text}</p>;
  const titles = {
    tambah: "Tambah siswa ke kelas",
    undang: "Undangan kelas",
    gabung: "Gabung kelas",
    profil: "Ganti akun demo",
    kelas: "Buat kelas",
    opsi: selected?.name,
    posting: "Tambah konten",
    baca: work?.title ?? "",
    nilai: "Penilaian",
    siswa: "Tambah siswa",
    rombel: "Buat rombel",
    info: "Panduan demo",
    arsip: selected?.archived ? "Pulihkan kelas?" : "Arsipkan kelas?",
  };
  const activePage = current?.name ?? page;
  const roomPage = ["Kelas saya", "Arsip kelas"].includes(page);
  const groupList = s.groups.map((g) => (
    <option key={g.id} value={g.id}>
      {g.name}
    </option>
  ));
  const button = (label) => (
    <button className="primary" type="submit" disabled={busy}>
      {busy ? "Menyimpan…" : label}
    </button>
  );
  function rows(items) {
    return items.length
      ? items.map((w) => {
          const sent = s.answers.filter((a) => a.work === w.id);
          return (
            <button className="entry" key={w.id} onClick={() => task(w)}>
              <FileText />
              <div>
                <small>
                  {w.type} {!current && " · " + course(w.course).name + " · " + groupName(course(w.course))}
                </small>
                <h3>{w.title}</h3>
                {w.due && <small>Batas {date(w.due)}</small>}
              </div>
              {isTask(w) && (
                <small className="end">
                  {teacher
                    ? sent.length + " jawaban"
                    : sent.length
                      ? "Terkirim"
                      : w.due && Date.parse(w.due) <= Date.now()
                        ? "Ditutup"
                        : "Belum dikirim"}
                </small>
              )}
            </button>
          );
        })
      : empty("Belum ada konten di bagian ini.");
  }
  const students = (id) => (
    <section className="panel">
      {groupOf(s, id).students.map((n) => (
        <div className="entry" key={n}>
          <GraduationCap />
          {n}
        </div>
      ))}
      {!groupOf(s, id).students.length && empty("Belum ada siswa di rombel ini.")}
    </section>
  );
  return (
    <>
      {role === "Yayasan" ? (
        <DashboardYayasan
          mode="integrasi"
          namaPengguna={name}
          peran={role}
          demo={data.demo}
          onGantiAkun={() => open("profil")}
          onBukaInfo={() => open("info")}
        />
      ) : (
        <>
      {drawer && <button className="shade" aria-label="Tutup menu" onClick={() => setDrawer(false)} />}
      <aside className={drawer ? "show" : ""}>
        <div className="brand">
          <img src="./favicon.svg" alt="" width="38" />
          SIAKAD
        </div>
        <small className="label">Menu utama</small>
        {menus[role].map((p) => {
          const Icon = icons[p];
          return (
            <button key={p} aria-current={page === p ? "page" : undefined} onClick={() => nav(p)}>
              <Icon />
              {p}
            </button>
          );
        })}
        <div className="bottom">
          <button onClick={() => open("info")}>
            <Info />
            Panduan demo
          </button>
          {data.demo && (
            <button onClick={() => open("profil")}>
              <ArrowLeftRight />
              Ganti akun demo
            </button>
          )}
        </div>
      </aside>
      <header>
        <button className="mobile" aria-label="Buka menu" onClick={() => setDrawer(true)}>
          <Menu />
        </button>
        <span className="school">
          <SchoolIcon />
          SMK Nusantara
        </span>
        <button className="account" disabled={!data.demo} onClick={() => open("profil")}>
          <b>
            {name
              .split(" ")
              .slice(0, 2)
              .map((n) => n[0])
              .join("")}
          </b>
          <span>
            {name}
            <small>{role}</small>
          </span>
          {data.demo && <ChevronDown />}
        </button>
      </header>
      <main>
        {current && (
          <button className="back" onClick={() => nav(page)}>
            <ChevronLeft />
            {page}
          </button>
        )}
        <div className="row heading">
          <div>
            <h1>{activePage}</h1>
            <small>
              {current ? groupName(current) : role === "Orang tua" ? student : "Semester Ganjil 2026/2027"}
            </small>
          </div>
          {pupil && !current && page === "Kelas saya" && (
            <button className="primary" onClick={() => open("gabung")}>
              <Plus />
              Gabung kelas
            </button>
          )}
          {teacher && page === "Kelas saya" && (
            <button className="primary" onClick={current ? post : () => open("kelas")}>
              <Plus />
              {current ? "Tambah konten" : "Buat kelas"}
            </button>
          )}
          {role === "Operator" && (
            <button className="primary" onClick={() => open("rombel")}>
              <Plus />
              Buat rombel
            </button>
          )}
        </div>
        {role === "Orang tua" && <p className="hint">Akun wali ini hanya terhubung ke {student}.</p>}
        {role === "Super admin" && page === "Ringkasan" && (
          <div className="panel system">
            <h3>Status sistem</h3>
            <p>
              Versi 0.3.0 · MariaDB · {data.demo ? "Simulasi sekolah" : "Akun sekolah"} · Revisi data {data.revision}
            </p>
            <small>
              Periksa kelas kosong, undangan aktif, dan riwayat perubahan melalui Log aktivitas. Kode undangan
              tidak ditampilkan di sini.
            </small>
          </div>
        )}
        {!modal && error && <p role="alert">{error}</p>}
        {roomPage && !current && (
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
              <select aria-label="Filter rombel" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">Semua rombel</option>
                {groupList}
                {s.courses.some((c) => !c.group) && <option value="mandiri">Kelas mandiri</option>}
              </select>
              <div className="switch">
                <button aria-label="Tampilan kisi" aria-pressed={!list} onClick={() => setList(false)}>
                  <LayoutGrid />
                </button>
                <button aria-label="Tampilan daftar" aria-pressed={list} onClick={() => setList(true)}>
                  <List />
                </button>
              </div>
            </div>
            <div className={list ? "stack" : "cards"}>
              {matching.map((c) => (
                <article key={c.id}>
                  <button className="card" onClick={() => nav(page, c.id)}>
                    <Cover art={c.art} />
                    <div className="subject">
                      <h3>{c.name}</h3>
                      <small>{groupName(c)}</small>
                    </div>
                    <div className="meta">
                      {teacher && (
                        <span>
                          <Users />
                          {members(s, c).length} siswa
                        </span>
                      )}
                      <span>
                        <NotebookPen />
                        {s.works.filter((w) => w.course === c.id && w.type === "Tugas").length} tugas
                      </span>
                      {pupil && (
                        <span>
                          <FileText />
                          {s.works.filter((w) => w.course === c.id && w.type === "Ujian").length} ujian
                        </span>
                      )}
                    </div>
                  </button>
                  {teacher && (
                    <button className="more" aria-label={"Opsi " + c.name} onClick={() => options(c)}>
                      <Ellipsis />
                    </button>
                  )}
                </article>
              ))}
            </div>
            {!matching.length &&
              empty(
                query || filter
                  ? "Kelas tidak ditemukan. Coba kata kunci atau rombel lain."
                  : page === "Arsip kelas"
                    ? "Belum ada kelas yang diarsipkan."
                    : "Belum ada kelas aktif untuk rombel ini.",
              )}
          </>
        )}
        {current && (
          <>
            {teacher && !current.archived && tab !== "Siswa" && (
              <button className="outline manage" onClick={() => setTab("Siswa")}>
                <Users />
                Kelola siswa &amp; undangan
              </button>
            )}
            <div className="tabs">
              {["Semua", ...types, ...(teacher ? ["Siswa"] : [])].map((t) => (
                <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                  {t}
                </button>
              ))}
            </div>
            {tab === "Siswa" ? (
              <Daftar s={s} c={current} open={open} />
            ) : (
              <section className="panel">
                {rows(jobs.filter((w) => tab === "Semua" || w.type === tab))}
              </section>
            )}
          </>
        )}
        {page === "Tugas & ujian" && <section className="panel">{rows(jobs)}</section>}
        {["Penilaian", "Nilai"].includes(page) && (
          <section className="panel">
            {grades.map((a) => {
              const w = s.works.find((w) => w.id === a.work);
              return (
                <div className="entry" key={a.work + a.student}>
                  <div>
                    <small>
                      {course(w.course).name} · {w.type}
                    </small>
                    <h3>
                      {teacher ? a.student + " — " : ""}
                      {w.title}
                    </h3>
                    {a.note && <p>{a.note}</p>}
                  </div>
                  <strong className="end">{a.grade === null ? "Belum dinilai" : a.grade + "/100"}</strong>
                  {teacher && (
                    <button className="outline" onClick={() => grade(a)}>
                      {a.grade === null ? "Nilai" : "Ubah"}
                    </button>
                  )}
                </div>
              );
            })}
            {!grades.length && empty("Belum ada " + (teacher ? "jawaban." : "nilai."))}
          </section>
        )}
        {page === "Pembayaran" && (
          <section className="panel">
            {s.payments
              .slice()
              .reverse()
              .map((p) => (
                <div className="entry" key={p.title}>
                  <div>
                    <h3>{p.title}</h3>
                    <small>Lunas · {p.date}</small>
                  </div>
                  <strong className="end">Rp{p.amount.toLocaleString("id-ID")}</strong>
                </div>
              ))}
            {!s.payments.length && empty("Belum ada riwayat pembayaran.")}
          </section>
        )}
        {page === "Data rombel" && (
          <>
            {s.groups.map((g) => (
              <details key={g.id}>
                <summary>
                  {g.name} · {g.students.length} siswa
                </summary>
                <button
                  className="outline"
                  onClick={() => {
                    setGroup(g.id);
                    open("siswa");
                  }}
                >
                  <Plus />
                  Tambah siswa
                </button>
                {students(g.id)}
              </details>
            ))}
          </>
        )}
        {page === "Ringkasan" && (
          <section className="panel">
            {Object.entries(stats).map(([k, v]) => (
              <div className="entry" key={k}>
                {k}
                <strong className="end">{v}</strong>
              </div>
            ))}
          </section>
        )}
        {page === "Log aktivitas" && (
          <section className="panel">
            {s.logs.map((l, i) => (
              <div className="entry" key={i}>
                <History />
                <div>
                  {l.action}
                  <small>
                    {l.role} · {date(l.time)}
                  </small>
                </div>
              </div>
            ))}
            {!s.logs.length && empty("Aktivitas akan muncul setelah ada perubahan.")}
          </section>
        )}
      </main>
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
        </div>
      )}
        </>
      )}
      {modal && (
        <Modal title={titles[modal]} close={() => open()}>
          {modal === "gabung" && pupil && <Gabung send={send} busy={busy} />}
          {modal === "tambah" && current && teacher && <Tambah s={s} c={current} send={send} busy={busy} />}
          {modal === "undang" && current && teacher && (
            <Undang c={current} send={send} busy={busy} offset={offset} />
          )}
          {modal === "profil" && data.demo && (
            <>
              <p>Coba peran lain di sekolah simulasi. Gunakan data fiktif saja.</p>
              {pupil && (
                <label>
                  Siswa yang ditampilkan
                  <select value={student} onChange={(e) => request(role, e.target.value)}>
                    {people.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} · {p.group}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {roles.map((r) => (
                <button className="entry" key={r} disabled={busy} onClick={() => request(r, student)}>
                  {r}
                  {r === role && <Check className="end" />}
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
                  Buka kelas, lalu pilih Tambah konten untuk membagikan materi, kisi-kisi, tugas, atau ujian.
                </li>
                <li>
                  Di tab Siswa, tambahkan anggota langsung atau buat Kode &amp; QR. Ganti akun ke Siswa, pilih
                  Gabung kelas lalu masukkan kode sebelum waktu habis.
                </li>
                <li>Kirim jawaban, lalu kembali ke Guru dan buka Penilaian.</li>
                <li>
                  Akun Orang tua mengikuti relasi wali di database. Pemilihan profil siswa tidak mengubah
                  hubungan wali.
                </li>
              </ol>
              <p>
                Operator mengelola rombel. Kepala sekolah dan Yayasan melihat ringkasan. Super admin dapat
                melihat log aktivitas.
              </p>
            </>
          )}
          {modal === "opsi" && (
            <>
              <p>{groupName(selected)}</p>
              <button className="entry" onClick={() => nav(page, target)}>
                <BookOpen />
                Buka kelas
              </button>
              <button className="entry" onClick={() => open("arsip")}>
                <Archive />
                {selected.archived ? "Pulihkan" : "Arsipkan"} kelas
              </button>
            </>
          )}
          {modal === "arsip" && (
            <>
              <p>
                {selected.name} · {groupName(selected)}
              </p>
              <p>
                {selected.archived
                  ? "Siswa bisa mengakses kelas ini lagi."
                  : "Kelas akan disembunyikan dari siswa. Konten dan nilai tetap tersimpan."}
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => request(role, student, { action: "arsip", course: target })}
              >
                {selected.archived ? "Pulihkan" : "Arsipkan"}
              </button>
            </>
          )}
          {modal === "kelas" && (
            <form onSubmit={submit}>
              <label>
                Nama kelas
                <input required name="name" maxLength={60} placeholder="Contoh: Pemrograman Mobile" />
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
                  {s.groups.map((g) => (
                    <label className="choice" key={g.id}>
                      <input type="checkbox" name="groups" value={g.id} />
                      {g.name}
                      <small className="end">{g.students.length} siswa</small>
                    </label>
                  ))}
                </fieldset>
              ) : (
                <small>
                  Kelas dimulai tanpa siswa. Buka tab Siswa untuk menambah anggota atau membagikan kode dan
                  QR.
                </small>
              )}
              {button("Buat kelas")}
            </form>
          )}
          {["rombel", "siswa"].includes(modal) && (
            <form onSubmit={submit}>
              <label>
                {modal === "siswa" ? "Nama siswa fiktif di " + group.name : "Nama rombel"}
                <input name="name" required maxLength={modal === "siswa" ? 50 : 35} />
              </label>
              {button("Simpan")}
            </form>
          )}
          {modal === "posting" && (
            <form onSubmit={submit}>
              <label>
                Jenis konten
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {types.map((t) => (
                    <option key={t}>{t}</option>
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
              {button("Terbitkan")}
            </form>
          )}
          {modal === "baca" && work && (
            <>
              <small>
                {course(work.course).name} · {work.type}
              </small>
              <p>{work.body}</p>
              {work.due && <small>Batas {date(work.due)}</small>}
              {isTask(work) && teacher && (
                <>
                  <h3>Jawaban siswa</h3>
                  {!s.answers.some((a) => a.work === work.id) && <p>Belum ada jawaban.</p>}
                  {s.answers
                    .filter((a) => a.work === work.id)
                    .map((a) => (
                      <button
                        disabled={course(work.course).archived}
                        className="entry"
                        key={a.student}
                        onClick={() => grade(a)}
                      >
                        {a.student}
                        <strong className="end">{a.grade ?? "Beri nilai"}</strong>
                      </button>
                    ))}
                </>
              )}
              {isTask(work) &&
                pupil &&
                (answer ? (
                  <>
                    <h3>Jawaban terkirim</h3>
                    <p>{answer.answer}</p>
                    <strong>
                      {answer.grade === null ? "Menunggu penilaian" : "Nilai " + answer.grade + "/100"}
                    </strong>
                    <p>{answer.note}</p>
                  </>
                ) : work.due && Date.parse(work.due) <= Date.now() ? (
                  <p>Batas waktu sudah lewat.</p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void request(role, student, {
                        action: "jawab",
                        course: work.course,
                        work: work.id,
                        answer: new FormData(e.currentTarget).get("answer"),
                      });
                    }}
                  >
                    <label>
                      Jawabanmu
                      <textarea name="answer" maxLength={5000} required />
                    </label>
                    <small>Jawaban hanya bisa dikirim sekali.</small>
                    {button("Kirim jawaban")}
                  </form>
                ))}
            </>
          )}
          {modal === "nilai" && answer && work && (
            <form onSubmit={submit}>
              <strong>
                {target} · {work.title}
              </strong>
              <p>{work.body}</p>
              <div>
                Jawaban siswa<p>{answer.answer}</p>
              </div>
              <label>
                Nilai (0–100)
                <input
                  name="grade"
                  type="number"
                  required
                  min="0"
                  max="100"
                  defaultValue={answer.grade ?? ""}
                />
              </label>
              <label>
                Catatan (opsional)
                <textarea name="note" maxLength={500} defaultValue={answer.note} />
              </label>
              {button("Simpan nilai")}
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </Modal>
      )}
    </>
  );
}
