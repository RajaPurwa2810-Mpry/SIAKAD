// Server pratinjau ringan khusus modul Dashboard Yayasan.
// TIDAK mengimpor server.js, .env, pool MariaDB, migrasi, maupun bootstrap.
// Hanya menyajikan aset yang diizinkan dan endpoint simulasi /api/yayasan/*.

import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buatHandlerYayasan } from "../db/yayasan/handler.js";

const root = new URL("../", import.meta.url);
const asetDiizinkan = new Map([
  ["/", { file: "preview-yayasan.html", tipe: "text/html" }],
  ["/index.html", { file: "preview-yayasan.html", tipe: "text/html" }],
  ["/preview-yayasan.html", { file: "preview-yayasan.html", tipe: "text/html" }],
  ["/style.css", { file: "style.css", tipe: "text/css" }],
  ["/yayasan.css", { file: "yayasan.css", tipe: "text/css" }],
  ["/preview-yayasan.js", { file: "preview-yayasan.js", tipe: "text/javascript" }],
  ["/favicon.svg", { file: "favicon.svg", tipe: "image/svg+xml" }],
]);

export function buatServerPreviewYayasan({ sumber, host = "127.0.0.1", port = 3100 } = {}) {
  const tanganiYayasan = buatHandlerYayasan(sumber);

  return createServer(async (req, res) => {
    const respondJson = (status, value) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(value));
    };

    const reqHost = req.headers.host || "";
    const actualPort = req.socket?.localPort || port;
    const hostSah = [`127.0.0.1:${actualPort}`, `localhost:${actualPort}`, "127.0.0.1", "localhost"];
    if (reqHost && !hostSah.includes(reqHost)) {
      return respondJson(403, { error: "Preview Yayasan hanya diizinkan dari localhost." });
    }

    const pathname = (req.url || "/").split("?")[0];

    if (req.method === "GET" && pathname === "/api/status") {
      return respondJson(200, {
        ok: true,
        mode: "preview-yayasan",
        simulasi: true,
        database: "simulasi-json",
      });
    }

    if (pathname.startsWith("/api/yayasan/")) {
      await tanganiYayasan(req, res);
      return;
    }

    if (req.method !== "GET" || !asetDiizinkan.has(pathname)) {
      return respondJson(404, { error: "Halaman atau berkas tidak ditemukan." });
    }

    const info = asetDiizinkan.get(pathname);
    try {
      const isi = readFileSync(new URL(info.file, root));
      res.writeHead(200, {
        "Content-Type": `${info.tipe}; charset=utf-8`,
        "Cache-Control": "no-store",
      });
      res.end(isi);
    } catch {
      respondJson(500, {
        error: "Bundel pratinjau belum dibuat. Jalankan: npm run build:yayasan",
      });
    }
  });
}

// Jalankan hanya jika dipanggil langsung (bukan saat diimpor oleh tes).
const dipanggilLangsung = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (dipanggilLangsung) {
  const port = Number(process.env.YAYASAN_PORT || 3100);
  const host = "127.0.0.1";
  const server = buatServerPreviewYayasan({ host, port });

  server.on("error", (e) => {
    if (e.code === "EADDRINUSE") {
      console.error(
        `Port ${port} sudah dipakai aplikasi lain.\n` +
          `Solusi: hentikan aplikasi di port ${port}, atau jalankan di port lain:\n` +
          `  PowerShell : $env:YAYASAN_PORT=3105; npm.cmd run preview:yayasan\n` +
          `  CMD        : set YAYASAN_PORT=3105 && npm run preview:yayasan`,
      );
    } else {
      console.error("Gagal menjalankan preview Yayasan:", e.message);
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

  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.once(signal, () => server.close(() => process.exit(0)));
  }
}
