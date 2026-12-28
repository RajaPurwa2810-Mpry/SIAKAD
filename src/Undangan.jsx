// Komponen pengelolaan keanggotaan kelas dan undangan kode/QR.
// Terdiri dari: Daftar (tab Siswa), Tambah (tambah siswa manual), Undang (buat QR), dan Gabung (pindai/input kode).

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Copy, Download, Search, UserPlus, QrCode } from "lucide-react";
import { members, groupOf } from "./sekolah.js";
import qrcode from "qrcode-generator";
import jsQR from "jsqr";

const PILIHAN_DURASI_MENIT = [1, 5, 10, 15, 30, 60];
const POLA_KODE_UNDANGAN = /^[A-HJ-NP-Z2-9]{8}$/;

/**
 * Memindai kode QR dari elemen video kamera atau gambar (ImageBitmap) menggunakan kanvas dan jsQR.
 */
function bacaKodeQrDariSumber(sumberGambar, lebar, tinggi) {
  const skala = Math.min(1, 1200 / Math.max(lebar, tinggi));
  const kanvas = document.createElement("canvas");
  kanvas.width = lebar * skala;
  kanvas.height = tinggi * skala;

  const konteks = kanvas.getContext("2d");
  konteks.drawImage(sumberGambar, 0, 0, kanvas.width, kanvas.height);

  const dataGambar = konteks.getImageData(0, 0, kanvas.width, kanvas.height);
  return jsQR(dataGambar.data, dataGambar.width, dataGambar.height)?.data;
}

/**
 * Menampilkan daftar anggota kelas (siswa rombel dan siswa tambahan) beserta tombol kelola untuk guru.
 */
export function Daftar({ s, c, open }) {
  const [kataCari, setKataCari] = useState("");

  const semuaAnggota = members(s, c);
  const kataBersih = kataCari.trim().toLowerCase();
  const anggotaCocok = semuaAnggota.filter((nama) => nama.toLowerCase().includes(kataBersih));
  const anggotaRombel = groupOf(s, c.group)?.students ?? [];

  return (
    <>
      <div className="tools wrap">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Cari anggota"
            placeholder="Cari anggota..."
            value={kataCari}
            onChange={(e) => setKataCari(e.target.value)}
          />
        </label>

        {!c.archived && (
          <>
            <button className="outline" onClick={() => open("tambah")}>
              <UserPlus />
              Tambah siswa
            </button>
            <button className="primary" onClick={() => open("undang")}>
              <QrCode />
              Kode & QR
            </button>
          </>
        )}
      </div>

      <section className="panel">
        <div className="entry">
          <strong>{semuaAnggota.length} siswa</strong>
          <small>{c.group ? "Anggota rombel masuk otomatis." : "Kelas mandiri"}</small>
        </div>

        {anggotaCocok.map((namaSiswa) => (
          <div className="entry" key={namaSiswa}>
            {namaSiswa}
            <small className="end">
              {anggotaRombel.includes(namaSiswa) ? "Rombel" : "Tambahan"}
            </small>
          </div>
        ))}

        {anggotaCocok.length === 0 && (
          <p className="empty">
            {semuaAnggota.length
              ? "Nama tidak ditemukan."
              : "Belum ada anggota. Tambahkan siswa atau bagikan kode kelas."}
          </p>
        )}
      </section>
    </>
  );
}

/**
 * Modal untuk guru menambahkan siswa lintas rombel ke dalam kelas aktif tanpa mengubah rombel asalnya.
 */
export function Tambah({ s, c, send, busy }) {
  const [kataCari, setKataCari] = useState("");

  const sudahTerdaftar = new Set(members(s, c));
  const kataBersih = kataCari.trim().toLowerCase();

  const daftarKandidat = s.groups
    .flatMap((rombel) => rombel.students.map((name) => ({ name, group: rombel.name })))
    .filter((siswa) => `${siswa.name} ${siswa.group}`.toLowerCase().includes(kataBersih));

  // Urutkan siswa yang belum masuk di bagian atas agar mudah dipilih
  daftarKandidat.sort((a, b) => Number(sudahTerdaftar.has(a.name)) - Number(sudahTerdaftar.has(b.name)));

  return (
    <>
      <p>{c.name} · Rombel asal siswa tetap sama.</p>

      <label className="search full">
        <Search />
        <input
          autoFocus
          type="search"
          aria-label="Cari siswa"
          placeholder="Cari nama atau rombel..."
          value={kataCari}
          onChange={(e) => setKataCari(e.target.value)}
        />
      </label>

      <div className="candidates">
        {daftarKandidat.map((siswa) => (
          <div className="entry" key={siswa.name}>
            <div>
              {siswa.name}
              <small>{siswa.group}</small>
            </div>

            {sudahTerdaftar.has(siswa.name) ? (
              <small>Sudah masuk</small>
            ) : (
              <button
                disabled={busy}
                className="outline"
                onClick={() => send({ action: "tambah", course: c.id, name: siswa.name })}
              >
                Tambah
              </button>
            )}
          </div>
        ))}

        {daftarKandidat.length === 0 && (
          <p>Siswa tidak ditemukan. Pastikan operator sudah mendaftarkannya.</p>
        )}
      </div>
    </>
  );
}

/**
 * Modal untuk guru membuat, menyalin, mengunduh gambar QR, dan menutup kode undangan kelas.
 */
export function Undang({ c, send, busy, offset }) {
  const [waktuSekarang, setWaktuSekarang] = useState(Date.now());
  const [pesanSalin, setPesanSalin] = useState("");

  // Perbarui hitung mundur sisa waktu undangan setiap 0,5 detik
  useEffect(() => {
    const idTimer = setInterval(() => setWaktuSekarang(Date.now()), 500);
    return () => clearInterval(idTimer);
  }, []);

  const kodeUndangan = c.invite?.code;

  // Buat gambar data URL QR hanya ketika kode undangan berubah
  const gambarQr = useMemo(() => {
    if (!kodeUndangan) return "";
    const qr = qrcode(0, "M");
    qr.addData(kodeUndangan, "Alphanumeric");
    qr.make();
    return qr.createDataURL(10, 40);
  }, [kodeUndangan]);

  const sisaDetik = Math.max(
    0,
    Math.ceil(((c.invite?.expires ?? 0) - Math.max(waktuSekarang, Date.now()) - offset) / 1000),
  );

  const menit = String(Math.floor(sisaDetik / 60)).padStart(2, "0");
  const detik = String(sisaDetik % 60).padStart(2, "0");
  const teksSisaWaktu = `${menit}:${detik}`;

  async function salinKodeKeClipboard() {
    try {
      await navigator.clipboard.writeText(kodeUndangan);
      setPesanSalin("Kode disalin.");
    } catch {
      setPesanSalin("Pilih dan salin kode di atas.");
    }
  }

  function kirimBuatUndangan(e) {
    e.preventDefault();
    const durasi = new FormData(e.currentTarget).get("minutes");
    send({ action: "undang", course: c.id, minutes: durasi });
  }

  return (
    <>
      <p>{c.name} · Kode dan QR berlaku untuk beberapa siswa sampai waktu habis atau guru menutupnya.</p>

      {kodeUndangan && sisaDetik > 0 ? (
        <div className="qr">
          <img alt="QR untuk bergabung ke kelas" width="190" height="190" src={gambarQr} />
          <strong>{kodeUndangan}</strong>
          <div>
            Sisa waktu <b>{teksSisaWaktu}</b>
          </div>

          <div className="row">
            <button type="button" className="outline" onClick={salinKodeKeClipboard}>
              <Copy />
              Salin kode
            </button>
            <a download="undangan-kelas.gif" href={gambarQr}>
              <Download size={18} />
              Unduh QR
            </a>
          </div>

          {pesanSalin && <small role="status">{pesanSalin}</small>}

          <button disabled={busy} className="outline" onClick={() => send({ action: "cabut", course: c.id })}>
            Tutup undangan
          </button>
        </div>
      ) : (
        <>
          {kodeUndangan && <p role="alert">Waktu habis. Buat kode baru untuk membuka akses lagi.</p>}

          <form onSubmit={kirimBuatUndangan}>
            <label>
              Masa berlaku
              <select name="minutes" defaultValue="10">
                {PILIHAN_DURASI_MENIT.map((menitOpsi) => (
                  <option key={menitOpsi} value={menitOpsi}>
                    {menitOpsi} menit
                  </option>
                ))}
              </select>
            </label>
            <button className="primary" disabled={busy}>
              Buat kode & QR
            </button>
          </form>
        </>
      )}

      <small>
        Siswa memilih Gabung kelas di ruang demo yang sama, lalu memasukkan kode, memindai QR, atau memilih
        gambar QR.
      </small>
    </>
  );
}

/**
 * Modal untuk siswa bergabung ke kelas melalui input kode teks, kamera pemindai QR, atau unggah gambar QR.
 */
export function Gabung({ send, busy }) {
  const [kode, setKode] = useState("");
  const [kameraAktif, setKameraAktif] = useState(false);
  const [pesanStatus, setPesanStatus] = useState("");
  const videoRef = useRef(null);

  /**
   * Menerima hasil pembacaan QR dan memvalidasi apakah sesuai format 8 karakter kode kelas.
   */
  function terimaHasilQr(nilaiTerbaca) {
    if (!nilaiTerbaca || !POLA_KODE_UNDANGAN.test(nilaiTerbaca)) {
      setPesanStatus("QR kelas tidak terbaca. Coba gambar lain atau ketik kode.");
      return;
    }

    setKode(nilaiTerbaca);
    setPesanStatus("Kode terbaca. Pilih Gabung untuk melanjutkan.");
    setKameraAktif(false);
  }

  // Menyalakan dan mematikan kamera pemindai QR secara otomatis saat tombol pindai ditekan
  useEffect(() => {
    if (!kameraAktif) return;

    let sudahDitutup = false;
    let aliranKamera;
    let idInterval;

    async function mulaiKamera() {
      try {
        aliranKamera = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (sudahDitutup) {
          aliranKamera.getTracks().forEach((track) => track.stop());
          return;
        }

        const elemenVideo = videoRef.current;
        elemenVideo.srcObject = aliranKamera;
        await elemenVideo.play();
        if (sudahDitutup) return;

        idInterval = setInterval(() => {
          if (!elemenVideo.videoWidth) return;
          const hasilQr = bacaKodeQrDariSumber(
            elemenVideo,
            elemenVideo.videoWidth,
            elemenVideo.videoHeight,
          );
          if (hasilQr) terimaHasilQr(hasilQr);
        }, 300);
      } catch {
        if (!sudahDitutup) {
          setKameraAktif(false);
          setPesanStatus("Kamera tidak tersedia. Coba unggah gambar QR atau masukkan kode.");
        }
      }
    }

    void mulaiKamera();

    return () => {
      sudahDitutup = true;
      clearInterval(idInterval);
      aliranKamera?.getTracks().forEach((track) => track.stop());
    };
  }, [kameraAktif]);

  async function tanganiPilihGambarQr(e) {
    const berkas = e.target.files?.[0];
    if (!berkas) return;

    e.target.value = "";
    setKameraAktif(false);

    try {
      const gambarBitmap = await createImageBitmap(berkas);
      try {
        terimaHasilQr(bacaKodeQrDariSumber(gambarBitmap, gambarBitmap.width, gambarBitmap.height));
      } finally {
        gambarBitmap.close();
      }
    } catch {
      setPesanStatus("Gambar gagal dibaca. Coba tangkapan layar QR.");
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setKameraAktif(false);
        send({ action: "gabung", code: kode });
      }}
    >
      <p>Gunakan undangan dari guru di ruang demo yang sama.</p>

      <label>
        Kode kelas
        <input
          value={kode}
          required
          placeholder="8 karakter"
          maxLength={12}
          autoComplete="off"
          onChange={(e) => {
            setKode(e.target.value.toUpperCase());
            setPesanStatus("");
          }}
        />
      </label>

      <button className="primary" disabled={busy}>
        Gabung
      </button>

      <button
        type="button"
        className="outline"
        onClick={() => {
          setPesanStatus("");
          setKameraAktif((aktif) => !aktif);
        }}
      >
        <Camera />
        {kameraAktif ? "Matikan kamera" : "Pindai QR dengan kamera"}
      </button>

      {kameraAktif && <video ref={videoRef} muted playsInline />}

      <label>
        Pilih gambar QR
        <input type="file" accept="image/*" onChange={tanganiPilihGambarQr} />
      </label>

      <small role="status">
        {pesanStatus || "Gambar dan rekaman kamera diproses di perangkat ini."}
      </small>
    </form>
  );
}
