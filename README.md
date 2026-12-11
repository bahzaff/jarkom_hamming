# Hamming Quest — Materi & Game (Mode Clueless)

Media pembelajaran dan game interaktif untuk memahami **Hamming Code (7,4)**, **Syndrome Decoding**, dan **Hamming Distance** dalam **Mode Clueless** (tanpa petunjuk otomatis, murni hitung manual).

Dibangun dengan **Vite** + **Tailwind CSS v3**.

## Fitur

- **Materi Interaktif**: Ringkasan konsep Hamming (7,4), Syndrome, dan Hamming Distance lengkap dengan contoh.
- **Misi 1 — Hamming (7,4)**: Menyusun bit paritas (`P1`, `P2`, `P4`) pada diagram Venn hingga setiap lingkaran berparitas genap.
- **Misi 2 — Syndrome**: Menemukan dan memperbaiki 1 bit yang error menggunakan papan coretan syndrome (`S4 S2 S1`).
- **Misi 3 — Hamming Distance**: Membandingkan sinyal rusak dengan 3 kandidat codeword valid untuk menemukan kode asli (`d = 1`).
- **Statistik & Skor**: Melacak skor, akurasi, jumlah jawaban benar, streak, dan total percobaan.

## Struktur Proyek

```text
.
├── index.html           # Entry HTML utama
├── public/
│   └── favicon.svg      # Ikon tab browser
├── src/
│   ├── main.js          # Logika Hamming (7,4), generator soal, dan render UI
│   └── styles.css       # Tailwind directives & styling kustom anti-glitch
├── package.json         # Dependencies & scripts npm
├── vite.config.js       # Konfigurasi Vite (base: './')
├── tailwind.config.js   # Konfigurasi tema Tailwind CSS v3
├── postcss.config.js    # Konfigurasi PostCSS
├── .gitignore
├── LICENSE
└── README.md
```

## Menjalankan Secara Lokal

Pastikan Node.js (v18+) sudah terpasang:

```bash
# Install dependencies
npm install

# Jalankan dev server
npm run dev

# Build untuk production (output di folder dist/)
npm run build

# Preview hasil build production
npm run preview
```

## Cara Upload ke GitHub & Deploy

### 1. Push ke GitHub

```bash
git init
git add .
git commit -m "Initial commit: Hamming Quest (Vite + Tailwind)"
git branch -M main
git remote add origin https://github.com/<username>/<nama-repo>.git
git push -u origin main
```

### 2. Deploy

- **Vercel** *(paling praktis)*: Import repo GitHub ini — Vite terdeteksi otomatis (`Build Command: npm run build`, `Output Directory: dist`), lalu klik **Deploy**.
- **Netlify**: Import repo GitHub ini, isi `Build command: npm run build` dan `Publish directory: dist`, lalu klik **Deploy**.
- **GitHub Pages**: Aktifkan GitHub Actions di *Settings → Pages → Source: GitHub Actions* untuk build dan deploy folder `dist/`.

## Lisensi

Proyek ini dirilis di bawah lisensi [MIT](./LICENSE).
