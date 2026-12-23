// Layanan API klien khusus modul Yayasan.
// Mendukung pembatalan permintaan (AbortSignal) agar pergantian filter cepat tidak menimpa data baru dengan data lama.

async function ambilJson(url, signal) {
  if (typeof location !== "undefined" && location.protocol === "file:") {
    throw new Error("Buka melalui server lokal (npm run preview:yayasan atau npm start), bukan langsung dari file HTML.");
  }
  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("application/json")) {
    throw new Error("Server Yayasan tidak merespons dalam format JSON. Pastikan server lokal sedang berjalan.");
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Gagal memuat data Yayasan (kode ${res.status}).`);
  }
  return data;
}

function buatQuery(filter) {
  const sp = new URLSearchParams();
  if (filter?.sekolah) sp.set("sekolah", filter.sekolah);
  if (filter?.tahunAjaran) sp.set("tahunAjaran", filter.tahunAjaran);
  if (filter?.bulan) sp.set("bulan", filter.bulan);
  return sp.toString();
}

export function ambilPilihanYayasan(signal) {
  return ambilJson("/api/yayasan/pilihan", signal);
}

export function ambilRingkasanYayasan(filter, signal) {
  return ambilJson(`/api/yayasan/ringkasan?${buatQuery(filter)}`, signal);
}

export function ambilDetailSekolahYayasan(idSekolah, filter, signal) {
  const sp = new URLSearchParams();
  if (filter?.tahunAjaran) sp.set("tahunAjaran", filter.tahunAjaran);
  if (filter?.bulan) sp.set("bulan", filter.bulan);
  return ambilJson(`/api/yayasan/sekolah/${encodeURIComponent(idSekolah)}?${sp.toString()}`, signal);
}

export function urlEksporExcel(jenis, filter) {
  const sp = new URLSearchParams();
  sp.set("jenis", jenis || "ringkasan");
  if (filter?.sekolah) sp.set("sekolah", filter.sekolah);
  if (filter?.tahunAjaran) sp.set("tahunAjaran", filter.tahunAjaran);
  if (filter?.bulan) sp.set("bulan", filter.bulan);
  return `/api/yayasan/ekspor?${sp.toString()}`;
}
