// Satu titik konfigurasi database MariaDB untuk server, migrasi, dan alat pindah data.

import mariadb from "mariadb";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";

// Muat file .env di root proyek secara otomatis jika tersedia
const jalurEnv = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(jalurEnv)) {
  loadEnvFile(jalurEnv);
}

const env = process.env;

// Validasi nama database agar aman saat digunakan dalam kueri DDL
export const database = env.DB_NAME || "siakad_pkl";
if (!/^[A-Za-z][A-Za-z0-9_]{0,46}$/.test(database)) {
  throw new Error("DB_NAME harus berupa huruf, angka, dan garis bawah.");
}

// Alamat host dan port MariaDB
export const address = {
  host: env.DB_HOST || "127.0.0.1",
  port: Number(env.DB_PORT || 3306),
};

// Baca kata sandi dari file rahasia (Docker secret) atau langsung dari variabel lingkungan
const kataSandiDb = env.DB_PASSWORD_FILE
  ? readFileSync(env.DB_PASSWORD_FILE, "utf8").trim()
  : env.DB_PASSWORD;

// Opsi dasar koneksi MariaDB (selalu menggunakan UTF-8 penuh dan zona waktu UTC)
export const options = {
  ...address,
  database,
  user: env.DB_USER || "siakad_app",
  password: kataSandiDb,
  charset: "utf8mb4",
  timezone: "+00:00",
  dateStrings: true,
  connectTimeout: 5000,
  initSql: "SET time_zone = '+00:00'",
};

/**
 * Membuat connection pool MariaDB untuk dipakai bersama di seluruh permintaan server.
 */
export function poolDB() {
  if (!options.password) {
    throw new Error("Konfigurasi belum lengkap. Jalankan npm run setup atau isi .env sesuai .env.example.");
  }

  if (options.user === "root") {
    throw new Error("Gunakan akun aplikasi khusus, jangan root.");
  }

  return mariadb.createPool({
    ...options,
    connectionLimit: 5,
    acquireTimeout: 8000,
    minimumIdle: 0,
  });
}

/**
 * Menjalankan fungsi kerja di dalam satu transaksi database.
 * Jika berhasil, perubahan disimpan (commit); jika terjadi galat, seluruh perubahan dibatalkan (rollback).
 */
export async function transaksi(pool, kerja) {
  const koneksi = await pool.getConnection();

  try {
    await koneksi.beginTransaction();
    const hasil = await kerja(koneksi);
    await koneksi.commit();
    return hasil;
  } catch (err) {
    await koneksi.rollback();
    throw err;
  } finally {
    koneksi.release();
  }
}

// Pemetaan kode galat teknis Node.js / MariaDB ke pesan yang mudah dipahami
const PETUNJUK_GALAT = {
  ECONNREFUSED: "Nyalakan MariaDB. Periksa DB_HOST dan DB_PORT.",
  ER_GET_CONNECTION_TIMEOUT: "Periksa layanan MariaDB, port, nama database dan akun di .env.",
  ER_ACCESS_DENIED_ERROR: "Akses ditolak. Periksa akun dan kata sandi MariaDB.",
  ER_DBACCESS_DENIED_ERROR: "Akun tidak memiliki izin pada database ini.",
  ER_BAD_DB_ERROR: "Database belum ada. Buat database atau jalankan npm run setup.",
  ER_DUP_ENTRY: "Data sudah tercatat. Cek nama atau identitas yang sama.",
  EADDRINUSE: "Port web sudah dipakai. Pilih PORT lain.",
};

/**
 * Menerjemahkan objek Error menjadi pesan yang ringkas dan jelas untuk pengguna.
 */
export function pesan(err) {
  const kode = err.cause?.code || err.code;

  if (kode && PETUNJUK_GALAT[kode]) {
    return PETUNJUK_GALAT[kode];
  }

  if (kode) {
    return `Kesalahan ${kode} saat memproses data.`;
  }

  return err.message;
}
