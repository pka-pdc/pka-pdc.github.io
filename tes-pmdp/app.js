/* Tes Seleksi PMDP 2027 · halaman peserta */
(function(){
const $=id=>document.getElementById(id);
const show=id=>{['s-login','s-eb','s-home','s-intro','s-q','s-kins','s-k','s-done'].forEach(s=>$(s).classList.toggle('hide',s!==id));window.scrollTo(0,0)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LS={get(k){try{return JSON.parse(localStorage.getItem('pmdp_'+k))}catch(e){return null}},set(k,v){try{localStorage.setItem('pmdp_'+k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem('pmdp_'+k)}catch(e){}}};
let CFG=null,ME=LS.get('me'),PROG={},OFF=0,CUR=null,homeTimer=null,clockTimer=null,saveTimer=null;

async function api(a,body,tries){
  tries=tries||3;
  for(let i=0;i<tries;i++){
    try{
      const r=await fetch(window.PMDP_API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({a},body||{}))});
      const j=await r.json(); if(j.now) OFF=j.now-Date.now(); return j;
    }catch(e){ if(i===tries-1) return {ok:false,err:'Koneksi terputus. Periksa internet lalu coba lagi.',net:true}; await new Promise(r=>setTimeout(r,1500*(i+1))); }
  }
}
const now=()=>Date.now()+OFF;
function busy(on,t){$('busy').classList.toggle('hide',!on);if(t)$('busy-t').textContent=t}
function ask(title,body,yes){return new Promise(res=>{$('m-t').textContent=title;$('m-b').innerHTML=body;$('m-yes').textContent=yes||'Ya';$('modal').classList.remove('hide');
  const done=v=>{$('modal').classList.add('hide');$('m-yes').onclick=$('m-no').onclick=null;res(v)};$('m-yes').onclick=()=>done(true);$('m-no').onclick=()=>done(false);})}

/* ---------- login ---------- */
async function boot(){
  if(!window.PMDP_API||/ISI_URL/.test(window.PMDP_API)){$('l-err').textContent='Alamat server belum diatur (config.js).';return}
  const r=await api('config');
  if(!r.ok){$('l-err').textContent=r.err||'Server tidak dapat dihubungi';return}
  CFG=r;
  if(r.examBrowser&&!isExamBrowser()){ show('s-eb'); return; }
  $('f-lok').innerHTML='<option value="">Pilih...</option>'+r.lokasi.map(l=>`<option>${esc(l)}</option>`).join('');
  if(ME){ $('f-nama').value=ME.nama; await login(true); }
}
async function login(silent){
  const nama=silent?ME.nama:$('f-nama').value.trim(),lok=silent?ME.lok:$('f-lok').value;
  $('l-err').textContent='';
  if(!silent){ if(nama.length<3) return $('l-err').textContent='Isi nama lengkap.'; if(!lok) return $('l-err').textContent='Pilih asal sekolah / lokasi.'; }
  busy(true,'Masuk...');const r=await api('login',{nama,lok,ua:navigator.userAgent});busy(false);
  if(!r.ok){ $('l-err').textContent=r.err; if(silent){LS.del('me');ME=null;} return; }
  ME={no:r.no,nama:r.nama,lok:r.lok};LS.set('me',ME);PROG=r.progres;CFG=r.config;
  $('hdr').textContent='No. '+ME.no+' · '+ME.nama;
  const run=CFG.parts.find(p=>PROG[p.key]&&PROG[p.key].st==='Berjalan');
  if(run){ startPart(run.key,true); return; }
  home();
}
$('b-login').onclick=()=>login(false);
$('f-nama').addEventListener('keydown',e=>{if(e.key==='Enter')login(false)});
function isExamBrowser(){ const u=navigator.userAgent; return /; wv\)/.test(u)||/exambro|exam ?browser|safe ?exam|SEB\//i.test(u); }
$('b-out').onclick=async()=>{ if(await ask('Keluar?','Data peserta di perangkat ini dihapus. Jawaban yang sudah terkirim tetap aman di server.','Keluar')){LS.del('me');location.reload()} };

/* ---------- beranda ---------- */
function home(){
  show('s-home');stopGuard();clock(null);
  $('h-hi').textContent='Halo, '+ME.nama.split(' ')[0]; $('h-no').textContent=ME.no;
  renderHome();
  clearInterval(homeTimer);homeTimer=setInterval(async()=>{ if($('s-home').classList.contains('hide')) return clearInterval(homeTimer); const r=await api('status',{no:ME.no},1); if(r.ok){PROG=r.progres;CFG=r.config;renderHome();} },10000);
}
function renderHome(){
  const parts=CFG.parts;let nextFound=false,allDone=true;
  $('h-parts').innerHTML=parts.map(p=>{
    const st=PROG[p.key]&&PROG[p.key].st; const mins=Math.round(p.dur/60);
    let tag,btn='';
    if(st==='Selesai') tag='<span class="tag done">Selesai</span>';
    else { allDone=false;
      if(!nextFound){ nextFound=true;
        if(st==='Berjalan'){tag='<span class="tag run">Berjalan</span>';btn=`<button class="btn" data-p="${p.key}">Lanjutkan</button>`}
        else if(p.open){tag='<span class="tag open">Dibuka</span>';btn=`<button class="btn o" data-p="${p.key}">Mulai</button>`}
        else tag='<span class="tag lock">Menunggu penguji</span>';
      } else tag='<span class="tag lock">Belum</span>';
    }
    return `<div class="part"><div><b>${esc(p.label)}</b><span>${p.key==='kraepelin'?'45 lajur × 15 detik':p.n+' soal · '+mins+' menit'}</span></div><div style="display:flex;gap:8px;align-items:center">${tag}${btn}</div></div>`;
  }).join('');
  $('h-parts').querySelectorAll('button[data-p]').forEach(b=>b.onclick=()=>intro(b.dataset.p));
  if(allDone){ clearInterval(homeTimer); $('d-name').textContent=ME.nama; show('s-done'); }
}

/* ---------- intro & mulai ---------- */
function intro(key){
  const p=CFG.parts.find(x=>x.key===key);
  if(key==='kraepelin'){ show('s-kins'); return; }
  $('i-title').textContent=p.label;
  $('i-desc').textContent=`${p.n} soal pilihan ganda, waktu ${Math.round(p.dur/60)} menit. Pilih satu jawaban paling tepat. Nomor soal bisa dilompati dan dikerjakan ulang sebelum dikirim.`;
  $('i-max').textContent=CFG.maks; $('b-go').onclick=()=>startPart(key); show('s-intro');
}
$('b-back').onclick=home;
async function fullscreen(){ const el=document.documentElement; try{ if(!document.fullscreenElement&&el.requestFullscreen) await el.requestFullscreen({navigationUI:'hide'}); else if(el.webkitRequestFullscreen&&!document.webkitFullscreenElement) el.webkitRequestFullscreen(); }catch(e){} }
async function startPart(key,resume){
  if(!resume) await fullscreen();
  busy(true,'Memuat soal...');const r=await api('start',{no:ME.no,part:key});busy(false);
  if(!r.ok){ if(r.done){PROG[key]={st:'Selesai'};} await ask('Belum bisa dimulai',esc(r.err),'OK'); return home(); }
  clearInterval(homeTimer);
  CUR={key,label:r.label,start:r.start,deadline:r.deadline,viol:r.viol,maks:r.maks,ans:Object.assign({},r.draft||{},LS.get('ans_'+ME.no+'_'+key)||{}),idx:0,items:r.items,seed:r.seed,krp:r.krp,sending:false};
  if(resume&&!document.fullscreenElement){ await ask('Lanjutkan tes','Tes '+esc(r.label)+' masih berjalan dan waktunya terus berjalan. Tekan Lanjutkan untuk kembali ke layar penuh.','Lanjutkan'); await fullscreen(); }
  startGuard(); clock(CUR.deadline);
  if(key==='kraepelin') krpRun(); else { renderQ(); show('s-q'); }
}

/* ---------- jam ---------- */
function clock(deadline){
  clearInterval(clockTimer); if(!deadline){$('clock').textContent='';return}
  const tick=()=>{ const left=Math.max(0,Math.round((deadline-now())/1000)); $('clock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0'); $('clock').classList.toggle('low',left<=60);
    if(left<=0&&CUR&&!CUR.sending&&CUR.key!=='kraepelin'){ submit(true,'Waktu habis'); } };
  tick(); clockTimer=setInterval(tick,500);
}

/* ---------- soal ---------- */
function answered(){ return CUR.items.filter(it=>CUR.ans[it.id]!==undefined).length; }
function renderQ(){
  const it=CUR.items[CUR.idx],n=CUR.items.length;
  $('q-part').textContent=CUR.label; $('q-no').textContent='Soal '+(CUR.idx+1)+' / '+n; $('q-done').textContent=answered()+' / '+n;
  $('q-text').textContent=it.q;
  let fig='';
  if(it.img&&window.IMG[it.img]) fig=`<div class="fig">${window.IMG[it.img]}</div>`;
  if(it.sp) fig=`<div class="fig" style="text-align:center"><div style="font-weight:800;color:#111;margin-bottom:4px">SOAL</div>${drawShape(it.sp.shape,30,'bangun soal')}</div>`;
  $('q-fig').innerHTML=fig;
  $('q-opts').className='opts'+(it.sp?' sp':'');
  $('q-opts').innerHTML=it.o.map((o,i)=>`<button class="opt${CUR.ans[it.id]===i?' on':''}" data-i="${i}"><i>${'ABCD'[i]}</i><span>${it.sp?drawShape(it.sp.opts[i],22,'pilihan '+'ABCD'[i]):esc(o)}</span></button>`).join('');
  $('q-opts').querySelectorAll('.opt').forEach(b=>b.onclick=()=>{ CUR.ans[it.id]=+b.dataset.i; persist(); renderQ(); });
  $('q-grid').innerHTML=CUR.items.map((x,i)=>`<button class="${CUR.ans[x.id]!==undefined?'a':''}${i===CUR.idx?' c':''}" data-i="${i}">${i+1}</button>`).join('');
  $('q-grid').querySelectorAll('button').forEach(b=>b.onclick=()=>{CUR.idx=+b.dataset.i;renderQ()});
  $('b-prev').disabled=CUR.idx===0; $('b-next').disabled=CUR.idx===n-1;
}
$('b-prev').onclick=()=>{if(CUR.idx>0){CUR.idx--;renderQ()}};
$('b-next').onclick=()=>{if(CUR.idx<CUR.items.length-1){CUR.idx++;renderQ()}};
$('b-submit').onclick=async()=>{
  const left=CUR.items.length-answered();
  pauseGuard=true;
  const ok=await ask('Kirim '+esc(CUR.label)+'?', left?`Masih ada <b>${left} soal</b> belum dijawab. Setelah dikirim, jawaban tidak bisa diubah.`:'Semua soal sudah dijawab. Setelah dikirim, jawaban tidak bisa diubah.','Kirim');
  pauseGuard=false; if(ok) submit(false);
};
function persist(){
  LS.set('ans_'+ME.no+'_'+CUR.key,CUR.ans);
  clearTimeout(saveTimer); saveTimer=setTimeout(()=>{ if(CUR) api('save',{no:ME.no,part:CUR.key,ans:CUR.ans,n:CUR.items?answered():Object.keys(CUR.ans).length},1); },2500);
}
async function submit(auto,why){
  if(!CUR||CUR.sending) return; CUR.sending=true; clearTimeout(saveTimer); stopGuard();
  busy(true,(why?why+' · ':'')+'Mengirim jawaban...');
  let r; for(let i=0;i<5;i++){ r=await api('submit',{no:ME.no,part:CUR.key,ans:CUR.ans,auto:!!auto}); if(r.ok||!r.net) break; busy(true,'Koneksi terputus, mencoba lagi ('+(i+2)+')...'); }
  busy(false);
  if(!r.ok){ CUR.sending=false; startGuard(); await ask('Gagal mengirim',esc(r.err)+'<br>Jawaban masih tersimpan di perangkat. Coba kirim lagi.','Coba lagi'); return submit(auto,why); }
  LS.del('ans_'+ME.no+'_'+CUR.key); PROG=r.progres||PROG; PROG[CUR.key]={st:'Selesai'};
  const lbl=CUR.label; CUR=null; clock(null); $('pel').classList.add('hide');
  if(document.fullscreenElement) try{document.exitFullscreen()}catch(e){}
  await ask('Terkirim',esc(lbl)+(auto?' terkirim otomatis.':' berhasil dikirim.')+' Lanjutkan ke bagian berikutnya bila sudah dibuka penguji.','OK');
  home();
}

/* ---------- pengawasan ---------- */
let guardOn=false,pauseGuard=false,lastViol=0,blurT=null,fsUsed=false;
function startGuard(){ guardOn=true; fsUsed=!!document.fullscreenElement; showViol(); watermark(true); }
function stopGuard(){ guardOn=false; clearTimeout(blurT); watermark(false); cover(false); }
function watermark(on){
  const w=$('wm'); if(!on){w.classList.add('hide');return}
  const t=('No. '+ME.no+' · '+ME.nama+' · '+new Date().toLocaleDateString('id-ID')).replace(/[<&"]/g,'');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="340" height="190"><text x="10" y="110" transform="rotate(-24 170 95)" font-family="sans-serif" font-size="19" font-weight="700" fill="#d9480f">${t}</text></svg>`;
  w.style.backgroundImage='url("data:image/svg+xml;utf8,'+encodeURIComponent(svg)+'")'; w.classList.remove('hide');
}
function cover(on){ document.querySelector('main').style.filter=on?'blur(14px)':''; }
function showViol(){ if(!CUR) return; $('pel').textContent='Pelanggaran '+CUR.viol+'/'+CUR.maks; $('pel').classList.remove('hide'); $('pel').classList.toggle('w',CUR.viol>0); }
async function violation(jenis){
  if(!guardOn||pauseGuard||!CUR||CUR.sending) return;
  const t=Date.now(); if(t-lastViol<2500) return; lastViol=t;
  CUR.viol++; showViol();
  $('w-msg').textContent=jenis+' terdeteksi dan sudah tercatat di meja penguji.';
  $('w-cnt').textContent='Pelanggaran ke-'+CUR.viol+' dari batas '+CUR.maks+'.';
  const over=CUR.viol>=CUR.maks;
  $('b-warn').textContent=over?'OK':'Saya mengerti, lanjutkan';
  $('warn').classList.remove('hide');
  const r=await api('viol',{no:ME.no,part:CUR.key,jenis});
  if(r.ok&&CUR){ CUR.viol=Math.max(CUR.viol,r.count); showViol(); }
  if(CUR&&CUR.viol>=CUR.maks){ $('w-cnt').textContent='Batas pelanggaran tercapai. Bagian ini dikirim otomatis.'; setTimeout(()=>{$('warn').classList.add('hide');submit(true,'Batas pelanggaran');},2500); }
}
$('b-warn').onclick=async()=>{ $('warn').classList.add('hide'); if(guardOn&&fsUsed) await fullscreen(); };
document.addEventListener('visibilitychange',()=>{ if(document.hidden) violation('Pindah tab / aplikasi'); });
window.addEventListener('blur',()=>{ if(guardOn) cover(true); clearTimeout(blurT); blurT=setTimeout(()=>{ if(!document.hasFocus()&&!document.hidden) violation('Pindah ke jendela lain'); },1500); });
window.addEventListener('focus',()=>{ clearTimeout(blurT); cover(false); });
document.addEventListener('keyup',e=>{ if(e.key==='PrintScreen'&&guardOn){ try{navigator.clipboard.writeText('')}catch(x){} violation('Tangkapan layar (PrintScreen)'); } });
document.addEventListener('keydown',e=>{ if(guardOn&&(e.ctrlKey||e.metaKey)&&/^[cpsu]$/i.test(e.key)) e.preventDefault(); });
document.addEventListener('fullscreenchange',()=>{ if(document.fullscreenElement){fsUsed=true;return} if(fsUsed&&guardOn&&!pauseGuard&&$('warn').classList.contains('hide')) violation('Keluar dari layar penuh'); });
document.addEventListener('contextmenu',e=>{ if(guardOn) e.preventDefault(); });
document.addEventListener('copy',e=>{ if(guardOn) e.preventDefault(); });

/* ---------- Kraepelin ---------- */
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
function digits(seed,lajur,n){ const r=rng(seed),c=[]; for(let i=0;i<lajur;i++){const d=[];for(let j=0;j<n;j++)d.push(1+Math.floor(r()*9));c.push(d)} return c; }
$('k-pad').innerHTML=[1,2,3,4,5,6,7,8,9,0].map(n=>`<button data-n="${n}">${n}</button>`).join('');
let K=null;
function kRender(){
  if(!K||K.col<0||K.col>=K.cols.length){ $('k-col').innerHTML=''; return; }
  const d=K.cols[K.col],p=(K.ans[K.col]||'').length,html=[];
  for(let i=p;i<Math.min(d.length,p+8);i++) html.push(`<div class="${i===p?'a':i===p+1?'b':''}">${d[i]}</div>`);
  $('k-col').innerHTML=html.join('');
}
$('k-pad').addEventListener('pointerdown',e=>{
  const b=e.target.closest('button'); if(!b||!K||K.col<0||K.col>=K.cols.length) return; e.preventDefault();
  const s=K.ans[K.col]||''; if(s.length>=K.cols[K.col].length-1) return;
  K.ans[K.col]=s+b.dataset.n; kRender(); if(K.real) LS.set('ans_'+ME.no+'_kraepelin',K.ans);
});
document.addEventListener('keydown',e=>{ if(K&&/^[0-9]$/.test(e.key)&&!$('s-k').classList.contains('hide')){ const b=$('k-pad').querySelector(`[data-n="${e.key}"]`); b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); } });
function kLoop(start,lajur,detik,onEnd,real){
  clearInterval(K&&K.t);
  K.t=setInterval(()=>{
    const t=(real?now():Date.now())-start;
    if(t<0){ $('k-big').classList.remove('hide'); $('k-big').textContent=Math.ceil(-t/1000); $('k-col').innerHTML=''; $('k-lajur').textContent='Bersiap'; $('k-bar').style.width='0'; K.col=-1; return; }
    $('k-big').classList.add('hide');
    const col=Math.floor(t/(detik*1000));
    if(col>=lajur){ clearInterval(K.t); K.col=lajur; kRender(); onEnd(); return; }
    if(col!==K.col){ K.col=col; kRender(); if(real) persistK(); }
    $('k-lajur').textContent=(col+1)+' / '+lajur; $('k-bar').style.width=((t%(detik*1000))/(detik*10))+'%';
  },100);
}
function persistK(){ if(!CUR) return; CUR.ans=K.ans; LS.set('ans_'+ME.no+'_kraepelin',K.ans); api('save',{no:ME.no,part:'kraepelin',ans:K.ans,n:Object.values(K.ans).join('').length},1); }
$('b-klat').onclick=()=>{
  const seed=Math.floor(Math.random()*1e9); K={cols:digits(seed,2,40),ans:{},col:-1,real:false};
  $('k-mode').textContent='Latihan'; show('s-k');
  kLoop(Date.now()+3000,2,15,()=>{ const d=K.cols;let ok=0,n=0; for(let c=0;c<2;c++){const s=K.ans[c]||'';for(let i=0;i<s.length;i++){n++;if(+s[i]===(d[c][i]+d[c][i+1])%10)ok++}}
    $('k-lat').textContent=`Latihan selesai: ${ok} benar dari ${n} jawaban. Tekan "Mulai tes Kraepelin" bila sudah siap.`; K=null; show('s-kins'); },false);
};
$('b-kgo').onclick=()=>startPart('kraepelin');
function krpRun(){
  const k=CUR.krp; K={cols:digits(CUR.seed,k.lajur,k.digit),ans:Object.assign({},CUR.ans),col:-1,real:true};
  $('k-mode').textContent='Kraepelin'; show('s-k');
  kLoop(CUR.start,k.lajur,k.detik,()=>{ CUR.ans=K.ans; K=null; submit(false,'Waktu habis'); },true);
}

window.addEventListener('beforeunload',e=>{ if(guardOn){ e.preventDefault(); e.returnValue=''; } });
boot();
})();
