/* PDC PKA – area internal (Dashboard, Aktivitas Harian, Agenda, Kompetensi, Pengaturan)
   Data: Google Sheets lewat Apps Script bila API_URL diisi; kalau kosong, mode contoh di perangkat ini. */
{
// Isi dengan URL Web App Apps Script (…/exec) setelah backend dipasang.
const API_URL = 'https://script.google.com/macros/s/AKfycbwaAAFHSyj-rtz6klCY6bWVSYTTgiV6NaD-kezYQTdzgQzVIspfk1vznREOU49cOsE/exec';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SITES = ['TRA','BEI','MME','BGG','BMP','Pool Soetta','HO'];
const DIVS = ['PPD','OTD','LPD'];
const JENIS = ['Kelas','OJT','MeCA / Assessment','Safety Gate','Induksi','Lainnya'];
const GRADES = ['G1','G2','G3','G4','G5','G6','G7'];
const STATUS = {plan:'Rencana', run:'Berjalan', done:'Selesai'};
const today = () => new Date(Date.now() - new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const fmtD = d => { if(!d) return ''; const x = new Date(d+'T00:00:00'); return isNaN(x) ? d : x.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}); };
const ls = { get(k,d){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : d }catch(e){ return d } }, set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)) }catch(e){} } };
const apiUrl = () => API_URL || ls.get('pdc-api','');

/* ---------- Mode contoh (data di perangkat ini) ---------- */
const Local = {
  seed(){
    if (ls.get('pdc-seeded')) return;
    const m = today().slice(0,7);
    ls.set('pdc-Aktivitas', [
      {id:'a1',tanggal:m+'-03',site:'TRA',divisi:'PPD',jenis:'Kelas',kegiatan:'Basic Engine – BMC-02',peserta:12,jam:4,catatan:'',nik:'demo',nama:'Instruktur Plant'},
      {id:'a2',tanggal:m+'-05',site:'BGG',divisi:'PPD',jenis:'OJT',kegiatan:'PM 250 jam HD785',peserta:6,jam:3,catatan:'',nik:'demo',nama:'Instruktur Plant'},
      {id:'a3',tanggal:m+'-07',site:'MME',divisi:'OTD',jenis:'Safety Gate',kegiatan:'Safety gate operator baru',peserta:9,jam:2,catatan:'',nik:'demo',nama:'Instruktur Operator'},
      {id:'a4',tanggal:m+'-10',site:'TRA',divisi:'PPD',jenis:'MeCA / Assessment',kegiatan:'MeCA G2 → G3',peserta:4,jam:5,catatan:'',nik:'demo',nama:'Instruktur Plant'},
      {id:'a5',tanggal:m+'-12',site:'HO',divisi:'LPD',jenis:'Kelas',kegiatan:'Leadership dasar foreman',peserta:10,jam:6,catatan:'',nik:'demo',nama:'Instruktur Leadership'}
    ]);
    ls.set('pdc-Agenda', [
      {id:'g1',tanggal:'2027-01-11',judul:'PMDP 2027 · Phase I Introduction',lokasi:'Asrama Haji Palembang',divisi:'PPD',status:'plan'},
      {id:'g2',tanggal:'2026-12-01',judul:'Rekrutmen PMDP dari SMK mitra',lokasi:'Palembang & Semarang',divisi:'PPD',status:'run'},
      {id:'g3',tanggal:'2027-02-01',judul:'Basic Mechanic Course (BMC)',lokasi:'Semua site',divisi:'PPD',status:'plan'}
    ]);
    ls.set('pdc-Kompetensi', [
      {id:'k1',nik:'1001',nama:'Contoh Mekanik A',site:'TRA',jabatan:'Mekanik',grade:'G2',meca:'Lulus',safety:'Lulus'},
      {id:'k2',nik:'1002',nama:'Contoh Mekanik B',site:'BGG',jabatan:'Mekanik',grade:'G3',meca:'Belum',safety:'Lulus'},
      {id:'k3',nik:'1003',nama:'Contoh Mekanik C',site:'MME',jabatan:'Helper Mekanik',grade:'G1',meca:'Belum',safety:'Belum'},
      {id:'k4',nik:'1004',nama:'Contoh Mekanik D',site:'TRA',jabatan:'Mekanik Senior',grade:'G5',meca:'Lulus',safety:'Lulus'}
    ]);
    ls.set('pdc-seeded', 1);
  },
  async call(action, d){
    this.seed();
    const k = 'pdc-' + d.sheet;
    if (action === 'login') return {nik:d.nik, nama:'NIK '+d.nik, role:'admin', site:'HO', token:'local'};
    if (action === 'publicAgenda') return ls.get('pdc-Agenda', []);
    if (action === 'list') return ls.get(k, []);
    if (action === 'add') { const r = {...d.row, id: Date.now().toString(36)+Math.random().toString(36).slice(2,6)}; ls.set(k, [...ls.get(k,[]), r]); return r; }
    if (action === 'remove') { ls.set(k, ls.get(k,[]).filter(r => r.id !== d.id)); return true; }
    if (action === 'changePassword') return true;
    throw new Error('Aksi tidak dikenal');
  }
};

/* ---------- Penghubung ke Apps Script ---------- */
const API = {
  token: (() => { try{ return sessionStorage.getItem('pdc-token') || '' }catch(e){ return '' } })(),
  user: (() => { try{ return JSON.parse(sessionStorage.getItem('pdc-user')||'null') }catch(e){ return null } })(),
  save(){ try{ sessionStorage.setItem('pdc-token', this.token); sessionStorage.setItem('pdc-user', JSON.stringify(this.user)) }catch(e){} },
  async call(action, d = {}){
    const url = apiUrl();
    if (!url) return Local.call(action, d);
    const r = await fetch(url, {method:'POST', body: JSON.stringify({action, token:this.token, ...d})});
    const j = await r.json();
    if (!j.ok) { if (j.error === 'SESSION') { logout(); throw new Error('Sesi habis, silakan masuk lagi.'); } throw new Error(j.error || 'Gagal'); }
    return j.data;
  }
};
const cache = {};
const load = async s => (cache[s] = await API.call('list', {sheet:s}));

/* ---------- Kerangka area internal ---------- */
const VIEWS = [['dash','Dashboard'],['akt','Aktivitas Harian'],['agd','Agenda & Planning'],['kom','Kompetensi Karyawan'],['set','Pengaturan']];
let view = 'dash';
const tabs = $('#itabs'), box = $('#view'), note = $('#imsg');
tabs.innerHTML = VIEWS.map(([k,t]) => `<button role="tab" data-v="${k}" aria-selected="${k===view}">${t}</button>`).join('');
tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); });
const flash = (t, bad) => { note.textContent = t; note.style.color = bad ? '#c0392b' : ''; };

async function show(v){
  view = v;
  for (const b of tabs.children) b.setAttribute('aria-selected', b.dataset.v === v);
  if (v === 'set' && API.user?.role !== 'admin' && apiUrl()) { box.innerHTML = '<p class="lead">Menu ini hanya untuk admin.</p>'; return; }
  box.innerHTML = '<p class="note">Memuat data…</p>';
  try { await R[v](); flash(apiUrl() ? 'Tersambung ke Google Sheets.' : 'Mode contoh: data hanya tersimpan di perangkat ini sampai Google Sheets disambungkan di menu Pengaturan.'); }
  catch(e){ box.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
const opts = (a, sel) => a.map(x => `<option${x===sel?' selected':''}>${esc(x)}</option>`).join('');
const field = (id, label, input) => `<div><label for="${id}">${label}</label>${input}</div>`;

/* ---------- Tampilan ---------- */
const R = {
  async dash(){
    const [akt, agd, kom] = await Promise.all([load('Aktivitas'), load('Agenda'), load('Kompetensi')]);
    const m = today().slice(0,7), now = akt.filter(a => String(a.tanggal).slice(0,7) === m);
    const sum = (a,k) => a.reduce((t,r) => t + (+r[k]||0), 0);
    const bySite = SITES.map(s => [s, now.filter(a => a.site === s).length]).filter(x => x[1]);
    const byG = GRADES.map(g => [g, kom.filter(k => k.grade === g).length]);
    const maxS = Math.max(1, ...bySite.map(x => x[1])), maxG = Math.max(1, ...byG.map(x => x[1]));
    const bar = (rows, max, c) => rows.length ? rows.map(([k,n]) => `<div class="br"><span>${esc(k)}</span><i><b style="width:${n/max*100}%;background:${c}"></b></i><em>${n}</em></div>`).join('') : '<p class="note">Belum ada data.</p>';
    const bulan = new Date(m+'-01T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
    box.innerHTML = `
     <h3>Ringkasan ${esc(bulan)}</h3>
     <div class="kpi">
      <div class="card"><b>${now.length}</b><span>Aktivitas training</span></div>
      <div class="card"><b>${sum(now,'jam')}</b><span>Jam mengajar</span></div>
      <div class="card"><b>${sum(now,'peserta')}</b><span>Peserta</span></div>
      <div class="card"><b>${agd.filter(a => a.status === 'run').length}</b><span>Agenda berjalan</span></div>
     </div>
     <div class="grid2">
      <div class="card"><h3>Aktivitas per site</h3>${bar(bySite, maxS, 'var(--blue)')}</div>
      <div class="card"><h3>Sebaran grade mekanik (${kom.length} orang)</h3>${bar(byG, maxG, 'var(--org)')}</div>
     </div>
     <div class="card" style="margin-top:16px"><h3>Aktivitas terbaru</h3>${akt.slice().sort((a,b) => String(b.tanggal).localeCompare(a.tanggal)).slice(0,5).map(a => `<p style="margin:6px 0"><b>${esc(fmtD(a.tanggal))}</b> · ${esc(a.site)} · ${esc(a.kegiatan)} <span class="note">(${esc(a.peserta)} peserta, ${esc(a.jam)} jam)</span></p>`).join('') || '<p class="note">Belum ada aktivitas.</p>'}</div>`;
  },

  async akt(){
    const rows = await load('Aktivitas');
    const u = API.user || {};
    box.innerHTML = `
     <form class="card frm" id="fa">
      <h3>Catat aktivitas harian</h3>
      <div class="fg">
       ${field('a-tg','Tanggal',`<input id="a-tg" type="date" value="${today()}" required>`)}
       ${field('a-st','Site',`<select id="a-st">${opts(SITES, u.site)}</select>`)}
       ${field('a-dv','Divisi',`<select id="a-dv">${opts(DIVS)}</select>`)}
       ${field('a-jn','Jenis kegiatan',`<select id="a-jn">${opts(JENIS)}</select>`)}
       <div class="w2">${field('a-kg','Materi / kegiatan',`<input id="a-kg" required placeholder="Contoh: Basic Hydraulic BMC-04">`)}</div>
       ${field('a-ps','Jumlah peserta',`<input id="a-ps" type="number" min="0" inputmode="numeric" value="0">`)}
       ${field('a-jm','Durasi (jam)',`<input id="a-jm" type="number" min="0" step="0.5" inputmode="decimal" value="1">`)}
       <div class="w2">${field('a-ct','Catatan',`<input id="a-ct" placeholder="Opsional">`)}</div>
      </div>
      <button class="btn p" type="submit">Simpan aktivitas</button>
     </form>
     <div class="bar2"><label for="a-fb" class="sr">Bulan</label><input id="a-fb" type="month" value="${today().slice(0,7)}"><label for="a-fs" class="sr">Site</label><select id="a-fs"><option value="">Semua site</option>${opts(SITES)}</select><button class="btn s" type="button" id="a-cp">Salin tabel</button></div>
     <table class="stack"><thead><tr><th>Tanggal</th><th>Site</th><th>Divisi</th><th>Jenis</th><th>Kegiatan</th><th>Peserta</th><th>Jam</th><th>Instruktur</th><th></th></tr></thead><tbody id="a-tb"></tbody></table>`;
    const draw = () => {
      const fb = $('#a-fb').value, fs = $('#a-fs').value;
      const list = rows.filter(r => (!fb || String(r.tanggal).startsWith(fb)) && (!fs || r.site === fs)).sort((a,b) => String(b.tanggal).localeCompare(a.tanggal));
      $('#a-tb').innerHTML = list.map(r => `<tr><td>${esc(fmtD(r.tanggal))}</td><td>${esc(r.site)}</td><td>${esc(r.divisi)}</td><td>${esc(r.jenis)}</td><td>${esc(r.kegiatan)}${r.catatan?`<br><span class="note">${esc(r.catatan)}</span>`:''}</td><td class="n">${esc(r.peserta)}</td><td class="n">${esc(r.jam)}</td><td>${esc(r.nama)}</td><td><button class="del" data-id="${esc(r.id)}" data-s="Aktivitas" aria-label="Hapus">Hapus</button></td></tr>`).join('') || '<tr><td colspan="9" class="note">Belum ada aktivitas untuk filter ini.</td></tr>';
      return list;
    };
    draw();
    $('#a-fb').onchange = $('#a-fs').onchange = draw;
    $('#a-cp').onclick = () => copyTsv(draw(), ['tanggal','site','divisi','jenis','kegiatan','peserta','jam','nama','catatan']);
    $('#fa').onsubmit = async e => {
      e.preventDefault();
      if (!$('#a-kg').value.trim()) return flash('Isi materi / kegiatan.', 1);
      await save('Aktivitas', {tanggal:$('#a-tg').value, site:$('#a-st').value, divisi:$('#a-dv').value, jenis:$('#a-jn').value, kegiatan:$('#a-kg').value.trim(), peserta:+$('#a-ps').value||0, jam:+$('#a-jm').value||0, catatan:$('#a-ct').value.trim(), nik:u.nik||'', nama:u.nama||''});
    };
  },

  async agd(){
    const rows = await load('Agenda');
    box.innerHTML = `
     <form class="card frm" id="fg">
      <h3>Tambah agenda</h3>
      <p class="note" style="margin-top:0">Agenda yang disimpan di sini langsung tampil di halaman depan bagian "Agenda terdekat".</p>
      <div class="fg">
       ${field('g-tg','Tanggal mulai',`<input id="g-tg" type="date" value="${today()}" required>`)}
       ${field('g-dv','Divisi',`<select id="g-dv">${opts(DIVS)}</select>`)}
       <div class="w2">${field('g-jd','Nama program',`<input id="g-jd" required placeholder="Contoh: MeCA batch 3 site TRA">`)}</div>
       <div class="w2">${field('g-lk','Lokasi',`<input id="g-lk" placeholder="Contoh: Workshop TRA">`)}</div>
       ${field('g-ss','Status',`<select id="g-ss">${Object.entries(STATUS).map(([k,v]) => `<option value="${k}">${v}</option>`).join('')}</select>`)}
      </div>
      <button class="btn p" type="submit">Simpan agenda</button>
     </form>
     <div class="ag">${rows.slice().sort((a,b) => String(a.tanggal).localeCompare(b.tanggal)).map(a => `<div class="card agi"><div class="d">${esc(fmtD(a.tanggal))}</div><div><h3 style="margin:0">${esc(a.judul)}</h3><span style="color:var(--mut);font-size:15px">${esc(a.lokasi)} · ${esc(a.divisi)}</span></div><div style="display:flex;gap:8px;align-items:center"><span class="pill ${esc(a.status)}">${esc(STATUS[a.status]||a.status)}</span><button class="del" data-id="${esc(a.id)}" data-s="Agenda">Hapus</button></div></div>`).join('') || '<p class="note">Belum ada agenda.</p>'}</div>`;
    $('#fg').onsubmit = async e => {
      e.preventDefault();
      if (!$('#g-jd').value.trim()) return flash('Isi nama program.', 1);
      await save('Agenda', {tanggal:$('#g-tg').value, judul:$('#g-jd').value.trim(), lokasi:$('#g-lk').value.trim(), divisi:$('#g-dv').value, status:$('#g-ss').value});
      renderPublicAgenda();
    };
  },

  async kom(){
    const rows = await load('Kompetensi');
    box.innerHTML = `
     <form class="card frm" id="fk">
      <h3>Tambah / perbarui data kompetensi</h3>
      <div class="fg">
       ${field('k-nk','NIK',`<input id="k-nk" inputmode="numeric" required>`)}
       <div class="w2">${field('k-nm','Nama',`<input id="k-nm" required>`)}</div>
       ${field('k-st','Site',`<select id="k-st">${opts(SITES)}</select>`)}
       ${field('k-jb','Jabatan',`<input id="k-jb" value="Mekanik">`)}
       ${field('k-gr','Grade',`<select id="k-gr">${opts(GRADES)}</select>`)}
       ${field('k-mc','MeCA',`<select id="k-mc">${opts(['Belum','Lulus','Remedial'])}</select>`)}
       ${field('k-sg','Safety Gate',`<select id="k-sg">${opts(['Belum','Lulus'])}</select>`)}
      </div>
      <p class="note">NIK yang sudah ada akan diganti dengan data terbaru.</p>
      <button class="btn p" type="submit">Simpan</button>
     </form>
     <div class="bar2"><label for="k-q" class="sr">Cari</label><input id="k-q" placeholder="Cari nama atau NIK"><select id="k-fs" aria-label="Site"><option value="">Semua site</option>${opts(SITES)}</select><select id="k-fg" aria-label="Grade"><option value="">Semua grade</option>${opts(GRADES)}</select><button class="btn s" type="button" id="k-cp">Salin tabel</button></div>
     <table class="stack"><thead><tr><th>NIK</th><th>Nama</th><th>Site</th><th>Jabatan</th><th>Grade</th><th>MeCA</th><th>Safety Gate</th><th></th></tr></thead><tbody id="k-tb"></tbody></table>`;
    const draw = () => {
      const q = $('#k-q').value.toLowerCase(), fs = $('#k-fs').value, fg = $('#k-fg').value;
      const list = rows.filter(r => (!q || (r.nama+' '+r.nik).toLowerCase().includes(q)) && (!fs || r.site === fs) && (!fg || r.grade === fg)).sort((a,b) => String(a.nama).localeCompare(b.nama));
      const tag = v => `<span class="pill ${v==='Lulus'?'run':v==='Remedial'?'plan':'done'}">${esc(v)}</span>`;
      $('#k-tb').innerHTML = list.map(r => `<tr><td>${esc(r.nik)}</td><td>${esc(r.nama)}</td><td>${esc(r.site)}</td><td>${esc(r.jabatan)}</td><td><b>${esc(r.grade)}</b></td><td>${tag(r.meca)}</td><td>${tag(r.safety)}</td><td><button class="del" data-id="${esc(r.id)}" data-s="Kompetensi">Hapus</button></td></tr>`).join('') || '<tr><td colspan="8" class="note">Tidak ada data.</td></tr>';
      return list;
    };
    draw();
    $('#k-q').oninput = $('#k-fs').onchange = $('#k-fg').onchange = draw;
    $('#k-cp').onclick = () => copyTsv(draw(), ['nik','nama','site','jabatan','grade','meca','safety']);
    $('#fk').onsubmit = async e => {
      e.preventDefault();
      const nik = $('#k-nk').value.trim(), nama = $('#k-nm').value.trim();
      if (!nik || !nama) return flash('Isi NIK dan nama.', 1);
      const old = rows.find(r => String(r.nik) === nik);
      if (old) await API.call('remove', {sheet:'Kompetensi', id:old.id});
      await save('Kompetensi', {nik, nama, site:$('#k-st').value, jabatan:$('#k-jb').value.trim(), grade:$('#k-gr').value, meca:$('#k-mc').value, safety:$('#k-sg').value});
    };
  },

  async set(){
    const url = apiUrl();
    box.innerHTML = `
     <div class="card frm">
      <h3>Sambungan Google Sheets</h3>
      <p>Status: <b>${url ? 'Tersambung ke Apps Script' : 'Mode contoh (data hanya di perangkat ini)'}</b></p>
      ${API_URL ? '<p class="note">Alamat Apps Script sudah ditanam di aplikasi, berlaku untuk semua pengguna.</p>' : `
      <label for="s-url">URL Web App Apps Script (berakhiran /exec)</label>
      <input id="s-url" value="${esc(url)}" placeholder="https://script.google.com/macros/s/…/exec">
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn p" type="button" id="s-sv">Simpan & uji</button><button class="btn s" type="button" id="s-rs">Kembali ke mode contoh</button></div>
      <p class="note">Pengaturan di sini hanya berlaku di perangkat ini, untuk uji coba. Setelah backend siap, URL ditanam ke aplikasi supaya semua pengguna tersambung.</p>`}
     </div>`;
    if (API_URL) return;
    $('#s-sv').onclick = async () => {
      const v = $('#s-url').value.trim();
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(v)) return flash('URL harus berbentuk https://script.google.com/macros/s/…/exec', 1);
      try { const r = await fetch(v + '?action=ping'); const j = await r.json(); if (!j.ok) throw 0; ls.set('pdc-api', v); flash('Tersambung. Silakan keluar lalu masuk lagi memakai NIK.'); }
      catch(e){ flash('Tidak bisa terhubung. Pastikan Web App di-deploy dengan akses "Anyone".', 1); }
    };
    $('#s-rs').onclick = () => { ls.set('pdc-api',''); flash('Kembali ke mode contoh.'); show('set'); };
  }
};

async function save(sheet, row){
  try { await API.call('add', {sheet, row}); await show(view); flash('Tersimpan.'); }
  catch(e){ flash(e.message, 1); }
}
box.addEventListener('click', async e => {
  const b = e.target.closest('.del'); if (!b) return;
  if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Yakin?'; setTimeout(() => { b.dataset.ok = ''; b.textContent = 'Hapus'; }, 3000); return; }
  try { await API.call('remove', {sheet:b.dataset.s, id:b.dataset.id}); await show(view); flash('Dihapus.'); if (b.dataset.s === 'Agenda') renderPublicAgenda(); }
  catch(err){ flash(err.message, 1); }
});
async function copyTsv(list, keys){
  const t = [keys.join('\t'), ...list.map(r => keys.map(k => String(r[k] ?? '').replace(/\s+/g,' ')).join('\t'))].join('\n');
  try { await navigator.clipboard.writeText(t); flash('Tabel disalin. Tempel di Excel atau Google Sheets.'); } catch(e){ flash('Browser menolak menyalin.', 1); }
}

/* ---------- Agenda publik di halaman depan ---------- */
async function renderPublicAgenda(){
  try {
    const url = apiUrl();
    let list;
    if (url) { const r = await fetch(url + '?action=publicAgenda'); const j = await r.json(); if (!j.ok) return; list = j.data; }
    else { if (!ls.get('pdc-seeded')) return; list = ls.get('pdc-Agenda', []); }
    list = list.filter(a => a.status !== 'done').sort((a,b) => String(a.tanggal).localeCompare(b.tanggal)).slice(0,6);
    if (!list.length) return;
    $('#ag').innerHTML = list.map(a => `<div class="card agi"><div class="d">${esc(fmtD(a.tanggal))}</div><div><h3 style="margin:0">${esc(a.judul)}</h3><span style="color:var(--mut);font-size:15px">${esc(a.lokasi)} · ${esc(a.divisi)}</span></div><span class="pill ${esc(a.status)}">${esc(STATUS[a.status]||a.status)}</span></div>`).join('');
    const n = $('#ag').nextElementSibling; if (n) n.remove();
  } catch(e){}
}
renderPublicAgenda();

/* ---------- Masuk, ganti password, keluar ---------- */
const dlg = $('#dlg'), er = $('#er'), pwd = $('#pwd');
function enter(){
  $('#hi').textContent = 'Selamat datang, ' + (API.user.nama || 'NIK ' + API.user.nik);
  $('#mode').textContent = apiUrl() ? 'Google Sheets' : 'Mode contoh';
  document.body.classList.add('in'); scrollTo(0,0); show('dash');
}
function logout(){ API.token = ''; API.user = null; API.save(); document.body.classList.remove('in'); scrollTo(0,0); }
$('#lf').addEventListener('submit', async e => {
  e.preventDefault();
  const nik = $('#nik').value.trim(), pw = $('#pw').value;
  if (!nik || !pw) { er.textContent = 'Isi NIK dan password.'; return; }
  er.textContent = 'Memeriksa…';
  try {
    const u = await API.call('login', {nik, password:pw});
    API.token = u.token; API.user = u; API.save(); er.textContent = ''; $('#pw').value = ''; dlg.close();
    if (u.mustChange) { try{ pwd.showModal() }catch(_){ pwd.setAttribute('open','') } $('#np1').focus(); } else enter();
  } catch(err){ er.textContent = err.message; }
});
$('#pf').addEventListener('submit', async e => {
  e.preventDefault();
  const a = $('#np1').value, b = $('#np2').value, pe = $('#pe');
  if (a.length < 8) { pe.textContent = 'Minimal 8 karakter.'; return; }
  if (a.includes(API.user.nik)) { pe.textContent = 'Password tidak boleh memuat NIK.'; return; }
  if (a !== b) { pe.textContent = 'Kedua password tidak sama.'; return; }
  try { await API.call('changePassword', {password:a}); pe.textContent = ''; pwd.close(); API.user.mustChange = false; API.save(); enter(); }
  catch(err){ pe.textContent = err.message; }
});
$('#pcx').addEventListener('click', () => { pwd.close(); logout(); });
$('#out').addEventListener('click', logout);
if (API.token && API.user && !API.user.mustChange) enter();
}
