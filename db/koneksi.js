// Satu titik konfigurasi database untuk server, migrasi, dan alat pindah data.
import mariadb from "mariadb";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";
const file = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(file)) loadEnvFile(file);
const env = process.env;
export const database = env.DB_NAME || "siakad_pkl";
if (!/^[A-Za-z][A-Za-z0-9_]{0,46}$/.test(database))
  throw Error("DB_NAME harus berupa huruf, angka, dan garis bawah.");
export const address = { host: env.DB_HOST || "127.0.0.1", port: Number(env.DB_PORT || 3306) };
export const options = {
  ...address,
  database,
  user: env.DB_USER || "siakad_app",
  password: env.DB_PASSWORD_FILE ? readFileSync(env.DB_PASSWORD_FILE, "utf8").trim() : env.DB_PASSWORD,
  charset: "utf8mb4",
  timezone: "+00:00",
  dateStrings: true,
  connectTimeout: 5000,
  initSql: "SET time_zone = '+00:00'",
};
export function poolDB() {
  if (!options.password)
    throw Error("Konfigurasi belum lengkap. Jalankan npm run setup atau isi .env sesuai .env.example.");
  if (options.user === "root") throw Error("Gunakan akun aplikasi khusus, jangan root.");
  return mariadb.createPool({ ...options, connectionLimit: 5, acquireTimeout: 8000, minimumIdle: 0 });
}
export async function transaksi(pool, kerja) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await kerja(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
export function pesan(e) {
  const code = e.cause?.code || e.code;
  const hint = {
    ECONNREFUSED: "Nyalakan MariaDB. Periksa DB_HOST dan DB_PORT.",
    ER_GET_CONNECTION_TIMEOUT: "Periksa layanan MariaDB, port, nama database dan akun di .env.",
    ER_ACCESS_DENIED_ERROR: "Akses ditolak. Periksa akun dan kata sandi MariaDB.",
    ER_DBACCESS_DENIED_ERROR: "Akun tidak memiliki izin pada database ini.",
    ER_BAD_DB_ERROR: "Database belum ada. Buat database atau jalankan npm run setup.",
    ER_DUP_ENTRY: "Data sudah tercatat. Cek nama atau identitas yang sama.",
    EADDRINUSE: "Port web sudah dipakai. Pilih PORT lain.",
  };
  return hint[code] || (code ? "Kesalahan " + code + " saat memproses data." : e.message);
}
