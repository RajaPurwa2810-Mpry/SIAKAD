// Komponen antarmuka bersama untuk Dashboard Yayasan:
// - DialogAksesibel   : modal dengan dukungan tombol Escape dan pengembalian fokus
// - FilterPeriode     : filter global Sekolah, Tahun ajaran, dan Bulan laporan
// - StatusDataBanner  : notifikasi galat, data kosong, data sebagian, atau status memuat
// - PanelPerhatian    : daftar peringatan prioritas per sekolah
// - TabelKondisiSekolah: tabel desktop + kartu mobile dengan opsi pengurutan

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
} from "lucide-react";
import {
  formatAngka,
  formatPersen,
  formatRupiah,
  formatRupiahSingkat,
  isAngka,
} from "./format.js";

const PRIORITAS_STATUS = {
  "data-kurang": 0,
  penting: 1,
  "perlu-ditinjau": 2,
  aman: 3,
};

/**
 * Menentukan kelas warna badge berdasarkan status kondisi sekolah.
 */
function kelasBadgeStatus(status) {
  if (status === "penting" || status === "data-kurang") return "y-badge-merah";
  if (status === "perlu-ditinjau") return "y-badge-kuning";
  return "y-badge-hijau";
}

/**
 * Menentukan kelas warna teks untuk nilai selisih kas (merah jika defisit, hijau jika surplus/0).
 */
function kelasWarnaSelisihKas(selisihKas) {
  if (!isAngka(selisihKas)) return "y-teks-redup";
  return selisihKas < 0 ? "y-teks-merah" : "y-teks-hijau";
}

/**
 * Memformat angka selisih kas singkat dengan tanda "+" di depan nilai positif.
 */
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

    // Simpan elemen yang sedang fokus agar fokus kembali ke sana saat dialog ditutup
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
// 2. Filter Global Sekolah & Periode Laporan
// =========================================================================

export function FilterPeriode({
  pilihan,
  filter,
  onUbahFilter,
  onAturUlang,
  pesanPenyesuaian,
  tampilkanSekolah = true,
  sedangMemuat = false,
}) {
  if (!pilihan) return null;

  const bulanTersedia = pilihan.bulanPerTahun?.[filter.tahunAjaran] || [];
  const defaultFilter = pilihan.pilihanAwal;
  const berubahDariDefault =
    (tampilkanSekolah && filter.sekolah !== defaultFilter.sekolah) ||
    filter.tahunAjaran !== defaultFilter.tahunAjaran ||
    filter.bulan !== defaultFilter.bulan;

  return (
    <section className="y-filter-bar" aria-label="Filter periode dan sekolah">
      <div className="y-filter-grid">
        {tampilkanSekolah && (
          <label className="y-field">
            <span>Sekolah</span>
            <select
              aria-label="Pilih sekolah"
              value={filter.sekolah}
              disabled={sedangMemuat}
              onChange={(e) => onUbahFilter({ sekolah: e.target.value })}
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
            value={filter.tahunAjaran}
            disabled={sedangMemuat}
            onChange={(e) => onUbahFilter({ tahunAjaran: e.target.value })}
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
            value={filter.bulan}
            disabled={sedangMemuat || bulanTersedia.length === 0}
            onChange={(e) => onUbahFilter({ bulan: e.target.value })}
          >
            {bulanTersedia.map((bulanItem) => (
              <option key={bulanItem.kode} value={bulanItem.kode}>
                {bulanItem.label}
              </option>
            ))}
          </select>
        </label>

        <div className="y-filter-aksi">
          <button
            type="button"
            className="y-btn-sekunder"
            onClick={onAturUlang}
            disabled={!berubahDariDefault && !pesanPenyesuaian}
          >
            <RotateCcw size={18} />
            Atur ulang
          </button>
        </div>
      </div>

      {pesanPenyesuaian && (
        <p className="y-info-penyesuaian" role="status">
          <Info size={18} />
          <span>{pesanPenyesuaian}</span>
        </p>
      )}
    </section>
  );
}

// =========================================================================
// 3. Banner Status Data (Galat, Kosong, Sebagian, atau Memuat)
// =========================================================================

export function StatusDataBanner({ data, galat, sedangMemuat, onCobaLagi }) {
  if (galat) {
    return (
      <div className="y-banner y-banner-merah" role="alert">
        <AlertCircle size={22} />
        <div className="y-banner-isi">
          <strong>Gagal memuat data Yayasan</strong>
          <p>{galat}</p>
        </div>
        {onCobaLagi && (
          <button type="button" className="y-btn-utama" onClick={onCobaLagi}>
            <RefreshCw size={18} />
            Coba lagi
          </button>
        )}
      </div>
    );
  }

  if (!data) return null;

  if (data.statusData === "kosong") {
    return (
      <div className="y-banner y-banner-kuning" role="status">
        <AlertTriangle size={22} />
        <div className="y-banner-isi">
          <strong>Belum ada laporan bulanan pada periode ini</strong>
          <p>
            Data kas, SPP, dan akademik untuk {data.filter.namaCakupan} pada {data.filter.labelBulan} belum
            tersedia. Nilai tidak ditampilkan sebagai nol agar tidak menyesatkan.
          </p>
        </div>
      </div>
    );
  }

  if (data.statusData === "sebagian") {
    const daftarBagianKurang = [];
    if (!data.cakupan.kas.lengkap) {
      daftarBagianKurang.push(
        `Keuangan (${data.cakupan.kas.label}; belum masuk: ${data.cakupan.kas.sekolahKurang.join(", ")})`,
      );
    }
    if (!data.cakupan.spp.lengkap) {
      daftarBagianKurang.push(
        `SPP (${data.cakupan.spp.label}; belum masuk: ${data.cakupan.spp.sekolahKurang.join(", ")})`,
      );
    }
    if (!data.cakupan.akademik.lengkap) {
      daftarBagianKurang.push(
        `Akademik (${data.cakupan.akademik.label}; belum masuk: ${data.cakupan.akademik.sekolahKurang.join(", ")})`,
      );
    }

    return (
      <div className="y-banner y-banner-kuning" role="status">
        <AlertTriangle size={22} />
        <div className="y-banner-isi">
          <strong>Sebagian laporan sekolah belum lengkap</strong>
          <p>
            {daftarBagianKurang.join(" · ")}. Total gabungan penuh disembunyikan agar tidak keliru dibaca sebagai 0
            rupiah atau cakupan penuh.
          </p>
        </div>
      </div>
    );
  }

  if (sedangMemuat) {
    return (
      <div className="y-banner y-banner-biru" role="status" aria-live="polite">
        <RefreshCw size={18} className="y-putar" />
        <span>Memperbarui data sesuai filter baru…</span>
      </div>
    );
  }

  return null;
}

// =========================================================================
// 4. Panel Peringatan "Perlu Perhatian"
// =========================================================================

export function PanelPerhatian({
  peringatan = [],
  statusData = "lengkap",
  batas = 3,
  onPilihAksi,
  onLihatSemua,
  judul = "Perlu perhatian",
  subjudul,
}) {
  const daftarDitampilkan = batas ? peringatan.slice(0, batas) : peringatan;
  const jumlahSisa = Math.max(0, peringatan.length - daftarDitampilkan.length);

  return (
    <section className="y-seksi y-panel-perhatian" aria-label={judul}>
      <div className="y-seksi-kepala">
        <div>
          <h2>{judul}</h2>
          <p className="y-subjudul">
            {subjudul ||
              "Diurutkan dari kondisi paling penting per sekolah (tidak tertutup oleh total gabungan yayasan)."}
          </p>
        </div>

        {peringatan.length > 0 && onLihatSemua && (
          <button type="button" className="y-btn-tautan" onClick={onLihatSemua}>
            {jumlahSisa > 0
              ? `Lihat semua (${peringatan.length} temuan)`
              : `Lihat semua (${peringatan.length})`}
          </button>
        )}
      </div>

      {peringatan.length === 0 ? (
        <div className="y-aman-kotak" role="status">
          <CheckCircle2 size={22} />
          <div>
            <strong>
              {statusData === "lengkap"
                ? "Tidak ada peringatan pada periode ini"
                : "Belum ada data untuk diperiksa"}
            </strong>
            <p>
              {statusData === "lengkap"
                ? "Seluruh sekolah pada cakupan ini memiliki data lengkap serta berada dalam batas ambang yang ditetapkan."
                : "Laporan bulanan belum tersedia pada pilihan ini."}
            </p>
          </div>
        </div>
      ) : (
        <div className="y-daftar-perhatian">
          {daftarDitampilkan.map((item) => {
            const tingkatTinggi = item.tingkat === "tinggi";
            return (
              <article key={item.id} className={`y-item-perhatian y-tingkat-${item.tingkat}`}>
                <div className="y-item-perhatian-kiri">
                  <div className="y-baris-badge">
                    <span className={`y-badge y-badge-${tingkatTinggi ? "merah" : "kuning"}`}>
                      {tingkatTinggi ? <AlertCircle size={15} /> : <AlertTriangle size={15} />}
                      {tingkatTinggi ? "Penting" : "Perlu ditinjau"}
                    </span>
                    <span className="y-meta-label">{item.sekolahNama}</span>
                    <span className="y-meta-label">· {item.periodeLabel}</span>
                  </div>
                  <h3>{item.judul}</h3>
                  <p>{item.penjelasan}</p>
                </div>

                <div className="y-item-perhatian-kanan">
                  <strong className="y-angka-perhatian">{item.angkaUtama}</strong>
                  <button
                    type="button"
                    className={tingkatTinggi ? "y-btn-utama" : "y-btn-sekunder"}
                    onClick={() => onPilihAksi(item)}
                  >
                    {item.labelAksi}
                    <ArrowRight size={17} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {jumlahSisa > 0 && onLihatSemua && (
        <div className="y-perhatian-kaki">
          <span>Masih ada {jumlahSisa} temuan lain pada periode ini.</span>
          <button type="button" className="y-btn-tautan" onClick={onLihatSemua}>
            Tampilkan semua peringatan
          </button>
        </div>
      )}
    </section>
  );
}

// =========================================================================
// 5. Tabel Kondisi Sekolah (Desktop & Tampilan Kartu Mobile)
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
            Ringkasan operasional per sekolah pada {periodeLabel}. Tabel ini untuk pengecekan cepat, bukan peringkat
            mutu antar jenjang.
          </p>
        </div>

        <label className="y-sort-wrap">
          <ArrowUpDown size={17} />
          <span>Urutkan</span>
          <select
            aria-label="Urutkan tabel kondisi sekolah"
            value={urutan}
            onChange={(e) => setUrutan(e.target.value)}
          >
            <option value="default">Urutan yayasan (SMK–SD)</option>
            <option value="perhatian">Perlu perhatian dulu</option>
            <option value="kas-terendah">Selisih kas terendah</option>
            <option value="kehadiran-terendah">Kehadiran terendah</option>
            <option value="tunggakan-terbesar">Tunggakan SPP terbesar</option>
            <option value="siswa-terbanyak">Jumlah siswa terbanyak</option>
          </select>
        </label>
      </div>

      {/* Tampilan tabel untuk layar desktop */}
      <div className="y-tabel-desktop">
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

      {/* Tampilan daftar kartu untuk layar ponsel (tanpa scroll horizontal) */}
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
                <dd className={isAngka(sekolah.selisihKas) && sekolah.selisihKas < 0 ? "y-teks-merah" : "y-teks-hijau"}>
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
              <ArrowRight size={17} />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
