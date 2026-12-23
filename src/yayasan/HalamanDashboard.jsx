// Halaman utama Dashboard Yayasan:
// Sapaan & posisi laporan, 4 kartu angka utama, panel Perlu perhatian,
// opsi Ringkas/Lengkap, 4 visual utama (2 per baris di desktop), dan tabel Kondisi sekolah.

import {
  Building2,
  Users,
  UserCheck,
  Wallet,
  Download,
  ArrowRight,
  Layers,
  Clock,
  CalendarCheck,
} from "lucide-react";
import {
  formatAngka,
  formatPersen,
  formatRupiah,
  formatRupiahSingkat,
  formatWaktuWib,
  isAngka,
} from "./format.js";
import { PanelPerhatian, TabelKondisiSekolah } from "./KomponenUmum.jsx";
import {
  GrafikTrenSiswa,
  GrafikPersebaranSiswa,
  GrafikKasBulanan,
  GrafikStatusSpp,
} from "./Grafik.jsx";

export function HalamanDashboard({
  data,
  daftarSekolah,
  modeTampilan,
  onUbahModeTampilan,
  onBukaMenu,
  onPilihAksiPeringatan,
  onBukaNotifikasi,
  onLihatSekolah,
  onPilihSekolahDariGrafik,
  filterElemen,
}) {
  if (!data) return null;

  const modeTunggal = data.filter.sekolah !== "semua";
  const { kpi, kas, spp, grafik, kesimpulanOtomatis } = data;

  const perubahanTeks = (delta, persen, tahunPembanding, satuan) => {
    if (!isAngka(delta)) return "Belum ada pembanding tahun lalu";
    const tanda = delta > 0 ? "+" : "";
    const persenBagian = isAngka(persen) ? ` (${tanda}${formatPersen(persen)})` : "";
    return `${tanda}${formatAngka(delta)} ${satuan}${persenBagian} vs ${tahunPembanding}`;
  };

  return (
    <div className="y-konten-utama">
      {/* 1. Sapaan, judul, posisi laporan & tombol cepat */}
      <section className="y-hero-baris" aria-label="Ringkasan posisi laporan">
        <div>
          <p className="y-sapaan">Selamat datang, Pengurus Yayasan</p>
          <div className="y-judul-baris">
            <h1>Dashboard Yayasan</h1>
            {data.simulasi && <span className="y-badge y-badge-biru">Data simulasi</span>}
          </div>
          <div className="y-meta-baris">
            <span className="y-meta-butir">
              <Building2 size={16} />
              <span>
                <strong>{data.yayasan}</strong> · {data.filter.namaCakupan}
              </span>
            </span>
            <span className="y-meta-butir">
              <CalendarCheck size={16} />
              <span>
                Posisi laporan: <strong>{data.filter.tanggalPosisi}</strong> (periode contoh tertutup)
              </span>
            </span>
            <span className="y-meta-butir">
              <Clock size={16} />
              <span>Diperbarui: {formatWaktuWib(data.diperbaruiTerakhir)}</span>
            </span>
          </div>
        </div>

        <div className="y-hero-aksi">
          <div className="y-mode-pil" role="group" aria-label="Kepadatan tampilan dashboard">
            <button
              type="button"
              aria-pressed={modeTampilan === "ringkas"}
              onClick={() => onUbahModeTampilan("ringkas")}
            >
              Ringkas
            </button>
            <button
              type="button"
              aria-pressed={modeTampilan === "lengkap"}
              onClick={() => onUbahModeTampilan("lengkap")}
            >
              Lengkap
            </button>
          </div>
          <button
            type="button"
            className="y-btn-utama"
            onClick={() => onBukaMenu("laporan")}
          >
            <Download size={18} />
            Unduh laporan
          </button>
        </div>
      </section>

      {/* 2. Filter Sekolah, Tahun ajaran, Bulan laporan */}
      {filterElemen}

      {/* 3. Empat angka utama sejajar di desktop */}
      <section className="y-kpi-grid" aria-label="Empat angka utama yayasan">
        <button
          type="button"
          className="y-kpi-kartu"
          onClick={() => onBukaMenu(kpi.kartuPertama.tujuanMenu)}
        >
          <div className="y-kpi-atas">
            <span>{kpi.kartuPertama.judul}</span>
            {modeTunggal ? <Layers size={20} /> : <Building2 size={20} />}
          </div>
          <strong className="y-kpi-nilai">
            {formatAngka(kpi.kartuPertama.nilai)} <small>{kpi.kartuPertama.satuan}</small>
          </strong>
          <span className="y-kpi-konteks">{kpi.kartuPertama.konteks}</span>
          <span className="y-kpi-tautan">
            Lihat rincian <ArrowRight size={14} />
          </span>
        </button>

        <button
          type="button"
          className="y-kpi-kartu"
          onClick={() => onBukaMenu("siswa-guru")}
        >
          <div className="y-kpi-atas">
            <span>{kpi.siswa.judul}</span>
            <Users size={20} />
          </div>
          <strong className="y-kpi-nilai">
            {formatAngka(kpi.siswa.nilai)} <small>{kpi.siswa.satuan}</small>
          </strong>
          <span
            className={`y-kpi-perubahan ${
              isAngka(kpi.siswa.perubahan)
                ? kpi.siswa.perubahan >= 0
                  ? "y-teks-hijau"
                  : "y-teks-merah"
                : ""
            }`}
          >
            {perubahanTeks(kpi.siswa.perubahan, kpi.siswa.perubahanPersen, kpi.siswa.tahunPembanding, "siswa")}
          </span>
          <span className="y-kpi-konteks">{kpi.siswa.konteks}</span>
        </button>

        <button
          type="button"
          className="y-kpi-kartu"
          onClick={() => onBukaMenu("siswa-guru")}
        >
          <div className="y-kpi-atas">
            <span>{kpi.guru.judul}</span>
            <UserCheck size={20} />
          </div>
          <strong className="y-kpi-nilai">
            {formatAngka(kpi.guru.nilai)} <small>{kpi.guru.satuan}</small>
          </strong>
          <span
            className={`y-kpi-perubahan ${
              isAngka(kpi.guru.perubahan)
                ? kpi.guru.perubahan >= 0
                  ? "y-teks-hijau"
                  : "y-teks-merah"
                : ""
            }`}
          >
            {perubahanTeks(kpi.guru.perubahan, kpi.guru.perubahanPersen, kpi.guru.tahunPembanding, "guru")}
          </span>
          <span className="y-kpi-konteks">{kpi.guru.konteks}</span>
        </button>

        <button
          type="button"
          className="y-kpi-kartu"
          onClick={() => onBukaMenu("keuangan")}
        >
          <div className="y-kpi-atas">
            <span>{kpi.saldoKas.judul}</span>
            <Wallet size={20} />
          </div>
          {kpi.saldoKas.cakupan.lengkap ? (
            <>
              <strong className="y-kpi-nilai">{formatRupiahSingkat(kpi.saldoKas.nilai)}</strong>
              <span
                className={`y-kpi-perubahan ${
                  isAngka(kpi.saldoKas.selisihBulan) && kpi.saldoKas.selisihBulan < 0
                    ? "y-teks-merah"
                    : "y-teks-hijau"
                }`}
              >
                Bulan ini:{" "}
                {isAngka(kpi.saldoKas.selisihBulan)
                  ? `${kpi.saldoKas.selisihBulan >= 0 ? "+" : ""}${formatRupiahSingkat(kpi.saldoKas.selisihBulan)} (${
                      kpi.saldoKas.selisihBulan < 0 ? "defisit" : "surplus"
                    })`
                  : "Belum ada data"}
              </span>
              <span className="y-kpi-konteks">
                {kpi.saldoKas.konteks} · {formatRupiah(kpi.saldoKas.nilai)}
              </span>
            </>
          ) : kpi.saldoKas.subtotalTersedia ? (
            <>
              <strong className="y-kpi-nilai y-nilai-sebagian">
                {formatRupiahSingkat(kpi.saldoKas.subtotalTersedia.saldoAkhir)}
              </strong>
              <span className="y-kpi-perubahan y-teks-kuning">
                {kpi.saldoKas.subtotalTersedia.labelCakupan} (belum penuh)
              </span>
              <span className="y-kpi-konteks">
                Belum masuk: {kpi.saldoKas.subtotalTersedia.sekolahKurang.join(", ")}
              </span>
            </>
          ) : (
            <>
              <strong className="y-kpi-nilai y-nilai-sebagian">Belum ada data</strong>
              <span className="y-kpi-konteks">{kpi.saldoKas.konteks}</span>
            </>
          )}
        </button>
      </section>

      {/* 4. Panel Perlu perhatian (maks 3 temuan + jumlah sisa + Lihat semua) */}
      <PanelPerhatian
        peringatan={data.peringatan}
        statusData={data.statusData}
        batas={3}
        onPilihAksi={onPilihAksiPeringatan}
        onLihatSemua={onBukaNotifikasi}
      />

      {/* Mode Ringkas vs Lengkap */}
      {modeTampilan === "ringkas" ? (
        <section className="y-seksi" aria-label="Ringkasan tiga pertanyaan utama">
          <div className="y-seksi-kepala">
            <div>
              <h2>Ringkasan cepat sebelum rapat</h2>
              <p className="y-subjudul">
                Jawaban langsung untuk tiga pertanyaan inti yayasan pada {data.filter.labelBulan}.
              </p>
            </div>
            <button type="button" className="y-btn-sekunder" onClick={() => onUbahModeTampilan("lengkap")}>
              Lihat grafik &amp; tabel lengkap
            </button>
          </div>
          <div className="y-ringkas-grid">
            <article className="y-ringkas-item">
              <h3>1. Keuangan &amp; defisit kas</h3>
              <p>{kesimpulanOtomatis.keuangan}</p>
              <button type="button" className="y-btn-tautan" onClick={() => onBukaMenu("keuangan")}>
                Buka rincian keuangan <ArrowRight size={15} />
              </button>
            </article>
            <article className="y-ringkas-item">
              <h3>2. Tunggakan SPP siswa</h3>
              <p>{kesimpulanOtomatis.spp}</p>
              <button type="button" className="y-btn-tautan" onClick={() => onBukaMenu("keuangan")}>
                Buka rincian SPP <ArrowRight size={15} />
              </button>
            </article>
            <article className="y-ringkas-item">
              <h3>3. Perkembangan jumlah siswa</h3>
              <p>{kesimpulanOtomatis.siswa}</p>
              <button type="button" className="y-btn-tautan" onClick={() => onBukaMenu("siswa-guru")}>
                Buka rincian siswa &amp; guru <ArrowRight size={15} />
              </button>
            </article>
            <article className="y-ringkas-item">
              <h3>4. Kehadiran &amp; akademik</h3>
              <p>{kesimpulanOtomatis.akademik}</p>
              <button type="button" className="y-btn-tautan" onClick={() => onBukaMenu("akademik")}>
                Buka rincian akademik <ArrowRight size={15} />
              </button>
            </article>
          </div>
        </section>
      ) : (
        <>
          {/* 5. Baris pertama visual: kiri lebih lebar (garis 5 tahun), kanan donat / perbandingan */}
          <div className="y-baris-visual y-baris-visual-1">
            <GrafikTrenSiswa
              tren={grafik.trenSiswa}
              daftarSekolah={daftarSekolah}
              kesimpulan={kesimpulanOtomatis.siswa}
              modeTunggal={modeTunggal}
              onBukaRincian={() => onBukaMenu("siswa-guru")}
            />
            <GrafikPersebaranSiswa
              persebaran={grafik.persebaranSiswa}
              tahunAjaran={data.filter.tahunAjaran}
              onPilihSekolah={onPilihSekolahDariGrafik}
            />
          </div>

          {/* 6. Baris kedua visual: kiri pemasukan/pengeluaran, kanan status SPP */}
          <div className="y-baris-visual y-baris-visual-2">
            <GrafikKasBulanan
              seri={grafik.kasBulanan}
              ringkasanKas={kas}
              tahunAjaran={data.filter.tahunAjaran}
              kesimpulan={kesimpulanOtomatis.keuangan}
              onBukaRincian={() => onBukaMenu("keuangan")}
            />
            <GrafikStatusSpp
              spp={spp}
              periodeLabel={data.filter.labelBulan}
              kesimpulan={kesimpulanOtomatis.spp}
              onBukaRincian={() => onBukaMenu("keuangan")}
            />
          </div>

          {/* 7. Tabel Kondisi sekolah */}
          <TabelKondisiSekolah
            daftar={data.tabelSekolah}
            periodeLabel={data.filter.labelBulan}
            onLihatSekolah={onLihatSekolah}
          />
        </>
      )}
    </div>
  );
}
