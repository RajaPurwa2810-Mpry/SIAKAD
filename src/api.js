// Jalur tunggal untuk UI. Mode HTTP tidak pernah beralih ke data lokal saat API gagal.
import { proses } from "./demo.js";
const key = "siakad.lokal.v1";
export async function muat(input) {
  if (location.protocol === "file:") {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    const { response, state } = proses(saved, input);
    if (input.form) localStorage.setItem(key, JSON.stringify(state));
    return response;
  }
  const res = await fetch("/api/sekolah", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.headers.get("content-type")?.includes("json"))
    throw Error("Jalankan npm start di folder proyek, lalu buka alamat dari terminal.");
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Permintaan gagal.");
  return data;
}
