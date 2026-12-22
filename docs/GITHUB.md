# Berbagi kode lewat GitHub

## Raja sebagai pemilik proyek

1. Ekstrak ZIP. Buka folder yang langsung berisi package.json di VS Code. Buka Terminal lalu New Terminal. Pastikan Git dan Node.js 24 tersedia dengan git --version dan node --version.
2. Buka https://github.com/new, beri nama siakad-pkl dan pilih Private. Buat repositori kosong tanpa README, lisensi, dan .gitignore tambahan. Berkas lokal sudah tersedia.
3. Jalankan perintah berikut dari folder proyek. Ganti NAMA_AKUN dengan nama pengguna GitHub pemilik. Jika Git meminta identitas, atur nama dan email commit milikmu sesuai akun GitHub sebelum mengulang commit.

```bash
git init -b main
git add .
git status
```

Periksa daftar berkas. Pastikan src, db/rancangan.sql, docs, tests, package-lock.json, aplikasi.js dan .gitignore disertakan. Jangan teruskan bila ada .env asli, node_modules, data sekolah, database, kunci pribadi, atau kata sandi.

```bash
git commit -m "SIAKAD 0.2.0 - keanggotaan kelas dan akses wali"
git remote add origin https://github.com/NAMA_AKUN/siakad-pkl.git
git push -u origin main
```

4. Ikuti autentikasi resmi GitHub bila diminta. Pada repositori buka Settings, Collaborators, Add people. Masukkan username teman, pastikan identitasnya benar dan undang. Minta teman menerima undangan.
5. Jika repositori sudah dibuat atau berisi kode, gunakan git clone dahulu dan buat branch perubahan. Jangan memaksa push ke riwayat yang berbeda.

## Teman sebagai kolaborator

Setelah menerima undangan, gunakan Code lalu Download ZIP untuk mencoba sekali saja. Untuk kolaborasi, salin URL HTTPS dari Code dan jalankan langkah berikut.

```bash
git clone https://github.com/NAMA_AKUN/siakad-pkl.git
cd siakad-pkl
npm ci
npm test
npm start
```

Buka http://127.0.0.1:3000. Hentikan server dengan Ctrl+C. Database uji dibuat terpisah di setiap laptop. Melakukan clone tidak mengunduh data simulasi milik teman.

## Perubahan berikutnya

```bash
git switch main
git pull --ff-only origin main
git switch -c fitur/login
```

Sesudah mengedit sumber, jalankan langkah berikut. Ganti nama branch dan pesan sesuai pekerjaan. Gunakan git status sebelum commit.

```bash
npm run build
npm test
git add .
git status
git commit -m "Tambah login berbasis sesi"
git push -u origin fitur/login
```

Buka pull request ke main, minta teman memeriksa, lalu gabungkan setelah uji lulus. Jangan edit aplikasi.js manual saat konflik. Selesaikan konflik pada src, bangun ulang dan commit hasil build. Setelah perubahan digabung, kembali ke main lalu jalankan git pull --ff-only origin main. Ulangi npm ci jika package-lock.json berubah.

Rujukan resmi GitHub

- https://docs.github.com/en/get-started/start-your-journey/creating-a-repository-for-your-project-on-github
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/inviting-collaborators-to-a-personal-repository
- https://docs.github.com/en/repositories/creating-and-managing-repositories/cloning-a-repository
- https://docs.github.com/en/get-started/using-github/github-flow
