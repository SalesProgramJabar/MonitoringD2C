
/* Standalone compatibility runtime for GitHub Pages.
   Reads public Google Sheets through GViz and local CSV/JSON snapshots. */
(() => {
  const loaders = new Map(), calcs = new Map(), draws = new Map(), cache = new Map();
  let params = { branch: '', cluster: '', service: 'total' };
  let lastHash = '';
  const status = (state, data=[], error=null) => ({status:state, data, error});
  const dash = window.dash = {
    loader(name, spec) { loaders.set(name, spec); },
    calc(name, spec) { calcs.set(name, spec); },
    draw(name, fn) { if (!draws.has(name)) draws.set(name, []); draws.get(name).push(fn); },
    data(name) { return cache.get(name) || status('loading'); },
    params() { return {...params}; },
    setParams(next) { params = {...params, ...next}; renderAll(); },
    resetParams() { params = {branch:'', cluster:'', service:'total'}; renderAll(); },
    setLink(id) { if (id && location.hash !== '#'+id) history.replaceState(null, '', '#'+id); },
    async start() { await loadEverything(); renderAll(); }
  };
  const parseCSV = (txt) => {
    const rows=[]; let row=[], cell='', q=false;
    for(let i=0;i<txt.length;i++){
      const c=txt[i], n=txt[i+1];
      if(c==='"' && q && n==='"'){cell+='"';i++;}
      else if(c==='"') q=!q;
      else if(c===',' && !q){row.push(cell);cell='';}
      else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&n==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}
      else cell+=c;
    }
    row.push(cell); if(row.some(x=>x!==''))rows.push(row);
    const [head,...body]=rows;
    return body.map(r=>Object.fromEntries(head.map((h,i)=>[h,(r[i]??'')])));
  };
  const cfgPromise = fetch('datasets.json').then(r=>{if(!r.ok)throw Error('datasets.json tidak dapat dibaca');return r.json();});
  async function sheetValues(conf) {
    const [sheet, range] = conf.range.split('!');
    const sheetName = sheet.replace(/^'|'$/g,'');
    const url = `https://docs.google.com/spreadsheets/d/${conf.spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}&range=${encodeURIComponent(range)}`;
    const res = await fetch(url);
    if(!res.ok) throw Error('Google Sheets tidak dapat diakses (HTTP '+res.status+'). Pastikan spreadsheet dapat dilihat oleh publik.');
    const raw=await res.text();
    const m=raw.match(/google\.visualization\.Query\.setResponse\((.*)\);?\s*$/s);
    if(!m) throw Error('Respons Google Sheets tidak valid atau akses publik belum diaktifkan.');
    const obj=JSON.parse(m[1]);
    if(obj.status==='error') throw Error((obj.errors||[]).map(e=>e.detailed_message||e.message).join('; ')||'Google Sheets query error');
    return (obj.table?.rows||[]).map(r=>(r.c||[]).map(c=>c ? (c.v??c.f??'') : ''));
  }
  async function loadOne(name, conf) {
    const spec=loaders.get(name); if(!spec) return;
    try {
      let answer;
      if(conf?.json){
        const res=await fetch(conf.json); if(!res.ok) throw Error('File '+conf.json+' tidak ditemukan');
        answer={values:await res.json()};
      } else if(conf?.file){
        const res=await fetch(conf.file); if(!res.ok) throw Error('File '+conf.file+' tidak ditemukan');
        answer={values:parseCSV(await res.text())};
      } else if(conf?.spreadsheetId) answer={values:await sheetValues(conf)};
      else throw Error('Konfigurasi sumber '+name+' tidak ditemukan di datasets.json');
      const result=spec.fn({answer}) || {};
      cache.set(name,status('ok',result.data||[],null));
    } catch(e) {
      console.error('[Dashboard] '+name,e);
      cache.set(name,status('error',[],e.message||String(e)));
    }
  }
  async function resolve(name, seen=new Set()) {
    if(cache.has(name) && cache.get(name).status!=='loading') return cache.get(name).data;
    if(loaders.has(name)){
      const cfg=await cfgPromise;
      let conf=cfg[name];
      if(!conf && /^d2c_m\d{2}$/.test(name)){
        const m=name.slice(-2); const ids=['1iyet1OUTmF5LwFSp70JyFo5jNd9hQs-aJtgrzrV0qfc','1AfdMu7r1Ga7cHnK2uHyeNcUMsadSNYMmuj8VzFUNZTw','1w0bHbbe5EuszHdJgdW3j0lk2aKhobRitOLTXR0CIyV8','1lLMAijbmBWFia3mXmaHyHIRhZ-6Uj5TqPcScyLd5DoY','1wwmCTSGpnlHnoWdNBPTPZBZjT5hgDxOEyk8k0OeoPwk','16AFaINSDASBGBlNlxugGO2Ixei4xfkKpxyHtg5lXikE','1ajQ8jGJnPnfLTGin1hqb0jFQu8bGGvtyMC0VFQypqlM','1Z1qBzZqvBhKH4HfcfyWgSgMkYQeZFyWeNVOwvrtYHrg','1oZMZqAO8nqLWyyJPgPoOQbqqA96AFpVdwYPTEnlciSU','1TUxm_2vEizvCKgh0UlG1bQyWHMN_nh9GOdBeNBvDtPA'];
        conf={spreadsheetId:ids[Number(m)-1],range:"'Ach D2C'!K3:CF130"};
      }
      if(!conf && /^nm_m\d{2}$/.test(name)){
        const m=name.slice(-2); const ids=['1iyet1OUTmF5LwFSp70JyFo5jNd9hQs-aJtgrzrV0qfc','1AfdMu7r1Ga7cHnK2uHyeNcUMsadSNYMmuj8VzFUNZTw','1w0bHbbe5EuszHdJgdW3j0lk2aKhobRitOLTXR0CIyV8','1lLMAijbmBWFia3mXmaHyHIRhZ-6Uj5TqPcScyLd5DoY','1wwmCTSGpnlHnoWdNBPTPZBZjT5hgDxOEyk8k0OeoPwk','16AFaINSDASBGBlNlxugGO2Ixei4xfkKpxyHtg5lXikE','1ajQ8jGJnPnfLTGin1hqb0jFQu8bGGvtyMC0VFQypqlM','1Z1qBzZqvBhKH4HfcfyWgSgMkYQeZFyWeNVOwvrtYHrg','1oZMZqAO8nqLWyyJPgPoOQbqqA96AFpVdwYPTEnlciSU','1TUxm_2vEizvCKgh0UlG1bQyWHMN_nh9GOdBeNBvDtPA'];
        conf={spreadsheetId:ids[Number(m)-1],range:"'Ach D2C'!A5:A130"};
      }
      await loadOne(name,conf); return dash.data(name).data;
    }
    const spec=calcs.get(name); if(!spec) return [];
    if(seen.has(name)) throw Error('Ketergantungan data melingkar: '+name);
    seen.add(name);
    const args=[];
    for(const dep of spec.inputs||[]) args.push(await resolve(dep,new Set(seen)));
    try {
      const result=spec.fn(...args);
      cache.set(name,status('ok',result||[],null));
    } catch(e) {
      console.error('[Dashboard calc] '+name,e);
      cache.set(name,status('error',[],e.message||String(e)));
    }
    return dash.data(name).data;
  }
  async function loadEverything() {
    const cfg=await cfgPromise;
    if (cfg.history?.file) {
      try {
        const hr=await fetch(cfg.history.file);
        if(!hr.ok) throw Error('File riwayat tidak ditemukan');
        cache.set('history',status('ok',parseCSV(await hr.text()),null));
      } catch(e) { cache.set('history',status('error',[],e.message||String(e))); }
    }
    const names=[...loaders.keys()];
    for(let start=0; start<names.length; start+=4) await Promise.all(names.slice(start,start+4).map(async name=>{
      let conf=cfg[name];
      if(!conf && /^d2c_m\d{2}$/.test(name)) {
        const ids=['1iyet1OUTmF5LwFSp70JyFo5jNd9hQs-aJtgrzrV0qfc','1AfdMu7r1Ga7cHnK2uHyeNcUMsadSNYMmuj8VzFUNZTw','1w0bHbbe5EuszHdJgdW3j0lk2aKhobRitOLTXR0CIyV8','1lLMAijbmBWFia3mXmaHyHIRhZ-6Uj5TqPcScyLd5DoY','1wwmCTSGpnlHnoWdNBPTPZBZjT5hgDxOEyk8k0OeoPwk','16AFaINSDASBGBlNlxugGO2Ixei4xfkKpxyHtg5lXikE','1ajQ8jGJnPnfLTGin1hqb0jFQu8bGGvtyMC0VFQypqlM','1Z1qBzZqvBhKH4HfcfyWgSgMkYQeZFyWeNVOwvrtYHrg','1oZMZqAO8nqLWyyJPgPoOQbqqA96AFpVdwYPTEnlciSU','1TUxm_2vEizvCKgh0UlG1bQyWHMN_nh9GOdBeNBvDtPA'];
        conf={spreadsheetId:ids[Number(name.slice(-2))-1],range:"'Ach D2C'!K3:CF130"};
      } else if(!conf && /^nm_m\d{2}$/.test(name)) {
        const ids=['1iyet1OUTmF5LwFSp70JyFo5jNd9hQs-aJtgrzrV0qfc','1AfdMu7r1Ga7cHnK2uHyeNcUMsadSNYMmuj8VzFUNZTw','1w0bHbbe5EuszHdJgdW3j0lk2aKhobRitOLTXR0CIyV8','1lLMAijbmBWFia3mXmaHyHIRhZ-6Uj5TqPcScyLd5DoY','1wwmCTSGpnlHnoWdNBPTPZBZjT5hgDxOEyk8k0OeoPwk','16AFaINSDASBGBlNlxugGO2Ixei4xfkKpxyHtg5lXikE','1ajQ8jGJnPnfLTGin1hqb0jFQu8bGGvtyMC0VFQypqlM','1Z1qBzZqvBhKH4HfcfyWgSgMkYQeZFyWeNVOwvrtYHrg','1oZMZqAO8nqLWyyJPgPoOQbqqA96AFpVdwYPTEnlciSU','1TUxm_2vEizvCKgh0UlG1bQyWHMN_nh9GOdBeNBvDtPA'];
        conf={spreadsheetId:ids[Number(name.slice(-2))-1],range:"'Ach D2C'!A5:A130"};
      }
      await loadOne(name,conf);
    }));
    // Resolve all derived datasets after raw data is ready.
    for(const name of calcs.keys()) await resolve(name);
  }
  function renderAll() {
    // Calculate dependent data lazily after the source load; render each registered binding.
    for(const [name, fns] of draws) {
      const els=[...document.querySelectorAll(`[data-draw="${CSS.escape(name)}"]`)];
      els.forEach(el=>{ for(const fn of fns){ try{fn(el);}catch(e){console.error('[Dashboard draw] '+name,e); if(!el.children.length) el.textContent='Komponen gagal ditampilkan: '+e.message;} }});
    }
  }
  window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(id.startsWith('t-')){document.querySelectorAll('.kx-tab').forEach(s=>s.hidden=s.id!==id);}});
  window.addEventListener('error',e=>console.error('[Dashboard runtime]',e.message));
})();
