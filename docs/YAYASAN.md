# Panduan Modul Dashboard Yayasan

Dokumen ini menjelaskan cara menjalankan pratinjau Dashboard Yayasan tanpa database, struktur file, desain tampilan terpadu v2, rumus indikator, kontrak API, serta integrasi dua mode MariaDB (`Data Asli` dan `Data Dummy`).

> **Catatan pemakaian.** Pemilih peran SIAKAD masih untuk simulasi pengembangan. Jangan memakai data sekolah nyata sebelum autentikasi akun berbasis sesi server dan otorisasi peran Yayasan terpasang serta teruji.

---

## 1. Cara Menjalankan Pratinjau Lokal (Tanpa MariaDB / XAMPP / Docker)

Pratinjau ini berjalan terpisah dari `server.js` utama sehingga **tidak membutuhkan MariaDB, XAMPP, Docker, `.env`, atau migrasi database**.

### Langkah di Windows
1. Pastikan **Node.js 24+** sudah terpasang (`node -v`).
2. Buka folder proyek yang langsung memuat `package.json`.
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
Saat aplikasi utama (`npm start` dengan MariaDB) berjalan, `server.js` menerapkan migrasi `002_yayasan.sql`, `003_yayasan_data_asli.sql`, dan `004_yayasan_dual_mode.sql`, lalu melayani seluruh endpoint `/api/yayasan/*` langsung dari MariaDB lewat `db/yayasan/sumber-mariadb.js` (**tanpa fallback diam-diam ke file JSON** — jika MariaDB galat, endpoint mengembalikan HTTP `503`).

---

## 2. Ringkasan Tampilan v2 & Alur Pengguna

- **Satu tampilan Dashboard terpadu** (tanpa sakelar *Ringkas / Lengkap*):
  1. Judul **Ringkasan yayasan** + satu baris cakupan aktif + tombol **Ubah filter** (membuka dialog dengan tombol **Terapkan**, **Batal**, dan **Atur ulang**; menekan *Batal* tidak mengubah filter aktif).
  2. Panel **Perlu perhatian** diletakkan lebih dulu daripada angka rutin. Judul menghitung jumlah sekolah unik yang terdampak; temuan paling mendesak disorot di baris teratas; tidak ada tombol *Lihat semua* ganda saat temuan berjumlah 1–3; pada layar HP `390×844` masalah pertama dan tombol aksinya terlihat tanpa menggulir.
  3. **Gambaran umum**: satu panel berisi 4 angka (*Sekolah* atau *Rombel* saat satu sekolah dipilih, *Siswa*, *Guru*, *Saldo akhir*) disertai keterangan cakupan pelaporan yang jujur.
  4. **Satu area grafik pilihan** di bawah *Gambaran umum* (*Arus kas* bawaan, dapat diganti ke *Jumlah siswa*, *Kehadiran*, atau *Status SPP*) lengkap dengan tombol **Lihat tabel**, satu kalimat kesimpulan, dan tautan rincian.
  5. Baris bawah ringkas memuat waktu pembaruan WIB, tautan **Bandingkan sekolah** (membuka *Data Sekolah* beserta tabel kondisi sekolah yang dapat diurutkan), dan **Buka laporan →**.
- **Lompatan fokus langsung & tombol Kembali**: mengklik **Lihat arus kas**, **Lihat kehadiran**, atau **Lihat SPP** (dari Dashboard maupun dialog Notifikasi) menunggu data sekolah dan periode selesai dimuat terlebih dahulu, lalu menggulir dan memindahkan fokus keyboard ke bagian target (`#bagian-kas`, `#bagian-spp`, atau tab Kehadiran). Tombol **Kembali** memulihkan sekolah, tahun ajaran, bulan, indikator grafik pilihan, posisi gulir, dan fokus pemicu.
- **Penjelasan istilah (Tooltip)**, **Pusat Bantuan**, dan **Pengaturan**:
  - Definisi istilah berasal dari satu sumber lokal (`src/yayasan/kontenBantuan.js`). Istilah bergaris bawah titik-titik mendukung hover dengan jeda baca, fokus keyboard `Tab`, ketukan HP, dan penutupan `Escape` / klik luar.
  - **Bantuan** (bawah sidebar & ikon `?` di HP) menyediakan pencarian lokal (mengabaikan huruf besar/kecil dan spasi berlebih, mendukung sinonim seperti `"SPP"`, `"unduh"`, `"PDF"`, `"kas"`), kartu langkah bernomor, dan kamus istilah.
  - **Pengaturan** (bawah sidebar) menyimpan sakelar **Penjelasan istilah** (bawaan aktif; saat mati seluruh garis bawah hilang sementara peringatan & Pusat Bantuan tetap tersedia), pilihan **Ukuran teks** (*Normal*, *Besar*, *Sangat besar*), dan pengaturan sumber data MariaDB (**Data Asli | Data Dummy** + **Reset data dummy** yang otomatis disembunyikan bila `SIAKAD_YAYASAN_KUNCI_ASLI=1`).
- **Preferensi tampilan non-sensitif** (`siakad_yayasan_tampilan_v1`): hanya menyimpan `skalaTeks`, `tampilkanTooltip`, dan `grafikPilihan`. Kunci lama yang berisi `modeTampilan` dimigrasikan secara aman tanpa galat, begitu pula bila JSON rusak atau `localStorage` diblokir browser.

---

## 3. Struktur Modul

```text
db/migrations/
  002_yayasan.sql           # 7 tabel Yayasan + view rekap_bulanan_yayasan (InnoDB, utf8mb4)
  003_yayasan_data_asli.sql # Pembersihan data simulasi lama dari tabel asli
  004_yayasan_dual_mode.sql # Kolom mode_aktif + 6 tabel yayasan_dummy_* + view dummy

db/yayasan/
  data-simulasi.json        # Fixture fiktif di sisi server (untuk preview lokal & seed dummy)
  sumber-simulasi.js        # Penyedia data simulasi sinkron (untuk preview:yayasan & uji tanpa DB)
  sumber-mariadb.js         # Penyedia data MariaDB dua mode (asli operasional & dummy) + catatan keterbatasan
  aturan.js                 # Ambang batas peringatan + helper tanggal/bulan WIB
  hitung.js                 # Agregasi berbobot, identifikasi sekolah berdasar ID unik, deteksi data sebagian/kosong
  xlsx.js                   # Generator berkas Excel (.xlsx / OOXML) murni dengan angka numerik
  handler.js                # Router GET/POST /api/yayasan/* (dipakai server utama & preview)

src/yayasan/
  DashboardYayasan.jsx      # Cangkang utama (sidebar 6 menu + Bantuan/Pengaturan, header tenang, fokus & Kembali)
  HalamanDashboard.jsx      # Dashboard terpadu (Perlu perhatian, Gambaran umum, 1 grafik pilihan, kaki ringkas)
  HalamanMenu.jsx           # Data Sekolah (+ TabelKondisiSekolah & detail), Akademik, Siswa & Guru, Keuangan, Laporan
  HalamanBantuanPengaturan.jsx # Pusat Bantuan (pencarian lokal + langkah + kamus) & Pengaturan
  TooltipIstilah.jsx        # Komponen tooltip istilah aksesibel
  kontenBantuan.js          # Sumber tunggal definisi istilah, panduan langkah, & mesin pencarian lokal
  Grafik.jsx                # Grafik SVG responsif + mode tabel (kas, tren siswa, persebaran, SPP, batang horizontal)
  KomponenUmum.jsx          # BarFilterRingkas, DialogFilterPeriode, StatusDataBanner, PanelPerhatian, TabelKondisiSekolah
  api.js                    # Klien fetch dengan AbortSignal + endpoint mode/reset dummy
  format.js                 # Formatter Intl id-ID, waktu WIB, warna sekolah deterministik, preferensi tampilan aman

src/preview-yayasan.jsx     # Entry React pratinjau mandiri
scripts/preview-yayasan.js  # Server HTTP pratinjau ringan (allowlist aset, localhost only)
preview-yayasan.html        # HTML shell pratinjau
yayasan.css                 # CSS terisolasi di bawah .yayasan + cetak A4 bersih
tests/yayasan.test.mjs      # Uji unit, edge-case, dua SD, preferensi, pencarian bantuan, HTTP, & adaptor MariaDB
```

---

## 4. Arti Indikator, Rumus, dan Kejujuran Sumber Data

### Rumus Agregasi Berbobot (Semua Sekolah)
Saat filter **Semua sekolah** dipilih, persentase dan rata-rata **dihitung dari total pembilang dibagi total penyebut** (bukan merata-ratakan persentase tiap sekolah):
- **Kehadiran (%)** = `(Σ hadir / Σ kesempatanHadir) × 100`
- **Pengumpulan tugas (%)** = `(Σ jawabanMasuk / Σ tugasWajib) × 100`
- **Proporsi jawaban dinilai (%)** = `(Σ jawabanDinilai / Σ jawabanMasuk) × 100`
- **Rata-rata nilai** = `Σ totalSkor / Σ jawabanDinilai`
- **Rasio siswa per guru** = `Σ siswa / Σ guru` *(berbeda dari rata-rata isi rombel = `Σ siswa / Σ rombel`)*
- **Persentase tunggakan SPP (%)** = `(Σ menunggak / Σ (lunas + belumJatuhTempo + menunggak)) × 100`

### Aturan Nol, Multi-Sekolah Sejenjang, & Data Tidak Lengkap
- **Identifikasi sekolah berdasarkan `id` unik**: yayasan dengan lebih dari satu sekolah pada jenjang sama (misalnya dua SD: `sd-1` dan `sd-2`) dihitung, ditampilkan, dan dicek kelengkapannya secara terpisah tanpa pernah saling menimpa.
- **Penyebut nol (`0/0`)** dikembalikan sebagai `null` dan tampil **`Belum ada data`** (bukan `NaN` atau `0`).
- **Angka nol yang sah** (misalnya 0 siswa menunggak pada laporan bulanan lengkap) tetap tampil `0` / `Rp0`.
- **Data sebagian**: total gabungan penuh dikosongkan (`null`), subtotal tersedia diberi label cakupan jujur (misalnya **`Data 3 dari 4 sekolah`**), dan sekolah yang belum melapor tidak pernah ditampilkan sebagai `Rp0`.
- **Sumber operasional terbatas.** Bila sekolah hanya mencatat pembayaran, `kas.pemasukan` tetap tersedia dan `kasTerbatas` bernilai benar. Saldo awal, pengeluaran, selisih serta saldo akhir bernilai `null`. Grafik dan ekspor mengikuti aturan yang sama. Status SPP menunggu rekap tagihan. Jumlah siswa yang membayar disebut dalam `catatanSumber`. Tanpa presensi, jawaban tugas tidak digunakan sebagai bukti kehadiran. Lihat [pemeriksaan MVP](REVIEW-MVP.md).

### Batasan Simulasi SPP & Kas
- Satu siswa diasumsikan memiliki **satu tagihan SPP utuh per bulan tanpa cicilan**.
- Pembayaran SPP tercatat (`lunas × tarif`) **sudah termasuk di dalam pemasukan kas** dan tidak dijumlahkan ulang.
- **Defisit bulanan** (`pengeluaran > pemasukan`) tidak otomatis berarti saldo kas habis selama saldo awal masih mencukupi.

### Ambang Peringatan (`db/yayasan/aturan.js`)
- Selisih kas bulanan `< Rp0` → tingkat **Penting** (dicek per sekolah agar tidak tertutup surplus yayasan).
- Laporan sekolah atau bagian (kas/SPP/akademik) belum masuk → tingkat **Penting**.
- Kehadiran bulanan `< 90%` → tingkat **Perlu ditinjau**.
- Persentase siswa menunggak `≥ 8%` dari siswa tertagih → tingkat **Perlu ditinjau**.
- *Ambang ini adalah acuan awal dan perlu persetujuan pengurus yayasan sebelum dipakai pada operasional nyata.*

---

## 5. Kontrak API

Semua endpoint `GET` mengembalikan `Cache-Control: no-store`, angka dalam tipe numerik JSON (`number | null`), dan **tidak pernah mengirim nama/NIS/data pribadi siswa maupun kredensial akun**.

- `GET /api/yayasan/pilihan` — daftar sekolah, tahun ajaran ber-laporan, daftar bulan per tahun, pilihan awal, status mode data (`modeData`, `bisaGantiMode`, `simulasi`), dan aturan peringatan.
- `GET /api/yayasan/ringkasan?sekolah=...&tahunAjaran=...&bulan=...` — ringkasan lengkap, `ringkasanPeringatan` (`totalTemuan`, `jumlahSekolahTerdampak`), `cakupan`, `catatanSumber`, grafik, dan kesimpulan otomatis. Filter tidak valid mengembalikan HTTP `400`.
- `GET /api/yayasan/sekolah/:id?tahunAjaran=...&bulan=...` — payload ringkasan untuk satu sekolah beserta `profilSekolah`.
- `GET /api/yayasan/ekspor?jenis=ringkasan|keuangan|akademik|siswa-guru&...` — mengembalikan berkas `.xlsx` asli (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`) dengan angka numerik.
- `POST /api/yayasan/mode` *(khusus server MariaDB, ditolak `403` saat `SIAKAD_YAYASAN_KUNCI_ASLI=1`)* — beralih antara mode `"asli"` dan `"dummy"`.
- `POST /api/yayasan/reset-dummy` *(khusus server MariaDB, ditolak `403` saat terkunci)* — mengembalikan tabel `yayasan_dummy_*` ke kondisi awal tanpa menyentuh tabel asli.

---

## 6. Sisa Pekerjaan Sebelum Pemakaian Data Sekolah Asli

1. **Autentikasi & otorisasi server**: endpoint `/api/yayasan/*` wajib memeriksa sesi login di server dan memastikan peran pengguna benar-benar `Yayasan`.
2. **Cicilan & tarif beragam**: bila sekolah asli menerapkan tarif SPP berbeda per kelas/beasiswa atau pembayaran cicilan, sesuaikan kolom `yayasan_spp_bulanan` agar menyimpan nominal langsung per status.
3. **Kunci mode produksi**: aktifkan `SIAKAD_YAYASAN_KUNCI_ASLI=1` di lingkungan produksi dan verifikasi integrasi multi-sekolah di MariaDB.
