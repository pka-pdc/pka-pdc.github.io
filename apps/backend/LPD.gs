/**
 * Backend divisi (OPD / LPD) PDC Kontrindo Group – Google Sheets + Apps Script.
 * Data divisi disimpan di spreadsheet ini. Akun & login tetap satu: diperiksa ke backend PDC Kontrindo Group.
 * Pasang: Ekstensi → Apps Script di spreadsheet divisi, tempel file ini, isi DIVISI, Deploy → Web app (Execute as: Me, Anyone).
 */
const DIVISI = 'LPD';
const PDC_API = 'https://script.google.com/macros/s/AKfycbwaAAFHSyj-rtz6klCY6bWVSYTTgiV6NaD-kezYQTdzgQzVIspfk1vznREOU49cOsE/exec';
const DIV_SHEETS = {
  OPD: ['Observasi', 'Populasi', 'InstrukturOPD', 'KegiatanOPD', 'TrainingOPD', 'Operator', 'OperatorLog', 'PlanOPD'],
  LPD: ['Dokumen', 'JobDesc', 'HAV', 'IDP', 'ProgramLPD']
};

const SCHEMA = {
  Users:      ['nik', 'nama', 'role', 'site', 'hash'],
  Aktivitas:  ['id', 'tanggal', 'site', 'divisi', 'jenis', 'kegiatan', 'peserta', 'jam', 'catatan', 'nik', 'nama', 'dibuat'],
  Agenda:     ['id', 'tanggal', 'judul', 'lokasi', 'divisi', 'status', 'dibuat'],
  Kompetensi: ['id', 'nik', 'nama', 'site', 'jabatan', 'grade', 'meca', 'safety', 'dibuat'],
  TrainingRecord: ['id', 'batch', 'mulai', 'selesai', 'program', 'instruktur', 'site', 'nrp', 'nama', 'grade', 'pre', 'post', 'hasil', 'nik', 'dibuat'],
  // Rencana vs realisasi kegiatan: satu baris per kegiatan, status PLAN / DONE / BATAL.
  Rencana: ['id', 'tanggal', 'site', 'divisi', 'jenis', 'kegiatan', 'instruktur', 'rencana', 'jam', 'status', 'hadir', 'lulus', 'pica', 'catatan', 'nik', 'nama', 'diubah', 'diubaholeh', 'dibuat'],
  // Observasi productivity (aplikasi OPD/OTD): satu baris per observasi loader atau hauler.
  Observasi: ['id', 'tanggal', 'jam', 'shift', 'site', 'lokasi', 'jenis', 'unit', 'model', 'operator', 'observer', 'ctplan', 'ctactual', 'primer', 'passing', 'jmlhauler', 'produktivitas', 'kecmaxisi', 'kecavgisi', 'kecmaxkosong', 'kecavgkosong', 'jarak', 'waktutravel', 'deviasi', 'rekomendasi', 'treatment', 'followup', 'status', 'detail', 'nik', 'nama', 'diubah', 'diubaholeh', 'dibuat'],
  // Populasi unit per site (sumber: Summary All Unit, Plant). Hanya admin yang mengisi.
  Populasi: ['id', 'site', 'aplikasi', 'type', 'existing', 'y2027', 'outsite', 'variance', 'lambung', 'highlight', 'update', 'dibuat'],
  // LPD: register dokumen (SOP, IK, form, template, panduan, materi).
  Dokumen: ['id', 'kategori', 'nomor', 'judul', 'divisi', 'departemen', 'revisi', 'tanggal', 'link', 'status', 'pemilik', 'nik', 'nama', 'dibuat'],
  // LPD: job description format standar (bagian berisi daftar disimpan sebagai JSON).
  JobDesc: ['id', 'nomor', 'tanggal', 'revisi', 'jabatan', 'seksi', 'departemen', 'divisi', 'lokasi', 'atasan', 'bawahan', 'tujuan', 'tugas', 'hubungan', 'kondisi', 'perlengkapan', 'kualifikasi', 'soft', 'technical', 'training', 'pengesahan', 'status', 'kode', 'area', 'sumber', 'nik', 'nama', 'dibuat'],
  // LPD: Human Asset Value mapping per periode.
  HAV: ['id', 'periode', 'nikk', 'namak', 'jabatan', 'site', 'perf', 'pot', 'kategori', 'catatan', 'nik', 'nama', 'dibuat'],
  // LPD: Individual Development Plan.
  IDP: ['id', 'nikk', 'namak', 'jabatan', 'site', 'hav', 'aktivitas', 'tipe', 'target', 'status', 'catatan', 'nik', 'nama', 'diubah', 'diubaholeh', 'dibuat'],
  // LPD: peserta program pengembangan (PSDP, FGDP, Calon FM/SPV/SH, MDP, Spotlight, PKDO/PKDS).
  ProgramLPD: ['id', 'program', 'batch', 'nikk', 'namak', 'posisi', 'site', 'mulai', 'selesai', 'status', 'nilai', 'catatan', 'nik', 'nama', 'diubah', 'diubaholeh', 'dibuat'],
  // OPD: master instruktur, kegiatan harian, training record operator.
  InstrukturOPD: ['id', 'nikk', 'namai', 'site', 'jabatan', 'unit', 'hp', 'status', 'nik', 'nama', 'dibuat'],
  KegiatanOPD: ['id', 'tanggal', 'site', 'instruktur', 'program', 'kategori', 'alokasi', 'jam', 'peserta', 'unit', 'catatan', 'nik', 'nama', 'dibuat'],
  TrainingOPD: ['id', 'batch', 'mulai', 'selesai', 'program', 'kategori', 'instruktur', 'site', 'unit', 'nrp', 'namap', 'jabatanp', 'pre', 'post', 'praktik', 'hasil', 'nik', 'nama', 'dibuat'],
  // OPD end-to-end: data operator, catatan tiap tahap (1–32), dan register perencanaan/manajemen training.
  Operator: ['id', 'nrp', 'namao', 'site', 'unit', 'level', 'tahap', 'status', 'simper', 'simperexp', 'masuk', 'catatan', 'nik', 'nama', 'diubah', 'diubaholeh', 'dibuat'],
  OperatorLog: ['id', 'tanggal', 'nrp', 'namao', 'site', 'tahap', 'kegiatan', 'unit', 'nilai', 'hasil', 'instruktur', 'catatan', 'nik', 'nama', 'dibuat'],
  PlanOPD: ['id', 'jenis', 'judul', 'site', 'periode', 'pic', 'target', 'nilai', 'status', 'link', 'catatan', 'nik', 'nama', 'diubah', 'diubaholeh', 'dibuat'],
  // Riwayat setiap perubahan status/realisasi.
  Log: ['waktu', 'nik', 'nama', 'sheet', 'id', 'perubahan']
};
const DATA_SHEETS = DIV_SHEETS[DIVISI];
const ADMIN_WRITE = ['Populasi', 'Dokumen', 'JobDesc'];
const SITE_READ = ['HAV', 'IDP'];
const EDITABLE = { Rencana: ['status', 'hadir', 'jam', 'lulus', 'pica', 'catatan'], Observasi: ['followup', 'status'], IDP: ['status', 'catatan'], ProgramLPD: ['status', 'nilai', 'catatan', 'selesai'], Dokumen: ['status', 'revisi', 'link'], Operator: ['site', 'unit', 'level', 'tahap', 'status', 'simper', 'simperexp', 'catatan'], PlanOPD: ['status', 'nilai', 'link', 'catatan'] };
const SESSION_SECONDS = 6 * 60 * 60;

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  DATA_SHEETS.concat(['Log']).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(SCHEMA[name]);
      sh.getRange(1, 1, 1, SCHEMA[name].length).setFontWeight('bold').setBackground('#15689A').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
  });
  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
}

/* ---------- Pintu masuk ---------- */
function doGet(e) {
  const a = (e.parameter && e.parameter.action) || 'ping';
  try {
    if (a === 'ping') return out({ ok: true, data: DIVISI + ' Kontrindo Group API' });
    return out({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    if (d.action === 'login') return out({ ok: true, data: login(String(d.nik || '').trim(), String(d.password || '')) });
    const user = session(d.token);
    if (!user) return out({ ok: false, error: 'SESSION' });
    if (['add', 'update', 'remove', 'replace'].indexOf(d.action) >= 0 && user.role === 'manajemen') return out({ ok: false, error: 'Akun manajemen hanya bisa melihat data.' });
    switch (d.action) {
      case 'changePassword': return out({ ok: true, data: changePassword(user, String(d.password || '')) });
      case 'list':   return out({ ok: true, data: list(user, d.sheet) });
      case 'add':    return out({ ok: true, data: add(user, d.sheet, d.row || {}) });
      case 'remove': return out({ ok: true, data: remove(user, d.sheet, String(d.id || '')) });
      case 'update': return out({ ok: true, data: update(user, d.sheet, String(d.id || ''), d.patch || {}) });
      case 'replace': return out({ ok: true, data: replaceAll(user, d.sheet, d.rows || []) });
    }
    return out({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

/* ---------- Akun: semua lewat backend PDC Kontrindo Group ---------- */
function pdc_(payload) {
  const r = UrlFetchApp.fetch(PDC_API, { method: 'post', contentType: 'text/plain', payload: JSON.stringify(payload), muteHttpExceptions: true, followRedirects: true });
  const j = JSON.parse(r.getContentText() || '{}');
  if (!j.ok) { if (j.error === 'SESSION') return null; throw new Error(j.error || 'Backend PDC tidak menjawab.'); }
  return j.data;
}
function login(nik, pw) { return pdc_({ action: 'login', nik: nik, password: pw }); }
function changePassword(user, pw) { return pdc_({ action: 'changePassword', token: user.token, password: pw }); }
function session(token) {
  if (!token) return null;
  const c = CacheService.getScriptCache(), k = 's_' + token, hit = c.get(k);
  if (hit) return JSON.parse(hit);
  const u = pdc_({ action: 'me', token: token });
  if (!u) return null;
  const user = { nik: String(u.nik), nama: u.nama, role: String(u.role).toLowerCase(), site: u.site, token: token };
  c.put(k, JSON.stringify(user), 600);
  return user;
}

/* ---------- Data ---------- */
function list(user, name) {
  if (DATA_SHEETS.indexOf(name) < 0) throw new Error('Sheet tidak dikenal');
  const all = rows(name);
  // Data talent (HAV, IDP) bersifat rahasia: instruktur hanya melihat site-nya sendiri.
  if (SITE_READ.indexOf(name) >= 0 && user.role !== 'admin' && user.role !== 'manajemen') return all.filter(r => canSite(user, r.site));
  return all;
}

function add(user, name, row) {
  if (DATA_SHEETS.indexOf(name) < 0) throw new Error('Sheet tidak dikenal');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const rec = {};
    SCHEMA[name].forEach(k => rec[k] = row[k] === undefined ? '' : row[k]);
    rec.id = Utilities.getUuid().slice(0, 8);
    rec.dibuat = new Date();
    if (name === 'Aktivitas') { rec.nik = user.nik; rec.nama = user.nama; }
    if (name === 'TrainingRecord') rec.nik = user.nik;
    if (ADMIN_WRITE.indexOf(name) >= 0 && user.role !== 'admin') throw new Error('Hanya admin yang bisa menambah data ini.');
    if (['HAV', 'IDP', 'ProgramLPD', 'InstrukturOPD', 'KegiatanOPD', 'TrainingOPD', 'Operator', 'OperatorLog', 'PlanOPD'].indexOf(name) >= 0) {
      if (!canSite(user, rec.site)) throw new Error('Anda hanya boleh mengisi data untuk site ' + user.site + '.');
      rec.nik = user.nik; rec.nama = user.nama;
    }
    if (name === 'Observasi') {
      if (!canSite(user, rec.site)) throw new Error('Anda hanya boleh mengisi observasi untuk site ' + user.site + '.');
      rec.nik = user.nik; rec.nama = user.nama;
      if (['Open', 'Close'].indexOf(rec.status) < 0) rec.status = 'Open';
    }
    if (name === 'Rencana') {
      if (!canSite(user, rec.site)) throw new Error('Anda hanya boleh mengisi kegiatan untuk site ' + user.site + '.');
      rec.nik = user.nik; rec.nama = user.nama;
      if (['PLAN', 'DONE', 'BATAL'].indexOf(rec.status) < 0) rec.status = 'PLAN';
    }
    const sh = sheet(name);
    sh.appendRow(SCHEMA[name].map(k => clean(rec[k])));
    return rec;
  } finally { lock.releaseLock(); }
}

function remove(user, name, id) {
  if (DATA_SHEETS.indexOf(name) < 0) throw new Error('Sheet tidak dikenal');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = sheet(name);
    const vals = sh.getDataRange().getValues();
    const head = vals[0];
    const iId = head.indexOf('id'), iNik = head.indexOf('nik');
    for (let i = 1; i < vals.length; i++) {
      if (String(vals[i][iId]) === id) {
        const own = ['Aktivitas', 'TrainingRecord', 'Rencana', 'Observasi', 'HAV', 'IDP', 'ProgramLPD', 'KegiatanOPD', 'TrainingOPD', 'OperatorLog', 'PlanOPD'].indexOf(name) >= 0;
        if (user.role !== 'admin' && own && String(vals[i][iNik]) !== user.nik) throw new Error('Hanya admin atau pembuatnya yang bisa menghapus.');
        if (user.role !== 'admin' && !own) throw new Error('Hanya admin yang bisa menghapus.');
        sh.deleteRow(i + 1);
        return true;
      }
    }
    return false;
  } finally { lock.releaseLock(); }
}

// Ubah sebagian kolom satu baris (dipakai Realisasi Harian). Hanya kolom di EDITABLE yang boleh diubah.
function update(user, name, id, patch) {
  const allowed = EDITABLE[name];
  if (!allowed) throw new Error('Sheet ini tidak bisa diubah per kolom.');
  const okStatus = {Observasi:['Open', 'Close'], Rencana:['PLAN', 'DONE', 'BATAL'], IDP:['Rencana', 'Berjalan', 'Selesai', 'Batal'], ProgramLPD:['Berjalan', 'Lulus', 'Tidak lulus', 'Mundur'], Dokumen:['Aktif', 'Draft', 'Obsolete']}[name];
  if (patch.status !== undefined && okStatus && okStatus.indexOf(patch.status) < 0) throw new Error('Status tidak dikenal.');
  if (ADMIN_WRITE.indexOf(name) >= 0 && user.role !== 'admin') throw new Error('Hanya admin yang bisa mengubah data ini.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = sheet(name);
    const vals = sh.getDataRange().getValues();
    const head = vals[0].map(h => String(h).trim().toLowerCase());
    const iId = head.indexOf('id'), iSite = head.indexOf('site');
    for (let i = 1; i < vals.length; i++) {
      if (String(vals[i][iId]) !== id) continue;
      if (!canSite(user, vals[i][iSite])) throw new Error('Anda hanya boleh mengubah kegiatan site ' + user.site + '.');
      const changes = [];
      allowed.forEach(k => {
        if (patch[k] === undefined) return;
        const c = head.indexOf(k);
        if (c < 0) return;
        sh.getRange(i + 1, c + 1).setValue(clean(patch[k]));
        changes.push(k + '=' + patch[k]);
      });
      const iU = head.indexOf('diubah'), iO = head.indexOf('diubaholeh');
      if (iU >= 0) sh.getRange(i + 1, iU + 1).setValue(new Date());
      if (iO >= 0) sh.getRange(i + 1, iO + 1).setValue(user.nama);
      sheet('Log').appendRow([new Date(), user.nik, user.nama, name, id, clean(changes.join('; '))]);
      return true;
    }
    throw new Error('Data tidak ditemukan (mungkin sudah dihapus).');
  } finally { lock.releaseLock(); }
}

// Ganti seluruh isi sheet (dipakai untuk impor populasi unit dari Excel). Hanya admin.
function replaceAll(user, name, list) {
  if (user.role !== 'admin') throw new Error('Hanya admin yang bisa mengganti data ini.');
  if (['Populasi'].indexOf(name) < 0) throw new Error('Sheet ini tidak bisa diganti sekaligus.');
  return replaceRows_(name, list, user.nama);
}
function replaceRows_(name, list, by) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet(name), cols = SCHEMA[name], now = new Date();
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
    const data = list.map(r => cols.map(k => k === 'id' ? Utilities.getUuid().slice(0, 8) : k === 'dibuat' ? now : clean(r[k] === undefined ? '' : r[k])));
    if (data.length) sh.getRange(2, 1, data.length, cols.length).setValues(data);
    sheet('Log').appendRow([now, '', by || 'sistem', name, '*', 'ganti ' + data.length + ' baris']);
    return data.length;
  } finally { lock.releaseLock(); }
}

function canSite(user, site) {
  if (user.role === 'admin') return true;
  if (user.role !== 'instruktur') return false;
  const us = String(user.site || '').trim().toUpperCase();
  return us === 'HO' || us === String(site || '').trim().toUpperCase();
}

/* ---------- Bantuan ---------- */
function sheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh && SCHEMA[name]) {
    sh = ss.insertSheet(name);
    sh.appendRow(SCHEMA[name]);
    sh.getRange(1, 1, 1, SCHEMA[name].length).setFontWeight('bold').setBackground('#15689A').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  if (!sh) throw new Error('Sheet ' + name + ' belum ada. Jalankan setup().');
  return sh;
}

function rows(name) {
  const vals = sheet(name).getDataRange().getValues();
  if (vals.length < 2) return [];
  const head = vals[0].map(h => String(h).trim().toLowerCase());
  return vals.slice(1).filter(r => r.some(c => c !== '')).map(r => {
    const o = {};
    head.forEach((h, i) => {
      if (h === 'hash' && name !== 'Users') return;
      let v = r[i];
      if (v instanceof Date) v = h === 'dibuat' ? v.toISOString() : Utilities.formatDate(v, 'Asia/Jakarta', 'yyyy-MM-dd');
      o[h] = v;
    });
    return o;
  });
}

// Cegah isi sel dibaca sebagai rumus.
function clean(v) {
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
  return v;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
