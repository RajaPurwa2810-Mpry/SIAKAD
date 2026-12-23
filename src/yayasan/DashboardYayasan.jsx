// Komponen root modul Dashboard Yayasan.
// Dipakai ulang di 2 jalur sekaligus:
// 1. Terintegrasi saat role === "Yayasan" di aplikasi SIAKAD utama.
// 2. Berdiri sendiri di pratinjau lokal (npm run preview:yayasan).

import { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  GraduationCap,
  Users,
  Wallet,
  FileSpreadsheet,
  Bell,
  HelpCircle,
  Menu,
  X,
  ArrowLeft,
  ArrowLeftRight,
  Type,
  ChevronDown,
  Info,
} from "lucide-react";
import {
  ambilPilihanYayasan,
  ambilRingkasanYayasan,
  ambilDetailSekolahYayasan,
} from "./api.js";
import { bacaPreferensiTampilan, simpanPreferensiTampilan } from "./format.js";
import {
  DialogAksesibel,
  FilterPeriode,
  StatusDataBanner,
  PanelPerhatian,
} from "./KomponenUmum.jsx";
import { HalamanDashboard } from "./HalamanDashboard.jsx";
import {
  HalamanDataSekolah,
  HalamanAkademik,
  HalamanSiswaGuru,
  HalamanKeuangan,
  HalamanLaporan,
} from "./HalamanMenu.jsx";

const MENU_NAV = [
  { id: "dashboard", label: "Dashboard", ikon: LayoutDashboard },
  { id: "sekolah", label: "Data Sekolah", ikon: Building2 },
  { id: "akademik", label: "Akademik", ikon: GraduationCap },
  { id: "siswa-guru", label: "Siswa & Guru", ikon: Users },
  { id: "keuangan", label: "Keuangan", ikon: Wallet },
  { id: "laporan", label: "Laporan", ikon: FileSpreadsheet },
];

export default function DashboardYayasan({
  mode = "integrasi",
  namaPengguna = "Ayu Wijaya",
  peran = "Yayasan",
  demo = true,
  onGantiAkun,
  onBukaInfo,
}) {
  const prefAwal = bacaPreferensiTampilan();
  const [menu, setMenu] = useState("dashboard");
  const [drawerBuka, setDrawerBuka] = useState(false);
  const [modeTampilan, setModeTampilan] = useState(prefAwal.modeTampilan);
  const [skalaTeks, setSkalaTeks] = useState(prefAwal.skalaTeks);

  const [pilihan, setPilihan] = useState(null);
  const [filter, setFilter] = useState({ sekolah: "semua", tahunAjaran: "2026/2027", bulan: "2026-12" });
  const [pesanPenyesuaian, setPesanPenyesuaian] = useState("");

  const [data, setData] = useState(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  // State detail sekolah & riwayat kembali
  const [detailSekolahId, setDetailSekolahId] = useState("");
  const [detailSekolah, setDetailSekolah] = useState(null);
  const [sedangMuatDetail, setSedangMuatDetail] = useState(false);
  const [galatDetail, setGalatDetail] = useState("");
  const [fokusBagian, setFokusBagian] = useState("");
  const [riwayatKembali, setRiwayatKembali] = useState(null);

  // Dialog header
  const [dialogAktif, setDialogAktif] = useState(""); // "notifikasi" | "bantuan" | ""

  // Guard untuk membatalkan / mengabaikan respons request lama jika filter diganti cepat
  const seqRingkasanRef = useRef(0);
  const seqDetailRef = useRef(0);
  const reloadTokenRef = useRef(0);
  const [pemicuUlang, setPemicuUlang] = useState(0);

  // Simpan hanya preferensi tampilan non-sensitif
  useEffect(() => {
    simpanPreferensiTampilan({ modeTampilan, skalaTeks });
  }, [modeTampilan, skalaTeks]);

  // Tutup drawer dengan Escape
  useEffect(() => {
    if (!drawerBuka) return;
    const onKey = (e) => {
      if (e.key === "Escape") setDrawerBuka(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerBuka]);

  // Muat pilihan awal (sekolah, tahun ajaran, bulan)
  useEffect(() => {
    const ac = new AbortController();
    setSedangMemuat(true);
    setGalat("");
    ambilPilihanYayasan(ac.signal)
      .then((res) => {
        setPilihan(res);
        setFilter(res.pilihanAwal);
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        setGalat(e.message || "Gagal mengambil daftar filter Yayasan.");
        setSedangMemuat(false);
      });
    return () => ac.abort();
  }, [pemicuUlang]);

  // Muat data ringkasan setiap kali filter berubah
  useEffect(() => {
    if (!pilihan) return;
    const ac = new AbortController();
    const seq = ++seqRingkasanRef.current;
    setSedangMemuat(true);
    setGalat("");

    ambilRingkasanYayasan(filter, ac.signal)
      .then((res) => {
        if (seq !== seqRingkasanRef.current) return;
        setData(res);
        setSedangMemuat(false);
      })
      .catch((e) => {
        if (e.name === "AbortError" || seq !== seqRingkasanRef.current) return;
        setGalat(e.message || "Gagal memuat data Yayasan.");
        setSedangMemuat(false);
      });

    return () => ac.abort();
  }, [pilihan, filter.sekolah, filter.tahunAjaran, filter.bulan, pemicuUlang]);

  // Muat detail sekolah saat dibuka
  useEffect(() => {
    if (!pilihan || !detailSekolahId) {
      setDetailSekolah(null);
      setGalatDetail("");
      return;
    }
    const ac = new AbortController();
    const seq = ++seqDetailRef.current;
    setSedangMuatDetail(true);
    setGalatDetail("");
    // Kosongkan detail lama agar tidak menampilkan data sekolah sebelumnya di bawah nama sekolah baru
    setDetailSekolah(null);

    ambilDetailSekolahYayasan(detailSekolahId, filter, ac.signal)
      .then((res) => {
        if (seq !== seqDetailRef.current) return;
        setDetailSekolah(res);
        setSedangMuatDetail(false);
      })
      .catch((e) => {
        if (e.name === "AbortError" || seq !== seqDetailRef.current) return;
        setGalatDetail(e.message || "Gagal memuat detail sekolah.");
        setSedangMuatDetail(false);
      });

    return () => ac.abort();
  }, [pilihan, detailSekolahId, filter.tahunAjaran, filter.bulan, pemicuUlang]);

  const ubahFilter = useCallback(
    (perubahan) => {
      setPesanPenyesuaian("");
      setFilter((lama) => {
        const baru = { ...lama, ...perubahan };
        if (perubahan.tahunAjaran && pilihan?.bulanPerTahun) {
          const daftarBulanBaru = pilihan.bulanPerTahun[perubahan.tahunAjaran] || [];
          const masihValid = daftarBulanBaru.some((b) => b.kode === baru.bulan);
          if (!masihValid && daftarBulanBaru.length) {
            // Cari bulan kalender yang sama (mis. -12) jika ada, kalau tidak pilih bulan terakhir yang valid
            const mmLama = String(lama.bulan || "").split("-")[1];
            const padanan = daftarBulanBaru.find((b) => b.kode.endsWith(`-${mmLama}`)) || daftarBulanBaru.at(-1);
            baru.bulan = padanan.kode;
            setPesanPenyesuaian(
              `Bulan sebelumnya tidak tersedia pada tahun ajaran ${perubahan.tahunAjaran}, sehingga otomatis disesuaikan ke ${padanan.label}.`,
            );
          }
        }
        return baru;
      });
    },
    [pilihan],
  );

  const aturUlangFilter = useCallback(() => {
    if (!pilihan) return;
    setPesanPenyesuaian("");
    setFilter(pilihan.pilihanAwal);
  }, [pilihan]);

  const cobaLagi = useCallback(() => {
    reloadTokenRef.current += 1;
    setPemicuUlang((n) => n + 1);
  }, []);

  const pindahMenu = useCallback((tujuan) => {
    setMenu(tujuan);
    setDrawerBuka(false);
    setFokusBagian("");
    if (tujuan !== "sekolah") setDetailSekolahId("");
    setRiwayatKembali(null);
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const bukaDariPeringatan = useCallback(
    (item) => {
      setDialogAktif("");
      setRiwayatKembali({
        menuAsal: menu,
        filterAsal: { ...filter },
        detailAsal: detailSekolahId,
        scrollY: window.scrollY || 0,
        labelAsal: MENU_NAV.find((m) => m.id === menu)?.label || "Dashboard",
      });
      if (item.tujuanMenu === "sekolah") {
        setMenu("sekolah");
        setDetailSekolahId(item.tujuanSekolah);
      } else {
        setMenu(item.tujuanMenu);
        setDetailSekolahId("");
        setFilter((f) => ({ ...f, sekolah: item.tujuanSekolah }));
        setFokusBagian(item.fokusBagian || "");
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    [menu, filter, detailSekolahId],
  );

  const lihatDetailSekolahDariTabel = useCallback(
    (idSekolah) => {
      setRiwayatKembali({
        menuAsal: menu,
        filterAsal: { ...filter },
        detailAsal: detailSekolahId,
        scrollY: window.scrollY || 0,
        labelAsal: MENU_NAV.find((m) => m.id === menu)?.label || "Dashboard",
      });
      setMenu("sekolah");
      setDetailSekolahId(idSekolah);
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    [menu, filter, detailSekolahId],
  );

  const kembaliKeSebelumnya = useCallback(() => {
    if (!riwayatKembali) return;
    const r = riwayatKembali;
    setRiwayatKembali(null);
    setMenu(r.menuAsal);
    setFilter(r.filterAsal);
    setDetailSekolahId(r.detailAsal || "");
    setFokusBagian("");
    setTimeout(() => {
      window.scrollTo({ top: r.scrollY || 0, behavior: "auto" });
    }, 40);
  }, [riwayatKembali]);

  const inisial = namaPengguna
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0] || "")
    .join("")
    .toUpperCase();

  const jumlahPeringatan = data?.peringatan?.length || 0;
  // Cegah tampilan data sekolah lama di bawah nama sekolah baru saat sedang memuat filter baru
  const filterCocok =
    data &&
    data.filter.sekolah === filter.sekolah &&
    data.filter.tahunAjaran === filter.tahunAjaran &&
    data.filter.bulan === filter.bulan;
  const dataAmanDitampilkan = filterCocok ? data : null;

  return (
    <div className="yayasan" data-skala={skalaTeks}>
      {/* Backdrop drawer mobile */}
      {drawerBuka && (
        <button
          type="button"
          className="y-tirai y-tanpa-cetak"
          aria-label="Tutup menu navigasi"
          onClick={() => setDrawerBuka(false)}
        />
      )}

      {/* Sidebar kiri desktop / drawer HP */}
      <aside className={`y-sidebar y-tanpa-cetak ${drawerBuka ? "buka" : ""}`} aria-label="Navigasi Yayasan">
        <div className="y-merek">
          <img src="./favicon.svg" alt="" width="36" height="36" />
          <div>
            <strong>SIAKAD</strong>
            <small>{pilihan?.yayasan || "Yayasan Nusantara"}</small>
          </div>
          <button
            type="button"
            className="y-btn-ikon y-tutup-drawer"
            aria-label="Tutup menu"
            onClick={() => setDrawerBuka(false)}
          >
            <X />
          </button>
        </div>

        <nav className="y-nav">
          <span className="y-nav-judul">Menu Yayasan</span>
          {MENU_NAV.map((item) => {
            const Ikon = item.ikon;
            const aktif = menu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="y-nav-tombol"
                aria-current={aktif ? "page" : undefined}
                onClick={() => pindahMenu(item.id)}
              >
                <Ikon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="y-sidebar-bawah">
          {mode === "integrasi" && onBukaInfo && (
            <button type="button" className="y-nav-tombol" onClick={onBukaInfo}>
              <Info size={19} />
              <span>Panduan demo</span>
            </button>
          )}
          {mode === "integrasi" && demo && onGantiAkun ? (
            <button type="button" className="y-nav-tombol" onClick={onGantiAkun}>
              <ArrowLeftRight size={19} />
              <span>Ganti akun demo</span>
            </button>
          ) : (
            <div className="y-mode-info">
              <strong>Pratinjau lokal Yayasan</strong>
              <small>Data simulasi · Tanpa database</small>
            </div>
          )}
        </div>
      </aside>

      {/* Area kanan: 1 header tunggal + konten */}
      <div className="y-kanan-bungkus">
        <header className="y-header y-tanpa-cetak">
          <div className="y-header-kiri">
            <button
              type="button"
              className="y-btn-ikon y-buka-drawer"
              aria-label="Buka menu navigasi"
              onClick={() => setDrawerBuka(true)}
            >
              <Menu />
            </button>
            <div className="y-header-konteks">
              <strong>{pilihan?.yayasan || "Yayasan Nusantara"}</strong>
              <span className="y-badge y-badge-biru">Data simulasi</span>
            </div>
          </div>

          <div className="y-header-kanan">
            {/* Akses ukuran tulisan */}
            <div className="y-skala-kontrol" role="group" aria-label="Ukuran tulisan">
              <Type size={16} aria-hidden="true" />
              {[
                ["normal", "Normal"],
                ["besar", "Besar"],
                ["sangat-besar", "Sangat besar"],
              ].map(([kode, label]) => (
                <button
                  key={kode}
                  type="button"
                  aria-pressed={skalaTeks === kode}
                  title={`Ukuran tulisan ${label}`}
                  onClick={() => setSkalaTeks(kode)}
                >
                  {kode === "normal" ? "A" : kode === "besar" ? "A+" : "A++"}
                  <span className="y-sr-only"> {label}</span>
                </button>
              ))}
            </div>

            {/* Notifikasi peringatan */}
            <button
              type="button"
              className="y-btn-header"
              aria-label={`Notifikasi peringatan (${jumlahPeringatan} temuan)`}
              onClick={() => setDialogAktif("notifikasi")}
            >
              <Bell size={19} />
              <span className="y-label-desktop">Notifikasi</span>
              {jumlahPeringatan > 0 && <span className="y-hitung-notif">{jumlahPeringatan}</span>}
            </button>

            {/* Bantuan istilah */}
            <button
              type="button"
              className="y-btn-header"
              aria-label="Bantuan istilah dan rumus"
              onClick={() => setDialogAktif("bantuan")}
            >
              <HelpCircle size={19} />
              <span className="y-label-desktop">Bantuan</span>
            </button>

            {/* Profil pengguna Yayasan sesuai alur aplikasi */}
            {mode === "integrasi" && demo && onGantiAkun ? (
              <button
                type="button"
                className="y-profil-tombol"
                onClick={onGantiAkun}
                title="Ganti akun demo SIAKAD"
              >
                <span className="y-avatar">{inisial}</span>
                <span className="y-profil-teks">
                  <strong>{namaPengguna}</strong>
                  <small>{peran}</small>
                </span>
                <ChevronDown size={16} />
              </button>
            ) : (
              <div className="y-profil-tombol y-profil-statis" aria-label={`Profil ${namaPengguna}, ${peran}`}>
                <span className="y-avatar">{inisial}</span>
                <span className="y-profil-teks">
                  <strong>{namaPengguna}</strong>
                  <small>{peran}</small>
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="y-main" id="konten-yayasan">
          {/* Bar kembali bila masuk dari tombol peringatan / tabel */}
          {riwayatKembali && (
            <div className="y-bar-kembali y-tanpa-cetak">
              <button type="button" className="y-btn-kembali" onClick={kembaliKeSebelumnya}>
                <ArrowLeft size={18} />
                Kembali ke {riwayatKembali.labelAsal} (
                {riwayatKembali.filterAsal.sekolah === "semua"
                  ? "Semua sekolah"
                  : pilihan?.sekolah.find((s) => s.id === riwayatKembali.filterAsal.sekolah)?.nama ||
                    riwayatKembali.filterAsal.sekolah}
                )
              </button>
            </div>
          )}

          {/* Filter global persisten (pada Dashboard diletakkan tepat di bawah judul sesuai urutan C.1 -> C.2) */}
          {(menu !== "dashboard" || !dataAmanDitampilkan) && (
            <div className="y-tanpa-cetak">
              <FilterPeriode
                pilihan={pilihan}
                filter={filter}
                onUbahFilter={ubahFilter}
                onAturUlang={aturUlangFilter}
                pesanPenyesuaian={pesanPenyesuaian}
                tampilkanSekolah={!(menu === "sekolah" && Boolean(detailSekolahId))}
                sedangMemuat={sedangMemuat}
              />
            </div>
          )}

          <div className="y-tanpa-cetak">
            <StatusDataBanner
              data={dataAmanDitampilkan}
              galat={galat}
              sedangMemuat={sedangMemuat}
              onCobaLagi={cobaLagi}
            />
          </div>

          {!dataAmanDitampilkan && sedangMemuat && !galat && (
            <section className="y-seksi" role="status" aria-live="polite">
              <p className="y-kosong">Memuat laporan Yayasan untuk periode terpilih…</p>
            </section>
          )}

          {dataAmanDitampilkan && (
            <>
              {menu === "dashboard" && (
                <HalamanDashboard
                  data={dataAmanDitampilkan}
                  daftarSekolah={pilihan?.sekolah || []}
                  modeTampilan={modeTampilan}
                  onUbahModeTampilan={setModeTampilan}
                  onBukaMenu={pindahMenu}
                  onPilihAksiPeringatan={bukaDariPeringatan}
                  onBukaNotifikasi={() => setDialogAktif("notifikasi")}
                  onLihatSekolah={lihatDetailSekolahDariTabel}
                  onPilihSekolahDariGrafik={(id) => ubahFilter({ sekolah: id })}
                  filterElemen={
                    <div className="y-tanpa-cetak">
                      <FilterPeriode
                        pilihan={pilihan}
                        filter={filter}
                        onUbahFilter={ubahFilter}
                        onAturUlang={aturUlangFilter}
                        pesanPenyesuaian={pesanPenyesuaian}
                        tampilkanSekolah
                        sedangMemuat={sedangMemuat}
                      />
                    </div>
                  }
                />
              )}

              {menu === "sekolah" && (
                <HalamanDataSekolah
                  data={dataAmanDitampilkan}
                  detailSekolah={detailSekolah}
                  sedangMuatDetail={sedangMuatDetail}
                  galatDetail={galatDetail}
                  onBukaDetail={(id) => setDetailSekolahId(id)}
                  onTutupDetail={() => {
                    if (riwayatKembali) kembaliKeSebelumnya();
                    else setDetailSekolahId("");
                  }}
                  onPilihAksiPeringatan={bukaDariPeringatan}
                />
              )}

              {menu === "akademik" && <HalamanAkademik data={dataAmanDitampilkan} />}

              {menu === "siswa-guru" && (
                <HalamanSiswaGuru data={dataAmanDitampilkan} daftarSekolah={pilihan?.sekolah || []} />
              )}

              {menu === "keuangan" && <HalamanKeuangan data={dataAmanDitampilkan} fokusBagian={fokusBagian} />}

              {menu === "laporan" && <HalamanLaporan data={dataAmanDitampilkan} filter={filter} />}
            </>
          )}
        </main>
      </div>

      {/* Dialog Notifikasi (menggunakan sumber peringatan yang sama persis) */}
      <DialogAksesibel
        terbuka={dialogAktif === "notifikasi"}
        judul={`Notifikasi peringatan (${jumlahPeringatan})`}
        onTutup={() => setDialogAktif("")}
        lebar="lebar"
      >
        <PanelPerhatian
          judul="Daftar lengkap peringatan periode aktif"
          subjudul={`Cakupan: ${data?.filter.namaCakupan || ""} · ${data?.filter.labelBulan || ""}`}
          peringatan={data?.peringatan || []}
          statusData={data?.statusData || "lengkap"}
          batas={0}
          onPilihAksi={bukaDariPeringatan}
        />
      </DialogAksesibel>

      {/* Dialog Bantuan istilah & rumus */}
      <DialogAksesibel
        terbuka={dialogAktif === "bantuan"}
        judul="Bantuan istilah & rumus Dashboard Yayasan"
        onTutup={() => setDialogAktif("")}
        lebar="lebar"
      >
        <dl className="y-glosarium">
          <div>
            <dt>Rombel (Rombongan Belajar)</dt>
            <dd>
              Kelompok kelas resmi siswa yang dikelola operator (contoh: XI PPLG 1). Berbeda dengan ruang mata
              pelajaran yang dibuat guru.
            </dd>
          </div>
          <div>
            <dt>Saldo awal &amp; Saldo kas akhir</dt>
            <dd>
              Saldo awal adalah uang kas pada awal bulan laporan. Saldo akhir = Saldo awal + Pemasukan − Pengeluaran.
              Saldo akhir satu bulan menjadi saldo awal bulan berikutnya.
            </dd>
          </div>
          <div>
            <dt>Surplus vs Defisit</dt>
            <dd>
              <strong>Surplus</strong> berarti pemasukan bulan tersebut lebih besar dari pengeluaran.{" "}
              <strong>Defisit</strong> berarti pengeluaran bulan tersebut melebihi pemasukan. Defisit satu bulan tidak
              otomatis berarti saldo kas habis jika saldo awal masih besar.
            </dd>
          </div>
          <div>
            <dt>Tunggakan SPP vs Belum jatuh tempo</dt>
            <dd>
              <strong>Menunggak</strong> adalah tagihan SPP siswa yang sudah melewati batas bayar.{" "}
              <strong>Belum jatuh tempo</strong> adalah tagihan bulan berjalan yang belum melewati tenggat. Dalam
              simulasi, satu siswa memiliki satu tagihan utuh per bulan tanpa cicilan, dan SPP yang lunas sudah
              termasuk di dalam pemasukan kas.
            </dd>
          </div>
          <div>
            <dt>Persen (%) vs Poin persentase (pp)</dt>
            <dd>
              Pertumbuhan siswa memakai <strong>persen (%)</strong> relatif terhadap tahun lalu (mis. naik 5,3%).
              Perubahan tingkat kehadiran memakai <strong>poin persentase</strong> agar tidak rancu (mis. dari 94% ke
              86% berarti turun 8 poin persentase).
            </dd>
          </div>
          <div>
            <dt>Rasio siswa/guru vs Rata-rata isi rombel</dt>
            <dd>
              Rasio siswa per guru = total siswa ÷ total guru. Rata-rata isi rombel = total siswa ÷ jumlah rombel.
            </dd>
          </div>
          <div>
            <dt>Rumus gabungan yayasan (berbobot)</dt>
            <dd>
              Kehadiran = total hadir ÷ total kesempatan hadir. Pengumpulan = total jawaban masuk ÷ total tugas wajib.
              Proporsi dinilai = total jawaban dinilai ÷ total jawaban masuk. Rata-rata nilai = total skor ÷ total
              jawaban dinilai. Jika penyebut 0, tampil &ldquo;Belum ada data&rdquo;.
            </dd>
          </div>
          <div>
            <dt>Ambang peringatan simulasi</dt>
            <dd>{pilihan?.aturanPeringatan?.catatan}</dd>
          </div>
        </dl>
      </DialogAksesibel>
    </div>
  );
}
