'use strict';

const { applyCors, sbFetch, checkRateLimit } = require('../_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') return res.status(405).json({ ok: false, message: 'Method Not Allowed' });

  const rl = checkRateLimit(req, 'check-email', 40, 15 * 60 * 1000);
  if (!rl.ok) return res.status(429).json({ ok: false, message: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });

  try {
    const u = new URL(req.url, 'https://marketingmap.vercel.app');
    const email = String(u.searchParams.get('email') || '').trim().toLowerCase();
    if (!email || !email.includes('@') || !email.includes('.') || email.length > 254) {
      return res.status(400).json({ ok: false, available: false, message: '올바른 이메일 주소 형식이 아닙니다.' });
    }
    const rows = await sbFetch('mm_users', {
      query: `email=eq.${encodeURIComponent(email)}&select=id&limit=1`
    });
    const available = !(Array.isArray(rows) && rows.length > 0);
    return res.status(200).json({ ok: true, available });
  } catch (err) {
    console.error('[check-email]', err.message);
    return res.status(503).json({ ok: false, message: '회원 DB 확인 중 오류가 발생했습니다.' });
  }
};
