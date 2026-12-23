// Komponen visual SVG responsif tanpa ketergantungan hover, lengkap dengan
// kesimpulan singkat otomatis, akses keyboard/tap, dan alternatif tampilan tabel.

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

// 1. GRAFIK GARIS: Perkembangan Siswa (5 Tahun Ajaran)
export function GrafikTrenSiswa({
  tren = [],
  daftarSekolah = [],
  kesimpulan,
  modeTunggal = false,
  onBukaRincian,
}) {
  const [modeBanding, setModeBanding] = useState(false);
  const [lihatTabel, setLihatTabel] = useState(false);

  const tampil4Sekolah = !modeTunggal && modeBanding && daftarSekolah.length > 1;
  const nilaiSemua = tampil4Sekolah
    ? tren.flatMap((t) => daftarSekolah.map((s) => t.perSekolah?.[s.id]).filter(isAngka))
    : tren.map((t) => t.total).filter(isAngka);

  const maks = nilaiSemua.length ? Math.max(...nilaiSemua) : 100;
  const min = tampil4Sekolah ? 0 : Math.max(0, Math.floor((Math.min(...nilaiSemua, maks) * 0.85) / 100) * 100);
  const batasAtas = Math.ceil((maks * 1.12) / 100) * 100 || 100;
  const rentang = Math.max(1, batasAtas - min);

  const W = 600;
  const H = 250;
  const pad = { top: 30, right: tampil4Sekolah ? 84 : 36, bottom: 38, left: 56 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const xPos = (i) => (tren.length <= 1 ? pad.left + innerW / 2 : pad.left + (i / (tren.length - 1)) * innerW);
  const yPos = (val) => pad.top + innerH - ((val - min) / rentang) * innerH;

  const garisGrid = [0, 0.25, 0.5, 0.75, 1].map((p) => {
    const val = Math.round(min + rentang * p);
    return { val, y: yPos(val) };
  });

  // Hindari label kanan bertumpuk saat mode 4 sekolah
  const titikAkhir = tampil4Sekolah
    ? daftarSekolah
        .map((s) => {
          const last = tren.at(-1)?.perSekolah?.[s.id];
          return { ...s, nilai: last, yAsli: isAngka(last) ? yPos(last) : 0 };
        })
        .filter((x) => isAngka(x.nilai))
        .sort((a, b) => a.yAsli - b.yAsli)
        .reduce((acc, item) => {
          const yPrev = acc.length ? acc.at(-1).yLabel : -999;
          const yLabel = Math.max(item.yAsli, yPrev + 18);
          acc.push({ ...item, yLabel });
          return acc;
        }, [])
    : [];

  return (
    <section className="y-panel-grafik" aria-label="Perkembangan jumlah siswa">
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
              onClick={() => setModeBanding((v) => !v)}
            >
              {modeBanding ? "Tampilkan total yayasan" : "Bandingkan 4 sekolah"}
            </button>
          )}
          <button
            type="button"
            className="y-btn-pil"
            aria-pressed={lihatTabel}
            onClick={() => setLihatTabel((v) => !v)}
          >
            {lihatTabel ? <BarChart3 size={16} /> : <Table2 size={16} />}
            {lihatTabel ? "Grafik" : "Tabel"}
          </button>
        </div>
      </div>

      {!tren.length ? (
        <p className="y-kosong">Data riwayat siswa belum tersedia.</p>
      ) : lihatTabel ? (
        <div className="y-tabel-bungkus">
          <table className="y-tabel y-tabel-padat">
            <thead>
              <tr>
                <th>Tahun ajaran</th>
                <th className="y-kanan">Total siswa</th>
                {!modeTunggal &&
                  daftarSekolah.map((s) => (
                    <th key={s.id} className="y-kanan">
                      {s.jenjang}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {tren.map((t) => (
                <tr key={t.tahunAjaran} className={t.terpilih ? "y-baris-sorot" : ""}>
                  <td>
                    <strong>{t.tahunAjaran}</strong>
                  </td>
                  <td className="y-kanan y-angka">{formatAngka(t.total)}</td>
                  {!modeTunggal &&
                    daftarSekolah.map((s) => (
                      <td key={s.id} className="y-kanan y-angka">
                        {formatAngka(t.perSekolah?.[s.id])}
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
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label={`Grafik garis perkembangan siswa dari ${tren[0]?.tahunAjaran} sampai ${tren.at(-1)?.tahunAjaran}`}
            >
              {garisGrid.map((g) => (
                <g key={g.val}>
                  <line x1={pad.left} x2={W - pad.right} y1={g.y} y2={g.y} stroke="#E2E8F0" strokeWidth="1" />
                  <text x={pad.left - 8} y={g.y + 4} textAnchor="end" fontSize="11" fill="#4B5C74">
                    {formatAngka(g.val)}
                  </text>
                </g>
              ))}

              {!tampil4Sekolah ? (
                <>
                  <polyline
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={tren
                      .map((t, i) => (isAngka(t.total) ? `${xPos(i)},${yPos(t.total)}` : ""))
                      .filter(Boolean)
                      .join(" ")}
                  />
                  {tren.map((t, i) => {
                    if (!isAngka(t.total)) return null;
                    const cx = xPos(i);
                    const cy = yPos(t.total);
                    return (
                      <g key={t.tahunAjaran}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={t.terpilih ? 6.5 : 4.8}
                          fill={t.terpilih ? "#183153" : "#2563EB"}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <text
                          x={cx}
                          y={cy - 11}
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight={t.terpilih ? "700" : "600"}
                          fill="#183153"
                        >
                          {formatAngka(t.total)}
                        </text>
                      </g>
                    );
                  })}
                </>
              ) : (
                <>
                  {daftarSekolah.map((s) => {
                    const warna = warnaSekolah(s.id);
                    const pts = tren
                      .map((t, i) => {
                        const v = t.perSekolah?.[s.id];
                        return isAngka(v) ? `${xPos(i)},${yPos(v)}` : "";
                      })
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <g key={s.id}>
                        <polyline
                          fill="none"
                          stroke={warna}
                          strokeWidth="2.6"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={pts}
                        />
                        {tren.map((t, i) => {
                          const v = t.perSekolah?.[s.id];
                          if (!isAngka(v)) return null;
                          return (
                            <circle
                              key={t.tahunAjaran}
                              cx={xPos(i)}
                              cy={yPos(v)}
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
                  {titikAkhir.map((t) => (
                    <text
                      key={t.id}
                      x={W - pad.right + 8}
                      y={t.yLabel + 4}
                      fontSize="11.5"
                      fontWeight="700"
                      fill={warnaSekolah(t.id)}
                    >
                      {t.jenjang}: {formatAngka(t.nilai)}
                    </text>
                  ))}
                </>
              )}

              {tren.map((t, i) => (
                <text
                  key={t.tahunAjaran}
                  x={xPos(i)}
                  y={H - 12}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight={t.terpilih ? "700" : "500"}
                  fill={t.terpilih ? "#183153" : "#4B5C74"}
                >
                  {t.tahunAjaran}
                </text>
              ))}
            </svg>
          </div>

          {tampil4Sekolah && (
            <div className="y-legenda">
              {daftarSekolah.map((s) => (
                <span key={s.id} className="y-legenda-item">
                  <i style={{ background: warnaSekolah(s.id) }} />
                  {s.nama} ({formatAngka(tren.at(-1)?.perSekolah?.[s.id])})
                </span>
              ))}
            </div>
          )}
        </>
      )}

      <div className="y-grafik-kaki">
        <p className="y-kesimpulan-kecil">{kesimpulan}</p>
        {onBukaRincian && (
          <button type="button" className="y-btn-tautan" onClick={onBukaRincian}>
            Rincian siswa &amp; guru <ArrowRight size={15} />
          </button>
        )}
      </div>
    </section>
  );
}

// 2. DIAGRAM DONAT (Semua Sekolah) / PERBANDINGAN TAHUNAN (1 Sekolah)
export function GrafikPersebaranSiswa({ persebaran, tahunAjaran, onPilihSekolah }) {
  const [sorotId, setSorotId] = useState("");

  if (!persebaran) return null;

  if (persebaran.mode === "perbandingan-tahunan") {
    const ini = persebaran.siswaTahunIni;
    const lalu = persebaran.siswaTahunSebelumnya;
    const maks = Math.max(ini || 0, lalu || 0, 1);
    const naik = isAngka(persebaran.selisih) && persebaran.selisih >= 0;
    return (
      <section className="y-panel-grafik" aria-label="Perbandingan siswa tahun ini dan sebelumnya">
        <div className="y-grafik-kepala">
          <div>
            <h3>Perbandingan jumlah siswa</h3>
            <p className="y-subjudul">
              {persebaran.sekolahNama} · {persebaran.tahunSebelumnya || "Tahun lalu"} vs {persebaran.tahunIni}
            </p>
          </div>
        </div>
        <div className="y-banding-tahunan">
          {persebaran.tahunSebelumnya && isAngka(lalu) ? (
            <div className="y-batang-yoy">
              <div className="y-batang-yoy-baris">
                <span>{persebaran.tahunSebelumnya}</span>
                <strong>{formatAngka(lalu)} siswa</strong>
              </div>
              <div className="y-trek">
                <div className="y-isi-trek y-isi-abu" style={{ width: `${(lalu / maks) * 100}%` }} />
              </div>
            </div>
          ) : (
            <p className="y-subjudul">Data tahun ajaran sebelumnya belum tersedia.</p>
          )}
          <div className="y-batang-yoy">
            <div className="y-batang-yoy-baris">
              <span>{persebaran.tahunIni} (terpilih)</span>
              <strong>{formatAngka(ini)} siswa</strong>
            </div>
            <div className="y-trek">
              <div
                className="y-isi-trek y-isi-biru"
                style={{ width: isAngka(ini) ? `${(ini / maks) * 100}%` : "0%" }}
              />
            </div>
          </div>
        </div>
        <div className="y-grafik-kaki">
          <p className="y-kesimpulan-kecil">
            {isAngka(persebaran.selisih)
              ? `Perubahan dari ${persebaran.tahunSebelumnya}: ${naik ? "+" : ""}${formatAngka(persebaran.selisih)} siswa (${naik ? "+" : ""}${formatPersen(persebaran.persen)}).`
              : "Pembanding tahun sebelumnya belum tersedia."}
          </p>
        </div>
      </section>
    );
  }

  const items = persebaran.item || [];
  const total = persebaran.total || 0;
  const R = 64;
  const keliling = 2 * Math.PI * R;
  let akumulasi = 0;

  return (
    <section className="y-panel-grafik" aria-label="Persebaran siswa per sekolah">
      <div className="y-grafik-kepala">
        <div>
          <h3>Persebaran siswa</h3>
          <p className="y-subjudul">Tahun ajaran {tahunAjaran} · Pilih sekolah di legenda untuk melihat rincian</p>
        </div>
      </div>

      <div className="y-donat-tata">
        <div className="y-donat-svg">
          <svg viewBox="0 0 180 180" role="img" aria-label={`Total ${formatAngka(total)} siswa tersebar di 4 sekolah`}>
            <circle cx="90" cy="90" r={R} fill="none" stroke="#E2E8F0" strokeWidth="24" />
            {items.map((item) => {
              const porsi = total > 0 && isAngka(item.siswa) ? item.siswa / total : 0;
              const panjang = porsi * keliling;
              const offset = -akumulasi;
              akumulasi += panjang;
              const aktif = !sorotId || sorotId === item.id;
              return (
                <circle
                  key={item.id}
                  cx="90"
                  cy="90"
                  r={R}
                  fill="none"
                  stroke={warnaSekolah(item.id)}
                  strokeWidth={sorotId === item.id ? 28 : 24}
                  strokeDasharray={`${panjang} ${keliling}`}
                  strokeDashoffset={offset}
                  transform="rotate(-90 90 90)"
                  opacity={aktif ? 1 : 0.35}
                />
              );
            })}
            <text x="90" y="85" textAnchor="middle" fontSize="22" fontWeight="700" fill="#183153">
              {formatAngka(total)}
            </text>
            <text x="90" y="105" textAnchor="middle" fontSize="12" fill="#4B5C74">
              total siswa
            </text>
          </svg>
        </div>

        <ul className="y-donat-legenda">
          {items.map((item) => (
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

// 3. DIAGRAM BATANG BERPASANGAN: Pemasukan & Pengeluaran (Sumbu Y mulai 0)
export function GrafikKasBulanan({ seri = [], ringkasanKas, tahunAjaran, kesimpulan, onBukaRincian }) {
  const [lihatTabel, setLihatTabel] = useState(false);
  const [bulanFokus, setBulanFokus] = useState("");

  const semuaNilai = seri.flatMap((b) => [
    b.lengkap ? b.pemasukan : b.subtotalPemasukan,
    b.lengkap ? b.pengeluaran : b.subtotalPengeluaran,
  ]).filter(isAngka);
  const maks = semuaNilai.length ? Math.max(...semuaNilai) : 100_000_000;
  const batasAtas = Math.ceil(maks / 50_000_000) * 50_000_000 || 50_000_000;

  const W = 580;
  const H = 250;
  const pad = { top: 28, right: 20, bottom: 42, left: 66 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const yPos = (val) => pad.top + innerH - (val / batasAtas) * innerH;
  const grid = [0, 0.25, 0.5, 0.75, 1].map((p) => {
    const val = Math.round(batasAtas * p);
    return { val, y: yPos(val) };
  });

  const grupW = seri.length ? innerW / seri.length : innerW;
  const barW = Math.min(26, Math.max(12, grupW * 0.28));

  const itemFokus = seri.find((b) => b.bulan === bulanFokus) || seri.find((b) => b.terpilih) || seri.at(-1);

  return (
    <section className="y-panel-grafik" aria-label="Pemasukan dan pengeluaran kas bulanan">
      <div className="y-grafik-kepala">
        <div>
          <h3>Pemasukan &amp; pengeluaran kas</h3>
          <p className="y-subjudul">
            Tahun ajaran {tahunAjaran} (Juli s.d. bulan terpilih) · Satuan Rupiah, sumbu mulai dari Rp0
          </p>
        </div>
        <button
          type="button"
          className="y-btn-pil"
          aria-pressed={lihatTabel}
          onClick={() => setLihatTabel((v) => !v)}
        >
          {lihatTabel ? <BarChart3 size={16} /> : <Table2 size={16} />}
          {lihatTabel ? "Grafik" : "Tabel"}
        </button>
      </div>

      {!seri.length ? (
        <p className="y-kosong">Belum ada data kas bulanan pada periode ini.</p>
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
                const pms = b.lengkap ? b.pemasukan : b.subtotalPemasukan;
                const pgl = b.lengkap ? b.pengeluaran : b.subtotalPengeluaran;
                const sls = b.lengkap ? b.selisih : b.subtotalSelisih;
                return (
                  <tr key={b.bulan} className={b.terpilih ? "y-baris-sorot" : ""}>
                    <td>
                      <strong>{b.label}</strong>
                      {!b.lengkap && <small>{b.tersedia}/{b.totalSekolah} sekolah</small>}
                    </td>
                    <td className="y-kanan y-angka">{formatRupiah(pms)}</td>
                    <td className="y-kanan y-angka">{formatRupiah(pgl)}</td>
                    <td className={`y-kanan y-angka ${isAngka(sls) && sls < 0 ? "y-teks-merah" : "y-teks-hijau"}`}>
                      {isAngka(sls) ? `${sls > 0 ? "+" : ""}${formatRupiah(sls)}` : "Belum tersedia"}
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
              <i style={{ background: "#2563EB" }} /> Pemasukan
            </span>
            <span className="y-legenda-item">
              <i style={{ background: "#64748B" }} /> Pengeluaran
            </span>
            <span className="y-legenda-item">
              <i style={{ background: "#DC2626" }} /> Pengeluaran melebihi pemasukan (defisit)
            </span>
          </div>

          <div className="y-svg-wrap">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label="Diagram batang berpasangan pemasukan dan pengeluaran per bulan mulai dari nol"
            >
              {grid.map((g) => (
                <g key={g.val}>
                  <line x1={pad.left} x2={W - pad.right} y1={g.y} y2={g.y} stroke="#E2E8F0" strokeWidth="1" />
                  <text x={pad.left - 8} y={g.y + 4} textAnchor="end" fontSize="11" fill="#4B5C74">
                    {formatRupiahSingkat(g.val)}
                  </text>
                </g>
              ))}

              {seri.map((b, i) => {
                const tengah = pad.left + grupW * i + grupW / 2;
                const pms = b.lengkap ? b.pemasukan : b.subtotalPemasukan;
                const pgl = b.lengkap ? b.pengeluaran : b.subtotalPengeluaran;
                const y0 = yPos(0);
                const hPms = isAngka(pms) ? y0 - yPos(pms) : 0;
                const hPgl = isAngka(pgl) ? y0 - yPos(pgl) : 0;
                const sorot = b.terpilih || b.bulan === bulanFokus;
                const warnaKeluar = b.defisit ? "#DC2626" : "#64748B";
                return (
                  <g
                    key={b.bulan}
                    className="y-batang-klik"
                    tabIndex={0}
                    role="button"
                    aria-label={`${b.label}: pemasukan ${formatRupiah(pms)}, pengeluaran ${formatRupiah(pgl)}`}
                    onClick={() => setBulanFokus(b.bulan)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setBulanFokus(b.bulan);
                      }
                    }}
                  >
                    {sorot && (
                      <rect
                        x={tengah - barW - 7}
                        y={pad.top - 6}
                        width={barW * 2 + 18}
                        height={innerH + 10}
                        rx="8"
                        fill="#EAF2FF"
                        stroke="#93C5FD"
                        strokeWidth="1.2"
                      />
                    )}
                    {isAngka(pms) && (
                      <>
                        <rect
                          x={tengah - barW - 2}
                          y={y0 - hPms}
                          width={barW}
                          height={Math.max(1, hPms)}
                          rx="4"
                          fill="#2563EB"
                        />
                        <text
                          x={tengah - barW / 2 - 2}
                          y={y0 - hPms - 5}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill="#183153"
                        >
                          {Math.round(pms / 1_000_000)}
                        </text>
                      </>
                    )}
                    {isAngka(pgl) && (
                      <>
                        <rect
                          x={tengah + 2}
                          y={y0 - hPgl}
                          width={barW}
                          height={Math.max(1, hPgl)}
                          rx="4"
                          fill={warnaKeluar}
                        />
                        <text
                          x={tengah + barW / 2 + 2}
                          y={y0 - hPgl - 5}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill={b.defisit ? "#B91C1C" : "#475569"}
                        >
                          {Number.isInteger(pgl / 1_000_000)
                            ? pgl / 1_000_000
                            : (pgl / 1_000_000).toFixed(1).replace(".", ",")}
                        </text>
                      </>
                    )}
                    <text
                      x={tengah}
                      y={H - 16}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight={b.terpilih ? "700" : "500"}
                      fill={b.terpilih ? "#183153" : "#4B5C74"}
                    >
                      {b.labelSingkat}
                    </text>
                    {!b.lengkap && !b.kosong && (
                      <text x={tengah} y={H - 4} textAnchor="middle" fontSize="9.5" fill="#B45309">
                        {b.tersedia}/{b.totalSekolah}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          <p className="y-catatan-kecil">Angka di atas batang dalam juta rupiah. Ketuk bulan untuk melihat rinciannya.</p>

          {itemFokus && (
            <div className="y-fokus-baris" role="status">
              <strong>
                {itemFokus.label}
                {itemFokus.terpilih ? " (bulan terpilih)" : ""}
                {!itemFokus.lengkap && !itemFokus.kosong ? ` · Subtotal ${itemFokus.tersedia}/${itemFokus.totalSekolah} sekolah` : ""}:
              </strong>{" "}
              Pemasukan {formatRupiah(itemFokus.lengkap ? itemFokus.pemasukan : itemFokus.subtotalPemasukan)} · Pengeluaran{" "}
              {formatRupiah(itemFokus.lengkap ? itemFokus.pengeluaran : itemFokus.subtotalPengeluaran)} · Selisih{" "}
              <strong
                className={
                  isAngka(itemFokus.lengkap ? itemFokus.selisih : itemFokus.subtotalSelisih) &&
                  (itemFokus.lengkap ? itemFokus.selisih : itemFokus.subtotalSelisih) < 0
                    ? "y-teks-merah"
                    : "y-teks-hijau"
                }
              >
                {(() => {
                  const s = itemFokus.lengkap ? itemFokus.selisih : itemFokus.subtotalSelisih;
                  if (!isAngka(s)) return "Belum tersedia";
                  return `${s > 0 ? "+" : ""}${formatRupiah(s)} (${s < 0 ? "Defisit" : s > 0 ? "Surplus" : "Seimbang"})`;
                })()}
              </strong>
            </div>
          )}
        </>
      )}

      <div className="y-grafik-kaki">
        <p className="y-kesimpulan-kecil">{kesimpulan}</p>
        {onBukaRincian && (
          <button type="button" className="y-btn-tautan" onClick={onBukaRincian}>
            Rincian keuangan <ArrowRight size={15} />
          </button>
        )}
      </div>
      {ringkasanKas?.alasanTanpaPembanding && (
        <p className="y-catatan-kecil">{ringkasanKas.alasanTanpaPembanding}</p>
      )}
    </section>
  );
}

// 4. BATANG BERTUMPUK STATUS SPP (Memisahkan jumlah siswa dan nominal rupiah)
export function GrafikStatusSpp({ spp, periodeLabel, kesimpulan, onBukaRincian }) {
  const [lihatTabel, setLihatTabel] = useState(false);
  if (!spp) return null;

  const aktif = spp.cakupan.lengkap ? spp : spp.subtotalTersedia;
  const kosong = spp.cakupan.kosong || !aktif;

  return (
    <section className="y-panel-grafik" aria-label="Status pembayaran SPP">
      <div className="y-grafik-kepala">
        <div>
          <h3>Status pembayaran SPP</h3>
          <p className="y-subjudul">
            {periodeLabel} · {!spp.cakupan.lengkap && !spp.cakupan.kosong ? `${spp.cakupan.label} · ` : ""}
            Jumlah siswa dibedakan dari nominal rupiah
          </p>
        </div>
        <button
          type="button"
          className="y-btn-pil"
          aria-pressed={lihatTabel}
          onClick={() => setLihatTabel((v) => !v)}
        >
          {lihatTabel ? <BarChart3 size={16} /> : <Table2 size={16} />}
          {lihatTabel ? "Grafik" : "Tabel"}
        </button>
      </div>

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
                <td className="y-kanan y-angka">{formatAngka(aktif.lunas)}</td>
                <td className="y-kanan y-angka">{formatPersen(aktif.persenLunas)}</td>
                <td className="y-kanan y-angka">{formatRupiah(aktif.pembayaranTercatat)}</td>
              </tr>
              <tr>
                <td>Belum jatuh tempo</td>
                <td className="y-kanan y-angka">{formatAngka(aktif.belumJatuhTempo)}</td>
                <td className="y-kanan y-angka">{formatPersen(aktif.persenBelumJatuhTempo)}</td>
                <td className="y-kanan y-angka">{formatRupiah(aktif.nominalBelumJatuhTempo)}</td>
              </tr>
              <tr>
                <td>Menunggak</td>
                <td className="y-kanan y-angka y-teks-merah">{formatAngka(aktif.menunggak)}</td>
                <td className="y-kanan y-angka y-teks-merah">{formatPersen(aktif.persenMenunggak)}</td>
                <td className="y-kanan y-angka y-teks-merah">{formatRupiah(aktif.nominalTunggakan)}</td>
              </tr>
              <tr className="y-baris-sorot">
                <td>
                  <strong>Total tertagih</strong>
                </td>
                <td className="y-kanan y-angka">
                  <strong>{formatAngka(aktif.totalTertagih)}</strong>
                </td>
                <td className="y-kanan y-angka">
                  <strong>100,0%</strong>
                </td>
                <td className="y-kanan y-angka">
                  <strong>{formatRupiah(aktif.totalTagihan)}</strong>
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
            aria-label={`Lunas ${formatAngka(aktif.lunas)} siswa, belum jatuh tempo ${formatAngka(aktif.belumJatuhTempo)} siswa, menunggak ${formatAngka(aktif.menunggak)} siswa`}
          >
            <div
              className="y-segmen y-seg-hijau"
              style={{ width: `${aktif.persenLunas || 0}%` }}
              title={`Lunas: ${formatAngka(aktif.lunas)} siswa`}
            />
            <div
              className="y-segmen y-seg-biru"
              style={{ width: `${aktif.persenBelumJatuhTempo || 0}%` }}
              title={`Belum jatuh tempo: ${formatAngka(aktif.belumJatuhTempo)} siswa`}
            />
            <div
              className="y-segmen y-seg-merah"
              style={{ width: `${aktif.persenMenunggak || 0}%` }}
              title={`Menunggak: ${formatAngka(aktif.menunggak)} siswa`}
            />
          </div>

          <div className="y-spp-rincian">
            <div className="y-spp-baris">
              <span className="y-spp-label">
                <i style={{ background: "#15803D" }} /> Lunas
              </span>
              <span className="y-spp-angka">
                <strong>{formatAngka(aktif.lunas)} siswa</strong> ({formatPersen(aktif.persenLunas)})
              </span>
              <span className="y-spp-rupiah">{formatRupiah(aktif.pembayaranTercatat)}</span>
            </div>
            <div className="y-spp-baris">
              <span className="y-spp-label">
                <i style={{ background: "#2563EB" }} /> Belum jatuh tempo
              </span>
              <span className="y-spp-angka">
                <strong>{formatAngka(aktif.belumJatuhTempo)} siswa</strong> (
                {formatPersen(aktif.persenBelumJatuhTempo)})
              </span>
              <span className="y-spp-rupiah">{formatRupiah(aktif.nominalBelumJatuhTempo)}</span>
            </div>
            <div className="y-spp-baris y-spp-tunggak">
              <span className="y-spp-label">
                <i style={{ background: "#DC2626" }} /> Menunggak
              </span>
              <span className="y-spp-angka">
                <strong>{formatAngka(aktif.menunggak)} siswa</strong> ({formatPersen(aktif.persenMenunggak)})
              </span>
              <span className="y-spp-rupiah y-teks-merah">
                <strong>{formatRupiah(aktif.nominalTunggakan)}</strong>
              </span>
            </div>
          </div>

          {spp.catatanPembulatan && <p className="y-catatan-kecil">{spp.catatanPembulatan}</p>}
        </>
      )}

      <div className="y-grafik-kaki">
        <p className="y-kesimpulan-kecil">{kesimpulan}</p>
        {onBukaRincian && (
          <button type="button" className="y-btn-tautan" onClick={onBukaRincian}>
            Rincian SPP <ArrowRight size={15} />
          </button>
        )}
      </div>
    </section>
  );
}

// 5. GRAFIK BATANG HORIZONTAL: Akademik (Kehadiran / Pengumpulan / Dinilai / Rata-rata Nilai)
export function GrafikBatangHorizontal({ items = [], satuan = "%", ambang = null, nilaiMaks = 100 }) {
  return (
    <div className="y-hbar-daftar">
      {items.map((item) => {
        const nilaiValid = isAngka(item.nilai);
        const lebar = nilaiValid ? Math.min(100, Math.max(0, (item.nilai / nilaiMaks) * 100)) : 0;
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
                  width: `${lebar}%`,
                  background: perluTinjau ? "#D97706" : warnaSekolah(item.id),
                }}
              />
              {isAngka(ambang) && (
                <div
                  className="y-hbar-ambang"
                  style={{ left: `${(ambang / nilaiMaks) * 100}%` }}
                  title={`Ambang simulasi ${ambang}${satuan}`}
                />
              )}
            </div>
          </div>
        );
      })}
      {isAngka(ambang) && (
        <p className="y-catatan-kecil">
          Garis putus-putus menandai ambang simulasi ({ambang}
          {satuan}). Poin persentase: {formatPoinPersentase(0).includes("poin") ? "selisih langsung antar persentase" : ""}.
        </p>
      )}
    </div>
  );
}
