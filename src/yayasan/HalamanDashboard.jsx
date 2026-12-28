// Halaman utama Dashboard Yayasan (satu tampilan terpadu tanpa sakelar Ringkas/Lengkap):
// Urutan visual & DOM:
// 1. Judul "Ringkasan yayasan" + baris filter aktif & tombol "Ubah filter"
// 2. Panel "Perlu perhatian" (mendahului angka rutin agar masalah terpenting langsung terlihat)
// 3. "Gambaran umum" (1 panel berisi 4 angka: Sekolah/Rombel, Siswa, Guru, Saldo akhir)
// 4. Satu area grafik pilihan (Arus kas, Jumlah siswa, Kehadiran, atau Status SPP) + opsi tabel
// 5. Kaki ringkas: waktu pembaruan WIB, tautan "Bandingkan sekolah", dan "Buka laporan"

import { useState } from "react";
import { ArrowRight, BarChart3, Table2 } from "lucide-react";
import {
  formatAngka,
  formatPersen,
  formatPoinPersentase,
  formatRupiah,
  formatRupiahSingkat,
  formatWaktuWib,
  isAngka,
} from "./format.js";
import { PanelPerhatian } from "./KomponenUmum.jsx";
import {
  GrafikKasBulanan,
  GrafikTrenSiswa,
  GrafikStatusSpp,
  GrafikBatangHorizontal,
} from "./Grafik.jsx";
import { IstilahTooltip } from "./TooltipIstilah.jsx";

const OPSI_INDIKATOR_GRAFIK = [
  { id: "arus-kas", label: "Arus kas" },
  { id: "siswa", label: "Jumlah siswa" },
  { id: "kehadiran", label: "Kehadiran" },
  { id: "spp", label: "Status SPP" },
];

function teksCakupanGambaranUmum(data) {
  const { pelaporan, kas, spp, akademik } = data.cakupan;
  if (data.statusData === "lengkap" && pelaporan) {
    return `${pelaporan.tersedia} dari ${pelaporan.total} sekolah sudah melapor`;
  }
  if (data.statusData === "kosong") {
    return "Belum ada sekolah yang melapor pada periode ini";
  }
  const daftar = [];
  if (!kas.lengkap) daftar.push(`Kas ${kas.tersedia}/${kas.total}`);
  if (!spp.lengkap) daftar.push(`SPP ${spp.tersedia}/${spp.total}`);
  if (!akademik.lengkap) daftar.push(`Akademik ${akademik.tersedia}/${akademik.total}`);
  return `Sebagian melapor (${daftar.join(" · ")})`;
}

export function HalamanDashboard({
  data,
  daftarSekolah,
  grafikPilihan,
  tampilkanTooltip,
  onUbahGrafikPilihan,
  onBukaMenu,
  onBukaMenuDenganFokus,
  onPilihAksiPeringatan,
  onBukaNotifikasi,
  onBukaFilter,
  filterBarElemen,
}) {
  const [lihatTabelGrafik, setLihatTabelGrafik] = useState(false);

  if (!data) return null;

  const modeTunggal = data.filter.sekolah !== "semua";
  const { kpi, kas, spp, akademik, grafik, kesimpulanOtomatis } = data;

  const labelRentangKas =
    grafik.kasBulanan.length > 1
      ? `${grafik.kasBulanan[0].label.split(" ")[0]}–${grafik.kasBulanan.at(-1).label}`
      : data.filter.labelBulan;

  // Konfigurasi panel grafik tunggal berdasarkan indikator aktif
  const metaGrafik = {
    "arus-kas": {
      judul: "Tren keuangan",
      subjudul: `${labelRentangKas} · Satuan Rupiah, sumbu mulai Rp0`,
      kesimpulan: kesimpulanOtomatis.keuangan,
      labelTautan: "Lihat rincian keuangan",
      kosong:
        grafik.kasBulanan.length === 0 ||
        grafik.kasBulanan.every((b) => b.kosong),
      aksiTautan: () => onBukaMenuDenganFokus("keuangan", "kas"),
    },
    siswa: {
      judul: "Perkembangan siswa",
      subjudul:
        grafik.trenSiswa.length > 0
          ? `Tahun ajaran ${grafik.trenSiswa[0].tahunAjaran}–${grafik.trenSiswa.at(-1).tahunAjaran} · Satuan jumlah siswa`
          : `Tahun ajaran ${data.filter.tahunAjaran} · Satuan jumlah siswa`,
      kesimpulan: kesimpulanOtomatis.siswa,
      labelTautan: "Lihat siswa & guru",
      kosong: grafik.trenSiswa.length === 0 || grafik.trenSiswa.every((t) => !isAngka(t.total)),
      aksiTautan: () => onBukaMenu("siswa-guru"),
    },
    kehadiran: {
      judul: "Kehadiran siswa",
      subjudul: modeTunggal
        ? `${data.filter.namaCakupan} · ${data.filter.labelBulan} · Persentase kehadiran`
        : `Perbandingan per sekolah · ${data.filter.labelBulan} · Persentase kehadiran`,
      kesimpulan: kesimpulanOtomatis.akademik,
      labelTautan: "Lihat rincian akademik",
      kosong:
        akademik.cakupan.kosong ||
        akademik.perSekolah.every((s) => !isAngka(s.kehadiranPersen)),
      aksiTautan: () => onBukaMenuDenganFokus("akademik", "kehadiran"),
    },
    spp: {
      judul: "Status pembayaran SPP",
      subjudul: `${data.filter.labelBulan} · Memisahkan jumlah siswa dan nominal rupiah`,
      kesimpulan: kesimpulanOtomatis.spp,
      labelTautan: "Lihat rincian SPP",
      kosong: spp.cakupan.kosong,
      aksiTautan: () => onBukaMenuDenganFokus("keuangan", "spp"),
    },
  };

  const infoGrafik = metaGrafik[grafikPilihan] || metaGrafik["arus-kas"];
  const teksCakupan = teksCakupanGambaranUmum(data);

  const itemsKehadiran = akademik.perSekolah.map((s) => ({
    id: s.id,
    nama: s.nama,
    nilai: s.kehadiranPersen,
    keteranganPembentuk: s.tersedia
      ? `${formatAngka(s.hadir)} / ${formatAngka(s.kesempatanHadir)} kesempatan hadir`
      : "Data kehadiran belum tersedia",
    perubahanTeks: isAngka(s.perubahanBulanLalu?.kehadiranPp)
      ? `${formatPoinPersentase(s.perubahanBulanLalu.kehadiranPp)} vs bulan lalu`
      : "Belum ada data periode sebelumnya",
  }));

  const indikatorAlternatif = OPSI_INDIKATOR_GRAFIK.filter((o) => o.id !== grafikPilihan);

  return (
    <div className="y-konten-utama">
      {/* 1. Judul utama + baris filter ringkas */}
      <section className="y-dashboard-atas" aria-label="Ringkasan periode aktif">
        <h1>Ringkasan yayasan</h1>
        {filterBarElemen}
        <p className="y-status-hp-baris">
          {data.simulasi ? "Data simulasi" : "Data operasional"}
          <span className="y-pemisah-garis" aria-hidden="true">/</span>
          <span>{teksCakupan}</span>
        </p>
      </section>

      {/* 2. Perlu perhatian (SEBELUM angka rutin agar langsung terlihat di desktop & HP 390×844) */}
      <PanelPerhatian
        peringatan={data.peringatan}
        ringkasanPeringatan={data.ringkasanPeringatan}
        statusData={data.statusData}
        batas={3}
        tampilkanTooltip={tampilkanTooltip}
        onPilihAksi={onPilihAksiPeringatan}
        onLihatSemua={onBukaNotifikasi}
        onBukaFilter={onBukaFilter}
        idPrefix="aksi-dash"
      />

      {/* 3. Gambaran umum: satu panel berisi empat angka utama */}
      <section className="y-kelompok" aria-label="Gambaran umum">
        <div className="y-kelompok-kepala">
          <h2>Gambaran umum</h2>
          <span className="y-cakupan-teks">
            <IstilahTooltip kunci="cakupan-data" aktif={tampilkanTooltip && data.statusData !== "lengkap"}>
              {teksCakupan}
            </IstilahTooltip>
          </span>
        </div>

        <div className="y-kartu y-empat-angka">
          {/* Angka 1: Sekolah (semua) atau Rombel (satu sekolah) */}
          <div className="y-sel-angka">
            <span className="y-label-angka">
              {modeTunggal ? (
                <IstilahTooltip kunci="rombel" aktif={tampilkanTooltip}>
                  Rombel
                </IstilahTooltip>
              ) : (
                "Sekolah"
              )}
            </span>
            <strong className="y-nilai-angka">{formatAngka(kpi.kartuPertama.nilai)}</strong>
            <span className="y-ket-angka">{kpi.kartuPertama.konteks}</span>
            <button
              type="button"
              className="y-tautan-angka"
              onClick={() => onBukaMenu(kpi.kartuPertama.tujuanMenu)}
            >
              {modeTunggal ? "Lihat rombel" : "Lihat sekolah"}
            </button>
          </div>

          {/* Angka 2: Siswa */}
          <div className="y-sel-angka">
            <span className="y-label-angka">Siswa</span>
            <strong className="y-nilai-angka">{formatAngka(kpi.siswa.nilai)}</strong>
            <span className="y-ket-angka">
              {isAngka(kpi.siswa.perubahan)
                ? `${kpi.siswa.perubahan >= 0 ? "+" : ""}${formatAngka(kpi.siswa.perubahan)} (${
                    kpi.siswa.perubahan >= 0 ? "+" : ""
                  }${formatPersen(kpi.siswa.perubahanPersen)}) vs ${kpi.siswa.tahunPembanding}`
                : `TA ${data.filter.tahunAjaran}`}
            </span>
            <button type="button" className="y-tautan-angka" onClick={() => onBukaMenu("siswa-guru")}>
              Rincian siswa
            </button>
          </div>

          {/* Angka 3: Guru */}
          <div className="y-sel-angka">
            <span className="y-label-angka">Guru</span>
            <strong className="y-nilai-angka">{formatAngka(kpi.guru.nilai)}</strong>
            <span className="y-ket-angka">
              {isAngka(kpi.guru.perubahan)
                ? `${kpi.guru.perubahan >= 0 ? "+" : ""}${formatAngka(kpi.guru.perubahan)} vs ${kpi.guru.tahunPembanding}`
                : `TA ${data.filter.tahunAjaran}`}
            </span>
            <button type="button" className="y-tautan-angka" onClick={() => onBukaMenu("siswa-guru")}>
              Rincian guru
            </button>
          </div>

          {/* Angka 4: Saldo akhir */}
          <div className="y-sel-angka">
            <span className="y-label-angka">
              <IstilahTooltip kunci="saldo-akhir" aktif={tampilkanTooltip}>
                Saldo akhir
              </IstilahTooltip>
            </span>

            {data.kasTerbatas ? (
              <>
                <strong className="y-nilai-angka y-nilai-kecil">Belum dapat dihitung</strong>
                <span className="y-ket-angka">Data pengeluaran belum tersedia</span>
              </>
            ) : kpi.saldoKas.cakupan.lengkap ? (
              <>
                <strong className="y-nilai-angka">{formatRupiahSingkat(kpi.saldoKas.nilai)}</strong>
                <span className="y-ket-angka">
                  {data.filter.labelBulan}
                  {kpi.saldoKas.selisihBulan === 0 ? " · kas seimbang" : isAngka(kpi.saldoKas.selisihBulan)
                    ? ` · ${kpi.saldoKas.selisihBulan < 0 ? "defisit" : "surplus"} ${formatRupiahSingkat(
                        Math.abs(kpi.saldoKas.selisihBulan),
                      )}`
                    : ""}
                </span>
              </>
            ) : kpi.saldoKas.subtotalTersedia ? (
              <>
                <strong className="y-nilai-angka y-nilai-kecil">
                  {formatRupiahSingkat(kpi.saldoKas.subtotalTersedia.saldoAkhir)}
                </strong>
                <span className="y-ket-angka y-teks-kuning">
                  Subtotal · {kpi.saldoKas.subtotalTersedia.labelCakupan}
                </span>
              </>
            ) : (
              <>
                <strong className="y-nilai-angka y-nilai-kecil">Belum ada data</strong>
                <span className="y-ket-angka">{data.filter.labelBulan}</span>
              </>
            )}

            <button
              type="button"
              className="y-tautan-angka"
              onClick={() => onBukaMenuDenganFokus("keuangan", "kas")}
            >
              Rincian kas
            </button>
          </div>
        </div>
      </section>

      {/* 4. Tepat SATU area grafik pilihan di bawah Gambaran umum */}
      <section className="y-kartu y-grafik-utama" aria-label={infoGrafik.judul}>
        <div className="y-grafik-utama-kepala">
          <div>
            <h2>{infoGrafik.judul}</h2>
            <p className="y-subjudul">{infoGrafik.subjudul}</p>
          </div>

          <div className="y-grafik-utama-kontrol">
            <label className="y-pilih-indikator">
              <span className="y-sr-only">Pilih indikator grafik</span>
              <select
                aria-label="Pilih indikator grafik"
                value={grafikPilihan}
                onChange={(e) => {
                  setLihatTabelGrafik(false);
                  onUbahGrafikPilihan(e.target.value);
                }}
              >
                {OPSI_INDIKATOR_GRAFIK.map((opsi) => (
                  <option key={opsi.id} value={opsi.id}>
                    {opsi.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="y-btn-pil"
              aria-pressed={lihatTabelGrafik}
              onClick={() => setLihatTabelGrafik((aktif) => !aktif)}
            >
              {lihatTabelGrafik ? (
                <BarChart3 size={16} aria-hidden="true" />
              ) : (
                <Table2 size={16} aria-hidden="true" />
              )}
              <span>{lihatTabelGrafik ? "Lihat grafik" : "Lihat tabel"}</span>
            </button>
          </div>
        </div>

        {/* Isi grafik aktif atau keadaan kosong dengan tawaran indikator lain */}
        {infoGrafik.kosong ? (
          <div className="y-grafik-kosong" role="status">
            <p>
              <strong>Data {OPSI_INDIKATOR_GRAFIK.find((o) => o.id === grafikPilihan)?.label} belum tersedia</strong>{" "}
              untuk {data.filter.namaCakupan} pada {data.filter.labelBulan}.
            </p>
            <div className="y-grafik-alternatif">
              <span>Coba lihat indikator lain:</span>
              {indikatorAlternatif.map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  className="y-btn-pil"
                  onClick={() => {
                    setLihatTabelGrafik(false);
                    onUbahGrafikPilihan(alt.id);
                  }}
                >
                  {alt.label}
                </button>
              ))}
            </div>
          </div>
        ) : grafikPilihan === "arus-kas" ? (
          <GrafikKasBulanan
            seri={grafik.kasBulanan}
            ringkasanKas={kas}
            tahunAjaran={data.filter.tahunAjaran}
            tanpaBungkus
            lihatTabelEksternal={lihatTabelGrafik}
          />
        ) : grafikPilihan === "siswa" ? (
          <GrafikTrenSiswa
            tren={grafik.trenSiswa}
            daftarSekolah={daftarSekolah}
            modeTunggal={modeTunggal}
            tanpaBungkus
            lihatTabelEksternal={lihatTabelGrafik}
          />
        ) : grafikPilihan === "kehadiran" ? (
          lihatTabelGrafik ? (
            <div className="y-tabel-bungkus">
              <table className="y-tabel y-tabel-padat">
                <thead>
                  <tr>
                    <th>Sekolah</th>
                    <th className="y-kanan">Hadir</th>
                    <th className="y-kanan">Kesempatan hadir</th>
                    <th className="y-kanan">Kehadiran</th>
                    <th className="y-kanan">Perubahan vs bulan lalu</th>
                  </tr>
                </thead>
                <tbody>
                  {akademik.perSekolah.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.nama}</strong>
                      </td>
                      <td className="y-kanan y-angka">{formatAngka(s.hadir)}</td>
                      <td className="y-kanan y-angka">{formatAngka(s.kesempatanHadir)}</td>
                      <td className="y-kanan y-angka">{formatPersen(s.kehadiranPersen)}</td>
                      <td className="y-kanan y-angka">
                        {formatPoinPersentase(s.perubahanBulanLalu?.kehadiranPp, "-")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <GrafikBatangHorizontal
              items={itemsKehadiran}
              satuan="%"
              ambang={data.aturanPeringatan.kehadiranMinPersen}
              nilaiMaks={100}
            />
          )
        ) : (
          <GrafikStatusSpp
            spp={spp}
            periodeLabel={data.filter.labelBulan}
            tanpaBungkus
            lihatTabelEksternal={lihatTabelGrafik}
          />
        )}

        <div className="y-grafik-kaki">
          <p className="y-kesimpulan-utama">{infoGrafik.kesimpulan}</p>
          <button type="button" className="y-btn-tautan" onClick={infoGrafik.aksiTautan}>
            <span>{infoGrafik.labelTautan}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 5. Baris bawah ringkas: waktu pembaruan WIB + akses Bandingkan sekolah & Buka laporan */}
      <footer className="y-dashboard-bawah">
        <span className="y-waktu-update">Diperbarui {formatWaktuWib(data.diperbaruiTerakhir)}</span>
        <div className="y-bawah-tautan">
          <button type="button" className="y-btn-tautan" onClick={() => onBukaMenu("sekolah")}>
            Bandingkan sekolah
          </button>
          <button type="button" className="y-btn-tautan" onClick={() => onBukaMenu("laporan")}>
            <span>Buka laporan</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
