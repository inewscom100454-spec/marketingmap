'use strict';

const crypto = require('crypto');
const { FREE_ARCHIVE_LIMIT, applyCors, getJsonBody, authenticateRequest, sbFetch } = require('./_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ ok: false, message: '보관함 동기화를 위해 로그인이 필요합니다.' });
  }

  const isPro = user.plan === 'pro' || user.plan === 'b2b';
  const maxLimit = isPro ? 9999 : FREE_ARCHIVE_LIMIT;

  try {
    if (req.method === 'GET') {
      const rows = await sbFetch('mm_blueprints', {
        query: `user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=50`
      });
      const items = (Array.isArray(rows) ? rows : []).map(r => ({
        id: r.id,
        brand: r.brand,
        category: r.category || '',
        region: r.region || '',
        idea: r.idea || '',
        target: r.target || '',
        concern: r.concern || '',
        createdAt: r.created_at,
        ...(r.payload && typeof r.payload === 'object' ? { data: r.payload.data || r.payload, extra: r.payload.extra || {} } : {})
      }));
      return res.status(200).json({ ok: true, items, limit: maxLimit, plan: user.plan || 'starter' });
    }

    if (req.method === 'POST') {
      const body = getJsonBody(req);
      const existing = await sbFetch('mm_blueprints', {
        query: `user_id=eq.${encodeURIComponent(user.id)}&select=id`
      });
      const count = Array.isArray(existing) ? existing.length : 0;
      if (!isPro && count >= FREE_ARCHIVE_LIMIT) {
        return res.status(403).json({
          ok: false,
          reason: 'limit_reached',
          limit: FREE_ARCHIVE_LIMIT,
          message: `무료 보관함(최대 ${FREE_ARCHIVE_LIMIT}개)이 가득 찼습니다. 기존 항목을 삭제하거나 Pro 플랜을 이용해 주세요.`
        });
      }

      const item = {
        id: String(body.id || ('bp_' + crypto.randomBytes(6).toString('hex'))).slice(0, 64),
        user_id: user.id,
        brand: String(body.brand || '무제 브랜드').slice(0, 120),
        category: String(body.category || '').slice(0, 80),
        region: String(body.region || '').slice(0, 140),
        idea: String(body.idea || '').slice(0, 400),
        target: String(body.target || '').slice(0, 300),
        concern: String(body.concern || '').slice(0, 300),
        payload: { data: body.data || {}, extra: body.extra || {} },
        created_at: new Date().toISOString()
      };

      await sbFetch('mm_blueprints', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: item
      });
      return res.status(201).json({ ok: true, id: item.id, count: count + 1, limit: maxLimit });
    }

    if (req.method === 'DELETE') {
      const u = new URL(req.url, 'https://marketingmap.vercel.app');
      const id = String(u.searchParams.get('id') || '').trim();
      if (!id) return res.status(400).json({ ok: false, message: '삭제할 항목 ID가 필요합니다.' });
      await sbFetch('mm_blueprints', {
        method: 'DELETE',
        query: `id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`
      });
      return res.status(200).json({ ok: true, deletedId: id });
    }

    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  } catch (err) {
    console.error('[blueprints]', err.message);
    return res.status(500).json({ ok: false, message: '보관함 처리 중 오류가 발생했습니다.' });
  }
};
