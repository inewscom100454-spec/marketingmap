'use strict';

const crypto = require('crypto');
const {
  applyCors,
  getJsonBody,
  checkRateLimit,
  sbFetch,
  signToken,
  publicUser,
  normalizeProvider,
  verifySocialAccessToken
} = require('../_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method Not Allowed' });

  const rl = checkRateLimit(req, 'social', 20, 15 * 60 * 1000);
  if (!rl.ok) return res.status(429).json({ ok: false, message: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });

  try {
    const body = getJsonBody(req);
    const providerKey = normalizeProvider(body.providerKey || body.provider);
    const accessToken = String(body.accessToken || '').trim();
    if (providerKey === 'email') {
      return res.status(400).json({ ok: false, message: '올바른 소셜 로그인 제공사가 아닙니다.' });
    }

    // 서버가 직접 카카오/네이버/구글 API로 본인 확인 (클라이언트 이메일 위조 차단)
    const verified = await verifySocialAccessToken(providerKey, accessToken);
    const now = new Date().toISOString();

    const rows = await sbFetch('mm_users', {
      query: `email=eq.${encodeURIComponent(verified.email)}&select=*&limit=1`
    });
    let user = Array.isArray(rows) && rows[0];

    if (!user) {
      const marketingOptIn = Boolean(body.marketingOptIn);
      const newUser = {
        id: 'usr_' + crypto.randomBytes(8).toString('hex'),
        email: verified.email,
        name: verified.name,
        brand: String(body.brand || '').trim().slice(0, 100),
        provider: providerKey,
        password_hash: '',
        terms_agreed_at: now,
        marketing_opt_in: marketingOptIn,
        marketing_consent_at: marketingOptIn ? now : null,
        plan: 'starter',
        token_version: 0,
        created_at: now,
        updated_at: now
      };
      const inserted = await sbFetch('mm_users', {
        method: 'POST',
        prefer: 'return=representation',
        body: newUser
      });
      user = (Array.isArray(inserted) && inserted[0]) || newUser;
    } else if (body.marketingOptIn !== undefined && Boolean(body.marketingOptIn) !== Boolean(user.marketing_opt_in)) {
      const updated = await sbFetch('mm_users', {
        method: 'PATCH',
        query: `id=eq.${encodeURIComponent(user.id)}`,
        prefer: 'return=representation',
        body: {
          marketing_opt_in: Boolean(body.marketingOptIn),
          marketing_consent_at: body.marketingOptIn ? now : user.marketing_consent_at,
          updated_at: now
        }
      });
      if (Array.isArray(updated) && updated[0]) user = updated[0];
    }

    const token = signToken(user);
    return res.status(200).json({ ok: true, user: publicUser(user), token });
  } catch (err) {
    console.error('[social]', err.message);
    return res.status(err.status || 500).json({ ok: false, message: err.message || '소셜 로그인 처리 중 오류가 발생했습니다.' });
  }
};
