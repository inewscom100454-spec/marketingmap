'use strict';

const crypto = require('crypto');
const { applyCors, getJsonBody, checkRateLimit } = require('./_core');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '922694159566-8t2dun8coqv923h9qvg1fd3hir4hkana.apps.googleusercontent.com';
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const FREE_ARCHIVE_LIMIT = 3;

function getSupabaseConfig() {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, key, enabled: Boolean(url && key) };
}

function getAuthSecret() {
  return String(process.env.AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

async function sbFetch(tablePath, { method = 'GET', query = '', body = null, prefer = '' } = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled) {
    const err = new Error('DB_NOT_CONFIGURED');
    err.status = 503;
    throw err;
  }
  const url = `${cfg.url}/rest/v1/${tablePath}${query ? (query.startsWith('?') ? query : '?' + query) : ''}`;
  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    Accept: 'application/json'
  };
  if (body !== null) headers['Content-Type'] = 'application/json';
  if (prefer) headers['Prefer'] = prefer;

  const resp = await fetch(url, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000)
  });

  const text = await resp.text().catch(() => '');
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }

  if (!resp.ok) {
    const err = new Error(`Supabase ${resp.status}: ${typeof data === 'string' ? data.slice(0, 180) : JSON.stringify(data).slice(0, 180)}`);
    err.status = resp.status;
    err.data = data;
    throw err;
  }
  return data;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !password) return false;
  const parts = String(storedHash).split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(user) {
  const secret = getAuthSecret();
  const payload = Buffer.from(JSON.stringify({
    uid: user.id,
    email: user.email,
    tv: Number(user.token_version || 0),
    exp: Date.now() + TOKEN_TTL_MS
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  const secret = getAuthSecret();
  if (!secret || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig || '');
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch (e) {
    return null;
  }
}

async function authenticateRequest(req) {
  const header = String((req.headers && req.headers.authorization) || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload || !payload.uid) return null;
  try {
    const rows = await sbFetch('mm_users', {
      query: `id=eq.${encodeURIComponent(payload.uid)}&select=*&limit=1`
    });
    const user = Array.isArray(rows) && rows[0];
    if (!user) return null;
    if (String(user.email || '').toLowerCase() !== String(payload.email || '').toLowerCase()) return null;
    if (Number(user.token_version || 0) !== Number(payload.tv || 0)) return null;
    return user;
  } catch (e) {
    return null;
  }
}

function publicUser(u) {
  const provider = String(u.provider || 'email');
  return {
    id: u.id,
    name: u.name,
    brand: u.brand || '',
    email: u.email,
    provider,
    plan: u.plan || 'starter',
    marketingOptIn: Boolean(u.marketing_opt_in),
    smsOptIn: Boolean(u.sms_opt_in),
    phone: u.phone || '',
    gender: u.gender || '',
    birth: u.birth || '',
    industry: u.industry || '',
    vipCode: u.vip_code || '',
    createdAt: u.created_at,
    emailVerified: true
  };
}

function normalizeProvider(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('kakao') || s.includes('카카오')) return 'kakao';
  if (s.includes('naver') || s.includes('네이버')) return 'naver';
  if (s.includes('google') || s.includes('구글')) return 'google';
  return 'email';
}

async function verifySocialAccessToken(providerKey, accessToken) {
  if (!accessToken || String(accessToken).length < 10) {
    throw Object.assign(new Error('소셜 인증 토큰이 유효하지 않습니다.'), { status: 401 });
  }
  if (providerKey === 'kakao') {
    const r = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw Object.assign(new Error('카카오 본인 확인에 실패했습니다.'), { status: 401 });
    const d = await r.json();
    const acc = d.kakao_account || {};
    const prof = acc.profile || d.properties || {};
    return {
      socialId: String(d.id || ''),
      name: String(prof.nickname || '카카오 회원').slice(0, 60),
      email: String(acc.email || `kakao_${d.id}@social.marketingmap.kr`).toLowerCase()
    };
  }
  if (providerKey === 'naver') {
    const r = await fetch('https://openapi.naver.com/v1/nid/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw Object.assign(new Error('네이버 본인 확인에 실패했습니다.'), { status: 401 });
    const d = await r.json();
    const resp = d.response || {};
    if (!resp.id) throw Object.assign(new Error('네이버 프로필을 확인할 수 없습니다.'), { status: 401 });
    return {
      socialId: String(resp.id),
      name: String(resp.name || resp.nickname || '네이버 회원').slice(0, 60),
      email: String(resp.email || `naver_${resp.id}@social.marketingmap.kr`).toLowerCase()
    };
  }
  if (providerKey === 'google') {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw Object.assign(new Error('Google 본인 확인에 실패했습니다.'), { status: 401 });
    const d = await r.json();
    if (!d.email && !d.sub) throw Object.assign(new Error('Google 계정을 확인할 수 없습니다.'), { status: 401 });
    return {
      socialId: String(d.sub || ''),
      name: String(d.name || d.given_name || 'Google 회원').slice(0, 60),
      email: String(d.email || `google_${d.sub}@social.marketingmap.kr`).toLowerCase()
    };
  }
  throw Object.assign(new Error('지원하지 않는 소셜 로그인 방식입니다.'), { status: 400 });
}

function hashClientIp(req) {
  const xff = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  const realIp = String((req.headers && req.headers['x-real-ip']) || '').trim();
  const ip = xff || realIp || 'unknown';
  return crypto.createHash('sha256').update(`${ip}:${getAuthSecret().slice(0, 16)}`).digest('hex').slice(0, 32);
}

async function getGuestGenCount(req) {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled) return 0;
  try {
    const ipHash = hashClientIp(req);
    const rows = await sbFetch('mm_guest_usage', { query: `ip_hash=eq.${encodeURIComponent(ipHash)}&select=gen_count&limit=1` });
    return (Array.isArray(rows) && rows[0]) ? Number(rows[0].gen_count || 0) : 0;
  } catch (e) {
    return 0;
  }
}

async function incrementGuestGenCount(req) {
  const cfg = getSupabaseConfig();
  if (!cfg.enabled) return;
  try {
    const ipHash = hashClientIp(req);
    const cur = await getGuestGenCount(req);
    await sbFetch('mm_guest_usage', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates',
      body: { ip_hash: ipHash, gen_count: cur + 1, updated_at: new Date().toISOString() }
    });
  } catch (e) { /* non-blocking */ }
}

module.exports = {
  FREE_ARCHIVE_LIMIT,
  applyCors,
  getJsonBody,
  checkRateLimit,
  getSupabaseConfig,
  sbFetch,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  authenticateRequest,
  publicUser,
  normalizeProvider,
  verifySocialAccessToken,
  getGuestGenCount,
  incrementGuestGenCount
};
