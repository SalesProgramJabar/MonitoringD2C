# KPI Dashboard D2C Jabar 2026 — source code

File di folder ini adalah source code dashboard "Monitoring D2C Performance Regional Jabar" seperti yang berjalan di Claude.

| File | Isi |
|---|---|
| index.html | Struktur halaman: banner, header, filter (Branch, Cluster, Layanan), 6 tab |
| style.css | Seluruh tampilan (warna, tabel, kartu, grafik) |
| app.js | Pembaca data (loader), perhitungan KPI (calc), dan semua grafik/tabel (draw) |
| datasets.json | Daftar sumber data: ID Google Sheets dan range tiap dataset |
| history_jan_oct.csv | Rekap Jabar/branch/cluster Jan–Okt 2026 yang dipakai grafik tren |

Catatan: kode ini memakai runtime dashboard Claude (objek `dash`: `dash.loader`, `dash.calc`, `dash.draw`, `dash.data`, `dash.params`, `dash.setParams`) dan token warna/font dari runtime itu (`--color-*`, `--cds-*`). Untuk dijalankan di luar Claude (mis. GitHub Pages) perlu pengganti runtime `dash` dan file data snapshot.
