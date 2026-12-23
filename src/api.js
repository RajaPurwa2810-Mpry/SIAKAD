// Klien API frontend untuk berkomunikasi dengan endpoint /api/sekolah.
// Seluruh operasi baca dan tulis wajib melewati server Node.js.

export async function muat(input) {
  if (location.protocol === "file:") {
    throw new Error("Buka server lewat Mulai.bat atau Docker, lalu akses http://127.0.0.1:3000.");
  }

  const respons = await fetch("/api/sekolah", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  const tipeKonten = respons.headers.get("content-type") || "";
  if (!tipeKonten.includes("json")) {
    throw new Error("Jalankan npm start di folder proyek, lalu buka alamat dari terminal.");
  }

  const data = await respons.json();
  if (!respons.ok) {
    throw new Error(data.error || "Permintaan gagal.");
  }

  return data;
}
