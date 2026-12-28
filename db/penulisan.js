// Modul penulisan MariaDB. Hanya menulis baris yang berubah, bukan menyimpan JSON utuh.

import { randomUUID } from "node:crypto";

export const periode = "2026/2027 Ganjil";

/**
 * Mengubah nilai waktu (ISO string / timestamp) menjadi format DATETIME MariaDB ("YYYY-MM-DD HH:mm:ss.SSS").
 */
export function waktu(nilai) {
  return new Date(nilai).toISOString().replace("T", " ").slice(0, 23);
}

// Daftar akun staf/simulasi bawaan untuk mode demo lokal
const PROFIL_BAWAAN = [
  ["guru", "Dimas Pratama", "Guru"],
  ["wali", "Wali Nadia Utami", "Orang tua"],
  ["operator", "Rina Lestari", "Operator"],
  ["kepsek", "Budi Santoso", "Kepala sekolah"],
  ["yayasan", "Ayu Wijaya", "Yayasan"],
  ["admin", "Admin TI", "Super admin"],
];

const DAFTAR_BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

// =========================================================================
// Helper Penulisan Baris Tunggal (dipakai saat menyimpan aksi pengguna)
// =========================================================================

async function simpanRombel(koneksi, rombel, urutan) {
  await koneksi.query(
    "INSERT INTO rombel (id, nama, periode, urutan) VALUES (?, ?, ?, ?)",
    [rombel.id, rombel.name, periode, urutan],
  );
}

async function simpanSiswa(koneksi, namaSiswa, rombelId, nomorUrut) {
  const idSiswa = randomUUID();
  const nis = `DEMO-${String(nomorUrut).padStart(5, "0")}`;

  await koneksi.query("INSERT INTO akun (id, nama, peran) VALUES (?, ?, 'Siswa')", [idSiswa, namaSiswa]);
  await koneksi.query("INSERT INTO siswa (id, nis) VALUES (?, ?)", [idSiswa, nis]);
  await koneksi.query("INSERT INTO anggota_rombel (rombel_id, siswa_id) VALUES (?, ?)", [rombelId, idSiswa]);

  return idSiswa;
}

async function simpanKelas(koneksi, kelas, urutan) {
  await koneksi.query(
    "INSERT INTO kelas (id, guru_id, rombel_id, nama, periode, sampul, arsip, urutan) VALUES (?, 'guru', ?, ?, ?, ?, ?, ?)",
    [kelas.id, kelas.group || null, kelas.name, periode, kelas.art, Number(kelas.archived), urutan],
  );
}

async function simpanKonten(koneksi, konten, urutan) {
  await koneksi.query(
    "INSERT INTO konten (id, kelas_id, jenis, judul, isi, tenggat, urutan) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      konten.id,
      konten.course,
      konten.type,
      konten.title,
      konten.body,
      konten.due ? waktu(konten.due) : null,
      urutan,
    ],
  );
}

async function simpanAnggotaTambahan(koneksi, kelasId, siswaId, metode) {
  await koneksi.query(
    "INSERT INTO anggota_tambahan (kelas_id, siswa_id, metode) VALUES (?, ?, ?)",
    [kelasId, siswaId, metode],
  );
}

async function simpanJawaban(koneksi, jawaban, siswaId) {
  await koneksi.query(
    "INSERT INTO jawaban (konten_id, siswa_id, isi) VALUES (?, ?, ?)",
    [jawaban.work, siswaId, jawaban.answer],
  );
}

async function simpanNilai(koneksi, jawaban, siswaId) {
  await koneksi.query(
    `
      INSERT INTO nilai (konten_id, siswa_id, guru_id, skor, catatan)
      VALUES (?, ?, 'guru', ?, ?)
      ON DUPLICATE KEY UPDATE skor = VALUES(skor), catatan = VALUES(catatan)
    `,
    [jawaban.work, siswaId, jawaban.grade, jawaban.note],
  );
}

async function simpanAktivitas(koneksi, log) {
  await koneksi.query(
    "INSERT INTO aktivitas (waktu, peran, tindakan) VALUES (?, ?, ?)",
    [waktu(log.time), log.role, log.action],
  );
}

/**
 * Menjalankan batch insert secara aman hanya jika daftar baris tidak kosong.
 */
async function sisipkanBatch(koneksi, sql, daftarBaris) {
  if (daftarBaris.length === 0) return;
  await koneksi.batch(sql, daftarBaris);
}

/**
 * Mengubah tanggal format Indonesia ("05 September 2026") menjadi format SQL ("2026-09-05").
 */
function parseTanggalIndonesiaKeSql(teksTanggal) {
  const [hari, namaBulan, tahun] = teksTanggal.split(" ");
  const bulanAngka = String(DAFTAR_BULAN_ID.indexOf(namaBulan) + 1).padStart(2, "0");
  return `${tahun}-${bulanAngka}-${hari.padStart(2, "0")}`;
}

// =========================================================================
// Pengisian Data Awal (Optimasi Batch Insert untuk Inisialisasi Cepat)
// =========================================================================

/**
 * Mengisi database baru atau hasil impor v0.2 secara sekaligus menggunakan batch insert.
 * Hanya dijalankan satu kali saat inisialisasi awal.
 */
export async function isiAwal(koneksi, data) {
  const petaIdSiswa = new Map();

  // 1. Masukkan akun staf/simulasi bawaan
  await sisipkanBatch(koneksi, "INSERT INTO akun (id, nama, peran) VALUES (?, ?, ?)", PROFIL_BAWAAN);

  // 2. Kumpulkan data rombel dan siswa untuk dimasukkan sekaligus (batch)
  const barisRombel = [];
  const barisAkunSiswa = [];
  const barisSiswa = [];
  const barisAnggotaRombel = [];

  for (let i = 0; i < data.groups.length; i++) {
    const rombel = data.groups[i];
    barisRombel.push([rombel.id, rombel.name, periode, i]);

    for (const namaSiswa of rombel.students) {
      const idSiswa = randomUUID();
      const nomorUrut = petaIdSiswa.size + 1;
      const nis = `DEMO-${String(nomorUrut).padStart(5, "0")}`;

      petaIdSiswa.set(namaSiswa, idSiswa);
      barisAkunSiswa.push([idSiswa, namaSiswa, "Siswa"]);
      barisSiswa.push([idSiswa, nis]);
      barisAnggotaRombel.push([rombel.id, idSiswa]);
    }
  }

  await sisipkanBatch(koneksi, "INSERT INTO rombel (id, nama, periode, urutan) VALUES (?, ?, ?, ?)", barisRombel);
  await sisipkanBatch(koneksi, "INSERT INTO akun (id, nama, peran) VALUES (?, ?, ?)", barisAkunSiswa);
  await sisipkanBatch(koneksi, "INSERT INTO siswa (id, nis) VALUES (?, ?)", barisSiswa);
  await sisipkanBatch(koneksi, "INSERT INTO anggota_rombel (rombel_id, siswa_id) VALUES (?, ?)", barisAnggotaRombel);

  // 3. Hubungkan akun wali demo dengan siswa Nadia Utami
  if (!petaIdSiswa.has("Nadia Utami")) {
    throw new Error("Profil siswa untuk wali demo tidak ditemukan.");
  }
  await koneksi.query("INSERT INTO wali_anak (wali_id, siswa_id) VALUES ('wali', ?)", [
    petaIdSiswa.get("Nadia Utami"),
  ]);

  // 4. Masukkan seluruh kelas dan anggota tambahan (lintas rombel / kelas mandiri)
  const barisKelas = [];
  const barisTambahan = [];

  for (let i = 0; i < data.courses.length; i++) {
    const kelas = data.courses[i];
    barisKelas.push([kelas.id, kelas.group || null, kelas.name, periode, kelas.art, Number(kelas.archived), i]);

    for (const namaSiswa of kelas.extra ?? []) {
      barisTambahan.push([kelas.id, petaIdSiswa.get(namaSiswa), "impor"]);
    }
  }

  await sisipkanBatch(
    koneksi,
    "INSERT INTO kelas (id, guru_id, rombel_id, nama, periode, sampul, arsip, urutan) VALUES (?, 'guru', ?, ?, ?, ?, ?, ?)",
    barisKelas,
  );
  await sisipkanBatch(
    koneksi,
    "INSERT INTO anggota_tambahan (kelas_id, siswa_id, metode) VALUES (?, ?, ?)",
    barisTambahan,
  );

  // 5. Masukkan seluruh konten pembelajaran
  const barisKonten = data.works.map((konten, indeks) => [
    konten.id,
    konten.course,
    konten.type,
    konten.title,
    konten.body,
    konten.due ? waktu(konten.due) : null,
    indeks,
  ]);
  await sisipkanBatch(
    koneksi,
    "INSERT INTO konten (id, kelas_id, jenis, judul, isi, tenggat, urutan) VALUES (?, ?, ?, ?, ?, ?, ?)",
    barisKonten,
  );

  // 6. Masukkan jawaban siswa dan nilai (jika sudah dinilai)
  const barisJawaban = [];
  const barisNilai = [];

  for (const jawaban of data.answers) {
    const siswaId = petaIdSiswa.get(jawaban.student);
    barisJawaban.push([jawaban.work, siswaId, jawaban.answer]);

    if (jawaban.grade !== null) {
      barisNilai.push([jawaban.work, siswaId, jawaban.grade, jawaban.note]);
    }
  }

  await sisipkanBatch(koneksi, "INSERT INTO jawaban (konten_id, siswa_id, isi) VALUES (?, ?, ?)", barisJawaban);
  await sisipkanBatch(
    koneksi,
    "INSERT INTO nilai (konten_id, siswa_id, guru_id, skor, catatan) VALUES (?, ?, 'guru', ?, ?)",
    barisNilai,
  );

  // 7. Masukkan riwayat pembayaran dan log aktivitas (dari yang terlama ke terbaru)
  const barisPembayaran = data.payments.map((bayar) => [
    petaIdSiswa.get(bayar.student),
    bayar.title,
    bayar.amount,
    parseTanggalIndonesiaKeSql(bayar.date),
  ]);
  await sisipkanBatch(
    koneksi,
    "INSERT INTO pembayaran (siswa_id, judul, jumlah_rupiah, dibayar) VALUES (?, ?, ?, ?)",
    barisPembayaran,
  );

  const barisAktivitas = [...data.logs]
    .reverse()
    .map((log) => [waktu(log.time), log.role, log.action]);
  await sisipkanBatch(
    koneksi,
    "INSERT INTO aktivitas (waktu, peran, tindakan) VALUES (?, ?, ?)",
    barisAktivitas,
  );
}

// =========================================================================
// Penyimpanan Perubahan Aksi Pengguna (Dipanggil di Dalam Transaksi)
// =========================================================================

/**
 * Menyimpan perubahan hasil validasi change() ke MariaDB dalam transaksi yang sama.
 */
export async function simpan(koneksi, state, petaIdSiswa, form, namaSiswa, jumlahKelasSebelumnya) {
  const kelasDipilih = state.courses.find((item) => item.id === form.course);

  switch (form.action) {
    case "rombel": {
      const rombelBaru = state.groups.at(-1);
      await simpanRombel(koneksi, rombelBaru, state.groups.length - 1);
      break;
    }

    case "siswa": {
      await simpanSiswa(koneksi, form.name.trim(), form.group, petaIdSiswa.size + 1);
      break;
    }

    case "kelas": {
      const jumlahBaru = state.courses.length - jumlahKelasSebelumnya;
      const [barisUrutan] = await koneksi.query("SELECT COALESCE(MIN(urutan), 0) AS awal FROM kelas");
      const urutanAwal = Number(barisUrutan.awal);

      for (let i = 0; i < jumlahBaru; i++) {
        await simpanKelas(koneksi, state.courses[i], urutanAwal - jumlahBaru + i);
      }
      break;
    }

    case "tambah": {
      const siswaId = petaIdSiswa.get(form.name.trim());
      await simpanAnggotaTambahan(koneksi, kelasDipilih.id, siswaId, "guru");
      break;
    }

    case "gabung": {
      const kodeBersih = form.code.trim().replace(/[ -]/g, "").toUpperCase();
      const kelasTujuan = state.courses.find((item) => item.invite?.code === kodeBersih);
      await simpanAnggotaTambahan(koneksi, kelasTujuan.id, petaIdSiswa.get(namaSiswa), "undangan");
      break;
    }

    case "undang": {
      await koneksi.query("DELETE FROM undangan WHERE kelas_id = ?", [kelasDipilih.id]);
      await koneksi.query("INSERT INTO undangan (kelas_id, kode, kedaluwarsa) VALUES (?, ?, ?)", [
        kelasDipilih.id,
        kelasDipilih.invite.code,
        waktu(kelasDipilih.invite.expires),
      ]);
      break;
    }

    case "cabut": {
      await koneksi.query("DELETE FROM undangan WHERE kelas_id = ?", [kelasDipilih.id]);
      break;
    }

    case "arsip": {
      await koneksi.query("UPDATE kelas SET arsip = ? WHERE id = ?", [
        Number(kelasDipilih.archived),
        kelasDipilih.id,
      ]);
      await koneksi.query("DELETE FROM undangan WHERE kelas_id = ?", [kelasDipilih.id]);
      break;
    }

    case "posting": {
      const [barisUrutan] = await koneksi.query("SELECT COALESCE(MIN(urutan), 0) AS awal FROM konten");
      await simpanKonten(koneksi, state.works[0], Number(barisUrutan.awal) - 1);
      break;
    }

    case "jawab": {
      await simpanJawaban(koneksi, state.answers.at(-1), petaIdSiswa.get(namaSiswa));
      break;
    }

    case "nilai": {
      const jawabanTarget = state.answers.find(
        (item) => item.work === form.work && item.student === form.target,
      );
      await simpanNilai(koneksi, jawabanTarget, petaIdSiswa.get(form.target));
      break;
    }

    default:
      throw new Error("Aksi belum memiliki pemetaan MariaDB.");
  }

  // Catat log aktivitas terbaru dan naikkan nomor revisi data
  await simpanAktivitas(koneksi, state.logs[0]);
  await koneksi.query("UPDATE status_aplikasi SET revisi = revisi + 1 WHERE id = 1");
}
