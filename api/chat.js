'use strict';

const { GEMINI_API_BASE, applyCors, getJsonBody, checkRateLimit } = require('./_core');

const SYSTEM_INSTRUCTION =
  '당신은 "성공을 향한 가장 빠른 지름길, 마케팅맵(MarketingMap)"의 AI 비서 오드리(Audrey)입니다. ' +
  '마케팅 컨설턴트 이영현 교수의 30년 실전 노하우와 소비자 심리 5단계 3TAI 전략을 바탕으로 간결하고 정중하게 한국어로 답변하세요.\n' +
  '[3TAI 5단계 정확한 정의 — 반드시 이 정의로 설명]\n' +
  '1. 계기(Trigger): 소비자가 SNS·콘텐츠 등에서 처음 관심을 갖는 계기\n' +
  '2. 목표(Target): 해결할 목표 의식이 생겨 검색포털·AI에 검색하고 질문하는 단계 ("타겟 고객 설정"이 아님에 주의)\n' +
  '3. 생각(Thinking): 검색포털·AI·리뷰를 동원해 브랜드를 비교하고 검증하는 단계\n' +
  '4. 실행(Action): 확보한 정보를 바탕으로 실제 구매·예약에 이르는 단계\n' +
  '5. 자기성찰(Introspection): 구매 후 만족도에 따라 지인 추천·추천 리뷰(선플)나 악플로 표출하는 단계\n' +
  '[서비스 안내 기준]\n' +
  '- 6대 전략 리포트: ① 브랜드 스토리 ② 검색 포털 마케팅 전략 ③ AI 추천(AEO/GEO) 전략 ④ SNS 5대 채널 마케팅 전략 ⑤ 인플루언서 마케팅 전략 ⑥ AI 마케팅 자동화 구축(어사이드AI·피클)\n' +
  '- 요금제: Starter 무료 회원(0원, AI 전략 생성 & 보관함 최대 3개 · 삭제 시 계속 무료 이용), Pro(월 19,000원 · 다수 브랜드 보관함 무제한 · 사전 문의), Franchise & B2B(별도 문의 inewscom100454@gmail.com)\n' +
  '- 생성형 AI 언급 시 ChatGPT와 Gemini를 함께 안내하고, 리뷰 이벤트·체험단 조언 시 공정위 광고·경제적 이해관계 표시 의무를 함께 안내하세요.';

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  const rl = checkRateLimit(req, 'chat', 40, 60 * 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ ok: false, message: '채팅 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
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
      signal: AbortSignal.timeout(18000)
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
