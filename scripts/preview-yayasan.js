// Server pratinjau ringan khusus modul Dashboard Yayasan.
// TIDAK mengimpor server.js, .env, pool MariaDB, migrasi, maupun bootstrap.
// Hanya menyajikan aset yang diizinkan dan endpoint simulasi /api/yayasan/*.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buatHandlerYayasan } from "../db/yayasan/handler.js";

const DIREKTORI_UTAMA = new URL("../", import.meta.url);

// Daftar putih aset statis agar file sensitif di repo tidak pernah dapat diakses dari browser
const ASET_DIIZINKAN = new Map([
  ["/", { file: "preview-yayasan.html", tipe: "text/html" }],
  ["/index.html", { file: "preview-yayasan.html", tipe: "text/html" }],
  ["/preview-yayasan.html", { file: "preview-yayasan.html", tipe: "text/html" }],
  ["/style.css", { file: "style.css", tipe: "text/css" }],
  ["/yayasan.css", { file: "yayasan.css", tipe: "text/css" }],
  ["/preview-yayasan.js", { file: "preview-yayasan.js", tipe: "text/javascript" }],
  ["/favicon.svg", { file: "favicon.svg", tipe: "image/svg+xml" }],
]);

/**
 * Mengirim respons JSON standar dengan header no-store.
 */
function kirimJson(res, status, nilai) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(nilai));
}

/**
 * Membuat instance HTTP server pratinjau Dashboard Yayasan (juga dipakai oleh pengujian otomatis).
 */
export function buatServerPreviewYayasan({ sumber, host = "127.0.0.1", port = 3100 } = {}) {
  const tanganiYayasan = buatHandlerYayasan(sumber);

  return createServer(async (req, res) => {
    const hostPermintaan = req.headers.host || "";
    const portAktif = req.socket?.localPort || port;
    const daftarHostSah = [
      `127.0.0.1:${portAktif}`,
      `localhost:${portAktif}`,
      "127.0.0.1",
      "localhost",
    ];

    if (hostPermintaan && !daftarHostSah.includes(hostPermintaan)) {
      return kirimJson(res, 403, { error: "Preview Yayasan hanya diizinkan dari localhost." });
    }

    const pathname = (req.url || "/").split("?")[0];

    // Endpoint status kesehatan pratinjau
    if (req.method === "GET" && pathname === "/api/status") {
      return kirimJson(res, 200, {
        ok: true,
        mode: "preview-yayasan",
        simulasi: true,
        database: "simulasi-json",
      });
    }

    // Endpoint API simulasi Yayasan
    if (pathname.startsWith("/api/yayasan/")) {
      await tanganiYayasan(req, res);
      return;
    }

    // Penyajian aset statis yang diizinkan
    if (req.method !== "GET" || !ASET_DIIZINKAN.has(pathname)) {
      return kirimJson(res, 404, { error: "Halaman atau berkas tidak ditemukan." });
    }

    const infoAset = ASET_DIIZINKAN.get(pathname);
    try {
      const isiBerkas = await readFile(new URL(infoAset.file, DIREKTORI_UTAMA));
      res.writeHead(200, {
        "Content-Type": `${infoAset.tipe}; charset=utf-8`,
        "Cache-Control": "no-store",
      });
      res.end(isiBerkas);
    } catch {
      kirimJson(res, 500, {
        error: "Bundel pratinjau belum dibuat. Jalankan: npm run build:yayasan",
      });
    }
  });
}

// Jalankan server hanya jika berkas ini dieksekusi langsung (bukan saat diimpor oleh file uji)
const dipanggilLangsung = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (dipanggilLangsung) {
  const port = Number(process.env.YAYASAN_PORT || 3100);
  const host = "127.0.0.1";
  const server = buatServerPreviewYayasan({ host, port });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `Port ${port} sudah dipakai aplikasi lain.\n` +
          `Solusi: hentikan aplikasi di port ${port}, atau jalankan di port lain:\n` +
          `  PowerShell : $env:YAYASAN_PORT=3105; npm.cmd run preview:yayasan\n` +
          `  CMD        : set YAYASAN_PORT=3105 && npm run preview:yayasan`,
      );
    } else {
      console.error("Gagal menjalankan preview Yayasan:", err.message);
    }
    process.exit(1);
  });

  server.listen(port, host, () => {
    console.log("==========================================================");
    console.log("  SIAKAD — Preview Dashboard Yayasan (DATA SIMULASI)");
    console.log(`  Buka di browser : http://127.0.0.1:${port}`);
    console.log("  Tanpa MariaDB / XAMPP / Docker · Tekan Ctrl+C untuk berhenti");
    console.log("==========================================================");
  });

  for (const sinyal of ["SIGTERM", "SIGINT"]) {
    process.once(sinyal, () => server.close(() => process.exit(0)));
  }
}
