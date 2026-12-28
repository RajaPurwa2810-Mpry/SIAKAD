// Kumpulan komponen grafik SVG responsif tanpa ketergantungan hover.
// Dilengkapi kesimpulan otomatis, dukungan keyboard/ketuk, dan tombol alternatif tampilan tabel.
// Selaras dengan palet tenang #08665F (aksi/pemasukan), #86A5C2 (pengeluaran), dan #A53428 (defisit).

import { useState } from "react";
import { Table2, BarChart3, ArrowRight } from "lucide-react";
import {
  formatAngka,
  formatDesimal,
  formatPersen,
  formatPoinPersentase,
  formatRupiah,
  formatRupiahSingkat,
  isAngka,
  warnaSekolah,
} from "./format.js";

function ekstrakNilaiBulanKas(item) {
  return {
    pemasukan: item.lengkap ? item.pemasukan : item.subtotalPemasukan,
    pengeluaran: item.lengkap ? item.pengeluaran : item.subtotalPengeluaran,
    selisih: item.lengkap ? item.selisih : item.subtotalSelisih,
  };
}

function formatLabelSelisihKas(selisih) {
  if (!isAngka(selisih)) return "Belum tersedia";
  const tanda = selisih > 0 ? "+" : "";
  const status = selisih < 0 ? "Defisit" : selisih > 0 ? "Surplus" : "Seimbang";
  return `${tanda}${formatRupiah(selisih)} (${status})`;
}

// =========================================================================
// 1. GRAFIK GARIS: Perkembangan Jumlah Siswa (Maksimal 5 Tahun Ajaran)
// =========================================================================

export function GrafikTrenSiswa({
  tren = [],
  daftarSekolah = [],
  kesimpulan,
  modeTunggal = false,
  onBukaRincian,
  tanpaBungkus = false,
  lihatTabelEksternal,
}) {
  const [modeBanding, setModeBanding] = useState(false);
  const [lihatTabelLokal, setLihatTabelLokal] = useState(false);
  const lihatTabel = typeof lihatTabelEksternal === "boolean" ? lihatTabelEksternal : lihatTabelLokal;

  const tampilBanyakSekolah = !modeTunggal && modeBanding && daftarSekolah.length > 1;
  const semuaNilai = tampilBanyakSekolah
    ? tren.flatMap((t) => daftarSekolah.map((s) => t.perSekolah?.[s.id]).filter(isAngka))
    : tren.map((t) => t.total).filter(isAngka);

  const nilaiMaks = semuaNilai.length ? Math.max(...semuaNilai) : 100;
  const nilaiMin = tampilBanyakSekolah
    ? 0
    : Math.max(0, Math.floor((Math.min(...semuaNilai, nilaiMaks) * 0.85) / 100) * 100);
  const batasAtas = Math.ceil((nilaiMaks * 1.12) / 100) * 100 || 100;
  const rentang = Math.max(1, batasAtas - nilaiMin);

  const lebarSvg = 680;
  const tinggiSvg = 240;
  const padding = { top: 28, right: tampilBanyakSekolah ? 96 : 36, bottom: 38, left: 56 };
  const lebarPlot = lebarSvg - padding.left - padding.right;
  const tinggiPlot = tinggiSvg - padding.top - padding.bottom;

  const posisiX = (indeks) =>
    tren.length <= 1
      ? padding.left + lebarPlot / 2
      : padding.left + (indeks / (tren.length - 1)) * lebarPlot;

  const posisiY = (nilai) => padding.top + tinggiPlot - ((nilai - nilaiMin) / rentang) * tinggiPlot;

  const garisGrid = [0, 0.25, 0.5, 0.75, 1].map((proporsi) => {
    const nilai = Math.round(nilaiMin + rentang * proporsi);
    return { val: nilai, y: posisiY(nilai) };
  });

  const labelAkhirSekolah = tampilBanyakSekolah
    ? daftarSekolah
        .map((sekolah) => {
          const nilaiTerakhir = tren.at(-1)?.perSekolah?.[sekolah.id];
          return {
            ...sekolah,
            nilai: nilaiTerakhir,
            yAsli: isAngka(nilaiTerakhir) ? posisiY(nilaiTerakhir) : 0,
          };
        })
        .filter((item) => isAngka(item.nilai))
        .sort((a, b) => a.yAsli - b.yAsli)
        .reduce((hasil, item) => {
          const ySebelumnya = hasil.length ? hasil.at(-1).yLabel : -999;
          const yLabel = Math.max(item.yAsli, ySebelumnya + 18);
          hasil.push({ ...item, yLabel });
          return hasil;
        }, [])
    : [];

  const isi = (
    <>
      {!tanpaBungkus && (
        <div className="y-grafik-kepala">
          <div>
            <h3>Perkembangan siswa ({tren.length} tahun ajaran)</h3>
            <p className="y-subjudul">
              Satuan: jumlah siswa per tahun ajaran ({tren[0]?.tahunAjaran} – {tren.at(-1)?.tahunAjaran})
            </p>
          </div>

          <div className="y-grafik-kontrol">
            {!modeTunggal && daftarSekolah.length > 1 && (
              <button
                type="button"
                className="y-btn-pil"
                aria-pressed={modeBanding}
                onClick={() => setModeBanding((aktif) => !aktif)}
              >
                {modeBanding ? "Tampilkan total yayasan" : `Bandingkan ${daftarSekolah.length} sekolah`}
              </button>
            )}
            <button
              type="button"
              className="y-btn-pil"
              aria-pressed={lihatTabel}
              onClick={() => setLihatTabelLokal((aktif) => !aktif)}
            >
              {lihatTabel ? <BarChart3 size={16} aria-hidden="true" /> : <Table2 size={16} aria-hidden="true" />}
              {lihatTabel ? "Grafik" : "Tabel"}
            </button>
          </div>
        </div>
      )}

      {tanpaBungkus && !modeTunggal && daftarSekolah.length > 1 && !lihatTabel && (
        <div className="y-grafik-subkontrol">
          <button
            type="button"
            className="y-btn-pil"
            aria-pressed={modeBanding}
            onClick={() => setModeBanding((aktif) => !aktif)}
          >
            {modeBanding ? "Tampilkan total yayasan" : `Bandingkan ${daftarSekolah.length} sekolah`}
          </button>
        </div>
      )}

      {tren.length === 0 || semuaNilai.length === 0 ? (
        <p className="y-kosong">Data riwayat siswa belum tersedia.</p>
      ) : lihatTabel ? (
        <div className="y-tabel-bungkus">
          <table className="y-tabel y-tabel-padat">
            <thead>
              <tr>
                <th>Tahun ajaran</th>
                <th className="y-kanan">Total siswa</th>
                {!modeTunggal &&
                  daftarSekolah.map((sekolah) => (
                    <th key={sekolah.id} className="y-kanan">
                      {sekolah.nama}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {tren.map((baris) => (
                <tr key={baris.tahunAjaran} className={baris.terpilih ? "y-baris-sorot" : ""}>
                  <td>
                    <strong>{baris.tahunAjaran}</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(baris.total)}</td>
                  {!modeTunggal &&
                    daftarSekolah.map((sekolah) => (
                      <td key={sekolah.id} className="y-kanan y-angka">
                        {formatAngka(baris.perSekolah?.[sekolah.id])}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="y-svg-wrap">
            <svg
              viewBox={`0 0 ${lebarSvg} ${tinggiSvg}`}
              role="img"
              aria-label={`Grafik garis perkembangan siswa dari ${tren[0]?.tahunAjaran} sampai ${tren.at(-1)?.tahunAjaran}`}
            >
              {garisGrid.map((garis) => (
                <g key={garis.val}>
                  <line
                    x1={padding.left}
                    x2={lebarSvg - padding.right}
                    y1={garis.y}
                    y2={garis.y}
                    stroke="#D9E2E9"
                    strokeWidth="1"
                  />
                  <text
                    x={padding.left - 8}
                    y={garis.y + 4}
                    textAnchor="end"
                    fontSize="11.5"
                    fill="#506579"
                  >
                    {formatAngka(garis.val)}
                  </text>
                </g>
              ))}

              {!tampilBanyakSekolah ? (
                <>
                  <polyline
                    fill="none"
                    stroke="#08665F"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={tren
                      .map((t, i) => (isAngka(t.total) ? `${posisiX(i)},${posisiY(t.total)}` : ""))
                      .filter(Boolean)
                      .join(" ")}
                  />
                  {tren.map((t, i) => {
                    if (!isAngka(t.total)) return null;
                    const cx = posisiX(i);
                    const cy = posisiY(t.total);
                    return (
                      <g key={t.tahunAjaran}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={t.terpilih ? 6.5 : 4.8}
                          fill={t.terpilih ? "#162F46" : "#08665F"}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <text
                          x={cx}
                          y={cy - 11}
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight={t.terpilih ? "700" : "600"}
                          fill="#162F46"
                        >
                          {formatAngka(t.total)}
                        </text>
                      </g>
                    );
                  })}
                </>
              ) : (
                <>
                  {daftarSekolah.map((sekolah) => {
                    const warna = warnaSekolah(sekolah.id);
                    const titikGaris = tren
                      .map((t, i) => {
                        const nilai = t.perSekolah?.[sekolah.id];
                        return isAngka(nilai) ? `${posisiX(i)},${posisiY(nilai)}` : "";
                      })
                      .filter(Boolean)
                      .join(" ");

                    return (
                      <g key={sekolah.id}>
                        <polyline
                          fill="none"
                          stroke={warna}
                          strokeWidth="2.6"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={titikGaris}
                        />
                        {tren.map((t, i) => {
                          const nilai = t.perSekolah?.[sekolah.id];
                          if (!isAngka(nilai)) return null;
                          return (
                            <circle
                              key={t.tahunAjaran}
                              cx={posisiX(i)}
                              cy={posisiY(nilai)}
                              r={t.terpilih ? 5 : 3.5}
                              fill={warna}
                              stroke="#FFFFFF"
                              strokeWidth="1.5"
                            />
                          );
                        })}
                      </g>
                    );
                  })}

                  {labelAkhirSekolah.map((item) => (
                    <text
                      key={item.id}
                      x={lebarSvg - padding.right + 8}
                      y={item.yLabel + 4}
                      fontSize="11.5"
                      fontWeight="700"
                      fill={warnaSekolah(item.id)}
                    >
                      {item.nama.split(" ")[0]}: {formatAngka(item.nilai)}
                    </text>
                  ))}
                </>
              )}

              {tren.map((t, i) => (
                <text
                  key={t.tahunAjaran}
                  x={posisiX(i)}
                  y={tinggiSvg - 12}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={t.terpilih ? "700" : "500"}
                  fill={t.terpilih ? "#162F46" : "#506579"}
                >
                  {t.tahunAjaran}
                </text>
              ))}
            </svg>
          </div>

          {tampilBanyakSekolah && (
            <div className="y-legenda">
              {daftarSekolah.map((sekolah) => (
                <span key={sekolah.id} className="y-legenda-item">
                  <i style={{ background: warnaSekolah(sekolah.id) }} />
                  {sekolah.nama} ({formatAngka(tren.at(-1)?.perSekolah?.[sekolah.id])})
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {!tanpaBungkus && (
        <div className="y-grafik-kaki">
          <p className="y-kesimpulan-kecil">{kesimpulan}</p>
          {onBukaRincian && (
            <button type="button" className="y-btn-tautan" onClick={onBukaRincian}>
              Lihat siswa &amp; guru <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </>
  );

  if (tanpaBungkus) return isi;

  return (
    <section className="y-panel-grafik" aria-label="Perkembangan jumlah siswa">
      {isi}
    </section>
  );
}

// =========================================================================
// 2. DIAGRAM DONAT (Semua Sekolah) / PERBANDINGAN TAHUNAN (1 Sekolah)
// =========================================================================

export function GrafikPersebaranSiswa({ persebaran, tahunAjaran, onPilihSekolah }) {
  const [sorotId, setSorotId] = useState("");

  if (!persebaran) return null;

  if (persebaran.mode === "perbandingan-tahunan") {
    const siswaIni = persebaran.siswaTahunIni;
    const siswaLalu = persebaran.siswaTahunSebelumnya;
    const nilaiMaks = Math.max(siswaIni || 0, siswaLalu || 0, 1);
    const naik = isAngka(persebaran.selisih) && persebaran.selisih >= 0;

    return (
      <section className="y-panel-grafik" aria-label="Perbandingan siswa tahun ini dan sebelumnya">
        <div className="y-grafik-kepala">
          <div>
            <h3>Perbandingan jumlah siswa</h3>
            <p className="y-subjudul">
              {persebaran.sekolahNama} · {persebaran.tahunSebelumnya || "Tahun lalu"} vs{" "}
              {persebaran.tahunIni}
            </p>
          </div>
        </div>

        <div className="y-banding-tahunan">
          {persebaran.tahunSebelumnya && isAngka(siswaLalu) ? (
            <div className="y-batang-yoy">
              <div className="y-batang-yoy-baris">
                <span>{persebaran.tahunSebelumnya}</span>
                <strong>{formatAngka(siswaLalu)} siswa</strong>
              </div>
              <div className="y-trek">
                <div className="y-isi-trek y-isi-abu" style={{ width: `${(siswaLalu / nilaiMaks) * 100}%` }} />
              </div>
            </div>
          ) : (
            <p className="y-subjudul">Belum ada data periode sebelumnya.</p>
          )}

          <div className="y-batang-yoy">
            <div className="y-batang-yoy-baris">
              <span>{persebaran.tahunIni} (terpilih)</span>
              <strong>{formatAngka(siswaIni)} siswa</strong>
            </div>
            <div className="y-trek">
              <div
                className="y-isi-trek y-isi-aksen"
                style={{ width: isAngka(siswaIni) ? `${(siswaIni / nilaiMaks) * 100}%` : "0%" }}
              />
            </div>
          </div>
        </div>

        <div className="y-grafik-kaki">
          <p className="y-kesimpulan-kecil">
            {isAngka(persebaran.selisih)
              ? `Perubahan dari ${persebaran.tahunSebelumnya}: ${naik ? "+" : ""}${formatAngka(persebaran.selisih)} siswa (${naik ? "+" : ""}${formatPersen(persebaran.persen)}).`
              : "Belum ada data periode sebelumnya."}
          </p>
        </div>
      </section>
    );
  }

  const daftarItem = persebaran.item || [];
  const totalSiswa = persebaran.total || 0;
  const radius = 64;
  const keliling = 2 * Math.PI * radius;
  let akumulasiPanjang = 0;

  return (
    <section className="y-panel-grafik" aria-label="Persebaran siswa per sekolah">
      <div className="y-grafik-kepala">
        <div>
          <h3>Persebaran siswa</h3>
          <p className="y-subjudul">
            Tahun ajaran {tahunAjaran} · Pilih sekolah di legenda untuk melihat rincian
          </p>
        </div>
      </div>

      <div className="y-donat-tata">
        <div className="y-donat-svg">
          <svg
            viewBox="0 0 180 180"
            role="img"
            aria-label={`Total ${formatAngka(totalSiswa)} siswa tersebar di ${daftarItem.length} sekolah`}
          >
            <circle cx="90" cy="90" r={radius} fill="none" stroke="#D9E2E9" strokeWidth="24" />
            {daftarItem.map((item) => {
              const porsi = totalSiswa > 0 && isAngka(item.siswa) ? item.siswa / totalSiswa : 0;
              const panjangBusur = porsi * keliling;
              const offsetBusur = -akumulasiPanjang;
              akumulasiPanjang += panjangBusur;

              const sedangAktif = !sorotId || sorotId === item.id;
              return (
                <circle
                  key={item.id}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={warnaSekolah(item.id)}
                  strokeWidth={sorotId === item.id ? 28 : 24}
                  strokeDasharray={`${panjangBusur} ${keliling}`}
                  strokeDashoffset={offsetBusur}
                  transform="rotate(-90 90 90)"
                  opacity={sedangAktif ? 1 : 0.35}
                />
              );
            })}
            <text x="90" y="85" textAnchor="middle" fontSize="22" fontWeight="700" fill="#162F46">
              {formatAngka(totalSiswa)}
            </text>
            <text x="90" y="105" textAnchor="middle" fontSize="12" fill="#506579">
              total siswa
            </text>
          </svg>
        </div>

        <ul className="y-donat-legenda">
          {daftarItem.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`y-legenda-tombol ${sorotId === item.id ? "aktif" : ""}`}
                onMouseEnter={() => setSorotId(item.id)}
                onMouseLeave={() => setSorotId("")}
                onFocus={() => setSorotId(item.id)}
                onBlur={() => setSorotId("")}
                onClick={() => onPilihSekolah && onPilihSekolah(item.id)}
              >
                <span className="y-legenda-nama">
                  <i style={{ background: warnaSekolah(item.id) }} />
                  {item.nama}
                </span>
                <span className="y-legenda-nilai">
                  <strong>{formatAngka(item.siswa)}</strong> ({formatPersen(item.persen)})
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// =========================================================================
// 3. DIAGRAM BATANG BERPASANGAN: Pemasukan & Pengeluaran Kas (Sumbu Y = 0)
// =========================================================================

export function GrafikKasBulanan({
  seri = [],
  ringkasanKas,
  tahunAjaran,
  kesimpulan,
  onBukaRincian,
  tanpaBungkus = false,
  lihatTabelEksternal,
}) {
  const [lihatTabelLokal, setLihatTabelLokal] = useState(false);
  const [bulanFokus, setBulanFokus] = useState("");
  const lihatTabel = typeof lihatTabelEksternal === "boolean" ? lihatTabelEksternal : lihatTabelLokal;

  const semuaNilai = seri
    .flatMap((b) => {
      const nilai = ekstrakNilaiBulanKas(b);
      return [nilai.pemasukan, nilai.pengeluaran];
    })
    .filter(isAngka);

  const adaDataKas = semuaNilai.length > 0;
  const nilaiMaks = adaDataKas ? Math.max(...semuaNilai) : 100_000_000;
  const pakaiSkalaJuta = nilaiMaks >= 10_000_000;

  let langkahSkala = 10_000;
  if (nilaiMaks >= 50_000_000) langkahSkala = 50_000_000;
  else if (nilaiMaks >= 5_000_000) langkahSkala = 1_000_000;
  else if (nilaiMaks >= 500_000) langkahSkala = 250_000;
  else if (nilaiMaks >= 50_000) langkahSkala = 100_000;

  const batasAtas = Math.ceil(nilaiMaks / langkahSkala) * langkahSkala || langkahSkala;

  const lebarSvg = 680;
  const tinggiSvg = 235;
  const padding = { top: 26, right: 20, bottom: 40, left: 68 };
  const lebarPlot = lebarSvg - padding.left - padding.right;
  const tinggiPlot = tinggiSvg - padding.top - padding.bottom;

  const posisiY = (nilai) => padding.top + tinggiPlot - (nilai / batasAtas) * tinggiPlot;
  const garisGrid = [0, 0.5, 1].map((proporsi) => {
    const nilai = Math.round(batasAtas * proporsi);
    return { val: nilai, y: posisiY(nilai) };
  });

  const lebarGrup = seri.length ? lebarPlot / seri.length : lebarPlot;
  const lebarBatang = Math.min(26, Math.max(12, lebarGrup * 0.24));

  const itemFokus =
    seri.find((b) => b.bulan === bulanFokus) || seri.find((b) => b.terpilih) || seri.at(-1);
  const nilaiFokus = itemFokus ? ekstrakNilaiBulanKas(itemFokus) : null;

  const isi = (
    <>
      {!tanpaBungkus && (
        <div className="y-grafik-kepala">
          <div>
            <h3>Pemasukan &amp; pengeluaran kas</h3>
            <p className="y-subjudul">
              Tahun ajaran {tahunAjaran} (Juli s.d. bulan terpilih) · Satuan Rupiah, sumbu mulai Rp0
            </p>
          </div>

          <button
            type="button"
            className="y-btn-pil"
            aria-pressed={lihatTabel}
            onClick={() => setLihatTabelLokal((aktif) => !aktif)}
          >
            {lihatTabel ? <BarChart3 size={16} aria-hidden="true" /> : <Table2 size={16} aria-hidden="true" />}
            {lihatTabel ? "Grafik" : "Tabel"}
          </button>
        </div>
      )}

      {!adaDataKas ? (
        <p className="y-kosong">Belum ada data arus kas bulanan pada periode ini.</p>
      ) : lihatTabel ? (
        <div className="y-tabel-bungkus">
          <table className="y-tabel y-tabel-padat">
            <thead>
              <tr>
                <th>Bulan</th>
                <th className="y-kanan">Pemasukan</th>
                <th className="y-kanan">Pengeluaran</th>
                <th className="y-kanan">Selisih</th>
              </tr>
            </thead>
            <tbody>
              {seri.map((b) => {
                const { pemasukan, pengeluaran, selisih } = ekstrakNilaiBulanKas(b);
                return (
                  <tr key={b.bulan} className={b.terpilih ? "y-baris-sorot" : ""}>
                    <td>
                      <strong>{b.label}</strong>
                      {!b.lengkap && (
                        <small>
                          {b.tersedia}/{b.totalSekolah} sekolah
                        </small>
                      )}
                    </td>
                    <td className="y-kanan y-angka">{formatRupiah(pemasukan)}</td>
                    <td className="y-kanan y-angka">{formatRupiah(pengeluaran)}</td>
                    <td
                      className={`y-kanan y-angka ${
                        isAngka(selisih) && selisih < 0 ? "y-teks-merah" : "y-teks-hijau"
                      }`}
                    >
                      {isAngka(selisih) ? `${selisih > 0 ? "+" : ""}${formatRupiah(selisih)}` : "Belum tersedia"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="y-legenda">
            <span className="y-legenda-item">
              <i style={{ background: "#08665F" }} /> Pemasukan
            </span>
            <span className="y-legenda-item">
              <i style={{ background: "#86A5C2" }} /> Pengeluaran
            </span>
            <span className="y-legenda-item">
              <i style={{ background: "#A53428" }} /> Pengeluaran melebihi pemasukan (defisit)
            </span>
          </div>

          <div className="y-svg-wrap">
            <svg
              viewBox={`0 0 ${lebarSvg} ${tinggiSvg}`}
              role="img"
              aria-label="Diagram batang berpasangan pemasukan dan pengeluaran per bulan mulai dari nol"
            >
              {garisGrid.map((garis) => (
                <g key={garis.val}>
                  <line
                    x1={padding.left}
                    x2={lebarSvg - padding.right}
                    y1={garis.y}
                    y2={garis.y}
                    stroke="#D9E2E9"
                    strokeWidth="1"
                  />
                  <text
                    x={padding.left - 10}
                    y={garis.y + 4}
                    textAnchor="end"
                    fontSize="12"
                    fill="#506579"
                  >
                    {pakaiSkalaJuta ? Math.round(garis.val / 1_000_000) : formatRupiahSingkat(garis.val)}
                  </text>
                </g>
              ))}

              {seri.map((b, i) => {
                const tengahX = padding.left + lebarGrup * i + lebarGrup / 2;
                const { pemasukan, pengeluaran } = ekstrakNilaiBulanKas(b);
                const dasarY = posisiY(0);
                const tinggiPemasukan = isAngka(pemasukan) ? dasarY - posisiY(pemasukan) : 0;
                const tinggiPengeluaran = isAngka(pengeluaran) ? dasarY - posisiY(pengeluaran) : 0;
                const disorot = b.terpilih || b.bulan === bulanFokus;
                const warnaKeluar = b.defisit ? "#A53428" : "#86A5C2";

                const labelPemasukan = pakaiSkalaJuta
                  ? Math.round(pemasukan / 1_000_000)
                  : formatRupiahSingkat(pemasukan);

                const jutaPengeluaran = isAngka(pengeluaran) ? pengeluaran / 1_000_000 : 0;
                const labelPengeluaran = pakaiSkalaJuta
                  ? Number.isInteger(jutaPengeluaran)
                    ? jutaPengeluaran
                    : jutaPengeluaran.toFixed(1).replace(".", ",")
                  : formatRupiahSingkat(pengeluaran);

                return (
                  <g
                    key={b.bulan}
                    className="y-batang-klik"
                    tabIndex={0}
                    role="button"
                    aria-label={`${b.label}: pemasukan ${formatRupiah(pemasukan)}, pengeluaran ${formatRupiah(pengeluaran)}`}
                    onClick={() => setBulanFokus(b.bulan)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setBulanFokus(b.bulan);
                      }
                    }}
                  >
                    {disorot && (
                      <rect
                        x={tengahX - lebarBatang - 7}
                        y={padding.top - 6}
                        width={lebarBatang * 2 + 18}
                        height={tinggiPlot + 10}
                        rx="8"
                        fill="#E0F2ED"
                        opacity="0.55"
                      />
                    )}

                    {isAngka(pemasukan) && (
                      <>
                        <rect
                          x={tengahX - lebarBatang - 2}
                          y={dasarY - tinggiPemasukan}
                          width={lebarBatang}
                          height={Math.max(1, tinggiPemasukan)}
                          rx="3"
                          fill="#08665F"
                        />
                        <text
                          x={tengahX - lebarBatang / 2 - 2}
                          y={dasarY - tinggiPemasukan - 5}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill="#162F46"
                        >
                          {labelPemasukan}
                        </text>
                      </>
                    )}

                    {isAngka(pengeluaran) && (
                      <>
                        <rect
                          x={tengahX + 2}
                          y={dasarY - tinggiPengeluaran}
                          width={lebarBatang}
                          height={Math.max(1, tinggiPengeluaran)}
                          rx="3"
                          fill={warnaKeluar}
                        />
                        <text
                          x={tengahX + lebarBatang / 2 + 2}
                          y={dasarY - tinggiPengeluaran - 5}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill={b.defisit ? "#A53428" : "#506579"}
                        >
                          {labelPengeluaran}
                        </text>
                      </>
                    )}

                    <text
                      x={tengahX}
                      y={tinggiSvg - 16}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight={b.terpilih ? "700" : "500"}
                      fill={b.terpilih ? "#162F46" : "#506579"}
                    >
                      {b.labelSingkat}
                    </text>

                    {!b.lengkap && !b.kosong && (
                      <text x={tengahX} y={tinggiSvg - 4} textAnchor="middle" fontSize="9.5" fill="#9A5404">
                        {b.tersedia}/{b.totalSekolah}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="y-catatan-kecil">
            {pakaiSkalaJuta
              ? "Angka pada sumbu dan batang dalam juta rupiah. Ketuk bulan untuk melihat rinciannya."
              : "Ketuk bulan untuk melihat rinciannya."}
          </p>

          {itemFokus && nilaiFokus && (
            <div className="y-fokus-baris" role="status">
              <strong>
                {itemFokus.label}
                {itemFokus.terpilih ? " (bulan terpilih)" : ""}
                {!itemFokus.lengkap && !itemFokus.kosong
                  ? ` · Subtotal ${itemFokus.tersedia}/${itemFokus.totalSekolah} sekolah`
                  : ""}
                :
              </strong>{" "}
              Pemasukan {formatRupiah(nilaiFokus.pemasukan)} · Pengeluaran{" "}
              {formatRupiah(nilaiFokus.pengeluaran)} · Selisih{" "}
              <strong
                className={
                  isAngka(nilaiFokus.selisih) && nilaiFokus.selisih < 0
                    ? "y-teks-merah"
                    : "y-teks-hijau"
                }
              >
                {formatLabelSelisihKas(nilaiFokus.selisih)}
              </strong>
            </div>
          )}
        </>
      )}

      {!tanpaBungkus && (
        <div className="y-grafik-kaki">
          <p className="y-kesimpulan-kecil">{kesimpulan}</p>
          {onBukaRincian && (
            <button type="button" className="y-btn-tautan" onClick={onBukaRincian}>
              Lihat rincian keuangan <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {ringkasanKas?.alasanTanpaPembanding && (
        <p className="y-catatan-kecil">{ringkasanKas.alasanTanpaPembanding}</p>
      )}
    </>
  );

  if (tanpaBungkus) return isi;

  return (
    <section className="y-panel-grafik" aria-label="Pemasukan dan pengeluaran kas bulanan">
      {isi}
    </section>
  );
}

// =========================================================================
// 4. BATANG BERTUMPUK STATUS SPP (Memisahkan Jumlah Siswa & Nominal Rupiah)
// =========================================================================

export function GrafikStatusSpp({
  spp,
  periodeLabel,
  kesimpulan,
  onBukaRincian,
  tanpaBungkus = false,
  lihatTabelEksternal,
}) {
  const [lihatTabelLokal, setLihatTabelLokal] = useState(false);
  const lihatTabel = typeof lihatTabelEksternal === "boolean" ? lihatTabelEksternal : lihatTabelLokal;

  if (!spp) return null;

  const dataAktif = spp.cakupan.lengkap ? spp : spp.subtotalTersedia;
  const kosong = spp.cakupan.kosong || !dataAktif;

  const isi = (
    <>
      {!tanpaBungkus && (
        <div className="y-grafik-kepala">
          <div>
            <h3>Status pembayaran SPP</h3>
            <p className="y-subjudul">
              {periodeLabel} ·{" "}
              {!spp.cakupan.lengkap && !spp.cakupan.kosong ? `${spp.cakupan.label} · ` : ""}
              Jumlah siswa dibedakan dari nominal rupiah
            </p>
          </div>

          <button
            type="button"
            className="y-btn-pil"
            aria-pressed={lihatTabel}
            onClick={() => setLihatTabelLokal((aktif) => !aktif)}
          >
            {lihatTabel ? <BarChart3 size={16} aria-hidden="true" /> : <Table2 size={16} aria-hidden="true" />}
            {lihatTabel ? "Grafik" : "Tabel"}
          </button>
        </div>
      )}

      {kosong ? (
        <p className="y-kosong">Belum ada data tagihan SPP pada periode ini.</p>
      ) : lihatTabel ? (
        <div className="y-tabel-bungkus">
          <table className="y-tabel y-tabel-padat">
            <thead>
              <tr>
                <th>Status SPP</th>
                <th className="y-kanan">Siswa</th>
                <th className="y-kanan">Persentase</th>
                <th className="y-kanan">Nominal (Rp)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Lunas</td>
                <td className="y-kanan y-angka">{formatAngka(dataAktif.lunas)}</td>
                <td className="y-kanan y-angka">{formatPersen(dataAktif.persenLunas)}</td>
                <td className="y-kanan y-angka">{formatRupiah(dataAktif.pembayaranTercatat)}</td>
              </tr>
              <tr>
                <td>Belum jatuh tempo</td>
                <td className="y-kanan y-angka">{formatAngka(dataAktif.belumJatuhTempo)}</td>
                <td className="y-kanan y-angka">{formatPersen(dataAktif.persenBelumJatuhTempo)}</td>
                <td className="y-kanan y-angka">{formatRupiah(dataAktif.nominalBelumJatuhTempo)}</td>
              </tr>
              <tr>
                <td>Menunggak</td>
                <td className="y-kanan y-angka y-teks-merah">{formatAngka(dataAktif.menunggak)}</td>
                <td className="y-kanan y-angka y-teks-merah">{formatPersen(dataAktif.persenMenunggak)}</td>
                <td className="y-kanan y-angka y-teks-merah">{formatRupiah(dataAktif.nominalTunggakan)}</td>
              </tr>
              <tr className="y-baris-sorot">
                <td>
                  <strong>Total tertagih</strong>
                </td>
                <td className="y-kanan y-angka">
                  <strong>{formatAngka(dataAktif.totalTertagih)}</strong>
                </td>
                <td className="y-kanan y-angka">
                  <strong>{isAngka(dataAktif.totalTertagih) && dataAktif.totalTertagih > 0 ? "100,0%" : "-"}</strong>
                </td>
                <td className="y-kanan y-angka">
                  <strong>{formatRupiah(dataAktif.totalTagihan)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div
            className="y-tumpuk-batang"
            role="img"
            aria-label={`Lunas ${formatAngka(dataAktif.lunas)} siswa, belum jatuh tempo ${formatAngka(dataAktif.belumJatuhTempo)} siswa, menunggak ${formatAngka(dataAktif.menunggak)} siswa`}
          >
            <div
              className="y-segmen y-seg-hijau"
              style={{ width: `${dataAktif.persenLunas || 0}%` }}
              title={`Lunas: ${formatAngka(dataAktif.lunas)} siswa`}
            />
            <div
              className="y-segmen y-seg-biru"
              style={{ width: `${dataAktif.persenBelumJatuhTempo || 0}%` }}
              title={`Belum jatuh tempo: ${formatAngka(dataAktif.belumJatuhTempo)} siswa`}
            />
            <div
              className="y-segmen y-seg-merah"
              style={{ width: `${dataAktif.persenMenunggak || 0}%` }}
              title={`Menunggak: ${formatAngka(dataAktif.menunggak)} siswa`}
            />
          </div>

          <div className="y-spp-rincian">
            <div className="y-spp-baris">
              <span className="y-spp-label">
                <i style={{ background: "#08665F" }} /> Lunas
              </span>
              <span className="y-spp-angka">
                <strong>{formatAngka(dataAktif.lunas)} siswa</strong> ({formatPersen(dataAktif.persenLunas)})
              </span>
              <span className="y-spp-rupiah">{formatRupiah(dataAktif.pembayaranTercatat)}</span>
            </div>

            <div className="y-spp-baris">
              <span className="y-spp-label">
                <i style={{ background: "#86A5C2" }} /> Belum jatuh tempo
              </span>
              <span className="y-spp-angka">
                <strong>{formatAngka(dataAktif.belumJatuhTempo)} siswa</strong> (
                {formatPersen(dataAktif.persenBelumJatuhTempo)})
              </span>
              <span className="y-spp-rupiah">{formatRupiah(dataAktif.nominalBelumJatuhTempo)}</span>
            </div>

            <div className="y-spp-baris y-spp-tunggak">
              <span className="y-spp-label">
                <i style={{ background: "#A53428" }} /> Menunggak
              </span>
              <span className="y-spp-angka">
                <strong>{formatAngka(dataAktif.menunggak)} siswa</strong> (
                {formatPersen(dataAktif.persenMenunggak)})
              </span>
              <span className="y-spp-rupiah y-teks-merah">
                <strong>{formatRupiah(dataAktif.nominalTunggakan)}</strong>
              </span>
            </div>
          </div>

          {spp.catatanPembulatan && <p className="y-catatan-kecil">{spp.catatanPembulatan}</p>}
        </>
      )}

      {!tanpaBungkus && (
        <div className="y-grafik-kaki">
          <p className="y-kesimpulan-kecil">{kesimpulan}</p>
          {onBukaRincian && (
            <button type="button" className="y-btn-tautan" onClick={onBukaRincian}>
              Lihat rincian SPP <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </>
  );

  if (tanpaBungkus) return isi;

  return (
    <section className="y-panel-grafik" aria-label="Status pembayaran SPP">
      {isi}
    </section>
  );
}

// =========================================================================
// 5. GRAFIK BATANG HORIZONTAL: Indikator Akademik / Kehadiran per Sekolah
// =========================================================================

export function GrafikBatangHorizontal({ items = [], satuan = "%", ambang = null, nilaiMaks = 100 }) {
  return (
    <div className="y-hbar-daftar">
      {items.map((item) => {
        const nilaiValid = isAngka(item.nilai);
        const lebarPersen = nilaiValid ? Math.min(100, Math.max(0, (item.nilai / nilaiMaks) * 100)) : 0;
        const perluTinjau = nilaiValid && isAngka(ambang) && item.nilai < ambang;

        return (
          <div key={item.id} className={`y-hbar-item ${perluTinjau ? "y-hbar-peringatan" : ""}`}>
            <div className="y-hbar-atas">
              <div>
                <strong>{item.nama}</strong>
                {perluTinjau && <span className="y-badge y-badge-kuning">Perlu ditinjau</span>}
                <small>{item.keteranganPembentuk}</small>
              </div>

              <div className="y-hbar-nilai">
                <strong>
                  {nilaiValid
                    ? satuan === "%"
                      ? formatPersen(item.nilai)
                      : formatDesimal(item.nilai)
                    : "Belum ada data"}
                </strong>
                {item.perubahanTeks && <small>{item.perubahanTeks}</small>}
              </div>
            </div>

            <div className="y-hbar-trek">
              <div
                className="y-hbar-isi"
                style={{
                  width: `${lebarPersen}%`,
                  background: perluTinjau ? "#C26D1F" : warnaSekolah(item.id),
                }}
              />
              {isAngka(ambang) && (
                <div
                  className="y-hbar-ambang"
                  style={{ left: `${(ambang / nilaiMaks) * 100}%` }}
                  title={`Ambang batas ${ambang}${satuan}`}
                />
              )}
            </div>
          </div>
        );
      })}

      {isAngka(ambang) && (
        <p className="y-catatan-kecil">
          Garis putus-putus menandai ambang batas ({ambang}
          {satuan}). Perubahan persentase dihitung dalam{" "}
          {formatPoinPersentase(0).includes("poin") ? "poin persentase" : "pp"}.
        </p>
      )}
    </div>
  );
}
