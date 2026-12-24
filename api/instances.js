'use strict';
const { candidates, probe, safeCustom, ownInstance } = require('../lib/cobalt');

let cache = { ts: 0, data: null };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || {};
  const custom = typeof q.custom === 'string' && q.custom ? await safeCustom(q.custom) : null;
  if (!custom && !q.t && cache.data && Date.now() - cache.ts < 60000) return res.status(200).json(cache.data);

  const own = ownInstance();
  const list = (await candidates(custom)).slice(0, 10);
  const instances = await Promise.all(list.map(u => probe(u, own && u === own.url ? 20000 : 4500)));
  /* alamat instance sendiri tidak dikirim ke browser */
  const data = {
    instances: instances.map(i => own && i.url === own.url ? { ...i, url: 'own' } : i),
    hasOwn: !!own,
    updated: Date.now()
  };
  if (!custom) cache = { ts: Date.now(), data };
  return res.status(200).json(data);
};
