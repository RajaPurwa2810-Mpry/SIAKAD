// Komponen penjelasan istilah (tooltip aksesibel) yang membaca definisi tunggal dari kontenBantuan.js.
// Mendukung hover dengan jeda baca, fokus keyboard (Tab), ketukan HP, penutupan Escape/luar,
// dan menghilang sepenuhnya (tanpa pemicu/garis bawah) saat dinonaktifkan di Pengaturan.

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { KAMUS_ISTILAH } from "./kontenBantuan.js";

export function IstilahTooltip({ kunci, aktif = true, children }) {
  const definisi = KAMUS_ISTILAH[kunci];
  const [terbuka, setTerbuka] = useState(false);
  const [posisi, setPosisi] = useState({ arah: "atas", geserX: 0 });
  const bungkusRef = useRef(null);
  const balonRef = useRef(null);
  const jedaTutupRef = useRef(null);
  const idTooltip = useId();

  const batalkanTutup = () => {
    if (jedaTutupRef.current) {
      clearTimeout(jedaTutupRef.current);
      jedaTutupRef.current = null;
    }
  };

  const jadwalkanTutup = () => {
    batalkanTutup();
    jedaTutupRef.current = setTimeout(() => {
      setTerbuka(false);
    }, 200);
  };

  useEffect(() => () => batalkanTutup(), []);

  // Tutup saat dimatikan di pengaturan
  useEffect(() => {
    if (!aktif) setTerbuka(false);
  }, [aktif]);

  // Penyesuaian posisi agar tidak terpotong tepi layar dan penutupan Escape / klik luar
  useEffect(() => {
    if (!terbuka) return;

    const aturPosisi = () => {
      const pemicu = bungkusRef.current?.getBoundingClientRect();
      const balon = balonRef.current?.getBoundingClientRect();
      if (!pemicu || !balon) return;

      const arah = pemicu.top > balon.height + 24 ? "atas" : "bawah";
      const margin = 12;
      let geserX = 0;
      if (balon.right > window.innerWidth - margin) {
        geserX = window.innerWidth - margin - balon.right;
      } else if (balon.left < margin) {
        geserX = margin - balon.left;
      }
      setPosisi((lama) =>
        lama.arah === arah && Math.abs(lama.geserX - geserX) < 2 ? lama : { arah, geserX },
      );
    };

    const rafId = requestAnimationFrame(aturPosisi);

    const tanganiKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setTerbuka(false);
      }
    };

    const tanganiKlikLuar = (e) => {
      if (bungkusRef.current && !bungkusRef.current.contains(e.target)) {
        setTerbuka(false);
      }
    };

    document.addEventListener("keydown", tanganiKeyDown);
    document.addEventListener("pointerdown", tanganiKlikLuar);
    window.addEventListener("resize", aturPosisi);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", tanganiKeyDown);
      document.removeEventListener("pointerdown", tanganiKlikLuar);
      window.removeEventListener("resize", aturPosisi);
    };
  }, [terbuka]);

  const teksLabel = children || definisi?.istilah || "";

  if (!aktif || !definisi) {
    return <>{teksLabel}</>;
  }

  return (
    <span
      ref={bungkusRef}
      className="y-istilah-bungkus"
      onMouseEnter={() => {
        batalkanTutup();
        setTerbuka(true);
      }}
      onMouseLeave={jadwalkanTutup}
      onBlur={(e) => {
        if (!bungkusRef.current?.contains(e.relatedTarget)) {
          setTerbuka(false);
        }
      }}
    >
      <button
        type="button"
        className="y-istilah-pemicu"
        aria-expanded={terbuka}
        aria-describedby={terbuka ? idTooltip : undefined}
        onFocus={() => {
          batalkanTutup();
          setTerbuka(true);
        }}
        onClick={(e) => {
          e.stopPropagation();
          batalkanTutup();
          setTerbuka((v) => !v);
        }}
      >
        {teksLabel}
      </button>

      {terbuka && (
        <span
          ref={balonRef}
          id={idTooltip}
          role="tooltip"
          className={`y-tooltip-balon y-tooltip-${posisi.arah}`}
          style={posisi.geserX ? { transform: `translateX(${posisi.geserX}px)` } : undefined}
          onMouseEnter={batalkanTutup}
          onMouseLeave={jadwalkanTutup}
        >
          <span className="y-tooltip-kepala">
            <strong>{definisi.istilah}</strong>
            <button
              type="button"
              className="y-tooltip-tutup"
              aria-label={`Tutup penjelasan ${definisi.istilah}`}
              onClick={(e) => {
                e.stopPropagation();
                setTerbuka(false);
              }}
            >
              <X size={15} />
            </button>
          </span>
          <span className="y-tooltip-isi">{definisi.penjelasan}</span>
        </span>
      )}
    </span>
  );
}
