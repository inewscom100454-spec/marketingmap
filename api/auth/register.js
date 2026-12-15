'use strict';

const crypto = require('crypto');
const { applyCors, getJsonBody, checkRateLimit, sbFetch, hashPassword, signToken, publicUser } = require('../_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method Not Allowed' });

  const rl = checkRateLimit(req, 'register', 10, 15 * 60 * 1000);
  if (!rl.ok) return res.status(429).json({ ok: false, message: '가입 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.' });

  try {
    const body = getJsonBody(req);
    const name = String(body.name || '').trim().slice(0, 60);
    const brand = String(body.brand || '').trim().slice(0, 100);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
    const password = String(body.password || '');

    if (!name) return res.status(400).json({ ok: false, message: '대표자 성함을 입력해 주세요.' });
    if (!email || !email.includes('@') || !email.includes('.')) {
      return res.status(400).json({ ok: false, message: '올바른 이메일 주소를 입력해 주세요.' });
    }
    if (email.endsWith('@social.marketingmap.kr')) {
      return res.status(400).json({ ok: false, message: '사용할 수 없는 이메일 도메인입니다.' });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ ok: false, message: '비밀번호는 6자 이상 입력해 주세요.' });
    }
    if (!body.termsAge || !body.termsService || !body.termsPrivacy) {
      return res.status(400).json({ ok: false, message: '필수 약관에 모두 동의해 주세요.' });
    }

    const existing = await sbFetch('mm_users', {
      query: `email=eq.${encodeURIComponent(email)}&select=id&limit=1`
    });
    if (Array.isArray(existing) && existing.length > 0) {
      return res.status(409).json({ ok: false, message: '이미 가입된 이메일 주소입니다. 로그인을 이용해 주세요.' });
    }

    const now = new Date().toISOString();
    const marketingOptIn = Boolean(body.marketingOptIn);
    const newUser = {
      id: 'usr_' + crypto.randomBytes(8).toString('hex'),
      email,
      name,
      brand,
      provider: 'email',
      password_hash: hashPassword(password),
      phone: String(body.phone || '').trim().slice(0, 30),
      gender: String(body.gender || '').trim().slice(0, 10),
      birth: String(body.birth || '').trim().slice(0, 30),
      industry: String(body.industry || '').trim().slice(0, 40),
      vip_code: String(body.vipCode || '').trim().slice(0, 40),
      sms_opt_in: Boolean(body.smsOptIn),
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
    const saved = (Array.isArray(inserted) && inserted[0]) || newUser;
    const token = signToken(saved);

    return res.status(201).json({
      ok: true,
      user: publicUser(saved),
      token,
      verificationSent: false
    });
  } catch (err) {
    console.error('[register]', err.message);
    return res.status(500).json({ ok: false, message: '회원가입 처리 중 서버 오류가 발생했습니다.' });
  }
};
