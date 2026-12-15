'use strict';

const {
  GEMINI_API_BASE,
  applyCors,
  getJsonBody,
  checkRateLimit,
  STRATEGY_SYSTEM_SCHEMA_PROMPT,
  buildServerStrategyUserPrompt,
  parseAnalyzeJson
} = require('./_core');
const {
  getSupabaseConfig,
  authenticateRequest,
  getGuestGenCount,
  incrementGuestGenCount
} = require('./_auth');

async function requestGeminiStrategy({ apiKey, model, userPrompt, timeoutMs = 42000 }) {
  const base = GEMINI_API_BASE.replace(/\/+$/, '');
  const url = `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: STRATEGY_SYSTEM_SCHEMA_PROMPT }] },
      contents: [{ parts: [{ text: userPrompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3,
        maxOutputTokens: 8192
      }
    }),
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    return { ok: false, status: resp.status, reason: `http_${resp.status}`, detail: errText.slice(0, 180) };
  }
  const data = await resp.json();
  const cand = data.candidates && data.candidates[0];
  const finishReason = (cand && cand.finishReason) || '';
  const txt = ((cand && cand.content && cand.content.parts) || [])
    .filter(p => !p.thought)
    .map(p => p.text || '')
    .join('');

  const parsed = parseAnalyzeJson(txt);
  if (!parsed) {
    return { ok: false, status: 200, reason: finishReason === 'MAX_TOKENS' ? 'max_tokens_truncated' : 'json_parse_failed', detail: finishReason };
  }
  return { ok: true, data: parsed };
}

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  // IP별 호출 횟수 제한 (1시간당 15회)
  const rl = checkRateLimit(req, 'strategy', 15, 60 * 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      ok: false,
      reason: 'rate_limited',
      message: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.'
    });
  }

  try {
    const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!envGeminiKey) {
      return res.status(200).json({ ok: false, reason: 'no_server_key' });
    }

    // 보안(#1): 클라이언트가 보낸 임의 schemaPrompt/userPrompt는 절대 사용하지 않고, 구조화된 입력값만 허용
    const body = getJsonBody(req);
    const brand = String(body.brand || '').trim().slice(0, 120);
    if (!brand) {
      return res.status(400).json({ ok: false, reason: 'missing_brand', message: '상호명(브랜드명)을 입력해 주세요.' });
    }

    const userPrompt = buildServerStrategyUserPrompt({
      brand,
      url: body.url,
      category: body.category,
      region: body.region,
      idea: body.idea,
      strength: body.strength,
      weakness: body.weakness,
      target: body.target,
      concern: body.concern,
      budget: body.budget,
      reviewInsights: body.reviewInsights,
      searchKeywords: body.searchKeywords
    });

    const targetModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();

    // 서버 토큰 검증 및 비회원 1회 체험 제한(#4 해결: 브라우저 localStorage 조작 차단)
    const sbCfg = getSupabaseConfig();
    let authedUser = null;
    if (sbCfg.enabled) {
      authedUser = await authenticateRequest(req);
      if (!authedUser) {
        const guestCount = await getGuestGenCount(req);
        if (guestCount >= 1) {
          return res.status(401).json({
            ok: false,
            reason: 'auth_required',
            message: '무료 비회원 체험(1회)이 완료되었습니다. 3초 무료 회원가입 후 무제한으로 전략을 생성하실 수 있습니다.'
          });
        }
      }
    }

    // 1차 시도 + 일시적 오류/파싱 실패 시 1회 자동 재시도 (#8 해결)
    let attempt = await requestGeminiStrategy({ apiKey: envGeminiKey, model: targetModel, userPrompt, timeoutMs: 36000 });
    if (!attempt.ok && attempt.status !== 400 && attempt.status !== 403 && attempt.status !== 429) {
      console.warn('[generate-strategy] 1st attempt failed:', attempt.reason, attempt.detail);
      attempt = await requestGeminiStrategy({ apiKey: envGeminiKey, model: targetModel, userPrompt, timeoutMs: 22000 });
    }

    if (attempt.ok) {
      if (sbCfg.enabled && !authedUser) {
        await incrementGuestGenCount(req);
      }
      return res.status(200).json({ ok: true, provider: 'gemini', model: targetModel, data: attempt.data });
    }

    console.error('[generate-strategy] failed:', attempt.reason, attempt.detail);
    return res.status(200).json({
      ok: false,
      reason: attempt.reason || 'upstream_failed',
      message: attempt.status === 429
        ? 'AI 호출 한도에 일시적으로 도달했습니다. 잠시 후 재시도해 주세요.'
        : 'AI 서버 응답이 지연되거나 일시적인 오류가 발생했습니다.'
    });
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    console.error('[generate-strategy] exception:', err && err.message);
    return res.status(200).json({
      ok: false,
      reason: isTimeout ? 'timeout' : 'error',
      message: isTimeout ? 'AI 전략 생성 시간이 초과되었습니다. 다시 시도해 주세요.' : 'AI 전략 생성 중 오류가 발생했습니다.'
    });
  }
};
