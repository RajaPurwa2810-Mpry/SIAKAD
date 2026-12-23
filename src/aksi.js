// Logika aturan bisnis dan validasi setiap aksi perubahan data SIAKAD.
// Digunakan oleh server (sebelum disimpan ke MariaDB) dan oleh pengujian unit otomatis.

import { types, groupOf, members } from "./sekolah.js";

const DURASI_UNDANGAN_MENIT = [1, 5, 10, 15, 30, 60];
const ALFABET_KODE_UNDANGAN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 karakter tanpa huruf/angka mirip (I, O, 0, 1)

/**
 * Memastikan syarat terpenuhi. Jika tidak, melempar Error dengan pesan yang jelas.
 */
export function check(kondisi, pesan = "Tindakan ini tidak tersedia untuk akun tersebut.") {
  if (!kondisi) {
    throw new Error(pesan);
  }
}

/**
 * Memvalidasi isian teks agar tidak kosong dan tidak melebihi batas panjang karakter.
 */
function validasiTeks(nilai, panjangMaks = 80) {
  const teksBersih = typeof nilai === "string" ? nilai.trim() : "";
  check(teksBersih.length > 0 && teksBersih.length <= panjangMaks, "Lengkapi isian dengan benar.");
  return teksBersih;
}

/**
 * Membandingkan dua string tanpa membedakan huruf besar/kecil.
 */
function samaTanpaKapital(teksA, teksB) {
  return teksA.toLowerCase() === teksB.toLowerCase();
}

/**
 * Menghasilkan kode undangan acak sepanjang 8 karakter yang belum dipakai kelas lain.
 */
function buatKodeUndanganUnik(daftarKelas) {
  let kode = "";

  do {
    const byteAcak = crypto.getRandomValues(new Uint8Array(8));
    kode = Array.from(byteAcak, (angka) => ALFABET_KODE_UNDANGAN[angka % 32]).join("");
  } while (daftarKelas.some((kelas) => kelas.invite?.code === kode));

  return kode;
}

/**
 * Menjalankan satu aksi perubahan pada objek state `s` sesuai peran pengguna dan data form.
 * Jika valid, mencatat entri baru di `s.logs` dan mengembalikan pesan ringkas untuk ditampilkan ke pengguna.
 */
export function change(s, role, student, form) {
  const buatIdBaru = () => crypto.randomUUID();
  const kelas = s.courses.find((item) => item.id === form.course);
  const konten = s.works.find((item) => item.id === form.work && item.course === kelas?.id);
  const waktuSekarang = new Date().toISOString();

  let catatanLog = "";

  switch (form.action) {
    // 1. Operator membuat rombel baru
    case "rombel": {
      check(role === "Operator");
      const namaRombel = validasiTeks(form.name, 35);
      const sudahAda = s.groups.some((rombel) => samaTanpaKapital(rombel.name, namaRombel));
      check(!sudahAda, "Rombel sudah ada.");

      s.groups.push({ id: buatIdBaru(), name: namaRombel, students: [] });
      catatanLog = `Membuat rombel ${namaRombel}`;
      break;
    }

    // 2. Operator menambahkan siswa baru ke dalam suatu rombel
    case "siswa": {
      check(role === "Operator");
      const rombel = groupOf(s, form.group);
      check(rombel);

      const namaSiswa = validasiTeks(form.name, 50);
      const namaSudahDipakai = s.groups.some((grup) =>
        grup.students.some((nama) => samaTanpaKapital(nama, namaSiswa)),
      );
      check(!namaSudahDipakai, "Nama demo sudah ada. Tambahkan pembeda pada nama.");

      rombel.students.push(namaSiswa);
      catatanLog = `Menambah siswa di ${rombel.name}`;
      break;
    }

    // 3. Guru membuat kelas mandiri atau membuat kelas sekaligus untuk beberapa rombel
    case "kelas": {
      check(role === "Guru");
      const namaKelas = validasiTeks(form.name, 60);

      if (form.mode === "mandiri") {
        const duplikatMandiri = s.courses.some(
          (item) => !item.group && !item.archived && samaTanpaKapital(item.name, namaKelas),
        );
        check(!duplikatMandiri, "Kelas mandiri dengan nama ini sudah aktif.");

        s.courses.unshift({
          id: buatIdBaru(),
          name: namaKelas,
          group: "",
          archived: false,
          art: s.courses.length % 6,
        });
        catatanLog = `Membuat kelas mandiri ${namaKelas}`;
        break;
      }

      const jumlahDipilihValid =
        Array.isArray(form.groups) &&
        form.groups.length > 0 &&
        form.groups.length <= s.groups.length;
      check(jumlahDipilihValid, "Pilih minimal satu rombel.");

      const daftarRombelDipilih = [...new Set(form.groups)].map((groupId) => groupOf(s, groupId));
      check(daftarRombelDipilih.every(Boolean));

      const rombelDuplikat = daftarRombelDipilih.find((rombel) =>
        s.courses.some(
          (item) =>
            item.group === rombel.id &&
            samaTanpaKapital(item.name, namaKelas) &&
            !item.archived,
        ),
      );
      check(
        !rombelDuplikat,
        `Kelas aktif sudah ada di ${rombelDuplikat?.name}. Batalkan pilihan rombel tersebut.`,
      );

      const kelasBaruList = daftarRombelDipilih.map((rombel) => ({
        id: buatIdBaru(),
        name: namaKelas,
        group: rombel.id,
        archived: false,
        art: s.courses.length % 6,
      }));
      s.courses.unshift(...kelasBaruList);

      const daftarNamaRombel = daftarRombelDipilih.map((rombel) => rombel.name).join(", ");
      catatanLog = `Membuat kelas ${namaKelas} untuk ${daftarNamaRombel}`;
      break;
    }

    // 4. Guru menambahkan siswa lintas rombel secara manual ke kelas aktif
    case "tambah": {
      check(role === "Guru" && kelas && !kelas.archived);
      const namaSiswa = validasiTeks(form.name, 50);
      const terdaftarDiSekolah = s.groups.some((rombel) => rombel.students.includes(namaSiswa));
      check(terdaftarDiSekolah, "Siswa belum terdaftar di sekolah.");
      check(!members(s, kelas).includes(namaSiswa), "Siswa sudah menjadi anggota.");

      if (!kelas.extra) kelas.extra = [];
      kelas.extra.push(namaSiswa);
      catatanLog = `Menambahkan ${namaSiswa} ke ${kelas.name}`;
      break;
    }

    // 5. Guru mengaktifkan kode undangan sementara untuk kelas
    case "undang": {
      check(role === "Guru" && kelas && !kelas.archived);
      const durasiMenit = Number(form.minutes);
      check(DURASI_UNDANGAN_MENIT.includes(durasiMenit), "Pilih durasi yang tersedia.");

      const kodeBaru = buatKodeUndanganUnik(s.courses);
      kelas.invite = {
        code: kodeBaru,
        expires: Date.now() + durasiMenit * 60_000,
      };
      catatanLog = `Mengaktifkan undangan ${kelas.name} selama ${durasiMenit} menit`;
      break;
    }

    // 6. Guru menutup kode undangan kelas yang sedang aktif
    case "cabut": {
      check(role === "Guru" && kelas && !kelas.archived && kelas.invite);
      delete kelas.invite;
      catatanLog = `Menutup undangan ${kelas.name}`;
      break;
    }

    // 7. Siswa bergabung ke kelas menggunakan kode undangan / hasil pindai QR
    case "gabung": {
      const siswaTerdaftar = s.groups.some((rombel) => rombel.students.includes(student));
      check(role === "Siswa" && siswaTerdaftar);

      const kodeBersih = validasiTeks(form.code, 24).replace(/[ -]/g, "").toUpperCase();
      const kelasTujuan = s.courses.find(
        (item) => !item.archived && item.invite?.code === kodeBersih,
      );

      check(
        kelasTujuan?.invite && kelasTujuan.invite.expires > Date.now(),
        "Kode tidak valid atau sudah kedaluwarsa. Minta kode baru kepada guru.",
      );
      check(!members(s, kelasTujuan).includes(student), "Kamu sudah menjadi anggota kelas ini.");

      if (!kelasTujuan.extra) kelasTujuan.extra = [];
      kelasTujuan.extra.push(student);
      catatanLog = `${student} bergabung ke ${kelasTujuan.name}`;
      break;
    }

    // 8. Guru mengarsipkan atau memulihkan kelas (pengarsipan otomatis membatalkan kode undangan)
    case "arsip": {
      check(role === "Guru" && kelas);

      if (kelas.archived) {
        const adaKelasAktifSama = s.courses.some(
          (item) =>
            !item.archived &&
            item.group === kelas.group &&
            samaTanpaKapital(item.name, kelas.name),
        );
        check(!adaKelasAktifSama, "Kelas dengan nama dan rombel ini sudah aktif.");
      }

      kelas.archived = !kelas.archived;
      delete kelas.invite;
      catatanLog = `${kelas.archived ? "Mengarsipkan" : "Memulihkan"} ${kelas.name}`;
      break;
    }

    // 9. Guru menerbitkan materi, kisi-kisi, tugas, atau ujian baru
    case "posting": {
      check(role === "Guru" && kelas && !kelas.archived && types.includes(form.type));
      const judul = validasiTeks(form.title);
      const isi = validasiTeks(form.body, 5000);
      const adalahTugasAtauUjian = ["Tugas", "Ujian"].includes(form.type);
      const tenggat = adalahTugasAtauUjian && form.due ? validasiTeks(form.due) : "";

      check(!tenggat || Date.parse(tenggat) > Date.now(), "Pilih batas waktu yang akan datang.");

      s.works.unshift({
        id: buatIdBaru(),
        course: kelas.id,
        type: form.type,
        title: judul,
        body: isi,
        due: tenggat,
      });
      catatanLog = `Menerbitkan ${form.type.toLowerCase()} di ${kelas.name}`;
      break;
    }

    // 10. Siswa mengirim satu kali jawaban untuk tugas atau ujian
    case "jawab": {
      check(role === "Siswa" && kelas && !kelas.archived && members(s, kelas).includes(student));
      check(konten && ["Tugas", "Ujian"].includes(konten.type));
      check(!konten.due || Date.parse(konten.due) > Date.now(), "Batas waktu sudah lewat.");

      const sudahPernahKirim = s.answers.some(
        (item) => item.work === konten.id && item.student === student,
      );
      check(!sudahPernahKirim, "Jawaban sudah dikirim.");

      s.answers.push({
        work: konten.id,
        student,
        answer: validasiTeks(form.answer, 5000),
        grade: null,
        note: "",
      });
      catatanLog = `Mengirim jawaban untuk ${konten.title}`;
      break;
    }

    // 11. Guru memberi atau mengubah nilai (0-100) serta catatan pada jawaban siswa
    case "nilai": {
      check(role === "Guru" && konten && kelas && !kelas.archived);
      const jawabanSiswa = s.answers.find(
        (item) => item.work === konten.id && item.student === form.target,
      );

      const nilaiTeks = jawabanSiswa ? validasiTeks(form.grade, 3) : "";
      const nilaiValid = Boolean(jawabanSiswa) && /^\d{1,3}$/.test(nilaiTeks) && Number(nilaiTeks) <= 100;
      check(nilaiValid, "Masukkan nilai bulat 0 sampai 100.");

      const catatan = form.note?.trim() ? validasiTeks(form.note, 500) : "";
      const kataKerja = jawabanSiswa.grade === null ? "Memberi" : "Mengubah";

      jawabanSiswa.grade = Number(nilaiTeks);
      jawabanSiswa.note = catatan;
      catatanLog = `${kataKerja} nilai untuk ${konten.title}`;
      break;
    }

    default:
      throw new Error("Aksi tidak dikenal.");
  }

  s.logs.unshift({ time: waktuSekarang, role, action: catatanLog });
  return catatanLog;
}
