/* PDC Kontrindo Group – area internal (Dashboard, Aktivitas Harian, Agenda, Kompetensi, Pengaturan)
   Data: Google Sheets lewat Apps Script bila API_URL diisi; kalau kosong, mode contoh di perangkat ini. */
{
// Isi dengan URL Web App Apps Script (…/exec) setelah backend dipasang.
const API_URL = 'https://script.google.com/macros/s/AKfycbwaAAFHSyj-rtz6klCY6bWVSYTTgiV6NaD-kezYQTdzgQzVIspfk1vznREOU49cOsE/exec';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SITES = ['TRA','BEI','MME','BGG','BMP','WKA-HAULING','POOL-SOETTA','HO'];
const DIVS = ['PPD','OPD','LPD'];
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
      {id:'a3',tanggal:m+'-07',site:'MME',divisi:'OPD',jenis:'Safety Gate',kegiatan:'Safety gate operator baru',peserta:9,jam:2,catatan:'',nik:'demo',nama:'Instruktur Operator'},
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
    ls.set('pdc-TrainingRecord', [
      {id:'t1',batch:'B1',mulai:m+'-04',selesai:m+'-05',program:'Basic Hydraulic',instruktur:'Instruktur Plant',site:'TRA',nrp:'1001',nama:'Contoh Mekanik A',grade:'G2',pre:55,post:82,hasil:'Lulus'},
      {id:'t2',batch:'B1',mulai:m+'-04',selesai:m+'-05',program:'Basic Hydraulic',instruktur:'Instruktur Plant',site:'TRA',nrp:'1003',nama:'Contoh Mekanik C',grade:'G1',pre:40,post:70,hasil:'Remedial'}
    ]);
    ls.set('pdc-seeded', 1);
  },
  seedRencana(){
    if (ls.get('pdc-seeded-rnc')) return;
    const t = new Date(), mon = new Date(t); mon.setDate(t.getDate() - (t.getDay()+6)%7);
    const f = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const K = [['PPD','Kelas','BMC-02 Basic Engine'],['PPD','OJT','OJT PM 250 jam HD785'],['PPD','MeCA / Assessment','MeCA G2 → G3'],['OPD','Safety Gate','Safety gate operator baru'],['LPD','Kelas','Leadership dasar foreman'],['PPD','Induksi','Induksi mekanik baru']];
    const P = ['Peserta tidak hadir','Unit / alat tidak tersedia','Kebutuhan produksi'];
    const rows = []; let n = 0;
    ['TRA','BGG','BMP','MME'].forEach((s, si) => { for (let i = 0; i < 6; i++) { const d = new Date(mon); d.setDate(mon.getDate()+i); const ds = f(d), past = ds < f(t);
      for (let k = 0; k < 2; k++) { const [dv, jn, kg] = K[(i+k+si) % K.length], q = (i*3+k+si) % 10, st = past ? (q < 7 ? 'DONE' : q < 9 ? 'BATAL' : 'PLAN') : 'PLAN', rc = 6 + (i+k) % 6;
        rows.push({id:'r'+(n++), tanggal:ds, site:s, divisi:dv, jenis:jn, kegiatan:kg, instruktur:'Instruktur ' + s, rencana:rc, jam:2+k*2, status:st, hadir: st === 'DONE' ? rc - q % 3 : 0, lulus: st === 'DONE' && /MeCA|Safety/.test(jn) ? rc - 2 : 0, pica: st === 'BATAL' ? P[(i+si) % 3] : '', catatan:'', nik:'demo', nama:'Instruktur ' + s}); } } });
    ls.set('pdc-Rencana', rows); ls.set('pdc-seeded-rnc', 1);
  },
  async call(action, d){
    this.seed(); this.seedRencana();
    const k = 'pdc-' + d.sheet;
    if (action === 'login') return {nik:d.nik, nama:'NIK '+d.nik, role:'admin', site:'HO', token:'local'};
    if (action === 'publicAgenda') return ls.get('pdc-Agenda', []);
    if (action === 'list') return ls.get(k, []);
    if (action === 'add') { const r = {...d.row, id: Date.now().toString(36)+Math.random().toString(36).slice(2,6)}; ls.set(k, [...ls.get(k,[]), r]); return r; }
    if (action === 'remove') { ls.set(k, ls.get(k,[]).filter(r => r.id !== d.id)); return true; }
    if (action === 'update') { ls.set(k, ls.get(k,[]).map(r => r.id === d.id ? {...r, ...d.patch} : r)); return true; }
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
const VIEWS = [['home','Home'],['rnc','Rencana Mingguan'],['real','Realisasi Harian'],['avp','Actual vs Plan'],['akt','Input Kegiatan'],['trn','Training Record'],['apr','Training Appraisal'],['lap','Laporan Site'],['mon','Monitoring'],['mat','Training Material'],['dash','Dashboard'],['rec','Recruitment'],['mp','Manpower'],['so','SO'],['agd','Agenda'],['kom','Kompetensi'],['set','Pengaturan']];
let view = 'home';
const FORM_KEGIATAN = 'https://docs.google.com/forms/d/e/1FAIpQLSeD-Hz2JPadIBc809nhLS70I6KnK4ve4A2z8bWeJ0Fkz0hJ8w/viewform';
const FORM_APPRAISAL = 'https://forms.gle/QDmy1JYDeQtKKr8MA';
const PPD_LAMA = 'https://tinyurl.com/ppd-site-pka';
const PPD_API = 'https://script.google.com/macros/s/AKfycbz46Bu2YwII7oP-4ZIuFqJL99f89WpfEwuwFu2fTELzbAtbj4CLl9VrkoxmkflUGkX8/exec';
let ppdCache = null, ppdAt = 0;
async function ppd(force){
  if (!force && ppdCache && Date.now() - ppdAt < 60000) return ppdCache;
  const r = await fetch(PPD_API, {method:'POST', body: JSON.stringify({fn:'getData', args:[]})});
  const j = await r.json();
  if (!j.ok) throw new Error('PPD Sites: ' + (j.error || 'gagal memuat'));
  const d = j.data;
  d.acts = (d.rows || []).map(r => ({id:r[0], tanggal:String(r[1]).slice(0,10), instruktur:r[2], site:r[3], program:r[4], kategori:r[5], aktivitas:r[6], jam:+r[7]||0, peserta:+r[8]||0, catatan:r[9], sumber:r[10]}));
  d.link = {}; (d.links || []).forEach(l => d.link[l.key] = l);
  ppdCache = d; ppdAt = Date.now(); return d;
}
const linkBtn = (l, cls) => l && l.url ? `<a class="btn ${cls||'s'}" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>` : `<span class="btn s" aria-disabled="true" style="opacity:.55;cursor:default">${esc(l ? l.label : '')} · belum diatur</span>`;
function linkCards(d, prefix, title, note){
  const ls = (d.links || []).filter(l => l.key.startsWith(prefix));
  box.innerHTML = `<div class="card frm"><h3>${esc(title)}</h3>${note ? `<p class="note" style="margin-top:0">${note}</p>` : ''}<div class="links">${ls.map(l => `<div class="lk"><b>${esc(l.label.replace(/^[^:]+:\s*/, ''))}</b>${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">Buka ↗</a>` : '<span class="note">Link belum diatur</span>'}</div>`).join('')}</div></div>`;
}
const SITES_LAP = ['TRA','BEI','MME','BGG','BMP','WKA-HAULING','POOL-SOETTA'];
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
  async home(){
    let d = null; try { d = await ppd(); } catch(e){}
    const L = k => d && d.link[k];
    box.innerHTML = `<div class="hero2"><h3>AKTIVITAS HARIAN</h3>${iconGrid([
      {ic:'agenda', label:'Rencana Mingguan', go:'rnc'},
      {ic:'kegiatan', label:'Realisasi Harian', go:'real'},
      {ic:'avp', label:'Actual vs Plan', go:'avp'},
      {ic:'input', label:'Input Kegiatan (form)', go:'akt'},
      {ic:'laporan', label:'Laporan Site', go:'lap'},
      {ic:'training', label:'Training Record', go:'trn'},
      {ic:'appraisal', label:'Training Appraisal', go:'apr'},
      {ic:'pica', label:'PICA', link:L('pica')},
      {ic:'modul', label:'Modul Monitoring', link:L('modul')}
    ], true)}</div>
    <h3 style="margin:26px 0 12px">Menu lainnya</h3>${iconGrid([
      {ic:'mechdev', label:'Aplikasi PPD Kontrindo', link:{url:'https://ppd-kontrindo-group.web.app/'}},
      {ic:'gauge', label:'OPD Kontrindo Group', link:{url:'https://opd-kontrindo-group.web.app/'}},
      {ic:'instr', label:'LPD Kontrindo Group', link:{url:'https://lpd-kontrindo-group.web.app/'}},
      {ic:'gauge', label:'TMS Kontrindo Group', link:{url:'https://script.google.com/macros/s/AKfycby4xZ42WQCq1OhxjdVjoKdAY_q7id-F53ilB3rZXHQ32sQBxQpRQEYgELEBQYAZAhsl1w/exec'}},
      {ic:'daily', label:'Monitoring', go:'mon'}, {ic:'induksi', label:'Training Material', go:'mat'}, {ic:'dashpdc', label:'Dashboard', go:'dash'},
      {ic:'online', label:'Recruitment', go:'rec'}, {ic:'manpower', label:'Manpower Plant', go:'mp'}, {ic:'so', label:'Struktur Organisasi', go:'so'}
    ])}`;
  },
  async mon(){
    const d = await ppd(), L = k => d.link[k];
    box.innerHTML = `<div class="card frm"><h3>Monitoring</h3><p class="note" style="margin-top:0">Pantau aktivitas, rencana vs realisasi, LKI, appraisal, dan modul.</p>${iconGrid([
      {ic:'daily', label:'Daily Activity', link:L('mon_daily'), go:'akt'}, {ic:'avp', label:'Actual vs Plan', go:'avp'},
      {ic:'lki', label:'Pengisian LKI', link:L('mon_lki')}, {ic:'gauge', label:'Monitoring Training Appraisal', link:L('mon_tapp'), go:'apr'},
      {ic:'modul', label:'Modul Monitoring', link:L('mon_modul') || L('modul')}, {ic:'dashpdc', label:'Dashboard PDC', link:L('mon_dash'), go:'dash'}
    ])}</div>`;
  },
  async mat(){
    const d = await ppd(), L = k => d.link[k];
    box.innerHTML = `<div class="card frm"><h3>Training Material</h3><p class="note" style="margin-top:0">Bahan ajar dan modul pelatihan: slide, video, jobsheet, shop manual.</p>${iconGrid([
      {ic:'induksi', label:'Refresh / Induksi', link:L('mat_induksi')}, {ic:'general', label:'General Training', link:L('mat_general')},
      {ic:'pk', label:'Product Knowledge', link:L('mat_pk')}, {ic:'pm', label:'Preventive Maintenance', link:L('mat_pm')}, {ic:'oji', label:'OJI', link:L('mat_oji')}
    ])}<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">${linkBtn(L('material'),'p')}${linkBtn(L('dropmodul'))}${linkBtn(L('printout'))}</div></div>`;
  },
  async rec(){
    const d = await ppd(), L = k => d.link[k];
    box.innerHTML = `<div class="card frm"><h3>Recruitment</h3><p class="note" style="margin-top:0">Tracking kandidat mekanik / plant dari BLK, SMK, dan sumber lainnya.</p>${iconGrid([
      {ic:'online', label:'Data Online Process', link:L('rec_online')}, {ic:'tour', label:'Data Recruitment Tour', link:L('rec_tour')},
      {ic:'input', label:'Input Calon Plant Area', link:L('rec_input') || L('recruitment')}, {ic:'data', label:'Data Calon Plant Area', link:L('rec_data')}
    ])}<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">${linkBtn(L('recruitment'),'p')}<a class="btn s" href="${PPD_LAMA}" target="_blank" rel="noopener">Dashboard &amp; input kandidat ↗</a></div></div>`;
  },

  async mp(){
    const m = await mpData();
    const r = m.rows, tot = r.length, isi = r.filter(x => x.status === 'Terisi').length, vac = tot - isi;
    const pct = tot ? Math.round(isi / tot * 100) : 0;
    const by = (k, list = r) => { const o = {}; list.forEach(x => { const v = x[k] || '–'; o[v] = o[v] || {t:0,i:0}; o[v].t++; if (x.status === 'Terisi') o[v].i++; }); return Object.entries(o).sort((a,b) => b[1].t - a[1].t); };
    const sites = by('site');
    const sel = mpSite || '';
    const fl = sel ? r.filter(x => x.site === sel) : r;
    const rowsHtml = (arr) => arr.map(([k,v]) => `<div class="br br3"><span>${esc(k)}</span><i><b style="width:${v.t ? v.i / v.t * 100 : 0}%;background:var(--blue)"></b></i><em>${v.i}/${v.t}</em></div>`).join('');
    const vacJ = by('jabatan', fl.filter(x => x.status !== 'Terisi')).slice(0, 12);
    const src = by('sumber', fl.filter(x => x.sumber));
    box.innerHTML = `
     <div class="card frm" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${IC('manpower')}<div style="flex:1;min-width:200px"><h3 style="margin:0">Manpower Plant</h3><span class="note">MPP plan vs actual dari bank data PPD Sites · diperbarui ${esc(m.diperbarui)} · tanpa nama karyawan</span></div><button class="btn s" type="button" id="mp-pin">Lihat nama (PIN)</button></div>
     <div class="kpi"><div class="card"><b>${tot}</b><span>Posisi MPP</span></div><div class="card"><b>${isi}</b><span>Terisi</span></div><div class="card"><b style="color:var(--orgd)">${vac}</b><span>Vacant</span></div><div class="card"><b>${pct}%</b><span>Pemenuhan MPP</span></div></div>
     <div class="grid2">
      <div class="card"><h3>Pemenuhan per site</h3>${rowsHtml(sites)}</div>
      <div class="card"><h3>Per seksi ${sel ? '· ' + esc(sel) : ''}</h3><div class="bar2" style="margin:0 0 6px"><select id="mp-s" aria-label="Site"><option value="">Semua site</option>${sites.map(([k]) => `<option${k===sel?' selected':''}>${esc(k)}</option>`).join('')}</select></div>${rowsHtml(by('seksi', fl))}</div>
     </div>
     <div class="grid2" style="margin-top:16px">
      <div class="card"><h3>Vacant terbanyak per jabatan</h3>${vacJ.length ? `<table><thead><tr><th>Jabatan</th><th style="text-align:right">Vacant</th></tr></thead><tbody>${vacJ.map(([k,v]) => `<tr><td>${esc(k)}</td><td class="n">${v.t}</td></tr>`).join('')}</tbody></table>` : '<p class="note">Tidak ada vacant.</p>'}</div>
      <div class="card"><h3>Sumber pemenuhan</h3>${src.length ? rowsHtml(src.map(([k,v]) => [k, {t: fl.length, i: v.t}])) : '<p class="note">Belum ada data.</p>'}<p class="note">Kelompok jabatan: ${by('kelompok', fl).map(([k,v]) => esc(k) + ' ' + v.t).join(' · ')}</p></div>
     </div><div id="mp-names"></div>`;
    $('#mp-s').onchange = e => { mpSite = e.target.value; show('mp'); };
    $('#mp-pin').onclick = () => pinAsk('PIN Manpower', async pin => { const d = await ppdCall('mpGetData', [pin]); $('#mp-names').innerHTML = `<div class="card" style="margin-top:16px"><h3>Data karyawan (confidential)</h3>${renderAny(d)}</div>`; });
  },

  async so(){
    const m = await mpData();
    const sites = [...new Set(m.rows.map(x => x.site))];
    const sel = soSite || sites[0];
    const list = m.rows.filter(x => x.site === sel);
    const sek = {}; list.forEach(x => { (sek[x.seksi] = sek[x.seksi] || {}); const j = sek[x.seksi][x.jabatan] = sek[x.seksi][x.jabatan] || {t:0,i:0,g:new Set()}; j.t++; if (x.status === 'Terisi') j.i++; if (x.grade) j.g.add(x.grade); });
    const lead = list.filter(x => /pimpinan/i.test(x.kelompok));
    box.innerHTML = `
     <div class="card frm" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${IC('so')}<div style="flex:1;min-width:200px"><h3 style="margin:0">Struktur Organisasi Plant</h3><span class="note">Susunan jabatan per site dari MPP PPD Sites. Angka = terisi / plan.</span></div><button class="btn s" type="button" id="so-pin">Lihat nama (PIN)</button></div>
     <div class="tabs" role="tablist">${sites.map(s => `<button role="tab" data-so="${esc(s)}" aria-selected="${s===sel}">${esc(s)}</button>`).join('')}</div>
     <div class="so2">
      <div class="sbox top">Plant ${esc(sel)}<small>${list.filter(x=>x.status==='Terisi').length} / ${list.length} posisi</small>${lead.length ? `<small>${[...new Set(lead.map(x => x.jabatan))].map(esc).join(' · ')}</small>` : ''}</div>
      <div class="scol">${Object.entries(sek).sort((a,b) => Object.keys(b[1]).length - Object.keys(a[1]).length).map(([s, js]) => `<div class="sgrp"><div class="sbox">${esc(s)}</div>${Object.entries(js).sort((a,b) => b[1].t - a[1].t).map(([j, v]) => `<div class="sjob"><span>${esc(j)}${v.g.size ? `<small>${[...v.g].slice(0,4).map(esc).join(', ')}</small>` : ''}</span><b class="${v.i < v.t ? 'vac' : ''}">${v.i}/${v.t}</b></div>`).join('')}</div>`).join('')}</div>
     </div><div id="so-names"></div>`;
    box.querySelectorAll('[data-so]').forEach(b => b.onclick = () => { soSite = b.dataset.so; show('so'); });
    $('#so-pin').onclick = () => pinAsk('PIN Struktur Organisasi', async pin => { const d = await ppdCall('orgGetData', [sel, pin]); $('#so-names').innerHTML = `<div class="card" style="margin-top:16px"><h3>Nama pejabat ${esc(sel)}</h3>${renderAny(d)}</div>`; });
  },


  async apr(){
    box.innerHTML = `
     <div class="card frm" style="text-align:center">
      <h3>Training Appraisal</h3>
      <p class="note" style="margin-top:0">Penilaian training oleh peserta (skala 1–5): materi, instruktur, metode, fasilitas, manfaat. Peserta memindai QR ini setelah training.</p>
      <div id="qr" style="display:inline-block;padding:14px;background:#fff;border:6px solid var(--blue);border-radius:18px"></div>
      <p><b>forms.gle/QDmy1JYDeQtKKr8MA</b></p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn p" href="${FORM_APPRAISAL}" target="_blank" rel="noopener">Buka Google Form ↗</a><button class="btn s" type="button" id="cpq">Salin link</button></div>
     </div>`;
    try { new QRCode($('#qr'), {text: FORM_APPRAISAL, width: 200, height: 200, colorDark: '#0B3F60'}); } catch(e){ $('#qr').textContent = 'QR tidak bisa dibuat'; }
    $('#cpq').onclick = async () => { try { await navigator.clipboard.writeText(FORM_APPRAISAL); flash('Link disalin.'); } catch(e){ flash('Gagal menyalin.', 1); } };
  },

  async trn(){
    const rows = await load('TrainingRecord');
    const u = API.user || {};
    box.innerHTML = `
     <form class="card frm" id="ft">
      <h3>Input Training</h3>
      <p class="note" style="margin-top:0">Satu batch pelatihan: data kelas, lalu daftar peserta dan nilainya. Hasil dihitung otomatis: <b>Lulus</b> jika post test ≥ 75, selain itu <b>Remedial</b>.</p>
      <div class="fg">
       ${field('t-m','Tanggal mulai',`<input id="t-m" type="date" value="${today()}" required>`)}
       ${field('t-s','Tanggal selesai',`<input id="t-s" type="date">`)}
       <div class="w2">${field('t-p','Program / materi',`<input id="t-p" required placeholder="mis. Basic Hydraulic, OJI M G4 - Diagnose basic engine">`)}</div>
       <div class="w2">${field('t-i','Instruktur',`<input id="t-i" value="${esc(u.nama||'')}" required>`)}</div>
       <div class="w2">${field('t-st','Site',`<select id="t-st">${opts(SITES, u.site)}</select>`)}</div>
      </div>
      <h3 style="font-size:16px">Peserta</h3>
      <table class="stack"><thead><tr><th>NRP</th><th>Nama peserta</th><th>Grade / jabatan</th><th>Pre</th><th>Post</th><th>Hasil</th><th></th></tr></thead><tbody id="t-ps"></tbody></table>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0 16px"><button class="btn s" type="button" id="t-add">+ Tambah peserta</button></div>
      <button class="btn p" type="submit">Simpan training</button>
     </form>
     <div class="bar2"><input id="t-q" placeholder="Cari program, peserta, NRP" aria-label="Cari"><select id="t-fs" aria-label="Site"><option value="">Semua site</option>${opts(SITES)}</select><input id="t-fb" type="month" aria-label="Bulan" value="${today().slice(0,7)}"><button class="btn s" type="button" id="t-cp">Salin tabel</button></div>
     <div id="t-list"></div>`;
    const row = () => `<tr><td><input class="t-nrp" inputmode="numeric" aria-label="NRP"></td><td><input class="t-nm" aria-label="Nama"></td><td><select class="t-gr" aria-label="Grade">${opts(GRADES)}<option>Helper</option><option>Foreman</option><option>Lainnya</option></select></td><td><input class="t-pre" type="number" min="0" max="100" aria-label="Pre"></td><td><input class="t-post" type="number" min="0" max="100" aria-label="Post"></td><td class="t-h">–</td><td><button type="button" class="del t-x">×</button></td></tr>`;
    const ps = $('#t-ps');
    for (let i = 0; i < 3; i++) ps.insertAdjacentHTML('beforeend', row());
    $('#t-add').onclick = () => ps.insertAdjacentHTML('beforeend', row());
    ps.addEventListener('click', e => { const x = e.target.closest('.t-x'); if (x && ps.rows.length > 1) x.closest('tr').remove(); });
    ps.addEventListener('input', e => { const tr = e.target.closest('tr'); const p = tr.querySelector('.t-post').value; tr.querySelector('.t-h').innerHTML = p === '' ? '–' : (+p >= 75 ? '<span class="pill run">Lulus</span>' : '<span class="pill plan">Remedial</span>'); });
    const draw = () => {
      const q = $('#t-q').value.toLowerCase(), fs = $('#t-fs').value, fb = $('#t-fb').value;
      const list = rows.filter(r => (!fs || r.site === fs) && (!fb || String(r.mulai).startsWith(fb)) && (!q || [r.program,r.nama,r.nrp,r.instruktur].join(' ').toLowerCase().includes(q)));
      const groups = {}; list.forEach(r => (groups[r.batch] = groups[r.batch] || []).push(r));
      const keys = Object.keys(groups).sort((a,b) => String(groups[b][0].mulai).localeCompare(groups[a][0].mulai));
      $('#t-list').innerHTML = keys.map(k => { const g = groups[k], f = g[0], lulus = g.filter(r => r.hasil === 'Lulus').length;
        return `<div class="card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h3 style="margin:0">${esc(f.program)}</h3><span class="note">${esc(fmtD(f.mulai))}${f.selesai && f.selesai !== f.mulai ? ' – ' + esc(fmtD(f.selesai)) : ''} · ${esc(f.site)} · ${esc(f.instruktur)}</span></div><div><span class="pill run">${lulus} lulus</span> <span class="pill plan">${g.length - lulus} remedial</span></div></div>
        <table class="stack" style="margin-top:10px"><thead><tr><th>NRP</th><th>Nama</th><th>Grade</th><th>Pre</th><th>Post</th><th>Hasil</th><th></th></tr></thead><tbody>${g.map(r => `<tr><td>${esc(r.nrp)}</td><td>${esc(r.nama)}</td><td>${esc(r.grade)}</td><td class="n">${esc(r.pre)}</td><td class="n">${esc(r.post)}</td><td><span class="pill ${r.hasil==='Lulus'?'run':'plan'}">${esc(r.hasil)}</span></td><td><button class="del" data-id="${esc(r.id)}" data-s="TrainingRecord">Hapus</button></td></tr>`).join('')}</tbody></table></div>`; }).join('') || '<p class="note">Belum ada training untuk filter ini.</p>';
      return list;
    };
    draw();
    $('#t-q').oninput = $('#t-fs').onchange = $('#t-fb').onchange = draw;
    $('#t-cp').onclick = () => copyTsv(draw(), ['mulai','selesai','program','instruktur','site','nrp','nama','grade','pre','post','hasil']);
    $('#ft').onsubmit = async e => {
      e.preventDefault();
      const prog = $('#t-p').value.trim(), ins = $('#t-i').value.trim();
      if (!prog || !ins) return flash('Isi program dan instruktur.', 1);
      const peserta = [...ps.rows].map(tr => ({nrp: tr.querySelector('.t-nrp').value.trim(), nama: tr.querySelector('.t-nm').value.trim(), grade: tr.querySelector('.t-gr').value, pre: tr.querySelector('.t-pre').value, post: tr.querySelector('.t-post').value})).filter(p => p.nama);
      if (!peserta.length) return flash('Isi minimal satu peserta.', 1);
      const batch = 'B' + Date.now().toString(36);
      flash('Menyimpan ' + peserta.length + ' peserta…');
      try {
        for (const p of peserta) await API.call('add', {sheet:'TrainingRecord', row:{...p, pre: p.pre === '' ? '' : +p.pre, post: p.post === '' ? '' : +p.post, hasil: p.post !== '' && +p.post >= 75 ? 'Lulus' : 'Remedial', batch, mulai: $('#t-m').value, selesai: $('#t-s').value || $('#t-m').value, program: prog, instruktur: ins, site: $('#t-st').value}});
        await show('trn'); flash('Training tersimpan (' + peserta.length + ' peserta).');
      } catch(err){ flash(err.message, 1); }
    };
  },

  async lap(){
    const d = await ppd();
    const m = today().slice(0,7);
    const bulan = new Date(m+'-01T00:00:00').toLocaleDateString('id-ID',{month:'short',year:'numeric'});
    box.innerHTML = `<div class="card frm" style="display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap"><div><h3 style="margin:0">Laporan Site</h3><span class="note">Status kegiatan per site bulan ${esc(bulan)}. Klik site untuk melihat kegiatannya.</span></div>${linkBtn(d.link.laporan,'p')}</div><div class="folders">${SITES_LAP.map(s => { const n = d.acts.filter(a => a.site === s && a.tanggal.startsWith(m)).length; const f = d.link['site_' + s]; return `<div class="fold"><button class="foldb" data-site="${s}"><svg viewBox="0 0 64 48" aria-hidden="true"><path d="M4 8h20l5 6h31v30H4z" fill="#26C9B4"/><path d="M4 16h56v28H4z" fill="${n ? '#15689A' : '#FF9144'}"/></svg><b>${esc(s)}</b><span class="note">${n ? n + ' kegiatan' : 'Belum lapor ' + esc(bulan)}</span></button>${f && f.url ? `<a class="note" href="${esc(f.url)}" target="_blank" rel="noopener">Folder ↗</a>` : ''}</div>`; }).join('')}</div>`;
    box.querySelectorAll('.foldb').forEach(b => b.onclick = async () => { await show('akt'); const sel = $('#a-fs'); if (sel) { sel.value = b.dataset.site; sel.dispatchEvent(new Event('change')); } });
  },


  async dash(){
    const [pd, agd, kom, trn] = await Promise.all([ppd(), load('Agenda'), load('Kompetensi'), load('TrainingRecord')]);
    const akt = pd.acts;
    const trnM = trn.filter(r => String(r.mulai).slice(0,7) === today().slice(0,7));
    const m = today().slice(0,7), now = akt.filter(a => String(a.tanggal).slice(0,7) === m);
    const insN = new Set(now.map(a => a.instruktur)).size || 1, tg = pd.target || {};
    const sum = (a,k) => a.reduce((t,r) => t + (+r[k]||0), 0);
    const bySite = SITES.map(s => [s, now.filter(a => a.site === s).length]).filter(x => x[1]);
    const byG = GRADES.map(g => [g, kom.filter(k => k.grade === g).length]);
    const maxS = Math.max(1, ...bySite.map(x => x[1])), maxG = Math.max(1, ...byG.map(x => x[1]));
    const bar = (rows, max, c) => rows.length ? rows.map(([k,n]) => `<div class="br"><span>${esc(k)}</span><i><b style="width:${n/max*100}%;background:${c}"></b></i><em>${n}</em></div>`).join('') : '<p class="note">Belum ada data.</p>';
    const bulan = new Date(m+'-01T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
    const DL = k => pd.link[k];
    box.innerHTML = `${iconGrid([{ic:'manpower',label:'Manpower Plant',go:'mp'},{ic:'tnd',label:'Training & Development',go:'trn',link:DL('dash_td')},{ic:'mechdev',label:'Mechanic Development',go:'kom',link:DL('dash_md')},{ic:'basicmech',label:'Basic Mechanic',link:DL('dash_bm')},{ic:'instr',label:'Instructors Activity',go:'akt',link:DL('dash_ia')}])}
     <h3 style="margin-top:22px">Ringkasan ${esc(bulan)}</h3>
     <div class="kpi">
      <div class="card"><b>${now.length}</b><span>Kegiatan instruktur</span></div>
      <div class="card"><b>${sum(now,'jam')}</b><span>Jam teaching · ${(sum(now,'jam')/insN).toFixed(1)} jam/instruktur${tg.jam ? ' · target ' + esc(tg.jam) : ''}</span></div>
      <div class="card"><b>${sum(now,'peserta')}</b><span>Peserta dilatih${tg.pes ? ' · target ' + esc(tg.pes) : ''}</span></div>
      <div class="card"><b>${new Set(trnM.map(r => r.batch)).size}</b><span>Batch training</span></div>
      <div class="card"><b>${trnM.length ? Math.round(trnM.filter(r => r.hasil === 'Lulus').length / trnM.length * 100) : 0}%</b><span>Kelulusan post test</span></div>
      <div class="card"><b>${agd.filter(a => a.status === 'run').length}</b><span>Agenda berjalan</span></div>
     </div>
     <div class="grid2">
      <div class="card"><h3>Aktivitas per site</h3>${bar(bySite, maxS, 'var(--blue)')}</div>
      <div class="card"><h3>Sebaran grade mekanik (${kom.length} orang)</h3>${bar(byG, maxG, 'var(--org)')}</div>
     </div>
     <div class="card" style="margin-top:16px"><h3>Kegiatan terbaru</h3>${akt.slice().sort((a,b) => String(b.tanggal).localeCompare(a.tanggal)).slice(0,5).map(a => `<p style="margin:6px 0"><b>${esc(fmtD(a.tanggal))}</b> · ${esc(a.instruktur)} · ${esc(a.site)} · ${esc(a.program)} <span class="note">(${esc(a.peserta)} peserta, ${esc(a.jam)} jam)</span></p>`).join('') || '<p class="note">Belum ada aktivitas.</p>'}</div>`;
  },

  async akt(){
    const d = await ppd(true);
    box.innerHTML = `
     <div class="card frm" style="display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap"><div><h3 style="margin:0">Input Kegiatan Harian</h3><span class="note">Isi lewat formulir resmi PPD Sites. Data masuk otomatis ke tabel di bawah.</span></div><div style="display:flex;gap:10px;flex-wrap:wrap">${linkBtn(d.link.kegiatan,'p')}${linkBtn(d.link.laporan)}</div></div>
     <div class="bar2"><input id="a-fb" type="month" aria-label="Bulan" value="${today().slice(0,7)}"><select id="a-fs" aria-label="Site"><option value="">Semua site</option>${opts(SITES_LAP)}</select><select id="a-fi" aria-label="Instruktur"><option value="">Semua instruktur</option>${opts((d.ins||[]).map(i => i.nama))}</select><button class="btn s" type="button" id="a-cp">Salin tabel</button></div>
     <table class="stack"><thead><tr><th>Tanggal</th><th>Instruktur</th><th>Site</th><th>Program</th><th>Kategori</th><th>Aktivitas</th><th>Jam</th><th>Peserta</th><th>Catatan</th></tr></thead><tbody id="a-tb"></tbody></table>`;
    const draw = () => {
      const fb = $('#a-fb').value, fs = $('#a-fs').value, fi = $('#a-fi').value;
      const list = d.acts.filter(r => (!fb || r.tanggal.startsWith(fb)) && (!fs || r.site === fs) && (!fi || r.instruktur === fi)).sort((a,b) => b.tanggal.localeCompare(a.tanggal));
      $('#a-tb').innerHTML = list.map(r => `<tr><td>${esc(fmtD(r.tanggal))}</td><td>${esc(r.instruktur)}</td><td>${esc(r.site)}</td><td>${esc(r.program)}</td><td>${esc(r.kategori)}</td><td>${esc(r.aktivitas)}</td><td class="n">${esc(r.jam)}</td><td class="n">${esc(r.peserta)}</td><td>${esc(r.catatan)}</td></tr>`).join('') || '<tr><td colspan="9" class="note">Belum ada kegiatan untuk filter ini.</td></tr>';
      return list;
    };
    draw();
    $('#a-fb').onchange = $('#a-fs').onchange = $('#a-fi').onchange = draw;
    $('#a-cp').onclick = () => copyTsv(draw(), ['tanggal','instruktur','site','program','kategori','aktivitas','jam','peserta','catatan']);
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

/* ---------- Rencana vs Realisasi (alur rencana → realisasi → achievement) ----------
   Data: sheet "Rencana" (satu baris per kegiatan, status PLAN / DONE / BATAL).
   Instruktur mengisi site-nya sendiri, admin (HO) semua site, manajemen hanya melihat. */
const PICA = ['Peserta tidak hadir','Unit / alat tidak tersedia','Instruktur berhalangan','Ruang / fasilitas','Cuaca','Kebutuhan produksi','Dijadwal ulang','Lainnya'];
const WD = ['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addD = (s, n) => { const d = new Date(s+'T00:00:00'); d.setDate(d.getDate()+n); return ymd(d); };
const monOf = s => { const d = new Date(s+'T00:00:00'); d.setDate(d.getDate() - (d.getDay()+6)%7); return ymd(d); };
const longD = s => new Date(s+'T00:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const isLulusJenis = j => /MeCA|Safety/i.test(j);
let rDate = today(), rSite = '', rMode = 'weekly', rDiv = '', rFs = '', rShare = '';
const role = () => String(API.user?.role || '').toLowerCase();
const ownSite = () => role() === 'instruktur' && API.user.site && String(API.user.site).toUpperCase() !== 'HO' ? API.user.site : '';
const mySite = () => ownSite() || rSite || SITES_LAP[0];
const canEdit = s => !apiUrl() || role() === 'admin' || (role() === 'instruktur' && (!ownSite() || ownSite() === s));
const rLoad = async () => (await load('Rencana')).map(r => ({...r, tanggal: String(r.tanggal).slice(0,10), status: r.status || 'PLAN'}));
const stTag = s => s === 'DONE' ? '<span class="pill run">Terlaksana</span>' : s === 'BATAL' ? '<span class="pill plan">Batal</span>' : '<span class="pill done">Rencana</span>';
const jam = () => new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});
async function rUpd(id, patch){
  await API.call('update', {sheet:'Rencana', id, patch});
  const r = (cache.Rencana || []).find(x => x.id === id); if (r) Object.assign(r, patch);
}
function rHead(ic, t, s){ return `<div class="card frm" style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">${IC(ic)}<div style="flex:1;min-width:200px"><h3 style="margin:0">${t}</h3><span class="note">${s}</span></div></div>`; }
function rBar(withSite = true){
  const m = monOf(rDate);
  const site = ownSite() ? `<span class="pill run" style="align-self:center">Site ${esc(ownSite())}</span>` : `<select id="r-site" aria-label="Site">${opts(SITES_LAP, mySite())}</select>`;
  return `<div class="bar2">${withSite ? site : ''}<button class="btn s" type="button" data-wk="-7">‹ Minggu lalu</button><button class="btn s" type="button" data-wk="0">Minggu ini</button><button class="btn s" type="button" data-wk="7">Minggu depan ›</button><span class="note" style="margin:0;align-self:center">${esc(fmtD(m))} – ${esc(fmtD(addD(m,6)))}</span></div>`;
}
function rBind(v){
  box.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { const n = +b.dataset.wk; rDate = n ? addD(rDate, n) : today(); show(v); });
  const s = $('#r-site'); if (s) s.onchange = e => { rSite = e.target.value; show(v); };
}
function rAgg(L){
  const t = today(), a = {plan:L.length, done:0, batal:0, late:0, hadir:0, jam:0, mi:0, ml:0, jn:{}, pica:{}};
  JENIS.forEach(j => a.jn[j] = {p:0, d:0});
  L.forEach(r => {
    const j = a.jn[r.jenis] = a.jn[r.jenis] || {p:0, d:0}; j.p++;
    if (r.status === 'DONE') { a.done++; j.d++; a.hadir += +r.hadir || 0; a.jam += +r.jam || 0; if (isLulusJenis(r.jenis)) { a.mi += +r.hadir || 0; a.ml += +r.lulus || 0; } }
    else if (r.status === 'BATAL') { const k = r.pica || 'Tanpa PICA'; a.batal++; a.pica[k] = (a.pica[k] || 0) + 1; }
    else if (r.tanggal < t) a.late++;
  });
  a.pct = a.plan ? Math.round(a.done / a.plan * 1000) / 10 : 0;
  return a;
}
const pctC = (p, n) => !n ? 'var(--mut)' : p >= 90 ? '#0b8a6e' : p >= 75 ? 'var(--orgd)' : '#c0392b';

Object.assign(R, {
  async rnc(){
    const all = await rLoad(), site = mySite(), m = monOf(rDate), u = API.user || {}, ed = canEdit(site);
    const dDef = rDate < m || rDate > addD(m,6) ? m : rDate;
    box.innerHTML = `${rHead('agenda','Rencana Mingguan','Jadwalkan kegiatan training per hari. Realisasinya diisi di menu Realisasi Harian.')}
     ${rBar()}
     ${ed ? `<form class="card frm" id="r-f"><h3>Tambah rencana kegiatan</h3><div class="fg">
      ${field('r-tg','Tanggal',`<input id="r-tg" type="date" value="${dDef}" required>`)}
      ${field('r-dv','Divisi',`<select id="r-dv">${opts(DIVS)}</select>`)}
      ${field('r-jn','Jenis',`<select id="r-jn">${opts(JENIS)}</select>`)}
      ${field('r-ps','Rencana peserta',`<input id="r-ps" type="number" min="0" value="10">`)}
      <div class="w2">${field('r-kg','Kegiatan / materi',`<input id="r-kg" required placeholder="mis. BMC-02 Basic Engine">`)}</div>
      ${field('r-in','Instruktur',`<input id="r-in" value="${esc(u.nama || '')}">`)}
      ${field('r-jm','Durasi (jam)',`<input id="r-jm" type="number" min="0" step="0.5" value="2">`)}
     </div><button class="btn p" type="submit">Tambah rencana</button></form>` : ''}
     <div class="wk">${WD.map((w, i) => { const d = addD(m, i), l = all.filter(r => r.site === site && r.tanggal === d);
       return `<div class="card wkd${d === today() ? ' tdy' : ''}"><b>${w}</b><span class="note" style="margin:0;display:block">${esc(fmtD(d))}</span>${l.map(r => `<div class="wki${r.status === 'DONE' ? ' ok' : r.status === 'BATAL' ? ' no' : ''}"><strong>${esc(r.kegiatan)}</strong><span class="note" style="margin:2px 0 6px;display:block">${esc(r.divisi)} · ${esc(r.jenis)} · ${esc(r.rencana)} peserta</span>${r.status === 'PLAN' && ed ? `<button class="del" data-id="${esc(r.id)}" data-s="Rencana">Hapus</button>` : stTag(r.status)}</div>`).join('') || '<p class="note">—</p>'}</div>`; }).join('')}</div>`;
    rBind('rnc');
    if (ed) $('#r-f').onsubmit = async e => {
      e.preventDefault();
      const kg = $('#r-kg').value.trim(); if (!kg) return flash('Isi nama kegiatan.', 1);
      rDate = $('#r-tg').value || rDate;
      await save('Rencana', {tanggal:rDate, site, divisi:$('#r-dv').value, jenis:$('#r-jn').value, kegiatan:kg, instruktur:$('#r-in').value.trim(), rencana:+$('#r-ps').value || 0, jam:+$('#r-jm').value || 0, status:'PLAN', hadir:0, lulus:0, pica:'', catatan:''});
    };
  },

  async real(){
    const all = await rLoad(), site = mySite(), m = monOf(rDate), ed = canEdit(site), dis = ed ? '' : ' disabled';
    const l = all.filter(r => r.site === site && r.tanggal === rDate);
    const row = r => { const id = esc(r.id), done = r.status === 'DONE';
      return `<tr><td><b>${esc(r.kegiatan)}</b><br><span class="note" style="margin:0">${esc(r.divisi)} · ${esc(r.jenis)} · ${esc(r.instruktur)}</span></td>
       <td><div class="seg">${[['DONE','Terlaksana'],['BATAL','Batal'],['PLAN','Rencana']].map(([k,t]) => `<button type="button" data-st="${k}" data-id="${id}" aria-pressed="${r.status === k}"${dis}>${t}</button>`).join('')}</div></td>
       <td>${done ? `<input class="sm" type="number" min="0" data-f="hadir" data-id="${id}" value="${esc(r.hadir)}" aria-label="Peserta hadir"${dis}> <span class="note">/ ${esc(r.rencana)}</span>` : `<span class="note">${esc(r.rencana)} rencana</span>`}</td>
       <td>${done ? `<input class="sm" type="number" min="0" step="0.5" data-f="jam" data-id="${id}" value="${esc(r.jam)}" aria-label="Jam"${dis}>` : esc(r.jam)}</td>
       <td>${done && isLulusJenis(r.jenis) ? `<input class="sm" type="number" min="0" data-f="lulus" data-id="${id}" value="${esc(r.lulus)}" aria-label="Lulus"${dis}>` : '–'}</td>
       <td>${r.status === 'BATAL' ? `<select data-f="pica" data-id="${id}" aria-label="PICA"${dis}><option value="">— pilih PICA —</option>${PICA.map(p => `<option${p === r.pica ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>` : '–'}</td>
       <td><input data-f="catatan" data-id="${id}" value="${esc(r.catatan)}" placeholder="Catatan" aria-label="Catatan"${dis}></td></tr>`; };
    box.innerHTML = `${rHead('kegiatan','Realisasi Harian','Tandai tiap kegiatan Terlaksana atau Batal. Setiap perubahan langsung tersimpan per kegiatan.')}
     ${rBar()}
     <div class="tabs" role="tablist">${WD.map((w, i) => { const d = addD(m, i); return `<button role="tab" data-day="${d}" aria-selected="${d === rDate}">${w.slice(0,3)} ${new Date(d+'T00:00:00').getDate()}</button>`; }).join('')}</div>
     <div class="card"><h3>${esc(longD(rDate))} · ${esc(site)}</h3>
      ${l.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Kegiatan</th><th>Status</th><th>Peserta hadir</th><th>Jam</th><th>Lulus</th><th>PICA</th><th>Catatan</th></tr></thead><tbody>${l.map(row).join('')}</tbody></table></div>` : '<p class="note">Belum ada rencana untuk hari ini. Tambahkan di Rencana Mingguan, atau catat kegiatan tambahan di bawah.</p>'}
     </div>
     ${ed ? `<form class="card frm" id="x-f" style="margin-top:16px"><h3>Kegiatan tambahan (tidak terencana)</h3><div class="fg">
      ${field('x-dv','Divisi',`<select id="x-dv">${opts(DIVS)}</select>`)}
      ${field('x-jn','Jenis',`<select id="x-jn">${opts(JENIS)}</select>`)}
      ${field('x-ps','Peserta hadir',`<input id="x-ps" type="number" min="0" value="0">`)}
      ${field('x-jm','Durasi (jam)',`<input id="x-jm" type="number" min="0" step="0.5" value="1">`)}
      <div class="w2">${field('x-kg','Kegiatan / materi',`<input id="x-kg" required>`)}</div>
     </div><button class="btn p" type="submit">Catat kegiatan</button></form>` : ''}`;
    rBind('real');
    box.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { rDate = b.dataset.day; show('real'); });
    box.querySelectorAll('[data-st]').forEach(b => b.onclick = async () => {
      const r = l.find(x => x.id === b.dataset.id), v = b.dataset.st;
      if (!r || r.status === v) return;
      const p = {status: v};
      if (v === 'DONE') p.hadir = +r.hadir || +r.rencana || 0; else { p.hadir = 0; p.lulus = 0; }
      if (v !== 'BATAL') p.pica = '';
      flash('Menyimpan…');
      try { await rUpd(r.id, p); await show('real'); flash('Tersimpan ✓ ' + jam()); } catch(e){ flash('Gagal menyimpan: ' + e.message, 1); }
    });
    box.querySelectorAll('[data-f]').forEach(el => el.onchange = async () => {
      const v = el.type === 'number' ? (+el.value || 0) : el.value;
      flash('Menyimpan…');
      try { await rUpd(el.dataset.id, {[el.dataset.f]: v}); flash('Tersimpan ✓ ' + jam()); } catch(e){ flash('Gagal menyimpan: ' + e.message, 1); }
    });
    const xf = $('#x-f'); if (xf) xf.onsubmit = async e => {
      e.preventDefault();
      const kg = $('#x-kg').value.trim(); if (!kg) return flash('Isi nama kegiatan.', 1);
      const n = +$('#x-ps').value || 0;
      await save('Rencana', {tanggal:rDate, site, divisi:$('#x-dv').value, jenis:$('#x-jn').value, kegiatan:kg + ' (tambahan)', instruktur:API.user?.nama || '', rencana:n, jam:+$('#x-jm').value || 0, status:'DONE', hadir:n, lulus:0, pica:'', catatan:''});
    };
  },

  async avp(){
    const all = await rLoad();
    const rg = rMode === 'daily' ? [rDate, rDate] : rMode === 'monthly' ? [rDate.slice(0,7) + '-01', rDate.slice(0,7) + '-31'] : [monOf(rDate), addD(monOf(rDate), 6)];
    const sites = ownSite() ? [ownSite()] : rFs ? [rFs] : SITES_LAP;
    const L = all.filter(r => r.tanggal >= rg[0] && r.tanggal <= rg[1] && sites.includes(r.site) && (!rDiv || r.divisi === rDiv));
    const a = rAgg(L);
    const per = rMode === 'daily' ? longD(rDate) : rMode === 'monthly' ? new Date(rDate + 'T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'}) : `${fmtD(rg[0])} – ${fmtD(rg[1])}`;
    const scope = (ownSite() ? 'Site ' + ownSite() : rFs ? 'Site ' + rFs : 'Semua site') + (rDiv ? ' · ' + rDiv : '');
    const jn = Object.entries(a.jn).filter(([,v]) => v.p);
    const pc = Object.entries(a.pica).sort((x, y) => y[1] - x[1]), pmax = Math.max(1, ...pc.map(x => x[1]));
    box.innerHTML = `${rHead('avp','Actual vs Plan','Achievement = kegiatan terlaksana dibanding rencana. Kegiatan batal wajib diberi PICA.')}
     <div class="tabs" role="tablist">${[['daily','Harian'],['weekly','Mingguan'],['monthly','Bulanan']].map(([k,t]) => `<button role="tab" data-md="${k}" aria-selected="${rMode === k}">${t}</button>`).join('')}</div>
     <div class="bar2"><input id="v-dt" type="date" value="${rDate}" aria-label="Tanggal">${ownSite() ? '' : `<select id="v-fs" aria-label="Site"><option value="">Semua site</option>${opts(SITES_LAP, rFs)}</select>`}<select id="v-dv" aria-label="Divisi"><option value="">Semua divisi</option>${opts(DIVS, rDiv)}</select><button class="btn s" type="button" id="v-sh">Ringkasan WhatsApp</button></div>
     <h3 style="margin:10px 0 12px">${esc(scope)} · ${esc(per)}</h3>
     <div class="kpi">
      <div class="card"><b style="color:${pctC(a.pct, a.plan)}">${a.pct}%</b><span>Achievement · ${a.done} dari ${a.plan} kegiatan</span></div>
      <div class="card"><b style="color:#c0392b">${a.batal}</b><span>Batal</span></div>
      <div class="card"><b style="color:var(--orgd)">${a.late}</b><span>Belum diisi (tanggal lewat)</span></div>
      <div class="card"><b>${a.hadir}</b><span>Peserta hadir · ${a.jam} jam</span></div>
      <div class="card"><b>${a.ml}/${a.mi}</b><span>Lulus MeCA / safety gate</span></div>
     </div>
     <div class="grid2">
      <div class="card"><h3>Realisasi per jenis kegiatan</h3>${jn.length ? jn.map(([k,v]) => `<div class="br br3"><span>${esc(k)}</span><i><b style="width:${v.d / v.p * 100}%;background:var(--blue)"></b></i><em>${v.d}/${v.p}</em></div>`).join('') : '<p class="note">Belum ada rencana pada periode ini.</p>'}</div>
      <div class="card"><h3>PICA (penyebab batal)</h3>${pc.length ? pc.map(([k,v]) => `<div class="br br3"><span>${esc(k)}</span><i><b style="width:${v / pmax * 100}%;background:var(--org)"></b></i><em>${v}</em></div>`).join('') : '<p class="note">Tidak ada kegiatan batal.</p>'}</div>
     </div>
     ${sites.length > 1 ? `<div class="card" style="margin-top:16px"><h3>Per site</h3><table class="stack"><thead><tr><th>Site</th><th>Rencana</th><th>Terlaksana</th><th>Batal</th><th>Belum diisi</th><th>Peserta</th><th>Achievement</th></tr></thead><tbody>${sites.map(s => { const b = rAgg(L.filter(r => r.site === s)); return `<tr><td><b>${esc(s)}</b></td><td class="n">${b.plan}</td><td class="n">${b.done}</td><td class="n">${b.batal}</td><td class="n">${b.late}</td><td class="n">${b.hadir}</td><td class="n"><b style="color:${pctC(b.pct, b.plan)}">${b.plan ? b.pct + '%' : '–'}</b></td></tr>`; }).join('')}</tbody></table></div>` : ''}
     <div id="v-out"></div>`;
    box.querySelectorAll('[data-md]').forEach(b => b.onclick = () => { rMode = b.dataset.md; show('avp'); });
    $('#v-dt').onchange = e => { if (e.target.value) { rDate = e.target.value; show('avp'); } };
    const fs = $('#v-fs'); if (fs) fs.onchange = e => { rFs = e.target.value; show('avp'); };
    $('#v-dv').onchange = e => { rDiv = e.target.value; show('avp'); };
    $('#v-sh').onclick = async () => {
      let t = `*ACTUAL VS PLAN PDC*\n${per}\n${scope}\n\nAchievement: *${a.pct}%* (${a.done}/${a.plan})\nBatal: ${a.batal} | Belum diisi: ${a.late}\nPeserta hadir: ${a.hadir} | Jam: ${a.jam}\nLulus MeCA/SG: ${a.ml}/${a.mi}\n`;
      if (jn.length) t += `\n*Per jenis*\n` + jn.map(([k,v]) => `• ${k}: ${v.d}/${v.p}`).join('\n') + '\n';
      if (sites.length > 1) t += `\n*Per site*\n` + sites.map(s => { const b = rAgg(L.filter(r => r.site === s)); return b.plan ? `• ${s}: ${b.pct}% (${b.done}/${b.plan})` : ''; }).filter(Boolean).join('\n') + '\n';
      if (pc.length) t += `\n*PICA batal*\n` + pc.map(([k,v]) => `• ${k}: ${v}`).join('\n');
      $('#v-out').innerHTML = `<div class="card" style="margin-top:16px"><h3>Ringkasan untuk dibagikan</h3><textarea id="v-ta" readonly rows="12" style="width:100%;font:14px/1.5 monospace;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:inherit">${esc(t)}</textarea><div style="margin-top:10px"><button class="btn p" type="button" id="v-cp">Salin teks</button></div></div>`;
      $('#v-cp').onclick = async () => { try { await navigator.clipboard.writeText(t); flash('Ringkasan disalin. Tempel di WhatsApp.'); } catch(e){ $('#v-ta').select(); flash('Tekan Ctrl+C / Salin untuk menyalin.', 1); } };
    };
  }
});

let mpSite = '', soSite = '', mpCache = null;
async function ppdCall(fn, args){
  const r = await fetch(PPD_API, {method:'POST', body: JSON.stringify({fn, args})});
  const j = await r.json(); if (!j.ok) throw new Error(j.error || 'Gagal'); return j.data;
}
async function mpData(){
  if (mpCache) return mpCache;
  const d = await ppdCall('mpDashData', []);
  mpCache = {diperbarui: d.diperbarui, rows: (d.rows || []).map(x => ({id:x[0], site:x[1], seksi:x[2], kelompok:x[3], jabatan:x[4], grade:x[5], status:x[6], sumber:x[7], lokasi:x[8]}))};
  return mpCache;
}
function iconGrid(items, dark){
  return `<div class="igrid${dark ? ' dark' : ''}">${items.map(it => { const url = it.link && it.link.url; const inner = `${IC(it.ic)}<span>${esc(it.label)}</span>${!url && !it.go ? '<small>belum diatur</small>' : ''}`; return url ? `<a class="ib" href="${esc(url)}"${/^((opd|lpd)\/|https:\/\/(pka-pdc\.github\.io|(ppd|opd|lpd)-kontrindo-group\.web\.app|script\.google\.com\/macros)\/)/.test(url) ? '' : ' target="_blank" rel="noopener"'}>${inner}</a>` : it.go ? `<button class="ib" data-go="${it.go}">${inner}</button>` : `<div class="ib off">${inner}</div>`; }).join('')}</div>`;
}
function renderAny(d){
  if (d == null) return '<p class="note">Tidak ada data.</p>';
  if (Array.isArray(d)) {
    if (!d.length) return '<p class="note">Kosong.</p>';
    if (Array.isArray(d[0])) return `<div class="scroll"><table><tbody>${d.slice(0,500).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    if (typeof d[0] === 'object') { const ks = [...new Set(d.flatMap(o => Object.keys(o)))].slice(0,12); return `<div class="scroll"><table><thead><tr>${ks.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${d.slice(0,500).map(o => `<tr>${ks.map(k => `<td>${esc(typeof o[k] === 'object' ? JSON.stringify(o[k]) : o[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
    return `<p>${d.map(esc).join(', ')}</p>`;
  }
  if (typeof d === 'object') return Object.entries(d).map(([k,v]) => `<h4 style="margin:14px 0 6px">${esc(k)}</h4>${typeof v === 'object' ? renderAny(v) : `<p style="margin:0">${esc(v)}</p>`}`).join('');
  return `<p>${esc(d)}</p>`;
}
function pinAsk(title, fn){
  const dlg = $('#pind'); $('#pint').textContent = title; $('#pinv').value = ''; $('#pine').textContent = '';
  try { dlg.showModal(); } catch(e){ dlg.setAttribute('open',''); }
  $('#pinv').focus();
  $('#pinf').onsubmit = async e => { e.preventDefault(); const p = $('#pinv').value.trim(); if (!p) return; $('#pine').textContent = 'Memeriksa…'; try { await fn(p); dlg.close(); } catch(err){ $('#pine').textContent = err.message; } };
  $('#pinx').onclick = () => dlg.close();
}
function soon(t, isi, tahap){
  box.innerHTML = `<div class="card frm"><h3>${esc(t)}</h3><p>Menu ini sedang dipindahkan dari PPD Sites lama (tahap ${tahap}): ${esc(isi)}.</p><p class="note">Sementara itu, gunakan PPD Sites lama untuk menu ini.</p><a class="btn p" href="${PPD_LAMA}" target="_blank" rel="noopener">Buka PPD Sites lama ↗</a></div>`;
}
box.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) show(g.dataset.go); });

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
  $('#hi').textContent = 'PPD Sites · ' + (API.user.nama || 'NIK ' + API.user.nik);
  $('#mode').textContent = apiUrl() ? 'Google Sheets' : 'Mode contoh';
  document.body.classList.add('in'); scrollTo(0,0); show('home');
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
