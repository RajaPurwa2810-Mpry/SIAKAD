// Komponen antarmuka bersama untuk Dashboard Yayasan:
// dialog aksesibel (Escape + kembalikan fokus), filter periode, panel peringatan, dan tabel kondisi sekolah.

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

export function DialogAksesibel({ terbuka, judul, onTutup, children, lebar = "sedang" }) {
  const tombolTutupRef = useRef(null);
  const fokusSebelumnyaRef = useRef(null);

  useEffect(() => {
    if (!terbuka) return;
    fokusSebelumnyaRef.current = document.activeElement;
    const idTimer = setTimeout(() => {
      tombolTutupRef.current?.focus();
    }, 0);
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onTutup();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(idTimer);
      document.removeEventListener("keydown", onKeyDown);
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
              {pilihan.sekolah.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.jenjang})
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
            {pilihan.tahunAjaran.map((th) => (
              <option key={th} value={th}>
                {th}
              </option>
            ))}
          </select>
        </label>
        <label className="y-field">
          <span>Bulan laporan</span>
          <select
            aria-label="Pilih bulan laporan"
            value={filter.bulan}
            disabled={sedangMemuat || !bulanTersedia.length}
            onChange={(e) => onUbahFilter({ bulan: e.target.value })}
          >
            {bulanTersedia.map((b) => (
              <option key={b.kode} value={b.kode}>
                {b.label}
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
    const bagian = [];
    if (!data.cakupan.kas.lengkap)
      bagian.push(`Keuangan (${data.cakupan.kas.label}; belum masuk: ${data.cakupan.kas.sekolahKurang.join(", ")})`);
    if (!data.cakupan.spp.lengkap)
      bagian.push(`SPP (${data.cakupan.spp.label}; belum masuk: ${data.cakupan.spp.sekolahKurang.join(", ")})`);
    if (!data.cakupan.akademik.lengkap)
      bagian.push(
        `Akademik (${data.cakupan.akademik.label}; belum masuk: ${data.cakupan.akademik.sekolahKurang.join(", ")})`,
      );
    return (
      <div className="y-banner y-banner-kuning" role="status">
        <AlertTriangle size={22} />
        <div className="y-banner-isi">
          <strong>Sebagian laporan sekolah belum lengkap</strong>
          <p>
            {bagian.join(" · ")}. Total gabungan penuh disembunyikan agar tidak keliru dibaca sebagai 0 rupiah atau
            cakupan penuh.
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

export function PanelPerhatian({
  peringatan = [],
  statusData = "lengkap",
  batas = 3,
  onPilihAksi,
  onLihatSemua,
  judul = "Perlu perhatian",
  subjudul,
}) {
  const ditampilkan = batas ? peringatan.slice(0, batas) : peringatan;
  const sisa = Math.max(0, peringatan.length - ditampilkan.length);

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
            {sisa > 0 ? `Lihat semua (${peringatan.length} temuan)` : `Lihat semua (${peringatan.length})`}
          </button>
        )}
      </div>

      {!peringatan.length ? (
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
                ? "Seluruh sekolah pada cakupan ini memiliki data lengkap serta berada dalam batas ambang simulasi."
                : "Laporan bulanan belum tersedia pada pilihan ini."}
            </p>
          </div>
        </div>
      ) : (
        <div className="y-daftar-perhatian">
          {ditampilkan.map((p) => (
            <article
              key={p.id}
              className={`y-item-perhatian y-tingkat-${p.tingkat}`}
            >
              <div className="y-item-perhatian-kiri">
                <div className="y-baris-badge">
                  <span className={`y-badge y-badge-${p.tingkat === "tinggi" ? "merah" : "kuning"}`}>
                    {p.tingkat === "tinggi" ? <AlertCircle size={15} /> : <AlertTriangle size={15} />}
                    {p.tingkat === "tinggi" ? "Penting" : "Perlu ditinjau"}
                  </span>
                  <span className="y-meta-label">{p.sekolahNama}</span>
                  <span className="y-meta-label">· {p.periodeLabel}</span>
                </div>
                <h3>{p.judul}</h3>
                <p>{p.penjelasan}</p>
              </div>
              <div className="y-item-perhatian-kanan">
                <strong className="y-angka-perhatian">{p.angkaUtama}</strong>
                <button
                  type="button"
                  className={p.tingkat === "tinggi" ? "y-btn-utama" : "y-btn-sekunder"}
                  onClick={() => onPilihAksi(p)}
                >
                  {p.labelAksi}
                  <ArrowRight size={17} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {sisa > 0 && onLihatSemua && (
        <div className="y-perhatian-kaki">
          <span>Masih ada {sisa} temuan lain pada periode ini.</span>
          <button type="button" className="y-btn-tautan" onClick={onLihatSemua}>
            Tampilkan semua peringatan
          </button>
        </div>
      )}
    </section>
  );
}

export function TabelKondisiSekolah({ daftar = [], periodeLabel, onLihatSekolah }) {
  const [urut, setUrut] = useState("default");

  const terurut = useMemo(() => {
    const salinan = [...daftar];
    const prioritasStatus = { "data-kurang": 0, penting: 1, "perlu-ditinjau": 2, aman: 3 };
    if (urut === "perhatian") {
      salinan.sort((a, b) => (prioritasStatus[a.status] ?? 9) - (prioritasStatus[b.status] ?? 9));
    } else if (urut === "kas-terendah") {
      salinan.sort((a, b) => (a.selisihKas ?? Infinity) - (b.selisihKas ?? Infinity));
    } else if (urut === "kehadiran-terendah") {
      salinan.sort((a, b) => (a.kehadiranPersen ?? Infinity) - (b.kehadiranPersen ?? Infinity));
    } else if (urut === "tunggakan-terbesar") {
      salinan.sort((a, b) => (b.menunggakRupiah ?? -1) - (a.menunggakRupiah ?? -1));
    } else if (urut === "siswa-terbanyak") {
      salinan.sort((a, b) => (b.siswa ?? -1) - (a.siswa ?? -1));
    }
    return salinan;
  }, [daftar, urut]);

  const kelasBadge = (st) => {
    if (st === "penting" || st === "data-kurang") return "y-badge-merah";
    if (st === "perlu-ditinjau") return "y-badge-kuning";
    return "y-badge-hijau";
  };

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
          <select aria-label="Urutkan tabel kondisi sekolah" value={urut} onChange={(e) => setUrut(e.target.value)}>
            <option value="default">Urutan yayasan (SMK–SD)</option>
            <option value="perhatian">Perlu perhatian dulu</option>
            <option value="kas-terendah">Selisih kas terendah</option>
            <option value="kehadiran-terendah">Kehadiran terendah</option>
            <option value="tunggakan-terbesar">Tunggakan SPP terbesar</option>
            <option value="siswa-terbanyak">Jumlah siswa terbanyak</option>
          </select>
        </label>
      </div>

      {/* Tabel desktop */}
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
            {terurut.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.nama}</strong>
                  <small>{s.jenjang} · {formatAngka(s.rombel)} rombel</small>
                </td>
                <td className="y-kanan y-angka">{formatAngka(s.siswa)}</td>
                <td className="y-kanan y-angka">{formatAngka(s.guru)}</td>
                <td className="y-kanan y-angka">
                  {formatPersen(s.kehadiranPersen)}
                  {isAngka(s.kehadiranDeltaPp) && (
                    <small className={s.kehadiranDeltaPp < -2 ? "y-teks-kuning" : ""}>
                      {s.kehadiranDeltaPp > 0 ? "+" : ""}
                      {s.kehadiranDeltaPp.toFixed(1).replace(".", ",")} pp
                    </small>
                  )}
                </td>
                <td className="y-kanan y-angka">
                  <span
                    className={
                      !isAngka(s.selisihKas)
                        ? "y-teks-redup"
                        : s.selisihKas < 0
                          ? "y-teks-merah"
                          : "y-teks-hijau"
                    }
                  >
                    {isAngka(s.selisihKas)
                      ? `${s.selisihKas > 0 ? "+" : ""}${formatRupiahSingkat(s.selisihKas)}`
                      : "Belum tersedia"}
                  </span>
                  {isAngka(s.selisihKas) && <small>{formatRupiah(s.selisihKas)}</small>}
                </td>
                <td>
                  <span className={`y-badge ${kelasBadge(s.status)}`}>{s.labelStatus}</span>
                  <small className="y-alasan-tabel">{s.alasanStatus}</small>
                </td>
                <td className="y-kanan">
                  <button
                    type="button"
                    className="y-btn-sekunder y-btn-padat"
                    onClick={() => onLihatSekolah(s.id)}
                  >
                    Lihat sekolah
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Daftar kartu mobile (tanpa scroll horizontal halaman) */}
      <div className="y-daftar-mobile">
        {terurut.map((s) => (
          <article key={s.id} className="y-kartu-sekolah-hp">
            <div className="y-hp-kepala">
              <div>
                <h3>{s.nama}</h3>
                <small>{s.jenjang} · {formatAngka(s.rombel)} rombel</small>
              </div>
              <span className={`y-badge ${kelasBadge(s.status)}`}>{s.labelStatus}</span>
            </div>
            <p className="y-hp-alasan">{s.alasanStatus}</p>
            <dl className="y-hp-metrik">
              <div>
                <dt>Siswa</dt>
                <dd>{formatAngka(s.siswa)}</dd>
              </div>
              <div>
                <dt>Guru</dt>
                <dd>{formatAngka(s.guru)}</dd>
              </div>
              <div>
                <dt>Kehadiran</dt>
                <dd>{formatPersen(s.kehadiranPersen)}</dd>
              </div>
              <div>
                <dt>Selisih kas</dt>
                <dd className={isAngka(s.selisihKas) && s.selisihKas < 0 ? "y-teks-merah" : "y-teks-hijau"}>
                  {isAngka(s.selisihKas)
                    ? `${s.selisihKas > 0 ? "+" : ""}${formatRupiahSingkat(s.selisihKas)}`
                    : "Belum tersedia"}
                </dd>
              </div>
            </dl>
            <button
              type="button"
              className="y-btn-sekunder y-penuh"
              onClick={() => onLihatSekolah(s.id)}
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
