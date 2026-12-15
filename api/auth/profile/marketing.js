'use strict';

const { applyCors, getJsonBody, authenticateRequest, sbFetch, publicUser } = require('../../_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method Not Allowed' });

  const user = await authenticateRequest(req);
  if (!user) return res.status(401).json({ ok: false, message: '로그인이 필요합니다.' });

  try {
    const body = getJsonBody(req);
    const marketingOptIn = Boolean(body.marketingOptIn);
    const now = new Date().toISOString();
    const updated = await sbFetch('mm_users', {
      method: 'PATCH',
      query: `id=eq.${encodeURIComponent(user.id)}`,
      prefer: 'return=representation',
      body: {
        marketing_opt_in: marketingOptIn,
        marketing_consent_at: marketingOptIn ? now : user.marketing_consent_at,
        updated_at: now
      }
    });
    const saved = (Array.isArray(updated) && updated[0]) || { ...user, marketing_opt_in: marketingOptIn };
    return res.status(200).json({ ok: true, user: publicUser(saved) });
  } catch (err) {
    console.error('[profile/marketing]', err.message);
    return res.status(500).json({ ok: false, message: '수신 설정 변경 중 오류가 발생했습니다.' });
  }
};
