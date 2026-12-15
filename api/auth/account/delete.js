'use strict';

const { applyCors, getJsonBody, authenticateRequest, verifyPassword, sbFetch } = require('../../_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method Not Allowed' });

  const user = await authenticateRequest(req);
  if (!user) return res.status(401).json({ ok: false, message: '로그인이 필요합니다.' });

  try {
    const body = getJsonBody(req);
    if (user.provider === 'email' && user.password_hash) {
      if (!verifyPassword(String(body.password || ''), user.password_hash)) {
        return res.status(401).json({ ok: false, message: '비밀번호가 일치하지 않습니다.' });
      }
    }
    await sbFetch('mm_users', {
      method: 'DELETE',
      query: `id=eq.${encodeURIComponent(user.id)}`
    });
    return res.status(200).json({ ok: true, message: '회원 탈퇴가 완료되었습니다. 계정과 보관함 데이터가 삭제되었습니다.' });
  } catch (err) {
    console.error('[account/delete]', err.message);
    return res.status(500).json({ ok: false, message: '회원 탈퇴 처리 중 오류가 발생했습니다.' });
  }
};
