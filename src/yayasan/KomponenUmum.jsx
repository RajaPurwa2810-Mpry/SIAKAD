// Komponen antarmuka bersama untuk Dashboard Yayasan:
// - DialogAksesibel     : modal dengan dukungan tombol Escape dan pengembalian fokus
// - BarFilterRingkas    : satu baris cakupan aktif + tombol Ubah filter
// - DialogFilterPeriode : dialog Ubah filter dengan Terapkan, Batal, dan Atur ulang
// - StatusDataBanner    : notifikasi galat, data kosong, data sebagian, keterbatasan sumber, atau memuat
// - PanelPerhatian      : daftar peringatan prioritas berbasis sekolah unik
// - TabelKondisiSekolah : tabel desktop + kartu mobile dengan opsi pengurutan

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  X,
  ArrowUpDown,
  Info,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import {
  formatAngka,
  formatPersen,
  formatRupiah,
  formatRupiahSingkat,
  isAngka,
} from "./format.js";
import { IstilahTooltip } from "./TooltipIstilah.jsx";

const PRIORITAS_STATUS = {
  "data-kurang": 0,
  penting: 1,
  "perlu-ditinjau": 2,
  aman: 3,
};

function kelasBadgeStatus(status) {
  if (status === "penting" || status === "data-kurang") return "y-badge-merah";
  if (status === "perlu-ditinjau") return "y-badge-kuning";
  return "y-badge-hijau";
}

function kelasWarnaSelisihKas(selisihKas) {
  if (!isAngka(selisihKas)) return "y-teks-redup";
  return selisihKas < 0 ? "y-teks-merah" : "y-teks-hijau";
}

function teksSelisihKasSingkat(selisihKas) {
  if (!isAngka(selisihKas)) return "Belum tersedia";
  const tanda = selisihKas > 0 ? "+" : "";
  return `${tanda}${formatRupiahSingkat(selisihKas)}`;
}

// =========================================================================
// 1. Dialog Modal Aksesibel
// =========================================================================

export function DialogAksesibel({ terbuka, judul, onTutup, children, lebar = "sedang" }) {
  const tombolTutupRef = useRef(null);
  const fokusSebelumnyaRef = useRef(null);

  useEffect(() => {
    if (!terbuka) return;

    fokusSebelumnyaRef.current = document.activeElement;
    const idTimer = setTimeout(() => {
      tombolTutupRef.current?.focus();
    }, 0);

    const tanganiTombolKeyboard = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onTutup();
      }
    };

    document.addEventListener("keydown", tanganiTombolKeyboard);
    return () => {
      clearTimeout(idTimer);
      document.removeEventListener("keydown", tanganiTombolKeyboard);
      if (fokusSebelumnyaRef.current && typeof fokusSebelumnyaRef.current.focus === "function") {
        fokusSebelumnyaRef.current.focus();
      }
    };
  }, [terbuka, onTutup]);

  if (!terbuka) return null;

  return (
    <div
      className="y-dialog-latar"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onTutup();
      }}
    >
      <div
        className={`y-dialog-kotak y-dialog-${lebar}`}
        role="dialog"
        aria-modal="true"
        aria-label={judul}
      >
        <div className="y-dialog-kepala">
          <h2>{judul}</h2>
          <button
            ref={tombolTutupRef}
            type="button"
            className="y-btn-ikon"
            aria-label={`Tutup ${judul}`}
            onClick={onTutup}
          >
            <X />
          </button>
        </div>
        <div className="y-dialog-isi">{children}</div>
      </div>
    </div>
  );
}

// =========================================================================
// 2. Baris Ringkas Filter Aktif & Dialog "Ubah filter" (Terapkan / Batal / Atur ulang)
// =========================================================================

export function BarFilterRingkas({
  pilihan,
  filter,
  namaCakupan,
  labelBulan,
  onBukaFilter,
  pesanPenyesuaian,
  tampilkanSekolah = true,
  sedangMemuat = false,
}) {
  if (!pilihan) return null;

  const teksSekolah =
    namaCakupan ||
    (filter.sekolah === "semua"
      ? `Semua sekolah (${pilihan.sekolah.length})`
      : pilihan.sekolah.find((s) => s.id === filter.sekolah)?.nama || filter.sekolah);

  const teksBulan =
    labelBulan ||
    pilihan.bulanPerTahun?.[filter.tahunAjaran]?.find((b) => b.kode === filter.bulan)?.label ||
    filter.bulan ||
    "Belum ada bulan";

  return (
    <div className="y-filter-ringkas-wrap">
      <div className="y-filter-ringkas">
        <p className="y-filter-teks" aria-label="Filter laporan aktif">
          {tampilkanSekolah && (
            <>
              <span>{teksSekolah}</span>
              <span className="y-pemisah-garis" aria-hidden="true">/</span>
            </>
          )}
          <span>{teksBulan}</span>
          <span className="y-pemisah-garis" aria-hidden="true">/</span>
          <span>Tahun ajaran {filter.tahunAjaran || "-"}</span>
        </p>

        <button
          type="button"
          className="y-btn-ubah-filter"
          disabled={sedangMemuat}
          onClick={onBukaFilter}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>Ubah filter</span>
        </button>
      </div>

      {pesanPenyesuaian && (
        <p className="y-info-penyesuaian" role="status">
          <Info size={17} aria-hidden="true" />
          <span>{pesanPenyesuaian}</span>
        </p>
      )}
    </div>
  );
}

export function DialogFilterPeriode({
  terbuka,
  pilihan,
  filterAktif,
  tampilkanSekolah = true,
  onTerapkan,
  onAturUlang,
  onTutup,
}) {
  const [draf, setDraf] = useState(filterAktif);
  const [catatanBulan, setCatatanBulan] = useState("");

  useEffect(() => {
    if (terbuka) {
      setDraf({ ...filterAktif });
      setCatatanBulan("");
    }
  }, [terbuka, filterAktif]);

  if (!pilihan) return null;

  const bulanTersedia = pilihan.bulanPerTahun?.[draf.tahunAjaran] || [];
  const defaultFilter = pilihan.pilihanAwal;

  function ubahTahunDraf(tahunBaru) {
    const daftarBulanBaru = pilihan.bulanPerTahun?.[tahunBaru] || [];
    const masihValid = daftarBulanBaru.some((b) => b.kode === draf.bulan);

    if (!masihValid && daftarBulanBaru.length > 0) {
      const mmLama = String(draf.bulan || "").split("-")[1];
      const padanan = daftarBulanBaru.find((b) => b.kode.endsWith(`-${mmLama}`)) || daftarBulanBaru.at(-1);
      setDraf((lama) => ({ ...lama, tahunAjaran: tahunBaru, bulan: padanan.kode }));
      setCatatanBulan(
        `Bulan sebelumnya tidak tersedia pada tahun ajaran ${tahunBaru}, otomatis disesuaikan ke ${padanan.label}.`,
      );
    } else {
      setDraf((lama) => ({ ...lama, tahunAjaran: tahunBaru }));
      setCatatanBulan("");
    }
  }

  function tanganiSubmit(e) {
    e.preventDefault();
    onTerapkan(draf, catatanBulan);
  }

  function tanganiAturUlang() {
    setCatatanBulan("");
    onAturUlang();
  }

  const sudahDefault =
    (!tampilkanSekolah || draf.sekolah === defaultFilter.sekolah) &&
    draf.tahunAjaran === defaultFilter.tahunAjaran &&
    draf.bulan === defaultFilter.bulan;

  return (
    <DialogAksesibel terbuka={terbuka} judul="Ubah filter laporan" onTutup={onTutup} lebar="sedang">
      <form className="y-form-filter" onSubmit={tanganiSubmit}>
        {tampilkanSekolah && (
          <label className="y-field">
            <span>Sekolah</span>
            <select
              aria-label="Pilih sekolah"
              value={draf.sekolah}
              onChange={(e) => setDraf((lama) => ({ ...lama, sekolah: e.target.value }))}
            >
              <option value="semua">Semua sekolah ({pilihan.sekolah.length})</option>
              {pilihan.sekolah.map((sekolah) => (
                <option key={sekolah.id} value={sekolah.id}>
                  {sekolah.nama} ({sekolah.jenjang})
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="y-field">
          <span>Tahun ajaran</span>
          <select
            aria-label="Pilih tahun ajaran"
            value={draf.tahunAjaran}
            onChange={(e) => ubahTahunDraf(e.target.value)}
          >
            {pilihan.tahunAjaran.map((tahun) => (
              <option key={tahun} value={tahun}>
                {tahun}
              </option>
            ))}
          </select>
        </label>

        <label className="y-field">
          <span>Bulan laporan</span>
          <select
            aria-label="Pilih bulan laporan"
            value={draf.bulan}
            disabled={bulanTersedia.length === 0}
            onChange={(e) => {
              setCatatanBulan("");
              setDraf((lama) => ({ ...lama, bulan: e.target.value }));
            }}
          >
            {bulanTersedia.map((item) => (
              <option key={item.kode} value={item.kode}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {catatanBulan && (
          <p className="y-info-penyesuaian" role="status">
            <Info size={17} aria-hidden="true" />
            <span>{catatanBulan}</span>
          </p>
        )}

        <div className="y-dialog-aksi">
          <button
            type="button"
            className="y-btn-tautan"
            disabled={sudahDefault}
            onClick={tanganiAturUlang}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Atur ulang
          </button>

          <div className="y-dialog-aksi-kanan">
            <button type="button" className="y-btn-sekunder" onClick={onTutup}>
              Batal
            </button>
            <button type="submit" className="y-btn-utama">
              Terapkan
            </button>
          </div>
        </div>
      </form>
    </DialogAksesibel>
  );
}

// =========================================================================
// 3. Banner Status Data (Galat, Kosong, Sebagian, Keterbatasan Sumber, Memuat)
// =========================================================================

export function StatusDataBanner({ data, galat, sedangMemuat, onCobaLagi, onBukaFilter }) {
  if (galat) {
    return (
      <div className="y-banner y-banner-merah" role="alert">
        <AlertCircle size={22} aria-hidden="true" />
        <div className="y-banner-isi">
          <strong>Laporan belum bisa dimuat</strong>
          <p>{galat}</p>
        </div>
        {onCobaLagi && (
          <button type="button" className="y-btn-utama" onClick={onCobaLagi}>
            <RefreshCw size={17} aria-hidden="true" />
            Coba lagi
          </button>
        )}
      </div>
    );
  }

  if (!data) return null;

  const blok = [];

  if (data.statusData === "kosong") {
    blok.push(
      <div key="kosong" className="y-banner y-banner-kuning" role="status">
        <AlertTriangle size={22} aria-hidden="true" />
        <div className="y-banner-isi">
          <strong>Belum ada laporan bulanan pada periode ini</strong>
          <p>
            Data kas, SPP, dan akademik untuk {data.filter.namaCakupan} pada {data.filter.labelBulan || "periode ini"}{" "}
            belum tersedia. Kondisi aman tidak disimpulkan dari data kosong.
          </p>
        </div>
        {onBukaFilter && (
          <button type="button" className="y-btn-sekunder" onClick={onBukaFilter}>
            Pilih periode lain
          </button>
        )}
      </div>,
    );
  } else if (data.statusData === "sebagian") {
    const rincianKurang = [];
    if (!data.cakupan.kas.lengkap) {
      rincianKurang.push(
        `Kas: ${data.cakupan.kas.label} (belum masuk: ${data.cakupan.kas.sekolahKurang.join(", ")})`,
      );
    }
    if (!data.cakupan.spp.lengkap) {
      rincianKurang.push(
        `SPP: ${data.cakupan.spp.label} (belum masuk: ${data.cakupan.spp.sekolahKurang.join(", ")})`,
      );
    }
    if (!data.cakupan.akademik.lengkap) {
      rincianKurang.push(
        `Akademik: ${data.cakupan.akademik.label} (belum masuk: ${data.cakupan.akademik.sekolahKurang.join(", ")})`,
      );
    }
    blok.push(
      <div key="sebagian" className="y-banner y-banner-kuning" role="status">
        <AlertTriangle size={22} aria-hidden="true" />
        <div className="y-banner-isi">
          <strong>Sebagian laporan sekolah belum lengkap</strong>
          <p>
            {rincianKurang.join(" · ")}. Total gabungan penuh tidak ditampilkan untuk bagian yang belum lengkap agar
            tidak terbaca sebagai Rp0.
          </p>
        </div>
      </div>,
    );
  }

  if (Array.isArray(data.catatanSumber) && data.catatanSumber.length > 0) {
    blok.push(
      <div key="sumber" className="y-banner y-banner-netral" role="status">
        <Info size={20} aria-hidden="true" />
        <div className="y-banner-isi">
          <strong>Keterbatasan data operasional</strong>
          <p>{data.catatanSumber.join(" ")}</p>
        </div>
      </div>,
    );
  }

  if (sedangMemuat) {
    blok.push(
      <div key="memuat" className="y-banner y-banner-aksen" role="status" aria-live="polite">
        <RefreshCw size={17} className="y-putar" aria-hidden="true" />
        <span>Memperbarui laporan sesuai filter terbaru…</span>
      </div>,
    );
  }

  return blok.length > 0 ? <div className="y-banner-stack">{blok}</div> : null;
}

// =========================================================================
// 4. Panel Peringatan "Perlu Perhatian" (Berbasis Sekolah Unik, Tanpa Tombol Berulang)
// =========================================================================

function renderJudulTemuan(item, tampilkanTooltip) {
  const teks = item.judulRingkas || item.judul;
  if (item.kategori === "keuangan" && /^Defisit\b/i.test(teks)) {
    return (
      <>
        <IstilahTooltip kunci="defisit-kas" aktif={tampilkanTooltip}>
          Defisit
        </IstilahTooltip>
        {teks.slice(7)}
      </>
    );
  }
  if (item.kategori === "spp" && /menunggak\s+SPP/i.test(teks)) {
    const bagian = teks.split(/menunggak\s+SPP/i);
    return (
      <>
        {bagian[0]}
        <IstilahTooltip kunci="menunggak" aktif={tampilkanTooltip}>
          menunggak
        </IstilahTooltip>{" "}
        <IstilahTooltip kunci="spp" aktif={tampilkanTooltip}>
          SPP
        </IstilahTooltip>
        {bagian[1] || ""}
      </>
    );
  }
  return teks;
}

export function PanelPerhatian({
  peringatan = [],
  ringkasanPeringatan,
  statusData = "lengkap",
  galat = "",
  batas = 3,
  tampilkanTooltip = true,
  onPilihAksi,
  onLihatSemua,
  onBukaFilter,
  judulKustom,
  idPrefix = "aksi-perhatian",
}) {
  const daftarDitampilkan = batas > 0 ? peringatan.slice(0, batas) : peringatan;
  const jumlahSisa = Math.max(0, peringatan.length - daftarDitampilkan.length);
  const jumlahSekolahUnik =
    ringkasanPeringatan?.jumlahSekolahTerdampak ?? new Set(peringatan.map((p) => p.sekolahId)).size;

  // Judul berbasis jumlah sekolah unik + jumlah temuan bila berbeda
  let judul = judulKustom;
  if (!judul) {
    if (galat || statusData === "kosong") {
      judul = "Perlu perhatian";
    } else if (peringatan.length === 0) {
      judul = "Perlu perhatian";
    } else if (peringatan.length > jumlahSekolahUnik) {
      judul = `${jumlahSekolahUnik} sekolah perlu perhatian (${peringatan.length} temuan)`;
    } else {
      judul = `${jumlahSekolahUnik} sekolah perlu perhatian`;
    }
  }

  return (
    <section className="y-kartu y-panel-perhatian" aria-label={judul}>
      <div className="y-perhatian-kepala">
        <h2>{judul}</h2>
        {jumlahSisa > 0 && onLihatSemua && (
          <button type="button" className="y-btn-tautan" onClick={onLihatSemua}>
            Lihat semua ({peringatan.length} temuan)
          </button>
        )}
      </div>

      {galat ? (
        <div className="y-perhatian-status" role="status">
          <p>Peringatan belum dapat diperiksa karena laporan gagal dimuat. Gunakan tombol Coba lagi di atas.</p>
        </div>
      ) : statusData === "kosong" ? (
        <div className="y-perhatian-status" role="status">
          <p>
            Belum ada laporan bulanan untuk diperiksa pada periode ini. Kondisi aman belum dapat disimpulkan.
          </p>
          {onBukaFilter && (
            <button type="button" className="y-btn-sekunder" onClick={onBukaFilter}>
              Ubah periode
            </button>
          )}
        </div>
      ) : peringatan.length === 0 ? (
        <div className="y-aman-baris" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <span>Tidak ada indikator yang melewati batas peringatan.</span>
        </div>
      ) : (
        <ul className="y-daftar-perhatian-v2">
          {daftarDitampilkan.map((item, indeks) => {
            const sorotUtama = indeks === 0 && item.tingkat === "tinggi";
            const idTombol = `${idPrefix}-${item.id}`;
            return (
              <li
                key={item.id}
                className={`y-baris-perhatian ${sorotUtama ? "y-baris-mendesak" : ""}`}
              >
                <div className="y-baris-perhatian-isi">
                  <div className="y-baris-perhatian-meta">
                    {sorotUtama && (
                      <span className="y-penanda-mendesak">
                        <AlertCircle size={15} aria-hidden="true" />
                        Prioritas utama
                      </span>
                    )}
                    <span className={sorotUtama ? "y-unit-mendesak" : "y-unit-biasa"}>
                      {item.sekolahNama}
                    </span>
                    <span className="y-periode-kecil">· {item.periodeLabel}</span>
                  </div>
                  <h3 className={sorotUtama ? "y-temuan-utama" : "y-temuan-biasa"}>
                    {renderJudulTemuan(item, tampilkanTooltip)}
                  </h3>
                  <p className="y-temuan-detail">{item.penjelasan}</p>
                </div>

                <div className="y-baris-perhatian-aksi">
                  <button
                    id={idTombol}
                    type="button"
                    className={sorotUtama ? "y-btn-utama" : "y-btn-aksi-tautan"}
                    onClick={() => onPilihAksi(item, idTombol)}
                  >
                    <span>{item.labelAksi}</span>
                    {!sorotUtama && <ArrowRight size={17} aria-hidden="true" />}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// =========================================================================
// 5. Tabel Kondisi Sekolah (Desktop & Kartu Mobile, Dipakai di Data Sekolah)
// =========================================================================

export function TabelKondisiSekolah({ daftar = [], periodeLabel, onLihatSekolah }) {
  const [urutan, setUrutan] = useState("default");

  const daftarTerurut = useMemo(() => {
    const salinan = [...daftar];

    switch (urutan) {
      case "perhatian":
        salinan.sort((a, b) => (PRIORITAS_STATUS[a.status] ?? 9) - (PRIORITAS_STATUS[b.status] ?? 9));
        break;
      case "kas-terendah":
        salinan.sort((a, b) => (a.selisihKas ?? Infinity) - (b.selisihKas ?? Infinity));
        break;
      case "kehadiran-terendah":
        salinan.sort((a, b) => (a.kehadiranPersen ?? Infinity) - (b.kehadiranPersen ?? Infinity));
        break;
      case "tunggakan-terbesar":
        salinan.sort((a, b) => (b.menunggakRupiah ?? -1) - (a.menunggakRupiah ?? -1));
        break;
      case "siswa-terbanyak":
        salinan.sort((a, b) => (b.siswa ?? -1) - (a.siswa ?? -1));
        break;
      default:
        break;
    }

    return salinan;
  }, [daftar, urutan]);

  return (
    <section className="y-seksi" aria-label="Kondisi sekolah">
      <div className="y-seksi-kepala">
        <div>
          <h2>Kondisi sekolah</h2>
          <p className="y-subjudul">
            Pada {periodeLabel}, perubahan kehadiran ditampilkan dalam poin persentase (pp) dibanding bulan sebelumnya.
            Selisih kas adalah pemasukan dikurangi pengeluaran.
          </p>
        </div>

        <label className="y-sort-wrap">
          <ArrowUpDown size={17} aria-hidden="true" />
          <span>Urutkan</span>
          <select
            aria-label="Urutkan tabel kondisi sekolah"
            value={urutan}
            onChange={(e) => setUrutan(e.target.value)}
          >
            <option value="default">Urutan yayasan</option>
            <option value="perhatian">Perlu perhatian dulu</option>
            <option value="kas-terendah">Selisih kas terendah</option>
            <option value="kehadiran-terendah">Kehadiran terendah</option>
            <option value="tunggakan-terbesar">Tunggakan SPP terbesar</option>
            <option value="siswa-terbanyak">Jumlah siswa terbanyak</option>
          </select>
        </label>
      </div>

      <div className="y-tabel-desktop">
        <div className="y-tabel-bungkus">
          <table className="y-tabel">
            <thead>
              <tr>
                <th>Sekolah</th>
                <th className="y-kanan">Siswa</th>
                <th className="y-kanan">Guru</th>
                <th className="y-kanan">Kehadiran</th>
                <th className="y-kanan">Selisih kas</th>
                <th>Status &amp; alasan</th>
                <th className="y-kanan">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {daftarTerurut.map((sekolah) => (
                <tr key={sekolah.id}>
                  <td>
                    <strong>{sekolah.nama}</strong>
                    <small>
                      {sekolah.jenjang} · {formatAngka(sekolah.rombel)} rombel
                    </small>
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(sekolah.siswa)}</td>
                  <td className="y-kanan y-angka">{formatAngka(sekolah.guru)}</td>
                  <td className="y-kanan y-angka">
                    {formatPersen(sekolah.kehadiranPersen)}
                    {isAngka(sekolah.kehadiranDeltaPp) && (
                      <small className={sekolah.kehadiranDeltaPp < -2 ? "y-teks-kuning" : ""}>
                        {sekolah.kehadiranDeltaPp > 0 ? "+" : ""}
                        {sekolah.kehadiranDeltaPp.toFixed(1).replace(".", ",")} pp
                      </small>
                    )}
                  </td>
                  <td className="y-kanan y-angka">
                    <span className={kelasWarnaSelisihKas(sekolah.selisihKas)}>
                      {teksSelisihKasSingkat(sekolah.selisihKas)}
                    </span>
                    {isAngka(sekolah.selisihKas) && <small>{formatRupiah(sekolah.selisihKas)}</small>}
                  </td>
                  <td>
                    <span className={`y-badge ${kelasBadgeStatus(sekolah.status)}`}>
                      {sekolah.labelStatus}
                    </span>
                    <small className="y-alasan-tabel">{sekolah.alasanStatus}</small>
                  </td>
                  <td className="y-kanan">
                    <button
                      type="button"
                      className="y-btn-sekunder y-btn-padat"
                      onClick={() => onLihatSekolah(sekolah.id)}
                    >
                      Lihat sekolah
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="y-daftar-mobile">
        {daftarTerurut.map((sekolah) => (
          <article key={sekolah.id} className="y-kartu-sekolah-hp">
            <div className="y-hp-kepala">
              <div>
                <h3>{sekolah.nama}</h3>
                <small>
                  {sekolah.jenjang} · {formatAngka(sekolah.rombel)} rombel
                </small>
              </div>
              <span className={`y-badge ${kelasBadgeStatus(sekolah.status)}`}>
                {sekolah.labelStatus}
              </span>
            </div>

            <p className="y-hp-alasan">{sekolah.alasanStatus}</p>

            <dl className="y-hp-metrik">
              <div>
                <dt>Siswa</dt>
                <dd>{formatAngka(sekolah.siswa)}</dd>
              </div>
              <div>
                <dt>Guru</dt>
                <dd>{formatAngka(sekolah.guru)}</dd>
              </div>
              <div>
                <dt>Kehadiran</dt>
                <dd>{formatPersen(sekolah.kehadiranPersen)}</dd>
              </div>
              <div>
                <dt>Selisih kas</dt>
                <dd className={kelasWarnaSelisihKas(sekolah.selisihKas)}>
                  {teksSelisihKasSingkat(sekolah.selisihKas)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              className="y-btn-sekunder y-penuh"
              onClick={() => onLihatSekolah(sekolah.id)}
            >
              Lihat sekolah
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
