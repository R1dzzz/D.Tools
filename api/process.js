'use strict';
const { candidates, fetchJSON, health, safeCustom, ownInstance, authHeaders } = require('../lib/cobalt');

const MODE = ['auto', 'audio', 'mute'];
const QUAL = ['max', '4320', '2160', '1440', '1080', '720', '480', '360', '240', '144'];
const BR = ['320', '256', '128', '96', '64'];
const CODEC = ['h264', 'vp9', 'av1'];
const CONT = ['auto', 'mp4', 'webm', 'mkv'];
const FN = ['classic', 'pretty', 'basic', 'nerdy'];

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const a = (hits.get(ip) || []).filter(t => now - t < 60000);
  a.push(now);
  hits.set(ip, a);
  if (hits.size > 500) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60000) hits.delete(k);
  return a.length > 30;
}
const pick = (v, list, d) => list.includes(String(v)) ? String(v) : d;
const isWeb = u => typeof u === 'string' && /^https?:\/\//i.test(u);

/* error yang layak dicoba lagi di server lain */
const RETRY = /^api\.(auth|rate|capacity|generic|unreachable|timeout|fetch|youtube\.(login|token|decipher))/;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ status: 'error', error: { code: 'method.not_allowed' } });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
  if (limited(ip)) return res.status(429).json({ status: 'error', error: { code: 'api.rate_exceeded' } });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};

  let url;
  try { url = new URL(String(b.url || '')); } catch { return res.status(400).json({ status: 'error', error: { code: 'api.link.invalid' } }); }
  if (!/^https?:$/.test(url.protocol) || url.href.length > 2048) {
    return res.status(400).json({ status: 'error', error: { code: 'api.link.invalid' } });
  }

  const payload = {
    url: url.href,
    downloadMode: pick(b.downloadMode, MODE, 'auto'),
    audioFormat: 'mp3',
    audioBitrate: pick(b.audioBitrate, BR, '320'),
    videoQuality: pick(b.videoQuality, QUAL, '1080'),
    youtubeVideoCodec: pick(b.youtubeVideoCodec, CODEC, 'h264'),
    youtubeVideoContainer: pick(b.youtubeVideoContainer, CONT, 'auto'),
    filenameStyle: pick(b.filenameStyle, FN, 'pretty'),
    disableMetadata: b.disableMetadata === true,
    tiktokFullAudio: b.tiktokFullAudio === true,
    youtubeBetterAudio: b.youtubeBetterAudio === true
  };

  const own = ownInstance();
  let chosen = null;
  if (b.instance === 'own') chosen = own && own.url;
  else if (typeof b.instance === 'string' && b.instance) {
    chosen = await safeCustom(b.instance);
    if (!chosen) return res.status(400).json({ status: 'error', error: { code: 'api.server.invalid' } });
  }

  const list = await candidates(chosen);
  const label = inst => own && inst === own.url ? 'own' : inst;
  const tried = [];
  const deadline = Date.now() + 52000;
  let lastErr = { code: 'api.unreachable' };

  for (const inst of list.slice(0, 7)) {
    const remain = deadline - Date.now();
    if (remain < 3000) break;
    /* instance sendiri di hosting gratis bisa butuh ±1 menit untuk bangun */
    const isOwn = own && inst === own.url;
    const timeout = Math.min(isOwn ? 40000 : 9000, remain);
    tried.push(label(inst));

    let r;
    try {
      r = await fetchJSON(inst + '/', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', ...authHeaders(inst) },
        body: JSON.stringify(payload)
      }, timeout);
    } catch {
      health.set(inst, { ok: false, ts: Date.now() });
      lastErr = { code: isOwn ? 'api.own.sleeping' : 'api.fetch.fail' };
      continue;
    }

    const d = r.data;
    if (!d) { health.set(inst, { ok: false, ts: Date.now() }); lastErr = { code: 'api.fetch.fail' }; continue; }

    if (((d.status === 'tunnel' || d.status === 'redirect') && isWeb(d.url)) ||
        (d.status === 'picker' && Array.isArray(d.picker) && d.picker.every(i => i && isWeb(i.url)))) {
      health.set(inst, { ok: true, ts: Date.now() });
      return res.status(200).json({ ...d, instance: label(inst) });
    }
    if (d.status === 'local-processing') { lastErr = { code: 'api.local_processing' }; continue; }

    const code = String((d.error && d.error.code) || 'api.generic').replace(/^error\./, '');
    const retryable = [401, 403, 429].includes(r.status) || r.status >= 500 || RETRY.test(code);
    if (retryable) {
      health.set(inst, { ok: false, ts: Date.now() });
      lastErr = { code, context: d.error && d.error.context };
      continue;
    }
    return res.status(200).json({ status: 'error', error: { code, context: d.error && d.error.context }, instance: label(inst) });
  }

  return res.status(502).json({ status: 'error', error: lastErr, tried, hasOwn: !!own });
};
