// Generator file Excel (.xlsx / Office Open XML) murni tanpa dependensi eksternal.
// Angka diekspor sebagai sel numerik asli (<v>...</v>) dengan format angka, Rupiah, dan persen.

import { deflateRawSync } from "node:zlib";
import { isAngkaValid } from "./hitung.js";

// =========================================================================
// Utilitas Pembentuk Arsip ZIP (Standar OOXML)
// =========================================================================

// Tabel CRC-32 standar IEEE 802.3 untuk validasi integritas entri ZIP
const TABEL_CRC32 = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let nilai = i;
  for (let bit = 0; bit < 8; bit++) {
    nilai = nilai & 1 ? 0xedb88320 ^ (nilai >>> 1) : nilai >>> 1;
  }
  TABEL_CRC32[i] = nilai >>> 0;
}

function hitungCrc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = TABEL_CRC32[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Mengemas daftar berkas XML menjadi satu Buffer arsip ZIP yang sah untuk Excel (.xlsx).
 */
function buatZip(daftarEntri) {
  const bagianLokal = [];
  const bagianDirektoriPusat = [];
  let offset = 0;

  for (const { name, content } of daftarEntri) {
    const namaBuf = Buffer.from(name, "utf8");
    const mentahBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const terkompresiBuf = deflateRawSync(mentahBuf);
    const crc = hitungCrc32(mentahBuf);

    // Header lokal setiap berkas (30 byte)
    const headerLokal = Buffer.alloc(30);
    headerLokal.writeUInt32LE(0x04034b50, 0); // Tanda tangan Local File Header
    headerLokal.writeUInt16LE(20, 4); // Versi ZIP 2.0
    headerLokal.writeUInt16LE(0x0800, 6); // Flag nama berkas UTF-8
    headerLokal.writeUInt16LE(8, 8); // Metode kompresi: deflate
    headerLokal.writeUInt16LE(0, 10); // Waktu modifikasi
    headerLokal.writeUInt16LE(0x5521, 12); // Tanggal modifikasi
    headerLokal.writeUInt32LE(crc, 14);
    headerLokal.writeUInt32LE(terkompresiBuf.length, 18);
    headerLokal.writeUInt32LE(mentahBuf.length, 22);
    headerLokal.writeUInt16LE(namaBuf.length, 26);
    headerLokal.writeUInt16LE(0, 28);
    bagianLokal.push(headerLokal, namaBuf, terkompresiBuf);

    // Header direktori pusat setiap berkas (46 byte)
    const headerPusat = Buffer.alloc(46);
    headerPusat.writeUInt32LE(0x02014b50, 0); // Tanda tangan Central Directory
    headerPusat.writeUInt16LE(20, 4); // Version made by
    headerPusat.writeUInt16LE(20, 6); // Version needed
    headerPusat.writeUInt16LE(0x0800, 8); // Flag UTF-8
    headerPusat.writeUInt16LE(8, 10); // Metode kompresi: deflate
    headerPusat.writeUInt16LE(0, 12);
    headerPusat.writeUInt16LE(0x5521, 14);
    headerPusat.writeUInt32LE(crc, 16);
    headerPusat.writeUInt32LE(terkompresiBuf.length, 20);
    headerPusat.writeUInt32LE(mentahBuf.length, 24);
    headerPusat.writeUInt16LE(namaBuf.length, 28);
    headerPusat.writeUInt16LE(0, 30);
    headerPusat.writeUInt16LE(0, 32);
    headerPusat.writeUInt16LE(0, 34);
    headerPusat.writeUInt16LE(0, 36);
    headerPusat.writeUInt32LE(0, 38);
    headerPusat.writeUInt32LE(offset, 42);
    bagianDirektoriPusat.push(headerPusat, namaBuf);

    offset += headerLokal.length + namaBuf.length + terkompresiBuf.length;
  }

  const direktoriPusatBuf = Buffer.concat(bagianDirektoriPusat);

  // Penutup direktori pusat / End of Central Directory (22 byte)
  const penutupZip = Buffer.alloc(22);
  penutupZip.writeUInt32LE(0x06054b50, 0);
  penutupZip.writeUInt16LE(0, 4);
  penutupZip.writeUInt16LE(0, 6);
  penutupZip.writeUInt16LE(daftarEntri.length, 8);
  penutupZip.writeUInt16LE(daftarEntri.length, 10);
  penutupZip.writeUInt32LE(direktoriPusatBuf.length, 12);
  penutupZip.writeUInt32LE(offset, 16);
  penutupZip.writeUInt16LE(0, 20);

  return Buffer.concat([...bagianLokal, direktoriPusatBuf, penutupZip]);
}

// =========================================================================
// Utilitas XML dan Pembentuk Sel Excel
// =========================================================================

// Indeks gaya sel sesuai urutan <cellXfs> di STYLES_XML agar mudah dibaca
const GAYA = Object.freeze({
  INFO: 0,
  JUDUL: 1,
  HEADER: 2,
  TEKS: 3,
  INT: 4,
  DESIMAL: 5,
  RUPIAH: 6,
  PERSEN: 7,
  TOTAL_TEKS: 8,
  TOTAL_RUPIAH: 9,
  TOTAL_INT: 10,
  TOTAL_PERSEN: 11,
  TOTAL_DESIMAL: 12,
  BANNER: 13,
});

function escapeXml(teks) {
  return String(teks ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Mengubah indeks kolom berbasis 0 menjadi huruf kolom Excel (0 -> A, 26 -> AA).
 */
function namaKolomExcel(indeks0) {
  let nomor = indeks0 + 1;
  let hasil = "";

  while (nomor > 0) {
    const sisa = (nomor - 1) % 26;
    hasil = String.fromCharCode(65 + sisa) + hasil;
    nomor = Math.floor((nomor - 1) / 26);
  }

  return hasil;
}

function bersihkanNamaSheet(nama) {
  return String(nama || "Laporan")
    .replace(/[:\\/?*[\]]/g, " ")
    .trim()
    .slice(0, 31);
}

// Helper pembuat objek sel agar kode tabel lebih ringkas dan konsisten
const selTeks = (v, gaya = GAYA.TEKS) => ({ v: String(v ?? ""), tipe: "teks", gaya });
const selJudul = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: GAYA.JUDUL });
const selInfo = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: GAYA.INFO });
const selBanner = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: GAYA.BANNER });
const selHeader = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: GAYA.HEADER });
const selTotalLabel = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: GAYA.TOTAL_TEKS });

function selInt(nilai, isTotal = false) {
  if (!isAngkaValid(nilai)) {
    return selTeks("Belum ada data", isTotal ? GAYA.TOTAL_TEKS : GAYA.TEKS);
  }
  return { v: nilai, tipe: "angka", gaya: isTotal ? GAYA.TOTAL_INT : GAYA.INT };
}

function selDesimal(nilai, isTotal = false) {
  if (!isAngkaValid(nilai)) {
    return selTeks("Belum ada data", isTotal ? GAYA.TOTAL_TEKS : GAYA.TEKS);
  }
  return { v: nilai, tipe: "angka", gaya: isTotal ? GAYA.TOTAL_DESIMAL : GAYA.DESIMAL };
}

function selRupiah(nilai, isTotal = false) {
  if (!isAngkaValid(nilai)) {
    return selTeks("Belum ada data", isTotal ? GAYA.TOTAL_TEKS : GAYA.TEKS);
  }
  return { v: nilai, tipe: "angka", gaya: isTotal ? GAYA.TOTAL_RUPIAH : GAYA.RUPIAH };
}

function selPersen(persen0Sampai100, isTotal = false) {
  if (!isAngkaValid(persen0Sampai100)) {
    return selTeks("Belum ada data", isTotal ? GAYA.TOTAL_TEKS : GAYA.TEKS);
  }
  return {
    v: persen0Sampai100 / 100,
    tipe: "angka",
    gaya: isTotal ? GAYA.TOTAL_PERSEN : GAYA.PERSEN,
  };
}

function bangunXmlSheet(daftarBaris, lebarKolom = []) {
  const xmlKolom = lebarKolom.length
    ? `<cols>${lebarKolom
        .map((lebar, indeks) => `<col min="${indeks + 1}" max="${indeks + 1}" width="${lebar}" customWidth="1"/>`)
        .join("")}</cols>`
    : "";

  const xmlBaris = daftarBaris
    .map((baris, indeksBaris) => {
      const nomorBaris = indeksBaris + 1;
      if (!baris || baris.length === 0) return `<row r="${nomorBaris}"/>`;

      const xmlSel = baris
        .map((sel, indeksKolom) => {
          if (sel === null || sel === undefined) return "";
          const referensi = `${namaKolomExcel(indeksKolom)}${nomorBaris}`;
          const gaya = sel.gaya ?? GAYA.INFO;

          if (sel.tipe === "angka" && isAngkaValid(sel.v)) {
            return `<c r="${referensi}" s="${gaya}"><v>${sel.v}</v></c>`;
          }
          return `<c r="${referensi}" t="inlineStr" s="${gaya}"><is><t>${escapeXml(sel.v)}</t></is></c>`;
        })
        .join("");

      return `<row r="${nomorBaris}">${xmlSel}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${xmlKolom}
<sheetData>${xmlBaris}</sheetData>
</worksheet>`;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="4">
    <numFmt numFmtId="164" formatCode="#,##0"/>
    <numFmt numFmtId="165" formatCode="#,##0.0"/>
    <numFmt numFmtId="166" formatCode="&quot;Rp&quot;#,##0;-&quot;Rp&quot;#,##0;&quot;Rp&quot;0"/>
    <numFmt numFmtId="167" formatCode="0.0%"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF183153"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF183153"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF183153"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF183153"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEAF2FF"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="14">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="166" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="167" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="165" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="1" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

function bangunWorkbook(daftarSheet) {
  const sheetSiap = daftarSheet.map((sheet, indeks) => ({
    id: indeks + 1,
    nama: bersihkanNamaSheet(sheet.nama),
    xml: bangunXmlSheet(sheet.baris, sheet.lebar),
  }));

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetSiap
    .map(
      (s) =>
        `<Override PartName="/xl/worksheets/sheet${s.id}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join("\n  ")}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheetSiap.map((s) => `<sheet name="${escapeXml(s.nama)}" sheetId="${s.id}" r:id="rId${s.id}"/>`).join("\n    ")}
  </sheets>
</workbook>`;

  const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheetSiap
    .map(
      (s) =>
        `<Relationship Id="rId${s.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${s.id}.xml"/>`,
    )
    .join("\n  ")}
  <Relationship Id="rId${sheetSiap.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const daftarEntri = [
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: workbookRels },
    { name: "xl/styles.xml", content: STYLES_XML },
    ...sheetSiap.map((s) => ({ name: `xl/worksheets/sheet${s.id}.xml`, content: s.xml })),
  ];

  return buatZip(daftarEntri);
}

// =========================================================================
// Penyusunan Isi Masing-Masing Lembar Kerja (Sheet)
// =========================================================================

function buatHeaderUmum(data, judulLaporan) {
  let statusCakupan = "Belum ada data bulanan";
  if (data.statusData === "lengkap") {
    statusCakupan = "Lengkap";
  } else if (data.statusData === "sebagian") {
    statusCakupan = `Sebagian (Kas: ${data.cakupan.kas.label}; SPP: ${data.cakupan.spp.label}; Akademik: ${data.cakupan.akademik.label})`;
  }

  const daftarKurang = [
    ...data.cakupan.kas.sekolahKurang.map((nama) => `Keuangan ${nama}`),
    ...data.cakupan.spp.sekolahKurang.map((nama) => `SPP ${nama}`),
    ...data.cakupan.akademik.sekolahKurang.map((nama) => `Akademik ${nama}`),
  ];

  return [
    [selJudul(`${data.yayasan} — ${judulLaporan}`)],
    [selBanner(data.simulasi ? "STATUS: DATA SIMULASI (bukan data sekolah asli)" : "STATUS: DATA SEKOLAH")],
    [selInfo("Cakupan"), selInfo(data.filter.namaCakupan)],
    [
      selInfo("Periode laporan"),
      selInfo(
        `${data.filter.labelBulan} (Tahun ajaran ${data.filter.tahunAjaran}, posisi ${data.filter.tanggalPosisi})`,
      ),
    ],
    [selInfo("Kelengkapan data"), selInfo(statusCakupan)],
    [
      selInfo("Data yang kurang"),
      selInfo(daftarKurang.length ? daftarKurang.join("; ") : "Tidak ada kekurangan data pada periode ini"),
    ],
    ...(Array.isArray(data.catatanSumber) && data.catatanSumber.length
      ? [[selInfo("Keterbatasan sumber"), selInfo(data.catatanSumber.join(" "))]]
      : []),
    [selInfo("Diperbarui terakhir (WIB)"), selInfo(data.diperbaruiTerakhir || "Belum tersedia")],
    [selInfo("Satuan"), selInfo("Nominal dalam Rupiah (Rp), jumlah dalam orang/unit, rasio dalam persen/angka")],
    [],
  ];
}

function buatSheetKondisiSekolah(data) {
  const baris = [
    ...buatHeaderUmum(data, "Laporan Ringkasan Yayasan"),
    [selInfo("Kesimpulan Keuangan"), selInfo(data.kesimpulanOtomatis.keuangan)],
    [selInfo("Kesimpulan SPP"), selInfo(data.kesimpulanOtomatis.spp)],
    [selInfo("Kesimpulan Siswa"), selInfo(data.kesimpulanOtomatis.siswa)],
    [selInfo("Kesimpulan Akademik"), selInfo(data.kesimpulanOtomatis.akademik)],
    [],
    [
      selHeader("Sekolah"),
      selHeader("Jenjang"),
      selHeader("Siswa"),
      selHeader("Guru"),
      selHeader("Rombel"),
      selHeader("Kehadiran (%)"),
      selHeader("Selisih Kas (Rp)"),
      selHeader("Saldo Akhir (Rp)"),
      selHeader("Tunggakan (Siswa)"),
      selHeader("Tunggakan (Rp)"),
      selHeader("Status"),
      selHeader("Alasan"),
    ],
  ];

  for (const sekolah of data.tabelSekolah) {
    baris.push([
      selTeks(sekolah.nama),
      selTeks(sekolah.jenjang),
      selInt(sekolah.siswa),
      selInt(sekolah.guru),
      selInt(sekolah.rombel),
      selPersen(sekolah.kehadiranPersen),
      selRupiah(sekolah.selisihKas),
      selRupiah(sekolah.saldoAkhir),
      selInt(sekolah.menunggakSiswa),
      selRupiah(sekolah.menunggakRupiah),
      selTeks(sekolah.labelStatus),
      selTeks(sekolah.alasanStatus),
    ]);
  }

  const kasAktif = data.kas.cakupan.lengkap ? data.kas : data.kas.subtotalTersedia;
  const sppAktif = data.spp.cakupan.lengkap ? data.spp : data.spp.subtotalTersedia;
  const akAktif = data.akademik.cakupan.lengkap ? data.akademik : data.akademik.subtotalTersedia;
  const lengkap = data.statusData === "lengkap";

  baris.push([
    selTotalLabel(lengkap ? "Total / Gabungan" : "Subtotal Data Tersedia"),
    selTeks("-", GAYA.TOTAL_TEKS),
    selInt(data.siswaGuru.siswa, true),
    selInt(data.siswaGuru.guru, true),
    selInt(data.siswaGuru.rombel, true),
    selPersen(akAktif?.kehadiranPersen ?? null, true),
    selRupiah(kasAktif?.selisih ?? null, true),
    selRupiah(kasAktif?.saldoAkhir ?? null, true),
    selInt(sppAktif?.menunggak ?? null, true),
    selRupiah(sppAktif?.nominalTunggakan ?? null, true),
    selTeks(lengkap ? "Lengkap" : "Sebagian", GAYA.TOTAL_TEKS),
    selTeks(lengkap ? "Gabungan berbobot seluruh cakupan" : "Cakupan belum penuh", GAYA.TOTAL_TEKS),
  ]);

  return {
    nama: "Ringkasan",
    lebar: [22, 10, 11, 10, 10, 15, 18, 18, 17, 18, 16, 42],
    baris,
  };
}

function buatSheetKeuangan(data) {
  const kasAktif = data.kas.cakupan.lengkap ? data.kas : data.kas.subtotalTersedia;
  const sppAktif = data.spp.cakupan.lengkap ? data.spp : data.spp.subtotalTersedia;

  const barisKeuangan = [
    ...buatHeaderUmum(data, "Laporan Keuangan & SPP"),
    [selInfo("Kesimpulan Keuangan"), selInfo(data.kesimpulanOtomatis.keuangan)],
    [selInfo("Kesimpulan SPP"), selInfo(data.kesimpulanOtomatis.spp)],
    [selInfo("Catatan Penting"), selInfo(data.spp.batasan)],
    [],
    [
      selHeader("Sekolah"),
      selHeader("Saldo Awal (Rp)"),
      selHeader("Pemasukan (Rp)"),
      selHeader("Pengeluaran (Rp)"),
      selHeader("Surplus / Defisit (Rp)"),
      selHeader("Saldo Akhir (Rp)"),
    ],
  ];

  for (const sekolah of data.tabelSekolah) {
    const kasSekolah = data._kasPerSekolah?.[sekolah.id];
    barisKeuangan.push([
      selTeks(sekolah.nama),
      selRupiah(kasSekolah?.saldoAwal ?? null),
      selRupiah(kasSekolah?.pemasukan ?? null),
      selRupiah(kasSekolah?.pengeluaran ?? null),
      selRupiah(sekolah.selisihKas),
      selRupiah(sekolah.saldoAkhir),
    ]);
  }

  barisKeuangan.push([
    selTotalLabel(data.kas.cakupan.lengkap ? "Total Kas" : `Subtotal (${data.kas.cakupan.label})`),
    selRupiah(kasAktif?.saldoAwal ?? null, true),
    selRupiah(kasAktif?.pemasukan ?? null, true),
    selRupiah(kasAktif?.pengeluaran ?? null, true),
    selRupiah(kasAktif?.selisih ?? null, true),
    selRupiah(kasAktif?.saldoAkhir ?? null, true),
  ]);

  barisKeuangan.push([]);
  barisKeuangan.push([selJudul("Rincian Status Tagihan SPP (sudah termasuk dalam pemasukan kas)")]);
  barisKeuangan.push([
    selHeader("Sekolah"),
    selHeader("Tarif/Siswa (Rp)"),
    selHeader("Lunas (Siswa)"),
    selHeader("Belum Jatuh Tempo (Siswa)"),
    selHeader("Menunggak (Siswa)"),
    selHeader("Menunggak (%)"),
    selHeader("Total Tagihan (Rp)"),
    selHeader("Pembayaran Tercatat (Rp)"),
    selHeader("Sisa Belum Dibayar (Rp)"),
    selHeader("Tunggakan (Rp)"),
  ]);

  for (const sekolah of data.spp.perSekolah) {
    barisKeuangan.push([
      selTeks(sekolah.nama),
      selRupiah(sekolah.tarif),
      selInt(sekolah.lunas),
      selInt(sekolah.belumJatuhTempo),
      selInt(sekolah.menunggak),
      selPersen(sekolah.persenMenunggak),
      selRupiah(sekolah.totalTagihan),
      selRupiah(sekolah.pembayaranTercatat),
      selRupiah(sekolah.sisaBelumDibayar),
      selRupiah(sekolah.nominalTunggakan),
    ]);
  }

  barisKeuangan.push([
    selTotalLabel(data.spp.cakupan.lengkap ? "Total SPP" : `Subtotal (${data.spp.cakupan.label})`),
    selTeks("-", GAYA.TOTAL_TEKS),
    selInt(sppAktif?.lunas ?? null, true),
    selInt(sppAktif?.belumJatuhTempo ?? null, true),
    selInt(sppAktif?.menunggak ?? null, true),
    selPersen(sppAktif?.persenMenunggak ?? null, true),
    selRupiah(sppAktif?.totalTagihan ?? null, true),
    selRupiah(sppAktif?.pembayaranTercatat ?? null, true),
    selRupiah(sppAktif?.sisaBelumDibayar ?? null, true),
    selRupiah(sppAktif?.nominalTunggakan ?? null, true),
  ]);

  // Lembar kedua: Tren kas bulanan dari awal tahun ajaran s.d. bulan terpilih
  const barisTren = [
    [selJudul(`Tren Kas Bulanan (${data.filter.tahunAjaran} s.d. ${data.filter.labelBulan})`)],
    [selBanner(data.simulasi ? "DATA SIMULASI" : "DATA SEKOLAH")],
    [],
    [
      selHeader("Bulan"),
      selHeader("Cakupan"),
      selHeader("Saldo Awal (Rp)"),
      selHeader("Pemasukan (Rp)"),
      selHeader("Pengeluaran (Rp)"),
      selHeader("Selisih (Rp)"),
      selHeader("Saldo Akhir (Rp)"),
    ],
  ];

  for (const bulanItem of data.grafik.kasBulanan) {
    barisTren.push([
      selTeks(bulanItem.label),
      selTeks(`${bulanItem.tersedia}/${bulanItem.totalSekolah} sekolah`),
      selRupiah(bulanItem.saldoAwal),
      selRupiah(bulanItem.lengkap ? bulanItem.pemasukan : bulanItem.subtotalPemasukan),
      selRupiah(bulanItem.lengkap ? bulanItem.pengeluaran : bulanItem.subtotalPengeluaran),
      selRupiah(bulanItem.lengkap ? bulanItem.selisih : bulanItem.subtotalSelisih),
      selRupiah(bulanItem.saldoAkhir),
    ]);
  }

  return [
    { nama: "Keuangan & SPP", lebar: [22, 18, 16, 22, 18, 14, 20, 22, 22, 18], baris: barisKeuangan },
    { nama: "Tren Kas Bulanan", lebar: [18, 18, 18, 18, 18, 18, 18], baris: barisTren },
  ];
}

function buatSheetAkademik(data) {
  const akAktif = data.akademik.cakupan.lengkap ? data.akademik : data.akademik.subtotalTersedia;

  const baris = [
    ...buatHeaderUmum(data, "Laporan Akademik"),
    [selInfo("Kesimpulan"), selInfo(data.kesimpulanOtomatis.akademik)],
    [
      selInfo("Catatan Rumus"),
      selInfo(
        "Persentase gabungan dihitung dari total pembilang dibagi total penyebut. Nilai lintas jenjang bukan untuk menentukan peringkat sekolah terbaik.",
      ),
    ],
    [],
    [
      selHeader("Sekolah"),
      selHeader("Hadir"),
      selHeader("Kesempatan Hadir"),
      selHeader("Kehadiran (%)"),
      selHeader("Tugas Wajib"),
      selHeader("Jawaban Masuk"),
      selHeader("Pengumpulan (%)"),
      selHeader("Jawaban Dinilai"),
      selHeader("Proporsi Dinilai (%)"),
      selHeader("Total Skor"),
      selHeader("Rata-rata Nilai"),
    ],
  ];

  for (const sekolah of data.akademik.perSekolah) {
    baris.push([
      selTeks(sekolah.nama),
      selInt(sekolah.hadir),
      selInt(sekolah.kesempatanHadir),
      selPersen(sekolah.kehadiranPersen),
      selInt(sekolah.tugasWajib),
      selInt(sekolah.jawabanMasuk),
      selPersen(sekolah.pengumpulanPersen),
      selInt(sekolah.jawabanDinilai),
      selPersen(sekolah.proporsiDinilaiPersen),
      selInt(sekolah.totalSkor),
      selDesimal(sekolah.rataNilai),
    ]);
  }

  baris.push([
    selTotalLabel(data.akademik.cakupan.lengkap ? "Gabungan Berbobot" : `Subtotal (${data.akademik.cakupan.label})`),
    selInt(akAktif?.hadir ?? null, true),
    selInt(akAktif?.kesempatanHadir ?? null, true),
    selPersen(akAktif?.kehadiranPersen ?? null, true),
    selInt(akAktif?.tugasWajib ?? null, true),
    selInt(akAktif?.jawabanMasuk ?? null, true),
    selPersen(akAktif?.pengumpulanPersen ?? null, true),
    selInt(akAktif?.jawabanDinilai ?? null, true),
    selPersen(akAktif?.proporsiDinilaiPersen ?? null, true),
    selInt(akAktif?.totalSkor ?? null, true),
    selDesimal(akAktif?.rataNilai ?? null, true),
  ]);

  return {
    nama: "Akademik",
    lebar: [22, 12, 16, 15, 13, 15, 16, 15, 18, 13, 16],
    baris,
  };
}

function buatSheetSiswaGuru(data) {
  const sg = data.siswaGuru;

  const baris = [
    ...buatHeaderUmum(data, "Laporan Siswa & Guru"),
    [selInfo("Kesimpulan"), selInfo(data.kesimpulanOtomatis.siswa)],
    [selInfo("Penjelasan Rasio"), selInfo(sg.penjelasanRasio)],
    [],
    [
      selHeader("Sekolah"),
      selHeader("Jenjang"),
      selHeader(`Siswa (${sg.tahunAjaran})`),
      selHeader(sg.tahunSebelumnya ? `Siswa (${sg.tahunSebelumnya})` : "Siswa Tahun Lalu"),
      selHeader("Perubahan (Siswa)"),
      selHeader("Perubahan (%)"),
      selHeader("Guru"),
      selHeader("Rombel"),
      selHeader("Rasio Siswa/Guru"),
      selHeader("Rata-rata Isi Rombel"),
    ],
  ];

  for (const sekolah of sg.perSekolah) {
    baris.push([
      selTeks(sekolah.nama),
      selTeks(sekolah.jenjang),
      selInt(sekolah.siswa),
      selInt(sekolah.siswaLalu),
      selInt(sekolah.siswaDelta),
      selPersen(sekolah.siswaDeltaPersen),
      selInt(sekolah.guru),
      selInt(sekolah.rombel),
      selDesimal(sekolah.rasioSiswaGuru),
      selDesimal(sekolah.rataSiswaPerRombel),
    ]);
  }

  baris.push([
    selTotalLabel("Total / Gabungan"),
    selTeks("-", GAYA.TOTAL_TEKS),
    selInt(sg.siswa, true),
    selInt(sg.siswaLalu, true),
    selInt(sg.siswaDelta, true),
    selPersen(sg.siswaDeltaPersen, true),
    selInt(sg.guru, true),
    selInt(sg.rombel, true),
    selDesimal(sg.rasioSiswaGuru, true),
    selDesimal(sg.rataSiswaPerRombel, true),
  ]);

  baris.push([]);
  baris.push([selJudul("Tren Jumlah Siswa per Tahun Ajaran")]);

  const daftarIdSekolah = sg.perSekolah.map((sekolah) => sekolah.id);
  baris.push([
    selHeader("Tahun Ajaran"),
    selHeader("Total Siswa"),
    ...sg.perSekolah.map((sekolah) => selHeader(sekolah.nama)),
  ]);

  for (const tren of data.grafik.trenSiswa) {
    baris.push([
      selTeks(tren.tahunAjaran),
      selInt(tren.total),
      ...daftarIdSekolah.map((id) => selInt(tren.perSekolah[id])),
    ]);
  }

  return {
    nama: "Siswa & Guru",
    lebar: [22, 10, 16, 18, 17, 15, 10, 10, 17, 20],
    baris,
  };
}

// =========================================================================
// Ekspor Publik
// =========================================================================

export const JENIS_LAPORAN_VALID = Object.freeze(["ringkasan", "keuangan", "akademik", "siswa-guru"]);

/**
 * Membangun Buffer file Excel (.xlsx) sesuai jenis laporan yang diminta.
 */
export function buatBufferXlsx(dataRingkasan, jenis = "ringkasan", kasPerSekolah = {}) {
  if (!JENIS_LAPORAN_VALID.includes(jenis)) {
    const err = new Error(
      `Jenis laporan "${jenis}" tidak dikenal. Pilih: ${JENIS_LAPORAN_VALID.join(", ")}.`,
    );
    err.status = 400;
    throw err;
  }

  const payload = { ...dataRingkasan, _kasPerSekolah: kasPerSekolah };
  let daftarSheet;

  if (jenis === "ringkasan") {
    daftarSheet = [
      buatSheetKondisiSekolah(payload),
      ...buatSheetKeuangan(payload),
      buatSheetAkademik(payload),
      buatSheetSiswaGuru(payload),
    ];
  } else if (jenis === "keuangan") {
    daftarSheet = buatSheetKeuangan(payload);
  } else if (jenis === "akademik") {
    daftarSheet = [buatSheetAkademik(payload)];
  } else {
    daftarSheet = [buatSheetSiswaGuru(payload)];
  }

  return bangunWorkbook(daftarSheet);
}
