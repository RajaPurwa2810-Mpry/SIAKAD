// Komponen root modul Dashboard Yayasan.
// Dipakai ulang di 2 jalur sekaligus:
// 1. Terintegrasi saat role === "Yayasan" pada aplikasi SIAKAD utama.
// 2. Berdiri sendiri pada mode pratinjau lokal (npm run preview:yayasan).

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
  Database,
  RotateCcw,
} from "lucide-react";
import {
  ambilPilihanYayasan,
  ambilRingkasanYayasan,
  ambilDetailSekolahYayasan,
  ubahModeYayasanApi,
  resetDataDummyYayasanApi,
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

const MENU_NAVIGASI = [
  { id: "dashboard", label: "Dashboard", ikon: LayoutDashboard },
  { id: "sekolah", label: "Data Sekolah", ikon: Building2 },
  { id: "akademik", label: "Akademik", ikon: GraduationCap },
  { id: "siswa-guru", label: "Siswa & Guru", ikon: Users },
  { id: "keuangan", label: "Keuangan", ikon: Wallet },
  { id: "laporan", label: "Laporan", ikon: FileSpreadsheet },
];

const OPSI_SKALA_TEKS = [
  { kode: "normal", simbol: "A", label: "Normal" },
  { kode: "besar", simbol: "A+", label: "Besar" },
  { kode: "sangat-besar", simbol: "A++", label: "Sangat besar" },
];

/**
 * Mengambil maksimal dua huruf inisial dari nama pengguna untuk avatar.
 */
function ambilInisial(namaPengguna) {
  return namaPengguna
    .split(" ")
    .slice(0, 2)
    .map((kata) => kata[0] || "")
    .join("")
    .toUpperCase();
}

export default function DashboardYayasan({
  mode = "integrasi",
  namaPengguna = "Ayu Wijaya",
  peran = "Yayasan",
  demo = true,
  onGantiAkun,
  onBukaInfo,
}) {
  // Preferensi tampilan non-sensitif (ukuran huruf & kepadatan dashboard)
  const prefAwal = bacaPreferensiTampilan();
  const [menu, setMenu] = useState("dashboard");
  const [drawerBuka, setDrawerBuka] = useState(false);
  const [modeTampilan, setModeTampilan] = useState(prefAwal.modeTampilan);
  const [skalaTeks, setSkalaTeks] = useState(prefAwal.skalaTeks);

  // State pilihan filter dan filter aktif
  const [pilihan, setPilihan] = useState(null);
  const [filter, setFilter] = useState({
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });
  const [pesanPenyesuaian, setPesanPenyesuaian] = useState("");

  // State data ringkasan utama
  const [data, setData] = useState(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  // State halaman detail sekolah dan tombol kembali cepat
  const [detailSekolahId, setDetailSekolahId] = useState("");
  const [detailSekolah, setDetailSekolah] = useState(null);
  const [sedangMuatDetail, setSedangMuatDetail] = useState(false);
  const [galatDetail, setGalatDetail] = useState("");
  const [fokusBagian, setFokusBagian] = useState("");
  const [riwayatKembali, setRiwayatKembali] = useState(null);

  // State dialog header ("notifikasi" | "bantuan" | "") dan pergantian mode MariaDB
  const [dialogAktif, setDialogAktif] = useState("");
  const [sedangGantiMode, setSedangGantiMode] = useState(false);
  const [pesanMode, setPesanMode] = useState("");

  // Nomor urut request untuk mencegah respons lama menimpa respons terbaru saat filter berubah cepat
  const seqRingkasanRef = useRef(0);
  const seqDetailRef = useRef(0);
  const [pemicuUlang, setPemicuUlang] = useState(0);

  // Simpan preferensi tampilan setiap kali pengguna mengubah ukuran teks atau mode ringkas/lengkap
  useEffect(() => {
    simpanPreferensiTampilan({ modeTampilan, skalaTeks });
  }, [modeTampilan, skalaTeks]);

  // Tutup drawer mobile saat pengguna menekan tombol Escape
  useEffect(() => {
    if (!drawerBuka) return;
    const tanganiEscape = (e) => {
      if (e.key === "Escape") setDrawerBuka(false);
    };
    document.addEventListener("keydown", tanganiEscape);
    return () => document.removeEventListener("keydown", tanganiEscape);
  }, [drawerBuka]);

  // Hilangkan notifikasi pergantian mode secara otomatis setelah 4,5 detik
  useEffect(() => {
    if (!pesanMode) return;
    const idTimer = setTimeout(() => setPesanMode(""), 4500);
    return () => clearTimeout(idTimer);
  }, [pesanMode]);

  // 1. Muat daftar pilihan filter awal dari server
  useEffect(() => {
    const pengontrol = new AbortController();
    setSedangMemuat(true);
    setGalat("");

    ambilPilihanYayasan(pengontrol.signal)
      .then((hasil) => {
        setPilihan(hasil);
        setFilter(hasil.pilihanAwal);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setGalat(err.message || "Gagal mengambil daftar filter Yayasan.");
        setSedangMemuat(false);
      });

    return () => pengontrol.abort();
  }, [pemicuUlang]);

  // 2. Muat data ringkasan setiap kali filter berubah
  useEffect(() => {
    if (!pilihan) return;

    const pengontrol = new AbortController();
    const nomorUrut = ++seqRingkasanRef.current;
    setSedangMemuat(true);
    setGalat("");

    ambilRingkasanYayasan(filter, pengontrol.signal)
      .then((hasil) => {
        if (nomorUrut !== seqRingkasanRef.current) return;
        setData(hasil);
        setSedangMemuat(false);
      })
      .catch((err) => {
        if (err.name === "AbortError" || nomorUrut !== seqRingkasanRef.current) return;
        setGalat(err.message || "Gagal memuat data Yayasan.");
        setSedangMemuat(false);
      });

    return () => pengontrol.abort();
  }, [pilihan, filter.sekolah, filter.tahunAjaran, filter.bulan, pemicuUlang]);

  // 3. Muat rincian satu sekolah saat pengguna membuka detail sekolah
  useEffect(() => {
    if (!pilihan || !detailSekolahId) {
      setDetailSekolah(null);
      setGalatDetail("");
      return;
    }

    const pengontrol = new AbortController();
    const nomorUrut = ++seqDetailRef.current;
    setSedangMuatDetail(true);
    setGalatDetail("");
    // Kosongkan detail lama agar tidak menampilkan data sekolah sebelumnya di bawah judul baru
    setDetailSekolah(null);

    ambilDetailSekolahYayasan(detailSekolahId, filter, pengontrol.signal)
      .then((hasil) => {
        if (nomorUrut !== seqDetailRef.current) return;
        setDetailSekolah(hasil);
        setSedangMuatDetail(false);
      })
      .catch((err) => {
        if (err.name === "AbortError" || nomorUrut !== seqDetailRef.current) return;
        setGalatDetail(err.message || "Gagal memuat detail sekolah.");
        setSedangMuatDetail(false);
      });

    return () => pengontrol.abort();
  }, [pilihan, detailSekolahId, filter.tahunAjaran, filter.bulan, pemicuUlang]);

  // =========================================================================
  // Handler Filter dan Navigasi Antar Halaman Yayasan
  // =========================================================================

  const ubahFilter = useCallback(
    (perubahan) => {
      setPesanPenyesuaian("");
      setFilter((lama) => {
        const baru = { ...lama, ...perubahan };

        // Jika tahun ajaran berubah dan bulan lama tidak tersedia, sesuaikan otomatis ke bulan terdekat
        if (perubahan.tahunAjaran && pilihan?.bulanPerTahun) {
          const daftarBulanBaru = pilihan.bulanPerTahun[perubahan.tahunAjaran] || [];
          const masihValid = daftarBulanBaru.some((b) => b.kode === baru.bulan);

          if (!masihValid && daftarBulanBaru.length > 0) {
            const bulanKalenderLama = String(lama.bulan || "").split("-")[1];
            const padanan =
              daftarBulanBaru.find((b) => b.kode.endsWith(`-${bulanKalenderLama}`)) ||
              daftarBulanBaru.at(-1);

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
    setPemicuUlang((nilai) => nilai + 1);
  }, []);

  /**
   * Mengganti mode data MariaDB antara "asli" dan "dummy" lalu memuat ulang pilihan & ringkasan.
   */
  const tanganiGantiMode = useCallback(
    async (modeBaru) => {
      if (sedangGantiMode || pilihan?.modeData === modeBaru) return;
      setSedangGantiMode(true);
      setGalat("");
      setPesanPenyesuaian("");

      try {
        const hasil = await ubahModeYayasanApi(modeBaru);
        setDetailSekolahId("");
        setDetailSekolah(null);
        setRiwayatKembali(null);
        setData(null);
        setPilihan(null);
        setPesanMode(hasil.message || "");
        setPemicuUlang((nilai) => nilai + 1);
      } catch (err) {
        setGalat(err.message || "Gagal mengganti mode data Yayasan.");
      } finally {
        setSedangGantiMode(false);
      }
    },
    [sedangGantiMode, pilihan?.modeData],
  );

  /**
   * Mengembalikan data pada tabel yayasan_dummy_* di MariaDB ke kondisi awal.
   */
  const tanganiResetDummy = useCallback(async () => {
    if (sedangGantiMode) return;
    setSedangGantiMode(true);
    setGalat("");

    try {
      const hasil = await resetDataDummyYayasanApi();
      setDetailSekolahId("");
      setDetailSekolah(null);
      setRiwayatKembali(null);
      setData(null);
      setPilihan(null);
      setPesanMode(hasil.message || "");
      setPemicuUlang((nilai) => nilai + 1);
    } catch (err) {
      setGalat(err.message || "Gagal mereset data dummy Yayasan.");
    } finally {
      setSedangGantiMode(false);
    }
  }, [sedangGantiMode]);

  const pindahMenu = useCallback((tujuan) => {
    setMenu(tujuan);
    setDrawerBuka(false);
    setFokusBagian("");
    if (tujuan !== "sekolah") setDetailSekolahId("");
    setRiwayatKembali(null);
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const simpanRiwayatSaatIni = useCallback(() => {
    setRiwayatKembali({
      menuAsal: menu,
      filterAsal: { ...filter },
      detailAsal: detailSekolahId,
      scrollY: window.scrollY || 0,
      labelAsal: MENU_NAVIGASI.find((m) => m.id === menu)?.label || "Dashboard",
    });
  }, [menu, filter, detailSekolahId]);

  const bukaDariPeringatan = useCallback(
    (item) => {
      setDialogAktif("");
      simpanRiwayatSaatIni();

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
    [simpanRiwayatSaatIni],
  );

  const lihatDetailSekolahDariTabel = useCallback(
    (idSekolah) => {
      simpanRiwayatSaatIni();
      setMenu("sekolah");
      setDetailSekolahId(idSekolah);
      window.scrollTo({ top: 0, behavior: "auto" });
    },
    [simpanRiwayatSaatIni],
  );

  const kembaliKeSebelumnya = useCallback(() => {
    if (!riwayatKembali) return;
    const tujuan = riwayatKembali;
    setRiwayatKembali(null);
    setMenu(tujuan.menuAsal);
    setFilter(tujuan.filterAsal);
    setDetailSekolahId(tujuan.detailAsal || "");
    setFokusBagian("");

    setTimeout(() => {
      window.scrollTo({ top: tujuan.scrollY || 0, behavior: "auto" });
    }, 40);
  }, [riwayatKembali]);

  // =========================================================================
  // Data Turunan untuk Render
  // =========================================================================

  const inisial = ambilInisial(namaPengguna);
  const jumlahPeringatan = data?.peringatan?.length || 0;

  // Pastikan data yang tampil benar-benar cocok dengan filter aktif agar tidak keliru dibaca
  const filterCocok =
    data &&
    data.filter.sekolah === filter.sekolah &&
    data.filter.tahunAjaran === filter.tahunAjaran &&
    data.filter.bulan === filter.bulan;
  const dataAmanDitampilkan = filterCocok ? data : null;

  const labelSekolahRiwayat =
    riwayatKembali?.filterAsal.sekolah === "semua"
      ? "Semua sekolah"
      : pilihan?.sekolah.find((s) => s.id === riwayatKembali?.filterAsal.sekolah)?.nama ||
        riwayatKembali?.filterAsal.sekolah;

  return (
    <div className="yayasan" data-skala={skalaTeks}>
      {/* Latar gelap untuk drawer mobile */}
      {drawerBuka && (
        <button
          type="button"
          className="y-tirai y-tanpa-cetak"
          aria-label="Tutup menu navigasi"
          onClick={() => setDrawerBuka(false)}
        />
      )}

      {/* Sidebar navigasi kiri (desktop) / drawer (mobile) */}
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
          {MENU_NAVIGASI.map((item) => {
            const Ikon = item.ikon;
            return (
              <button
                key={item.id}
                type="button"
                className="y-nav-tombol"
                aria-current={menu === item.id ? "page" : undefined}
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

      {/* Area kanan: header tunggal + konten utama */}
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
              {pilihan?.bisaGantiMode ? (
                <div className="y-mode-db-bungkus">
                  <div className="y-mode-db-kontrol" role="group" aria-label="Pilih mode data database">
                    <Database size={15} aria-hidden="true" />
                    <button
                      type="button"
                      disabled={sedangGantiMode}
                      aria-pressed={pilihan.modeData === "asli"}
                      title="Gunakan data operasional asli dari database MariaDB"
                      onClick={() => tanganiGantiMode("asli")}
                    >
                      Data Asli
                    </button>
                    <button
                      type="button"
                      className="y-btn-dummy"
                      disabled={sedangGantiMode}
                      aria-pressed={pilihan.modeData === "dummy"}
                      title="Gunakan data dummy simulasi di MariaDB untuk pengujian"
                      onClick={() => tanganiGantiMode("dummy")}
                    >
                      Dummy
                    </button>
                  </div>
                  {pilihan.modeData === "dummy" && (
                    <button
                      type="button"
                      className="y-btn-reset-dummy"
                      disabled={sedangGantiMode}
                      title="Kembalikan data dummy di MariaDB ke kondisi awal"
                      aria-label="Reset data dummy"
                      onClick={tanganiResetDummy}
                    >
                      <RotateCcw size={15} />
                      <span className="y-label-desktop">Reset</span>
                    </button>
                  )}
                </div>
              ) : (
                pilihan?.simulasi === true && <span className="y-badge y-badge-biru">Data simulasi</span>
              )}
            </div>
          </div>

          <div className="y-header-kanan">
            {/* Pengatur ukuran tulisan untuk kemudahan baca */}
            <div className="y-skala-kontrol" role="group" aria-label="Ukuran tulisan">
              <Type size={16} aria-hidden="true" />
              {OPSI_SKALA_TEKS.map((opsi) => (
                <button
                  key={opsi.kode}
                  type="button"
                  aria-pressed={skalaTeks === opsi.kode}
                  title={`Ukuran tulisan ${opsi.label}`}
                  onClick={() => setSkalaTeks(opsi.kode)}
                >
                  {opsi.simbol}
                  <span className="y-sr-only"> {opsi.label}</span>
                </button>
              ))}
            </div>

            {/* Tombol notifikasi peringatan */}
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

            {/* Tombol bantuan glosarium istilah & rumus */}
            <button
              type="button"
              className="y-btn-header"
              aria-label="Bantuan istilah dan rumus"
              onClick={() => setDialogAktif("bantuan")}
            >
              <HelpCircle size={19} />
              <span className="y-label-desktop">Bantuan</span>
            </button>

            {/* Tombol profil pengguna Yayasan */}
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
          {/* Bar tombol kembali saat masuk dari kartu peringatan atau tabel kondisi sekolah */}
          {riwayatKembali && (
            <div className="y-bar-kembali y-tanpa-cetak">
              <button type="button" className="y-btn-kembali" onClick={kembaliKeSebelumnya}>
                <ArrowLeft size={18} />
                Kembali ke {riwayatKembali.labelAsal} ({labelSekolahRiwayat})
              </button>
            </div>
          )}

          {/* Filter global persisten (pada halaman Dashboard diletakkan tepat di bawah judul hero) */}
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
            {pesanMode && (
              <p className="y-info-penyesuaian y-notif-mode" role="status">
                <Database size={17} />
                <span>{pesanMode}</span>
              </p>
            )}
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

          {/* Konten halaman aktif */}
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

              {menu === "keuangan" && (
                <HalamanKeuangan data={dataAmanDitampilkan} fokusBagian={fokusBagian} />
              )}

              {menu === "laporan" && <HalamanLaporan data={dataAmanDitampilkan} filter={filter} />}
            </>
          )}
        </main>
      </div>

      {/* Dialog Notifikasi (menggunakan sumber data peringatan yang sama) */}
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

      {/* Dialog Bantuan Glosarium Istilah & Rumus */}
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
              <strong>Belum jatuh tempo</strong> adalah tagihan bulan berjalan yang belum melewati tenggat. Pembayaran
              SPP yang lunas sudah termasuk di dalam pemasukan kas.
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
            <dt>{pilihan?.simulasi ? "Ambang peringatan simulasi" : "Ambang peringatan"}</dt>
            <dd>{pilihan?.aturanPeringatan?.catatan}</dd>
          </div>
        </dl>
      </DialogAksesibel>
    </div>
  );
}
