'use strict';

const { applyCors, getJsonBody, checkRateLimit, sbFetch, verifyPassword, signToken, publicUser } = require('../_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method Not Allowed' });

  const rl = checkRateLimit(req, 'login', 20, 15 * 60 * 1000);
  if (!rl.ok) return res.status(429).json({ ok: false, message: '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.' });

  try {
    const body = getJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) {
      return res.status(400).json({ ok: false, message: '이메일과 비밀번호를 입력해 주세요.' });
    }

    const rows = await sbFetch('mm_users', {
      query: `email=eq.${encodeURIComponent(email)}&select=*&limit=1`
    });
    const user = Array.isArray(rows) && rows[0];
    if (!user) {
      return res.status(401).json({ ok: false, message: '이메일 또는 비밀번호가 올바르지 않습니다.' });
    }
    if (user.provider !== 'email' && !user.password_hash) {
      return res.status(400).json({ ok: false, message: `이 계정은 소셜 로그인(${user.provider})으로 가입되어 있습니다. 해당 소셜 버튼을 이용해 주세요.` });
    }
    if (!verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ ok: false, message: '이메일 또는 비밀번호가 올바르지 않습니다.' });
    }

    const token = signToken(user);
    return res.status(200).json({ ok: true, user: publicUser(user), token });
  } catch (err) {
    console.error('[login]', err.message);
    return res.status(500).json({ ok: false, message: '로그인 처리 중 서버 오류가 발생했습니다.' });
  }
};
