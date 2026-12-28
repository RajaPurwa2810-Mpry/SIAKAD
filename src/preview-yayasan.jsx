// Titik masuk React khusus untuk pratinjau lokal Yayasan (npm run preview:yayasan).

import { createRoot } from "react-dom/client";
import DashboardYayasan from "./yayasan/DashboardYayasan.jsx";

createRoot(document.getElementById("app")).render(
  <DashboardYayasan mode="preview" namaPengguna="Ayu Wijaya" peran="Yayasan" demo={false} />,
);
