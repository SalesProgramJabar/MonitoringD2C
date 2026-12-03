# Monitoring D2C Regional Jawa Barat

Dashboard statis GitHub Pages. Data KPI bersumber dari 11 workbook Excel 2026 pada sheet `Ach Jabar` dan `Ach D2C` saja. Data diekspor menjadi JSON lokal di folder `data/`, sehingga dashboard tidak membutuhkan akses publik Google Sheets.

## Deploy
1. Upload seluruh isi folder ini ke root repository GitHub (termasuk folder `data/`).
2. Pastikan `index.html`, `app.js`, `runtime.js`, `boot.js`, `style.css`, `datasets.json`, `history_jan_oct.csv`, dan `data/` berada pada level root yang sama.
3. Tunggu GitHub Pages selesai deploy, lalu refresh browser dengan Ctrl+F5.

Data asli Excel tidak diubah. Rumus/hasil formula yang tersimpan dalam workbook dibaca dari nilai hasil kalkulasi yang tersedia.
