window.addEventListener('load', () => {
  if (!window.d3) {
    document.querySelector('.kx')?.insertAdjacentHTML('afterbegin','<div class="kx-error">Library grafik D3 gagal dimuat. Periksa koneksi internet.</div>');
    return;
  }
  window.dash.start().then(() => {
    const failures = ['nov','d2c','d2c_names','history'].map(k => window.dash.data(k)).filter(x => x.status==='error');
    if(failures.length) {
      const msg=failures.map(x=>x.error).filter(Boolean).join(' | ');
      document.querySelector('.kx')?.insertAdjacentHTML('afterbegin','<div class="kx-error"><b>Perhatian:</b> '+msg+' Pastikan semua Google Sheets sumber sudah diatur sebagai Viewer untuk siapa saja yang memiliki link.</div>');
    }
    document.querySelectorAll('[data-source]').forEach(el => {
      const sources=(el.dataset.source||'').split(/\\s+/).filter(Boolean);
      if(sources.some(s=>window.dash.data(s).status==='error')) {
        const err=sources.map(s=>window.dash.data(s).error).filter(Boolean)[0];
        if(err && !el.textContent.trim()) el.textContent='Data tidak dapat dimuat: '+err;
      }
    });
  }).catch(err => {
    console.error(err);
    document.querySelector('.kx')?.insertAdjacentHTML('afterbegin','<div class="kx-error">Dashboard gagal dimuat: '+String(err.message||err)+'</div>');
  });
});
