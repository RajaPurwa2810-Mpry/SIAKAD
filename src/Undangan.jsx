import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Copy, Download, Search, UserPlus, QrCode } from "lucide-react";
import { members, groupOf } from "./sekolah.js";
import qrcode from "qrcode-generator";
import jsQR from "jsqr";
export function Daftar({ s, c, open }) {
  const [term, setTerm] = useState("");
  const all = members(s, c);
  const found = all.filter((n) => n.toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <>
      <div className="tools wrap">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Cari anggota"
            placeholder="Cari anggota..."
            value={term}
            onChange={(e) => setTerm(e.target.value)}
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
          <strong>{all.length} siswa</strong>
          <small>{c.group ? "Anggota rombel masuk otomatis." : "Kelas mandiri"}</small>
        </div>
        {found.map((n) => (
          <div className="entry" key={n}>
            {n}
            <small className="end">{groupOf(s, c.group)?.students.includes(n) ? "Rombel" : "Tambahan"}</small>
          </div>
        ))}
        {!found.length && (
          <p className="empty">
            {all.length
              ? "Nama tidak ditemukan."
              : "Belum ada anggota. Tambahkan siswa atau bagikan kode kelas."}
          </p>
        )}
      </section>
    </>
  );
}
export function Tambah({ s, c, send, busy }) {
  const [term, setTerm] = useState("");
  const enrolled = new Set(members(s, c));
  const list = s.groups
    .flatMap((g) => g.students.map((name) => ({ name, group: g.name })))
    .filter((p) => (p.name + " " + p.group).toLowerCase().includes(term.trim().toLowerCase()));
  list.sort((a, b) => Number(enrolled.has(a.name)) - Number(enrolled.has(b.name)));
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
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      <div className="candidates">
        {list.map((p) => (
          <div className="entry" key={p.name}>
            <div>
              {p.name}
              <small>{p.group}</small>
            </div>
            {enrolled.has(p.name) ? (
              <small>Sudah masuk</small>
            ) : (
              <button
                disabled={busy}
                className="outline"
                onClick={() => send({ action: "tambah", course: c.id, name: p.name })}
              >
                Tambah
              </button>
            )}
          </div>
        ))}
        {!list.length && <p>Siswa tidak ditemukan. Pastikan operator sudah mendaftarkannya.</p>}
      </div>
    </>
  );
}
export function Undang({ c, send, busy, offset }) {
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState("");
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const code = c.invite?.code;
  const img = useMemo(() => {
    if (!code) return "";
    const qr = qrcode(0, "M");
    qr.addData(code, "Alphanumeric");
    qr.make();
    return qr.createDataURL(10, 40);
  }, [code]);
  const seconds = Math.max(
    0,
    Math.ceil(((c.invite?.expires ?? 0) - Math.max(now, Date.now()) - offset) / 1000),
  );
  const clock = [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return (
    <>
      <p>{c.name} · Kode dan QR berlaku untuk beberapa siswa sampai waktu habis atau guru menutupnya.</p>
      {code && seconds > 0 ? (
        <div className="qr">
          <img alt="QR untuk bergabung ke kelas" width="190" height="190" src={img} />
          <strong>{code}</strong>
          <div>
            Sisa waktu <b>{clock}</b>
          </div>
          <div className="row">
            <button
              type="button"
              className="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(code);
                  setCopied("Kode disalin.");
                } catch {
                  setCopied("Pilih dan salin kode di atas.");
                }
              }}
            >
              <Copy />
              Salin kode
            </button>
            <a download="undangan-kelas.gif" href={img}>
              <Download size={18} />
              Unduh QR
            </a>
          </div>
          {copied && <small role="status">{copied}</small>}
          <button disabled={busy} className="outline" onClick={() => send({ action: "cabut", course: c.id })}>
            Tutup undangan
          </button>
        </div>
      ) : (
        <>
          {code && <p role="alert">Waktu habis. Buat kode baru untuk membuka akses lagi.</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send({ action: "undang", course: c.id, minutes: new FormData(e.currentTarget).get("minutes") });
            }}
          >
            <label>
              Masa berlaku
              <select name="minutes" defaultValue="10">
                {[1, 5, 10, 15, 30, 60].map((n) => (
                  <option key={n} value={n}>
                    {n} menit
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
function read(source, w, h) {
  const scale = Math.min(1, 1200 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(picture.data, picture.width, picture.height)?.data;
}
export function Gabung({ send, busy }) {
  const [code, setCode] = useState(""),
    [scan, setScan] = useState(false),
    [msg, setMsg] = useState("");
  const video = useRef(null);
  function accept(value) {
    if (!value || !/^[A-HJ-NP-Z2-9]{8}$/.test(value)) {
      setMsg("QR kelas tidak terbaca. Coba gambar lain atau ketik kode.");
      return;
    }
    setCode(value);
    setMsg("Kode terbaca. Pilih Gabung untuk melanjutkan.");
    setScan(false);
  }
  useEffect(() => {
    if (!scan) return;
    let closed = false,
      stream,
      t;
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (closed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const el = video.current;
        el.srcObject = stream;
        await el.play();
        if (closed) return;
        t = setInterval(() => {
          if (!el.videoWidth) return;
          const result = read(el, el.videoWidth, el.videoHeight);
          if (result) accept(result);
        }, 300);
      } catch {
        if (!closed) {
          setScan(false);
          setMsg("Kamera tidak tersedia. Coba unggah gambar QR atau masukkan kode.");
        }
      }
    }
    void start();
    return () => {
      closed = true;
      clearInterval(t);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [scan]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setScan(false);
        send({ action: "gabung", code });
      }}
    >
      <p>Gunakan undangan dari guru di ruang demo yang sama.</p>
      <label>
        Kode kelas
        <input
          value={code}
          required
          placeholder="8 karakter"
          maxLength={12}
          autoComplete="off"
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setMsg("");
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
          setMsg("");
          setScan(!scan);
        }}
      >
        <Camera />
        {scan ? "Matikan kamera" : "Pindai QR dengan kamera"}
      </button>
      {scan && <video ref={video} muted playsInline />}
      <label>
        Pilih gambar QR
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            setScan(false);
            try {
              const img = await createImageBitmap(file);
              try {
                accept(read(img, img.width, img.height));
              } finally {
                img.close();
              }
            } catch {
              setMsg("Gambar gagal dibaca. Coba tangkapan layar QR.");
            }
          }}
        />
      </label>
      <small role="status">{msg || "Gambar dan rekaman kamera diproses di perangkat ini."}</small>
    </form>
  );
}
