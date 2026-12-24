'use strict';
const { candidates, fetchJSON, health } = require('../lib/cobalt');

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

  const custom = typeof b.instance === 'string' && b.instance ? b.instance : null;
  const list = await candidates(custom);
  const tried = [];
  const deadline = Date.now() + 26000;
  let lastErr = { code: 'api.unreachable' };

  for (const inst of list.slice(0, 6)) {
    if (Date.now() > deadline) break;
    const remain = deadline - Date.now();
    const timeout = Math.max(4000, Math.min(tried.length ? 9000 : 18000, remain));
    tried.push(inst);

    let r;
    try {
      r = await fetchJSON(inst + '/', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload)
      }, timeout);
    } catch {
      health.set(inst, { ok: false, ts: Date.now() });
      lastErr = { code: 'api.fetch.fail' };
      continue;
    }

    const d = r.data;
    if (!d) { health.set(inst, { ok: false, ts: Date.now() }); lastErr = { code: 'api.fetch.fail' }; continue; }

    if (d.status === 'tunnel' || d.status === 'redirect' || d.status === 'picker') {
      health.set(inst, { ok: true, ts: Date.now() });
      return res.status(200).json({ ...d, instance: inst });
    }
    if (d.status === 'local-processing') { lastErr = { code: 'api.local_processing' }; continue; }

    const code = String((d.error && d.error.code) || 'api.generic').replace(/^error\./, '');
    const retryable = r.status === 429 || r.status >= 500 ||
      /^(auth|rate|fetch|capacity|generic|unreachable|timeout)/.test(code);
    if (retryable) {
      health.set(inst, { ok: false, ts: Date.now() });
      lastErr = { code, context: d.error && d.error.context };
      continue;
    }
    return res.status(200).json({ status: 'error', error: { code, context: d.error && d.error.context }, instance: inst });
  }

  return res.status(502).json({ status: 'error', error: lastErr, tried });
};
