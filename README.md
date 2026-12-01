# KPI Dashboard D2C Jabar 2026 — GitHub Pages

## File repository
- `index.html` — struktur dashboard, viewport mobile, banner.
- `style.css` — tema mandiri dan tampilan responsif.
- `app.js` — perhitungan KPI, tabel, grafik, dan interaksi asli.
- `runtime.js` — pengganti runtime Claude: loader Google Sheets, dependency calculation, filter state, dan renderer.
- `boot.js` — menjalankan pemuatan data setelah seluruh skrip terpasang.
- `datasets.json` — ID/range Google Sheets.
- `history_jan_oct.csv` — data riwayat Januari–Oktober.
- Folder `Assets` yang sudah ada di repository — pertahankan file banner yang sebelumnya berhasil diunggah.

## Penting: akses sumber data
Dashboard mengambil data dari Google Sheets memakai endpoint Google Visualization (GViz). Agar dapat dibaca oleh GitHub Pages, setiap spreadsheet yang tercantum dalam `datasets.json` harus memiliki akses **Anyone with the link — Viewer** (atau dipublikasikan ke web). Jangan berikan akses Editor.

Jika spreadsheet tidak publik, dashboard akan menampilkan pesan bahwa data gagal dimuat. Atur akses pada masing-masing spreadsheet, lalu refresh dashboard.

## Cara memasang di GitHub
1. Unduh dan ekstrak ZIP ini.
2. Buka repository `SalesProgramJabar/MonitoringD2C`.
3. Unggah/ganti file `index.html`, `style.css`, `app.js`, `datasets.json`, `history_jan_oct.csv`, `README.md`.
4. Unggah file baru `runtime.js` dan `boot.js`.
5. Jangan hapus folder `Assets` yang sudah ada di repository; pastikan file `Dasbor Promosi Regional Jawa Barat.png` tetap di dalamnya.
6. Commit ke branch `main`.
7. Tunggu GitHub Pages selesai deploy, lalu buka URL dan lakukan hard refresh.

## Catatan
Source ini mempertahankan perhitungan dan komponen dashboard dari `app.js` asli. Runtime mandiri ini menggantikan API `dash` yang sebelumnya disediakan oleh Claude. D3.js dimuat dari CDN jsDelivr, sehingga browser memerlukan koneksi internet.
