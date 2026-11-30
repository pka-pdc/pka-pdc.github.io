# PDC PKA – aplikasi web (PWA)

Portal People Development Center PT Putera Kontrindo Abadi yang bisa dipasang di HP dan laptop.

- `index.html` – halaman aplikasi
- `app.js` – menu internal: Dashboard, Aktivitas Harian, Agenda & Planning, Kompetensi Karyawan, Pengaturan
- `manifest.webmanifest` – nama, ikon, dan warna aplikasi
- `sw.js` – penyimpanan offline (naikkan versi `CACHE` setiap ada perubahan isi)
- `pka-*.jpg`, `icon-*.png`, `maskable-512.png`, `apple-touch-icon.png` – foto dan ikon
- `Code.gs` – backend Google Sheets + Apps Script (cara pasang ada di bagian atas file)

Hosting: GitHub Pages (Settings → Pages → Deploy from a branch → `main` / root).

Selama `API_URL` di `app.js` kosong, aplikasi berjalan dalam mode contoh: data hanya tersimpan di perangkat masing-masing. Setelah `Code.gs` di-deploy sebagai Web App, isi `API_URL` dengan URL yang berakhiran `/exec` supaya semua pengguna memakai data yang sama.
