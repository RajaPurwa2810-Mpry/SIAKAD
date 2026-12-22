// Seluruh baca dan tulis wajib melalui API Node.js.
export async function muat(input) {
  if (location.protocol === "file:")
    throw Error("Buka server lewat Mulai.bat atau Docker, lalu akses http://127.0.0.1:3000.");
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
