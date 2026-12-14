'use strict';

const { GEMINI_API_BASE, applyCors, getJsonBody, parseAnalyzeJson } = require('./_core');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  try {
    const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!envGeminiKey) {
      return res.status(200).json({ ok: false, reason: 'no_server_key' });
    }
    const body = getJsonBody(req);
    const schemaPrompt = String(body.schemaPrompt || '').slice(0, 12000);
    const userPrompt = String(body.userPrompt || '').slice(0, 5000);
    if (!schemaPrompt || !userPrompt) {
      return res.status(400).json({ ok: false, message: '프롬프트 정보가 부족합니다.' });
    }

    const targetModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
    const base = GEMINI_API_BASE.replace(/\/+$/, '');
    const url = `${base}/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(envGeminiKey)}`;

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: schemaPrompt + '\n\n' + userPrompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.35, maxOutputTokens: 8192 }
      }),
      signal: AbortSignal.timeout(26000)
    });

    if (resp.ok) {
      const data = await resp.json();
      const txt = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      const parsed = parseAnalyzeJson(txt);
      if (parsed) {
        return res.status(200).json({ ok: true, provider: 'gemini', model: targetModel, data: parsed });
      }
    }
    return res.status(200).json({ ok: false, reason: 'upstream_failed' });
  } catch (err) {
    return res.status(200).json({ ok: false, reason: 'error' });
  }
};
