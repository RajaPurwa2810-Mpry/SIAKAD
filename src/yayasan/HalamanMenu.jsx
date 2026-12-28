// Lima halaman menu fungsional untuk Dashboard Yayasan:
// 1. HalamanDataSekolah  : daftar unit sekolah, pencarian, filter jenjang, tabel perbandingan, & detail profil
// 2. HalamanAkademik     : grafik batang horizontal per indikator + tabel angka pembentuk + fokus pasca-muat
// 3. HalamanSiswaGuru    : kartu metrik siswa/guru/rombel, grafik tren, persebaran siswa, & perbandingan sekolah
// 4. HalamanKeuangan     : ringkasan kas 5 angka, tren bulanan, kas per sekolah, rincian SPP, & fokus pasca-muat
// 5. HalamanLaporan      : pratinjau cetak A4 (PDF), catatan keterbatasan sumber, & unduh Excel (.xlsx) asli

import { useEffect, useRef, useState } from "react";
import {
  Search,
  ArrowLeft,
  ArrowRight,
  Mail,
  MapPin,
  User,
  Clock,
  Printer,
  FileSpreadsheet,
  Info,
  AlertTriangle,
} from "lucide-react";
import {
  formatAngka,
  formatDesimal,
  formatPersen,
  formatPoinPersentase,
  formatRupiah,
  formatRupiahSingkat,
  formatWaktuWib,
  isAngka,
} from "./format.js";
import { urlEksporExcel } from "./api.js";
import { PanelPerhatian, TabelKondisiSekolah } from "./KomponenUmum.jsx";
import {
  GrafikTrenSiswa,
  GrafikPersebaranSiswa,
  GrafikKasBulanan,
  GrafikStatusSpp,
  GrafikBatangHorizontal,
} from "./Grafik.jsx";
import { IstilahTooltip } from "./TooltipIstilah.jsx";

const LABEL_JENIS_LAPORAN = {
  ringkasan: "Ringkasan Yayasan",
  keuangan: "Keuangan & SPP",
  akademik: "Akademik",
  "siswa-guru": "Siswa & Guru",
};

const TAB_INDIKATOR_AKADEMIK = [
  ["kehadiran", "Kehadiran"],
  ["pengumpulan", "Pengumpulan tugas"],
  ["dinilai", "Jawaban dinilai"],
  ["nilai", "Rata-rata nilai"],
];

function kelasBadgeStatusSekolah(status) {
  if (status === "penting" || status === "data-kurang") return "y-badge-merah";
  if (status === "perlu-ditinjau") return "y-badge-kuning";
  return "y-badge-hijau";
}

function kelasWarnaPerubahan(nilai) {
  if (!isAngka(nilai)) return "";
  return nilai < 0 ? "y-teks-merah" : "y-teks-hijau";
}

function kelasWarnaSelisihKas(selisih) {
  if (!isAngka(selisih)) return "y-teks-redup";
  return selisih < 0 ? "y-teks-merah" : "y-teks-hijau";
}

function filterCocokTujuan(data, tujuanFokus) {
  if (!data || !tujuanFokus) return false;
  return (
    data.filter.sekolah === tujuanFokus.sekolah &&
    data.filter.tahunAjaran === tujuanFokus.tahunAjaran &&
    data.filter.bulan === tujuanFokus.bulan
  );
}

// =========================================================================
// 1. DATA SEKOLAH (Pencarian, Filter Jenjang, Kartu Unit, Tabel Perbandingan, & Detail)
// =========================================================================

export function HalamanDataSekolah({
  data,
  detailSekolah,
  sedangMuatDetail,
  galatDetail,
  tampilkanTooltip = true,
  onBukaDetail,
  onTutupDetail,
  onPilihAksiPeringatan,
}) {
  const [cari, setCari] = useState("");
  const [filterJenjang, setFilterJenjang] = useState("semua");

  // Tampilan rincian profil dan laporan khusus satu sekolah
  if (detailSekolah || sedangMuatDetail) {
    return (
      <div className="y-konten-utama">
        <button type="button" className="y-btn-kembali" onClick={onTutupDetail}>
          <ArrowLeft size={18} aria-hidden="true" />
          Kembali ke daftar sekolah
        </button>

        {sedangMuatDetail && !detailSekolah && <p className="y-kosong">Memuat rincian sekolah…</p>}

        {galatDetail && (
          <div className="y-banner y-banner-merah" role="alert">
            <strong>Gagal memuat detail sekolah</strong>
            <p>{galatDetail}</p>
          </div>
        )}

        {detailSekolah && (
          <>
            <section className="y-seksi y-detail-kepala">
              <div>
                <div className="y-judul-baris">
                  <h1>{detailSekolah.profilSekolah.nama}</h1>
                  <span className="y-badge y-badge-netral">{detailSekolah.profilSekolah.jenjang}</span>
                  {detailSekolah.simulasi && <span className="y-badge y-badge-kuning">Data simulasi</span>}
                </div>

                <div className="y-profil-meta">
                  <span>
                    <User size={16} aria-hidden="true" /> Kepala sekolah
                    {detailSekolah.simulasi ? " (fiktif)" : ""}:{" "}
                    <strong>{detailSekolah.profilSekolah.kepala}</strong>
                  </span>
                  {detailSekolah.profilSekolah.alamat && (
                    <span>
                      <MapPin size={16} aria-hidden="true" /> {detailSekolah.profilSekolah.alamat}
                    </span>
                  )}
                  {detailSekolah.profilSekolah.email && (
                    <span>
                      <Mail size={16} aria-hidden="true" /> {detailSekolah.profilSekolah.email}
                      {detailSekolah.simulasi ? " (kontak contoh)" : ""}
                    </span>
                  )}
                  <span>
                    <Clock size={16} aria-hidden="true" /> Diperbarui:{" "}
                    {formatWaktuWib(detailSekolah.diperbaruiTerakhir)}
                  </span>
                </div>
              </div>
            </section>

            {/* 4 Kartu ringkasan sekolah */}
            <section className="y-kpi-grid" aria-label="Ringkasan angka sekolah">
              <div className="y-kpi-kartu y-kpi-statis">
                <span className="y-kpi-atas">
                  Jumlah{" "}
                  <IstilahTooltip kunci="rombel" aktif={tampilkanTooltip}>
                    rombel
                  </IstilahTooltip>
                </span>
                <strong className="y-kpi-nilai">{formatAngka(detailSekolah.siswaGuru.rombel)} rombel</strong>
                <span className="y-kpi-konteks">Tahun ajaran {detailSekolah.filter.tahunAjaran}</span>
              </div>

              <div className="y-kpi-kartu y-kpi-statis">
                <span className="y-kpi-atas">Siswa</span>
                <strong className="y-kpi-nilai">{formatAngka(detailSekolah.siswaGuru.siswa)} siswa</strong>
                <span className="y-kpi-konteks">
                  {isAngka(detailSekolah.siswaGuru.siswaDelta)
                    ? `${detailSekolah.siswaGuru.siswaDelta >= 0 ? "+" : ""}${formatAngka(detailSekolah.siswaGuru.siswaDelta)} vs ${detailSekolah.siswaGuru.tahunSebelumnya}`
                    : "Belum ada pembanding"}
                </span>
              </div>

              <div className="y-kpi-kartu y-kpi-statis">
                <span className="y-kpi-atas">
                  Guru &amp;{" "}
                  <IstilahTooltip kunci="rasio-siswa-guru" aktif={tampilkanTooltip}>
                    rasio
                  </IstilahTooltip>
                </span>
                <strong className="y-kpi-nilai">{formatAngka(detailSekolah.siswaGuru.guru)} guru</strong>
                <span className="y-kpi-konteks">
                  {formatDesimal(detailSekolah.siswaGuru.rasioSiswaGuru)} siswa per guru · Isi rombel{" "}
                  {formatDesimal(detailSekolah.siswaGuru.rataSiswaPerRombel)}
                </span>
              </div>

              <div className="y-kpi-kartu y-kpi-statis">
                <span className="y-kpi-atas">
                  <IstilahTooltip kunci="saldo-akhir" aktif={tampilkanTooltip}>
                    Saldo kas akhir
                  </IstilahTooltip>{" "}
                  ({detailSekolah.filter.labelBulan})
                </span>
                <strong className="y-kpi-nilai">
                  {detailSekolah.kas.cakupan.lengkap
                    ? formatRupiahSingkat(detailSekolah.kas.saldoAkhir)
                    : "Belum tersedia"}
                </strong>
                <span
                  className={`y-kpi-perubahan ${
                    isAngka(detailSekolah.kas.selisih) && detailSekolah.kas.selisih < 0
                      ? "y-teks-merah"
                      : "y-teks-hijau"
                  }`}
                >
                  {isAngka(detailSekolah.kas.selisih)
                    ? `Selisih bulan: ${detailSekolah.kas.selisih >= 0 ? "+" : ""}${formatRupiah(detailSekolah.kas.selisih)}`
                    : detailSekolah.kasTerbatas ? "Baru pemasukan yang tercatat" : "Laporan kas belum masuk"}
                </span>
              </div>
            </section>

            <PanelPerhatian
              judulKustom={`Catatan perhatian — ${detailSekolah.profilSekolah.nama}`}
              peringatan={detailSekolah.peringatan}
              ringkasanPeringatan={detailSekolah.ringkasanPeringatan}
              statusData={detailSekolah.statusData}
              batas={10}
              tampilkanTooltip={tampilkanTooltip}
              onPilihAksi={onPilihAksiPeringatan}
              idPrefix="aksi-detail"
            />

            <section className="y-seksi">
              <h2>Ringkasan akademik ({detailSekolah.filter.labelBulan})</h2>
              <p className="y-subjudul">{detailSekolah.kesimpulanOtomatis.akademik}</p>
              <dl className="y-detail-metrik-grid">
                <div>
                  <dt>Kehadiran</dt>
                  <dd>{formatPersen(detailSekolah.akademik.kehadiranPersen)}</dd>
                  <small>
                    {formatAngka(detailSekolah.akademik.hadir)} /{" "}
                    {formatAngka(detailSekolah.akademik.kesempatanHadir)} kesempatan hadir
                  </small>
                </div>
                <div>
                  <dt>Pengumpulan tugas</dt>
                  <dd>{formatPersen(detailSekolah.akademik.pengumpulanPersen)}</dd>
                  <small>
                    {formatAngka(detailSekolah.akademik.jawabanMasuk)} /{" "}
                    {formatAngka(detailSekolah.akademik.tugasWajib)} tugas wajib
                  </small>
                </div>
                <div>
                  <dt>Jawaban sudah dinilai</dt>
                  <dd>{formatPersen(detailSekolah.akademik.proporsiDinilaiPersen)}</dd>
                  <small>
                    {formatAngka(detailSekolah.akademik.jawabanDinilai)} /{" "}
                    {formatAngka(detailSekolah.akademik.jawabanMasuk)} jawaban masuk
                  </small>
                </div>
                <div>
                  <dt>Rata-rata nilai</dt>
                  <dd>{formatDesimal(detailSekolah.akademik.rataNilai)}</dd>
                  <small>Total skor {formatAngka(detailSekolah.akademik.totalSkor)}</small>
                </div>
              </dl>
            </section>

            <div className="y-baris-visual y-baris-visual-2">
              <GrafikTrenSiswa
                tren={detailSekolah.grafik.trenSiswa}
                daftarSekolah={[detailSekolah.profilSekolah]}
                kesimpulan={detailSekolah.kesimpulanOtomatis.siswa}
                modeTunggal
              />
              <GrafikKasBulanan
                seri={detailSekolah.grafik.kasBulanan}
                ringkasanKas={detailSekolah.kas}
                tahunAjaran={detailSekolah.filter.tahunAjaran}
                kesimpulan={detailSekolah.kesimpulanOtomatis.keuangan}
              />
            </div>

            <GrafikStatusSpp
              spp={detailSekolah.spp}
              periodeLabel={detailSekolah.filter.labelBulan}
              kesimpulan={detailSekolah.kesimpulanOtomatis.spp}
            />
          </>
        )}
      </div>
    );
  }

  // Tampilan daftar kartu semua sekolah + tabel perbandingan kondisi sekolah
  const daftar = data?.tabelSekolah || [];
  const kataBersih = cari.trim().toLowerCase();
  const daftarJenjangUnik = Array.from(new Set(daftar.map((s) => s.jenjang)));
  const daftarTersaring = daftar.filter((sekolah) => {
    const cocokJenjang = filterJenjang === "semua" || sekolah.jenjang === filterJenjang;
    const cocokCari =
      !kataBersih ||
      sekolah.nama.toLowerCase().includes(kataBersih) ||
      sekolah.jenjang.toLowerCase().includes(kataBersih) ||
      sekolah.kepala.toLowerCase().includes(kataBersih);
    return cocokJenjang && cocokCari;
  });

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala">
        <h1>Data Sekolah</h1>
        <p className="y-subjudul">
          Daftar dan perbandingan unit pendidikan di bawah {data?.yayasan} pada periode {data?.filter.labelBulan}.
          Pilih sekolah untuk membuka profil dan laporan lengkapnya.
        </p>
      </div>

      <section className="y-alat-baris" aria-label="Cari dan saring sekolah">
        <label className="y-cari-kotak">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label="Cari nama sekolah, jenjang, atau kepala sekolah"
            placeholder="Cari nama sekolah, jenjang, atau kepala sekolah..."
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
        </label>

        <div className="y-jenjang-pil" role="group" aria-label="Saring berdasarkan jenjang">
          {["semua", ...daftarJenjangUnik].map((jenjang) => (
            <button
              key={jenjang}
              type="button"
              className="y-btn-pil"
              aria-pressed={filterJenjang === jenjang}
              onClick={() => setFilterJenjang(jenjang)}
            >
              {jenjang === "semua" ? "Semua jenjang" : jenjang}
            </button>
          ))}
        </div>
      </section>

      {daftarTersaring.length === 0 ? (
        <p className="y-kosong">Sekolah tidak ditemukan dengan kata kunci atau jenjang tersebut.</p>
      ) : (
        <>
          <div className="y-sekolah-grid">
            {daftarTersaring.map((sekolah) => (
              <article key={sekolah.id} className="y-kartu-unit">
                <div className="y-kartu-unit-atas">
                  <div>
                    <span className="y-badge y-badge-netral">{sekolah.jenjang}</span>
                    <h2>{sekolah.nama}</h2>
                    <p className="y-subjudul">
                      Kepala sekolah{data?.simulasi ? " (fiktif)" : ""}: {sekolah.kepala}
                    </p>
                  </div>
                  <span className={`y-badge ${kelasBadgeStatusSekolah(sekolah.status)}`}>
                    {sekolah.labelStatus}
                  </span>
                </div>

                <dl className="y-unit-angka">
                  <div>
                    <dt>Siswa</dt>
                    <dd>{formatAngka(sekolah.siswa)}</dd>
                  </div>
                  <div>
                    <dt>Guru</dt>
                    <dd>{formatAngka(sekolah.guru)}</dd>
                  </div>
                  <div>
                    <dt>
                      <IstilahTooltip kunci="rombel" aktif={tampilkanTooltip}>
                        Rombel
                      </IstilahTooltip>
                    </dt>
                    <dd>{formatAngka(sekolah.rombel)}</dd>
                  </div>
                  <div>
                    <dt>Kehadiran</dt>
                    <dd>{formatPersen(sekolah.kehadiranPersen)}</dd>
                  </div>
                </dl>

                <p className="y-unit-status-teks">{sekolah.alasanStatus}</p>

                <div className="y-kartu-unit-bawah">
                  <small>Diperbarui: {formatWaktuWib(sekolah.diperbaruiPada)}</small>
                  <button type="button" className="y-btn-sekunder" onClick={() => onBukaDetail(sekolah.id)}>
                    Buka detail <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          <TabelKondisiSekolah
            daftar={daftarTersaring}
            periodeLabel={data?.filter.labelBulan || ""}
            onLihatSekolah={onBukaDetail}
          />
        </>
      )}
    </div>
  );
}

// =========================================================================
// 2. AKADEMIK (Grafik Batang Horizontal + Indikator + Fokus Pasca-Muat)
// =========================================================================

export function HalamanAkademik({
  data,
  tujuanFokus,
  onFokusSelesai,
  tampilkanTooltip = true,
}) {
  const [indikator, setIndikator] = useState("kehadiran");
  const [sorotAktif, setSorotAktif] = useState(false);
  const seksiIndikatorRef = useRef(null);
  const headingIndikatorRef = useRef(null);

  // Gulir dan arahkan fokus ke bagian indikator akademik hanya setelah data sesuai filter selesai dimuat
  useEffect(() => {
    if (!tujuanFokus || tujuanFokus.menu !== "akademik") return;
    if (!filterCocokTujuan(data, tujuanFokus)) return;

    if (tujuanFokus.bagian === "kehadiran") {
      setIndikator("kehadiran");
    }
    setSorotAktif(true);

    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        seksiIndikatorRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
        headingIndikatorRef.current?.focus({ preventScroll: true });
        onFokusSelesai?.(tujuanFokus.token);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [data, tujuanFokus, onFokusSelesai]);

  if (!data) return null;

  const ak = data.akademik;
  const aktif = ak.cakupan.lengkap ? ak : ak.subtotalTersedia;

  const definisiIndikator = {
    kehadiran: {
      judul: "Tingkat kehadiran siswa",
      satuan: "%",
      ambang: data.aturanPeringatan.kehadiranMinPersen,
      maks: 100,
      nilaiGabungan: aktif?.kehadiranPersen ?? null,
      pembentukGabungan: aktif
        ? `${formatAngka(aktif.hadir)} hadir dari ${formatAngka(aktif.kesempatanHadir)} kesempatan hadir`
        : "Belum ada data",
      perubahanGabungan: ak.pembandingBulanLalu
        ? `${formatPoinPersentase(ak.pembandingBulanLalu.kehadiranPp)} dibanding ${ak.pembandingBulanLalu.labelBulan}`
        : "Belum ada pembanding bulan sebelumnya",
      rumus: ak.penjelasanRumus.kehadiran,
      items: ak.perSekolah.map((s) => ({
        id: s.id,
        nama: s.nama,
        nilai: s.kehadiranPersen,
        keteranganPembentuk: s.tersedia
          ? `${formatAngka(s.hadir)} / ${formatAngka(s.kesempatanHadir)} kesempatan hadir`
          : "Data akademik belum tersedia",
        perubahanTeks: isAngka(s.perubahanBulanLalu?.kehadiranPp)
          ? `${formatPoinPersentase(s.perubahanBulanLalu.kehadiranPp)} dibanding bulan sebelumnya`
          : "",
      })),
    },
    pengumpulan: {
      judul: "Pengumpulan tugas",
      satuan: "%",
      ambang: null,
      maks: 100,
      nilaiGabungan: aktif?.pengumpulanPersen ?? null,
      pembentukGabungan: aktif
        ? `${formatAngka(aktif.jawabanMasuk)} jawaban masuk dari ${formatAngka(aktif.tugasWajib)} tugas wajib`
        : "Belum ada data",
      perubahanGabungan: ak.pembandingBulanLalu
        ? `${formatPoinPersentase(ak.pembandingBulanLalu.pengumpulanPp)} dibanding ${ak.pembandingBulanLalu.labelBulan}`
        : "Belum ada pembanding bulan sebelumnya",
      rumus: ak.penjelasanRumus.pengumpulan,
      items: ak.perSekolah.map((s) => ({
        id: s.id,
        nama: s.nama,
        nilai: s.pengumpulanPersen,
        keteranganPembentuk: s.tersedia
          ? `${formatAngka(s.jawabanMasuk)} / ${formatAngka(s.tugasWajib)} tugas wajib`
          : "Data akademik belum tersedia",
        perubahanTeks: isAngka(s.perubahanBulanLalu?.pengumpulanPp)
          ? `${formatPoinPersentase(s.perubahanBulanLalu.pengumpulanPp)} dibanding bulan sebelumnya`
          : "",
      })),
    },
    dinilai: {
      judul: "Proporsi jawaban yang sudah dinilai",
      satuan: "%",
      ambang: null,
      maks: 100,
      nilaiGabungan: aktif?.proporsiDinilaiPersen ?? null,
      pembentukGabungan: aktif
        ? `${formatAngka(aktif.jawabanDinilai)} dinilai dari ${formatAngka(aktif.jawabanMasuk)} jawaban masuk`
        : "Belum ada data",
      perubahanGabungan: ak.pembandingBulanLalu
        ? `${formatPoinPersentase(ak.pembandingBulanLalu.dinilaiPp)} dibanding ${ak.pembandingBulanLalu.labelBulan}`
        : "Belum ada pembanding bulan sebelumnya",
      rumus: ak.penjelasanRumus.dinilai,
      items: ak.perSekolah.map((s) => ({
        id: s.id,
        nama: s.nama,
        nilai: s.proporsiDinilaiPersen,
        keteranganPembentuk: s.tersedia
          ? `${formatAngka(s.jawabanDinilai)} / ${formatAngka(s.jawabanMasuk)} jawaban masuk`
          : "Data akademik belum tersedia",
        perubahanTeks: isAngka(s.perubahanBulanLalu?.dinilaiPp)
          ? `${formatPoinPersentase(s.perubahanBulanLalu.dinilaiPp)} dibanding bulan sebelumnya`
          : "",
      })),
    },
    nilai: {
      judul: "Rata-rata nilai tugas & ujian",
      satuan: " poin",
      ambang: null,
      maks: 100,
      nilaiGabungan: aktif?.rataNilai ?? null,
      pembentukGabungan: aktif
        ? `Total skor ${formatAngka(aktif.totalSkor)} dibagi ${formatAngka(aktif.jawabanDinilai)} jawaban dinilai`
        : "Belum ada data",
      perubahanGabungan:
        ak.pembandingBulanLalu && isAngka(ak.pembandingBulanLalu.rataNilai)
          ? `${ak.pembandingBulanLalu.rataNilai >= 0 ? "+" : ""}${formatDesimal(ak.pembandingBulanLalu.rataNilai)} poin dibanding ${ak.pembandingBulanLalu.labelBulan}`
          : "Belum ada pembanding bulan sebelumnya",
      rumus: ak.penjelasanRumus.rataNilai,
      items: ak.perSekolah.map((s) => ({
        id: s.id,
        nama: s.nama,
        nilai: s.rataNilai,
        keteranganPembentuk: s.tersedia
          ? `Skor ${formatAngka(s.totalSkor)} / ${formatAngka(s.jawabanDinilai)} jawaban dinilai`
          : "Data akademik belum tersedia",
        perubahanTeks: isAngka(s.perubahanBulanLalu?.rataNilai)
          ? `${s.perubahanBulanLalu.rataNilai >= 0 ? "+" : ""}${formatDesimal(s.perubahanBulanLalu.rataNilai)} poin dibanding bulan sebelumnya`
          : "",
      })),
    },
  };

  const dipilih = definisiIndikator[indikator];
  const konteks = {
    kehadiran: data.kesimpulanOtomatis.akademik,
    pengumpulan: "Berapa banyak tugas wajib yang sudah dikumpulkan siswa?",
    dinilai: "Dari semua jawaban yang masuk, berapa banyak yang sudah dinilai guru?",
    nilai: "Rata-rata ini hanya mencakup jawaban yang sudah dinilai pada periode terpilih.",
  };

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala">
        <h1>Akademik</h1>
        <p className="y-subjudul">
          {data.filter.namaCakupan} · {data.filter.labelBulan}. Pilih indikator untuk melihat rinciannya.
        </p>
      </div>

      <section
        ref={seksiIndikatorRef}
        id="bagian-kehadiran"
        className={`y-seksi y-bagian-target ${sorotAktif ? "y-seksi-sorot" : ""}`}
      >
        <div className="y-seksi-kepala">
          <div>
            <h2 ref={headingIndikatorRef} tabIndex={-1}>
              {dipilih.judul}
            </h2>
            <p className="y-subjudul">{konteks[indikator]}</p>
          </div>

          <div className="y-tab-baris" role="tablist" aria-label="Pilih indikator akademik">
            {TAB_INDIKATOR_AKADEMIK.map(([kode, label]) => (
              <button
                key={kode}
                type="button"
                role="tab"
                aria-selected={indikator === kode}
                className="y-btn-pil"
                onClick={() => {
                  setSorotAktif(false);
                  setIndikator(kode);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="y-sorotan-angka">
          <div>
            <small>
              {dipilih.judul}{" "}
              {!ak.cakupan.lengkap ? `(${ak.cakupan.label})` : `· ${data.filter.namaCakupan}`}
            </small>
            <strong className="y-angka-besar">
              {isAngka(dipilih.nilaiGabungan)
                ? dipilih.satuan === "%"
                  ? formatPersen(dipilih.nilaiGabungan)
                  : `${formatDesimal(dipilih.nilaiGabungan)} / 100`
                : "Belum ada data"}
            </strong>
          </div>

          <div>
            <p>
              <strong>Dasar perhitungan:</strong> {dipilih.pembentukGabungan}
            </p>
            <p className="y-subjudul">
              {dipilih.perubahanGabungan}{" "}
              {indikator !== "nilai" && tampilkanTooltip && (
                <>
                  (
                  <IstilahTooltip kunci="poin-persentase" aktif={tampilkanTooltip}>
                    apa itu poin persentase?
                  </IstilahTooltip>
                  )
                </>
              )}
            </p>
          </div>
        </div>

        <GrafikBatangHorizontal
          items={dipilih.items}
          satuan={dipilih.satuan}
          ambang={dipilih.ambang}
          nilaiMaks={dipilih.maks}
        />

        <div className="y-kotak-penjelasan">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Cara membaca indikator ini</strong>
            <p>{dipilih.rumus}</p>
            {indikator === "kehadiran" && (
              <p>Jika kehadiran di bawah {dipilih.ambang}%, periksa kelengkapan absensi dan tanyakan kendala kehadiran kepada sekolah.</p>
            )}
          </div>
        </div>
      </section>

      <section className="y-seksi">
        <h2>Rincian akademik per sekolah</h2>
        <div className="y-tabel-bungkus">
          <table className="y-tabel">
            <thead>
              <tr>
                <th>Sekolah</th>
                <th className="y-kanan">Kehadiran</th>
                <th className="y-kanan">Pengumpulan</th>
                <th className="y-kanan">Jawaban dinilai</th>
                <th className="y-kanan">Rata-rata nilai</th>
              </tr>
            </thead>
            <tbody>
              {ak.perSekolah.map((sekolah) => (
                <tr key={sekolah.id}>
                  <td>
                    <strong>{sekolah.nama}</strong>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatPersen(sekolah.kehadiranPersen)}
                    <small>
                      {formatAngka(sekolah.hadir)} / {formatAngka(sekolah.kesempatanHadir)}
                    </small>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatPersen(sekolah.pengumpulanPersen)}
                    <small>
                      {formatAngka(sekolah.jawabanMasuk)} / {formatAngka(sekolah.tugasWajib)}
                    </small>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatPersen(sekolah.proporsiDinilaiPersen)}
                    <small>
                      {formatAngka(sekolah.jawabanDinilai)} / {formatAngka(sekolah.jawabanMasuk)}
                    </small>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatDesimal(sekolah.rataNilai)}
                    <small>Skor {formatAngka(sekolah.totalSkor)}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// =========================================================================
// 3. SISWA & GURU (KPI Tahunan, Rasio, Grafik Tren + Persebaran, & Perbandingan)
// =========================================================================

export function HalamanSiswaGuru({
  data,
  daftarSekolah,
  tampilkanTooltip = true,
  onPilihSekolah,
}) {
  if (!data) return null;

  const sg = data.siswaGuru;
  const modeTunggal = data.filter.sekolah !== "semua";

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala">
        <h1>Siswa &amp; Guru</h1>
        <p className="y-subjudul">
          Komposisi siswa, guru, rombel, dan rasio untuk {data.filter.namaCakupan} pada tahun ajaran {sg.tahunAjaran}.
        </p>
      </div>

      <section className="y-kpi-grid" aria-label="Angka utama siswa dan guru">
        <div className="y-kpi-kartu y-kpi-statis">
          <span className="y-kpi-atas">Jumlah siswa</span>
          <strong className="y-kpi-nilai">{formatAngka(sg.siswa)} siswa</strong>
          <span
            className={`y-kpi-perubahan ${isAngka(sg.siswaDelta) && sg.siswaDelta < 0 ? "y-teks-merah" : "y-teks-hijau"}`}
          >
            {isAngka(sg.siswaDelta)
              ? `${sg.siswaDelta >= 0 ? "+" : ""}${formatAngka(sg.siswaDelta)} (${sg.siswaDelta >= 0 ? "+" : ""}${formatPersen(sg.siswaDeltaPersen)}) vs ${sg.tahunSebelumnya}`
              : "Belum ada pembanding"}
          </span>
        </div>

        <div className="y-kpi-kartu y-kpi-statis">
          <span className="y-kpi-atas">Jumlah guru</span>
          <strong className="y-kpi-nilai">{formatAngka(sg.guru)} guru</strong>
          <span className="y-kpi-konteks">
            {isAngka(sg.guruDelta)
              ? `${sg.guruDelta >= 0 ? "+" : ""}${formatAngka(sg.guruDelta)} guru vs ${sg.tahunSebelumnya}`
              : `Tahun ajaran ${sg.tahunAjaran}`}
          </span>
        </div>

        <div className="y-kpi-kartu y-kpi-statis">
          <span className="y-kpi-atas">
            Jumlah{" "}
            <IstilahTooltip kunci="rombel" aktif={tampilkanTooltip}>
              rombel
            </IstilahTooltip>
          </span>
          <strong className="y-kpi-nilai">{formatAngka(sg.rombel)} rombel</strong>
          <span className="y-kpi-konteks">Rata-rata isi: {formatDesimal(sg.rataSiswaPerRombel)} siswa/rombel</span>
        </div>

        <div className="y-kpi-kartu y-kpi-statis">
          <span className="y-kpi-atas">
            <IstilahTooltip kunci="rasio-siswa-guru" aktif={tampilkanTooltip}>
              Rasio siswa per guru
            </IstilahTooltip>
          </span>
          <strong className="y-kpi-nilai">{isAngka(sg.rasioSiswaGuru) ? `${formatDesimal(sg.rasioSiswaGuru)} siswa per guru` : "Belum ada data"}</strong>
          <span className="y-kpi-konteks">Total siswa dibagi total guru</span>
        </div>
      </section>

      <div className="y-kotak-penjelasan">
        <Info size={18} aria-hidden="true" />
        <div>
          <strong>Apa bedanya jumlah siswa per guru dan isi rombel?</strong>
          <p>{sg.penjelasanRasio}</p>
        </div>
      </div>

      <div className="y-baris-visual y-baris-visual-1">
        <GrafikTrenSiswa
          tren={data.grafik.trenSiswa}
          daftarSekolah={daftarSekolah}
          kesimpulan={data.kesimpulanOtomatis.siswa}
          modeTunggal={modeTunggal}
        />
        <GrafikPersebaranSiswa
          persebaran={data.grafik.persebaranSiswa}
          tahunAjaran={sg.tahunAjaran}
          onPilihSekolah={onPilihSekolah}
        />
      </div>

      <section className="y-seksi">
        <h2>Perbandingan antar sekolah ({sg.tahunAjaran})</h2>
        <div className="y-tabel-bungkus">
          <table className="y-tabel">
            <thead>
              <tr>
                <th>Sekolah</th>
                <th className="y-kanan">Siswa ({sg.tahunAjaran})</th>
                <th className="y-kanan">Perubahan vs {sg.tahunSebelumnya || "tahun lalu"}</th>
                <th className="y-kanan">Guru</th>
                <th className="y-kanan">Rombel</th>
                <th className="y-kanan">Siswa / Guru</th>
                <th className="y-kanan">Rata-rata isi rombel</th>
              </tr>
            </thead>
            <tbody>
              {sg.perSekolah.map((sekolah) => (
                <tr key={sekolah.id}>
                  <td>
                    <strong>{sekolah.nama}</strong>
                    <small>{sekolah.jenjang}</small>
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(sekolah.siswa)}</td>
                  <td className={`y-kanan y-angka ${kelasWarnaPerubahan(sekolah.siswaDelta)}`}>
                    {isAngka(sekolah.siswaDelta)
                      ? `${sekolah.siswaDelta >= 0 ? "+" : ""}${formatAngka(sekolah.siswaDelta)} (${sekolah.siswaDelta >= 0 ? "+" : ""}${formatPersen(sekolah.siswaDeltaPersen)})`
                      : "Belum ada data"}
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(sekolah.guru)}</td>
                  <td className="y-kanan y-angka">{formatAngka(sekolah.rombel)}</td>
                  <td className="y-kanan y-angka">1 : {formatDesimal(sekolah.rasioSiswaGuru)}</td>
                  <td className="y-kanan y-angka">{formatDesimal(sekolah.rataSiswaPerRombel)} siswa</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// =========================================================================
// 4. KEUANGAN & RINCIAN SPP (Dengan Gulir & Fokus Pasca-Muat)
// =========================================================================

export function HalamanKeuangan({
  data,
  tujuanFokus,
  onFokusSelesai,
  tampilkanTooltip = true,
}) {
  const [bagianTersorot, setBagianTersorot] = useState("");
  const refBagianKas = useRef(null);
  const refHeadingKas = useRef(null);
  const refBagianSpp = useRef(null);
  const refHeadingSpp = useRef(null);

  // Gulir dan arahkan fokus ke bagian Kas atau SPP hanya setelah data sesuai sekolah+periode selesai dimuat
  useEffect(() => {
    if (!tujuanFokus || tujuanFokus.menu !== "keuangan") return;
    if (!filterCocokTujuan(data, tujuanFokus)) return;

    const target = tujuanFokus.bagian === "spp" ? "spp" : "kas";
    setBagianTersorot(target);

    const seksiRef = target === "spp" ? refBagianSpp : refBagianKas;
    const headingRef = target === "spp" ? refHeadingSpp : refHeadingKas;

    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        seksiRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
        headingRef.current?.focus({ preventScroll: true });
        onFokusSelesai?.(tujuanFokus.token);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [data, tujuanFokus, onFokusSelesai]);

  if (!data) return null;

  const { kas, spp } = data;
  const kasAktif = kas.cakupan.lengkap ? kas : kas.subtotalTersedia;
  const sppAktif = spp.cakupan.lengkap ? spp : spp.subtotalTersedia;

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala">
        <h1>Keuangan &amp; SPP</h1>
        <p className="y-subjudul">
          {data.filter.namaCakupan} · {data.filter.labelBulan}. Pemasukan kas sudah mencakup pembayaran SPP.
        </p>
      </div>

      {/* Ringkasan 5 angka aliran kas */}
      <section
        ref={refBagianKas}
        id="bagian-kas"
        className={`y-seksi y-bagian-target ${bagianTersorot === "kas" ? "y-seksi-sorot" : ""}`}
        aria-label="Ringkasan arus kas"
      >
        <div className="y-seksi-kepala">
          <div>
            <h2 ref={refHeadingKas} tabIndex={-1}>
              Ringkasan kas bulan {data.filter.labelBulan}
            </h2>
            <p className="y-subjudul">
              {kas.cakupan.lengkap
                ? data.kesimpulanOtomatis.keuangan
                : kasAktif
                  ? `Menampilkan subtotal ${kasAktif.labelCakupan} (belum termasuk ${kasAktif.sekolahKurang.join(", ")}).`
                  : "Laporan kas belum tersedia pada periode ini."}
            </p>
          </div>
          {!kas.cakupan.lengkap && kasAktif && <span className="y-badge y-badge-kuning">{kasAktif.labelCakupan}</span>}
        </div>

        <dl className="y-kas-5grid">
          <div>
            <dt>Saldo awal</dt>
            <dd>{formatRupiah(kasAktif?.saldoAwal)}</dd>
          </div>
          <div>
            <dt>Pemasukan</dt>
            <dd className="y-teks-aksen">{formatRupiah(kasAktif?.pemasukan)}</dd>
          </div>
          <div>
            <dt>Pengeluaran</dt>
            <dd>{formatRupiah(kasAktif?.pengeluaran)}</dd>
          </div>
          <div>
            <dt>
              {data.kasTerbatas || !isAngka(kasAktif?.selisih) ? "Selisih kas" : kasAktif.selisih === 0 ? "Kas seimbang" : kasAktif.selisih < 0 ? (
                <IstilahTooltip kunci="defisit-kas" aktif={tampilkanTooltip}>
                  Defisit kas
                </IstilahTooltip>
              ) : (
                <IstilahTooltip kunci="surplus-kas" aktif={tampilkanTooltip}>
                  Surplus kas
                </IstilahTooltip>
              )}
            </dt>
            <dd className={isAngka(kasAktif?.selisih) && kasAktif.selisih < 0 ? "y-teks-merah" : "y-teks-hijau"}>
              {!data.kasTerbatas && isAngka(kasAktif?.selisih)
                ? `${kasAktif.selisih > 0 ? "+" : ""}${formatRupiah(kasAktif.selisih)}`
                : "Belum ada data"}
            </dd>
          </div>
          <div className="y-kas-akhir-kotak">
            <dt>
              <IstilahTooltip kunci="saldo-akhir" aktif={tampilkanTooltip}>
                Saldo kas akhir
              </IstilahTooltip>
            </dt>
            <dd>{formatRupiah(kasAktif?.saldoAkhir)}</dd>
          </div>
        </dl>

        <div className="y-kotak-penjelasan">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Mengapa saldo masih bisa positif saat defisit?</strong>
            <p>
              Jika pengeluaran melebihi pemasukan, selisihnya mengurangi saldo awal. Saldo akhir masih bisa positif.
              Pembayaran SPP sudah termasuk dalam pemasukan kas, jadi cukup dihitung sekali.
            </p>
          </div>
        </div>
      </section>

      <GrafikKasBulanan
        seri={data.grafik.kasBulanan}
        ringkasanKas={kas}
        tahunAjaran={data.filter.tahunAjaran}
        kesimpulan={data.kesimpulanOtomatis.keuangan}
      />

      {/* Tabel kas per sekolah */}
      <section className="y-seksi">
        <h2>Rincian kas per sekolah ({data.filter.labelBulan})</h2>
        <div className="y-tabel-bungkus">
          <table className="y-tabel">
            <thead>
              <tr>
                <th>Sekolah</th>
                <th className="y-kanan">Saldo awal</th>
                <th className="y-kanan">Pemasukan</th>
                <th className="y-kanan">Pengeluaran</th>
                <th className="y-kanan">Selisih kas</th>
                <th className="y-kanan">Saldo akhir</th>
              </tr>
            </thead>
            <tbody>
              {(kas.perSekolah || []).map((itemKas) => (
                <tr key={itemKas.id} className={isAngka(itemKas.selisih) && itemKas.selisih < 0 ? "y-baris-merah" : ""}>
                  <td>
                    <strong>{itemKas.nama}</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatRupiah(itemKas.saldoAwal, "Belum tersedia")}</td>
                  <td className="y-kanan y-angka">{formatRupiah(itemKas.pemasukan, "Belum tersedia")}</td>
                  <td className="y-kanan y-angka">{formatRupiah(itemKas.pengeluaran, "Belum tersedia")}</td>
                  <td className={`y-kanan y-angka ${kelasWarnaSelisihKas(itemKas.selisih)}`}>
                    {isAngka(itemKas.selisih)
                      ? `${itemKas.selisih > 0 ? "+" : ""}${formatRupiah(itemKas.selisih)} (${itemKas.selisih === 0 ? "Seimbang" : itemKas.selisih < 0 ? "Defisit" : "Surplus"})`
                      : "Belum tersedia"}
                  </td>
                  <td className="y-kanan y-angka">
                    <strong>{formatRupiah(itemKas.saldoAkhir, "Belum tersedia")}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rincian SPP */}
      <section
        ref={refBagianSpp}
        id="bagian-spp"
        className={`y-seksi y-bagian-target ${bagianTersorot === "spp" ? "y-seksi-sorot" : ""}`}
      >
        <div className="y-seksi-kepala">
          <div>
            <h2 ref={refHeadingSpp} tabIndex={-1}>
              Rincian tagihan{" "}
              <IstilahTooltip kunci="spp" aktif={tampilkanTooltip}>
                SPP
              </IstilahTooltip>{" "}
              ({data.filter.labelBulan})
            </h2>
            <p className="y-subjudul">{data.kesimpulanOtomatis.spp}</p>
          </div>
        </div>

        {sppAktif && (
          <dl className="y-detail-metrik-grid">
            <div>
              <dt>Total tagihan periode terpilih</dt>
              <dd>{formatRupiah(sppAktif.totalTagihan)}</dd>
              <small>{formatAngka(sppAktif.totalTertagih)} siswa tertagih</small>
            </div>
            <div>
              <dt>Pembayaran tercatat (Lunas)</dt>
              <dd className="y-teks-hijau">{formatRupiah(sppAktif.pembayaranTercatat)}</dd>
              <small>
                {formatAngka(sppAktif.lunas)} siswa ({formatPersen(sppAktif.persenLunas)})
              </small>
            </div>
            <div>
              <dt>Sisa belum dibayar</dt>
              <dd>{formatRupiah(sppAktif.sisaBelumDibayar)}</dd>
              <small>Gabungan belum jatuh tempo + menunggak</small>
            </div>
            <div>
              <dt>
                Bagian yang{" "}
                <IstilahTooltip kunci="menunggak" aktif={tampilkanTooltip}>
                  menunggak
                </IstilahTooltip>
              </dt>
              <dd className="y-teks-merah">{formatRupiah(sppAktif.nominalTunggakan)}</dd>
              <small>
                {formatAngka(sppAktif.menunggak)} siswa ({formatPersen(sppAktif.persenMenunggak)})
              </small>
            </div>
          </dl>
        )}

        <GrafikStatusSpp spp={spp} periodeLabel={data.filter.labelBulan} kesimpulan={spp.batasan} />

        <div className="y-tabel-bungkus">
          <table className="y-tabel">
            <thead>
              <tr>
                <th>Sekolah</th>
                <th className="y-kanan">{data.simulasi ? "Tarif contoh" : "Tarif SPP"}</th>
                <th className="y-kanan">Lunas</th>
                <th className="y-kanan">Belum jatuh tempo</th>
                <th className="y-kanan">Menunggak (siswa)</th>
                <th className="y-kanan">Nominal tunggakan</th>
              </tr>
            </thead>
            <tbody>
              {spp.perSekolah.map((sekolah) => (
                <tr key={sekolah.id}>
                  <td>
                    <strong>{sekolah.nama}</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatRupiah(sekolah.tarif, "Belum tersedia")}</td>
                  <td className="y-kanan y-angka">
                    {formatAngka(sekolah.lunas, "Belum tersedia")}
                    {isAngka(sekolah.pembayaranTercatat) && <small>{formatRupiah(sekolah.pembayaranTercatat)}</small>}
                  </td>
                  <td className="y-kanan y-angka">
                    {formatAngka(sekolah.belumJatuhTempo, "Belum tersedia")}
                    {isAngka(sekolah.nominalBelumJatuhTempo) && (
                      <small>{formatRupiah(sekolah.nominalBelumJatuhTempo)}</small>
                    )}
                  </td>
                  <td
                    className={`y-kanan y-angka ${
                      isAngka(sekolah.menunggak) && sekolah.menunggak > 0 ? "y-teks-merah" : ""
                    }`}
                  >
                    {formatAngka(sekolah.menunggak, "Belum tersedia")}
                    {isAngka(sekolah.persenMenunggak) && <small>{formatPersen(sekolah.persenMenunggak)}</small>}
                  </td>
                  <td
                    className={`y-kanan y-angka ${
                      isAngka(sekolah.nominalTunggakan) && sekolah.nominalTunggakan > 0 ? "y-teks-merah" : ""
                    }`}
                  >
                    <strong>{formatRupiah(sekolah.nominalTunggakan, "Belum tersedia")}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// =========================================================================
// 5. LAPORAN (Pratinjau + Cetak/Simpan PDF A4 + Unduh Excel .xlsx Asli)
// =========================================================================

export function HalamanLaporan({ data, filter }) {
  const [jenis, setJenis] = useState("ringkasan");
  const [statusUnduh, setStatusUnduh] = useState("");

  if (!data) return null;

  const linkExcel = urlEksporExcel(jenis, filter);
  const kasAktif = data.kas.cakupan.lengkap ? data.kas : data.kas.subtotalTersedia;
  const sppAktif = data.spp.cakupan.lengkap ? data.spp : data.spp.subtotalTersedia;
  const akAktif = data.akademik.cakupan.lengkap ? data.akademik : data.akademik.subtotalTersedia;

  const daftarDataKurang = [
    ...data.cakupan.kas.sekolahKurang.map((nama) => `Keuangan ${nama}`),
    ...data.cakupan.spp.sekolahKurang.map((nama) => `SPP ${nama}`),
    ...data.cakupan.akademik.sekolahKurang.map((nama) => `Akademik ${nama}`),
  ];

  const petaSppPerSekolah = new Map(data.spp.perSekolah.map((item) => [item.id, item]));

  function cetakPdf() {
    setStatusUnduh(
      "Membuka dialog cetak browser. Pilih tujuan 'Save as PDF / Simpan sebagai PDF' pada kertas A4.",
    );
    window.print();
  }

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala y-tanpa-cetak">
        <h1>Laporan &amp; Ekspor</h1>
        <p className="y-subjudul">
          Pilih jenis laporan sesuai kebutuhan rapat. Periode dan sekolah mengikuti filter aktif di atas.
        </p>
      </div>

      {/* Kontrol laporan (tersembunyi saat dicetak A4) */}
      <section className="y-seksi y-tanpa-cetak" aria-label="Pengaturan ekspor laporan">
        <div className="y-laporan-kontrol">
          <div className="y-tab-baris" role="tablist" aria-label="Pilih jenis laporan">
            {Object.entries(LABEL_JENIS_LAPORAN).map(([kode, teks]) => (
              <button
                key={kode}
                type="button"
                role="tab"
                aria-selected={jenis === kode}
                className="y-btn-pil"
                onClick={() => {
                  setJenis(kode);
                  setStatusUnduh("");
                }}
              >
                {teks}
              </button>
            ))}
          </div>

          <div className="y-ekspor-tombol">
            <button type="button" className="y-btn-sekunder" onClick={cetakPdf}>
              <Printer size={18} aria-hidden="true" />
              Cetak / Simpan PDF
            </button>
            <a
              className="y-btn-utama"
              href={linkExcel}
              download
              onClick={() =>
                setStatusUnduh(
                  `Mengunduh berkas Excel (.xlsx) untuk laporan ${LABEL_JENIS_LAPORAN[jenis]} (${data.filter.labelBulan})…`,
                )
              }
            >
              <FileSpreadsheet size={18} aria-hidden="true" />
              Unduh Excel (.xlsx)
            </a>
          </div>
        </div>

        <p className="y-catatan-kecil">
          <strong>Cetak / Simpan PDF</strong> menggunakan dialog cetak browser dengan tata letak kertas A4 (sidebar,
          tombol, dan filter tidak ikut tercetak). <strong>Unduh Excel</strong> menghasilkan berkas <code>.xlsx</code>{" "}
          asli dengan sel angka numerik.
        </p>

        {statusUnduh && (
          <p className="y-info-penyesuaian" role="status">
            <Info size={16} aria-hidden="true" />
            <span>{statusUnduh}</span>
          </p>
        )}
      </section>

      {/* Pratinjau Laporan (Area yang dicetak rapi pada kertas A4) */}
      <article className="y-lembar-laporan" aria-label="Pratinjau laporan">
        <header className="y-laporan-kop">
          <div>
            <p className="y-laporan-label-atas">SIAKAD · LAPORAN EKSEKUTIF YAYASAN</p>
            <h2>
              {data.yayasan} — Laporan {LABEL_JENIS_LAPORAN[jenis]}
            </h2>
          </div>
          {data.simulasi && <span className="y-badge y-badge-netral">DATA SIMULASI</span>}
        </header>

        <dl className="y-laporan-meta">
          <div>
            <dt>Cakupan</dt>
            <dd>{data.filter.namaCakupan}</dd>
          </div>
          <div>
            <dt>Periode</dt>
            <dd>
              {data.filter.labelBulan} (TA {data.filter.tahunAjaran} · posisi {data.filter.tanggalPosisi})
            </dd>
          </div>
          <div>
            <dt>Diperbarui (WIB)</dt>
            <dd>{formatWaktuWib(data.diperbaruiTerakhir)}</dd>
          </div>
          <div>
            <dt>Satuan</dt>
            <dd>Rupiah penuh (Rp), jumlah orang/unit, dan persen (%)</dd>
          </div>
        </dl>

        {daftarDataKurang.length > 0 && (
          <div className="y-banner y-banner-kuning">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>Keterangan data yang kurang:</strong> {daftarDataKurang.join("; ")}. Total gabungan penuh tidak
              ditampilkan untuk bagian tersebut.
            </div>
          </div>
        )}

        {Array.isArray(data.catatanSumber) && data.catatanSumber.length > 0 && (
          <div className="y-banner y-banner-netral">
            <Info size={18} aria-hidden="true" />
            <div>
              <strong>Keterbatasan data sumber:</strong> {data.catatanSumber.join(" ")}
            </div>
          </div>
        )}

        <section className="y-laporan-blok">
          <h3>Kesimpulan utama</h3>
          <ul className="y-laporan-daftar">
            {(jenis === "ringkasan" || jenis === "keuangan") && (
              <>
                <li>{data.kesimpulanOtomatis.keuangan}</li>
                <li>{data.kesimpulanOtomatis.spp}</li>
              </>
            )}
            {(jenis === "ringkasan" || jenis === "siswa-guru") && <li>{data.kesimpulanOtomatis.siswa}</li>}
            {(jenis === "ringkasan" || jenis === "akademik") && <li>{data.kesimpulanOtomatis.akademik}</li>}
          </ul>
        </section>

        {(jenis === "ringkasan" || jenis === "keuangan") && (
          <section className="y-laporan-blok">
            <h3>
              Ringkasan Keuangan &amp; SPP {!data.kas.cakupan.lengkap ? `(${data.kas.cakupan.label})` : ""}
            </h3>
            <table className="y-tabel y-tabel-padat">
              <thead>
                <tr>
                  <th>Sekolah</th>
                  <th className="y-kanan">Saldo awal</th>
                  <th className="y-kanan">Pemasukan</th>
                  <th className="y-kanan">Pengeluaran</th>
                  <th className="y-kanan">Selisih</th>
                  <th className="y-kanan">Saldo akhir</th>
                  <th className="y-kanan">Tunggakan SPP</th>
                </tr>
              </thead>
              <tbody>
                {(data.kas.perSekolah || []).map((itemKas) => {
                  const sppSekolah = petaSppPerSekolah.get(itemKas.id);
                  return (
                    <tr key={itemKas.id}>
                      <td>{itemKas.nama}</td>
                      <td className="y-kanan y-angka">{formatRupiah(itemKas.saldoAwal, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(itemKas.pemasukan, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(itemKas.pengeluaran, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(itemKas.selisih, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(itemKas.saldoAkhir, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">
                        {isAngka(sppSekolah?.nominalTunggakan)
                          ? `${formatAngka(sppSekolah.menunggak)} siswa (${formatRupiah(sppSekolah.nominalTunggakan)})`
                          : "Belum tersedia"}
                      </td>
                    </tr>
                  );
                })}
                <tr className="y-baris-sorot">
                  <td>
                    <strong>{data.kas.cakupan.lengkap ? "Total" : "Subtotal tersedia"}</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatRupiah(kasAktif?.saldoAwal)}</td>
                  <td className="y-kanan y-angka">{formatRupiah(kasAktif?.pemasukan)}</td>
                  <td className="y-kanan y-angka">{formatRupiah(kasAktif?.pengeluaran)}</td>
                  <td className="y-kanan y-angka">{formatRupiah(kasAktif?.selisih)}</td>
                  <td className="y-kanan y-angka">{formatRupiah(kasAktif?.saldoAkhir)}</td>
                  <td className="y-kanan y-angka">
                    {sppAktif
                      ? `${formatAngka(sppAktif.menunggak)} siswa (${formatRupiah(sppAktif.nominalTunggakan)})`
                      : "Belum ada data"}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="y-catatan-kecil">{data.spp.batasan}</p>
          </section>
        )}

        {(jenis === "ringkasan" || jenis === "akademik") && (
          <section className="y-laporan-blok">
            <h3>Ringkasan Akademik</h3>
            <table className="y-tabel y-tabel-padat">
              <thead>
                <tr>
                  <th>Sekolah</th>
                  <th className="y-kanan">Kehadiran</th>
                  <th className="y-kanan">Pengumpulan tugas</th>
                  <th className="y-kanan">Jawaban dinilai</th>
                  <th className="y-kanan">Rata-rata nilai</th>
                </tr>
              </thead>
              <tbody>
                {data.akademik.perSekolah.map((sekolah) => (
                  <tr key={sekolah.id}>
                    <td>{sekolah.nama}</td>
                    <td className="y-kanan y-angka">{formatPersen(sekolah.kehadiranPersen)}</td>
                    <td className="y-kanan y-angka">{formatPersen(sekolah.pengumpulanPersen)}</td>
                    <td className="y-kanan y-angka">{formatPersen(sekolah.proporsiDinilaiPersen)}</td>
                    <td className="y-kanan y-angka">{formatDesimal(sekolah.rataNilai)}</td>
                  </tr>
                ))}
                <tr className="y-baris-sorot">
                  <td>
                    <strong>Gabungan berbobot</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatPersen(akAktif?.kehadiranPersen)}</td>
                  <td className="y-kanan y-angka">{formatPersen(akAktif?.pengumpulanPersen)}</td>
                  <td className="y-kanan y-angka">{formatPersen(akAktif?.proporsiDinilaiPersen)}</td>
                  <td className="y-kanan y-angka">{formatDesimal(akAktif?.rataNilai)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        {(jenis === "ringkasan" || jenis === "siswa-guru") && (
          <section className="y-laporan-blok">
            <h3>Ringkasan Siswa, Guru &amp; Rombel ({data.siswaGuru.tahunAjaran})</h3>
            <table className="y-tabel y-tabel-padat">
              <thead>
                <tr>
                  <th>Sekolah</th>
                  <th className="y-kanan">Siswa</th>
                  <th className="y-kanan">Perubahan</th>
                  <th className="y-kanan">Guru</th>
                  <th className="y-kanan">Rombel</th>
                  <th className="y-kanan">Siswa/Guru</th>
                  <th className="y-kanan">Isi rombel</th>
                </tr>
              </thead>
              <tbody>
                {data.siswaGuru.perSekolah.map((sekolah) => (
                  <tr key={sekolah.id}>
                    <td>{sekolah.nama}</td>
                    <td className="y-kanan y-angka">{formatAngka(sekolah.siswa)}</td>
                    <td className="y-kanan y-angka">
                      {isAngka(sekolah.siswaDelta)
                        ? `${sekolah.siswaDelta >= 0 ? "+" : ""}${formatAngka(sekolah.siswaDelta)}`
                        : "-"}
                    </td>
                    <td className="y-kanan y-angka">{formatAngka(sekolah.guru)}</td>
                    <td className="y-kanan y-angka">{formatAngka(sekolah.rombel)}</td>
                    <td className="y-kanan y-angka">1 : {formatDesimal(sekolah.rasioSiswaGuru)}</td>
                    <td className="y-kanan y-angka">{formatDesimal(sekolah.rataSiswaPerRombel)}</td>
                  </tr>
                ))}
                <tr className="y-baris-sorot">
                  <td>
                    <strong>Total / Gabungan</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(data.siswaGuru.siswa)}</td>
                  <td className="y-kanan y-angka">
                    {isAngka(data.siswaGuru.siswaDelta)
                      ? `${data.siswaGuru.siswaDelta >= 0 ? "+" : ""}${formatAngka(data.siswaGuru.siswaDelta)}`
                      : "-"}
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(data.siswaGuru.guru)}</td>
                  <td className="y-kanan y-angka">{formatAngka(data.siswaGuru.rombel)}</td>
                  <td className="y-kanan y-angka">1 : {formatDesimal(data.siswaGuru.rasioSiswaGuru)}</td>
                  <td className="y-kanan y-angka">{formatDesimal(data.siswaGuru.rataSiswaPerRombel)}</td>
                </tr>
              </tbody>
            </table>
          </section>
        )}

        <footer className="y-laporan-kaki">
          <p>{data.skenario}</p>
          <p>{data.aturanPeringatan.catatan}</p>
        </footer>
      </article>
    </div>
  );
}
