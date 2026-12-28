// Halaman Pusat Bantuan (pencarian lokal + langkah bernomor + kamus istilah)
// dan Halaman Pengaturan (sakelar penjelasan istilah, ukuran teks, dan sumber data).

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Search,
  X,
  Plus,
  Minus,
  BookOpen,
  Settings,
  Database,
  RotateCcw,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { cariKontenBantuan } from "./kontenBantuan.js";

const OPSI_SKALA_TEKS = [
  { kode: "normal", label: "Normal", keterangan: "Ukuran standar (16 px)" },
  { kode: "besar", label: "Besar", keterangan: "Lebih lega dibaca (18 px)" },
  { kode: "sangat-besar", label: "Sangat besar", keterangan: "Maksimal untuk keterbacaan (20 px)" },
];

// =========================================================================
// 1. PUSAT BANTUAN (Pencarian Lokal, Langkah Bernomor, & Kamus Istilah)
// =========================================================================

export function HalamanBantuan({
  demo = false,
  simulasi = false,
  onKembaliDashboard,
  onBukaPengaturan,
}) {
  const [kueri, setKueri] = useState("");
  const [terbukaId, setTerbukaId] = useState("pilih-sekolah");

  const hasil = useMemo(
    () => cariKontenBantuan(kueri, { sertakanDemo: Boolean(demo || simulasi) }),
    [kueri, demo, simulasi],
  );

  const sedangMencari = hasil.kueri.length > 0;

  function tanganiSubmitCari(e) {
    e.preventDefault();
    if (hasil.panduan.length > 0) {
      setTerbukaId(hasil.panduan[0].id);
    }
  }

  function hapusPencarian() {
    setKueri("");
    setTerbukaId("pilih-sekolah");
  }

  return (
    <div className="y-konten-utama y-halaman-sempit">
      <div className="y-halaman-kepala">
        <h1>Pusat Bantuan</h1>
        <p className="y-subjudul">
          Panduan penggunaan Dashboard Yayasan dan kamus istilah. Seluruh pencarian bekerja langsung di browser.
        </p>
      </div>

      {/* Kolom pencarian lokal */}
      <form className="y-bantuan-cari-form" role="search" onSubmit={tanganiSubmitCari}>
        <label className="y-cari-kotak y-bantuan-cari-input">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            aria-label="Cari panduan atau istilah"
            placeholder="Cari panduan, misalnya SPP, PDF, unduh, atau kas..."
            value={kueri}
            onChange={(e) => {
              const nilai = e.target.value;
              setKueri(nilai);
              if (nilai.trim()) {
                const cek = cariKontenBantuan(nilai, { sertakanDemo: Boolean(demo || simulasi) });
                if (cek.panduan.length > 0) setTerbukaId(cek.panduan[0].id);
              }
            }}
          />
          {kueri && (
            <button
              type="button"
              className="y-btn-hapus-input"
              aria-label="Hapus kata kunci pencarian"
              onClick={hapusPencarian}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </label>
        <button type="submit" className="y-btn-utama">
          Cari
        </button>
      </form>

      {/* Ringkasan jumlah hasil saat mencari */}
      {sedangMencari && (
        <div className="y-bantuan-status" role="status" aria-live="polite">
          <span>
            {hasil.totalHasil > 0
              ? `Menampilkan ${hasil.totalHasil} hasil untuk "${hasil.kueri}"`
              : `0 hasil untuk "${hasil.kueri}"`}
          </span>
          <button type="button" className="y-btn-tautan" onClick={hapusPencarian}>
            Hapus pencarian
          </button>
        </div>
      )}

      {/* Keadaan kosong */}
      {sedangMencari && hasil.totalHasil === 0 ? (
        <section className="y-kartu y-bantuan-kosong" role="status">
          <p>
            <strong>Panduan tidak ditemukan.</strong> Coba kata lain seperti SPP atau laporan.
          </p>
          <button type="button" className="y-btn-sekunder" onClick={hapusPencarian}>
            Tampilkan semua panduan
          </button>
        </section>
      ) : (
        <>
          {/* Daftar Panduan Cepat (Kartu dapat dibuka + langkah bernomor) */}
          {hasil.panduan.length > 0 && (
            <section className="y-kelompok" aria-label="Panduan cepat">
              <div className="y-kelompok-kepala">
                <h2>{sedangMencari ? `Panduan terkait (${hasil.panduan.length})` : "Panduan cepat"}</h2>
                <span className="y-cakupan-teks">Pilih pertanyaan untuk melihat langkah</span>
              </div>

              <div className="y-bantuan-daftar">
                {hasil.panduan.map((item) => {
                  const sedangBuka = terbukaId === item.id;
                  return (
                    <article
                      key={item.id}
                      className={`y-kartu y-bantuan-kartu ${sedangBuka ? "y-bantuan-aktif" : ""}`}
                    >
                      <button
                        type="button"
                        className="y-bantuan-pemicu"
                        aria-expanded={sedangBuka}
                        onClick={() => setTerbukaId(sedangBuka ? "" : item.id)}
                      >
                        <span className="y-bantuan-tanya">{item.pertanyaan}</span>
                        <span className="y-bantuan-ikon" aria-hidden="true">
                          {sedangBuka ? <Minus size={18} /> : <Plus size={18} />}
                        </span>
                      </button>

                      {sedangBuka && (
                        <div className="y-bantuan-isi">
                          <p className="y-bantuan-ringkas">{item.jawaban}</p>
                          {Array.isArray(item.langkah) && item.langkah.length > 0 && (
                            <ol className="y-bantuan-langkah">
                              {item.langkah.map((teksLangkah, idx) => (
                                <li key={idx}>{teksLangkah}</li>
                              ))}
                            </ol>
                          )}
                          {item.catatan && <p className="y-bantuan-catatan">{item.catatan}</p>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Kamus Istilah (dari sumber tunggal kontenBantuan.js) */}
          {hasil.kamus.length > 0 && (
            <section className="y-kartu y-kamus-panel" aria-label="Kamus istilah">
              <div className="y-seksi-kepala">
                <div>
                  <h2 className="y-judul-dengan-ikon">
                    <BookOpen size={20} aria-hidden="true" />
                    <span>{sedangMencari ? `Istilah terkait (${hasil.kamus.length})` : "Kamus istilah"}</span>
                  </h2>
                  <p className="y-subjudul">
                    Definisi ini sama dengan kotak penjelasan istilah di halaman laporan dan tetap dapat dibaca meski
                    penjelasan istilah dimatikan di Pengaturan.
                  </p>
                </div>
                {onBukaPengaturan && (
                  <button type="button" className="y-btn-tautan" onClick={onBukaPengaturan}>
                    <Settings size={16} aria-hidden="true" />
                    <span>Atur di Pengaturan</span>
                  </button>
                )}
              </div>

              <dl className="y-glosarium">
                {hasil.kamus.map((entri) => (
                  <div key={entri.id} className="y-glosarium-baris">
                    <dt>{entri.istilah}</dt>
                    <dd>{entri.penjelasan}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </>
      )}

      <div className="y-halaman-bawah-aksi">
        <button type="button" className="y-btn-tautan" onClick={onKembaliDashboard}>
          <ArrowLeft size={17} aria-hidden="true" />
          <span>Kembali ke dashboard</span>
        </button>
      </div>
    </div>
  );
}

// =========================================================================
// 2. PENGATURAN (Penjelasan Istilah, Ukuran Teks, & Sumber Data Jarang Diubah)
// =========================================================================

export function HalamanPengaturan({
  tampilkanTooltip,
  onUbahTooltip,
  skalaTeks,
  onUbahSkalaTeks,
  pilihan,
  sedangGantiMode,
  pesanMode,
  onGantiMode,
  onResetDummy,
  onKembaliDashboard,
}) {
  const [konfirmasiReset, setKonfirmasiReset] = useState(false);

  const bisaGantiMode = Boolean(pilihan?.bisaGantiMode);
  const modeData = pilihan?.modeData || (pilihan?.simulasi ? "simulasi" : "asli");

  return (
    <div className="y-konten-utama y-halaman-sempit">
      <div className="y-halaman-kepala">
        <h1>Pengaturan</h1>
        <p className="y-subjudul">
          Sesuaikan tampilan baca, penjelasan istilah, dan informasi sumber data Yayasan.
        </p>
      </div>

      {/* Kartu 1: Penjelasan istilah */}
      <section className="y-kartu y-pengaturan-kartu" aria-labelledby="judul-set-tooltip">
        <div className="y-pengaturan-baris">
          <div className="y-pengaturan-teks">
            <h2 id="judul-set-tooltip">Penjelasan istilah</h2>
            <p className="y-subjudul">
              Tampilkan penjelasan singkat untuk istilah bergaris bawah titik-titik seperti Rombel, Defisit kas, Saldo
              akhir, dan SPP saat diarahkan kursor, difokuskan dengan keyboard, atau diketuk di HP.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={tampilkanTooltip}
            aria-labelledby="judul-set-tooltip"
            className={`y-switch ${tampilkanTooltip ? "aktif" : ""}`}
            onClick={() => onUbahTooltip(!tampilkanTooltip)}
          >
            <span className="y-switch-rel" aria-hidden="true">
              <span className="y-switch-bulat" />
            </span>
            <span className="y-switch-label">{tampilkanTooltip ? "Aktif" : "Nonaktif"}</span>
          </button>
        </div>

        <p className="y-catatan-kecil">
          Saat dimatikan, garis bawah istilah disembunyikan dari halaman laporan. Peringatan, status kelengkapan data,
          dan seluruh kamus di Pusat Bantuan tetap tersedia.
        </p>
      </section>

      {/* Kartu 2: Ukuran teks */}
      <section className="y-kartu y-pengaturan-kartu" aria-labelledby="judul-set-teks">
        <div className="y-pengaturan-teks">
          <h2 id="judul-set-teks">Ukuran teks</h2>
          <p className="y-subjudul">
            Pilih ukuran tulisan yang paling nyaman dibaca di layar laptop maupun HP. Pengaturan ini disimpan di
            browser Anda.
          </p>
        </div>

        <div className="y-opsi-teks-grid" role="group" aria-label="Pilih ukuran teks">
          {OPSI_SKALA_TEKS.map((opsi) => (
            <button
              key={opsi.kode}
              type="button"
              className="y-opsi-teks-tombol"
              aria-pressed={skalaTeks === opsi.kode}
              onClick={() => onUbahSkalaTeks(opsi.kode)}
            >
              <strong>{opsi.label}</strong>
              <small>{opsi.keterangan}</small>
            </button>
          ))}
        </div>
      </section>

      {/* Kartu 3: Sumber data (pengalihan jarang dilakukan, disembunyikan saat dikunci produksi) */}
      <section className="y-kartu y-pengaturan-kartu" aria-labelledby="judul-set-sumber">
        <div className="y-pengaturan-teks">
          <h2 id="judul-set-sumber" className="y-judul-dengan-ikon">
            <Database size={20} aria-hidden="true" />
            <span>Sumber data</span>
          </h2>
          <p className="y-subjudul">
            {bisaGantiMode
              ? "Pilih Data Asli untuk membaca catatan sekolah di MariaDB atau Data Dummy untuk latihan. Data Asli juga bisa berisi data contoh awal."
              : modeData === "asli"
                ? "Dashboard terhubung ke database operasional MariaDB dan dikunci dalam mode data asli."
                : "Pratinjau lokal memakai data contoh. Perubahan di sini tidak memengaruhi database sekolah."}
          </p>
        </div>

        {pesanMode && (
          <div className="y-banner y-banner-hijau" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{pesanMode}</span>
          </div>
        )}

        {bisaGantiMode ? (
          <div className="y-sumber-kontrol-area">
            <div className="y-sumber-mode-baris">
              <div className="y-mode-db-kontrol" role="group" aria-label="Pilih mode data MariaDB">
                <button
                  type="button"
                  disabled={sedangGantiMode}
                  aria-pressed={modeData === "asli"}
                  onClick={() => {
                    setKonfirmasiReset(false);
                    onGantiMode("asli");
                  }}
                >
                  Data Asli
                </button>
                <button
                  type="button"
                  className="y-btn-dummy"
                  disabled={sedangGantiMode}
                  aria-pressed={modeData === "dummy"}
                  onClick={() => {
                    setKonfirmasiReset(false);
                    onGantiMode("dummy");
                  }}
                >
                  Data Dummy
                </button>
              </div>

              <span className="y-catatan-kecil">
                Aktif saat ini: <strong>{modeData === "dummy" ? "Data Dummy (Simulasi)" : "Data Asli"}</strong>
              </span>
            </div>

            {modeData === "dummy" && (
              <div className="y-reset-dummy-area">
                {!konfirmasiReset ? (
                  <button
                    type="button"
                    className="y-btn-sekunder"
                    disabled={sedangGantiMode}
                    onClick={() => setKonfirmasiReset(true)}
                  >
                    <RotateCcw size={16} aria-hidden="true" />
                    <span>Reset data dummy ke kondisi awal</span>
                  </button>
                ) : (
                  <div className="y-konfirmasi-baris" role="alert">
                    <span>Kembalikan seluruh data dummy MariaDB ke angka contoh awal?</span>
                    <div className="y-konfirmasi-tombol">
                      <button
                        type="button"
                        className="y-btn-sekunder"
                        disabled={sedangGantiMode}
                        onClick={() => setKonfirmasiReset(false)}
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        className="y-btn-utama"
                        disabled={sedangGantiMode}
                        onClick={() => {
                          setKonfirmasiReset(false);
                          onResetDummy();
                        }}
                      >
                        Ya, reset dummy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="y-sumber-info-statis">
            <Lock size={16} aria-hidden="true" />
            <span>
              {modeData === "asli"
                ? "Mode data asli dikunci oleh konfigurasi server (SIAKAD_YAYASAN_KUNCI_ASLI=1). Pengalihan ke data dummy tidak tersedia."
                : "Untuk memilih sumber data, buka Pengaturan di aplikasi utama SIAKAD."}
            </span>
          </div>
        )}
      </section>

      <div className="y-halaman-bawah-aksi">
        <button type="button" className="y-btn-tautan" onClick={onKembaliDashboard}>
          <ArrowLeft size={17} aria-hidden="true" />
          <span>Kembali ke dashboard</span>
        </button>
      </div>
    </div>
  );
}
