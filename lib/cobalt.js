'use strict';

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
    const x = new URL(String(u).trim());
    if (x.protocol !== 'https:' && x.protocol !== 'http:') return null;
    return x.origin;
  } catch { return null; }
}

async function fetchJSON(url, opts = {}, timeout = 8000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeout);
  try {
    const r = await fetch(url, { ...opts, signal: c.signal });
    const text = await r.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    return { ok: r.ok, status: r.status, data };
  } finally { clearTimeout(t); }
}

async function liveList() {
  if (Date.now() - listCache.ts < 10 * 60 * 1000 && listCache.urls.length) return listCache.urls;
  try {
    const { data } = await fetchJSON(LIST_URL, { headers: { accept: 'application/json' } }, 5000);
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.instances) ? data.instances : []);
    const urls = [];
    for (const it of arr) {
      const api = typeof it === 'string' ? it : (it && (it.api || it.api_url || it.url)) || '';
      const u = norm(api);
      if (!u) continue;
      if (it && typeof it === 'object' && (it.auth === true || it.turnstile === true)) continue;
      urls.push(u);
    }
    if (urls.length) listCache = { ts: Date.now(), urls: urls.slice(0, 12) };
  } catch {}
  return listCache.urls;
}

async function candidates(custom) {
  const live = await liveList();
  const seen = new Set();
  const out = [];
  const push = u => { const n = norm(u); if (n && !seen.has(n)) { seen.add(n); out.push(n); } };
  if (custom) push(custom);
  live.forEach(push);
  FALLBACK.forEach(push);
  const now = Date.now();
  const score = u => {
    const h = health.get(u);
    if (!h) return 1;
    if (h.ok) return 0;
    return now - h.ts < COOLDOWN ? 2 : 1;
  };
  return out.sort((a, b) => score(a) - score(b));
}

async function probe(url) {
  try {
    const { data } = await fetchJSON(url + '/', { headers: { accept: 'application/json' } }, 4500);
    if (data && data.cobalt && data.cobalt.version) {
      const info = {
        ok: true, ts: Date.now(),
        version: data.cobalt.version,
        services: (data.cobalt.services || []).length,
        auth: !!data.cobalt.turnstileSitekey
      };
      health.set(url, info);
      return { url, ...info };
    }
  } catch {}
  health.set(url, { ok: false, ts: Date.now() });
  return { url, ok: false };
}

module.exports = { candidates, probe, fetchJSON, health, norm };
