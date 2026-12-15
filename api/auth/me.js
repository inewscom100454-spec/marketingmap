'use strict';

const { applyCors, authenticateRequest, publicUser } = require('../_auth');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'GET') return res.status(405).json({ ok: false, message: 'Method Not Allowed' });

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ ok: false, message: '로그인이 필요하거나 세션이 만료되었습니다.' });
  }
  return res.status(200).json({ ok: true, user: publicUser(user) });
};
