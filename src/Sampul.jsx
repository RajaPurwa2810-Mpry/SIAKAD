// Enam ilustrasi sampul mata pelajaran berbasis SVG sederhana.
// Setiap indeks (0-5) memiliki pasangan warna latar dan warna garis aksen tersendiri.

const PALET_SAMPUL = [
  ["#dceaff", "#478bfa"], // 0: Pemrograman Web (biru)
  ["#d5f4e9", "#2ec7a1"], // 1: Basis Data (hijau toska)
  ["#ffe7cc", "#ff944c"], // 2: Desain Grafis (oranye)
  ["#ebe2ff", "#a17bf7"], // 3: Pemrograman Java (ungu)
  ["#d6f2fa", "#4bc1e9"], // 4: Jaringan Komputer (biru muda)
  ["#fff1be", "#ffc831"], // 5: Informatika (kuning)
];

/**
 * Mengembalikan elemen SVG ilustrasi tengah sesuai indeks sampul (0 sampai 5).
 */
function gambarUtamaSampul(indeks, warnaAksen) {
  const daftarIlustrasi = [
    // 0: Jendela browser dan simbol kode </>
    <g transform="rotate(-8)">
      <rect x="-40" y="-28" width="86" height="65" rx="8" fill={warnaAksen} />
      <rect x="-45" y="-33" width="86" height="65" rx="8" fill="white" />
      <path d="M-45-17v-8q0-8 8-8h70q8 0 8 8v8Z" fill={warnaAksen} />
      <path d="M-36-25h.2m7 0h.2m7 0h.2" strokeWidth="3.5" />
      <path d="m-16-3-11 10 11 10M12-3 23 7 12 17M3-6-7 20" strokeWidth="4" />
    </g>,

    // 1: Tumpukan silinder basis data
    <g transform="rotate(8)">
      {[10, -11, -32].map((posisiY) => (
        <g key={posisiY} transform={`translate(0 ${posisiY})`}>
          <path d="M-33 0v19a33 11 0 0 0 66 0V0" fill={warnaAksen} />
          <ellipse rx="33" ry="11" fill="#f1fffb" />
          <path d="M-24 14v3m7-1v3" strokeWidth="3.5" />
          <path d="M9 17q8 0 15-4" stroke="white" />
        </g>
      ))}
    </g>,

    // 2: Pena vektor dan kurva desain grafis
    <g transform="rotate(35)">
      <path d="M-22 22 0-43l22 65Z" fill="white" />
      <path d="M0-42v33" />
      <circle cy="-5" r="5" fill={warnaAksen} />
      <path d="M-23 22h46v19h-46z" fill={warnaAksen} />
      <path d="M-14 29v5m7-5v5" />
      <path d="M-44-30Q0-60 44-30" fill="none" />
      <path d="M-41-43h82" />
      {[-43, 0, 43].map((posisiX) => (
        <rect key={posisiX} x={posisiX - 4} y="-47" width="8" height="8" fill={warnaAksen} />
      ))}
    </g>,

    // 3: Cangkir kopi dan simbol kode Java
    <g transform="rotate(-7)">
      <path d="M28-10h9c23 0 15 34-10 30v-8c15 1 17-15 8-14h-7" fill="white" />
      <path d="M-33-13h65v19q0 26-24 28h-17Q-33 32-33 6Z" fill={warnaAksen} />
      <path d="M-42 32h84l-6 7h-72Z" fill="white" />
      <path
        d="M-14-22c-14-10 10-10 1-20M1-22c-14-10 10-10 1-23m14 23c-14-10 10-10 1-20"
        fill="none"
      />
      <path d="m-9-1-7 7 7 7M8-1l7 7-7 7M2-3-3 15" stroke="white" />
    </g>,

    // 4: Tiga komputer terhubung dalam jaringan
    <g transform="rotate(-4)">
      <path d="M0-12V6m-33 14V6h66v14" />
      {[
        [0, -24],
        [-33, 24],
        [33, 24],
      ].map(([posisiX, posisiY]) => (
        <g key={posisiX} transform={`translate(${posisiX} ${posisiY})`}>
          <rect x="-21" y="-15" width="42" height="29" rx="4" fill="white" />
          <path d="M-15-9h30V7h-30Z" fill={warnaAksen} />
          <path d="M-5 14v5h10v-5M-10 19h20" />
        </g>
      ))}
    </g>,

    // 5: Laptop dan kursor informatika
    <g transform="rotate(7)">
      <rect x="-38" y="-33" width="76" height="57" rx="6" fill={warnaAksen} />
      <rect x="-31" y="-26" width="62" height="43" rx="2" fill="white" />
      <path d="M-38 24h76l10 10q0 5-6 5h-84q-6 0-6-5Z" fill={warnaAksen} />
      <path d="M-10 30h20" />
      <path d="M-7-18 14-4 4-2 10 9 4 12-2 1-9 8Z" fill={warnaAksen} />
    </g>,
  ];

  return daftarIlustrasi[indeks];
}

/**
 * Komponen kartu sampul grafis untuk setiap kartu mata pelajaran.
 */
export function Cover({ art: indeks }) {
  const [warnaLatar, warnaAksen] = PALET_SAMPUL[indeks];

  return (
    <div className="cover" style={{ background: warnaLatar }} aria-hidden="true">
      <svg
        viewBox="-155 -63 310 126"
        stroke="#20324e"
        strokeWidth="2.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      >
        {/* Pola dekoratif latar belakang (dicerminkan pada indeks ganjil agar bervariasi) */}
        <g transform={indeks % 2 ? "scale(-1 1)" : ""}>
          <path
            d="M-150 25q22-26 38-12t-9 17q-16-12 37-29M95-14q30-20 44 4t23-3"
            stroke={warnaAksen}
            opacity=".65"
            strokeWidth="2"
            strokeDasharray="5 6"
          />
          <path
            d="M-78-22v-14m-7 7h14M83 19v12m-6-6h12M57-33l6-9m1 16 10-3M-63 22l-8 6"
            strokeWidth="2.4"
          />
          <circle cx="-100" cy="-8" r="3.2" fill={warnaAksen} stroke="none" />
          <circle cx="112" cy="11" r="4" stroke={warnaAksen} />
          <path d="m-101 37 8-5 6 4 8-5M96-31l7-5 6 5 7-5" stroke={warnaAksen} />
        </g>

        {/* Bayangan lembut di bawah ilustrasi utama */}
        <ellipse cy="46" rx="49" ry="5" fill={warnaAksen} opacity=".25" stroke="none" />

        {/* Ilustrasi utama mata pelajaran */}
        <g transform="scale(.91)">{gambarUtamaSampul(indeks, warnaAksen)}</g>
      </svg>
    </div>
  );
}
