# Panduan Modul Dashboard Yayasan (Data Simulasi)

Dokumen ini menjelaskan cara menjalankan pratinjau Dashboard Yayasan tanpa database, struktur file, rumus indikator, kontrak API, serta daftar data yang perlu disiapkan ketika tim beralih dari simulasi JSON ke MariaDB.

> **Status modul — Data simulasi (belum siap produksi).** Seluruh angka, nama sekolah, kepala sekolah, alamat, kontak, kas, SPP, dan akademik pada modul ini berasal dari fixture simulasi `db/yayasan/data-simulasi.json`. Jangan gunakan untuk data sekolah asli sebelum autentikasi sesi server, otorisasi peran Yayasan, dan sumber data MariaDB terpasang serta teruji.

---

## 1. Cara Menjalankan Pratinjau Lokal (Tanpa MariaDB / XAMPP / Docker)

Pratinjau ini berjalan terpisah dari `server.js` utama sehingga **tidak membutuhkan MariaDB, XAMPP, Docker, `.env`, atau migrasi database**.

### Langkah di Windows
1. Pastikan **Node.js 24+** sudah terpasang (`node -v`).
2. Buka folder proyek yang langsung memuat `package.json` (`SIAKAD-MariaDB`).
3. Jika folder `node_modules` belum ada, pasang dependensi sekali:
   - Command Prompt (CMD): `npm ci`
   - PowerShell: `npm.cmd ci` *(pakai `npm.cmd` jika PowerShell menolak `npm.ps1`)*
4. Bangun bundel frontend (jika belum atau sesudah mengedit `src/`):
   - CMD: `npm run build` (atau `npm run build:yayasan`)
   - PowerShell: `npm.cmd run build`
5. Jalankan server pratinjau Yayasan:
   - CMD: `npm run preview:yayasan`
   - PowerShell: `npm.cmd run preview:yayasan`
6. Buka browser dan kunjungi: **`http://127.0.0.1:3100`**
7. Untuk menghentikan server, klik jendela terminal lalu tekan **`Ctrl + C`**.

### Jika Port 3100 Bentrok
Jalankan di port lain (misalnya `3105`):
- PowerShell: `$env:YAYASAN_PORT=3105; npm.cmd run preview:yayasan`
- CMD: `set YAYASAN_PORT=3105 && npm run preview:yayasan`

### Jalur Terintegrasi di Aplikasi Utama SIAKAD (MariaDB)
Saat aplikasi utama (`npm start` dengan MariaDB) berjalan, `server.js` otomatis menerapkan migrasi `db/migrations/002_yayasan.sql`, mengisi data awal Yayasan ke MariaDB (bila tabel Yayasan masih kosong), dan melayani seluruh endpoint `/api/yayasan/*` langsung dari MariaDB lewat `db/yayasan/sumber-mariadb.js` (tanpa fallback diam-diam ke file JSON). Memilih peran **Yayasan** di menu *Ganti akun demo* menampilkan `DashboardYayasan` dengan data langsung dari MariaDB tanpa mengubah perilaku 6 peran lain (`Guru`, `Siswa`, `Orang tua`, `Operator`, `Kepala sekolah`, `Super admin`).

---

## 2. Struktur Modul

```text
db/migrations/
  002_yayasan.sql       # Migrasi 7 tabel Yayasan + view rekap_bulanan_yayasan (InnoDB, utf8mb4)

db/yayasan/
  data-simulasi.json    # Fixture fiktif di sisi server (dipakai preview lokal & data awal MariaDB)
  sumber-simulasi.js    # Penyedia data simulasi sinkron (untuk preview:yayasan & uji tanpa DB)
  sumber-mariadb.js     # Penyedia data MariaDB (baca snapshot transaksi, isi awal batch, helper tulis)
  aturan.js             # Ambang batas peringatan simulasi + helper tanggal/bulan WIB
  hitung.js             # Perhitungan murni, agregasi berbobot, deteksi data sebagian/kosong
  xlsx.js               # Generator berkas Excel (.xlsx / OOXML) murni dengan sel angka numerik
  handler.js            # Router GET /api/yayasan/* (dipakai server utama MariaDB & server preview)

src/yayasan/
  DashboardYayasan.jsx  # Cangkang utama (sidebar 6 menu, header tunggal, filter, dialog)
  HalamanDashboard.jsx  # Halaman Dashboard (Ringkas/Lengkap, 4 KPI, Perlu perhatian, 4 grafik, tabel)
  HalamanMenu.jsx       # 5 menu lainnya: Data Sekolah (+ detail), Akademik, Siswa & Guru, Keuangan, Laporan
  Grafik.jsx            # Grafik SVG responsif (garis 5 tahun, donat/YoY, kas berpasangan, SPP tumpuk, batang horizontal)
  KomponenUmum.jsx      # Filter periode, banner status, panel peringatan, tabel kondisi sekolah, dialog aksesibel
  api.js                # Klien fetch dengan pembatalan permintaan (AbortSignal)
  format.js             # Formatter Intl id-ID, waktu WIB, preferensi tampilan non-sensitif

src/preview-yayasan.jsx # Entry React khusus pratinjau mandiri
scripts/preview-yayasan.js # Server HTTP pratinjau ringan (allowlist aset, localhost only)
preview-yayasan.html    # HTML shell pratinjau
yayasan.css             # CSS khusus modul (seluruh aturan dibungkus .yayasan + cetak A4)
tests/yayasan.test.mjs  # Uji unit, edge-case, dan HTTP tanpa database
```

---

## 3. Arti Indikator, Rumus, dan Aturan Periode

### Rumus Agregasi Berbobot (Semua Sekolah)
Saat filter **Semua sekolah** dipilih, persentase dan rata-rata **dihitung dari total pembilang dibagi total penyebut** (bukan merata-ratakan persentase tiap sekolah):
- **Kehadiran (%)** = `(Σ hadir / Σ kesempatanHadir) × 100`
- **Pengumpulan tugas (%)** = `(Σ jawabanMasuk / Σ tugasWajib) × 100`
- **Proporsi jawaban dinilai (%)** = `(Σ jawabanDinilai / Σ jawabanMasuk) × 100`
- **Rata-rata nilai** = `Σ totalSkor / Σ jawabanDinilai`
- **Rasio siswa per guru** = `Σ siswa / Σ guru` *(berbeda dengan rata-rata isi rombel = `Σ siswa / Σ rombel`)*
- **Persentase tunggakan SPP (%)** = `(Σ menunggak / Σ (lunas + belumJatuhTempo + menunggak)) × 100`

### Aturan Nol & Data Tidak Lengkap
- **Penyebut nol (`0/0`)** dikembalikan sebagai `null` di API dan ditampilkan sebagai **`Belum ada data`** (tidak pernah `NaN` atau dipalsukan jadi `0`).
- **Angka nol yang sah** (misalnya 0 siswa menunggak → tunggakan `Rp0`) tetap dikembalikan sebagai `0` dan ditampilkan `Rp0`.
- **Data sebagian** (misalnya kas SD `null` pada Desember 2026): `statusData` menjadi `"sebagian"`, total gabungan penuh dikosongkan (`null`), subtotal tersedia diberi label **`Data 3 dari 4 sekolah`**, dan sekolah yang belum melapor tidak boleh ditampilkan sebagai `Rp0`.
- **Periode tertutup & pembanding**:
  - Filter utama **hanya** menampilkan tahun ajaran yang memiliki laporan bulanan (`2025/2026`, `2026/2027`).
  - Riwayat tahunan `2022/2023`–`2026/2027` digunakan untuk grafik tren 5 tahun ajaran sampai tahun terpilih (tanpa mengarang tahun yang tidak ada).
  - Bulan awal tahun ajaran (Juli) tidak memiliki pembanding bulan sebelumnya dalam periode yang sama (`pembandingBulanLalu: null` disertai penjelasan).
  - Perubahan persentase kehadiran/tugas memakai **poin persentase (pp)**, sedangkan pertumbuhan jumlah siswa memakai **persen (%)**.

### Batasan Simulasi SPP & Kas
- Satu siswa diasumsikan memiliki **satu tagihan SPP utuh per bulan tanpa cicilan**.
- Pembayaran SPP tercatat (`lunas × tarif`) **sudah termasuk di dalam pemasukan kas** dan tidak dijumlahkan ulang.
- **Defisit bulanan** (`pengeluaran > pemasukan`) tidak otomatis berarti saldo kas habis jika saldo awal masih mencukupi.

### Ambang Peringatan Simulasi (`db/yayasan/aturan.js`)
- Selisih kas bulanan `< Rp0` → tingkat **Penting** (dicek per sekolah agar tidak tertutup surplus yayasan).
- Laporan sekolah atau bagian (kas/SPP/akademik) belum masuk → tingkat **Penting**.
- Kehadiran bulanan `< 90%` → tingkat **Perlu ditinjau**.
- Persentase siswa menunggak `≥ 8%` dari siswa tertagih → tingkat **Perlu ditinjau**.
- *Ambang ini adalah usulan simulasi dan perlu persetujuan pengurus yayasan sebelum dipakai pada data asli.*

---

## 4. Kontrak API & Contoh Request / Response

Semua endpoint memakai `GET`, mengembalikan `Cache-Control: no-store`, menyimpan seluruh angka dalam tipe numerik JSON (`number | null`), dan **tidak pernah mengirim nama/NIS/data pribadi siswa maupun kredensial akun**.

### 4.1 `GET /api/yayasan/pilihan`
Mengembalikan daftar sekolah, tahun ajaran ber-laporan, daftar bulan per tahun, pilihan default, dan aturan peringatan.

### 4.2 `GET /api/yayasan/ringkasan?sekolah=semua&tahunAjaran=2026%2F2027&bulan=2026-12`
Contoh ringkasan struktur response `200 OK`:
```json
{
  "simulasi": true,
  "yayasan": "Yayasan Nusantara",
  "filter": {
    "sekolah": "semua",
    "namaCakupan": "Semua sekolah (4 sekolah)",
    "tahunAjaran": "2026/2027",
    "bulan": "2026-12",
    "labelBulan": "Desember 2026",
    "tanggalPosisi": "31 Desember 2026",
    "periodeTertutup": true
  },
  "diperbaruiTerakhir": "2026-12-31T18:00:00+07:00",
  "statusData": "lengkap",
  "kpi": {
    "kartuPertama": { "id": "sekolah", "judul": "Sekolah", "nilai": 4, "satuan": "sekolah" },
    "siswa": { "nilai": 2486, "perubahan": 126, "tahunPembanding": "2025/2026" },
    "guru": { "nilai": 168, "perubahan": 6, "tahunPembanding": "2025/2026" },
    "saldoKas": { "nilai": 482500000, "selisihBulan": 32500000, "statusBulan": "surplus" }
  },
  "peringatan": [
    {
      "id": "defisit-smp-2026-12",
      "tingkat": "tinggi",
      "kategori": "keuangan",
      "sekolahId": "smp",
      "labelAksi": "Cek keuangan SMP",
      "tujuanMenu": "keuangan",
      "tujuanSekolah": "smp"
    }
  ]
}
```
Kombinasi filter tidak valid (misalnya `tahunAjaran=2022/2023` atau `bulan=2026-12` pada `2025/2026`) mengembalikan HTTP `400` dengan `{ "error": "..." }`.

### 4.3 `GET /api/yayasan/sekolah/:id?tahunAjaran=2026%2F2027&bulan=2026-12`
Mengembalikan payload ringkasan terfilter untuk satu sekolah ditambah objek `profilSekolah` (`id`, `nama`, `jenjang`, `kepala`, `email`, `alamat`).

### 4.4 `GET /api/yayasan/ekspor?jenis=ringkasan&sekolah=semua&tahunAjaran=2026%2F2027&bulan=2026-12`
`jenis` yang sah: `ringkasan`, `keuangan`, `akademik`, `siswa-guru`. Mengembalikan berkas `.xlsx` asli (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`) dengan angka numerik.

---

## 5. Integrasi Backend MariaDB (Sudah Terpasang)

Modul Yayasan sudah terhubung ke MariaDB lewat migrasi **`db/migrations/002_yayasan.sql`** dan penyedia **`db/yayasan/sumber-mariadb.js`** — **tanpa fallback diam-diam ke data simulasi jika query MariaDB gagal** (mengembalikan HTTP `503`).

| Method / Fungsi | Tabel MariaDB yang digunakan | Keterangan |
| :--- | :--- | :--- |
| `ambilMetadata()` | `yayasan_profil` | Profil yayasan, penanda `simulasi`, zona waktu, dan filter awal |
| `ambilSekolah()` | `yayasan_sekolah` | Master unit sekolah (`smk`, `sma`, `smp`, `sd`) beserta kepala sekolah & kontak |
| `ambilTahunan()` | `yayasan_rekap_tahunan` | Rekap tahunan siswa, guru, dan rombel per `tahun_ajaran` & `sekolah_id` |
| `ambilBulanan()` | `yayasan_laporan_bulanan` + `LEFT JOIN` `yayasan_kas_bulanan`, `yayasan_spp_bulanan`, `yayasan_akademik_bulanan` (juga tersedia view `rekap_bulanan_yayasan`) | Laporan bulanan per sekolah; bagian yang belum ada di tabel anak otomatis terbaca sebagai `null` sehingga status data sebagian tetap akurat |
| `isiAwalYayasan()` / `simpan*Yayasan()` | Seluruh 7 tabel `yayasan_*` | Pengisian awal otomatis via `bootstrap()`, backup/restore di `db/transfer.js`, serta helper upsert untuk pengembangan form input lanjutan |

### Sisa Pekerjaan Sebelum Pemakaian Data Sekolah Asli
1. **Autentikasi & otorisasi server**: endpoint `/api/yayasan/*` wajib memeriksa sesi login di server dan memastikan peran pengguna benar-benar `Yayasan` (jangan percaya role dari browser).
2. **Cicilan & tarif beragam**: jika sekolah asli menerapkan tarif SPP berbeda per kelas/beasiswa atau pembayaran cicilan, sesuaikan kolom `yayasan_spp_bulanan` agar menyimpan nominal langsung per status.
3. **Hapus penanda simulasi secara jujur**: ubah `yayasan_profil.simulasi = 0` di MariaDB hanya setelah data asli masuk dan autentikasi sesi teruji.
