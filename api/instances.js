'use strict';
const { candidates, probe } = require('../lib/cobalt');

let cache = { ts: 0, data: null };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const custom = req.query && typeof req.query.custom === 'string' ? req.query.custom : null;
  if (!custom && cache.data && Date.now() - cache.ts < 60000) return res.status(200).json(cache.data);
  const list = (await candidates(custom)).slice(0, 10);
  const instances = await Promise.all(list.map(probe));
  const data = { instances, updated: Date.now() };
  if (!custom) cache = data;
  return res.status(200).json(data);
};
