'use strict';
/* ================= D.Tools frontend ================= */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* migrasi preferensi dari nama lama (DL8) agar tema/riwayat/server tidak hilang */
(function migrate() {
  try {
    const map = { 'dl8-theme': 'dtools-theme', 'dl8-hist': 'dtools-hist', 'dl8-server': 'dtools-server', 'dl8-custom': 'dtools-custom' };
    for (const [o, n] of Object.entries(map)) {
      const v = localStorage.getItem(o);
      if (v !== null) {
        if (localStorage.getItem(n) === null) localStorage.setItem(n, v);
        localStorage.removeItem(o);
      }
    }
  } catch {}
})();

const PLATFORMS = [
  { id: 'youtube', name: 'YouTube', mono: 'YT', color: '#ff4e45', re: /(^|\.)(youtube\.com|youtu\.be)$/i, tags: 'V·A', host: 'youtube.com / youtu.be' },
  { id: 'twitter', name: 'X / Twitter', mono: 'X', color: '#9aa0a6', re: /(^|\.)(twitter\.com|x\.com)$/i, tags: 'V·A', host: 'x.com' },
  { id: 'instagram', name: 'Instagram', mono: 'IG', color: '#ff4f8b', re: /(^|\.)(instagram\.com)$/i, tags: 'V·A·F', host: 'instagram.com' },
  { id: 'tiktok', name: 'TikTok', mono: 'TT', color: '#4de8e0', re: /(^|\.)(tiktok\.com)$/i, tags: 'V·A', host: 'tiktok.com' },
  { id: 'facebook', name: 'Facebook', mono: 'FB', color: '#4f8bff', re: /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/i, tags: 'V', host: 'facebook.com' },
  { id: 'reddit', name: 'Reddit', mono: 'RD', color: '#ff7a45', re: /(^|\.)(reddit\.com|redd\.it)$/i, tags: 'V·A', host: 'reddit.com' },
  { id: 'soundcloud', name: 'SoundCloud', mono: 'SC', color: '#ff8a3d', re: /(^|\.)(soundcloud\.com)$/i, tags: 'A', host: 'soundcloud.com' },
  { id: 'vimeo', name: 'Vimeo', mono: 'VM', color: '#4dd0ff', re: /(^|\.)(vimeo\.com)$/i, tags: 'V·A', host: 'vimeo.com' },
  { id: 'pinterest', name: 'Pinterest', mono: 'PN', color: '#ff5c7a', re: /(^|\.)(pinterest\.[a-z]{2,3}(?:\.[a-z]{2})?|pin\.it)$/i, tags: 'V·F', host: 'pinterest.com' },
  { id: 'snapchat', name: 'Snapchat', mono: 'SN', color: '#ffd84d', re: /(^|\.)(snapchat\.com)$/i, tags: 'V', host: 'snapchat.com' },
  { id: 'tumblr', name: 'Tumblr', mono: 'TB', color: '#7a8cff', re: /(^|\.)(tumblr\.com)$/i, tags: 'V·A', host: 'tumblr.com' },
  { id: 'twitch', name: 'Twitch Clips', mono: 'TW', color: '#a970ff', re: /(^|\.)(twitch\.tv)$/i, tags: 'V', host: 'clips.twitch.tv' },
  { id: 'bilibili', name: 'Bilibili', mono: 'BL', color: '#5cc8ff', re: /(^|\.)(bilibili\.com|b23\.tv)$/i, tags: 'V·A', host: 'bilibili.com' },
  { id: 'bluesky', name: 'Bluesky', mono: 'BS', color: '#57a8ff', re: /(^|\.)(bsky\.app)$/i, tags: 'V', host: 'bsky.app' },
  { id: 'dailymotion', name: 'Dailymotion', mono: 'DM', color: '#4d7bff', re: /(^|\.)(dailymotion\.com|dai\.ly)$/i, tags: 'V·A', host: 'dailymotion.com' },
  { id: 'vk', name: 'VK', mono: 'VK', color: '#5a8dee', re: /(^|\.)(vk\.com|vkvideo\.ru)$/i, tags: 'V', host: 'vk.com' },
  { id: 'ok', name: 'OK.ru', mono: 'OK', color: '#ff9a3d', re: /(^|\.)(ok\.ru)$/i, tags: 'V', host: 'ok.ru' },
  { id: 'loom', name: 'Loom', mono: 'LM', color: '#7a5cff', re: /(^|\.)(loom\.com)$/i, tags: 'V', host: 'loom.com' },
  { id: 'newgrounds', name: 'Newgrounds', mono: 'NG', color: '#ffb03d', re: /(^|\.)(newgrounds\.com)$/i, tags: 'V·A', host: 'newgrounds.com' },
  { id: 'streamable', name: 'Streamable', mono: 'ST', color: '#4dc3ff', re: /(^|\.)(streamable\.com)$/i, tags: 'V', host: 'streamable.com' },
  { id: 'rutube', name: 'Rutube', mono: 'RT', color: '#b08cff', re: /(^|\.)(rutube\.ru)$/i, tags: 'V·A', host: 'rutube.ru' }
];
const SAMPLES = ['https://www.youtube.com/watch?v=aqz-KE-bpKQ', 'https://vimeo.com/76979871'];
const LS = { theme: 'dtools-theme', hist: 'dtools-hist', srv: 'dtools-server', custom: 'dtools-custom' };

/* localStorage bisa diblokir (mode privat) — jangan sampai situs mati */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};

const state = {
  mode: 'auto', busy: false, sampleIdx: 0, timer: null, t0: 0,
  server: store.get(LS.srv) || 'auto',
  custom: store.get(LS.custom) || '',
  lastResult: null
};

/* ---------- theme ---------- */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  $('#metaTheme').content = t === 'dark' ? '#0a0a0a' : '#f3f1ea';
  store.set(LS.theme, t);
}
applyTheme(store.get(LS.theme) || 'dark');
$('#themeBtn').addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

/* ---------- menu ---------- */
const menu = $('#menu'), menuBtn = $('#menuBtn');
function setMenu(open) {
  menu.classList.toggle('open', open);
  menu.setAttribute('aria-hidden', String(!open));
  menuBtn.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
}
menuBtn.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
$$('.menu-link').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') { setMenu(false); closeModal(); } });

/* ---------- header ---------- */
const hdr = $('#hdr');
addEventListener('scroll', () => hdr.classList.toggle('scrolled', scrollY > 8), { passive: true });

/* hero parallax */
const art = $('#heroArt');
if (matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  let raf = null;
  $('.hero').addEventListener('pointermove', e => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      const r = $('.hero').getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      art.style.transform = `translate(${x * 14}px,${y * 10}px)`;
      raf = null;
    });
  });
}

/* ---------- ticker & sources ---------- */
const tickHTML = PLATFORMS.map(p => `<span><b>${esc(p.name.toUpperCase())}</b> ✦</span>`).join('');
$('#ticker').innerHTML = tickHTML + tickHTML;
$('#srcGrid').innerHTML = PLATFORMS.map(p => `
  <div class="src" title="${esc(p.host)}">
    <span class="pmono">${esc(p.mono)}<span class="pdot" style="background:${p.color}"></span></span>
    <span class="src-name">${esc(p.name)}</span>
    <span class="src-tags">${esc(p.tags)}</span>
  </div>`).join('');

/* ---------- detection ---------- */
const urlInput = $('#urlInput'), detect = $('#detect'), clearBtn = $('#clearBtn');
function detectPlatform(v) {
  let u; try { u = new URL(v); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  return PLATFORMS.find(p => p.re.test(u.hostname)) || { id: 'generic', name: u.hostname, mono: '??', color: 'var(--muted)', tags: '' };
}
function renderDetect() {
  const v = urlInput.value.trim();
  clearBtn.hidden = !v;
  if (!v) { detect.innerHTML = '<span class="detect-hint">Tempel tautan untuk mendeteksi platform.</span>'; return; }
  const p = detectPlatform(v);
  detect.innerHTML = p
    ? `<span class="pchip"><span class="pmono">${esc(p.mono)}<span class="pdot" style="background:${p.color}"></span></span>${esc(p.name)} terdeteksi</span>`
    : '<span class="detect-hint">URL belum valid — pastikan diawali https://</span>';
}
urlInput.addEventListener('input', renderDetect);
urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
clearBtn.addEventListener('click', () => { urlInput.value = ''; renderDetect(); urlInput.focus(); });
$('#pasteBtn').addEventListener('click', async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) { urlInput.value = t.trim(); renderDetect(); toast('TAUTAN DITEMPEL'); }
    else toast('CLIPBOARD KOSONG');
  } catch { urlInput.focus(); toast('IZINKAN AKSES CLIPBOARD, ATAU TEMPEL MANUAL'); }
});
$('#sampleBtn').addEventListener('click', () => {
  urlInput.value = SAMPLES[state.sampleIdx++ % SAMPLES.length];
  renderDetect(); toast('CONTOH DIMUAT — TEKAN DOWNLOAD');
});

/* ---------- modes & options ---------- */
$$('.mode').forEach(b => b.addEventListener('click', () => {
  $$('.mode').forEach(x => { x.classList.remove('active'); x.setAttribute('aria-selected', 'false'); });
  b.classList.add('active'); b.setAttribute('aria-selected', 'true');
  state.mode = b.dataset.mode;
  const audio = state.mode === 'audio';
  $('#optQuality').hidden = audio;
  $('#optBitrate').hidden = !audio;
  $('#optCodec').hidden = audio || state.mode === 'mute';
}));
$('#meta').addEventListener('change', e => { $('#metaTxt').textContent = e.target.checked ? 'SERTAKAN' : 'TANPA'; });

/* ---------- server panel ---------- */
const srvPanel = $('#srvPanel'), srvChip = $('#srvChip');
function hostOf(u) {
  if (u === 'own') return 'server sendiri';
  try { return new URL(u).hostname; } catch { return '—'; }
}
function srvLabel() {
  const names = { auto: 'AUTO', custom: 'KUSTOM', own: 'SENDIRI' };
  $('#srvLabel').textContent = 'SERVER: ' + (names[state.server] || hostOf(state.server).replace(/^api[.-]?/, '').slice(0, 18).toUpperCase());
}
srvLabel();
$('#customUrl').value = state.custom;
srvChip.addEventListener('click', () => {
  const open = srvPanel.hidden;
  srvPanel.hidden = !open;
  srvChip.setAttribute('aria-expanded', String(open));
  if (open) loadServers();
});
$('#srvRefresh').addEventListener('click', () => loadServers(true));
$('#customSave').addEventListener('click', () => {
  const v = $('#customUrl').value.trim();
  if (!v) { toast('MASUKKAN URL SERVER'); return; }
  try { if (new URL(v).protocol !== 'https:') throw 0; } catch { toast('URL SERVER HARUS DIAWALI https://'); return; }
  state.custom = v; store.set(LS.custom, v);
  state.server = 'custom'; store.set(LS.srv, 'custom');
  srvLabel(); toast('SERVER KUSTOM DIPAKAI'); loadServers(true);
});
async function loadServers(force) {
  const list = $('#srvList');
  list.innerHTML = '<p class="muted sm">Memeriksa server…</p>';
  $('#srvDot').className = 'dot';
  try {
    const q = state.custom ? '?custom=' + encodeURIComponent(state.custom) : '';
    const r = await fetch('/api/instances' + (force ? q + (q ? '&' : '?') + 't=' + Date.now() : q));
    if (!r.ok) throw new Error('http ' + r.status);
    const data = await r.json();
    const usable = i => i.ok && !i.auth;
    let customOrigin = '';
    try { customOrigin = new URL(state.custom).origin; } catch {}
    const rows = [{ url: 'auto', ok: true }];
    if (customOrigin) rows.push({ url: 'custom', ok: data.instances.some(i => i.url === customOrigin && usable(i)) });
    data.instances.filter(i => i.url !== customOrigin).forEach(i => rows.push(i));
    const online = data.instances.filter(usable).length;
    $('#srvDot').className = 'dot ' + (online ? 'ok' : 'err');
    list.innerHTML = (online ? '' : '<p class="muted sm">Tidak ada server yang bisa dipakai saat ini. Pasang server sendiri (lihat bagian Tentang).</p>') + rows.map(i => {
      const name = i.url === 'auto' ? 'Auto, coba berurutan' : i.url === 'custom' ? 'Kustom: ' + hostOf(state.custom) : hostOf(i.url);
      const meta = i.url === 'auto' ? `${online} AKTIF` : i.url === 'custom' ? (i.ok ? 'AKTIF' : 'OFFLINE')
        : !i.ok ? 'OFFLINE' : i.auth ? 'TERKUNCI' : `v${esc(i.version)} · ${esc(i.services)} LAYANAN`;
      const dot = i.url === 'auto' ? (online ? 'ok' : 'err') : usable(i) ? 'ok' : i.auth ? 'lock' : 'err';
      return `<label class="srv-row ${state.server === i.url ? 'active' : ''}">
        <input type="radio" name="srv" value="${esc(i.url)}" ${state.server === i.url ? 'checked' : ''}>
        <span class="dot ${dot}"></span>
        <span class="srv-host">${esc(name)}</span><span class="srv-meta">${meta}</span>
      </label>`;
    }).join('');
    list.querySelectorAll('input').forEach(inp => inp.addEventListener('change', () => {
      state.server = inp.value; store.set(LS.srv, state.server);
      list.querySelectorAll('.srv-row').forEach(r => r.classList.remove('active'));
      inp.closest('.srv-row').classList.add('active');
      srvLabel(); toast('SERVER DIPERBARUI');
    }));
  } catch {
    $('#srvDot').className = 'dot err';
    list.innerHTML = '<p class="muted sm">Gagal memuat status server. Cek internet, lalu tekan tombol muat ulang.</p>';
  }
}

/* ---------- submit / process ---------- */
const loader = $('#loader'), result = $('#result'), errbox = $('#errbox'), goBtn = $('#goBtn');
const STAGES = ['MENGHUBUNGI SERVER…', 'MEMPROSES MEDIA…', 'MENYIAPKAN FILE…', 'MASIH DICOBA…', 'SERVER SEDANG BANGUN…'];
function setBusy(on) {
  state.busy = on;
  goBtn.disabled = on;
  loader.hidden = !on;
  if (on) {
    result.hidden = true; errbox.hidden = true;
    state.t0 = performance.now();
    state.timer = setInterval(() => {
      const s = (performance.now() - state.t0) / 1000;
      $('#elapsed').textContent = s.toFixed(1) + 's';
      $('#stageTxt').textContent = STAGES[Math.min(STAGES.length - 1, Math.floor(s / 6))];
    }, 100);
    $('#statusLine').textContent = '';
  } else {
    clearInterval(state.timer); state.timer = null;
  }
}
function currentInstance() {
  if (state.server === 'custom') return state.custom || null;
  if (state.server !== 'auto') return state.server;
  return null;
}
async function submit() {
  if (state.busy) return;
  const url = urlInput.value.trim();
  const p = detectPlatform(url);
  if (!p) { toast('TEMPEL TAUTAN YANG VALID DULU'); urlInput.focus(); return; }
  setBusy(true);
  $('#backendNote').hidden = true;
  const mode = state.mode;
  const fmt = fmtLabel();
  const payload = {
    url,
    downloadMode: state.mode,
    videoQuality: $('#quality').value,
    audioBitrate: $('#bitrate').value,
    youtubeVideoCodec: $('#codec').value,
    filenameStyle: $('#fnstyle').value,
    disableMetadata: !$('#meta').checked,
    tiktokFullAudio: $('#ttAudio').checked,
    youtubeBetterAudio: $('#ytBetter').checked,
    instance: currentInstance()
  };
  let data;
  try {
    const r = await fetch('/api/process', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload)
    });
    if (r.status === 404 || r.status === 405) { $('#backendNote').hidden = false; throw { code: 'backend.missing' }; }
    data = await r.json();
    if (r.status === 429) data = { status: 'error', error: { code: 'api.rate_exceeded' } };
  } catch (e) {
    setBusy(false);
    if (e && e.code === 'backend.missing') { showError({ code: 'backend.missing' }, []); return; }
    $('#backendNote').hidden = false;
    showError({ code: 'api.unreachable' }, []);
    return;
  }
  setBusy(false);
  if (data.status === 'tunnel' || data.status === 'redirect') {
    state.lastResult = { ...data, src: url, platform: p, mode, fmt };
    renderResult(state.lastResult);
    pushHistory(state.lastResult);
    triggerDownload(data.url, data.filename, data.status === 'redirect');
    $('#statusLine').textContent = 'FILE SIAP — KETUK SIMPAN JIKA TIDAK OTOMATIS.';
    toast('FILE SIAP DISIMPAN');
  } else if (data.status === 'picker') {
    renderPicker(data, p, url);
    pushHistory({ src: url, platform: p, mode, filename: 'Post multi-media (' + data.picker.length + ' item)', instance: data.instance });
    toast(data.picker.length + ' ITEM DITEMUKAN — PILIH YANG MAU DISIMPAN');
  } else {
    showError(data.error || { code: 'api.generic' }, data.tried || [], data.hasOwn);
  }
}
goBtn.addEventListener('click', submit);

function triggerDownload(url, filename, redirect) {
  if (!/^https?:\/\//i.test(url)) { toast('LINK FILE TIDAK VALID'); return; }
  const a = document.createElement('a');
  a.href = url;
  if (filename) a.download = filename;
  if (redirect) { a.target = '_blank'; a.rel = 'noopener'; }
  document.body.appendChild(a); a.click(); a.remove();
}
function ytThumb(url) {
  const m = String(url).match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` : null;
}
function specRow(k, v) { return `<div class="spec"><b>${esc(k)}</b><span>${esc(v)}</span></div>`; }
function modeLabel(m) { return m === 'audio' ? 'MP3 AUDIO' : m === 'mute' ? 'MP4 BISU' : 'MP4 VIDEO'; }
function fmtLabel() {
  if (state.mode === 'audio') return $('#bitrate').value + ' kbps · MP3';
  const q = $('#quality').value;
  return (q === 'max' ? 'Maksimum' : q + 'p') + ' · ' + $('#codec').value.toUpperCase();
}
function renderResult(d) {
  const thumb = d.platform.id === 'youtube' ? ytThumb(d.src) : null;
  const host = d.instance ? hostOf(d.instance) : '—';
  result.innerHTML = `
    <div class="res-grid">
      <div class="res-thumb">
        ${thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
        <div class="res-ph"><span class="pmono">${esc(d.platform.mono)}<span class="pdot" style="background:${d.platform.color}"></span></span><span>READY</span></div>
      </div>
      <div class="res-info">
        <span class="res-ok"><svg width="15" height="15"><use href="#i-check"/></svg> SIAP DISIMPAN</span>
        <div class="res-title">${esc(d.filename || 'media-file')}</div>
        ${specRow('SUMBER', d.platform.name)}
        ${specRow('TIPE', modeLabel(d.mode))}
        ${specRow('FORMAT', d.fmt)}
        ${specRow('SERVER', host)}
        <div class="res-actions">
          <button class="btn btn-solid" id="saveBtn">SIMPAN FILE <span class="arr">↗</span></button>
          <button class="btn btn-sm" id="copyBtn"><svg width="13" height="13"><use href="#i-copy"/></svg> SALIN LINK</button>
          ${navigator.share ? '<button class="btn btn-sm" id="shareBtn"><svg width="13" height="13"><use href="#i-share"/></svg> BAGIKAN</button>' : ''}
          <a class="btn btn-sm" href="${esc(d.src)}" target="_blank" rel="noopener"><svg width="13" height="13"><use href="#i-ext"/></svg> SUMBER</a>
        </div>
      </div>
    </div>`;
  result.hidden = false;
  $('#saveBtn').addEventListener('click', () => triggerDownload(d.url, d.filename, d.status === 'redirect'));
  $('#copyBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(d.url); toast('LINK FILE DISALIN'); } catch { toast('GAGAL MENYALIN'); }
  });
  const sh = $('#shareBtn');
  if (sh) sh.addEventListener('click', () => navigator.share({ title: d.filename || 'D.Tools', url: d.src }).catch(() => {}));
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function renderPicker(d, p, src) {
  const items = d.picker.map((it, i) => `
    <div class="pick-item">
      <div class="pick-thumb">
        <span class="pick-type">${esc((it.type || 'file').toUpperCase())}</span>
        ${it.thumb ? `<img src="${esc(it.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="pmono">${esc(p.mono)}</span>`}
      </div>
      <button class="btn btn-sm" data-pick="${i}">SIMPAN ↗</button>
    </div>`).join('');
  result.innerHTML = `
    <div class="res-info" style="padding-bottom:0">
      <span class="res-ok"><svg width="15" height="15"><use href="#i-image"/></svg> POST MULTI-MEDIA — ${d.picker.length} ITEM</span>
      <div class="res-title">${esc(p.name)} · pilih item yang mau disimpan</div>
    </div>
    <div class="pick-grid">${items}</div>
    ${d.audio ? `<div class="pick-audio"><span class="sm"><b>AUDIO LATAR</b> tersedia</span><button class="btn btn-sm" id="pickAudio">SIMPAN AUDIO ↗</button></div>` : ''}`;
  result.hidden = false;
  result.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
    const it = d.picker[+b.dataset.pick];
    triggerDownload(it.url, it.filename || null, true);
  }));
  const pa = $('#pickAudio');
  if (pa) pa.addEventListener('click', () => triggerDownload(d.audio, d.audioFilename || null, true));
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---------- errors ---------- */
const ERR_MAP = [
  [/^backend\.missing/, 'Backend tidak terdeteksi. Deploy project ini ke Vercel agar fungsi download aktif (lihat README).'],
  [/^api\.link\.invalid/, 'Tautan tidak valid. Pastikan URL lengkap dan diawali https://'],
  [/unsupported/, 'Layanan ini tidak didukung oleh server aktif. Coba server lain lewat chip SERVER.'],
  [/unavailable|not_found|content\.(video|post)\.(unavailable|missing)/, 'Konten tidak tersedia — mungkin privat, dihapus, atau dibatasi wilayah.'],
  [/age|login|youtube\.(token|decipher|login)/, 'Platform memblokir server ini (bot check / butuh login). Coba lagi, ganti server, atau coba mode lain.'],
  [/rate/, 'Terlalu banyak permintaan. Tunggu sekitar satu menit, lalu coba lagi.'],
  [/^api\.own\.sleeping/, 'Server sendiri sedang bangun (bisa sampai 1 menit). Tekan COBA LAGI.'],
  [/^api\.server\.invalid/, 'Server kustom ditolak. Gunakan alamat https:// publik.'],
  [/auth/, 'Server yang dicoba terkunci (butuh autentikasi).'],
  [/fetch|unreachable|timeout|capacity/, 'Server download tidak merespons. Coba lagi atau pilih server lain.'],
  [/content\.too_long|too_long/, 'Video terlalu panjang untuk server ini.'],
  [/local_processing/, 'Server ini tidak bisa menggabungkan file. Pilih server lain.']
];
function errText(code) {
  const hit = ERR_MAP.find(([re]) => re.test(code));
  return hit ? hit[1] : 'Gagal memproses tautan ini. Coba lagi atau ganti server.';
}
function showError(err, tried, hasOwn) {
  const code = String(err.code || 'api.generic');
  const noServer = hasOwn === false && /auth|fetch|unreachable|timeout/.test(code);
  errbox.innerHTML = `
    <h3><svg width="16" height="16"><use href="#i-alert"/></svg> GAGAL</h3>
    <p>${esc(errText(code))}</p>
    ${noServer ? '<p>Server publik gratis sering mati atau terkunci. Supaya stabil, pasang server cobalt sendiri. <a href="#about">Lihat caranya</a>.</p>' : ''}
    <p class="err-code">KODE: ${esc(code)}${tried.length ? ' · ' + tried.length + ' SERVER DICOBA' : ''}</p>
    <div class="err-actions">
      <button class="btn btn-sm" id="retryBtn">COBA LAGI</button>
      <button class="btn btn-sm" id="pickSrvBtn">PILIH SERVER</button>
    </div>`;
  errbox.hidden = false;
  $('#retryBtn').addEventListener('click', submit);
  $('#pickSrvBtn').addEventListener('click', () => {
    if (srvPanel.hidden) srvChip.click();
    srvPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  errbox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---------- history (hanya di browser ini) ---------- */
function readHist() {
  try {
    const a = JSON.parse(store.get(LS.hist) || '[]');
    return Array.isArray(a) ? a.filter(x => x && typeof x.src === 'string') : [];
  } catch { return []; }
}
function renderHistory() {
  const items = readHist();
  $('#histEmpty').hidden = items.length > 0;
  $('#histClear').hidden = !items.length;
  $('#histList').innerHTML = items.map((h, i) => `
    <div class="hist-item">
      <span class="pmono">${esc(h.mono || '??')}</span>
      <div class="hist-info">
        <div class="hist-name">${esc(h.name || h.src)}</div>
        <div class="hist-meta"><span>${esc(h.platform || '')}</span><span>${esc(modeLabel(h.mode))}</span><span>${esc(new Date(h.ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }))}</span></div>
      </div>
      <div class="hist-actions">
        <button class="icon-btn" data-again="${i}" aria-label="Pakai tautan ini lagi"><svg width="15" height="15"><use href="#i-refresh"/></svg></button>
        <button class="icon-btn" data-del="${i}" aria-label="Hapus dari riwayat"><svg width="15" height="15"><use href="#i-trash"/></svg></button>
      </div>
    </div>`).join('');
}
function pushHistory(d) {
  const item = { src: d.src, name: d.filename, platform: d.platform.name, mono: d.platform.mono, mode: d.mode, ts: Date.now() };
  const items = [item, ...readHist().filter(x => !(x.src === item.src && x.mode === item.mode))].slice(0, 20);
  store.set(LS.hist, JSON.stringify(items));
  renderHistory();
}
$('#histList').addEventListener('click', e => {
  const again = e.target.closest('[data-again]'), del = e.target.closest('[data-del]');
  const items = readHist();
  if (again) {
    const h = items[+again.dataset.again];
    if (!h) return;
    urlInput.value = h.src; renderDetect();
    $('#tool').scrollIntoView({ behavior: 'smooth' });
  } else if (del) {
    items.splice(+del.dataset.del, 1);
    store.set(LS.hist, JSON.stringify(items)); renderHistory();
  }
});
$('#histClear').addEventListener('click', () => { store.set(LS.hist, '[]'); renderHistory(); toast('RIWAYAT DIHAPUS'); });

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- modal syarat ---------- */
const modal = $('#terms');
function closeModal() { if (modal.open) modal.close(); }
$('#termsBtn').addEventListener('click', () => modal.showModal());
$('#termsClose').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

renderHistory();
