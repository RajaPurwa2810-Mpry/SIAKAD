import { types, groupOf, members } from "./sekolah.js";
export function check(ok, message = "Tindakan ini tidak tersedia untuk akun tersebut.") {
  if (!ok) throw new Error(message);
}
function field(v, max = 80) {
  check(typeof v === "string" && v.trim() && v.trim().length <= max, "Lengkapi isian dengan benar.");
  return v.trim();
}
export function change(s, role, student, form) {
  const id = () => crypto.randomUUID();
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const course = s.courses.find((c) => c.id === form.course);
  const work = s.works.find((w) => w.id === form.work && w.course === course?.id);
  const now = new Date().toISOString();
  let log = "";
  switch (form.action) {
    case "rombel": {
      check(role === "Operator");
      const name = field(form.name, 35);
      check(!s.groups.some((g) => same(g.name, name)), "Rombel sudah ada.");
      s.groups.push({ id: id(), name, students: [] });
      log = "Membuat rombel " + name;
      break;
    }
    case "siswa": {
      check(role === "Operator");
      const group = groupOf(s, form.group);
      check(group);
      const name = field(form.name, 50);
      check(
        !s.groups.some((g) => g.students.some((n) => same(n, name))),
        "Nama demo sudah ada. Tambahkan pembeda pada nama.",
      );
      group.students.push(name);
      log = "Menambah siswa di " + group.name;
      break;
    }
    case "kelas": {
      check(role === "Guru");
      const name = field(form.name, 60);
      if (form.mode === "mandiri") {
        check(
          !s.courses.some((c) => !c.group && !c.archived && same(c.name, name)),
          "Kelas mandiri dengan nama ini sudah aktif.",
        );
        s.courses.unshift({ id: id(), name, group: "", archived: false, art: s.courses.length % 6 });
        log = "Membuat kelas mandiri " + name;
        break;
      }
      check(
        Array.isArray(form.groups) && form.groups.length > 0 && form.groups.length <= s.groups.length,
        "Pilih minimal satu rombel.",
      );
      const groups = [...new Set(form.groups)].map((g) => groupOf(s, g));
      check(groups.every(Boolean));
      const dup = groups.find((g) =>
        s.courses.some((c) => c.group === g.id && same(c.name, name) && !c.archived),
      );
      check(!dup, "Kelas aktif sudah ada di " + dup?.name + ". Batalkan pilihan rombel tersebut.");
      s.courses.unshift(
        ...groups.map((g) => ({ name, id: id(), group: g.id, archived: false, art: s.courses.length % 6 })),
      );
      log = "Membuat kelas " + name + " untuk " + groups.map((g) => g.name).join(", ");
      break;
    }
    case "tambah": {
      check(role === "Guru" && course && !course.archived);
      const name = field(form.name, 50);
      check(
        s.groups.some((g) => g.students.includes(name)),
        "Siswa belum terdaftar di sekolah.",
      );
      check(!members(s, course).includes(name), "Siswa sudah menjadi anggota.");
      (course.extra ??= []).push(name);
      log = "Menambahkan " + name + " ke " + course.name;
      break;
    }
    case "undang": {
      check(role === "Guru" && course && !course.archived);
      const minutes = Number(form.minutes);
      check([1, 5, 10, 15, 30, 60].includes(minutes), "Pilih durasi yang tersedia.");
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let code = "";
      do {
        code = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => alphabet[n % 32]).join("");
      } while (s.courses.some((c) => c.invite?.code === code));
      course.invite = { code, expires: Date.now() + minutes * 60000 };
      log = "Mengaktifkan undangan " + course.name + " selama " + minutes + " menit";
      break;
    }
    case "cabut": {
      check(role === "Guru" && course && !course.archived && course.invite);
      delete course.invite;
      log = "Menutup undangan " + course.name;
      break;
    }
    case "gabung": {
      check(role === "Siswa" && s.groups.some((g) => g.students.includes(student)));
      const code = field(form.code, 24).replace(/[ -]/g, "").toUpperCase();
      const room = s.courses.find((c) => !c.archived && c.invite?.code === code);
      check(
        room?.invite && room.invite.expires > Date.now(),
        "Kode tidak valid atau sudah kedaluwarsa. Minta kode baru kepada guru.",
      );
      check(!members(s, room).includes(student), "Kamu sudah menjadi anggota kelas ini.");
      (room.extra ??= []).push(student);
      log = student + " bergabung ke " + room.name;
      break;
    }
    case "arsip": {
      check(role === "Guru" && course);
      check(
        !course.archived ||
          !s.courses.some((c) => !c.archived && c.group === course.group && same(c.name, course.name)),
        "Kelas dengan nama dan rombel ini sudah aktif.",
      );
      course.archived = !course.archived;
      delete course.invite;
      log = (course.archived ? "Mengarsipkan " : "Memulihkan ") + course.name;
      break;
    }
    case "posting": {
      check(role === "Guru" && course && !course.archived && types.includes(form.type));
      const title = field(form.title);
      const body = field(form.body, 5000);
      const due = ["Tugas", "Ujian"].includes(form.type) && form.due ? field(form.due) : "";
      check(!due || Date.parse(due) > Date.now(), "Pilih batas waktu yang akan datang.");
      s.works.unshift({ id: id(), course: course.id, type: form.type, title, body, due });
      log = "Menerbitkan " + form.type.toLowerCase() + " di " + course.name;
      break;
    }
    case "jawab": {
      check(role === "Siswa" && course && !course.archived && members(s, course).includes(student));
      check(work && ["Tugas", "Ujian"].includes(work.type));
      check(!work.due || Date.parse(work.due) > Date.now(), "Batas waktu sudah lewat.");
      check(!s.answers.some((a) => a.work === work.id && a.student === student), "Jawaban sudah dikirim.");
      s.answers.push({ work: work.id, student, answer: field(form.answer, 5000), grade: null, note: "" });
      log = "Mengirim jawaban untuk " + work.title;
      break;
    }
    case "nilai": {
      check(role === "Guru" && work && course && !course.archived);
      const a = s.answers.find((a) => a.work === work.id && a.student === form.target);
      check(
        a && /^\d{1,3}$/.test(field(form.grade, 3)) && Number(form.grade) <= 100,
        "Masukkan nilai bulat 0 sampai 100.",
      );
      const note = form.note?.trim() ? field(form.note, 500) : "";
      log = (a.grade === null ? "Memberi" : "Mengubah") + " nilai untuk " + work.title;
      a.grade = Number(form.grade);
      a.note = note;
      break;
    }
    default:
      throw new Error("Aksi tidak dikenal.");
  }
  s.logs.unshift({ time: now, role, action: log });
  return log;
}
