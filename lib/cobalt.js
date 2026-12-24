'use strict';
const dns = require('dns').promises;
const net = require('net');

/* Instance publik cadangan. Bisa mati atau terkunci kapan saja.
   Cara paling andal: pasang instance sendiri dan isi COBALT_API_URL (lihat README). */
const FALLBACK = [
  'https://cobalt-api.kwiatekmiki.com',
  'https://cobalt-backend.canine.tools',
  'https://cobalt-api.ayo.tf',
  'https://api.cobalt.kittycat.boo',
  'https://cobalt-api.hyper.lol',
  'https://cobalt.api.timelessnesses.me',
  'https://cobalt.x47base.com',
  'https://api-cobalt.krnl.vip'
];
const LIST_URL = 'https://instances.cobalt.best/api/instances.json';
const COOLDOWN = 5 * 60 * 1000;

let listCache = { ts: 0, urls: [] };
const health = new Map();

function norm(u) {
  try {
    let s = String(u).trim();
    if (!s) return null;
    if (!s.includes('://')) s = 'https://' + s;
    const x = new URL(s);
    if (x.protocol !== 'https:' || x.username || x.password || !x.hostname.includes('.')) return null;
    return x.origin;
  } catch { return null; }
}

/* instance milik sendiri, diatur lewat Environment Variables di Vercel */
function ownInstance() {
  const url = norm(process.env.COBALT_API_URL || '');
  return url ? { url, key: process.env.COBALT_API_KEY || '' } : null;
}

/* cegah server dipakai untuk mengakses jaringan internal (SSRF) */
const blocked = new net.BlockList();
[['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]
  .forEach(([a, p]) => blocked.addSubnet(a, p, 'ipv4'));
/* IPv6: hanya alamat global unicast (2000::/3) yang diterima */
const globalV6 = new net.BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');

async function safeCustom(input) {
  const url = norm(input);
  if (!url || !/^https:\/\//i.test(String(input).trim())) return null;
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
  try {
    const found = net.isIP(host) ? [{ address: host, family: net.isIP(host) }] : await dns.lookup(host, { all: true });
    const ok = found.length && found.every(a => a.family === 4
      ? !blocked.check(a.address, 'ipv4')
      : globalV6.check(a.address, 'ipv6'));
    return ok ? url : null;
  } catch { return null; }
}

function authHeaders(url) {
  const own = ownInstance();
  return own && own.key && own.url === url ? { authorization: 'Api-Key ' + own.key } : {};
}

async function fetchJSON(url, opts = {}, timeout = 8000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeout);
  try {
    const r = await fetch(url, { redirect: 'error', ...opts, signal: c.signal });
    const text = await r.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    return { ok: r.ok, status: r.status, data };
  } finally { clearTimeout(t); }
}

async function liveList() {
  if (Date.now() - listCache.ts < 10 * 60 * 1000) return listCache.urls;
  let urls = listCache.urls;
  try {
    const { data } = await fetchJSON(LIST_URL, {
      redirect: 'follow',
      headers: { accept: 'application/json', 'user-agent': 'D.Tools (+https://github.com/R1dzzz/D.Tools)' }
    }, 4000);
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.instances) ? data.instances : []);
    const found = [];
    for (const it of arr) {
      const obj = it && typeof it === 'object' ? it : null;
      if (obj && (obj.auth === true || obj.turnstile === true || obj.online === false)) continue;
      let api = obj ? (obj.api || obj.api_url || obj.url || '') : String(it || '');
      if (api && !api.includes('://') && obj && obj.protocol) api = obj.protocol + '://' + api;
      const u = norm(api);
      if (u) found.push(u);
    }
    if (found.length) urls = found.slice(0, 12);
  } catch {}
  /* hasil gagal juga di-cache supaya tidak memperlambat setiap request */
  listCache = { ts: Date.now(), urls };
  return urls;
}

/* urutan: pilihan user → instance sendiri → yang sehat → yang belum dicek → yang baru gagal */
async function candidates(preferred) {
  const live = await liveList();
  const seen = new Set();
  const first = [];
  const rest = [];
  const push = (to, u) => { const n = norm(u); if (n && !seen.has(n)) { seen.add(n); to.push(n); } };
  const own = ownInstance();
  if (preferred) push(first, preferred);
  if (own) push(first, own.url);
  live.forEach(u => push(rest, u));
  FALLBACK.forEach(u => push(rest, u));
  const now = Date.now();
  const score = u => {
    const h = health.get(u);
    if (!h) return 1;
    if (h.ok) return 0;
    return now - h.ts < COOLDOWN ? 2 : 1;
  };
  return first.concat(rest.sort((a, b) => score(a) - score(b)));
}

async function probe(url, timeout = 4500) {
  try {
    const { data } = await fetchJSON(url + '/', { headers: { accept: 'application/json', ...authHeaders(url) } }, timeout);
    if (data && data.cobalt && data.cobalt.version) {
      /* instance ber-turnstile tidak bisa dipakai tanpa API key */
      const auth = !!data.cobalt.turnstileSitekey && !authHeaders(url).authorization;
      const info = {
        ok: true,
        version: data.cobalt.version,
        services: (data.cobalt.services || []).length,
        auth
      };
      health.set(url, { ok: !auth, ts: Date.now() });
      return { url, ...info };
    }
  } catch {}
  health.set(url, { ok: false, ts: Date.now() });
  return { url, ok: false };
}

module.exports = { candidates, probe, fetchJSON, health, norm, safeCustom, ownInstance, authHeaders };
