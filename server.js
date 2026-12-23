// Server pengembangan lokal SIAKAD. Jangan gunakan untuk melayani data sekolah asli.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { poolDB, pesan } from "./db/koneksi.js";
import { migrasi } from "./db/migrasi.js";
import { bootstrap } from "./db/transfer.js";
import { handle } from "./db/layanan.js";
import { buatHandlerYayasan } from "./db/yayasan/handler.js";
import { buatSumberMariaDb } from "./db/yayasan/sumber-mariadb.js";

// =========================================================================
// Konfigurasi Server dan Daftar Aset Statis yang Diizinkan
// =========================================================================

const DIREKTORI_UTAMA = new URL("./", import.meta.url);
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.SIAKAD_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1";
const BATAS_UKURAN_BODY = 64_000; // Maksimal ~64 KB per permintaan JSON

const ASET_STATIS = new Map([
  ["/index.html", "text/html"],
  ["/style.css", "text/css"],
  ["/yayasan.css", "text/css"],
  ["/aplikasi.js", "text/javascript"],
  ["/favicon.svg", "image/svg+xml"],
]);

if (process.env.SIAKAD_MODE && process.env.SIAKAD_MODE !== "demo") {
  throw new Error("Login sekolah belum dipasang.");
}

// =========================================================================
// Inisialisasi Koneksi Database, Migrasi Skema, dan Data Awal
// =========================================================================

let pool;

try {
  pool = poolDB();
  const versiDb = await migrasi(pool);
  console.log("Mesin database:", versiDb);
  await bootstrap(pool);
} catch (err) {
  console.error(pesan(err));
  await pool?.end();
  process.exit(1);
}

// Hubungkan modul Dashboard Yayasan langsung ke pool MariaDB yang sama dengan peran Guru & lainnya
const tanganiYayasan = buatHandlerYayasan(buatSumberMariaDb(pool));

// =========================================================================
// Fungsi Pembantu HTTP
// =========================================================================

/**
 * Mengirim respons JSON standar dengan header no-store agar data tidak di-cache browser.
 */
function kirimJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

/**
 * Memastikan permintaan hanya berasal dari host lokal (localhost / 127.0.0.1).
 */
function adalahHostLokal(hostHeader) {
  const daftarHostSah = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
  return daftarHostSah.includes(hostHeader);
}

/**
 * Membaca body permintaan HTTP sebagai teks UTF-8 dengan batas ukuran aman.
 * Mengembalikan null jika ukuran melebihi batas.
 */
async function bacaBodyPermintaan(req) {
  let isiBody = "";
  req.setEncoding("utf8");

  for await (const potongan of req) {
    isiBody += potongan;
    if (isiBody.length > BATAS_UKURAN_BODY) {
      return null;
    }
  }

  return isiBody;
}

/**
 * Menentukan kode status HTTP dan pesan kesalahan yang ramah pengguna untuk endpoint /api/sekolah.
 */
function petakanGalatApi(err) {
  let status = 400;
  if (err.message.includes("tab lain")) {
    status = 409;
  } else if (err.code) {
    status = 503;
  }

  let pesanGalat;
  if (err instanceof SyntaxError) {
    pesanGalat = "Format data tidak valid.";
  } else if (err instanceof TypeError) {
    pesanGalat = "Periksa isian formulir.";
  } else {
    pesanGalat = pesan(err);
  }

  return { status, error: pesanGalat };
}

/**
 * Melayani file statis secara asinkron agar tidak memblokir event loop Node.js.
 */
async function layaniAsetStatis(res, jalurAset) {
  try {
    const lokasiBerkas = new URL(jalurAset.slice(1), DIREKTORI_UTAMA);
    const isiBerkas = await readFile(lokasiBerkas);
    const tipeKonten = `${ASET_STATIS.get(jalurAset)}; charset=utf-8`;

    res.writeHead(200, {
      "Content-Type": tipeKonten,
      "Cache-Control": "no-store",
    });
    res.end(isiBerkas);
  } catch {
    kirimJson(res, 500, { error: "Jalankan npm ci lalu npm run build." });
  }
}

// =========================================================================
// Router Utama HTTP Server
// =========================================================================

const server = createServer(async (req, res) => {
  const jalur = req.url.split("?")[0];

  // 1. Validasi akses hanya dari localhost
/*  if (!adalahHostLokal(req.headers.host)) {
    return kirimJson(res, 403, { error: "Hanya untuk localhost." });
  }*/

  // 2. Endpoint pemeriksaan kesehatan server & koneksi MariaDB
  if (req.method === "GET" && jalur === "/api/status") {
    try {
      await pool.query("SELECT revisi FROM status_aplikasi WHERE id = 1");
      return kirimJson(res, 200, { ok: true, version: "0.3.0", database: "MariaDB" });
    } catch {
      return kirimJson(res, 503, { error: "MariaDB tidak terjangkau." });
    }
  }

  // 3. Endpoint modul Dashboard Yayasan (terintegrasi langsung dengan MariaDB)
  if (jalur.startsWith("/api/yayasan/")) {
    await tanganiYayasan(req, res);
    return;
  }

  // 4. Endpoint utama baca/tulis data sekolah
  if (req.method === "POST" && jalur === "/api/sekolah") {
    const asalPermintaan = req.headers.origin;
    if (asalPermintaan && asalPermintaan !== `http://${req.headers.host}`) {
      return kirimJson(res, 403, { error: "Asal permintaan tidak cocok." });
    }

    const tipeKonten = req.headers["content-type"] || "";
    if (!tipeKonten.startsWith("application/json")) {
      return kirimJson(res, 415, { error: "Gunakan JSON." });
    }

    try {
      const isiBody = await bacaBodyPermintaan(req);
      if (isiBody === null) {
        return kirimJson(res, 413, { error: "Permintaan terlalu besar." });
      }

      const input = JSON.parse(isiBody);
      const hasil = await handle(pool, input);
      return kirimJson(res, 200, hasil);
    } catch (err) {
      const { status, error } = petakanGalatApi(err);
      return kirimJson(res, status, { error });
    }
  }

  // 5. Penyajian halaman HTML, CSS, JS, dan ikon aplikasi
  const jalurAset = jalur === "/" ? "/index.html" : jalur;
  if (req.method !== "GET" || !ASET_STATIS.has(jalurAset)) {
    return kirimJson(res, 404, { error: "Halaman tidak ditemukan." });
  }

  await layaniAsetStatis(res, jalurAset);
});

// =========================================================================
// Penanganan Error Server dan Penutupan Aman (Graceful Shutdown)
// =========================================================================

server.on("error", async (err) => {
  console.error(pesan(err));
  await pool.end();
  process.exitCode = 1;
});

server.listen(PORT, () => {
  console.log(`Buka http://127.0.0.1:${PORT} · Hentikan dengan Ctrl+C.`);
});

for (const sinyal of ["SIGTERM", "SIGINT"]) {
  process.once(sinyal, () => {
    server.close(async () => {
      await pool.end();
    });
  });
}
