// Layanan API klien khusus modul Dashboard Yayasan.
// Mendukung AbortSignal agar pergantian filter cepat tidak menimpa data baru dengan respons lama,
// serta endpoint POST untuk pergantian mode data (Data Asli / Data Dummy di MariaDB).

/**
 * Mengambil atau mengirim data JSON ke endpoint Yayasan dan menangani validasi respons serta pesan galat.
 */
async function panggilApiJson(url, opsi = {}) {
  if (typeof location !== "undefined" && location.protocol === "file:") {
    throw new Error(
      "Buka melalui server lokal (npm run preview:yayasan atau npm start), bukan langsung dari file HTML.",
    );
  }

  const respons = await fetch(url, {
    method: opsi.method || "GET",
    headers: {
      Accept: "application/json",
      ...(opsi.body ? { "Content-Type": "application/json" } : {}),
    },
    body: opsi.body ? JSON.stringify(opsi.body) : undefined,
    signal: opsi.signal,
  });

  const tipeKonten = respons.headers.get("content-type") || "";
  if (!tipeKonten.includes("application/json")) {
    throw new Error(
      "Server Yayasan tidak merespons dalam format JSON. Pastikan server lokal sedang berjalan.",
    );
  }

  const data = await respons.json();
  if (!respons.ok) {
    throw new Error(data.error || `Gagal memuat data Yayasan (kode ${respons.status}).`);
  }

  return data;
}

/**
 * Menyusun query string URL dari objek filter (sekolah, tahunAjaran, bulan) beserta parameter opsional lain.
 */
function buatQuery(filter, tambahan = {}) {
  const parameter = new URLSearchParams();

  for (const [kunci, nilai] of Object.entries(tambahan)) {
    if (nilai !== undefined && nilai !== null && nilai !== "") {
      parameter.set(kunci, String(nilai));
    }
  }

  if (filter?.sekolah) parameter.set("sekolah", filter.sekolah);
  if (filter?.tahunAjaran) parameter.set("tahunAjaran", filter.tahunAjaran);
  if (filter?.bulan) parameter.set("bulan", filter.bulan);

  return parameter.toString();
}

/**
 * Mengambil daftar sekolah, tahun ajaran, bulan tersedia, status mode data, dan ambang peringatan.
 */
export function ambilPilihanYayasan(signal) {
  return panggilApiJson("/api/yayasan/pilihan", { signal });
}

/**
 * Mengambil ringkasan Dashboard Yayasan berdasarkan filter sekolah dan periode.
 */
export function ambilRingkasanYayasan(filter, signal) {
  return panggilApiJson(`/api/yayasan/ringkasan?${buatQuery(filter)}`, { signal });
}

/**
 * Mengambil profil dan laporan detail untuk satu sekolah tertentu.
 */
export function ambilDetailSekolahYayasan(idSekolah, filter, signal) {
  const query = buatQuery({ tahunAjaran: filter?.tahunAjaran, bulan: filter?.bulan });
  return panggilApiJson(`/api/yayasan/sekolah/${encodeURIComponent(idSekolah)}?${query}`, { signal });
}

/**
 * Mengganti mode data Yayasan di MariaDB ("asli" atau "dummy").
 */
export function ubahModeYayasanApi(modeBaru) {
  return panggilApiJson("/api/yayasan/mode", {
    method: "POST",
    body: { mode: modeBaru },
  });
}

/**
 * Mengembalikan data tabel dummy Yayasan di MariaDB ke kondisi awal tanpa mengubah data asli.
 */
export function resetDataDummyYayasanApi() {
  return panggilApiJson("/api/yayasan/reset-dummy", {
    method: "POST",
    body: {},
  });
}

/**
 * Membentuk URL unduhan laporan Excel (.xlsx) sesuai jenis laporan dan filter aktif.
 */
export function urlEksporExcel(jenis, filter) {
  const query = buatQuery(filter, { jenis: jenis || "ringkasan" });
  return `/api/yayasan/ekspor?${query}`;
}
