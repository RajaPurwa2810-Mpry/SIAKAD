// Lima menu fungsional lainnya untuk Dashboard Yayasan:
// Data Sekolah (+ Detail Sekolah), Akademik, Siswa & Guru, Keuangan, dan Laporan (Pratinjau + PDF/Print + XLSX).

import { useMemo, useState } from "react";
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
import { PanelPerhatian } from "./KomponenUmum.jsx";
import {
  GrafikTrenSiswa,
  GrafikKasBulanan,
  GrafikStatusSpp,
  GrafikBatangHorizontal,
} from "./Grafik.jsx";

// =========================================================================
// 1. DATA SEKOLAH (Daftar + Pencarian + Filter Jenjang + Detail Sekolah)
// =========================================================================
export function HalamanDataSekolah({
  data,
  detailSekolah,
  sedangMuatDetail,
  galatDetail,
  onBukaDetail,
  onTutupDetail,
  onPilihAksiPeringatan,
}) {
  const [cari, setCari] = useState("");
  const [filterJenjang, setFilterJenjang] = useState("semua");

  if (detailSekolah || sedangMuatDetail) {
    return (
      <div className="y-konten-utama">
        <button type="button" className="y-btn-kembali" onClick={onTutupDetail}>
          <ArrowLeft size={18} />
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
                  <span className="y-badge y-badge-biru">{detailSekolah.profilSekolah.jenjang}</span>
                  {detailSekolah.simulasi && <span className="y-badge y-badge-kuning">Data simulasi</span>}
                </div>
                <div className="y-profil-meta">
                  <span>
                    <User size={16} /> Kepala sekolah (fiktif):{" "}
                    <strong>{detailSekolah.profilSekolah.kepala}</strong>
                  </span>
                  <span>
                    <MapPin size={16} /> {detailSekolah.profilSekolah.alamat}
                  </span>
                  <span>
                    <Mail size={16} /> {detailSekolah.profilSekolah.email} (kontak contoh)
                  </span>
                  <span>
                    <Clock size={16} /> Diperbarui: {formatWaktuWib(detailSekolah.diperbaruiTerakhir)}
                  </span>
                </div>
              </div>
            </section>

            <section className="y-kpi-grid" aria-label="Ringkasan angka sekolah">
              <div className="y-kpi-kartu y-kpi-statis">
                <span className="y-kpi-atas">Jumlah rombel</span>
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
                <span className="y-kpi-atas">Guru &amp; rasio</span>
                <strong className="y-kpi-nilai">{formatAngka(detailSekolah.siswaGuru.guru)} guru</strong>
                <span className="y-kpi-konteks">
                  1 : {formatDesimal(detailSekolah.siswaGuru.rasioSiswaGuru)} · Isi rombel{" "}
                  {formatDesimal(detailSekolah.siswaGuru.rataSiswaPerRombel)}
                </span>
              </div>
              <div className="y-kpi-kartu y-kpi-statis">
                <span className="y-kpi-atas">Saldo kas akhir ({detailSekolah.filter.labelBulan})</span>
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
                    : "Laporan kas belum masuk"}
                </span>
              </div>
            </section>

            <PanelPerhatian
              judul={`Catatan perhatian — ${detailSekolah.profilSekolah.nama}`}
              peringatan={detailSekolah.peringatan}
              statusData={detailSekolah.statusData}
              batas={10}
              onPilihAksi={onPilihAksiPeringatan}
            />

            <section className="y-seksi">
              <h2>Ringkasan akademik ({detailSekolah.filter.labelBulan})</h2>
              <p className="y-subjudul">{detailSekolah.kesimpulanOtomatis.akademik}</p>
              <dl className="y-detail-metrik-grid">
                <div>
                  <dt>Kehadiran</dt>
                  <dd>{formatPersen(detailSekolah.akademik.kehadiranPersen)}</dd>
                  <small>
                    {formatAngka(detailSekolah.akademik.hadir)} / {formatAngka(detailSekolah.akademik.kesempatanHadir)}{" "}
                    kesempatan hadir
                  </small>
                </div>
                <div>
                  <dt>Pengumpulan tugas</dt>
                  <dd>{formatPersen(detailSekolah.akademik.pengumpulanPersen)}</dd>
                  <small>
                    {formatAngka(detailSekolah.akademik.jawabanMasuk)} / {formatAngka(detailSekolah.akademik.tugasWajib)}{" "}
                    tugas wajib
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

  const daftar = data?.tabelSekolah || [];
  const tersaring = daftar.filter((s) => {
    const cocokJenjang = filterJenjang === "semua" || s.jenjang === filterJenjang;
    const kata = cari.trim().toLowerCase();
    const cocokCari =
      !kata ||
      s.nama.toLowerCase().includes(kata) ||
      s.jenjang.toLowerCase().includes(kata) ||
      s.kepala.toLowerCase().includes(kata);
    return cocokJenjang && cocokCari;
  });

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala">
        <h1>Data Sekolah</h1>
        <p className="y-subjudul">
          Daftar unit pendidikan di bawah {data?.yayasan} pada periode {data?.filter.labelBulan}. Klik sekolah untuk
          membuka profil dan ringkasan lengkapnya.
        </p>
      </div>

      <section className="y-alat-baris" aria-label="Cari dan saring sekolah">
        <label className="y-cari-kotak">
          <Search size={18} />
          <input
            type="search"
            aria-label="Cari nama sekolah, jenjang, atau kepala sekolah"
            placeholder="Cari nama sekolah, jenjang, atau kepala sekolah..."
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
        </label>
        <div className="y-jenjang-pil" role="group" aria-label="Saring berdasarkan jenjang">
          {["semua", "SMK", "SMA", "SMP", "SD"].map((j) => (
            <button
              key={j}
              type="button"
              className="y-btn-pil"
              aria-pressed={filterJenjang === j}
              onClick={() => setFilterJenjang(j)}
            >
              {j === "semua" ? "Semua jenjang" : j}
            </button>
          ))}
        </div>
      </section>

      {!tersaring.length ? (
        <p className="y-kosong">Sekolah tidak ditemukan dengan kata kunci atau jenjang tersebut.</p>
      ) : (
        <div className="y-sekolah-grid">
          {tersaring.map((s) => (
            <article key={s.id} className="y-kartu-unit">
              <div className="y-kartu-unit-atas">
                <div>
                  <span className="y-badge y-badge-biru">{s.jenjang}</span>
                  <h2>{s.nama}</h2>
                  <p className="y-subjudul">Kepala sekolah (fiktif): {s.kepala}</p>
                </div>
                <span
                  className={`y-badge ${
                    s.status === "penting" || s.status === "data-kurang"
                      ? "y-badge-merah"
                      : s.status === "perlu-ditinjau"
                        ? "y-badge-kuning"
                        : "y-badge-hijau"
                  }`}
                >
                  {s.labelStatus}
                </span>
              </div>

              <dl className="y-unit-angka">
                <div>
                  <dt>Siswa</dt>
                  <dd>{formatAngka(s.siswa)}</dd>
                </div>
                <div>
                  <dt>Guru</dt>
                  <dd>{formatAngka(s.guru)}</dd>
                </div>
                <div>
                  <dt>Rombel</dt>
                  <dd>{formatAngka(s.rombel)}</dd>
                </div>
                <div>
                  <dt>Kehadiran</dt>
                  <dd>{formatPersen(s.kehadiranPersen)}</dd>
                </div>
              </dl>

              <p className="y-unit-status-teks">{s.alasanStatus}</p>

              <div className="y-kartu-unit-bawah">
                <small>Diperbarui: {formatWaktuWib(s.diperbaruiPada)}</small>
                <button type="button" className="y-btn-sekunder" onClick={() => onBukaDetail(s.id)}>
                  Buka detail <ArrowRight size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 2. AKADEMIK (Grafik batang horizontal + indikator + rumus bahasa awam)
// =========================================================================
export function HalamanAkademik({ data }) {
  const [indikator, setIndikator] = useState("kehadiran");
  if (!data) return null;

  const ak = data.akademik;
  const aktif = ak.cakupan.lengkap ? ak : ak.subtotalTersedia;

  const definisi = {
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
          ? `${formatPoinPersentase(s.perubahanBulanLalu.kehadiranPp)} vs bulan lalu`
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
          ? `${formatPoinPersentase(s.perubahanBulanLalu.pengumpulanPp)} vs bulan lalu`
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
          ? `${formatPoinPersentase(s.perubahanBulanLalu.dinilaiPp)} vs bulan lalu`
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
          ? `${s.perubahanBulanLalu.rataNilai >= 0 ? "+" : ""}${formatDesimal(s.perubahanBulanLalu.rataNilai)} poin vs bulan lalu`
          : "",
      })),
    },
  };

  const dipilih = definisi[indikator];

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala">
        <h1>Akademik</h1>
        <p className="y-subjudul">
          Pantauan kegiatan belajar untuk {data.filter.namaCakupan} pada {data.filter.labelBulan}.
        </p>
      </div>

      <section className="y-seksi">
        <div className="y-seksi-kepala">
          <div>
            <h2>Pilih indikator akademik</h2>
            <p className="y-subjudul">{data.kesimpulanOtomatis.akademik}</p>
          </div>
          <div className="y-tab-baris" role="tablist" aria-label="Pilih indikator akademik">
            {[
              ["kehadiran", "Kehadiran"],
              ["pengumpulan", "Pengumpulan tugas"],
              ["dinilai", "Jawaban dinilai"],
              ["nilai", "Rata-rata nilai"],
            ].map(([kode, label]) => (
              <button
                key={kode}
                type="button"
                role="tab"
                aria-selected={indikator === kode}
                className="y-btn-pil"
                onClick={() => setIndikator(kode)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="y-sorotan-angka">
          <div>
            <small>
              {dipilih.judul} {!ak.cakupan.lengkap && !ak.cakupan.kosong ? `(${ak.cakupan.label})` : "(gabungan berbobot)"}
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
              <strong>Angka pembentuk:</strong> {dipilih.pembentukGabungan}
            </p>
            <p className="y-subjudul">{dipilih.perubahanGabungan}</p>
          </div>
        </div>

        <GrafikBatangHorizontal
          items={dipilih.items}
          satuan={dipilih.satuan}
          ambang={dipilih.ambang}
          nilaiMaks={dipilih.maks}
        />

        <div className="y-kotak-penjelasan">
          <Info size={18} />
          <div>
            <strong>Cara membaca indikator ini</strong>
            <p>{dipilih.rumus}</p>
            <p>
              Sekolah yang berada di bawah ambang simulasi ditandai untuk <strong>pengecekan bersama pihak sekolah</strong>{" "}
              (misalnya mengecek kegiatan, pencatatan absensi, atau kendala belajar), bukan untuk menyalahkan guru atau
              siswa maupun menentukan peringkat sekolah terbaik lintas jenjang.
            </p>
          </div>
        </div>
      </section>

      <section className="y-seksi">
        <h2>Tabel lengkap angka pembentuk akademik</h2>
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
              {ak.perSekolah.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.nama}</strong>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatPersen(s.kehadiranPersen)}
                    <small>
                      {formatAngka(s.hadir)} / {formatAngka(s.kesempatanHadir)}
                    </small>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatPersen(s.pengumpulanPersen)}
                    <small>
                      {formatAngka(s.jawabanMasuk)} / {formatAngka(s.tugasWajib)}
                    </small>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatPersen(s.proporsiDinilaiPersen)}
                    <small>
                      {formatAngka(s.jawabanDinilai)} / {formatAngka(s.jawabanMasuk)}
                    </small>
                  </td>
                  <td className="y-kanan y-angka">
                    {formatDesimal(s.rataNilai)}
                    <small>Skor {formatAngka(s.totalSkor)}</small>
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
// 3. SISWA & GURU
// =========================================================================
export function HalamanSiswaGuru({ data, daftarSekolah }) {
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
          <span className={`y-kpi-perubahan ${isAngka(sg.siswaDelta) && sg.siswaDelta < 0 ? "y-teks-merah" : "y-teks-hijau"}`}>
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
          <span className="y-kpi-atas">Jumlah rombel</span>
          <strong className="y-kpi-nilai">{formatAngka(sg.rombel)} rombel</strong>
          <span className="y-kpi-konteks">Rata-rata isi: {formatDesimal(sg.rataSiswaPerRombel)} siswa/rombel</span>
        </div>
        <div className="y-kpi-kartu y-kpi-statis">
          <span className="y-kpi-atas">Rasio siswa per guru</span>
          <strong className="y-kpi-nilai">1 : {formatDesimal(sg.rasioSiswaGuru)}</strong>
          <span className="y-kpi-konteks">Total siswa dibagi total guru</span>
        </div>
      </section>

      <div className="y-kotak-penjelasan">
        <Info size={18} />
        <div>
          <strong>Bedakan rasio siswa per guru dengan rata-rata isi rombel</strong>
          <p>{sg.penjelasanRasio}</p>
        </div>
      </div>

      <GrafikTrenSiswa
        tren={data.grafik.trenSiswa}
        daftarSekolah={daftarSekolah}
        kesimpulan={data.kesimpulanOtomatis.siswa}
        modeTunggal={modeTunggal}
      />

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
              {sg.perSekolah.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.nama}</strong>
                    <small>{s.jenjang}</small>
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(s.siswa)}</td>
                  <td
                    className={`y-kanan y-angka ${
                      isAngka(s.siswaDelta) ? (s.siswaDelta < 0 ? "y-teks-merah" : "y-teks-hijau") : ""
                    }`}
                  >
                    {isAngka(s.siswaDelta)
                      ? `${s.siswaDelta >= 0 ? "+" : ""}${formatAngka(s.siswaDelta)} (${s.siswaDelta >= 0 ? "+" : ""}${formatPersen(s.siswaDeltaPersen)})`
                      : "Belum ada data"}
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(s.guru)}</td>
                  <td className="y-kanan y-angka">{formatAngka(s.rombel)}</td>
                  <td className="y-kanan y-angka">1 : {formatDesimal(s.rasioSiswaGuru)}</td>
                  <td className="y-kanan y-angka">{formatDesimal(s.rataSiswaPerRombel)} siswa</td>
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
// 4. KEUANGAN & RINCIAN SPP
// =========================================================================
export function HalamanKeuangan({ data, fokusBagian }) {
  if (!data) return null;
  const { kas, spp } = data;
  const kasAktif = kas.cakupan.lengkap ? kas : kas.subtotalTersedia;
  const sppAktif = spp.cakupan.lengkap ? spp : spp.subtotalTersedia;

  return (
    <div className="y-konten-utama">
      <div className="y-halaman-kepala">
        <h1>Keuangan &amp; SPP</h1>
        <p className="y-subjudul">
          Posisi kas dan tagihan SPP untuk {data.filter.namaCakupan} pada {data.filter.labelBulan} (data simulasi, tanpa
          transaksi nyata maupun rincian pribadi siswa).
        </p>
      </div>

      {/* Ringkasan 5 angka aliran kas */}
      <section className="y-seksi" aria-label="Ringkasan arus kas">
        <div className="y-seksi-kepala">
          <div>
            <h2>Ringkasan kas bulan {data.filter.labelBulan}</h2>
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
            <dd className="y-teks-biru">{formatRupiah(kasAktif?.pemasukan)}</dd>
          </div>
          <div>
            <dt>Pengeluaran</dt>
            <dd>{formatRupiah(kasAktif?.pengeluaran)}</dd>
          </div>
          <div>
            <dt>{isAngka(kasAktif?.selisih) && kasAktif.selisih < 0 ? "Defisit bulan ini" : "Surplus bulan ini"}</dt>
            <dd className={isAngka(kasAktif?.selisih) && kasAktif.selisih < 0 ? "y-teks-merah" : "y-teks-hijau"}>
              {isAngka(kasAktif?.selisih)
                ? `${kasAktif.selisih > 0 ? "+" : ""}${formatRupiah(kasAktif.selisih)}`
                : "Belum ada data"}
            </dd>
          </div>
          <div className="y-kas-akhir-kotak">
            <dt>Saldo kas akhir</dt>
            <dd>{formatRupiah(kasAktif?.saldoAkhir)}</dd>
          </div>
        </dl>

        <div className="y-kotak-penjelasan">
          <Info size={18} />
          <div>
            <strong>Catatan penting pembacaan kas &amp; defisit</strong>
            <p>
              <strong>Defisit bulanan</strong> berarti pengeluaran pada bulan itu lebih besar dari pemasukan bulan itu,{" "}
              <strong>bukan otomatis saldo kas habis</strong> (selama saldo awal masih mencukupi). Selain itu,{" "}
              <strong>pembayaran SPP tercatat sudah termasuk di dalam pemasukan kas</strong> dan tidak boleh dijumlahkan
              ulang.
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
                <th className="y-kanan">Selisih bulan ini</th>
                <th className="y-kanan">Saldo akhir</th>
              </tr>
            </thead>
            <tbody>
              {(kas.perSekolah || []).map((k) => (
                <tr key={k.id} className={isAngka(k.selisih) && k.selisih < 0 ? "y-baris-merah" : ""}>
                  <td>
                    <strong>{k.nama}</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatRupiah(k.saldoAwal, "Belum tersedia")}</td>
                  <td className="y-kanan y-angka">{formatRupiah(k.pemasukan, "Belum tersedia")}</td>
                  <td className="y-kanan y-angka">{formatRupiah(k.pengeluaran, "Belum tersedia")}</td>
                  <td
                    className={`y-kanan y-angka ${
                      !isAngka(k.selisih) ? "y-teks-redup" : k.selisih < 0 ? "y-teks-merah" : "y-teks-hijau"
                    }`}
                  >
                    {isAngka(k.selisih)
                      ? `${k.selisih > 0 ? "+" : ""}${formatRupiah(k.selisih)} (${k.selisih < 0 ? "Defisit" : "Surplus"})`
                      : "Belum tersedia"}
                  </td>
                  <td className="y-kanan y-angka">
                    <strong>{formatRupiah(k.saldoAkhir, "Belum tersedia")}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rincian SPP */}
      <section className={`y-seksi ${fokusBagian === "spp" ? "y-seksi-sorot" : ""}`} id="bagian-spp">
        <div className="y-seksi-kepala">
          <div>
            <h2>Rincian tagihan SPP ({data.filter.labelBulan})</h2>
            <p className="y-subjudul">{data.kesimpulanOtomatis.spp}</p>
          </div>
        </div>

        {sppAktif && (
          <dl className="y-detail-metrik-grid">
            <div>
              <dt>Total tagihan bulan ini</dt>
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
              <dt>Bagian yang menunggak</dt>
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
                <th className="y-kanan">Tarif contoh</th>
                <th className="y-kanan">Lunas</th>
                <th className="y-kanan">Belum jatuh tempo</th>
                <th className="y-kanan">Menunggak (siswa)</th>
                <th className="y-kanan">Nominal tunggakan</th>
              </tr>
            </thead>
            <tbody>
              {spp.perSekolah.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.nama}</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatRupiah(s.tarif, "Belum tersedia")}</td>
                  <td className="y-kanan y-angka">
                    {formatAngka(s.lunas, "Belum tersedia")}
                    {isAngka(s.pembayaranTercatat) && <small>{formatRupiah(s.pembayaranTercatat)}</small>}
                  </td>
                  <td className="y-kanan y-angka">
                    {formatAngka(s.belumJatuhTempo, "Belum tersedia")}
                    {isAngka(s.nominalBelumJatuhTempo) && <small>{formatRupiah(s.nominalBelumJatuhTempo)}</small>}
                  </td>
                  <td className={`y-kanan y-angka ${isAngka(s.menunggak) && s.menunggak > 0 ? "y-teks-merah" : ""}`}>
                    {formatAngka(s.menunggak, "Belum tersedia")}
                    {isAngka(s.persenMenunggak) && <small>{formatPersen(s.persenMenunggak)}</small>}
                  </td>
                  <td className={`y-kanan y-angka ${isAngka(s.nominalTunggakan) && s.nominalTunggakan > 0 ? "y-teks-merah" : ""}`}>
                    <strong>{formatRupiah(s.nominalTunggakan, "Belum tersedia")}</strong>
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
// 5. LAPORAN (Pratinjau + Cetak/Simpan PDF A4 + Unduh Excel .xlsx Valid)
// =========================================================================
export function HalamanLaporan({ data, filter }) {
  const [jenis, setJenis] = useState("ringkasan");
  const [statusUnduh, setStatusUnduh] = useState("");

  const labelJenis = useMemo(
    () => ({
      ringkasan: "Ringkasan Yayasan",
      keuangan: "Keuangan & SPP",
      akademik: "Akademik",
      "siswa-guru": "Siswa & Guru",
    }),
    [],
  );

  if (!data) return null;

  const linkExcel = urlEksporExcel(jenis, filter);
  const kasAktif = data.kas.cakupan.lengkap ? data.kas : data.kas.subtotalTersedia;
  const sppAktif = data.spp.cakupan.lengkap ? data.spp : data.spp.subtotalTersedia;
  const akAktif = data.akademik.cakupan.lengkap ? data.akademik : data.akademik.subtotalTersedia;

  const dataKurang = [
    ...data.cakupan.kas.sekolahKurang.map((n) => `Keuangan ${n}`),
    ...data.cakupan.spp.sekolahKurang.map((n) => `SPP ${n}`),
    ...data.cakupan.akademik.sekolahKurang.map((n) => `Akademik ${n}`),
  ];

  function cetakPdf() {
    setStatusUnduh("Membuka dialog cetak browser. Pilih tujuan 'Save as PDF / Simpan sebagai PDF' pada kertas A4.");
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

      {/* Kontrol laporan (disembunyikan saat cetak A4) */}
      <section className="y-seksi y-tanpa-cetak" aria-label="Pengaturan ekspor laporan">
        <div className="y-laporan-kontrol">
          <div className="y-tab-baris" role="tablist" aria-label="Pilih jenis laporan">
            {Object.entries(labelJenis).map(([kode, teks]) => (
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
              <Printer size={18} />
              Cetak / Simpan PDF
            </button>
            <a
              className="y-btn-utama"
              href={linkExcel}
              download
              onClick={() =>
                setStatusUnduh(`Mengunduh berkas Excel (.xlsx) untuk laporan ${labelJenis[jenis]} (${data.filter.labelBulan})…`)
              }
            >
              <FileSpreadsheet size={18} />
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
            <Info size={16} />
            <span>{statusUnduh}</span>
          </p>
        )}
      </section>

      {/* Pratinjau Laporan (Area yang ikut tercetak rapi pada kertas A4) */}
      <article className="y-lembar-laporan" aria-label="Pratinjau laporan">
        <header className="y-laporan-kop">
          <div>
            <p className="y-laporan-label-atas">SIAKAD · LAPORAN EKSEKUTIF YAYASAN</p>
            <h2>
              {data.yayasan} — Laporan {labelJenis[jenis]}
            </h2>
          </div>
          <span className="y-badge y-badge-biru">
            {data.simulasi ? "DATA SIMULASI" : "DATA SEKOLAH"}
          </span>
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

        {dataKurang.length > 0 && (
          <div className="y-banner y-banner-kuning">
            <AlertTriangle size={18} />
            <div>
              <strong>Keterangan data yang kurang:</strong> {dataKurang.join("; ")}. Total gabungan penuh tidak
              ditampilkan untuk bagian tersebut.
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
                {(data.kas.perSekolah || []).map((k) => {
                  const sp = data.spp.perSekolah.find((x) => x.id === k.id);
                  return (
                    <tr key={k.id}>
                      <td>{k.nama}</td>
                      <td className="y-kanan y-angka">{formatRupiah(k.saldoAwal, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(k.pemasukan, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(k.pengeluaran, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(k.selisih, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">{formatRupiah(k.saldoAkhir, "Belum tersedia")}</td>
                      <td className="y-kanan y-angka">
                        {isAngka(sp?.nominalTunggakan)
                          ? `${formatAngka(sp.menunggak)} siswa (${formatRupiah(sp.nominalTunggakan)})`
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
                    {sppAktif ? `${formatAngka(sppAktif.menunggak)} siswa (${formatRupiah(sppAktif.nominalTunggakan)})` : "Belum ada data"}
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
                {data.akademik.perSekolah.map((s) => (
                  <tr key={s.id}>
                    <td>{s.nama}</td>
                    <td className="y-kanan y-angka">{formatPersen(s.kehadiranPersen)}</td>
                    <td className="y-kanan y-angka">{formatPersen(s.pengumpulanPersen)}</td>
                    <td className="y-kanan y-angka">{formatPersen(s.proporsiDinilaiPersen)}</td>
                    <td className="y-kanan y-angka">{formatDesimal(s.rataNilai)}</td>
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
                {data.siswaGuru.perSekolah.map((s) => (
                  <tr key={s.id}>
                    <td>{s.nama}</td>
                    <td className="y-kanan y-angka">{formatAngka(s.siswa)}</td>
                    <td className="y-kanan y-angka">
                      {isAngka(s.siswaDelta) ? `${s.siswaDelta >= 0 ? "+" : ""}${formatAngka(s.siswaDelta)}` : "-"}
                    </td>
                    <td className="y-kanan y-angka">{formatAngka(s.guru)}</td>
                    <td className="y-kanan y-angka">{formatAngka(s.rombel)}</td>
                    <td className="y-kanan y-angka">1 : {formatDesimal(s.rasioSiswaGuru)}</td>
                    <td className="y-kanan y-angka">{formatDesimal(s.rataSiswaPerRombel)}</td>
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
