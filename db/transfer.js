import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { transaksi, database } from "./koneksi.js";
import { isiAwal } from "./penulisan.js";
import { seed } from "../src/sekolah.js";

const tables = [
  "akun",
  "siswa",
  "wali_anak",
  "rombel",
  "anggota_rombel",
  "kelas",
  "anggota_tambahan",
  "konten",
  "jawaban",
  "nilai",
  "pembayaran",
  "aktivitas",
];
const format = "siakad-mariadb/1";
async function columns(c, name) {
  const rows = await c.query("SHOW COLUMNS FROM `" + name + "`");
  return rows.filter((x) => !x.Extra.includes("GENERATED")).map((x) => x.Field);
}
export async function backup(pool) {
  const result = await transaksi(pool, async (c) => {
    const [status] = await c.query("SELECT revisi FROM status_aplikasi WHERE id=1");
    if (!status) throw Error("Database belum diisi.");
    const data = {};
    for (const name of tables) {
      const fields = await columns(c, name);
      data[name] = await c.query(
        "SELECT " + fields.map((k) => "`" + k + "`").join(",") + " FROM `" + name + "`",
      );
    }
    return { format, revision: status.revisi, time: new Date().toISOString(), data };
  });
  mkdirSync("transfer", { recursive: true });
  const file = resolve("transfer", "siakad-" + result.time.replace(/[:.]/g, "-") + ".backup.json");
  writeFileSync(file, JSON.stringify(result, null, 2), { flag: "wx", mode: 0o600 });
  console.log("Cadangan untuk revisi " + result.revision + ": " + file);
  return file;
}
async function restore(c, path) {
  const file = JSON.parse(readFileSync(path, "utf8"));
  if (file.format !== format || !Number.isSafeInteger(file.revision) || file.revision < 0)
    throw Error("Format cadangan tidak cocok.");
  for (const name of tables) {
    const fields = await columns(c, name);
    const rows = file.data?.[name];
    if (!Array.isArray(rows)) throw Error("Tabel tidak ditemukan: " + name);
    const insert =
      "INSERT INTO `" +
      name +
      "` (" +
      fields.map((k) => "`" + k + "`").join(",") +
      ") VALUES (" +
      fields.map(() => "?").join(",") +
      ")";
    for (const row of rows) {
      const values = fields.map((k) => row[k]);
      if (values.some((v) => v !== null && !["string", "number"].includes(typeof v)))
        throw Error("Kolom tidak lengkap pada " + name);
      await c.query(insert, values);
    }
  }
  if (
    (
      await c.query(
        "SELECT id FROM akun WHERE (id='guru' AND peran='Guru') OR (id='wali' AND peran='Orang tua')",
      )
    ).length !== 2 ||
    !file.data.wali_anak.some((row) => row.wali_id === "wali")
  )
    throw Error("Profil demo belum lengkap.");
  return file.revision;
}
async function legacy(c, path) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const row = db.prepare("SELECT data FROM simulasi WHERE id=1").get();
    if (!row) throw Error("Database v0.2 belum menyimpan perubahan. Gunakan data contoh.");
    const old = JSON.parse(row.data);
    await isiAwal(c, old.s);
    return old.revision;
  } finally {
    db.close();
  }
}
export async function bootstrap(pool, mode = "auto", file) {
  const connection = await pool.getConnection();
  const lock = "data:" + database;
  try {
    if (!(await connection.query("SELECT GET_LOCK(?,30) AS ok", [lock]))[0].ok)
      throw Error("Database sedang disiapkan.");
    return await transaksi(pool, async (c) => {
      const status = await c.query("SELECT revisi FROM status_aplikasi WHERE id=1");
      if (status.length) {
        if (mode !== "auto")
          throw Error("Tujuan sudah berisi data. Gunakan database baru agar data lama tetap utuh.");
        console.log("Data lama dipertahankan. Revisi:", status[0].revisi);
        return;
      }
      for (const name of [...tables, "undangan"]) {
        if ((await c.query("SELECT 1 FROM `" + name + "` LIMIT 1")).length)
          throw Error("Tabel " + name + " tidak kosong. Inisialisasi dibatalkan.");
      }
      if (mode === "auto") {
        const json = "transfer/masuk.json",
          sqlite = "transfer/demo.sqlite";
        if (existsSync(json) && existsSync(sqlite))
          throw Error("Pilih satu: transfer/masuk.json atau transfer/demo.sqlite.");
        if (existsSync(json)) {
          mode = "restore";
          file = json;
        } else if (existsSync(sqlite)) {
          mode = "import";
          file = sqlite;
        } else if (existsSync("data/demo.sqlite"))
          throw Error(
            "Data v0.2 ditemukan. Salin ke transfer/demo.sqlite sebelum memulai, atau gunakan folder baru.",
          );
        else mode = "contoh";
      }
      let revision = 0;
      if (mode === "restore") revision = await restore(c, file);
      else if (mode === "import") revision = await legacy(c, file);
      else if (mode === "contoh") await isiAwal(c, seed());
      else throw Error("Mode inisialisasi tidak dikenal.");
      await c.query("INSERT INTO status_aplikasi(id,revisi,sumber) VALUES (1,?,?)", [revision, mode]);
      console.log("Sumber data awal:", mode);
    });
  } finally {
    try {
      await connection.query("SELECT RELEASE_LOCK(?)", [lock]);
    } finally {
      connection.release();
    }
  }
}
