'use strict';

const { GEMINI_API_BASE, applyCors, getJsonBody } = require('./_core');

const SYSTEM_INSTRUCTION =
  '당신은 "성공을 향한 가장 빠른 지름길, 마케팅맵(MarketingMap)"의 AI 비서 오드리(Audrey)입니다. ' +
  '마케팅 컨설턴트 이영현 교수의 30년 실전 노하우와 3TAI 5단계 마케팅 로드맵(계기 Trigger → 목표 Target → 생각 Thinking → 실행 Action → 자기성찰 Introspection)을 바탕으로 간결하고 정중하게 한국어로 답변하세요. ' +
  '6대 맞춤 전략(브랜드 스토리·검색 포털·AI 추천 AEO/GEO·SNS 5대 채널·인플루언서·AI 마케팅 자동화 구축(어사이드AI·피클))과 무료 보관함 3개 / Pro 월 19,000원 / 제휴 문의 inewscom100454@gmail.com 기준으로 안내하세요.';

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  try {
    const body = getJsonBody(req);
    const message = String(body.message || '').trim().slice(0, 2000);
    if (!message) return res.status(400).json({ ok: false, message: '질문 내용을 입력해 주세요.' });

    const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!envGeminiKey) {
      return res.status(200).json({ ok: false, reason: 'no_server_key' });
    }

    const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
    const ctx = (body.context && typeof body.context === 'object') ? body.context : {};
    const ctxParts = [];
    if (ctx.brand) ctxParts.push(`상호명: ${String(ctx.brand).slice(0, 80)}`);
    if (ctx.category) ctxParts.push(`업종: ${String(ctx.category).slice(0, 80)}`);
    if (ctx.idea) ctxParts.push(`주력상품: ${String(ctx.idea).slice(0, 120)}`);
    if (ctx.region) ctxParts.push(`지역: ${String(ctx.region).slice(0, 80)}`);
    const prefix = ctxParts.length ? `[현재 입력된 비즈니스 정보: ${ctxParts.join(' / ')}]\n` : '';

    const contents = [
      ...history.map(t => ({
        role: t.role === 'assistant' || t.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(t.content || '').slice(0, 1200) }]
      })),
      { role: 'user', parts: [{ text: prefix + message }] }
    ];

    const targetModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
    const base = GEMINI_API_BASE.replace(/\/+$/, '');
    const url = `${base}/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(envGeminiKey)}`;

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }
      }),
      signal: AbortSignal.timeout(15000)
    });

    if (resp.ok) {
      const data = await resp.json();
      const reply = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (reply) {
        return res.status(200).json({ ok: true, reply, provider: 'gemini', model: targetModel });
      }
    }
    return res.status(200).json({ ok: false, reason: 'upstream_failed' });
  } catch (err) {
    return res.status(200).json({ ok: false, reason: 'error' });
  }
};
