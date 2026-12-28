// Komponen root modul Dashboard Yayasan (Revisi v2).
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
  Settings,
  Menu,
  X,
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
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
  BarFilterRingkas,
  DialogFilterPeriode,
  StatusDataBanner,
  PanelPerhatian,
} from "./KomponenUmum.jsx";
import { IstilahTooltip } from "./TooltipIstilah.jsx";
import { HalamanDashboard } from "./HalamanDashboard.jsx";
import {
  HalamanDataSekolah,
  HalamanAkademik,
  HalamanSiswaGuru,
  HalamanKeuangan,
  HalamanLaporan,
} from "./HalamanMenu.jsx";
import { HalamanBantuan, HalamanPengaturan } from "./HalamanBantuanPengaturan.jsx";

const MENU_NAVIGASI = [
  { id: "dashboard", label: "Dashboard", ikon: LayoutDashboard },
  { id: "sekolah", label: "Data Sekolah", ikon: Building2 },
  { id: "akademik", label: "Akademik", ikon: GraduationCap },
  { id: "siswa-guru", label: "Siswa & Guru", ikon: Users },
  { id: "keuangan", label: "Keuangan", ikon: Wallet },
  { id: "laporan", label: "Laporan", ikon: FileSpreadsheet },
];

const MENU_UTILITAS = [
  { id: "bantuan", label: "Bantuan", ikon: HelpCircle },
  { id: "pengaturan", label: "Pengaturan", ikon: Settings },
];

function ambilInisial(namaPengguna) {
  return String(namaPengguna || "AY")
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
}) {
  // Preferensi tampilan non-sensitif (ukuran teks, penjelasan istilah, grafik pilihan)
  const [prefAwal] = useState(() => bacaPreferensiTampilan());
  const [menu, setMenu] = useState("dashboard");
  const [drawerBuka, setDrawerBuka] = useState(false);
  const [skalaTeks, setSkalaTeks] = useState(prefAwal.skalaTeks);
  const [tampilkanTooltip, setTampilkanTooltip] = useState(prefAwal.tampilkanTooltip);
  const [grafikPilihan, setGrafikPilihan] = useState(prefAwal.grafikPilihan);

  // State pilihan filter, filter aktif, dan dialog Ubah filter
  const [pilihan, setPilihan] = useState(null);
  const [filter, setFilter] = useState({
    sekolah: "semua",
    tahunAjaran: "2026/2027",
    bulan: "2026-12",
  });
  const [pesanPenyesuaian, setPesanPenyesuaian] = useState("");
  const [filterDialogBuka, setFilterDialogBuka] = useState(false);

  // State data ringkasan utama
  const [data, setData] = useState(null);
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  // State halaman detail sekolah, fokus pasca-muat, dan riwayat Kembali
  const [detailSekolahId, setDetailSekolahId] = useState("");
  const [detailSekolah, setDetailSekolah] = useState(null);
  const [sedangMuatDetail, setSedangMuatDetail] = useState(false);
  const [galatDetail, setGalatDetail] = useState("");
  const [tujuanFokus, setTujuanFokus] = useState(null);
  const [riwayatKembali, setRiwayatKembali] = useState(null);

  // State dialog Notifikasi dan pengalihan mode MariaDB (dikelola di halaman Pengaturan)
  const [notifikasiBuka, setNotifikasiBuka] = useState(false);
  const [sedangGantiMode, setSedangGantiMode] = useState(false);
  const [pesanMode, setPesanMode] = useState("");

  // Penomoran request & fokus untuk mencegah race condition
  const seqRingkasanRef = useRef(0);
  const seqDetailRef = useRef(0);
  const seqFokusRef = useRef(0);
  const pemulihanKembaliRef = useRef(null);
  const [pemicuUlang, setPemicuUlang] = useState(0);

  // Simpan preferensi non-sensitif setiap berubah
  useEffect(() => {
    simpanPreferensiTampilan({ skalaTeks, tampilkanTooltip, grafikPilihan });
  }, [skalaTeks, tampilkanTooltip, grafikPilihan]);

  // Tutup drawer mobile saat pengguna menekan tombol Escape
  useEffect(() => {
    if (!drawerBuka) return;
    const tanganiEscape = (e) => {
      if (e.key === "Escape") setDrawerBuka(false);
    };
    document.addEventListener("keydown", tanganiEscape);
    return () => document.removeEventListener("keydown", tanganiEscape);
  }, [drawerBuka]);

  // Hilangkan notifikasi pergantian mode secara otomatis setelah 5 detik
  useEffect(() => {
    if (!pesanMode) return;
    const idTimer = setTimeout(() => setPesanMode(""), 5000);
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

  // Pastikan data yang tampil benar-benar cocok dengan filter aktif
  const filterCocok =
    data &&
    data.filter.sekolah === filter.sekolah &&
    data.filter.tahunAjaran === filter.tahunAjaran &&
    data.filter.bulan === filter.bulan;
  const dataAmanDitampilkan = filterCocok ? data : null;

  // 4. Pulihkan posisi gulir & fokus pemicu setelah menekan tombol Kembali dan data halaman asal siap
  useEffect(() => {
    const pemulihan = pemulihanKembaliRef.current;
    if (!pemulihan) return;
    if (menu !== pemulihan.menu) return;
    if (!dataAmanDitampilkan) return;

    const f = pemulihan.filter;
    if (
      dataAmanDitampilkan.filter.sekolah !== f.sekolah ||
      dataAmanDitampilkan.filter.tahunAjaran !== f.tahunAjaran ||
      dataAmanDitampilkan.filter.bulan !== f.bulan
    ) {
      return;
    }

    pemulihanKembaliRef.current = null;

    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        window.scrollTo({ top: pemulihan.scrollY || 0, behavior: "auto" });
        if (pemulihan.idPemicu) {
          const el = document.getElementById(pemulihan.idPemicu);
          if (el && typeof el.focus === "function") {
            el.focus({ preventScroll: true });
          }
        }
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [menu, dataAmanDitampilkan]);

  // =========================================================================
  // Handler Filter, Pengaturan Mode, dan Navigasi Antar Halaman
  // =========================================================================

  const terapkanFilterDariDialog = useCallback((filterBaru, catatanBulan = "") => {
    setFilterDialogBuka(false);
    setPesanPenyesuaian(catatanBulan || "");
    setFilter({
      sekolah: filterBaru.sekolah,
      tahunAjaran: filterBaru.tahunAjaran,
      bulan: filterBaru.bulan,
    });
  }, []);

  const aturUlangFilter = useCallback(() => {
    if (!pilihan) return;
    setFilterDialogBuka(false);
    setPesanPenyesuaian("");
    setFilter(pilihan.pilihanAwal);
  }, [pilihan]);

  const pilihSekolahLangsung = useCallback((idSekolah) => {
    setPesanPenyesuaian("");
    setFilter((lama) => ({ ...lama, sekolah: idSekolah }));
  }, []);

  const cobaLagi = useCallback(() => {
    setPemicuUlang((nilai) => nilai + 1);
  }, []);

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
        setTujuanFokus(null);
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

  const tanganiResetDummy = useCallback(async () => {
    if (sedangGantiMode) return;
    setSedangGantiMode(true);
    setGalat("");

    try {
      const hasil = await resetDataDummyYayasanApi();
      setDetailSekolahId("");
      setDetailSekolah(null);
      setRiwayatKembali(null);
      setTujuanFokus(null);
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
    setNotifikasiBuka(false);
    setTujuanFokus(null);
    if (tujuan !== "sekolah") setDetailSekolahId("");
    setRiwayatKembali(null);
    pemulihanKembaliRef.current = null;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const simpanRiwayatSaatIni = useCallback(
    (idPemicu = "") => {
      const semuaMenu = [...MENU_NAVIGASI, ...MENU_UTILITAS];
      setRiwayatKembali({
        menuAsal: menu,
        filterAsal: { ...filter },
        detailAsal: detailSekolahId,
        grafikAsal: grafikPilihan,
        scrollY: window.scrollY || 0,
        idPemicu,
        labelAsal: semuaMenu.find((m) => m.id === menu)?.label || "Dashboard",
      });
    },
    [menu, filter, detailSekolahId, grafikPilihan],
  );

  const bukaMenuDenganFokus = useCallback(
    (menuTujuan, bagian) => {
      simpanRiwayatSaatIni("");
      setMenu(menuTujuan);
      setDetailSekolahId("");
      const token = ++seqFokusRef.current;
      setTujuanFokus({
        menu: menuTujuan,
        bagian: bagian || "",
        sekolah: filter.sekolah,
        tahunAjaran: filter.tahunAjaran,
        bulan: filter.bulan,
        token,
      });
    },
    [simpanRiwayatSaatIni, filter],
  );

  const bukaDariPeringatan = useCallback(
    (item, idPemicu = "") => {
      const dariDialogNotif = notifikasiBuka;
      setNotifikasiBuka(false);
      simpanRiwayatSaatIni(dariDialogNotif ? "btn-notifikasi-header" : idPemicu);

      if (item.tujuanMenu === "sekolah") {
        setMenu("sekolah");
        setDetailSekolahId(item.tujuanSekolah);
        setTujuanFokus(null);
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }

      const sekolahTujuan = item.tujuanSekolah || filter.sekolah;
      setMenu(item.tujuanMenu);
      setDetailSekolahId("");
      setFilter((f) => ({ ...f, sekolah: sekolahTujuan }));

      const token = ++seqFokusRef.current;
      setTujuanFokus({
        menu: item.tujuanMenu,
        bagian: item.fokusBagian || "",
        sekolah: sekolahTujuan,
        tahunAjaran: filter.tahunAjaran,
        bulan: filter.bulan,
        token,
      });
    },
    [notifikasiBuka, simpanRiwayatSaatIni, filter],
  );

  const tandaiFokusSelesai = useCallback((token) => {
    setTujuanFokus((aktif) => (aktif && aktif.token === token ? null : aktif));
  }, []);

  const kembaliKeSebelumnya = useCallback(() => {
    if (!riwayatKembali) return;
    const tujuan = riwayatKembali;
    setRiwayatKembali(null);
    setTujuanFokus(null);

    pemulihanKembaliRef.current = {
      menu: tujuan.menuAsal,
      filter: tujuan.filterAsal,
      detailSekolahId: tujuan.detailAsal || "",
      scrollY: tujuan.scrollY || 0,
      idPemicu: tujuan.idPemicu || "",
    };

    if (tujuan.grafikAsal) {
      setGrafikPilihan(tujuan.grafikAsal);
    }
    setMenu(tujuan.menuAsal);
    setFilter(tujuan.filterAsal);
    setDetailSekolahId(tujuan.detailAsal || "");
  }, [riwayatKembali]);

  // =========================================================================
  // Data Turunan untuk Render
  // =========================================================================

  const inisial = ambilInisial(namaPengguna);
  const jumlahPeringatan = data?.peringatan?.length || 0;
  const halamanUtilitas = menu === "bantuan" || menu === "pengaturan";

  const labelSekolahRiwayat =
    riwayatKembali?.filterAsal.sekolah === "semua"
      ? "Semua sekolah"
      : pilihan?.sekolah.find((s) => s.id === riwayatKembali?.filterAsal.sekolah)?.nama ||
        riwayatKembali?.filterAsal.sekolah;

  const filterBarElemen = (
    <div className="y-tanpa-cetak">
      <BarFilterRingkas
        pilihan={pilihan}
        filter={filter}
        namaCakupan={dataAmanDitampilkan?.filter.namaCakupan}
        labelBulan={dataAmanDitampilkan?.filter.labelBulan}
        pesanPenyesuaian={pesanPenyesuaian}
        tampilkanSekolah={!(menu === "sekolah" && Boolean(detailSekolahId))}
        sedangMemuat={sedangMemuat}
        onBukaFilter={() => setFilterDialogBuka(true)}
      />
    </div>
  );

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
          <img src="./favicon.svg" alt="" width="34" height="34" />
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

        <nav className="y-nav" aria-label="Menu utama Yayasan">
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
                <Ikon size={19} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="y-sidebar-bawah">
          <nav className="y-nav" aria-label="Bantuan dan Pengaturan">
            {MENU_UTILITAS.map((item) => {
              const Ikon = item.ikon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="y-nav-tombol"
                  aria-current={menu === item.id ? "page" : undefined}
                  onClick={() => pindahMenu(item.id)}
                >
                  <Ikon size={19} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {mode === "integrasi" && demo && onGantiAkun ? (
            <button type="button" className="y-nav-tombol y-nav-ganti-akun" onClick={onGantiAkun}>
              <ArrowLeftRight size={18} aria-hidden="true" />
              <span>Ganti akun demo</span>
            </button>
          ) : (
            <div className="y-mode-info">
              <strong>Pratinjau lokal</strong>
              <small>Data simulasi · Tanpa database</small>
            </div>
          )}
        </div>
      </aside>

      {/* Area kanan: header tunggal tenang + konten utama */}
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
              {pilihan?.simulasi === true && (
                <span className="y-badge y-badge-netral y-badge-simulasi-header">
                  <IstilahTooltip kunci="data-simulasi" aktif={tampilkanTooltip}>
                    Data simulasi
                  </IstilahTooltip>
                </span>
              )}
            </div>
          </div>

          <div className="y-header-kanan">
            <button
              id="btn-notifikasi-header"
              type="button"
              className="y-btn-header"
              aria-label={`Notifikasi peringatan (${jumlahPeringatan} temuan)`}
              onClick={() => setNotifikasiBuka(true)}
            >
              <Bell size={18} aria-hidden="true" />
              <span className="y-label-desktop">Notifikasi</span>
              {jumlahPeringatan > 0 && <span className="y-hitung-notif">{jumlahPeringatan}</span>}
            </button>

            {/* Pintasan Bantuan ringkas pada layar HP saat sidebar tersembunyi */}
            <button
              type="button"
              className="y-btn-ikon y-bantuan-hp"
              aria-label="Buka Pusat Bantuan"
              onClick={() => pindahMenu("bantuan")}
            >
              <HelpCircle size={18} aria-hidden="true" />
            </button>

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
                <ChevronDown size={15} aria-hidden="true" className="y-label-desktop" />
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
          {/* Bar tombol kembali saat masuk dari peringatan atau tautan rincian */}
          {riwayatKembali && !halamanUtilitas && (
            <div className="y-bar-kembali y-tanpa-cetak">
              <button type="button" className="y-btn-kembali" onClick={kembaliKeSebelumnya}>
                <ArrowLeft size={18} aria-hidden="true" />
                Kembali ke {riwayatKembali.labelAsal} ({labelSekolahRiwayat})
              </button>
            </div>
          )}

          {/* Halaman utilitas (Bantuan & Pengaturan) selalu bisa diakses meski data gagal/sedang dimuat */}
          {menu === "bantuan" && (
            <HalamanBantuan
              demo={demo}
              simulasi={Boolean(pilihan?.simulasi)}
              onKembaliDashboard={() => pindahMenu("dashboard")}
              onBukaPengaturan={() => pindahMenu("pengaturan")}
            />
          )}

          {menu === "pengaturan" && (
            <HalamanPengaturan
              tampilkanTooltip={tampilkanTooltip}
              onUbahTooltip={setTampilkanTooltip}
              skalaTeks={skalaTeks}
              onUbahSkalaTeks={setSkalaTeks}
              pilihan={pilihan}
              sedangGantiMode={sedangGantiMode}
              pesanMode={pesanMode}
              onGantiMode={tanganiGantiMode}
              onResetDummy={tanganiResetDummy}
              onKembaliDashboard={() => pindahMenu("dashboard")}
            />
          )}

          {/* Halaman laporan & operasional */}
          {!halamanUtilitas && (
            <>
              {(menu !== "dashboard" || !dataAmanDitampilkan) && filterBarElemen}

              <div className="y-tanpa-cetak">
                <StatusDataBanner
                  data={dataAmanDitampilkan}
                  galat={galat}
                  sedangMemuat={sedangMemuat}
                  onCobaLagi={cobaLagi}
                  onBukaFilter={() => setFilterDialogBuka(true)}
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
                      grafikPilihan={grafikPilihan}
                      tampilkanTooltip={tampilkanTooltip}
                      onUbahGrafikPilihan={setGrafikPilihan}
                      onBukaMenu={pindahMenu}
                      onBukaMenuDenganFokus={bukaMenuDenganFokus}
                      onPilihAksiPeringatan={bukaDariPeringatan}
                      onBukaNotifikasi={() => setNotifikasiBuka(true)}
                      onBukaFilter={() => setFilterDialogBuka(true)}
                      filterBarElemen={filterBarElemen}
                    />
                  )}

                  {menu === "sekolah" && (
                    <HalamanDataSekolah
                      data={dataAmanDitampilkan}
                      detailSekolah={detailSekolah}
                      sedangMuatDetail={sedangMuatDetail}
                      galatDetail={galatDetail}
                      tampilkanTooltip={tampilkanTooltip}
                      onBukaDetail={(id) => setDetailSekolahId(id)}
                      onTutupDetail={() => {
                        if (riwayatKembali) kembaliKeSebelumnya();
                        else setDetailSekolahId("");
                      }}
                      onPilihAksiPeringatan={bukaDariPeringatan}
                    />
                  )}

                  {menu === "akademik" && (
                    <HalamanAkademik
                      data={dataAmanDitampilkan}
                      tujuanFokus={tujuanFokus}
                      onFokusSelesai={tandaiFokusSelesai}
                      tampilkanTooltip={tampilkanTooltip}
                    />
                  )}

                  {menu === "siswa-guru" && (
                    <HalamanSiswaGuru
                      data={dataAmanDitampilkan}
                      daftarSekolah={pilihan?.sekolah || []}
                      tampilkanTooltip={tampilkanTooltip}
                      onPilihSekolah={pilihSekolahLangsung}
                    />
                  )}

                  {menu === "keuangan" && (
                    <HalamanKeuangan
                      data={dataAmanDitampilkan}
                      tujuanFokus={tujuanFokus}
                      onFokusSelesai={tandaiFokusSelesai}
                      tampilkanTooltip={tampilkanTooltip}
                    />
                  )}

                  {menu === "laporan" && <HalamanLaporan data={dataAmanDitampilkan} filter={filter} />}
                </>
              )}
            </>
          )}
        </main>
      </div>

      {/* Dialog Ubah Filter (Terapkan, Batal, Atur ulang) */}
      <DialogFilterPeriode
        terbuka={filterDialogBuka}
        pilihan={pilihan}
        filterAktif={filter}
        tampilkanSekolah={!(menu === "sekolah" && Boolean(detailSekolahId))}
        onTerapkan={terapkanFilterDariDialog}
        onAturUlang={aturUlangFilter}
        onTutup={() => setFilterDialogBuka(false)}
      />

      {/* Dialog Notifikasi (memakai data peringatan yang sama dengan panel Dashboard) */}
      <DialogAksesibel
        terbuka={notifikasiBuka}
        judul={`Notifikasi peringatan (${jumlahPeringatan})`}
        onTutup={() => setNotifikasiBuka(false)}
        lebar="lebar"
      >
        <p className="y-subjudul y-notif-subjudul">
          Cakupan: {data?.filter.namaCakupan || "-"} · {data?.filter.labelBulan || "-"}
        </p>
        <PanelPerhatian
          judulKustom="Daftar lengkap peringatan"
          peringatan={data?.peringatan || []}
          ringkasanPeringatan={data?.ringkasanPeringatan}
          statusData={data?.statusData || "lengkap"}
          galat={galat}
          batas={0}
          tampilkanTooltip={tampilkanTooltip}
          onPilihAksi={bukaDariPeringatan}
          idPrefix="aksi-notif"
        />
      </DialogAksesibel>
    </div>
  );
}
