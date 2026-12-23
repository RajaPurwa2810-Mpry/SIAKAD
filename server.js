// Server pengembangan lokal. Jangan gunakan untuk melayani data sekolah asli.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { poolDB, pesan } from "./db/koneksi.js";
import { migrasi } from "./db/migrasi.js";
import { bootstrap } from "./db/transfer.js";
import { handle } from "./db/layanan.js";
import { buatHandlerYayasan } from "./db/yayasan/handler.js";
const tanganiYayasan = buatHandlerYayasan();
const root = new URL("./", import.meta.url);
const port = Number(process.env.PORT || 3000);
const host = process.env.SIAKAD_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1";
if (process.env.SIAKAD_MODE && process.env.SIAKAD_MODE !== "demo")
  throw Error("Login sekolah belum dipasang.");
let db;
try {
  db = poolDB();
  console.log("Mesin database:", await migrasi(db));
  await bootstrap(db);
} catch (e) {
  console.error(pesan(e));
  await db?.end();
  process.exit(1);
}
const files = new Map([
  ["/index.html", "text/html"],
  ["/style.css", "text/css"],
  ["/yayasan.css", "text/css"],
  ["/aplikasi.js", "text/javascript"],
  ["/favicon.svg", "image/svg+xml"],
]);
const server = createServer(async (req, res) => {
  const respond = (status, value) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify(value));
  };
  const path = req.url.split("?")[0];
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host))
    return respond(403, { error: "Hanya untuk localhost." });
  if (req.method === "GET" && path === "/api/status") {
    try {
      await db.query("SELECT revisi FROM status_aplikasi WHERE id=1");
      return respond(200, { ok: true, version: "0.3.0", database: "MariaDB" });
    } catch {
      return respond(503, { error: "MariaDB tidak terjangkau." });
    }
  }
  if (path.startsWith("/api/yayasan/")) {
    await tanganiYayasan(req, res);
    return;
  }
  if (req.method === "POST" && path === "/api/sekolah") {
    if (req.headers.origin && req.headers.origin !== "http://" + req.headers.host)
      return respond(403, { error: "Asal permintaan tidak cocok." });
    if (!req.headers["content-type"]?.startsWith("application/json"))
      return respond(415, { error: "Gunakan JSON." });
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        body += part;
        if (body.length > 64000) return respond(413, { error: "Permintaan terlalu besar." });
      }
      const input = JSON.parse(body);
      return respond(200, await handle(db, input));
    } catch (e) {
      const status = e.message.includes("tab lain") ? 409 : e.code ? 503 : 400;
      const error =
        e instanceof SyntaxError
          ? "Format data tidak valid."
          : e instanceof TypeError
            ? "Periksa isian formulir."
            : pesan(e);
      return respond(status, { error });
    }
  }
  const asset = path === "/" ? "/index.html" : path;
  if (req.method !== "GET" || !files.has(asset)) return respond(404, { error: "Halaman tidak ditemukan." });
  try {
    const content = readFileSync(new URL(asset.slice(1), root));
    res.writeHead(200, { "Content-Type": files.get(asset) + "; charset=utf-8", "Cache-Control": "no-store" });
    res.end(content);
  } catch {
    respond(500, { error: "Jalankan npm ci lalu npm run build." });
  }
});
server.on("error", async (e) => {
  console.error(pesan(e));
  await db.end();
  process.exitCode = 1;
});
server.listen(port, host, () => console.log("Buka http://127.0.0.1:" + port + " · Hentikan dengan Ctrl+C."));
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () =>
    server.close(async () => {
      await db.end();
    }),
  );
