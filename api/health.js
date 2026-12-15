'use strict';

const { applyCors } = require('./_core');
const { getSupabaseConfig } = require('./_auth');

module.exports = function handler(req, res) {
  if (applyCors(req, res)) return;
  const sb = getSupabaseConfig();
  return res.status(200).json({
    ok: true,
    service: 'marketingmap-api',
    region: process.env.VERCEL_REGION || 'local',
    hasGeminiKey: Boolean((process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim()),
    hasSupabaseDb: sb.enabled
  });
};
