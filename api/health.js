'use strict';

const { applyCors } = require('./_core');

module.exports = function handler(req, res) {
  if (applyCors(req, res)) return;
  return res.status(200).json({
    ok: true,
    service: 'marketingmap-api',
    region: process.env.VERCEL_REGION || 'local',
    hasGeminiKey: Boolean((process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim())
  });
};
