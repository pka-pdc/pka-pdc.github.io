/**
 * Backend PDC PKA – Google Sheets + Apps Script
 *
 * Cara pasang (sekali saja, di akun Google PDC):
 * 1. Buat Google Sheets baru bernama "PDC PKA – Database".
 * 2. Menu Ekstensi → Apps Script. Hapus isi Code.gs, tempel seluruh file ini, lalu Simpan.
 * 3. Pilih fungsi "setup" di toolbar, klik Jalankan, dan izinkan akses.
 *    Sheet Users, Aktivitas, Agenda, dan Kompetensi akan dibuat otomatis.
 * 4. Deploy → New deployment → Web app.
 *    Execute as: Me. Who has access: Anyone. Klik Deploy, lalu salin URL yang berakhiran /exec.
 * 5. Masukkan URL itu ke aplikasi (menu Pengaturan) atau tanam di app.js (API_URL).
 *
 * Pengguna:
 * - Tambahkan baris di sheet Users: NIK, Nama, Role (admin / instruktur), Site. Kolom Hash biarkan kosong.
 * - Password awal = NIK. Saat pertama masuk, pengguna wajib membuat password baru.
 * - Untuk reset password seseorang, kosongkan kolom Hash-nya.
 * - setup() membuat satu akun awal: NIK "admin", password awal "admin".
 */

const SCHEMA = {
  Users:      ['nik', 'nama', 'role', 'site', 'hash'],
  Aktivitas:  ['id', 'tanggal', 'site', 'divisi', 'jenis', 'kegiatan', 'peserta', 'jam', 'catatan', 'nik', 'nama', 'dibuat'],
  Agenda:     ['id', 'tanggal', 'judul', 'lokasi', 'divisi', 'status', 'dibuat'],
  Kompetensi: ['id', 'nik', 'nama', 'site', 'jabatan', 'grade', 'meca', 'safety', 'dibuat'],
  TrainingRecord: ['id', 'batch', 'mulai', 'selesai', 'program', 'instruktur', 'site', 'nrp', 'nama', 'grade', 'pre', 'post', 'hasil', 'nik', 'dibuat']
};
const DATA_SHEETS = ['Aktivitas', 'Agenda', 'Kompetensi', 'TrainingRecord'];
const SESSION_SECONDS = 6 * 60 * 60;

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SCHEMA).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(SCHEMA[name]);
      sh.getRange(1, 1, 1, SCHEMA[name].length).setFontWeight('bold').setBackground('#15689A').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
  });
  const users = ss.getSheetByName('Users');
  users.getRange('A:A').setNumberFormat('@');
  if (users.getLastRow() < 2) users.appendRow(['admin', 'Admin PDC', 'admin', 'HO', '']);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SALT')) props.setProperty('SALT', Utilities.getUuid());
  const def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
}

/* ---------- Pintu masuk ---------- */
function doGet(e) {
  const a = (e.parameter && e.parameter.action) || 'ping';
  try {
    if (a === 'ping') return out({ ok: true, data: 'PDC PKA API' });
    if (a === 'publicAgenda') return out({ ok: true, data: rows('Agenda').map(r => ({ tanggal: r.tanggal, judul: r.judul, lokasi: r.lokasi, divisi: r.divisi, status: r.status })) });
    return out({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    if (d.action === 'login') return out({ ok: true, data: login(String(d.nik || '').trim(), String(d.password || '')) });
    const user = session(d.token);
    if (!user) return out({ ok: false, error: 'SESSION' });
    switch (d.action) {
      case 'changePassword': return out({ ok: true, data: changePassword(user, String(d.password || '')) });
      case 'list':   return out({ ok: true, data: list(user, d.sheet) });
      case 'add':    return out({ ok: true, data: add(user, d.sheet, d.row || {}) });
      case 'remove': return out({ ok: true, data: remove(user, d.sheet, String(d.id || '')) });
    }
    return out({ ok: false, error: 'Aksi tidak dikenal' });
  } catch (err) { return out({ ok: false, error: String(err.message || err) }); }
}

/* ---------- Akun ---------- */
function login(nik, pw) {
  if (!nik || !pw) throw new Error('Isi NIK dan password.');
  const u = findUser(nik);
  if (!u) throw new Error('NIK atau password salah.');
  let mustChange = false;
  if (!u.hash) {
    if (pw !== nik) throw new Error('NIK atau password salah.');
    mustChange = true;
  } else if (hash(nik, pw) !== u.hash) {
    throw new Error('NIK atau password salah.');
  }
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('t_' + token, nik, SESSION_SECONDS);
  return { token: token, nik: nik, nama: u.nama, role: u.role, site: u.site, mustChange: mustChange };
}

function changePassword(user, pw) {
  if (pw.length < 8) throw new Error('Minimal 8 karakter.');
  if (pw.indexOf(user.nik) >= 0) throw new Error('Password tidak boleh memuat NIK.');
  const sh = sheet('Users');
  const vals = sh.getDataRange().getValues();
  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][0]).trim() === user.nik) { sh.getRange(i + 1, 5).setValue(hash(user.nik, pw)); return true; }
  }
  throw new Error('Pengguna tidak ditemukan.');
}

function session(token) {
  if (!token) return null;
  const nik = CacheService.getScriptCache().get('t_' + token);
  if (!nik) return null;
  CacheService.getScriptCache().put('t_' + token, nik, SESSION_SECONDS);
  const u = findUser(nik);
  return u ? { nik: nik, nama: u.nama, role: String(u.role).toLowerCase(), site: u.site } : null;
}

function findUser(nik) {
  return rows('Users').filter(r => String(r.nik).trim() === nik)[0] || null;
}

function hash(nik, pw) {
  const salt = PropertiesService.getScriptProperties().getProperty('SALT') || '';
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + nik + '|' + pw, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
}

/* ---------- Data ---------- */
function list(user, name) {
  if (DATA_SHEETS.indexOf(name) < 0) throw new Error('Sheet tidak dikenal');
  return rows(name);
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
        if (user.role !== 'admin' && (name === 'Aktivitas' || name === 'TrainingRecord') && String(vals[i][iNik]) !== user.nik) throw new Error('Hanya admin atau pembuatnya yang bisa menghapus.');
        if (user.role !== 'admin' && name !== 'Aktivitas' && name !== 'TrainingRecord') throw new Error('Hanya admin yang bisa menghapus.');
        sh.deleteRow(i + 1);
        return true;
      }
    }
    return false;
  } finally { lock.releaseLock(); }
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
