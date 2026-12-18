// Tarik data KPI D2C dari Google Sheets lalu tulis ulang file data dashboard.
// Dipakai oleh GitHub Actions (.github/workflows/update-data.yml).
//
//   node scripts/update-data.mjs                 -> ambil data dari Google Sheets API
//   node scripts/update-data.mjs --fixtures DIR  -> uji lokal tanpa internet
//
// Kredensial: env GOOGLE_SERVICE_ACCOUNT berisi isi file JSON service account.
// Daftar file per bulan: sources.json (tambahkan ID spreadsheet bulan baru di sana).

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data');
const mm = (m) => String(m).padStart(2, '0');
const args = process.argv.slice(2);
const FIX = args.includes('--fixtures') ? path.resolve(args[args.indexOf('--fixtures') + 1]) : null;

// Rentang yang sama dengan dashboard di Claude.
const R_JABAR = "'Ach Jabar'!A1:BE17";
const R_D2C_CUR = "'Ach D2C'!K5:CE119";
const R_NAMES_CUR = "'Ach D2C'!A5:A119";
const R_D2C_MONTH = "'Ach D2C'!K3:CF130";
const R_NAMES_MONTH = "'Ach D2C'!A5:A130";

// ---------- Google auth (service account, tanpa library tambahan) ----------
let token = null;
async function getToken() {
  if (token) return token;
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('Secret GOOGLE_SERVICE_ACCOUNT belum diisi.');
  const sa = JSON.parse(raw);
  const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  });
  const sig = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + sig }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error('Login Google gagal: ' + JSON.stringify(j));
  console.log('Login sebagai', sa.client_email);
  return (token = j.access_token);
}

// Ambil beberapa rentang dari satu spreadsheet. Nilai diambil apa adanya seperti tampil di sheet
// (FORMATTED_VALUE), sama dengan yang dibaca dashboard di Claude.
async function batchGet(id, ranges, label) {
  if (FIX) {
    return ranges.map((r) => {
      const f = path.join(FIX, `${label}_${rangeKey(r)}.json`);
      return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
    });
  }
  const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values:batchGet`);
  ranges.forEach((r) => url.searchParams.append('ranges', r));
  url.searchParams.set('valueRenderOption', 'FORMATTED_VALUE');
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + (await getToken()) } });
    if (res.ok) return (await res.json()).valueRanges.map((v) => v.values || []);
    const txt = await res.text();
    if (res.status === 403) throw new Error(`Tidak punya akses ke spreadsheet ${label} (${id}). Bagikan file ini ke email service account sebagai Viewer.`);
    if (attempt >= 3 || res.status < 500 && res.status !== 429) throw new Error(`Sheets API ${res.status} untuk ${label}: ${txt.slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 5000 * attempt));
  }
}
const rangeKey = (r) => ({ [R_JABAR]: 'jabar', [R_D2C_CUR]: 'd2c', [R_NAMES_CUR]: 'names', [R_D2C_MONTH]: 'd2cm', [R_NAMES_MONTH]: 'nm' }[r]);

// Rapikan: tiap baris sepanjang baris terpanjang (Sheets API membuang sel kosong di ujung).
const pad = (v) => { const w = Math.max(0, ...v.map((r) => r.length)); return v.map((r) => Array.from({ length: w }, (_, i) => r[i] ?? '')); };
const writeJson = (name, v) => fs.writeFileSync(path.join(DATA, name), JSON.stringify(v));

// ---------- Riwayat bulanan dari sheet Ach Jabar (kolom sama dengan loader 'nov' di app.js) ----------
const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).split(',').join('').replace('%', '').trim()); return Number.isFinite(n) ? n : null; };
function historyRows(month, v) {
  const rows = [];
  for (let i = 0; i < 13; i++) {
    const r = v[4 + i] || [];
    const level = i < 8 ? 'cluster' : i < 12 ? 'branch' : 'region';
    const name = String(r[0] || '').trim();
    if (!name) continue;
    rows.push({
      month, key: (level === 'cluster' ? 'C-' : level === 'branch' ? 'B-' : 'R-') + name, level, name,
      commit: num(r[1]), d2c: num(r[2]), target_so: num(r[11]), so: num(r[14]),
      target_recharge: num(r[36]), recharge: num(r[38]), target_renewal: num(r[37]), renewal: num(r[39]),
      total_score: num(r[55]), rank: null, target_postpaid: num(r[45]), postpaid: num(r[46]), postpaid_src: 'kpi',
    });
  }
  ['cluster', 'branch'].forEach((lv) => {
    const g = rows.filter((x) => x.level === lv).sort((a, b) => (b.total_score ?? -1) - (a.total_score ?? -1));
    g.forEach((x, k) => { x.rank = k + 1; });
  });
  return rows;
}
const COLS = ['month', 'key', 'level', 'name', 'commit', 'd2c', 'target_so', 'so', 'target_recharge', 'recharge', 'target_renewal', 'renewal', 'total_score', 'rank', 'target_postpaid', 'postpaid', 'postpaid_src'];
function parseCsv(txt) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (c === '"' && q && txt[i + 1] === '"') { cell += '"'; i++; }
    else if (c === '"') q = !q;
    else if (c === ',' && !q) { row.push(cell); cell = ''; }
    else if ((c === '\n' || c === '\r') && !q) { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cell); if (row.some((x) => x !== '')) rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x !== '')) rows.push(row);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
const csvCell = (x) => { if (x == null) return ''; const s = String(x); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

// ---------- Main ----------
async function main() {
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources.json'), 'utf8'));
  const months = Object.keys(src.months).map(Number).filter((m) => src.months[m]).sort((a, b) => a - b);
  const cur = months[months.length - 1];
  console.log(`Tahun ${src.year}, bulan berjalan ${cur}, ${months.length} file sumber.`);
  fs.mkdirSync(DATA, { recursive: true });

  const overrides = fs.existsSync(path.join(ROOT, 'overrides.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'overrides.json'), 'utf8')) : {};
  // Riwayat lama: bulan yang sudah ditutup (lebih lama dari bulan lalu) dikunci, tidak ditarik ulang,
  // kecuali sources.json berisi "refresh_all": true atau datanya belum ada.
  const histFile = path.join(ROOT, 'history.csv');
  const oldHist = fs.existsSync(histFile) ? parseCsv(fs.readFileSync(histFile, 'utf8')) : [];
  const history = [];
  const datasets = {
    nov: { json: 'data/nov.json' }, d2c: { json: 'data/d2c_nov.json' }, d2c_names: { json: 'data/d2c_names_nov.json' },
    history: { file: 'history.csv' },
  };

  for (const m of months) {
    const id = src.months[m], label = 'm' + mm(m);
    if (m === cur) {
      const [jab, d2c, names] = await batchGet(id, [R_JABAR, R_D2C_CUR, R_NAMES_CUR], label);
      if (!jab || !d2c || !names) throw new Error('Data bulan berjalan tidak lengkap.');
      if (!String((jab[4] || [])[0] || '').trim()) throw new Error('Sheet Ach Jabar bulan berjalan kosong; file lama tidak ditimpa.');
      writeJson('nov.json', pad(jab)); writeJson('d2c_nov.json', pad(d2c)); writeJson('d2c_names_nov.json', pad(names));
      console.log(`  ${label}: bulan berjalan, update sheet ${(jab[0] || [])[1] || '?'}`);
    } else if (!src.refresh_all && m < cur - 1 && oldHist.some((r) => Number(r.month) === m)
        && fs.existsSync(path.join(DATA, `d2c_m${mm(m)}.json`)) && fs.existsSync(path.join(DATA, `nm_m${mm(m)}.json`))) {
      history.push(...oldHist.filter((r) => Number(r.month) === m).map((r) => ({ ...r, month: m })));
      console.log(`  ${label}: dikunci (pakai data yang sudah ada)`);
    } else {
      const [jab, d2c, nm] = await batchGet(id, [R_JABAR, R_D2C_MONTH, R_NAMES_MONTH], label);
      if (d2c) writeJson(`d2c_m${mm(m)}.json`, pad(d2c));
      if (nm) writeJson(`nm_m${mm(m)}.json`, pad(nm));
      if (!jab) throw new Error(`Ach Jabar ${label} tidak ada.`);
      const rows = historyRows(m, jab);
      const ov = (overrides.history || {})[m] || {};
      rows.forEach((r) => Object.assign(r, ov[r.key] || {}));
      history.push(...rows);
      console.log(`  ${label}: ${rows.length} baris riwayat`);
    }
    if (m !== cur) {
      datasets['d2c_m' + mm(m)] = { json: `data/d2c_m${mm(m)}.json` };
      datasets['nm_m' + mm(m)] = { json: `data/nm_m${mm(m)}.json` };
    }
  }

  const order = { branch: 0, cluster: 1, region: 2 };
  history.sort((a, b) => a.month - b.month || order[a.level] - order[b.level]);
  fs.writeFileSync(path.join(ROOT, 'history.csv'), [COLS.join(','), ...history.map((r) => COLS.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n');
  fs.writeFileSync(path.join(ROOT, 'datasets.json'), JSON.stringify(datasets, null, 2) + '\n');
  const cfg = { year: src.year, cur, files: months.filter((m) => m !== cur).map((m) => src.months[m]) };
  fs.writeFileSync(path.join(ROOT, 'config.js'), '// Dibuat otomatis oleh scripts/update-data.mjs. Jangan diedit manual.\nwindow.KX_CONFIG = ' + JSON.stringify(cfg, null, 2) + ';\n');
  console.log('Selesai.');
}

main().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
