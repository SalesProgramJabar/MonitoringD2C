// ---------- Data: loaders ----------
dash.loader('nov', {
  description: 'Sheet Ach Jabar: baris 5-12 cluster, 13-16 branch, 17 Jabar. Teks angka (koma, %) diubah jadi angka.',
  fn: ({answer}) => {
    const v = (answer && (answer.values || (answer.content && answer.content.values))) || null;
    if (!v) throw new Error('Jawaban Google Sheets tidak berisi values.');
    const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).split(',').join('').replace('%', '').trim()); return Number.isFinite(n) ? n : null; };
    const update = String((v[0] || [])[1] || '');
    const branchOf = ['BANDUNG', 'BANDUNG', 'CIREBON', 'CIREBON', 'SOREANG', 'SOREANG', 'TASIKMALAYA', 'TASIKMALAYA'];
    const rows = [];
    for (let i = 0; i < 13; i++) {
      const r = v[4 + i] || [];
      const level = i < 8 ? 'cluster' : (i < 12 ? 'branch' : 'region');
      const name = String(r[0] || '').trim();
      if (!name) continue;
      rows.push({
        key: (level === 'cluster' ? 'C-' : level === 'branch' ? 'B-' : 'R-') + name, level, name,
        branch: i < 8 ? branchOf[i] : (level === 'branch' ? name : ''), update,
        commit: num(r[1]), d2c: num(r[2]), target_byu: num(r[9]), target_simpati: num(r[10]), target_so: num(r[11]),
        so_byu: num(r[12]), so_simpati: num(r[13]), so: num(r[14]), ns_score_pct: num(r[17]),
        eco_target_school: num(r[20]), eco_target_gov: num(r[21]), eco_target_ip: num(r[22]), eco_target_com: num(r[23]),
        eco_so_school: num(r[25]), eco_so_gov: num(r[26]), eco_so_ip: num(r[27]), eco_so_com: num(r[28]),
        target_recharge: num(r[36]), target_renewal: num(r[37]), recharge: num(r[38]), renewal: num(r[39]),
        target_postpaid: num(r[45]), postpaid: num(r[46]), target_orbit: num(r[50]), orbit: num(r[51]),
        total_score: num(r[55]), rank_sheet: num(r[56])
      });
    }
    return {data: rows, columns: Object.keys(rows[0] || {key: 1}), meta: [{label: 'Tanggal update di sheet', value: update}]};
  }
});

dash.loader('d2c', {
  description: 'Sheet Ach D2C kolom K-CE (tanpa kontak pribadi). Satu baris per D2C, nomor baris dipakai untuk mencocokkan nama.',
  fn: ({answer}) => {
    const v = (answer && (answer.values || (answer.content && answer.content.values))) || null;
    if (!v) throw new Error('Jawaban Google Sheets tidak berisi values.');
    const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).split(',').join('').replace('%', '').trim()); return Number.isFinite(n) ? n : null; };
    const rows = [];
    v.forEach((r, i) => {
      const cluster = String(r[1] || '').trim();
      if (!cluster) return;
      rows.push({
        row: i, branch: String(r[0] || '').trim(), cluster, tl: String(r[3] || '').trim(),
        target_byu: num(r[26]), target_simpati: num(r[27]), target_so: num(r[28]), so_byu: num(r[29]), so_simpati: num(r[30]), so: num(r[31]),
        eco_target_school: num(r[37]), eco_target_gov: num(r[38]), eco_target_ip: num(r[39]), eco_target_com: num(r[40]),
        eco_so_school: num(r[41]), eco_so_gov: num(r[42]), eco_so_ip: num(r[43]), eco_so_com: num(r[44]),
        target_recharge: num(r[50]), target_renewal: num(r[51]), recharge: num(r[52]), renewal: num(r[53]),
        target_postpaid: num(r[59]), postpaid: num(r[60]), target_orbit: num(r[64]), orbit: num(r[65]),
        total_score: num(r[69]), rank_sheet: num(r[70]), status: String(r[72] || '').trim()
      });
    });
    return {data: rows, columns: Object.keys(rows[0] || {row: 1})};
  }
});

dash.loader('d2c_names', {
  description: 'Kolom nama D2C (A5:A119). Nomor baris dipakai untuk mencocokkan dengan data KPI D2C.',
  fn: ({answer}) => {
    const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
    return {data: v.map((r, i) => ({row: i, name: String((r || [])[0] || '').trim()})), columns: ['row', 'name']};
  }
});

// ---------- Bulan berjalan (ganti saat file bulan baru masuk) ----------
const KX_CFG = window.KX_CONFIG || {};
const KX_YEAR = KX_CFG.year || 2026;
const KX_CUR = KX_CFG.cur || 12;
const KX_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const KX_MON_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// ---------- Data: calculations ----------
dash.calc('kpi_nov', {
  title: 'KPI November per wilayah dan layanan',
  description: 'Capaian = realisasi ÷ target. Ecosystem = jumlah realisasi 4 segmen (tiap segmen maks. target) ÷ total target. Renewal (layanan) = rata-rata Recharge (maks. 120%) dan Renewal. Poin = kontribusi ke Total Score.',
  inputs: ['nov'],
  fn: (nov) => {
    const r1 = (x) => (x == null || !Number.isFinite(x)) ? null : Math.round(x * 10) / 10;
    const pct = (a, t) => (a == null || !t) ? null : r1(a / t * 100);
    const rows = nov.map((r) => {
      const segT = [r.eco_target_school, r.eco_target_gov, r.eco_target_ip, r.eco_target_com];
      const segA = [r.eco_so_school, r.eco_so_gov, r.eco_so_ip, r.eco_so_com];
      const tSum = segT.reduce((s, x) => s + (x || 0), 0);
      const eco = tSum ? segA.reduce((s, a, i) => s + Math.min(a || 0, segT[i] || 0), 0) / tSum * 100 : null;
      const rech = r.target_recharge ? r.recharge / r.target_recharge * 100 : null;
      const ren = r.target_renewal ? r.renewal / r.target_renewal * 100 : null;
      const post = r.target_postpaid ? r.postpaid / r.target_postpaid * 100 : null;
      const orb = r.target_orbit ? r.orbit / r.target_orbit * 100 : null;
      return {
        key: r.key, level: r.level, name: r.name, branch: r.branch,
        commit: r.commit, d2c: r.d2c, target_so: r.target_so, so: r.so, gap_so: (r.so != null && r.target_so != null) ? r.so - r.target_so : null,
        target_byu: r.target_byu, so_byu: r.so_byu, target_simpati: r.target_simpati, so_simpati: r.so_simpati,
        target_recharge: r.target_recharge, recharge: r.recharge, target_renewal: r.target_renewal, renewal: r.renewal,
        target_postpaid: r.target_postpaid, postpaid: r.postpaid, target_orbit: r.target_orbit, orbit: r.orbit,
        eco_target_school: r.eco_target_school, eco_target_gov: r.eco_target_gov, eco_target_ip: r.eco_target_ip, eco_target_com: r.eco_target_com,
        eco_so_school: r.eco_so_school, eco_so_gov: r.eco_so_gov, eco_so_ip: r.eco_so_ip, eco_so_com: r.eco_so_com,
        so_vs_target: pct(r.so, r.target_so), byu_pct: pct(r.so_byu, r.target_byu), simpati_pct: pct(r.so_simpati, r.target_simpati),
        eco_pct: r1(eco), recharge_pct: r1(rech), renewal_pct: r1(ren), renewal_idx: (rech == null || ren == null) ? null : r1((Math.min(rech, 120) + ren) / 2),
        postpaid_pct: r1(post), orbit_pct: r1(orb), so_per_d2c: r.d2c ? Math.round(r.so / r.d2c) : null,
        pts_ns: r1(r.ns_score_pct * 0.5), pts_recharge: r1(Math.min(rech || 0, 120) * 0.2), pts_renewal: r1((ren || 0) * 0.2),
        pts_postpaid: r1(Math.min(post || 0, 120) * 0.05), pts_orbit: r1(Math.min(orb || 0, 120) * 0.05),
        total_sheet: r.total_score,
        total_score: (() => {
          const tcalc = (r.ns_score_pct || 0) * 0.5 + Math.min(rech || 0, 120) * 0.2 + (ren || 0) * 0.2 + Math.min(post || 0, 120) * 0.05 + Math.min(orb || 0, 120) * 0.05;
          return (r.total_score != null && Math.abs(r.total_score - tcalc) <= 1) ? r.total_score : r1(tcalc);
        })()
      };
    });
    for (const lv of ['cluster', 'branch']) {
      const g = rows.filter((r) => r.level === lv);
      const byScore = g.slice().sort((a, b) => (b.total_score ?? -1) - (a.total_score ?? -1));
      const byTarget = g.slice().sort((a, b) => (b.so_vs_target ?? -1) - (a.so_vs_target ?? -1));
      g.forEach((r) => { r.rank_score = byScore.indexOf(r) + 1; r.rank_target = byTarget.indexOf(r) + 1; });
    }
    return rows;
  }
});

dash.calc('d2c_kpi', {
  title: 'KPI November per D2C',
  description: 'Nama dicocokkan per nomor baris. New Sales D2C = SO ÷ 400 (benchmark score resmi). Ecosystem dan Renewal dihitung seperti di tingkat cluster. Hanya D2C berstatus Aktif yang masuk ranking.',
  inputs: ['d2c', 'd2c_names'],
  fn: (d2c, names) => {
    const r1 = (x) => (x == null || !Number.isFinite(x)) ? null : Math.round(x * 10) / 10;
    const nm = new Map(names.map((n) => [n.row, n.name]));
    return d2c.map((r) => {
      const segT = [r.eco_target_school, r.eco_target_gov, r.eco_target_ip, r.eco_target_com];
      const segA = [r.eco_so_school, r.eco_so_gov, r.eco_so_ip, r.eco_so_com];
      const tSum = segT.reduce((s, x) => s + (x || 0), 0);
      const rech = r.target_recharge ? r.recharge / r.target_recharge * 100 : null;
      const ren = r.target_renewal ? r.renewal / r.target_renewal * 100 : null;
      return {
        key: 'D-' + r.row, name: nm.get(r.row) || '', branch: r.branch, cluster: r.cluster, tl: r.tl, active: r.status === 'Aktif',
        so: r.so, target_so: r.target_so, ns_bench: r1((r.so || 0) / 400 * 100),
        eco_pct: tSum ? r1(segA.reduce((s, a, i) => s + Math.min(a || 0, segT[i] || 0), 0) / tSum * 100) : null,
        recharge: r.recharge, renewal: r.renewal, recharge_pct: r1(rech), renewal_pct: r1(ren),
        renewal_idx: (rech == null || ren == null) ? null : r1((Math.min(rech, 120) + ren) / 2),
        postpaid: r.postpaid, postpaid_pct: r.target_postpaid ? r1(r.postpaid / r.target_postpaid * 100) : null,
        orbit: r.orbit, orbit_pct: r.target_orbit ? r1(r.orbit / r.target_orbit * 100) : null,
        total_score: r.total_score
      };
    });
  }
});

dash.calc('trend_all', {
  title: 'SO, Target SO dan Total Score per bulan',
  description: 'Bulan sebelumnya dari file riwayat, bulan berjalan dari sheet berjalan (Total Score dikoreksi bila rollup sheet tidak memakai batas 120%). Satu baris per wilayah per bulan.',
  inputs: ['history', 'kpi_nov'],
  fn: (history, nov) => {
    const names = KX_MON;
    const rows = history.filter((r) => Number(r.month) < KX_CUR).map((r) => ({key: r.key, level: r.level, name: r.name, month: Number(r.month), so: Number(r.so), target_so: Number(r.target_so), total_score: Number(r.total_score), partial: false}));
    nov.forEach((r) => rows.push({key: r.key, level: r.level, name: r.name, month: KX_CUR, so: r.so, target_so: r.target_so, total_score: r.total_score, partial: true}));
    return rows.sort((a, b) => a.month - b.month).map((r) => ({...r, id: r.key + '|' + r.month, label: names[r.month - 1]}));
  }
});

dash.calc('mom_all', {
  title: 'Perubahan bulan berjalan vs bulan sebelumnya per wilayah',
  description: 'Selisih Total Score (poin) dan perubahan SO (%) dari bulan sebelumnya ke bulan berjalan. Bulan berjalan belum genap sebulan.',
  inputs: ['history', 'kpi_nov'],
  fn: (history, nov) => nov.map((n) => {
    const o = history.find((r) => Number(r.month) === KX_CUR - 1 && r.key === n.key);
    if (!o) return {key: n.key, score_oct: null, score_change: null, so_oct: null, so_change_pct: null};
    const so = Number(o.so), sc = Number(o.total_score);
    return {key: n.key, score_oct: sc, score_change: Math.round((n.total_score - sc) * 10) / 10, so_oct: so, so_change_pct: so ? Math.round((n.so / so - 1) * 1000) / 10 : null};
  })
});

// ---------- Helpers ----------
const KX = window.KX = (() => {
  const SV = [
    {id: 'total', label: 'Total Score', f: 'total_score', d: 'total_score'},
    {id: 'ns', label: 'New Sales', f: 'so_vs_target', d: 'ns_bench'},
    {id: 'eco', label: 'Ecosystem', f: 'eco_pct', d: 'eco_pct'},
    {id: 'renewal', label: 'Renewal', f: 'renewal_idx', d: 'renewal_idx'},
    {id: 'postpaid', label: 'Postpaid', f: 'postpaid_pct', d: 'postpaid_pct'},
    {id: 'orbit', label: 'Orbit', f: 'orbit_pct', d: 'orbit_pct'}
  ];
  const tc = (s) => String(s || '').toLowerCase().split(' ').map((w) => w ? w.charAt(0).toUpperCase() + w.slice(1) : w).join(' ');
  const fn = (v) => v == null ? '—' : d3.format(',')(Math.round(v));
  const fp = (v) => v == null ? '—' : d3.format(',.1f')(v) + '%';
  const frp = (v) => v == null ? '—' : 'Rp ' + d3.format(',')(Math.round(v));
  const fshort = (v) => v == null ? '—' : d3.format('.3~s')(v).replace('G', 'M');
  const st = (v) => v == null ? 'bad' : v >= 100 ? 'ok' : v >= 70 ? 'warn' : 'bad';
  const params = () => { const p = dash.params() || {}; return {branch: p.branch || '', cluster: p.cluster || '', service: p.service || 'total'}; };
  const svc = () => SV.find((s) => s.id === params().service) || SV[0];
  const scopeKey = () => { const p = params(); return p.cluster ? 'C-' + p.cluster : p.branch ? 'B-' + p.branch : 'R-JABAR'; };
  const scopeName = () => { const p = params(); return p.cluster ? 'Cluster ' + tc(p.cluster) : p.branch ? 'Branch ' + tc(p.branch) : 'Jabar'; };
  const kpi = () => dash.data('kpi_nov');
  const row = (key) => { const d = kpi(); return d.status === 'ok' ? d.data.find((r) => r.key === key) : null; };
  const clusters = () => { const d = kpi(); if (d.status !== 'ok') return []; const p = params(); return d.data.filter((r) => r.level === 'cluster' && (!p.branch || r.branch === p.branch)); };
  const mk = (tag, text, src, field, where, cls) => { const e = document.createElement(tag); e.textContent = text; if (src) { e.dataset.source = src; e.dataset.field = field; if (where) e.dataset.where = where; } if (cls) e.className = cls; return e; };
  const tip = (wrap) => {
    const t = document.createElement('div'); t.className = 'kx-tip'; wrap.appendChild(t);
    return {
      show(ev, text) { const r = wrap.getBoundingClientRect(); t.textContent = text; t.style.display = 'block'; let x = ev.clientX - r.left + 12; const y = ev.clientY - r.top + 12; const w = t.offsetWidth; if (x + w > wrap.clientWidth) x = Math.max(0, x - w - 24); t.style.left = x + 'px'; t.style.top = y + 'px'; },
      hide() { t.style.display = 'none'; }
    };
  };
  const pick = (r) => { if (r.level === 'region') dash.setParams({branch: null, cluster: null}); else if (r.level === 'branch') dash.setParams({branch: r.name, cluster: null}); else dash.setParams({branch: r.branch, cluster: r.name}); };
  const pill = (v) => {
    const s = document.createElement('span'); s.className = 'kx-pill kx-grad'; s.textContent = fp(v);
    if (v == null || !Number.isFinite(v)) { s.classList.add('nd'); return s; }
    // Gradasi: merah pekat di 0% -> merah muda mendekati 50%; hijau muda di 50% -> hijau pekat di 100% ke atas
    const red = v < 50; const t = red ? (50 - Math.max(v, 0)) / 50 : Math.min(v - 50, 50) / 50;
    const pctMix = Math.round(16 + t * 72);
    s.style.backgroundColor = `color-mix(in srgb, ${red ? '#c62828' : '#1f8a3b'} ${pctMix}%, #ffffff)`;
    s.style.color = pctMix >= 52 ? '#ffffff' : (red ? '#9f1d1d' : '#17652c');
    return s;
  };
  const empty = (el, d, what) => { el.replaceChildren(mk('div', d.status === 'error' ? what + ' gagal dimuat.' : 'Memuat…', null, null, null, 'kx-empty')); };
  return {SV, tc, fn, fp, frp, fshort, st, params, svc, scopeKey, scopeName, kpi, row, clusters, mk, tip, pick, pill, empty};
})();

// ---------- Controls (listen only) ----------
document.querySelectorAll('#reset').forEach((b) => b.addEventListener('click', () => dash.resetParams()));
const kxShowTab = (id) => {
  document.querySelectorAll('.kx-tab').forEach((s) => { s.hidden = s.id !== id; });
  document.querySelectorAll('.kx-tabs button').forEach((b) => { b.className = b.dataset.tab === id ? 'on' : ''; b.setAttribute('aria-selected', b.dataset.tab === id ? 'true' : 'false'); });
  dash.setLink(id);
};
document.querySelectorAll('.kx-tabs button').forEach((b) => b.addEventListener('click', () => kxShowTab(b.dataset.tab)));
if (location.hash && document.getElementById(location.hash.slice(1)) && location.hash.slice(1).indexOf('t-') === 0) kxShowTab(location.hash.slice(1));
let kxPrintState = null;
window.addEventListener('beforeprint', () => { if (kxPrintState) return; kxPrintState = [...document.querySelectorAll('.kx-tab')].map((s) => [s, s.hidden]); kxPrintState.forEach(([s]) => { s.hidden = false; }); });
window.addEventListener('afterprint', () => { if (!kxPrintState) return; kxPrintState.forEach(([s, h]) => { s.hidden = h; }); kxPrintState = null; });

// ---------- Header ----------
const kxFormatUpdateDate = (value) => {
  if (value == null || String(value).trim() === '') return '—';
  const raw = String(value).trim();
  // Google Sheets / Excel date serial: 46356 = 30 November 2026.
  if (/^\d+(?:\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (Number.isFinite(serial) && serial > 0 && serial < 100000) {
      const date = new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86400000));
      return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
    }
  }
  // Keep already formatted text dates; normalize ISO dates to Indonesian format.
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const date = new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
  }
  return raw;
};
dash.draw('upd', (el) => {
  const d = dash.data('nov');
  el.textContent = d.status === 'ok' && d.data.length ? kxFormatUpdateDate(d.data[0].update) : '—';
});
dash.draw('scope-name', (el) => { el.textContent = KX.scopeName(); });
dash.draw('svc-name', (el) => { el.textContent = 'Layanan: ' + KX.svc().label; });

dash.draw('status-badge', (el) => {
  const r = KX.row(KX.scopeKey());
  el.replaceChildren();
  if (!r) return;
  const s = KX.st(r.total_score);
  const b = KX.mk('span', '', null, null, null, 'kx-badge ' + s);
  b.append(document.createElement('i'), document.createTextNode(s === 'ok' ? 'On track' : s === 'warn' ? 'Perlu perhatian' : 'Kritis'));
  const sub = KX.mk('span', '', null, null, null, 'kx-badge-sub');
  sub.append(document.createTextNode('Total Score '), KX.mk('span', KX.fp(r.total_score), 'kpi_nov', 'total_score', 'key=' + r.key));
  el.append(b, sub);
});

dash.draw('lead', (el) => {
  const r = KX.row(KX.scopeKey());
  el.replaceChildren();
  if (!r) { el.textContent = '—'; return; }
  const w = 'key=' + r.key;
  const svcs = [['New Sales', 'so_vs_target'], ['Ecosystem', 'eco_pct'], ['Recharge', 'recharge_pct'], ['Renewal', 'renewal_pct'], ['Postpaid', 'postpaid_pct'], ['Orbit', 'orbit_pct']].filter(([, f]) => r[f] != null).sort((a, b) => r[b[1]] - r[a[1]]);
  const best = svcs[0], worst = svcs[svcs.length - 1];
  el.append(KX.scopeName() + ' mencapai Total Score ', KX.mk('b', KX.fp(r.total_score), 'kpi_nov', 'total_score', w), '. SO perdana ', KX.mk('b', KX.fn(r.so), 'kpi_nov', 'so', w), ' dari target ', KX.mk('b', KX.fn(r.target_so), 'kpi_nov', 'target_so', w), ' (', KX.mk('b', KX.fp(r.so_vs_target), 'kpi_nov', 'so_vs_target', w), '). Layanan terkuat ' + best[0] + ' (', KX.mk('b', KX.fp(r[best[1]]), 'kpi_nov', best[1], w), '), terlemah ' + worst[0] + ' (', KX.mk('b', KX.fp(r[worst[1]]), 'kpi_nov', worst[1], w), ').');
});

// ---------- Filters ----------
dash.draw('f-branch', (sel) => {
  const d = KX.kpi(); const p = KX.params();
  const br = d.status === 'ok' ? d.data.filter((r) => r.level === 'branch') : [];
  sel.replaceChildren(new Option('Semua branch', ''), ...br.map((r) => new Option(KX.tc(r.name), r.name)));
  sel.value = p.branch;
  sel.onchange = () => dash.setParams({branch: sel.value || null, cluster: null});
});
dash.draw('f-cluster', (sel) => {
  const p = KX.params(); const cl = KX.clusters();
  sel.replaceChildren(new Option('Semua cluster', ''), ...cl.map((r) => new Option(KX.tc(r.name), r.name)));
  sel.value = p.cluster;
  sel.onchange = () => { const r = cl.find((c) => c.name === sel.value); dash.setParams(r ? {cluster: r.name, branch: r.branch} : {cluster: null}); };
});
dash.draw('f-service', (sel) => {
  sel.replaceChildren(...KX.SV.map((s) => new Option(s.label, s.id)));
  sel.value = KX.params().service;
  sel.onchange = () => dash.setParams({service: sel.value === 'total' ? null : sel.value});
});

// ---------- KPI cards ----------
const kxCard = (name, field, fmt, cls) => dash.draw(name, (el) => {
  const r = KX.row(KX.scopeKey());
  el.replaceChildren();
  if (!r) { el.textContent = '—'; return; }
  el.append(KX.mk('span', fmt(r[field], r), 'kpi_nov', field, 'key=' + r.key, cls ? cls(r[field], r) : ''));
});
kxCard('k-score', 'total_score', KX.fp);
kxCard('k-ach', 'so_vs_target', KX.fp);
kxCard('k-so', 'so', KX.fn);
kxCard('k-target', 'target_so', KX.fn);
kxCard('k-gap', 'gap_so', (v) => v == null ? '—' : (v > 0 ? '+' : '') + KX.fn(v), (v) => v >= 0 ? 'kx-up' : 'kx-down');
kxCard('k-prod', 'so_per_d2c', KX.fn);
kxCard('k-d2c', 'd2c', KX.fn);
kxCard('k-commit', 'commit', KX.fn);
dash.draw('k-rank', (el) => { const r = KX.row(KX.scopeKey()); el.textContent = r && r.rank_score ? r.rank_score + ' dari ' + (r.level === 'cluster' ? 8 : 4) + ' ' + (r.level === 'cluster' ? 'cluster' : 'branch') : (r ? 'Region' : '—'); });
dash.draw('k-ach-bar', (el) => {
  const r = KX.row(KX.scopeKey());
  el.replaceChildren();
  if (!r) return;
  const s = document.createElement('span'); s.className = KX.st(r.so_vs_target) + '-bg'; s.style.width = Math.min(r.so_vs_target || 0, 150) / 150 * 100 + '%';
  const m = document.createElement('em'); m.style.left = 100 / 150 * 100 + '%';
  el.append(s, m);
});
const kxMom = (name, field, fmt, cls) => dash.draw(name, (el) => {
  const d = dash.data('mom_all'); const k = KX.scopeKey();
  const r = d.status === 'ok' && d.data ? d.data.find((x) => x.key === k) : null;
  el.replaceChildren();
  if (!r || r[field] == null) { el.textContent = '—'; return; }
  el.append(KX.mk('span', fmt(r[field]), 'mom_all', field, 'key=' + k, cls ? cls(r[field]) : ''));
});
kxMom('k-score-mom', 'score_change', (v) => (v > 0 ? '+' : '') + d3.format('.1f')(v) + ' poin', (v) => v >= 0 ? 'kx-up' : 'kx-down');
kxMom('k-so-mom', 'so_change_pct', (v) => (v > 0 ? '+' : '') + d3.format('.1f')(v) + '%', (v) => v >= 0 ? 'kx-up' : 'kx-down');
kxMom('k-so-oct', 'so_oct', KX.fn);

// ---------- Service bullets ----------
dash.draw('svc-bullets', (el) => {
  const d = KX.kpi(); const r = KX.row(KX.scopeKey());
  if (!r) { KX.empty(el, d, 'Data November'); return; }
  const w = 'key=' + r.key;
  const segs = [['School', 'school'], ['Gov', 'gov'], ['IP', 'ip'], ['Com', 'com']].map(([l, k]) => `${l} ${KX.fn(r['eco_so_' + k])}/${KX.fn(r['eco_target_' + k])}`).join(' · ');
  const items = [
    ['New Sales', 'bobot 50%', 'so_vs_target', 'pts_ns', `${KX.fn(r.so)} / ${KX.fn(r.target_so)} unit · By.U ${KX.fp(r.byu_pct)} · Simpati ${KX.fp(r.simpati_pct)}`],
    ['Ecosystem', 'bagian New Sales', 'eco_pct', null, segs],
    ['Recharge', 'bobot 20%', 'recharge_pct', 'pts_recharge', `${KX.frp(r.recharge)} / ${KX.frp(r.target_recharge)}`],
    ['Renewal', 'bobot 20%', 'renewal_pct', 'pts_renewal', `${KX.fn(r.renewal)} / ${KX.fn(r.target_renewal)}`],
    ['Postpaid', 'bobot 5%', 'postpaid_pct', 'pts_postpaid', `${KX.fn(r.postpaid)} / ${KX.fn(r.target_postpaid)}`],
    ['Orbit', 'bobot 5%', 'orbit_pct', 'pts_orbit', `${KX.fn(r.orbit)} / ${KX.fn(r.target_orbit)}`]
  ];
  el.replaceChildren(...items.map(([label, wt, f, pf, detail]) => {
    const v = r[f]; const row = KX.mk('div', '', null, null, null, 'kx-sr');
    const nm = KX.mk('div', label, null, null, null, 'kx-sr-name'); nm.append(KX.mk('small', wt));
    const tr = KX.mk('div', '', null, null, null, 'kx-track');
    const bar = document.createElement('span'); bar.className = KX.st(v) + '-bg'; bar.style.width = Math.max(0.5, Math.min(v || 0, 150)) / 150 * 100 + '%';
    const tick = document.createElement('em'); tick.style.left = 100 / 150 * 100 + '%';
    tr.append(bar, tick);
    const pc = KX.mk('div', '', null, null, null, 'kx-sr-pct'); pc.append(KX.mk('span', KX.fp(v), 'kpi_nov', f, w));
    if (pf) { const sm = document.createElement('small'); sm.append(KX.mk('span', d3.format('.1f')(r[pf] || 0), 'kpi_nov', pf, w), ' poin'); pc.append(sm); }
    row.append(nm, tr, pc, KX.mk('div', detail, null, null, null, 'kx-sr-detail'));
    return row;
  }));
});

// ---------- Insights ----------
dash.draw('insights', (el) => {
  const d = KX.kpi(); const r = KX.row(KX.scopeKey());
  if (!r) { KX.empty(el, d, 'Data'); return; }
  const li = (cls, ...parts) => { const x = document.createElement('li'); if (cls) x.className = cls; x.append(...parts); return x; };
  const w = 'key=' + r.key; const out = [];
  const svcs = [['New Sales', 'so_vs_target'], ['Ecosystem', 'eco_pct'], ['Recharge', 'recharge_pct'], ['Renewal', 'renewal_pct'], ['Postpaid', 'postpaid_pct'], ['Orbit', 'orbit_pct']].filter(([, f]) => r[f] != null).sort((a, b) => r[a[1]] - r[b[1]]);
  const lows = svcs.filter(([, f]) => r[f] < 25);
  if (lows.length) out.push(li('bad', `${lows.length} layanan di bawah 25%: `, ...lows.flatMap(([l, f], i) => [i ? ', ' : '', l + ' ', KX.mk('b', KX.fp(r[f]), 'kpi_nov', f, w)]), '.'));
  if (r.gap_so != null) out.push(li(r.gap_so >= 0 ? 'ok' : 'bad', r.gap_so >= 0 ? 'SO sudah melampaui target sebesar ' : 'Masih kurang ', KX.mk('b', KX.fn(Math.abs(r.gap_so)), 'kpi_nov', 'gap_so', w), ' unit SO dari target ', KX.mk('span', KX.fn(r.target_so), 'kpi_nov', 'target_so', w), '.'));
  const segs = [['School', 'school'], ['Gov', 'gov'], ['IP', 'ip'], ['Com', 'com']].map(([l, k]) => [l, r['eco_target_' + k] ? r['eco_so_' + k] / r['eco_target_' + k] * 100 : null, r.so ? r['eco_so_' + k] / r.so * 100 : null]);
  const school = segs[0];
  if (school[2] != null) out.push(li('', `School menyumbang ${d3.format('.0f')(school[2])}% dari SO. Segmen terlemah: ${segs.slice().sort((a, b) => a[1] - b[1])[0][0]} (${KX.fp(segs.slice().sort((a, b) => a[1] - b[1])[0][1])}).`));
  if (r.level !== 'cluster') {
    const cl = KX.clusters().slice().sort((a, b) => b.total_score - a.total_score);
    if (cl.length > 1) {
      const t = cl[0], b = cl[cl.length - 1];
      out.push(li('', 'Cluster tertinggi ' + KX.tc(t.name) + ' (', KX.mk('b', KX.fp(t.total_score), 'kpi_nov', 'total_score', 'key=' + t.key), '), terendah ' + KX.tc(b.name) + ' (', KX.mk('b', KX.fp(b.total_score), 'kpi_nov', 'total_score', 'key=' + b.key), ').'));
      const div = cl.filter((c) => Math.abs(c.rank_score - c.rank_target) >= 2);
      if (div.length) out.push(li('', 'Ranking score berbeda jauh dari ranking capaian target untuk ' + div.map((c) => `${KX.tc(c.name)} (score #${c.rank_score}, target #${c.rank_target})`).join(', ') + '.'));
    }
  }
  const dd = dash.data('d2c_kpi');
  if (dd.status === 'ok' && dd.data) {
    const p = KX.params();
    const pool = dd.data.filter((x) => x.active && (!p.cluster || x.cluster === p.cluster) && (!p.branch || x.branch === p.branch));
    const low = pool.filter((x) => (x.total_score || 0) < 30).length;
    if (pool.length) out.push(li(low / pool.length > 0.3 ? 'bad' : '', `${low} dari ${pool.length} D2C aktif memiliki score di bawah 30%.`));
  }
  if (r.d2c != null && r.commit != null && r.d2c < r.commit) out.push(li('', `D2C terisi ${r.d2c} dari ${r.commit} commit (kurang ${r.commit - r.d2c}).`));
  el.replaceChildren(...out);
});

// ---------- Cluster bars (overview) ----------
dash.draw('cluster-bars', (el) => {
  const d = KX.kpi(); const s = KX.svc(); const p = KX.params();
  const cl = KX.clusters().slice().sort((a, b) => (b[s.f] ?? -1) - (a[s.f] ?? -1));
  if (!cl.length) { KX.empty(el, d, 'Data cluster'); return; }
  const max = Math.max(150, ...cl.map((c) => Math.min(c[s.f] || 0, 300)));
  el.replaceChildren(...cl.map((c) => {
    const row = KX.mk('div', '', null, null, null, 'kx-hb' + (p.cluster === c.name ? ' sel' : ''));
    row.addEventListener('click', () => KX.pick(c));
    const tr = KX.mk('div', '', null, null, null, 'kx-track');
    const bar = document.createElement('span'); bar.className = KX.st(c[s.f]) + '-bg'; bar.style.width = Math.max(0.5, Math.min(c[s.f] || 0, max)) / max * 100 + '%';
    const tick = document.createElement('em'); tick.style.left = 100 / max * 100 + '%';
    tr.append(bar, tick);
    row.append(KX.mk('span', KX.tc(c.name)), tr, KX.mk('b', KX.fp(c[s.f]), 'kpi_nov', s.f, 'key=' + c.key));
    return row;
  }));
});

// ---------- Matrix ----------
const kxRows = () => {
  const d = KX.kpi(); if (d.status !== 'ok') return [];
  const p = KX.params(); const out = [];
  const reg = d.data.find((r) => r.level === 'region'); if (reg) out.push(reg);
  d.data.filter((r) => r.level === 'branch' && (!p.branch || r.name === p.branch)).forEach((b) => { out.push(b); d.data.filter((c) => c.level === 'cluster' && c.branch === b.name).forEach((c) => out.push(c)); });
  return out;
};
dash.draw('matrix', (el) => {
  const d = KX.kpi(); const rows = kxRows(); const k = KX.scopeKey();
  el.replaceChildren();
  if (!rows.length) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 9; td.textContent = d.status === 'error' ? 'Data gagal dimuat.' : 'Memuat…'; return; }
  rows.forEach((r) => {
    const tr = el.insertRow(); tr.dataset.key = r.key; tr.className = 'lv-' + r.level + (r.key === k ? ' sel' : '');
    tr.addEventListener('click', () => KX.pick(r));
    tr.insertCell().textContent = r.level === 'region' ? 'Jabar (total)' : (r.level === 'branch' ? 'Branch ' : '') + KX.tc(r.name);
    ['so_vs_target', 'eco_pct', 'recharge_pct', 'renewal_pct', 'postpaid_pct', 'orbit_pct', 'total_score'].forEach((f) => tr.insertCell().append(KX.pill(r[f])));
    tr.insertCell().textContent = r.rank_score ? String(r.rank_score) : '—';
  });
});
dash.draw('volume', (el) => {
  const d = KX.kpi(); const rows = kxRows();
  el.replaceChildren();
  if (!rows.length) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 11; td.textContent = d.status === 'error' ? 'Data gagal dimuat.' : 'Memuat…'; return; }
  rows.forEach((r) => {
    const tr = el.insertRow(); tr.dataset.key = r.key;
    tr.insertCell().textContent = r.level === 'region' ? 'Jabar (total)' : (r.level === 'branch' ? 'Branch ' : '· ') + KX.tc(r.name);
    tr.insertCell().textContent = KX.fn(r.d2c);
    tr.insertCell().textContent = KX.fn(r.target_so);
    tr.insertCell().textContent = KX.fn(r.so);
    const g = tr.insertCell(); g.textContent = KX.fn(r.gap_so); g.className = r.gap_so >= 0 ? 'kx-up' : 'kx-down';
    ['so_byu', 'so_simpati'].forEach((f) => { tr.insertCell().textContent = KX.fn(r[f]); });
    tr.insertCell().textContent = KX.fn(r.recharge);
    ['renewal', 'postpaid', 'orbit'].forEach((f) => { tr.insertCell().textContent = KX.fn(r[f]); });
  });
});

// ---------- Top & bottom clusters ----------
const kxList = (cls, items, src, valueOf, fieldOf, whereOf, sub) => {
  const ul = KX.mk('ul', '', null, null, null, 'kx-rl ' + cls);
  items.forEach((it, i) => {
    const li = document.createElement('li');
    const who = KX.mk('span', it.label, null, null, null, 'who'); if (sub(it)) who.append(KX.mk('small', sub(it)));
    li.append(KX.mk('span', String(i + 1), null, null, null, 'n'), who, KX.mk('span', valueOf(it), src, fieldOf(it), whereOf(it), 'v'));
    ul.append(li);
  });
  return ul;
};
dash.draw('rank-scope', (el) => { const p = KX.params(); const n = KX.clusters().length; el.textContent = p.branch ? `Ranking ${n} cluster di Branch ${KX.tc(p.branch)}. Dengan cluster sedikit, Top dan Bottom bisa berisi cluster yang sama.` : `Ranking ${n} cluster Jabar per layanan, November. Hijau = Top 3, merah = Bottom 3.`; });
dash.draw('topbottom', (el) => {
  const d = KX.kpi(); const cl = KX.clusters();
  if (!cl.length) { KX.empty(el, d, 'Data cluster'); return; }
  const n = Math.min(3, cl.length);
  el.replaceChildren(...KX.SV.map((s) => {
    const card = KX.mk('div', '', null, null, null, 'kx-panel kx-rc');
    const h = KX.mk('h3', s.label); h.append(KX.mk('small', s.id === 'ns' ? 'SO ÷ Target SO' : s.id === 'total' ? 'Total Score' : 'capaian'));
    const sorted = cl.filter((c) => c[s.f] != null).sort((a, b) => b[s.f] - a[s.f]);
    const mapIt = (c) => ({label: KX.tc(c.name), c});
    const opts = ['kpi_nov', (it) => KX.fp(it.c[s.f]), () => s.f, (it) => 'key=' + it.c.key, (it) => 'Branch ' + KX.tc(it.c.branch)];
    card.append(h, KX.mk('div', 'Top 3', null, null, null, 'kx-lbl'), kxList('top', sorted.slice(0, n).map(mapIt), ...opts), KX.mk('div', 'Bottom 3', null, null, null, 'kx-lbl'), kxList('bot', sorted.slice(-n).reverse().map(mapIt), ...opts));
    return card;
  }));
});

// ---------- Top D2C ----------
const kxPool = () => { const d = dash.data('d2c_kpi'); if (d.status !== 'ok' || !d.data) return null; const p = KX.params(); return d.data.filter((x) => x.active && (!p.cluster || x.cluster === p.cluster) && (!p.branch || x.branch === p.branch)); };
const kxTop = (pool, s, n) => pool.filter((x) => (x[s.d] || 0) > 0).sort((a, b) => (b[s.d] - a[s.d]) || ((b.so || 0) - (a.so || 0))).slice(0, n);
const kxBottom = (pool, s, n) => pool.slice().sort((a, b) => ((a[s.d] || 0) - (b[s.d] || 0)) || ((a.so || 0) - (b.so || 0))).slice(0, n);
const kxD2cVal = (s, x) => s.id === 'ns' ? KX.fn(x.so) + ' SO' : KX.fp(x[s.d]);
dash.draw('d2c-scope', (el) => { const pool = kxPool(); el.textContent = pool ? `Top 3 D2C ${KX.scopeName()} per layanan, dari ${pool.length} D2C aktif. New Sales diurutkan menurut jumlah SO (benchmark 400 unit per D2C).` : 'Memuat data D2C…'; });
dash.draw('d2c-top', (el) => {
  const pool = kxPool();
  if (!pool) { KX.empty(el, dash.data('d2c_kpi'), 'Data D2C'); return; }
  el.replaceChildren(...KX.SV.map((s) => {
    const card = KX.mk('div', '', null, null, null, 'kx-panel kx-rc');
    const h = KX.mk('h3', s.label); h.append(KX.mk('small', s.id === 'ns' ? 'SO ÷ 400' : 'capaian'));
    const top = kxTop(pool, s, 3);
    card.append(h, top.length ? kxList('top', top.map((x) => ({label: KX.tc(x.name), x})), 'd2c_kpi', (it) => kxD2cVal(s, it.x), () => s.id === 'ns' ? 'so' : s.d, (it) => 'key=' + it.x.key, (it) => KX.tc(it.x.cluster)) : KX.mk('div', 'Belum ada D2C dengan realisasi.', null, null, null, 'kx-empty'));
    if (top.length && top.length < 3) card.append(KX.mk('div', `Hanya ${top.length} D2C yang sudah ada realisasi.`, null, null, null, 'kx-empty'));
    return card;
  }));
});
dash.draw('d2c-by-cluster', (el) => {
  const pool = kxPool(); const s = KX.svc();
  el.replaceChildren();
  if (!pool) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 4; td.textContent = 'Memuat…'; return; }
  const names = [...new Set(pool.map((x) => x.cluster))];
  names.forEach((cn) => {
    const tr = el.insertRow(); tr.insertCell().textContent = KX.tc(cn);
    const top = kxTop(pool.filter((x) => x.cluster === cn), s, 3);
    for (let i = 0; i < 3; i++) {
      const td = tr.insertCell(); const x = top.at(i);
      if (!x) { td.textContent = '—'; continue; }
      td.append(KX.tc(x.name), KX.mk('small', kxD2cVal(s, x), 'd2c_kpi', s.id === 'ns' ? 'so' : s.d, 'key=' + x.key));
    }
  });
});

// ---------- Trend ----------
const kxTrend = () => { const d = dash.data('trend_all'); if (d.status !== 'ok' || !d.data) return null; const k = KX.scopeKey(); return d.data.filter((r) => r.key === k); };
dash.draw('trend-so', (el) => {
  const rows = kxTrend(); el.replaceChildren();
  if (!rows || !rows.length) { KX.empty(el, dash.data('trend_all'), 'Data tren'); return; }
  const W = el.clientWidth || 600, Hc = 270, y0 = 30, rowH = 17, tb = 4 * rowH + 10, H = Hc + tb, lw = 52;
  const x = d3.scaleBand().domain(rows.map((r) => r.label)).range([lw, W - 4]).padding(0.24);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.so, r.target_so)) * 1.08]).range([Hc, y0]);
  const bw = x.bandwidth(); const fmt = bw >= 58 ? KX.fn : KX.fshort; const cx = (r) => x(r.label) + bw / 2;
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'SO per bulan dibanding Target SO, ' + KX.scopeName());
  const tp = KX.tip(el);
  svg.append('line').attr('x1', lw).attr('x2', W).attr('y1', Hc).attr('y2', Hc).style('stroke', 'var(--cds-chart-axis)');
  const g = svg.selectAll('g.m').data(rows).join('g');
  g.append('rect').attr('x', (r) => x(r.label)).attr('width', bw).attr('y', (r) => y(r.so)).attr('height', (r) => y(0) - y(r.so)).attr('rx', 2)
    .style('fill', (r) => r.partial ? 'var(--kx-teal, #14b8a6)' : 'var(--kx-navy2, #14305a)').style('fill-opacity', (r) => r.partial ? 1 : 0.55)
    .attr('data-source', 'trend_all').attr('data-field', 'so').attr('data-where', (r) => 'id=' + r.id)
    .on('pointermove pointerdown', (ev, r) => tp.show(ev, `${r.label}${r.partial ? ' (berjalan)' : ''}: SO ${KX.fn(r.so)} vs target ${KX.fn(r.target_so)} (${KX.fp(r.target_so ? r.so / r.target_so * 100 : null)})`))
    .on('pointerleave', () => tp.hide());
  g.append('line').attr('x1', (r) => x(r.label) - 3).attr('x2', (r) => x(r.label) + bw + 3).attr('y1', (r) => y(r.target_so)).attr('y2', (r) => y(r.target_so))
    .style('stroke', '#c4161c').attr('stroke-width', 2.5).attr('data-source', 'trend_all').attr('data-field', 'target_so').attr('data-where', (r) => 'id=' + r.id);
  if (bw > 24) {
    const near = (r) => Math.abs(y(r.so) - y(r.target_so)) < 16;
    g.append('text').attr('class', 'kx-vl tg-l').attr('text-anchor', 'middle').attr('x', cx)
      .attr('y', (r) => (r.target_so >= r.so || !near(r) ? y(r.target_so) : y(r.so) - 14) - 5).text((r) => KX.fshort(r.target_so));
    g.append('text').attr('class', (r) => 'kx-vl so-l' + (near(r) && r.target_so >= r.so && y(0) - y(r.so) > 22 ? ' in' : '')).attr('text-anchor', 'middle').attr('x', cx)
      .attr('y', (r) => near(r) ? (r.target_so >= r.so ? (y(0) - y(r.so) > 22 ? y(r.so) + 15 : y(r.target_so) - 19) : y(r.so) - 5) : y(r.so) - 5).text((r) => KX.fshort(r.so));
  }
  const lines = [['Bulan', (r) => r.label, 'kx-ax'], ['SO', (r) => fmt(r.so), 'dt-v'], ['Target', (r) => fmt(r.target_so), 'dt-t'], ['Ach', (r) => KX.fp(r.target_so ? r.so / r.target_so * 100 : null), 'dt-a']];
  lines.forEach(([lab, f, cls], i) => {
    const yy = Hc + 16 + i * rowH;
    if (i) svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', yy - 12).attr('y2', yy - 12).style('stroke', 'var(--color-border-line)');
    svg.append('text').attr('class', 'dt-h').attr('x', 0).attr('y', yy).text(lab);
    g.append('text').attr('class', (r) => cls + (cls === 'dt-a' ? (r.target_so && r.so / r.target_so >= 1 ? ' up' : r.target_so && r.so / r.target_so >= 0.7 ? ' wn' : ' dn') : '')).attr('text-anchor', 'middle').attr('x', cx).attr('y', yy).text(f);
  });
});
dash.draw('trend-score', (el) => {
  const rows = kxTrend(); el.replaceChildren();
  if (!rows || !rows.length) { KX.empty(el, dash.data('trend_all'), 'Data tren'); return; }
  const W = el.clientWidth || 600, H = 200, mb = 24, y0 = 18, ml = 8;
  const x = d3.scalePoint().domain(rows.map((r) => r.label)).range([ml + 14, W - 14]);
  const y = d3.scaleLinear().domain([0, Math.max(110, d3.max(rows, (r) => r.total_score) * 1.1)]).range([H - mb, y0]);
  const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Total Score per bulan, ' + KX.scopeName());
  const tp = KX.tip(el);
  svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', y(100)).attr('y2', y(100)).style('stroke', 'var(--cds-chart-reference)').attr('stroke-dasharray', '4 3');
  svg.append('text').attr('class', 'kx-ax').attr('x', W - 2).attr('y', y(100) - 4).attr('text-anchor', 'end').text('100%');
  svg.append('path').datum(rows).attr('d', d3.line().x((r) => x(r.label)).y((r) => y(r.total_score))).style('fill', 'none').style('stroke', 'var(--kx-navy2, #14305a)').attr('stroke-width', 2);
  svg.selectAll('circle').data(rows).join('circle').attr('cx', (r) => x(r.label)).attr('cy', (r) => y(r.total_score)).attr('r', (r) => r.partial ? 5 : 3.5)
    .style('fill', (r) => r.partial ? 'var(--kx-teal, #14b8a6)' : 'var(--kx-navy2, #14305a)')
    .attr('data-source', 'trend_all').attr('data-field', 'total_score').attr('data-where', (r) => 'id=' + r.id)
    .on('pointermove pointerdown', (ev, r) => tp.show(ev, `${r.label}: Total Score ${KX.fp(r.total_score)}`)).on('pointerleave', () => tp.hide());
  if (W > 420) svg.selectAll('text.v').data(rows).join('text').attr('class', 'kx-vl').attr('text-anchor', 'middle').attr('x', (r) => x(r.label)).attr('y', (r) => y(r.total_score) - 9).text((r) => d3.format('.0f')(r.total_score));
  svg.selectAll('text.l').data(rows).join('text').attr('class', 'kx-ax').attr('text-anchor', 'middle').attr('x', (r) => x(r.label)).attr('y', H - 6).text((r) => r.label);
});
dash.draw('heat', (el) => {
  const d = dash.data('trend_all'); el.replaceChildren();
  if (d.status !== 'ok' || !d.data) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.textContent = d.status === 'error' ? 'Data gagal dimuat.' : 'Memuat…'; return; }
  const p = KX.params(); const allowed = new Set(KX.clusters().map((c) => 'C-' + c.name));
  const by = new Map();
  d.data.filter((r) => r.level === 'cluster' && allowed.has(r.key)).forEach((r) => { if (!by.has(r.key)) by.set(r.key, {name: r.name, v: []}); by.get(r.key).v[r.month - 1] = r.total_score; });
  const list = [...by.entries()].map(([k, o]) => ({k, name: o.name, v: o.v, med: d3.median(o.v.filter((x) => x != null))})).sort((a, b) => b.med - a.med);
  list.forEach((o) => {
    const tr = el.insertRow(); if (p.cluster && o.k === 'C-' + p.cluster) tr.className = 'sel';
    tr.insertCell().textContent = KX.tc(o.name);
    for (let m = 0; m < KX_CUR; m++) { const td = tr.insertCell(); const v = o.v.at(m); td.textContent = v == null ? '—' : d3.format('.0f')(v); if (v != null) td.style.backgroundColor = `color-mix(in srgb, ${v >= 100 ? 'var(--color-ok)' : v >= 70 ? 'var(--color-warn)' : 'var(--color-bad)'} ${Math.round(12 + Math.min(Math.abs(v - 70), 80) / 80 * 28)}%, transparent)`; }
    tr.insertCell().textContent = d3.format('.1f')(o.med);
  });
});

// ---------- Summary slide (TREC style) ----------
const sxEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const sxChip = (label, value, tone, src, field, where) => { const c = sxEl('div', 'sx-c ' + (tone || 'nt')); c.append(sxEl('i', null, label)); const b = KX.mk('b', value, src, field, where); c.append(b); return c; };
const sxRp = (v) => v == null ? '—' : v >= 1e9 ? 'Rp ' + d3.format('.2f')(v / 1e9) + ' M' : 'Rp ' + d3.format('.0f')(v / 1e6) + ' jt';
const sxTone = (v) => v == null ? 'nt' : v >= 100 ? 'up' : v >= 70 ? 'wn' : 'dn';
const sxStatus = (v) => v == null ? '—' : v >= 100 ? 'On track' : v >= 70 ? 'Perlu perhatian' : 'Kritis';
const sxScale = (el, stage) => {
  const W = el.clientWidth || 1240; const s = Math.min(1, W / 1240);
  const holder = sxEl('div', 'sx-holder'); holder.append(stage); el.replaceChildren(holder);
  stage.style.transform = 'scale(' + s + ')';
  const h = stage.offsetHeight; holder.style.width = 1240 * s + 'px'; holder.style.height = h * s + 'px';
};
dash.draw('summary', (el) => {
  const d = KX.kpi(); const r = KX.row(KX.scopeKey()); const p = KX.params();
  if (!r) { KX.empty(el, d, 'Data November'); return; }
  const w = 'key=' + r.key; const upd = (dash.data('nov').data || [])[0];
  const mm = dash.data('mom_all'); const mo = mm.status === 'ok' && mm.data ? mm.data.find((x) => x.key === r.key) : null;
  const dd = dash.data('d2c_kpi'); const pool = dd.status === 'ok' && dd.data ? dd.data.filter((x) => x.active && (!p.cluster || x.cluster === p.cluster) && (!p.branch || x.branch === p.branch)) : [];
  const st = sxEl('div', 'sx-stage');
  // head
  const head = sxEl('div', 'sx-head'); const hl = sxEl('div');
  hl.append(sxEl('div', 'sx-eb', 'MOBILE GTM JABAR · KPI D2C'), sxEl('h2', 'sx-title', 'Summary Performansi D2C · ' + KX.scopeName()));
  const per = sxEl('div', 'sx-per'); per.append(sxEl('b', null, KX_MON_LONG[KX_CUR - 1] + ' ' + KX_YEAR + ''), sxEl('span', null, 'Update ' + (upd ? upd.update : '—') + ' · bulan berjalan'));
  head.append(hl, per); st.append(head);
  // hero band
  const hero = sxEl('div', 'sx-hero'); const id = sxEl('div', 'sx-id');
  const nm = r.level === 'region' ? 'Jabar' : KX.tc(r.name);
  const idt = sxEl('div'); idt.append(sxEl('b', null, nm), sxEl('span', null, `${KX.fn(r.d2c)} D2C aktif dari ${KX.fn(r.commit)} commit`));
  id.append(sxEl('div', 'sx-av', nm.charAt(0)), idt); hero.append(id);
  const blk = (k, v, field, chips) => { const b = sxEl('div', 'sx-blk'); b.append(sxEl('div', 'k', k)); const row = sxEl('div', 'r'); row.append(KX.mk('div', v, 'kpi_nov', field, w, 'v')); b.append(row); const cs = sxEl('div', 'sx-chips'); chips.forEach((c) => cs.append(c)); b.append(cs); return b; };
  const sc = mo && mo.score_change != null ? mo.score_change : null;
  hero.append(
    blk('TOTAL SCORE', KX.fp(r.total_score), 'total_score', [sxChip('vs ' + KX_MON[KX_CUR - 2], sc == null ? '—' : (sc > 0 ? '+' : '') + d3.format('.1f')(sc), sc == null ? 'nt' : sc >= 0 ? 'up' : 'dn', 'mom_all', 'score_change', w), sxChip('Rank', r.rank_score ? r.rank_score + '/' + (r.level === 'cluster' ? 8 : 4) : 'Region', 'nt'), sxChip('Status', sxStatus(r.total_score), sxTone(r.total_score))]),
    blk('NEW SALES · SO VS TARGET', KX.fp(r.so_vs_target), 'so_vs_target', [sxChip('SO', KX.fn(r.so), 'nt', 'kpi_nov', 'so', w), sxChip('Target', KX.fn(r.target_so), 'nt', 'kpi_nov', 'target_so', w), sxChip('Gap', KX.fn(r.gap_so), r.gap_so >= 0 ? 'up' : 'dn', 'kpi_nov', 'gap_so', w)]),
    blk('RECHARGE · RENEWAL', KX.fp(r.recharge_pct), 'recharge_pct', [sxChip('Recharge', sxRp(r.recharge), 'nt'), sxChip('Renewal', KX.fp(r.renewal_pct), sxTone(r.renewal_pct), 'kpi_nov', 'renewal_pct', w), sxChip('Unit', KX.fn(r.renewal) + '/' + KX.fn(r.target_renewal), 'nt')])
  );
  st.append(hero);
  // cards
  const cards = sxEl('div', 'sx-cards');
  const card = (cls, lb, name, ds, chips) => { const c = sxEl('div', 'sx-card ' + cls); c.append(sxEl('div', 'lb', lb)); const l = sxEl('div'); l.append(sxEl('div', 'nm', name), sxEl('div', 'ds', ds)); const cs = sxEl('div', 'sx-chips'); chips.forEach((x) => cs.append(x)); c.append(l, cs); return c; };
  const kids = r.level === 'cluster' ? [] : KX.clusters().slice().sort((a, b) => b.total_score - a.total_score);
  const bestD = pool.slice().sort((a, b) => (b.total_score || 0) - (a.total_score || 0));
  if (kids.length) {
    const t = kids[0], b = kids[kids.length - 1];
    cards.append(card('rv', 'CLUSTER TERTINGGI · TOTAL SCORE', KX.tc(t.name), 'Branch ' + KX.tc(t.branch) + ' · ' + KX.fn(t.d2c) + ' D2C', [sxChip('Score', KX.fp(t.total_score), sxTone(t.total_score), 'kpi_nov', 'total_score', 'key=' + t.key), sxChip('New Sales', KX.fp(t.so_vs_target), sxTone(t.so_vs_target), 'kpi_nov', 'so_vs_target', 'key=' + t.key), sxChip('Renewal', KX.fp(t.renewal_pct), sxTone(t.renewal_pct), 'kpi_nov', 'renewal_pct', 'key=' + t.key)]));
  }
  if (bestD.length) {
    const x = bestD[0];
    cards.append(card('tx', 'D2C TERBAIK · TOTAL SCORE', KX.tc(x.name), 'Cluster ' + KX.tc(x.cluster) + ' · TL ' + KX.tc(x.tl), [sxChip('Score', KX.fp(x.total_score), sxTone(x.total_score), 'd2c_kpi', 'total_score', 'key=' + x.key), sxChip('SO', KX.fn(x.so), 'nt', 'd2c_kpi', 'so', 'key=' + x.key), sxChip('Recharge', KX.fp(x.recharge_pct), sxTone(x.recharge_pct), 'd2c_kpi', 'recharge_pct', 'key=' + x.key)]));
  }
  if (kids.length) {
    const b = kids[kids.length - 1];
    cards.append(card('ot', 'CLUSTER TERENDAH · TOTAL SCORE', KX.tc(b.name), 'Branch ' + KX.tc(b.branch) + ' · ' + KX.fn(b.d2c) + ' D2C', [sxChip('Score', KX.fp(b.total_score), sxTone(b.total_score), 'kpi_nov', 'total_score', 'key=' + b.key), sxChip('New Sales', KX.fp(b.so_vs_target), sxTone(b.so_vs_target), 'kpi_nov', 'so_vs_target', 'key=' + b.key), sxChip('Renewal', KX.fp(b.renewal_pct), sxTone(b.renewal_pct), 'kpi_nov', 'renewal_pct', 'key=' + b.key)]));
  } else if (bestD.length > 1) {
    const x = bestD[bestD.length - 1];
    cards.append(card('ot', 'D2C TERENDAH · TOTAL SCORE', KX.tc(x.name), 'Cluster ' + KX.tc(x.cluster) + ' · TL ' + KX.tc(x.tl), [sxChip('Score', KX.fp(x.total_score), sxTone(x.total_score), 'd2c_kpi', 'total_score', 'key=' + x.key), sxChip('SO', KX.fn(x.so), 'nt', 'd2c_kpi', 'so', 'key=' + x.key), sxChip('Recharge', KX.fp(x.recharge_pct), sxTone(x.recharge_pct), 'd2c_kpi', 'recharge_pct', 'key=' + x.key)]));
    if (bestD.length > 2) { const y = bestD[1]; cards.insertBefore(card('rv', 'D2C PERINGKAT 2', KX.tc(y.name), 'Cluster ' + KX.tc(y.cluster), [sxChip('Score', KX.fp(y.total_score), sxTone(y.total_score), 'd2c_kpi', 'total_score', 'key=' + y.key), sxChip('SO', KX.fn(y.so), 'nt', 'd2c_kpi', 'so', 'key=' + y.key), sxChip('Recharge', KX.fp(y.recharge_pct), sxTone(y.recharge_pct), 'd2c_kpi', 'recharge_pct', 'key=' + y.key)]), cards.firstChild); }
  }
  st.append(cards);
  // table
  const th = sxEl('div', 'sx-th'); th.append(sxEl('h3', null, 'Performansi per layanan · Jabar, Branch, Cluster'), sxEl('span', null, 'Bar = capaian terhadap target (skala 0–150%)'));
  st.append(th);
  const tb = sxEl('table', 'sx-t'); tb.dataset.source = 'kpi_nov'; tb.dataset.rowKey = 'key';
  const thead = tb.createTHead(); const g = thead.insertRow(); g.className = 'g';
  [['WILAYAH', 1, '#1c2741'], ['NEW SALES', 3, '#c4161c'], ['ECOSYSTEM', 1, '#a77800'], ['RECHARGE', 1, '#2b6cb0'], ['RENEWAL', 1, '#2b6cb0'], ['POSTPAID', 1, '#6b4fa0'], ['ORBIT', 1, '#1f8a7a'], ['TOTAL', 2, '#1c2741']].forEach(([t, n, c]) => { const x = sxEl('th', null, t); x.colSpan = n; x.style.background = c; g.append(x); });
  const h = thead.insertRow(); h.className = 'h';
  [['name', 'Nama'], ['target_so', 'Target SO'], ['so', 'SO'], ['so_vs_target', '% Ach'], ['eco_pct', '% Ach'], ['recharge_pct', '% Ach'], ['renewal_pct', '% Ach'], ['postpaid_pct', '% Ach'], ['orbit_pct', '% Ach'], ['total_score', 'Score'], ['rank_score', 'Rank']].forEach(([f, t]) => { const x = sxEl('th', null, t); x.dataset.field = f; h.append(x); });
  const body = tb.createTBody();
  const barCell = (tr, v, color) => { const td = tr.insertCell(); td.className = 'd'; const i = document.createElement('i'); i.style.width = Math.max(0, Math.min(v || 0, 150)) / 150 * 64 + 'px'; i.style.background = color; td.append(i, sxEl('span', v == null ? '' : (v >= 100 ? 'p' : v < 70 ? 'n' : 'w'), KX.fp(v))); };
  kxRows().forEach((x) => {
    const tr = body.insertRow(); tr.dataset.key = x.key; tr.className = 'lv-' + x.level + (x.key === r.key ? ' sel' : '');
    tr.insertCell().textContent = x.level === 'region' ? 'JABAR' : (x.level === 'branch' ? 'Branch ' : '') + KX.tc(x.name);
    tr.insertCell().textContent = KX.fn(x.target_so); tr.insertCell().textContent = KX.fn(x.so);
    barCell(tr, x.so_vs_target, '#f2b8c0'); barCell(tr, x.eco_pct, '#f3dc9a'); barCell(tr, x.recharge_pct, '#bcd4ef'); barCell(tr, x.renewal_pct, '#bcd4ef'); barCell(tr, x.postpaid_pct, '#d6c9ec'); barCell(tr, x.orbit_pct, '#b8e2da'); barCell(tr, x.total_score, '#c7cede');
    tr.insertCell().textContent = x.rank_score ? String(x.rank_score) : '—';
    tr.addEventListener('click', () => KX.pick(x));
  });
  st.append(tb);
  // insights
  const svcs = [['New Sales', 'so_vs_target'], ['Ecosystem', 'eco_pct'], ['Recharge', 'recharge_pct'], ['Renewal', 'renewal_pct'], ['Postpaid', 'postpaid_pct'], ['Orbit', 'orbit_pct']].filter(([, f]) => r[f] != null).sort((a, b) => r[b[1]] - r[a[1]]);
  const best = svcs[0], worst = svcs[svcs.length - 1];
  const low = pool.filter((x) => (x.total_score || 0) < 30).length;
  const ins = sxEl('div', 'sx-ins');
  const box = (k, h4, ptxt) => { const b = sxEl('div'); b.append(sxEl('div', 'k', k), sxEl('h4', null, h4), sxEl('p', null, ptxt)); return b; };
  ins.append(
    box('KEKUATAN', best[0] + ' ' + KX.fp(r[best[1]]), kids.length ? `Layanan dengan capaian tertinggi. Cluster terkuat ${KX.tc(kids[0].name)} dengan Total Score ${KX.fp(kids[0].total_score)}.` : 'Layanan dengan capaian tertinggi di cakupan ini.'),
    box('PERHATIAN', 'Gap SO ' + KX.fn(r.gap_so) + ' unit', `SO ${KX.fn(r.so)} dari target ${KX.fn(r.target_so)} (${KX.fp(r.so_vs_target)}). By.U ${KX.fp(r.byu_pct)}, Simpati ${KX.fp(r.simpati_pct)}.`),
    box('RISIKO', worst[0] + ' ' + KX.fp(r[worst[1]]), `Layanan terlemah. ${low} dari ${pool.length} D2C aktif memiliki score di bawah 30%.`)
  );
  st.append(ins);
  st.append(sxEl('div', 'sx-foot', 'Sumber: KPI D2C Performansi Jabar ' + KX_MON[KX_CUR - 1] + ' ' + KX_YEAR + ' (Google Sheets: Ach Jabar, Ach D2C). Status: hijau ≥100%, kuning 70–99%, merah <70%. Total Score branch/Jabar dihitung ulang dengan batas Recharge 120% bila sheet tidak menerapkannya. Klik baris tabel untuk memfilter dashboard.'));
  sxScale(el, st);
});

// ---------- Top & Bottom page (TREC style) ----------
const tbSeg = (wrap) => {
  const seg = sxEl('div', 'tb-seg'); const cur = KX.params().service;
  KX.SV.forEach((s) => { const b = sxEl('button', s.id === cur ? 'on' : '', s.label); b.type = 'button'; b.addEventListener('click', () => dash.setParams({service: s.id === 'total' ? null : s.id})); seg.append(b); });
  wrap.append(seg);
};
const tbTile = (rank, t1, t2, value, label, src, field, where) => {
  const c = sxEl('div', 'tb-tile'); c.append(sxEl('div', 'rk', String(rank)));
  const m = sxEl('div', 'tb-m'); m.append(sxEl('div', 't1', t1), sxEl('div', 't2', t2));
  const v = sxEl('div', 'tb-v'); v.append(KX.mk('div', value, src, field, where, 'v'), sxEl('div', 'vl', label));
  c.append(m, v); return c;
};
const tbLabel = (s) => s.id === 'total' ? 'Total Score' : s.id === 'ns' ? 'SO ÷ Target SO' : s.id === 'eco' ? 'Ecosystem 4 segmen' : s.id === 'renewal' ? 'Rata-rata Recharge & Renewal' : 'Realisasi ÷ target';
dash.draw('tb-page', (el) => {
  const d = KX.kpi(); const cl = KX.clusters(); const s = KX.svc(); const p = KX.params();
  if (!cl.length) { KX.empty(el, d, 'Data cluster'); return; }
  el.replaceChildren();
  const top = sxEl('div', 'tb-top'); const tt = sxEl('div'); tt.append(sxEl('h2', null, 'Top 3 & Bottom 3 Cluster · ' + s.label), sxEl('div', 'tb-sub', p.branch ? `Ranking ${cl.length} cluster di Branch ${KX.tc(p.branch)}, ${KX_MON_LONG[KX_CUR - 1]} ${KX_YEAR}.` : `Ranking ${cl.length} cluster Jabar, ${KX_MON_LONG[KX_CUR - 1]} ${KX_YEAR}. Pilih layanan:`));
  top.append(tt); tbSeg(top); el.append(top);
  const sorted = cl.filter((c) => c[s.f] != null).sort((a, b) => b[s.f] - a[s.f]); const n = Math.min(3, sorted.length);
  const grid = sxEl('div', 'tb-grid');
  const col = (cls, title, list) => { const c = sxEl('div', 'tb-col ' + cls); c.append(sxEl('h3', null, title)); list.forEach((x, i) => c.append(tbTile(cls === 'col-t' ? i + 1 : sorted.length - i, KX.tc(x.name), `Branch ${KX.tc(x.branch)} · ${KX.fn(x.d2c)} D2C · SO ${KX.fn(x.so)}/${KX.fn(x.target_so)}`, KX.fp(x[s.f]), tbLabel(s), 'kpi_nov', s.f, 'key=' + x.key))); return c; };
  grid.append(col('col-t', 'Top 3', sorted.slice(0, n)), col('col-b', 'Bottom 3', sorted.slice(-n).reverse()));
  el.append(grid);
  if (sorted.length > 1) { const a = sorted[0], b = sorted[sorted.length - 1]; const co = sxEl('p', 'tb-call'); co.append('Selisih ', sxEl('b', null, KX.tc(a.name)), ' dan ', sxEl('b', null, KX.tc(b.name)), ` untuk ${s.label}: `, sxEl('b', null, d3.format('.1f')(a[s.f] - b[s.f]) + ' poin persentase'), '.'); el.append(co); }
  // all services overview
  const ov = sxEl('div', 'tb-ov'); ov.append(sxEl('h3', 'tb-ovh', 'Ringkasan semua layanan'));
  const og = sxEl('div', 'tb-ovg');
  KX.SV.forEach((sv) => {
    const ss = cl.filter((c) => c[sv.f] != null).sort((a, b) => b[sv.f] - a[sv.f]); if (!ss.length) return;
    const card = sxEl('button', 'tb-oc' + (sv.id === s.id ? ' on' : '')); card.type = 'button'; card.addEventListener('click', () => dash.setParams({service: sv.id === 'total' ? null : sv.id}));
    card.append(sxEl('div', 'n', sv.label));
    const a = ss[0], b = ss[ss.length - 1];
    const l1 = sxEl('div', 'l up'); l1.append('▲ ' + KX.tc(a.name) + ' ', KX.mk('b', KX.fp(a[sv.f]), 'kpi_nov', sv.f, 'key=' + a.key));
    const l2 = sxEl('div', 'l dn'); l2.append('▼ ' + KX.tc(b.name) + ' ', KX.mk('b', KX.fp(b[sv.f]), 'kpi_nov', sv.f, 'key=' + b.key));
    card.append(l1, l2); og.append(card);
  });
  ov.append(og); el.append(ov);
});

// ---------- Top D2C tiles ----------
dash.draw('d2c-tiles', (el) => {
  const pool = kxPool(); const s = KX.svc();
  if (!pool) { KX.empty(el, dash.data('d2c_kpi'), 'Data D2C'); return; }
  el.replaceChildren();
  const top = sxEl('div', 'tb-top'); const tt = sxEl('div'); tt.append(sxEl('h2', null, 'Top 3 & Bottom 3 D2C ' + KX.scopeName() + ' · ' + s.label), sxEl('div', 'tb-sub', `Ranking ${pool.length} D2C aktif. New Sales diurutkan menurut jumlah SO (benchmark 400 unit per D2C).`));
  top.append(tt); tbSeg(top); el.append(top);
  const list = kxTop(pool, s, 3); const bot = kxBottom(pool, s, 3).filter((x) => !list.includes(x));
  const lbl = (x) => s.id === 'ns' ? KX.fp(x.ns_bench) + ' dari benchmark 400' : tbLabel(s);
  const tile = (x, rank) => tbTile(rank, KX.tc(x.name), `Cluster ${KX.tc(x.cluster)} · TL ${KX.tc(x.tl)}`, kxD2cVal(s, x), lbl(x), 'd2c_kpi', s.id === 'ns' ? 'so' : s.d, 'key=' + x.key);
  const grid = sxEl('div', 'tb-grid');
  const ct = sxEl('div', 'tb-col col-t'); ct.append(sxEl('h3', null, 'Top 3'));
  if (!list.length) ct.append(sxEl('div', 'kx-empty', 'Belum ada D2C dengan realisasi untuk layanan ini.'));
  list.forEach((x, i) => ct.append(tile(x, i + 1)));
  const cb = sxEl('div', 'tb-col col-b'); cb.append(sxEl('h3', null, 'Bottom 3'));
  if (!bot.length) cb.append(sxEl('div', 'kx-empty', 'Tidak cukup D2C untuk Bottom 3.'));
  bot.forEach((x, i) => cb.append(tile(x, pool.length - i)));
  grid.append(ct, cb); el.append(grid);
  const zero = pool.filter((x) => !(x[s.d] > 0)).length;
  if (zero) { const co = sxEl('p', 'tb-call'); co.append(sxEl('b', null, zero + ' dari ' + pool.length + ' D2C'), ` belum ada realisasi ${s.label}. Bila nilainya sama, D2C dengan SO lebih kecil ditaruh lebih bawah.`); el.append(co); }
});

// ---------- SO vs Target per bulan (v2 layout) ----------
dash.draw('trend-so2', (el) => {
  const rows = kxTrend(); el.replaceChildren();
  if (!rows || !rows.length) { KX.empty(el, dash.data('trend_all'), 'Data tren'); return; }
  rows.sort((a, b) => a.month - b.month);
  const ach = (r) => r.target_so ? r.so / r.target_so * 100 : null;
  const tone = (v) => v == null ? 'nt' : v >= 100 ? 'up' : v >= 70 ? 'wn' : 'dn';
  const ys = d3.sum(rows, (r) => r.so || 0), yt = d3.sum(rows, (r) => r.target_so || 0), ya = yt ? ys / yt * 100 : null;
  const hit = rows.filter((r) => (ach(r) || 0) >= 100); const best = rows.slice().sort((a, b) => (ach(b) || 0) - (ach(a) || 0))[0];
  const kp = sxEl('div', 'st-k');
  const tile = (cls, k, v, s) => { const t = sxEl('div', 'st-t ' + cls); t.append(sxEl('span', null, k), sxEl('b', null, v), sxEl('i', null, s)); kp.append(t); };
  tile('hero', 'SO kumulatif Jan–' + rows[rows.length - 1].label, KX.fn(ys), 'dari target ' + KX.fn(yt));
  tile(tone(ya), 'Ach kumulatif', KX.fp(ya), 'gap ' + KX.fn(ys - yt) + ' SO');
  tile(hit.length ? 'up' : 'dn', 'Bulan capai target', hit.length + ' dari ' + rows.length, hit.length ? hit.map((r) => r.label).join(', ') : 'belum ada');
  tile('gold', 'Ach tertinggi', best ? best.label + ' · ' + KX.fp(ach(best)) : '—', best ? 'SO ' + KX.fn(best.so) + ' vs ' + KX.fn(best.target_so) : '');
  el.append(kp);
  const W = el.clientWidth || 600, lw = 56, top = 34, Hc = 290, rowH = 26, H = Hc + 22 + rowH * 3 + 6;
  const x = d3.scaleBand().domain(rows.map((r) => r.label)).range([lw, W - 6]).paddingInner(0.26).paddingOuter(0.14);
  const bw = x.bandwidth(), cx = (r) => x(r.label) + bw / 2, fmt = bw >= 58 ? KX.fn : KX.fshort;
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.so, r.target_so)) * 1.1]).nice(4).range([Hc, top]);
  const svg = d3.select(el).append('svg').attr('class', 'st-svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none').style('height', H + 'px').attr('role', 'img').attr('aria-label', 'SO per bulan dibanding Target SO, ' + KX.scopeName());
  const df = svg.append('defs'); const uid = 'st' + Math.random().toString(36).slice(2, 7);
  const grad = (id, a, b) => { const g = df.append('linearGradient').attr('id', uid + id).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1); g.append('stop').attr('offset', 0).attr('stop-color', a); g.append('stop').attr('offset', 1).attr('stop-color', b); };
  grad('n', '#3a4f86', '#1c2741'); grad('g', '#3cb371', '#1f8a3b'); grad('o', '#f0bf4c', '#c98f1d');
  const pat = df.append('pattern').attr('id', uid + 'p').attr('width', 7).attr('height', 7).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)');
  pat.append('rect').attr('width', 3).attr('height', 7).attr('fill', 'rgba(255,255,255,.22)');
  const tp = KX.tip(el);
  y.ticks(4).forEach((t) => { svg.append('line').attr('class', 'st-grid').attr('x1', lw).attr('x2', W - 6).attr('y1', y(t)).attr('y2', y(t)); svg.append('text').attr('class', 'st-yl').attr('x', lw - 8).attr('y', y(t) + 4).attr('text-anchor', 'end').text(KX.fshort(t)); });
  const col = svg.append('g').selectAll('rect').data(rows).join('rect').attr('class', 'st-col').attr('x', (r) => x(r.label) - bw * 0.13).attr('width', bw * 1.26).attr('y', top - 20).attr('height', Hc - top + 20 + 22 + rowH * 3).attr('rx', 6);
  const tipT = (r) => `${r.label}${r.partial ? ' (berjalan)' : ''}: SO ${KX.fn(r.so)} vs target ${KX.fn(r.target_so)} · Ach ${KX.fp(ach(r))} · Gap ${KX.fn(r.so - r.target_so)}`;
  svg.append('g').selectAll('rect').data(rows.filter((r) => r.target_so > r.so)).join('rect').attr('class', 'st-gap')
    .attr('x', (r) => x(r.label)).attr('width', bw).attr('y', (r) => y(r.target_so)).attr('height', (r) => y(r.so) - y(r.target_so)).attr('rx', 4);
  const fill = (r) => `url(#${uid}${r.partial ? 'o' : (ach(r) || 0) >= 100 ? 'g' : 'n'})`;
  const bars = svg.append('g');
  bars.selectAll('rect.b').data(rows).join('rect').attr('class', 'b').attr('x', (r) => x(r.label)).attr('width', bw).attr('y', (r) => y(r.so)).attr('height', (r) => Math.max(0, y(0) - y(r.so))).attr('rx', 5).attr('fill', fill)
    .attr('data-source', 'trend_all').attr('data-field', 'so').attr('data-where', (r) => 'id=' + r.id);
  bars.selectAll('rect.pp').data(rows.filter((r) => r.partial)).join('rect').attr('class', 'pp').attr('x', (r) => x(r.label)).attr('width', bw).attr('y', (r) => y(r.so)).attr('height', (r) => Math.max(0, y(0) - y(r.so))).attr('rx', 5).attr('fill', `url(#${uid}p)`).style('pointer-events', 'none');
  const ln = d3.line().x(cx).y((r) => y(r.target_so)).curve(d3.curveMonotoneX);
  svg.append('path').attr('class', 'st-tl').attr('d', ln(rows));
  svg.append('g').selectAll('circle').data(rows).join('circle').attr('class', 'st-td').attr('cx', cx).attr('cy', (r) => y(r.target_so)).attr('r', 4.5)
    .attr('data-source', 'trend_all').attr('data-field', 'target_so').attr('data-where', (r) => 'id=' + r.id);
  if (bw > 26) {
    const near = (r) => r.target_so <= r.so && y(r.target_so) - y(r.so) < 26;
    const inside = (r) => !near(r) && y(0) - y(r.so) >= 24;
    svg.append('g').selectAll('text').data(rows).join('text').attr('class', (r) => 'st-sl' + (inside(r) ? ' in' : '')).attr('text-anchor', 'middle').attr('x', cx)
      .attr('y', (r) => inside(r) ? y(r.so) + 16 : y(r.so) - 8).text((r) => KX.fshort(r.so));
    svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'st-tg').attr('text-anchor', 'middle').attr('x', cx)
      .attr('y', (r) => near(r) ? y(r.target_so) + 17 : (r.target_so > r.so && !inside(r) && y(r.so) - y(r.target_so) < 22 ? y(r.so) - 24 : y(r.target_so) - 10)).text((r) => KX.fshort(r.target_so));
  }
  svg.append('line').attr('class', 'st-ax').attr('x1', lw).attr('x2', W - 6).attr('y1', Hc).attr('y2', Hc);
  const r0 = Hc + 22;
  svg.append('text').attr('class', 'st-ml').attr('x', 0).attr('y', Hc + 15).text('BULAN');
  svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'st-mo').attr('text-anchor', 'middle').attr('x', cx).attr('y', Hc + 15).text((r) => r.label);
  [['SO', (r) => fmt(r.so), 'st-v'], ['TARGET', (r) => fmt(r.target_so), 'st-vt'], ['ACH', null, '']].forEach(([lab, f, cls], i) => {
    const yy = r0 + i * rowH;
    svg.append('rect').attr('class', 'st-row' + (i % 2 ? '' : ' z')).attr('x', 0).attr('y', yy).attr('width', W).attr('height', rowH).attr('rx', 4);
    svg.append('text').attr('class', 'st-ml').attr('x', 8).attr('y', yy + 17).text(lab);
    if (f) svg.append('g').selectAll('text').data(rows).join('text').attr('class', cls).attr('text-anchor', 'middle').attr('x', cx).attr('y', yy + 17).text(f);
    else {
      const cw = Math.min(bw + 6, 62);
      const gg = svg.append('g').selectAll('g').data(rows).join('g');
      gg.append('rect').attr('class', (r) => 'st-chip ' + tone(ach(r))).attr('x', (r) => cx(r) - cw / 2).attr('y', yy + 4).attr('width', cw).attr('height', rowH - 8).attr('rx', (rowH - 8) / 2);
      gg.append('text').attr('class', (r) => 'st-ct ' + tone(ach(r))).attr('text-anchor', 'middle').attr('x', cx).attr('y', yy + 17).text((r) => bw >= 44 ? KX.fp(ach(r)) : d3.format('.0f')(ach(r) || 0) + '%');
    }
  });
  col.on('pointermove pointerdown', function (ev, r) { col.classed('on', (d) => d === r); tp.show(ev, tipT(r)); }).on('pointerleave', () => { col.classed('on', false); tp.hide(); });
  svg.selectAll('rect.b').on('pointermove pointerdown', (ev, r) => { col.classed('on', (d) => d === r); tp.show(ev, tipT(r)); }).on('pointerleave', () => { col.classed('on', false); tp.hide(); });
});

// ---------- Total Score per bulan (v2 layout) ----------
dash.draw('trend-score2', (el) => {
  const rows = kxTrend(); el.replaceChildren();
  if (!rows || !rows.length) { KX.empty(el, dash.data('trend_all'), 'Data tren'); return; }
  rows.sort((a, b) => a.month - b.month);
  const v = (r) => r.total_score; const tone = (s) => s == null ? 'nt' : s >= 100 ? 'up' : s >= 70 ? 'wn' : 'dn';
  const vals = rows.map(v).filter((s) => s != null); const last = rows[rows.length - 1], prev = rows[rows.length - 2];
  const pk = rows.slice().sort((a, b) => (v(b) || 0) - (v(a) || 0))[0]; const ok = rows.filter((r) => (v(r) || 0) >= 100);
  const dl = prev && v(prev) != null && v(last) != null ? v(last) - v(prev) : null;
  const kp = sxEl('div', 'st-k');
  const tile = (cls, k, val, s) => { const t = sxEl('div', 'st-t ' + cls); t.append(sxEl('span', null, k), sxEl('b', null, val), sxEl('i', null, s)); kp.append(t); };
  tile('hero', 'Total Score ' + last.label + (last.partial ? ' (berjalan)' : ''), KX.fp(v(last)), dl == null ? '' : (dl >= 0 ? '▲ +' : '▼ ') + d3.format('.1f')(dl) + ' poin vs ' + prev.label);
  tile(tone(d3.median(vals)), 'Median Jan–' + last.label, KX.fp(d3.median(vals)), 'rata-rata ' + KX.fp(d3.mean(vals)));
  tile(ok.length ? 'up' : 'dn', 'Bulan score ≥100%', ok.length + ' dari ' + rows.length, ok.length ? ok.map((r) => r.label).join(', ') : 'belum ada');
  tile('gold', 'Puncak', pk ? pk.label + ' · ' + KX.fp(v(pk)) : '—', 'terendah ' + (() => { const lo = rows.slice().sort((a, b) => (v(a) || 0) - (v(b) || 0))[0]; return lo.label + ' · ' + KX.fp(v(lo)); })());
  el.append(kp);
  const W = el.clientWidth || 600, lw = 40, top = 30, Hc = 250, rowH = 26, H = Hc + 22 + rowH + 6;
  const x = d3.scalePoint().domain(rows.map((r) => r.label)).range([lw + 18, W - 22]);
  const ymax = Math.max(120, d3.max(vals) * 1.12);
  const y = d3.scaleLinear().domain([0, ymax]).range([Hc, top]);
  const svg = d3.select(el).append('svg').attr('class', 'st-svg').attr('width', '100%').attr('height', H).attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none').style('height', H + 'px').attr('role', 'img').attr('aria-label', 'Total Score per bulan, ' + KX.scopeName());
  const df = svg.append('defs'); const uid = 'sc' + Math.random().toString(36).slice(2, 7);
  const ag = df.append('linearGradient').attr('id', uid + 'a').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
  ag.append('stop').attr('offset', 0).attr('stop-color', '#3a4f86').attr('stop-opacity', 0.45); ag.append('stop').attr('offset', 1).attr('stop-color', '#3a4f86').attr('stop-opacity', 0.02);
  const lg = df.append('linearGradient').attr('id', uid + 'l').attr('gradientUnits', 'userSpaceOnUse').attr('x1', 0).attr('x2', 0).attr('y1', y(ymax)).attr('y2', y(0));
  const stop = (val, c) => lg.append('stop').attr('offset', 1 - val / ymax).attr('stop-color', c);
  stop(ymax, '#1f8a3b'); stop(100, '#1f8a3b'); stop(100, '#c98f1d'); stop(70, '#c98f1d'); stop(70, '#c62828'); stop(0, '#c62828');
  const tp = KX.tip(el);
  [[100, ymax, 'zg'], [70, 100, 'zw'], [0, 70, 'zr']].forEach(([a, b, c]) => svg.append('rect').attr('class', 'sz ' + c).attr('x', lw).attr('width', W - lw).attr('y', y(b)).attr('height', y(a) - y(b)));
  svg.append('text').attr('class', 'sz-t zg').attr('x', lw + 8).attr('y', y(ymax) + 14).text('ZONA ON TRACK ≥100%');
  [0, 50, 100, 150, 200, 250, 300, 350, 400].filter((t) => t <= ymax).forEach((t) => svg.append('text').attr('class', 'st-yl').attr('x', lw - 6).attr('y', y(t) + 4).attr('text-anchor', 'end').text(t));
  svg.append('line').attr('class', 'sz-100').attr('x1', lw).attr('x2', W).attr('y1', y(100)).attr('y2', y(100));
  const col = svg.append('g').selectAll('rect').data(rows).join('rect').attr('class', 'st-col').attr('x', (r) => x(r.label) - x.step() / 2).attr('width', x.step()).attr('y', top - 16).attr('height', Hc - top + 16 + 22 + rowH).attr('rx', 6);
  const pts = rows.filter((r) => v(r) != null);
  svg.append('path').attr('class', 'sc-area').attr('fill', `url(#${uid}a)`).attr('d', d3.area().x((r) => x(r.label)).y0(Hc).y1((r) => y(v(r))).curve(d3.curveMonotoneX)(pts));
  svg.append('path').attr('class', 'sc-line').attr('stroke', `url(#${uid}l)`).attr('d', d3.line().x((r) => x(r.label)).y((r) => y(v(r))).curve(d3.curveMonotoneX)(pts));
  const g = svg.append('g').selectAll('g').data(pts).join('g');
  g.append('circle').attr('class', (r) => 'sc-halo ' + tone(v(r))).attr('cx', (r) => x(r.label)).attr('cy', (r) => y(v(r))).attr('r', (r) => r === pk || r.partial ? 11 : 0);
  g.append('circle').attr('class', (r) => 'sc-dot ' + (r.partial ? 'now' : tone(v(r)))).attr('cx', (r) => x(r.label)).attr('cy', (r) => y(v(r))).attr('r', (r) => r.partial ? 6.5 : 5.5)
    .attr('data-source', 'trend_all').attr('data-field', 'total_score').attr('data-where', (r) => 'id=' + r.id);
  const pw = 40, ph = 19;
  g.append('rect').attr('class', (r) => 'sc-pill ' + tone(v(r))).attr('x', (r) => x(r.label) - pw / 2).attr('y', (r) => y(v(r)) - ph - 11).attr('width', pw).attr('height', ph).attr('rx', ph / 2);
  g.append('text').attr('class', 'sc-pt').attr('text-anchor', 'middle').attr('x', (r) => x(r.label)).attr('y', (r) => y(v(r)) - 17).text((r) => { const t = Math.round(v(r)); return (t === 100 && v(r) < 100) || (t === 70 && v(r) < 70) ? d3.format('.1f')(v(r)) : String(t); });
  g.filter((r) => r === pk).append('text').attr('class', 'sc-pk').attr('text-anchor', 'middle').attr('x', (r) => x(r.label)).attr('y', (r) => y(v(r)) - ph - 17).text('★ PUNCAK');
  svg.append('line').attr('class', 'st-ax').attr('x1', lw).attr('x2', W).attr('y1', Hc).attr('y2', Hc);
  svg.append('g').selectAll('text').data(rows).join('text').attr('class', 'st-mo').attr('text-anchor', 'middle').attr('x', (r) => x(r.label)).attr('y', Hc + 15).text((r) => r.label);
  const yy = Hc + 22;
  svg.append('rect').attr('class', 'st-row z').attr('x', 0).attr('y', yy).attr('width', W).attr('height', rowH).attr('rx', 4);
  svg.append('text').attr('class', 'st-ml').attr('x', 6).attr('y', yy + 17).text('Δ');
  svg.append('g').selectAll('text').data(rows).join('text').attr('text-anchor', 'middle').attr('x', (r) => x(r.label)).attr('y', yy + 17)
    .attr('class', (r, i) => { const p = rows[i - 1]; if (!p || v(p) == null || v(r) == null) return 'sc-d'; return 'sc-d ' + (v(r) >= v(p) ? 'up' : 'dn'); })
    .text((r, i) => { const p = rows[i - 1]; if (!p || v(p) == null || v(r) == null) return '—'; const d = v(r) - v(p); return (d >= 0 ? '▲' : '▼') + d3.format('.0f')(Math.abs(d)); });
  const tipT = (r, i) => { const p = rows[i - 1]; const d = p && v(p) != null && v(r) != null ? v(r) - v(p) : null; return `${r.label}${r.partial ? ' (berjalan)' : ''}: Total Score ${KX.fp(v(r))}${d == null ? '' : ' · ' + (d >= 0 ? '+' : '') + d3.format('.1f')(d) + ' poin vs ' + p.label}`; };
  col.on('pointermove pointerdown', function (ev, r) { col.classed('on', (d) => d === r); tp.show(ev, tipT(r, rows.indexOf(r))); }).on('pointerleave', () => { col.classed('on', false); tp.hide(); });
});

// ---------- KPI per bulan per wilayah ----------
dash.calc('kpi_month', {
  title: 'KPI per bulan per wilayah',
  description: 'Jan–Okt dari file riwayat, November dari sheet berjalan. Ach = realisasi ÷ target. Rank dihitung dari Total Score dalam level yang sama.',
  inputs: ['history', 'kpi_nov'],
  fn: (history, nov) => {
    const r1 = (v) => v == null || !isFinite(v) ? null : Math.round(v * 10) / 10;
    const pct = (a, t) => t ? r1(a / t * 100) : null;
    const br = {}; nov.forEach((n) => { br[n.key] = n.branch || null; });
    const rows = history.map((h) => {
      const t = Number(h.target_so), so = Number(h.so), tr = Number(h.target_recharge), rc = Number(h.recharge), tn = Number(h.target_renewal), rn = Number(h.renewal);
      return {key: h.key, level: h.level, name: h.name, branch: br[h.key] || null, month: Number(h.month), partial: false,
        d2c: Number(h.d2c) || null, target_so: t, so, so_pct: pct(so, t), recharge: rc, recharge_pct: pct(rc, tr), renewal: rn, renewal_pct: pct(rn, tn),
        postpaid: h.postpaid === '' || h.postpaid == null ? null : Number(h.postpaid), target_postpaid: h.target_postpaid ? Number(h.target_postpaid) : null,
        postpaid_pct: (h.postpaid === '' || h.postpaid == null || !Number(h.target_postpaid)) ? null : pct(Number(h.postpaid), Number(h.target_postpaid)), postpaid_src: h.postpaid_src || '',
        total_score: h.total_score === '' ? null : Number(h.total_score)};
    });
    nov.forEach((n) => rows.push({key: n.key, level: n.level, name: n.name, branch: n.branch || null, month: KX_CUR, partial: true,
      d2c: n.d2c, target_so: n.target_so, so: n.so, so_pct: n.so_vs_target, recharge: n.recharge, recharge_pct: n.recharge_pct, renewal: n.renewal, renewal_pct: n.renewal_pct,
      postpaid: n.postpaid, target_postpaid: n.target_postpaid, postpaid_pct: n.postpaid_pct, postpaid_src: 'kpi', total_score: n.total_score}));
    const g = d3.group(rows, (r) => r.month + '|' + r.level);
    g.forEach((list) => { const s = list.slice().sort((a, b) => (b.total_score || 0) - (a.total_score || 0)); list.forEach((r) => { r.rank = r.level === 'region' ? null : s.indexOf(r) + 1; }); });
    const byKey = d3.group(rows, (r) => r.key);
    rows.forEach((r) => { const p = (byKey.get(r.key) || []).find((x) => x.month === r.month - 1); r.score_delta = p && p.total_score != null && r.total_score != null ? r1(r.total_score - p.total_score) : null; r.id = r.key + '|' + r.month; });
    return rows.sort((a, b) => a.month - b.month);
  }
});
let kxMonthSel = null;
dash.draw('kpi-month', (el) => {
  const d = dash.data('kpi_month');
  if (d.status !== 'ok' || !d.data) { KX.empty(el, d, 'Data KPI bulanan'); return; }
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const months = [...new Set(d.data.map((r) => r.month))].sort((a, b) => a - b);
  if (kxMonthSel == null || !months.includes(kxMonthSel)) kxMonthSel = months[months.length - 1];
  const render = () => {
    const p = KX.params(); const m = kxMonthSel;
    const order = kxRows().map((r) => r.key).filter((k) => !p.cluster || k === 'R-JABAR' || k === 'B-' + p.branch || k === 'C-' + p.cluster);
    const rowsM = d.data.filter((r) => r.month === m);
    el.replaceChildren();
    const top = sxEl('div', 'tb-top'); const tt = sxEl('div');
    tt.append(sxEl('h2', null, 'KPI D2C per bulan · ' + names[m - 1] + ' ' + KX_YEAR + '' + (rowsM.some((r) => r.partial) ? ' (berjalan)' : '')),
      sxEl('div', 'tb-sub', 'Pilih bulan untuk melihat capaian Jabar, branch dan cluster. Ikut filter Branch dan Cluster di atas.'));
    const seg = sxEl('div', 'tb-seg km-seg');
    months.forEach((mm) => { const b = sxEl('button', mm === m ? 'on' : '', names[mm - 1]); b.type = 'button'; b.setAttribute('aria-pressed', mm === m ? 'true' : 'false'); b.addEventListener('click', () => { kxMonthSel = mm; render(); }); seg.append(b); });
    top.append(tt, seg); el.append(top);
    const tb = sxEl('table', 'kx-table kx-matrix km-t'); tb.dataset.source = 'kpi_month'; tb.dataset.rowKey = 'id';
    const h = tb.createTHead().insertRow();
    [['name', 'Wilayah'], ['d2c', 'D2C'], ['target_so', 'Target SO'], ['so', 'SO'], ['so_pct', 'Ach SO'], ['recharge_pct', 'Recharge'], ['renewal_pct', 'Renewal'], ['postpaid', 'Postpaid (unit)'], ['postpaid_pct', 'Postpaid'], ['total_score', 'Total Score'], ['score_delta', 'Δ vs bln lalu'], ['rank', 'Rank']].forEach(([f, t]) => { const c = sxEl('th', null, t); c.dataset.field = f; h.append(c); });
    const body = tb.createTBody(); const nov = KX.kpi().data || [];
    order.forEach((k) => {
      const r = rowsM.find((x) => x.key === k); if (!r) return;
      const tr = body.insertRow(); tr.dataset.key = r.id; tr.className = 'lv-' + r.level + (k === KX.scopeKey() ? ' sel' : '');
      tr.insertCell().textContent = r.level === 'region' ? 'JABAR' : (r.level === 'branch' ? 'Branch ' : '') + KX.tc(r.name);
      tr.insertCell().textContent = KX.fn(r.d2c); tr.insertCell().textContent = KX.fn(r.target_so);
      tr.insertCell().append(KX.mk('span', KX.fn(r.so), 'kpi_month', 'so', 'id=' + r.id));
      ['so_pct', 'recharge_pct', 'renewal_pct'].forEach((f) => tr.insertCell().append(KX.pill(r[f])));
      const pu = tr.insertCell(); pu.textContent = r.postpaid == null ? '—' : KX.fn(r.postpaid) + ' / ' + KX.fn(r.target_postpaid) + (r.postpaid_src === 'halo' ? ' ᴴ' : ''); if (r.postpaid_src === 'halo') pu.title = 'Sumber: 202611 Reward Halo Direct Sales (DATABASE DS, SALES M, 30-11-2026)';
      ['postpaid_pct', 'total_score'].forEach((f) => tr.insertCell().append(KX.pill(r[f])));
      const dc = tr.insertCell(); dc.textContent = r.score_delta == null ? '—' : (r.score_delta >= 0 ? '▲ +' : '▼ ') + d3.format('.1f')(r.score_delta); dc.className = r.score_delta == null ? '' : r.score_delta >= 0 ? 'km-up' : 'km-dn';
      tr.insertCell().textContent = r.rank ? String(r.rank) : '—';
      const nr = nov.find((x) => x.key === k); if (nr) tr.addEventListener('click', () => KX.pick(nr));
    });
    const w = sxEl('div', 'kx-tw'); w.append(tb); el.append(w);
    el.append(sxEl('p', 'kx-note', 'Ach SO = SO ÷ Target SO. Recharge dan Renewal = realisasi ÷ target bulan itu. Total Score sesuai sheet bulan tersebut. Rank dihitung ulang dari Total Score dalam level yang sama (branch dengan branch, cluster dengan cluster). Postpaid = realisasi ÷ target Postpaid sheet KPI D2C. Postpaid November (ᴴ) diambil dari file 202611 Reward Halo Direct Sales (sheet DATABASE DS, SALES M per D2C, update 30-11-2026), bukan dari sheet KPI D2C (yang mencatat 11 untuk Jabar); Total Score November tetap angka sheet. Ecosystem dan Orbit hanya tersedia untuk bulan berjalan.'));
  };
  render();
});

// ---------- Achievement D2C per bulan (Jan–Okt dari file bulanan Linktree) ----------
const KX_MONTH_FILES = (window.KX_CONFIG && window.KX_CONFIG.files) || [];
const KX_BRANCH_OF = {'NEW KOTA BANDUNG': 'BANDUNG', 'NEW CIANJUR': 'BANDUNG', 'CIREBON RAYA': 'CIREBON', 'SUBANG INDRAMAYU': 'CIREBON', 'BANDUNG': 'SOREANG', 'SUMEDANG MAJALENGKA': 'SOREANG', 'GARUT': 'TASIKMALAYA', 'NEW TASIKMALAYA': 'TASIKMALAYA'};
const kxMm = (m) => (m < 10 ? '0' : '') + m;
const kxParseD2cMonth = (v) => {
  const num = (s) => { if (s == null || s === '') return null; const n = Number(String(s).split(',').join('').replace('%', '').trim()); return Number.isFinite(n) ? n : null; };
  const head = (v[0] || []).map((h) => String(h || '').trim());
  const iC = head.indexOf('Cluster'), iB = head.indexOf('Branch'), iTL = head.indexOf('TL Name'), T = head.indexOf('Target SO Payload'), iTot = head.indexOf('Total Score'), iSt = head.indexOf('Status Digipos DS');
  if (iC < 0 || T < 0 || iTot < 0) throw new Error('Kolom Cluster / Target SO Payload / Total Score tidak ditemukan di header Ach D2C.');
  const rows = [];
  v.slice(2).forEach((r, i) => {
    const cluster = String(r[iC] || '').trim(); if (!cluster) return;
    rows.push({row: i, cluster, branch: iB >= 0 ? String(r[iB] || '').trim() : (KX_BRANCH_OF[cluster] || ''), tl: iTL >= 0 ? String(r[iTL] || '').trim() : '',
      target_so: num(r[T + 2]), so_byu: num(r[T + 3]), so_simpati: num(r[T + 4]), so: num(r[T + 5]),
      eco_t1: num(r[T + 11]), eco_t2: num(r[T + 12]), eco_t3: num(r[T + 13]), eco_t4: num(r[T + 14]), eco_a1: num(r[T + 15]), eco_a2: num(r[T + 16]), eco_a3: num(r[T + 17]), eco_a4: num(r[T + 18]),
      target_recharge: num(r[T + 24]), target_renewal: num(r[T + 25]), recharge: num(r[T + 26]), renewal: num(r[T + 27]),
      target_postpaid: num(r[T + 33]), postpaid: num(r[T + 34]), target_orbit: num(r[T + 38]), orbit: num(r[T + 39]),
      total_score: num(r[iTot]), status: iSt >= 0 ? String(r[iSt] || '').trim() : ''});
  });
  return rows;
};
KX_MONTH_FILES.forEach((id, k) => {
  const m = k + 1;
  dash.loader('d2c_m' + kxMm(m), {
    description: 'Sheet Ach D2C kolom K-CF bulan ke-' + m + ' (baris 3-4 header, tanpa kontak pribadi). Kolom dicari dari judul header karena posisi kolom bergeser antarbulan.',
    fn: ({answer}) => {
      const v = (answer && (answer.values || (answer.content && answer.content.values))) || null;
      if (!v) throw new Error('Jawaban Google Sheets tidak berisi values.');
      const rows = kxParseD2cMonth(v);
      return {data: rows, columns: Object.keys(rows[0] || {row: 1})};
    }
  });
  dash.loader('nm_m' + kxMm(m), {
    description: 'Kolom nama D2C bulan ke-' + m + ' (A5:A130).',
    fn: ({answer}) => {
      const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
      return {data: v.map((r, i) => ({row: i, name: String((r || [])[0] || '').trim()})), columns: ['row', 'name']};
    }
  });
});
dash.calc('d2c_month', {
  title: 'Achievement per D2C per bulan',
  description: 'Jan–Okt dari sheet Ach D2C tiap file bulanan, November dari d2c_kpi. Rumus sama dengan November: New Sales = SO ÷ 400, Ecosystem = 4 segmen dibatasi target, lainnya realisasi ÷ target. Total Score dari sheet.',
  inputs: KX_MONTH_FILES.flatMap((x, k) => ['d2c_m' + kxMm(k + 1), 'nm_m' + kxMm(k + 1)]).concat(['d2c_kpi']),
  fn: (...args) => {
    const r1 = (x) => (x == null || !Number.isFinite(x)) ? null : Math.round(x * 10) / 10;
    const out = [];
    for (let k = 0; k < KX_MONTH_FILES.length; k++) {
      const d = args[2 * k] || [], names = args[2 * k + 1] || []; const m = k + 1;
      const nm = new Map(names.map((n) => [n.row, n.name]));
      d.forEach((r) => {
        const et = [r.eco_t1, r.eco_t2, r.eco_t3, r.eco_t4].map((x) => x == null ? null : Number(x)), ea = [r.eco_a1, r.eco_a2, r.eco_a3, r.eco_a4].map((x) => x == null ? null : Number(x));
        const tSum = et.reduce((s, x) => s + (x || 0), 0);
        out.push({month: m, key: 'M' + m + '-' + r.row, name: nm.get(r.row) || '', branch: r.branch, cluster: r.cluster, tl: r.tl, active: r.status === 'Aktif',
          so: r.so, target_so: r.target_so, ns_bench: r1((r.so || 0) / 400 * 100),
          eco_pct: tSum ? r1(ea.reduce((s, a, i) => s + Math.min(a || 0, et[i] || 0), 0) / tSum * 100) : null,
          recharge_pct: r.target_recharge ? r1(r.recharge / r.target_recharge * 100) : null, renewal_pct: r.target_renewal ? r1(r.renewal / r.target_renewal * 100) : null,
          postpaid_pct: r.target_postpaid ? r1(r.postpaid / r.target_postpaid * 100) : null, orbit_pct: r.target_orbit ? r1(r.orbit / r.target_orbit * 100) : null,
          total_score: r.total_score});
      });
    }
    (args[args.length - 1] || []).forEach((r) => out.push({...r, month: KX_CUR, key: 'M' + KX_CUR + '-' + r.key}));
    return out;
  }
});
let kxAchMonth = null;
dash.draw('d2c-ach-month', (el) => {
  const d = dash.data('d2c_month');
  if (d.status !== 'ok' || !d.data) { KX.empty(el, d, 'Data Achievement D2C bulanan'); return; }
  const names = KX_MON_LONG;
  const months = [...new Set(d.data.map((r) => r.month))].sort((a, b) => a - b);
  if (kxAchMonth == null || !months.includes(kxAchMonth)) kxAchMonth = months[months.length - 1];
  const render = () => {
    const p = KX.params(); const m = kxAchMonth;
    const inScope = d.data.filter((x) => x.month === m && (!p.cluster || x.cluster === p.cluster) && (!p.branch || x.branch === p.branch));
    const pool = inScope.filter((x) => x.active);
    el.replaceChildren();
    const top = sxEl('div', 'tb-top'); const tt = sxEl('div');
    tt.append(sxEl('h2', null, 'Achievement per D2C · ' + names[m - 1] + ' ' + KX_YEAR + '' + (m === KX_CUR ? ' (berjalan)' : '')), sxEl('div', 'tb-sub', 'Pilih bulan. Diurutkan menurut Total Score, ikut filter Branch dan Cluster di atas.'));
    const seg = sxEl('div', 'tb-seg km-seg');
    months.forEach((mm) => { const b = sxEl('button', mm === m ? 'on' : '', names[mm - 1].slice(0, 3)); b.type = 'button'; b.setAttribute('aria-pressed', mm === m ? 'true' : 'false'); b.addEventListener('click', () => { kxAchMonth = mm; render(); }); seg.append(b); });
    top.append(tt, seg); el.append(top);
    const sc = pool.map((x) => x.total_score).filter((v) => v != null);
    const sum = sxEl('div', 'ad-sum');
    const tile = (k, v, sub, tone) => { const t = sxEl('div', 'ad-k' + (tone ? ' ' + tone : '')); t.append(sxEl('span', null, k), sxEl('b', null, v), sxEl('i', null, sub)); return t; };
    sum.append(tile('D2C aktif', KX.fn(pool.length), (inScope.length - pool.length) + ' tidak aktif, tidak dirangking'), tile('Rata-rata Total Score', KX.fp(sc.length ? d3.mean(sc) : null), KX.scopeName()),
      tile('Score ≥100%', KX.fn(sc.filter((v) => v >= 100).length), 'D2C on track', 'up'), tile('Score 70–99%', KX.fn(sc.filter((v) => v >= 70 && v < 100).length), 'perlu perhatian', 'wn'), tile('Score <70%', KX.fn(sc.filter((v) => v < 70).length), 'kritis', 'dn'));
    el.append(sum);
    const tb = sxEl('table', 'kx-table ad-t'); tb.dataset.source = 'd2c_month'; tb.dataset.rowKey = 'key';
    const h = tb.createTHead().insertRow();
    [['', '#'], ['name', 'D2C'], ['cluster', 'Cluster'], ['so', 'SO'], ['target_so', 'Target SO'], ['ns_bench', 'New Sales'], ['eco_pct', 'Ecosystem'], ['recharge_pct', 'Recharge'], ['renewal_pct', 'Renewal'], ['postpaid_pct', 'Postpaid'], ['orbit_pct', 'Orbit'], ['total_score', 'Total Score'], ['', 'Status']].forEach(([f, t]) => { const c = sxEl('th', null, t); if (f) c.dataset.field = f; h.append(c); });
    const body = tb.createTBody();
    pool.slice().sort((a, b) => ((b.total_score || 0) - (a.total_score || 0)) || ((b.so || 0) - (a.so || 0))).forEach((x, i) => {
      const tr = body.insertRow(); tr.dataset.key = x.key;
      tr.insertCell().textContent = String(i + 1);
      const n = tr.insertCell(); n.className = 'ad-nm'; n.append(sxEl('b', null, KX.tc(x.name) || '—'), sxEl('span', null, 'TL ' + KX.tc(x.tl)));
      tr.insertCell().textContent = KX.tc(x.cluster); tr.insertCell().textContent = KX.fn(x.so); tr.insertCell().textContent = KX.fn(x.target_so);
      ['ns_bench', 'eco_pct', 'recharge_pct', 'renewal_pct', 'postpaid_pct', 'orbit_pct', 'total_score'].forEach((f) => tr.insertCell().append(KX.pill(x[f])));
      tr.insertCell().textContent = sxStatus(x.total_score);
    });
    if (!pool.length) { const tr = body.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.textContent = 'Tidak ada D2C aktif di filter ini untuk bulan ' + names[m - 1] + '.'; }
    const w = sxEl('div', 'kx-tw ad-tw'); w.append(tb); el.append(w);
    el.append(sxEl('p', 'kx-note', 'Sumber: sheet Ach D2C di file KPI D2C bulanan (Linktree massmarketjabar2). New Sales = SO ÷ 400 (benchmark score resmi per D2C). Total Score dari sheet. Hanya D2C berstatus Aktif yang dirangking.'));
  };
  render();
});

// ---------- SO per cluster: Target vs Actual ----------
dash.draw('so-cluster', (el) => {
  const d = dash.data('trend_all');
  if (d.status !== 'ok' || !d.data) { KX.empty(el, d, 'Data SO cluster'); return; }
  const allowed = new Set(KX.clusters().map((c) => 'C-' + c.name));
  const cl = d.data.filter((r) => r.level === 'cluster' && allowed.has(r.key));
  if (!cl.length) { el.replaceChildren(sxEl('div', 'kx-empty', 'Tidak ada cluster di filter ini.')); return; }
  const last = d3.max(cl, (r) => r.month);
  const list = [...d3.group(cl, (r) => r.key)].map(([k, rs]) => {
    const n = rs.find((r) => r.month === last) || {};
    const ts = d3.sum(rs, (r) => r.target_so || 0), ss = d3.sum(rs, (r) => r.so || 0);
    return {k, name: rs[0].name, id: n.id, so: n.so, t: n.target_so, ach: n.target_so ? n.so / n.target_so * 100 : null, yso: ss, yt: ts, yach: ts ? ss / ts * 100 : null};
  }).sort((a, b) => (b.ach || 0) - (a.ach || 0));
  const mx = d3.max(list, (o) => Math.max(o.so || 0, o.t || 0)) || 1;
  const tone = (v) => v == null ? '' : v >= 100 ? 'p' : v >= 70 ? 'w' : 'n';
  const tb = sxEl('table', 'kx-table sc-t'); tb.dataset.source = 'trend_all';
  const th = tb.createTHead();
  const g = th.insertRow(); g.className = 'sc-g';
  [['', 1], [KX_MON_LONG[KX_CUR - 1] + ' ' + KX_YEAR + ' (berjalan)', 5], ['Kumulatif Jan–' + KX_MON[KX_CUR - 1], 3]].forEach(([t, n]) => { const c = sxEl('th', null, t); c.colSpan = n; g.append(c); });
  const h = th.insertRow();
  ['Cluster', 'SO vs Target', 'Target SO', 'SO', 'Gap', 'Ach', 'Target SO', 'SO', 'Ach'].forEach((t) => h.append(sxEl('th', null, t)));
  const body = tb.createTBody(); const tot = {so: 0, t: 0, yso: 0, yt: 0};
  list.forEach((o) => {
    tot.so += o.so || 0; tot.t += o.t || 0; tot.yso += o.yso; tot.yt += o.yt;
    const tr = body.insertRow(); tr.dataset.key = o.k;
    tr.insertCell().textContent = KX.tc(o.name);
    const bc = tr.insertCell(); bc.className = 'sc-bc'; const bx = sxEl('div', 'sc-bar');
    const f = sxEl('i', 'sc-f ' + tone(o.ach)); f.style.width = (o.so || 0) / mx * 100 + '%';
    const tk = sxEl('b', 'sc-tk'); tk.style.left = (o.t || 0) / mx * 100 + '%'; tk.title = 'Target ' + KX.fn(o.t);
    bx.append(f, tk); bc.append(bx);
    tr.insertCell().textContent = KX.fn(o.t);
    tr.insertCell().append(KX.mk('b', KX.fn(o.so), 'trend_all', 'so', 'id=' + o.id));
    const gp = tr.insertCell(); const gv = (o.so || 0) - (o.t || 0); gp.textContent = (gv > 0 ? '+' : '') + KX.fn(gv); gp.className = gv >= 0 ? 'p' : 'n';
    const a = tr.insertCell(); a.textContent = KX.fp(o.ach); a.className = 'sc-a ' + tone(o.ach);
    tr.insertCell().textContent = KX.fn(o.yt); tr.insertCell().textContent = KX.fn(o.yso);
    const ya = tr.insertCell(); ya.textContent = KX.fp(o.yach); ya.className = 'sc-a ' + tone(o.yach);
  });
  const ft = tb.createTFoot().insertRow(); const ach = tot.t ? tot.so / tot.t * 100 : null, yach = tot.yt ? tot.yso / tot.yt * 100 : null;
  ft.insertCell().textContent = list.length > 1 ? 'Total ' + list.length + ' cluster' : 'Total'; ft.insertCell();
  ft.insertCell().textContent = KX.fn(tot.t); ft.insertCell().textContent = KX.fn(tot.so);
  const fg = ft.insertCell(); const gt = tot.so - tot.t; fg.textContent = (gt > 0 ? '+' : '') + KX.fn(gt); fg.className = gt >= 0 ? 'p' : 'n';
  const fa = ft.insertCell(); fa.textContent = KX.fp(ach); fa.className = 'sc-a ' + tone(ach);
  ft.insertCell().textContent = KX.fn(tot.yt); ft.insertCell().textContent = KX.fn(tot.yso);
  const fy = ft.insertCell(); fy.textContent = KX.fp(yach); fy.className = 'sc-a ' + tone(yach);
  const w = sxEl('div', 'kx-tw'); w.append(tb); el.replaceChildren(w);
});

// ---------- Achievement D2C (all rows) ----------
dash.draw('d2c-ach-sum', (el) => {
  const pool = kxPool();
  if (!pool) { KX.empty(el, dash.data('d2c_kpi'), 'Data D2C'); return; }
  const all = dash.data('d2c_kpi').data || []; const p = KX.params();
  const inScope = all.filter((x) => (!p.cluster || x.cluster === p.cluster) && (!p.branch || x.branch === p.branch));
  const sc = pool.map((x) => x.total_score).filter((v) => v != null);
  const avg = sc.length ? d3.mean(sc) : null;
  const tile = (k, v, sub, tone) => { const t = sxEl('div', 'ad-k' + (tone ? ' ' + tone : '')); t.append(sxEl('span', null, k), sxEl('b', null, v), sxEl('i', null, sub)); return t; };
  el.replaceChildren(
    tile('D2C aktif', KX.fn(pool.length), (inScope.length - pool.length) + ' tidak aktif, tidak dirangking'),
    tile('Rata-rata Total Score', KX.fp(avg), KX.scopeName()),
    tile('Score ≥100%', KX.fn(sc.filter((v) => v >= 100).length), 'D2C on track', 'up'),
    tile('Score 70–99%', KX.fn(sc.filter((v) => v >= 70 && v < 100).length), 'perlu perhatian', 'wn'),
    tile('Score <70%', KX.fn(sc.filter((v) => v < 70).length), 'kritis', 'dn')
  );
});
dash.draw('d2c-ach', (el) => {
  const pool = kxPool();
  el.replaceChildren();
  if (!pool) { const tr = el.insertRow(); const td = tr.insertCell(); td.colSpan = 13; td.textContent = dash.data('d2c_kpi').status === 'error' ? 'Data gagal dimuat.' : 'Memuat…'; return; }
  const rows = pool.slice().sort((a, b) => ((b.total_score || 0) - (a.total_score || 0)) || ((b.so || 0) - (a.so || 0)));
  rows.forEach((x, i) => {
    const tr = el.insertRow(); tr.dataset.key = x.key;
    tr.insertCell().textContent = String(i + 1);
    const n = tr.insertCell(); n.className = 'ad-nm'; n.append(sxEl('b', null, KX.tc(x.name) || '—'), sxEl('span', null, 'TL ' + KX.tc(x.tl)));
    tr.insertCell().textContent = KX.tc(x.cluster);
    tr.insertCell().textContent = KX.fn(x.so);
    tr.insertCell().textContent = KX.fn(x.target_so);
    tr.insertCell().append(KX.pill(x.ns_bench));
    ['eco_pct', 'recharge_pct', 'renewal_pct', 'postpaid_pct', 'orbit_pct', 'total_score'].forEach((f) => tr.insertCell().append(KX.pill(x[f])));
    tr.insertCell().textContent = sxStatus(x.total_score);
  });
});

// ---------- Top 3 D2C per cluster (cards) ----------
dash.draw('d2c-cards', (el) => {
  const pool = kxPool(); const s = KX.svc();
  if (!pool) { KX.empty(el, dash.data('d2c_kpi'), 'Data D2C'); return; }
  el.replaceChildren();
  const names = [...new Set(pool.map((x) => x.cluster))];
  names.forEach((cn) => {
    const c = sxEl('div', 'dc-card'); const sub = pool.filter((x) => x.cluster === cn);
    const hd = sxEl('div', 'dc-h'); hd.append(sxEl('b', null, KX.tc(cn)), sxEl('span', null, sub.length + ' D2C aktif'));
    c.append(hd);
    const top = kxTop(sub, s, 3); const bot = kxBottom(sub, s, 3).filter((x) => !top.includes(x));
    const row = (x, n, cls) => { const r = sxEl('div', 'dc-r' + cls); r.append(sxEl('span', 'dc-n', String(n)), sxEl('span', 'dc-nm', KX.tc(x.name)), KX.mk('b', kxD2cVal(s, x), 'd2c_kpi', s.id === 'ns' ? 'so' : s.d, 'key=' + x.key)); return r; };
    c.append(sxEl('div', 'dc-lb up', 'Top 3'));
    if (!top.length) c.append(sxEl('div', 'kx-empty', 'Belum ada realisasi.'));
    top.forEach((x, i) => c.append(row(x, i + 1, '')));
    if (bot.length) { c.append(sxEl('div', 'dc-lb dn', 'Bottom 3')); bot.forEach((x, i) => c.append(row(x, sub.length - i, ' dc-b'))); }
    el.append(c);
  });
});
