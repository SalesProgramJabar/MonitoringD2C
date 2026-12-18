# Monitoring D2C Regional Jawa Barat

Dashboard statis untuk GitHub Pages. Data KPI diambil dari Google Sheets KPI D2C per bulan (Linktree M.GTM_JBR), sheet `Ach Jabar` dan `Ach D2C`. Data diperbarui otomatis setiap hari lewat GitHub Actions.

## Cara kerja update otomatis

1. Setiap hari jam 07:00 WIB, workflow `.github/workflows/update-data.yml` menjalankan `scripts/update-data.mjs`.
2. Script membaca daftar file di `sources.json`, lalu menarik data lewat Google Sheets API memakai service account.
3. Script menulis ulang `data/*.json`, `history.csv`, `datasets.json` dan `config.js`, lalu commit. GitHub Pages ikut ter-deploy ulang.
4. Kalau data tidak berubah, tidak ada commit.

Bulan yang ditarik ulang setiap hari hanya **bulan berjalan dan satu bulan sebelumnya**. Bulan yang lebih lama dikunci supaya angka yang sudah divalidasi tidak berubah diam-diam. Untuk menarik ulang semua bulan, tambahkan `"refresh_all": true` di `sources.json`, jalankan workflow sekali, lalu hapus lagi.

## Setup sekali saja

1. **Buat service account Google**
   - Buka https://console.cloud.google.com, buat project (atau pakai yang ada).
   - Menu *APIs & Services → Library*, aktifkan **Google Sheets API**.
   - Menu *IAM & Admin → Service Accounts → Create service account*. Nama bebas, tanpa role.
   - Buka service account itu, tab *Keys → Add key → Create new key → JSON*. File JSON akan terunduh.
2. **Beri akses ke sheet.** Salin email service account (format `nama@project.iam.gserviceaccount.com`). Bagikan setiap spreadsheet KPI D2C bulanan ke email itu sebagai **Viewer**.
3. **Simpan kunci di GitHub.** Repo → *Settings → Secrets and variables → Actions → New repository secret*. Nama: `GOOGLE_SERVICE_ACCOUNT`. Isi: seluruh isi file JSON tadi.
4. **Izinkan workflow menulis.** Repo → *Settings → Actions → General → Workflow permissions* → pilih **Read and write permissions**.
5. **Coba jalankan.** Tab *Actions → Update data dashboard → Run workflow*. Kalau gagal, buka log-nya; pesan error ditulis dalam bahasa Indonesia.

## Setiap awal bulan

Tambahkan ID spreadsheet bulan baru di `sources.json` (ID = bagian URL di antara `/d/` dan `/edit`), lalu bagikan file itu ke email service account. Bulan dengan nomor terbesar otomatis menjadi bulan berjalan.

Untuk tahun baru, ganti `"year"` dan isi ulang daftar `"months"`.

## File

- `index.html`, `style.css`, `app.js`, `runtime.js`, `boot.js`: dashboard.
- `config.js`: bulan berjalan dan daftar file bulanan (dibuat otomatis, jangan diedit).
- `datasets.json`: peta sumber data (dibuat otomatis).
- `history.csv`: riwayat per bulan per wilayah (dibuat otomatis).
- `data/`: salinan rentang sheet dalam JSON (dibuat otomatis).
- `sources.json`: daftar ID spreadsheet per bulan (**diedit manual**).
- `overrides.json`: penimpaan manual untuk riwayat, saat ini Postpaid November dari file Halo (**diedit manual**).

## Uji lokal

```
GOOGLE_SERVICE_ACCOUNT="$(cat kunci.json)" node scripts/update-data.mjs
python3 -m http.server 8000
```
Lalu buka http://localhost:8000.
