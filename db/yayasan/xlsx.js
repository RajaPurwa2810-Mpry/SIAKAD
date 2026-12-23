// Generator file Excel (.xlsx / Office Open XML) murni tanpa dependensi eksternal.
// Angka diekspor sebagai sel numerik asli (<v>...</v>) dengan format angka/Rupiah/persen.

import { deflateRawSync } from "node:zlib";
import { isAngkaValid } from "./hitung.js";

// Tabel CRC-32 standar IEEE 802.3 untuk arsip ZIP.
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buatZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, "utf8");
    const rawBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const compBuf = deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // Compression: deflate
    localHeader.writeUInt16LE(0, 10); // Mod time
    localHeader.writeUInt16LE(0x5521, 12); // Mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localParts.push(localHeader, nameBuf, compBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central directory signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // Deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5521, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function escXml(str) {
  return String(str ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function namaKolom(indeks0) {
  let n = indeks0 + 1;
  let hasil = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    hasil = String.fromCharCode(65 + rem) + hasil;
    n = Math.floor((n - 1) / 26);
  }
  return hasil;
}

function bersihkanNamaSheet(nama) {
  return String(nama || "Laporan")
    .replace(/[:\\/?*[\]]/g, " ")
    .trim()
    .slice(0, 31);
}

// Helper sel: { v, tipe?: 'teks'|'int'|'desimal'|'rupiah'|'persen', gaya?: number }
const selTeks = (v, gaya = 3) => ({ v: String(v ?? ""), tipe: "teks", gaya });
const selJudul = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: 1 });
const selInfo = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: 0 });
const selBanner = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: 13 });
const selHeader = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: 2 });
const selTotalLabel = (v) => ({ v: String(v ?? ""), tipe: "teks", gaya: 8 });
const selInt = (v, total = false) =>
  isAngkaValid(v) ? { v, tipe: "angka", gaya: total ? 10 : 4 } : selTeks("Belum ada data", total ? 8 : 3);
const selDesimal = (v, total = false) =>
  isAngkaValid(v) ? { v, tipe: "angka", gaya: total ? 12 : 5 } : selTeks("Belum ada data", total ? 8 : 3);
const selRupiah = (v, total = false) =>
  isAngkaValid(v) ? { v, tipe: "angka", gaya: total ? 9 : 6 } : selTeks("Belum ada data", total ? 8 : 3);
const selPersen = (persen0Sampai100, total = false) =>
  isAngkaValid(persen0Sampai100)
    ? { v: persen0Sampai100 / 100, tipe: "angka", gaya: total ? 11 : 7 }
    : selTeks("Belum ada data", total ? 8 : 3);

function bangunXmlSheet(barisList, lebarKolom = []) {
  const colsXml = lebarKolom.length
    ? `<cols>${lebarKolom
        .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
        .join("")}</cols>`
    : "";
  const rowsXml = barisList
    .map((baris, idxBaris) => {
      const r = idxBaris + 1;
      if (!baris || !baris.length) return `<row r="${r}"/>`;
      const cellsXml = baris
        .map((sel, idxKol) => {
          if (sel === null || sel === undefined) return "";
          const ref = `${namaKolom(idxKol)}${r}`;
          const s = sel.gaya ?? 0;
          if (sel.tipe === "angka" && isAngkaValid(sel.v)) {
            return `<c r="${ref}" s="${s}"><v>${sel.v}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr" s="${s}"><is><t>${escXml(sel.v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r}">${cellsXml}</row>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${colsXml}
<sheetData>${rowsXml}</sheetData>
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

function bangunWorkbook(sheets) {
  const daftar = sheets.map((sh, i) => ({
    id: i + 1,
    nama: bersihkanNamaSheet(sh.nama),
    xml: bangunXmlSheet(sh.baris, sh.lebar),
  }));

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${daftar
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
    ${daftar.map((s) => `<sheet name="${escXml(s.nama)}" sheetId="${s.id}" r:id="rId${s.id}"/>`).join("\n    ")}
  </sheets>
</workbook>`;

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${daftar
    .map(
      (s) =>
        `<Relationship Id="rId${s.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${s.id}.xml"/>`,
    )
    .join("\n  ")}
  <Relationship Id="rId${daftar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries = [
    { name: "[Content_Types].xml", content: contentTypes },
    { name: "_rels/.rels", content: rootRels },
    { name: "xl/workbook.xml", content: workbookXml },
    { name: "xl/_rels/workbook.xml.rels", content: wbRels },
    { name: "xl/styles.xml", content: STYLES_XML },
    ...daftar.map((s) => ({ name: `xl/worksheets/sheet${s.id}.xml`, content: s.xml })),
  ];
  return buatZip(entries);
}

function headerUmum(data, judulLaporan) {
  const statusCakupan =
    data.statusData === "lengkap"
      ? "Lengkap"
      : data.statusData === "sebagian"
        ? `Sebagian (Kas: ${data.cakupan.kas.label}; SPP: ${data.cakupan.spp.label}; Akademik: ${data.cakupan.akademik.label})`
        : "Belum ada data bulanan";
  const kurangList = [
    ...data.cakupan.kas.sekolahKurang.map((n) => `Keuangan ${n}`),
    ...data.cakupan.spp.sekolahKurang.map((n) => `SPP ${n}`),
    ...data.cakupan.akademik.sekolahKurang.map((n) => `Akademik ${n}`),
  ];
  return [
    [selJudul(`${data.yayasan} — ${judulLaporan}`)],
    [selBanner(data.simulasi ? "STATUS: DATA SIMULASI (bukan data sekolah asli)" : "STATUS: DATA SEKOLAH")],
    [selInfo("Cakupan"), selInfo(data.filter.namaCakupan)],
    [
      selInfo("Periode laporan"),
      selInfo(`${data.filter.labelBulan} (Tahun ajaran ${data.filter.tahunAjaran}, posisi ${data.filter.tanggalPosisi})`),
    ],
    [selInfo("Kelengkapan data"), selInfo(statusCakupan)],
    [
      selInfo("Data yang kurang"),
      selInfo(kurangList.length ? kurangList.join("; ") : "Tidak ada kekurangan data pada periode ini"),
    ],
    [selInfo("Diperbarui terakhir (WIB)"), selInfo(data.diperbaruiTerakhir || "Belum tersedia")],
    [selInfo("Satuan"), selInfo("Nominal dalam Rupiah (Rp), jumlah dalam orang/unit, rasio dalam persen/angka")],
    [],
  ];
}

function sheetKondisiSekolah(data) {
  const baris = [
    ...headerUmum(data, "Laporan Ringkasan Yayasan"),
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
  for (const s of data.tabelSekolah) {
    baris.push([
      selTeks(s.nama),
      selTeks(s.jenjang),
      selInt(s.siswa),
      selInt(s.guru),
      selInt(s.rombel),
      selPersen(s.kehadiranPersen),
      selRupiah(s.selisihKas),
      selRupiah(s.saldoAkhir),
      selInt(s.menunggakSiswa),
      selRupiah(s.menunggakRupiah),
      selTeks(s.labelStatus),
      selTeks(s.alasanStatus),
    ]);
  }
  const kasTot = data.kas.cakupan.lengkap ? data.kas : data.kas.subtotalTersedia;
  const sppTot = data.spp.cakupan.lengkap ? data.spp : data.spp.subtotalTersedia;
  const akTot = data.akademik.cakupan.lengkap ? data.akademik : data.akademik.subtotalTersedia;
  baris.push([
    selTotalLabel(data.statusData === "lengkap" ? "Total / Gabungan" : "Subtotal Data Tersedia"),
    selTeks("-", 8),
    selInt(data.siswaGuru.siswa, true),
    selInt(data.siswaGuru.guru, true),
    selInt(data.siswaGuru.rombel, true),
    selPersen(akTot?.kehadiranPersen ?? null, true),
    selRupiah(kasTot?.selisih ?? null, true),
    selRupiah(kasTot?.saldoAkhir ?? null, true),
    selInt(sppTot?.menunggak ?? null, true),
    selRupiah(sppTot?.nominalTunggakan ?? null, true),
    selTeks(data.statusData === "lengkap" ? "Lengkap" : "Sebagian", 8),
    selTeks(data.statusData === "lengkap" ? "Gabungan berbobot seluruh cakupan" : "Cakupan belum penuh", 8),
  ]);
  return {
    nama: "Ringkasan",
    lebar: [22, 10, 11, 10, 10, 15, 18, 18, 17, 18, 16, 42],
    baris,
  };
}

function sheetKeuangan(data) {
  const kasTot = data.kas.cakupan.lengkap ? data.kas : data.kas.subtotalTersedia;
  const sppTot = data.spp.cakupan.lengkap ? data.spp : data.spp.subtotalTersedia;
  const baris = [
    ...headerUmum(data, "Laporan Keuangan & SPP"),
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
  for (const s of data.tabelSekolah) {
    const kasItem = data.spp.perSekolah.find((x) => x.id === s.id);
    // Ambil kas per sekolah dari seri atau hitung langsung dari tabelSekolah + kas?
    // Gunakan objek data.kasPerSekolah yang dikirim dari hitungRingkasan / fallback
    const k = data._kasPerSekolah?.[s.id];
    baris.push([
      selTeks(s.nama),
      selRupiah(k?.saldoAwal ?? null),
      selRupiah(k?.pemasukan ?? null),
      selRupiah(k?.pengeluaran ?? null),
      selRupiah(s.selisihKas),
      selRupiah(s.saldoAkhir),
    ]);
    void kasItem;
  }
  baris.push([
    selTotalLabel(data.kas.cakupan.lengkap ? "Total Kas" : `Subtotal (${data.kas.cakupan.label})`),
    selRupiah(kasTot?.saldoAwal ?? null, true),
    selRupiah(kasTot?.pemasukan ?? null, true),
    selRupiah(kasTot?.pengeluaran ?? null, true),
    selRupiah(kasTot?.selisih ?? null, true),
    selRupiah(kasTot?.saldoAkhir ?? null, true),
  ]);
  baris.push([]);
  baris.push([selJudul("Rincian Status Tagihan SPP (sudah termasuk dalam pemasukan kas)")]);
  baris.push([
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
  for (const s of data.spp.perSekolah) {
    baris.push([
      selTeks(s.nama),
      selRupiah(s.tarif),
      selInt(s.lunas),
      selInt(s.belumJatuhTempo),
      selInt(s.menunggak),
      selPersen(s.persenMenunggak),
      selRupiah(s.totalTagihan),
      selRupiah(s.pembayaranTercatat),
      selRupiah(s.sisaBelumDibayar),
      selRupiah(s.nominalTunggakan),
    ]);
  }
  baris.push([
    selTotalLabel(data.spp.cakupan.lengkap ? "Total SPP" : `Subtotal (${data.spp.cakupan.label})`),
    selTeks("-", 8),
    selInt(sppTot?.lunas ?? null, true),
    selInt(sppTot?.belumJatuhTempo ?? null, true),
    selInt(sppTot?.menunggak ?? null, true),
    selPersen(sppTot?.persenMenunggak ?? null, true),
    selRupiah(sppTot?.totalTagihan ?? null, true),
    selRupiah(sppTot?.pembayaranTercatat ?? null, true),
    selRupiah(sppTot?.sisaBelumDibayar ?? null, true),
    selRupiah(sppTot?.nominalTunggakan ?? null, true),
  ]);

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
  for (const b of data.grafik.kasBulanan) {
    barisTren.push([
      selTeks(b.label),
      selTeks(`${b.tersedia}/${b.totalSekolah} sekolah`),
      selRupiah(b.saldoAwal),
      selRupiah(b.lengkap ? b.pemasukan : b.subtotalPemasukan),
      selRupiah(b.lengkap ? b.pengeluaran : b.subtotalPengeluaran),
      selRupiah(b.lengkap ? b.selisih : b.subtotalSelisih),
      selRupiah(b.saldoAkhir),
    ]);
  }

  return [
    { nama: "Keuangan & SPP", lebar: [22, 18, 16, 22, 18, 14, 20, 22, 22, 18], baris },
    { nama: "Tren Kas Bulanan", lebar: [18, 18, 18, 18, 18, 18, 18], baris: barisTren },
  ];
}

function sheetAkademik(data) {
  const akTot = data.akademik.cakupan.lengkap ? data.akademik : data.akademik.subtotalTersedia;
  const baris = [
    ...headerUmum(data, "Laporan Akademik"),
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
  for (const s of data.akademik.perSekolah) {
    baris.push([
      selTeks(s.nama),
      selInt(s.hadir),
      selInt(s.kesempatanHadir),
      selPersen(s.kehadiranPersen),
      selInt(s.tugasWajib),
      selInt(s.jawabanMasuk),
      selPersen(s.pengumpulanPersen),
      selInt(s.jawabanDinilai),
      selPersen(s.proporsiDinilaiPersen),
      selInt(s.totalSkor),
      selDesimal(s.rataNilai),
    ]);
  }
  baris.push([
    selTotalLabel(data.akademik.cakupan.lengkap ? "Gabungan Berbobot" : `Subtotal (${data.akademik.cakupan.label})`),
    selInt(akTot?.hadir ?? null, true),
    selInt(akTot?.kesempatanHadir ?? null, true),
    selPersen(akTot?.kehadiranPersen ?? null, true),
    selInt(akTot?.tugasWajib ?? null, true),
    selInt(akTot?.jawabanMasuk ?? null, true),
    selPersen(akTot?.pengumpulanPersen ?? null, true),
    selInt(akTot?.jawabanDinilai ?? null, true),
    selPersen(akTot?.proporsiDinilaiPersen ?? null, true),
    selInt(akTot?.totalSkor ?? null, true),
    selDesimal(akTot?.rataNilai ?? null, true),
  ]);
  return {
    nama: "Akademik",
    lebar: [22, 12, 16, 15, 13, 15, 16, 15, 18, 13, 16],
    baris,
  };
}

function sheetSiswaGuru(data) {
  const sg = data.siswaGuru;
  const baris = [
    ...headerUmum(data, "Laporan Siswa & Guru"),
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
  for (const s of sg.perSekolah) {
    baris.push([
      selTeks(s.nama),
      selTeks(s.jenjang),
      selInt(s.siswa),
      selInt(s.siswaLalu),
      selInt(s.siswaDelta),
      selPersen(s.siswaDeltaPersen),
      selInt(s.guru),
      selInt(s.rombel),
      selDesimal(s.rasioSiswaGuru),
      selDesimal(s.rataSiswaPerRombel),
    ]);
  }
  baris.push([
    selTotalLabel("Total / Gabungan"),
    selTeks("-", 8),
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
  const ids = sg.perSekolah.map((s) => s.id);
  baris.push([selHeader("Tahun Ajaran"), selHeader("Total Siswa"), ...sg.perSekolah.map((s) => selHeader(s.nama))]);
  for (const t of data.grafik.trenSiswa) {
    baris.push([selTeks(t.tahunAjaran), selInt(t.total), ...ids.map((id) => selInt(t.perSekolah[id]))]);
  }
  return {
    nama: "Siswa & Guru",
    lebar: [22, 10, 16, 18, 17, 15, 10, 10, 17, 20],
    baris,
  };
}

export const JENIS_LAPORAN_VALID = Object.freeze(["ringkasan", "keuangan", "akademik", "siswa-guru"]);

export function buatBufferXlsx(dataRingkasan, jenis = "ringkasan", kasPerSekolah = {}) {
  const payload = { ...dataRingkasan, _kasPerSekolah: kasPerSekolah };
  if (!JENIS_LAPORAN_VALID.includes(jenis)) {
    const err = new Error(`Jenis laporan "${jenis}" tidak dikenal. Pilih: ${JENIS_LAPORAN_VALID.join(", ")}.`);
    err.status = 400;
    throw err;
  }
  let sheets;
  if (jenis === "ringkasan") {
    sheets = [sheetKondisiSekolah(payload), ...sheetKeuangan(payload), sheetAkademik(payload), sheetSiswaGuru(payload)];
  } else if (jenis === "keuangan") {
    sheets = sheetKeuangan(payload);
  } else if (jenis === "akademik") {
    sheets = [sheetAkademik(payload)];
  } else {
    sheets = [sheetSiswaGuru(payload)];
  }
  return bangunWorkbook(sheets);
}
