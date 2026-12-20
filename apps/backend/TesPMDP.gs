/* Seleksi PMDP 2027 · Kontrindo Group · backend tes web
   Peserta: pka-pdc.github.io/tes-pmdp  ·  Penguji: pka-pdc.github.io/tes-pmdp/monitor.html
   Nomor peserta 1-200 diberikan otomatis saat masuk (nama + sekolah). */
var BANK_FILE_ID = '1wGg9AIbm3zemA42tE5w4FSuUQqcKaN6-';
var PARTS = {
  tulis:     {label:'Tes tulis', dur:90*60, n:50},
  verbal:    {label:'Tes bakat 1 · Verbal', dur:10*60, n:15},
  deret:     {label:'Tes bakat 2 · Deret angka', dur:12*60, n:15},
  logika:    {label:'Tes bakat 3 · Logika', dur:15*60, n:12},
  mekspa:    {label:'Tes bakat 4 · Mekanik & spasial', dur:12*60, n:15},
  kraepelin: {label:'Kraepelin', dur:45*15+5, n:45}
};
var ORDER = ['tulis','verbal','deret','logika','mekspa','kraepelin'];
var BAKAT = ['verbal','deret','logika','mekspa'];
var KRP = {lajur:45, detik:15, digit:40, lead:5};
var SH = {cfg:'Config', ps:'Peserta', ss:'Sesi', jw:'Jawaban', log:'Log Pelanggaran', rk:'Rekap Skor'};

/* ---------- setup (jalankan sekali dari editor) ---------- */
function setup() {
  var p = PropertiesService.getScriptProperties();
  var id = p.getProperty('SS_ID'), ss;
  if (id) { ss = SpreadsheetApp.openById(id); }
  else { ss = SpreadsheetApp.create('Seleksi PMDP 2027 - Tes Web (Rekap)'); p.setProperty('SS_ID', ss.getId()); }
  var mk = function(name, head, color) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) { sh.appendRow(head); sh.getRange(1,1,1,head.length).setFontWeight('bold').setBackground(color||'#0b2a6b').setFontColor('#ffffff'); sh.setFrozenRows(1); }
    return sh;
  };
  var cfg = mk(SH.cfg, ['Kunci','Nilai','Keterangan']);
  if (cfg.getLastRow() === 1) {
    var pin = String(Math.floor(100000 + Math.random()*900000));
    var rows = [['PIN penguji', pin, 'PIN untuk monitor.html']];
    ORDER.forEach(function(k){ rows.push(['buka_'+k, false, 'TRUE = soal '+PARTS[k].label+' bisa dibuka peserta']); });
    rows.push(['maks_pelanggaran', 3, 'Pelanggaran ke-N mengirim bagian otomatis']);
    rows.push(['target_kraepelin', 12, 'Jumlah benar per lajur untuk nilai kecepatan 100']);
    rows.push(['wajib_exam_browser', true, 'TRUE = tes hanya bisa dibuka lewat aplikasi exam browser (Exambro), Chrome biasa ditolak']);
    rows.push(['maks_nomor', 200, 'Nomor peserta diberikan otomatis 1 sampai angka ini']);
    rows.push(['lokasi', 'SMK Muhammadiyah 1 Kepanjen|SMKN 1 Semarang|SMK PGRI Tanjung Raja|SMK Bukit Asam|SMK lain Sumsel', 'Pisahkan dengan |']);
    cfg.getRange(2,1,rows.length,3).setValues(rows);
    cfg.setColumnWidth(1,180); cfg.setColumnWidth(2,420); cfg.setColumnWidth(3,380);
  }
  mk(SH.ps, ['No peserta','Nama','Lokasi','Pertama masuk','Terakhir aktif','Masuk ulang','Bagian aktif','Terjawab','Perangkat']);
  mk(SH.ss, ['Kunci','No peserta','Bagian','Mulai','Batas waktu','Selesai','Status','Terjawab','Pelanggaran','Benar','Nilai','Draft']);
  mk(SH.jw, ['Waktu','No peserta','Bagian','Kirim otomatis','Jawaban']);
  mk(SH.log, ['Waktu','No peserta','Nama','Bagian','Jenis','Pelanggaran ke'], '#7f1010');
  mk(SH.rk, ['No peserta','Nama','Lokasi','Tes tulis','Tes bakat','Kraepelin','Psikotes','Nilai tahap 1','Status','Pelanggaran','Benar tulis','Benar bakat','Panker','Tianker','Janker','Hanker','Diperbarui'], '#e7813a');
  var s1 = ss.getSheetByName('Sheet1') || ss.getSheetByName('Sheet 1'); if (s1 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  loadBank();
  Logger.log('Sheet: ' + ss.getUrl());
  Logger.log('PIN penguji: ' + cfg.getRange(2,2).getValue());
}

/* Bank soal (berisi kunci) ada di Drive trainerplant4, dibagikan hanya-baca ke akun ini. Jalankan loadBank() bila soal diubah. */
function loadBank() {
  var p = PropertiesService.getScriptProperties();
  var txt = DriveApp.getFileById(BANK_FILE_ID).getBlob().getDataAsString('UTF-8');
  var bank = JSON.parse(txt);
  var old = p.getProperties(); Object.keys(old).forEach(function(k){ if (k.indexOf('BANK_') === 0) p.deleteProperty(k); });
  var n = Math.ceil(txt.length / 8000);
  for (var j = 0; j < n; j++) p.setProperty('BANK_' + j, txt.substr(j*8000, 8000));
  p.setProperty('BANK_N', String(n));
  Logger.log('Bank soal dimuat: tulis ' + bank.tulis.length + ', bakat ' + bank.bakat.length);
}

/* ---------- util ---------- */
function ss_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SS_ID')); }
function sh_(n) { return ss_().getSheetByName(n); }
var BANK_CACHE = null;
function bank_() {
  if (BANK_CACHE) return BANK_CACHE;
  var p = PropertiesService.getScriptProperties(), n = +p.getProperty('BANK_N'), t = '';
  for (var j = 0; j < n; j++) t += p.getProperty('BANK_' + j);
  BANK_CACHE = JSON.parse(t); return BANK_CACHE;
}
function cfg_() {
  var v = sh_(SH.cfg).getDataRange().getValues(), o = {};
  for (var i = 1; i < v.length; i++) o[v[i][0]] = v[i][1];
  return o;
}
function isOpen_(c, part) { var x = c['buka_' + part]; return x === true || String(x).toUpperCase() === 'TRUE'; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hash_(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng_(seed) { var a = seed >>> 0; return function() { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle_(arr, seed) { var r = rng_(seed), a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function findRow_(sh, key) { var f = sh.getRange('A:A').createTextFinder(key).matchEntireCell(true).findNext(); return f ? f.getRow() : 0; }
function cleanNo_(no) { return String(no == null ? '' : no).replace(/\D/g, '').slice(0, 4); }
function norm_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function same_(a, b) { return String(a) === String(b); }

/* Soal per bagian: [{id, q, o, img?, sp?}] (tanpa kunci) */
function items_(part) {
  var b = bank_(), list = [];
  if (part === 'tulis') b.tulis.forEach(function(x, i){ list.push({id:i, t:x[0], q:x[1], o:x[2], k:x[3]}); });
  else {
    var cats = part === 'mekspa' ? ['mekanik','spasial'] : [part];
    b.bakat.forEach(function(x, i){ if (cats.indexOf(x[0]) >= 0) list.push({id:i, t:x[0], q:x[1], o:x[2], k:x[3], ex:x[4]}); });
  }
  return list;
}
function publicItems_(part, no) {
  var list = items_(part);
  list = shuffle_(list, hash_(no + '|' + part));
  return list.map(function(x){
    var pm = perm_(no, part, x), o = {id:x.id, q:x.q, o:pm.map(function(i){ return x.o[i]; })};
    if (typeof x.ex === 'string') o.img = x.ex;
    if (x.ex && x.ex.shape) o.sp = {shape:x.ex.shape, opts:pm.map(function(i){ return x.ex.opts[i]; })};
    return o;
  });
}
/* Urutan pilihan jawaban acak per peserta; pm[tampil] = indeks asli */
function perm_(no, part, x) {
  var idx = x.o.map(function(_, i){ return i; });
  return shuffle_(idx, hash_(no + '|o|' + part + '|' + x.id));
}
function krpDigits_(seed) {
  var r = rng_(seed), cols = [];
  for (var c = 0; c < KRP.lajur; c++) { var d = []; for (var i = 0; i < KRP.digit; i++) d.push(1 + Math.floor(r() * 9)); cols.push(d); }
  return cols;
}

/* ---------- HTTP ---------- */
function doGet(e) {
  var a = e && e.parameter && e.parameter.a;
  if (a) return doPost({postData:{contents:JSON.stringify(e.parameter)}});
  return out_({ok:true, app:'Seleksi PMDP 2027', time:Date.now()});
}
function doPost(e) {
  var req = {};
  try { req = JSON.parse(e.postData.contents || '{}'); } catch (err) { return out_({ok:false, err:'Format permintaan salah'}); }
  try {
    var fn = API[req.a]; if (!fn) return out_({ok:false, err:'Aksi tidak dikenal'});
    var res = fn(req); res.ok = res.ok !== false; res.now = Date.now();
    return out_(res);
  } catch (err) { return out_({ok:false, err:String(err && err.message || err), now:Date.now()}); }
}

var API = {
  config: function() {
    var c = cfg_(), parts = ORDER.map(function(k){ return {key:k, label:PARTS[k].label, dur:PARTS[k].dur, n:PARTS[k].n, open:isOpen_(c, k)}; });
    var eb = c.wajib_exam_browser; eb = eb === true || String(eb).toUpperCase() === 'TRUE';
    return {parts:parts, lokasi:String(c.lokasi || '').split('|'), maks:+c.maks_pelanggaran || 3, krp:KRP, examBrowser:eb};
  },
  login: function(r) {
    var nama = String(r.nama || '').trim().replace(/\s+/g, ' ').slice(0, 80), lok = String(r.lok || '').trim(), c = cfg_();
    if (nama.length < 3) throw new Error('Nama lengkap wajib diisi');
    if (!lok) throw new Error('Pilih asal sekolah / lokasi');
    var maxNo = +c.maks_nomor || 200, lock = LockService.getScriptLock(), no = '';
    lock.waitLock(20000);
    try {
      var sh = sh_(SH.ps), v = sh.getDataRange().getValues(), now = new Date(), used = {}, row = 0;
      for (var i = 1; i < v.length; i++) {
        used[String(v[i][0])] = 1;
        if (norm_(v[i][1]) === norm_(nama) && norm_(v[i][2]) === norm_(lok)) { row = i + 1; no = String(v[i][0]); }
      }
      if (row) { sh.getRange(row, 5, 1, 2).setValues([[now, (+v[row-1][5] || 0) + 1]]); if (r.ua) sh.getRange(row, 9).setValue(String(r.ua).slice(0, 120)); nama = v[row-1][1]; }
      else {
        for (var k = 1; k <= maxNo; k++) if (!used[String(k)]) { no = String(k); break; }
        if (!no) throw new Error('Nomor peserta 1-' + maxNo + ' sudah habis. Hubungi penguji.');
        sh.appendRow([+no, nama, lok, now, now, 0, '', '', String(r.ua || '').slice(0, 120)]);
      }
    } finally { lock.releaseLock(); }
    return {no:no, nama:nama, lok:lok, progres:progress_(no), config:API.config()};
  },
  status: function(r) { var no = cleanNo_(r.no); return {progres:progress_(no), config:API.config()}; },
  start: function(r) {
    var no = cleanNo_(r.no), part = r.part; if (!PARTS[part]) throw new Error('Bagian tidak dikenal');
    if (!findRow_(sh_(SH.ps), no)) throw new Error('Nomor peserta belum terdaftar, masuk ulang');
    var c = cfg_(); if (!isOpen_(c, part)) return {ok:false, err:'Bagian ini belum dibuka penguji', wait:true};
    var lock = LockService.getScriptLock(), s; lock.waitLock(20000);
    try {
      var sh = sh_(SH.ss), key = no + '|' + part, row = findRow_(sh, key), now = Date.now();
      if (row) {
        s = sh.getRange(row, 1, 1, 12).getValues()[0];
        if (s[6] === 'Selesai') return {ok:false, err:'Bagian ini sudah dikirim', done:true};
      } else {
        var lead = part === 'kraepelin' ? KRP.lead * 1000 : 0;
        s = [key, no, part, new Date(now + lead), new Date(now + lead + PARTS[part].dur * 1000), '', 'Berjalan', 0, 0, '', '', ''];
        sh.appendRow(s); row = sh.getLastRow();
      }
      setActive_(no, PARTS[part].label, 0);
    } finally { lock.releaseLock(); }
    var res = {part:part, label:PARTS[part].label, start:new Date(s[3]).getTime(), deadline:new Date(s[4]).getTime(), viol:+s[8] || 0, maks:+c.maks_pelanggaran || 3, draft:s[11] ? JSON.parse(s[11]) : null};
    if (part === 'kraepelin') { res.seed = hash_(no + '|krp|2027'); res.krp = KRP; }
    else res.items = publicItems_(part, no);
    return res;
  },
  save: function(r) {
    var no = cleanNo_(r.no), sh = sh_(SH.ss), row = findRow_(sh, no + '|' + r.part); if (!row) return {};
    var st = sh.getRange(row, 7).getValue(); if (st === 'Selesai') return {done:true};
    var n = +r.n || 0, d = JSON.stringify(r.ans || {}).slice(0, 45000);
    sh.getRange(row, 8).setValue(n); sh.getRange(row, 12).setValue(d);
    setActive_(no, PARTS[r.part] ? PARTS[r.part].label : '', n);
    return {};
  },
  viol: function(r) {
    var no = cleanNo_(r.no), part = r.part, c = cfg_();
    var lock = LockService.getScriptLock(), cnt = 0, nama = ''; lock.waitLock(20000);
    try {
      var sh = sh_(SH.ss), row = findRow_(sh, no + '|' + part); if (!row) return {count:0};
      cnt = (+sh.getRange(row, 9).getValue() || 0) + 1; sh.getRange(row, 9).setValue(cnt);
      var pr = findRow_(sh_(SH.ps), no); if (pr) nama = sh_(SH.ps).getRange(pr, 2).getValue();
      sh_(SH.log).appendRow([new Date(), no, nama, PARTS[part] ? PARTS[part].label : part, String(r.jenis || '').slice(0, 80), cnt]);
    } finally { lock.releaseLock(); }
    return {count:cnt, maks:+c.maks_pelanggaran || 3};
  },
  submit: function(r) {
    var no = cleanNo_(r.no), part = r.part; if (!PARTS[part]) throw new Error('Bagian tidak dikenal');
    var lock = LockService.getScriptLock(); lock.waitLock(25000);
    try {
      var sh = sh_(SH.ss), row = findRow_(sh, no + '|' + part); if (!row) throw new Error('Sesi tidak ditemukan');
      var s = sh.getRange(row, 1, 1, 12).getValues()[0]; if (s[6] === 'Selesai') return {done:true};
      var ans = r.ans || {}, sc = score_(part, no, ans), late = Date.now() > new Date(s[4]).getTime() + 90000;
      sh.getRange(row, 6, 1, 7).setValues([[new Date(), 'Selesai', sc.n, s[8], sc.benar, sc.nilai, '']]);
      if (late) sh.getRange(row, 7).setNote('Dikirim lewat batas waktu');
      sh_(SH.jw).appendRow([new Date(), no, PARTS[part].label, r.auto ? 'Ya' : 'Tidak', JSON.stringify(ans).slice(0, 45000)]);
      setActive_(no, '', '');
      rekap_(no);
    } finally { lock.releaseLock(); }
    return {done:true, progres:progress_(no)};
  },
  monitor: function(r) {
    var c = cfg_(); if (String(r.pin) !== String(c['PIN penguji'])) throw new Error('PIN salah');
    var ps = sh_(SH.ps).getDataRange().getValues(), ss = sh_(SH.ss).getDataRange().getValues(), map = {};
    for (var i = 1; i < ss.length; i++) { var x = ss[i]; (map[String(x[1])] = map[String(x[1])] || {})[x[2]] = {st:x[6], n:x[7], v:x[8], dl:new Date(x[4]).getTime()}; }
    var rows = [];
    for (var j = 1; j < ps.length; j++) { var p = ps[j]; rows.push({no:String(p[0]), nama:p[1], lok:p[2], last:new Date(p[4]).getTime(), re:p[5], aktif:p[6], n:p[7], parts:map[String(p[0])] || {}}); }
    var logs = sh_(SH.log).getDataRange().getValues().slice(1).slice(-30).reverse().map(function(l){ return {t:new Date(l[0]).getTime(), no:l[1], nama:l[2], part:l[3], jenis:l[4], ke:l[5]}; });
    return {rows:rows, logs:logs, config:API.config(), sheet:ss_().getUrl()};
  },
  open: function(r) {
    var c = cfg_(); if (String(r.pin) !== String(c['PIN penguji'])) throw new Error('PIN salah');
    var sh = sh_(SH.cfg), row = findRow_(sh, 'buka_' + r.part); if (!row) throw new Error('Bagian tidak dikenal');
    sh.getRange(row, 2).setValue(!!r.val); return {config:API.config()};
  },
  setcfg: function(r) {
    var c = cfg_(); if (String(r.pin) !== String(c['PIN penguji'])) throw new Error('PIN salah');
    if (['wajib_exam_browser'].indexOf(r.key) < 0) throw new Error('Pengaturan tidak boleh diubah dari sini');
    var sh = sh_(SH.cfg), row = findRow_(sh, r.key); if (!row) { sh.appendRow([r.key, !!r.val, '']); } else sh.getRange(row, 2).setValue(!!r.val);
    return {config:API.config()};
  },
  reset: function(r) {
    var c = cfg_(); if (String(r.pin) !== String(c['PIN penguji'])) throw new Error('PIN salah');
    var sh = sh_(SH.ss), row = findRow_(sh, cleanNo_(r.no) + '|' + r.part); if (!row) throw new Error('Sesi tidak ditemukan');
    sh.deleteRow(row); rekap_(cleanNo_(r.no)); return {};
  }
};

function setActive_(no, label, n) {
  var sh = sh_(SH.ps), row = findRow_(sh, no); if (!row) return;
  sh.getRange(row, 5).setValue(new Date()); sh.getRange(row, 7, 1, 2).setValues([[label, n]]);
}
function progress_(no) {
  var v = sh_(SH.ss).getDataRange().getValues(), o = {};
  for (var i = 1; i < v.length; i++) if (same_(v[i][1], no)) o[v[i][2]] = {st:v[i][6], deadline:new Date(v[i][4]).getTime(), start:new Date(v[i][3]).getTime()};
  return o;
}

/* ---------- penilaian ---------- */
function score_(part, no, ans) {
  if (part === 'kraepelin') return scoreKrp_(no, ans);
  var list = items_(part), benar = 0, n = 0, topik = {};
  list.forEach(function(x){
    var a = ans[x.id], has = a !== undefined && a !== null && a !== ''; if (has) n++;
    var ok = has && perm_(no, part, x)[+a] === x.k; if (ok) benar++;
    if (part === 'tulis') { topik[x.t] = topik[x.t] || [0, 0]; topik[x.t][1]++; if (ok) topik[x.t][0]++; }
  });
  return {benar:benar, n:n, nilai:Math.round(benar / list.length * 1000) / 10, topik:topik};
}
function scoreKrp_(no, ans) {
  var cols = krpDigits_(hash_(no + '|krp|2027')), cs = [], ws = [], target = +cfg_().target_kraepelin || 12;
  for (var c = 0; c < KRP.lajur; c++) {
    var s = String((ans && ans[c]) || '').replace(/\D/g, ''), d = cols[c], ok = 0, bad = 0;
    for (var i = 0; i < s.length && i < d.length - 1; i++) { if (+s[i] === (d[i] + d[i+1]) % 10) ok++; else bad++; }
    cs.push(ok); ws.push(bad);
  }
  var tot = cs.map(function(x, i){ return x + ws[i]; }), n = tot.reduce(function(a, b){ return a + b; }, 0);
  var sumC = cs.reduce(function(a, b){ return a + b; }, 0), sumW = ws.reduce(function(a, b){ return a + b; }, 0);
  var panker = n / KRP.lajur, janker = Math.max.apply(null, tot) - Math.min.apply(null, tot);
  var half = Math.floor(KRP.lajur / 2), a1 = 0, a2 = 0; for (var k = 0; k < KRP.lajur; k++) { if (k < half) a1 += tot[k]; else a2 += tot[k]; }
  var hanker = a2 / (KRP.lajur - half) - a1 / half;
  var speed = Math.min(1, (sumC / KRP.lajur) / target), acc = n ? sumC / n : 0;
  var nilai = Math.round(speed * acc * 1000) / 10;
  return {benar:sumC, n:n, nilai:nilai, panker:Math.round(panker*10)/10, tianker:sumW, janker:janker, hanker:Math.round(hanker*10)/10};
}
function rekap_(no) {
  var ss = sh_(SH.ss).getDataRange().getValues(), d = {}, viol = 0;
  for (var i = 1; i < ss.length; i++) if (same_(ss[i][1], no)) { d[ss[i][2]] = ss[i]; viol += +ss[i][8] || 0; }
  var nilai = function(k){ return d[k] && d[k][6] === 'Selesai' ? +d[k][10] : null; };
  var benar = function(k){ return d[k] && d[k][6] === 'Selesai' ? +d[k][9] : 0; };
  var tulis = nilai('tulis');
  var bakatDone = BAKAT.every(function(k){ return nilai(k) !== null; });
  var bBenar = BAKAT.reduce(function(a, k){ return a + benar(k); }, 0);
  var bakat = BAKAT.some(function(k){ return nilai(k) !== null; }) ? Math.round(bBenar / 57 * 1000) / 10 : null;
  var krp = nilai('kraepelin'), kd = {};
  if (krp !== null) { var j = sh_(SH.jw).getDataRange().getValues(); for (var x = j.length - 1; x > 0; x--) if (same_(j[x][1], no) && j[x][2] === PARTS.kraepelin.label) { kd = scoreKrp_(no, JSON.parse(j[x][4])); break; } }
  var psi = bakat !== null && krp !== null ? Math.round((bakat * 0.5 + krp * 0.5) * 10) / 10 : null;
  var t1 = tulis !== null && psi !== null ? Math.round((tulis * 0.4 + psi * 0.3) / 0.7 * 10) / 10 : null;
  var done = tulis !== null && bakatDone && krp !== null;
  var ps = sh_(SH.ps), pr = findRow_(ps, no), info = pr ? ps.getRange(pr, 1, 1, 3).getValues()[0] : [no, '', ''];
  var row = [no, info[1], info[2], tulis, bakat, krp, psi, t1, done ? 'Lengkap' : 'Belum lengkap', viol, benar('tulis'), bBenar, kd.panker || '', kd.tianker === undefined ? '' : kd.tianker, kd.janker === undefined ? '' : kd.janker, kd.hanker === undefined ? '' : kd.hanker, new Date()];
  row = row.map(function(v){ return v === null ? '' : v; });
  var rk = sh_(SH.rk), rr = findRow_(rk, no);
  if (rr) rk.getRange(rr, 1, 1, row.length).setValues([row]); else rk.appendRow(row);
}

/* Uji cepat dari editor: daftarkan "Peserta Uji" (sekolah: UJI) lalu kerjakan semua bagian dengan jawaban acak */
function ujiPeserta() {
  var lg = API.login({nama:'Peserta Uji', lok:'UJI'}), no = lg.no;
  ORDER.forEach(function(k){
    var row = findRow_(sh_(SH.cfg), 'buka_' + k), was = sh_(SH.cfg).getRange(row, 2).getValue();
    sh_(SH.cfg).getRange(row, 2).setValue(true);
    var s = API.start({no:no, part:k}), ans = {};
    if (k === 'kraepelin') { for (var i = 0; i < 45; i++) ans[i] = '1234567890'; }
    else if (s.items) s.items.forEach(function(it){ ans[it.id] = Math.floor(Math.random() * 4); });
    if (s.ok !== false) API.submit({no:no, part:k, ans:ans});
    sh_(SH.cfg).getRange(row, 2).setValue(was);
  });
  Logger.log('No ' + no + ': ' + JSON.stringify(sh_(SH.rk).getRange(findRow_(sh_(SH.rk), no), 1, 1, 10).getValues()[0]));
}

/* Tambah baris Config baru ke Sheet yang sudah ada (jalankan sekali setelah update) */
function upgradeConfig() {
  var sh = sh_(SH.cfg);
  if (!findRow_(sh, 'wajib_exam_browser')) sh.appendRow(['wajib_exam_browser', true, 'TRUE = tes hanya bisa dibuka lewat aplikasi exam browser (Exambro), Chrome biasa ditolak']);
  if (!findRow_(sh, 'maks_nomor')) sh.appendRow(['maks_nomor', 200, 'Nomor peserta diberikan otomatis 1 sampai angka ini']);
  var lok = findRow_(sh, 'lokasi'); if (lok) sh.getRange(lok, 2).setValue(String(sh.getRange(lok, 2).getValue()).replace(/ \([A-Z]{3}\)/g, ''));
  Logger.log('Config diperbarui');
}

/* Hapus data uji: nomor non-angka (format lama, mis. SMG-999) dan peserta sekolah "UJI" */
function hapusDataUji() {
  var bad = function(no, lok){ return !/^\d+$/.test(String(no)) || String(lok) === 'UJI'; };
  var ps = sh_(SH.ps).getDataRange().getValues(), del = {};
  ps.forEach(function(r, i){ if (i && bad(r[0], r[2])) del[String(r[0])] = 1; });
  [SH.ps, SH.ss, SH.jw, SH.log, SH.rk].forEach(function(n){
    var sh = sh_(n), v = sh.getDataRange().getValues(), col = (n === SH.ps || n === SH.rk) ? 0 : 1;
    for (var i = v.length - 1; i >= 1; i--) if (del[String(v[i][col])] || (n !== SH.ps && n !== SH.rk && !/^\d+$/.test(String(v[i][col])))) sh.deleteRow(i + 1);
  });
  Logger.log('Data uji dihapus: ' + Object.keys(del).join(', '));
}
