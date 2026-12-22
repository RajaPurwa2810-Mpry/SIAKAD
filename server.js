// Server pengembangan lokal. Jangan gunakan untuk melayani data sekolah asli.
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buka } from "./db/demo.js";

const root = new URL("./", import.meta.url);
const port = Number(process.env.PORT || 3000);
if (process.env.SIAKAD_MODE && process.env.SIAKAD_MODE !== "demo") {
  throw Error("Login sekolah belum dipasang. Mode non-demo dinonaktifkan sampai integrasi selesai.");
}
mkdirSync(new URL("data/", root), { recursive: true });
const db = buka(fileURLToPath(new URL("data/demo.sqlite", root)));
const files = new Map([
  ["/index.html", "text/html"],
  ["/style.css", "text/css"],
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
      return respond(200, db.handle(input));
    } catch (e) {
      return respond(e.message.includes("tab lain") ? 409 : 400, { error: e.message });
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
server.listen(port, "127.0.0.1", () =>
  console.log("Buka http://127.0.0.1:" + port + " · Hentikan dengan Ctrl+C."),
);
