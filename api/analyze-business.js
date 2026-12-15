'use strict';

const {
  applyCors,
  getJsonBody,
  checkRateLimit,
  fetchWebPageSnapshot,
  buildBusinessAnalyzePrompt,
  callBusinessAnalyzeGemini,
  callBusinessAnalyzeOpenAI,
  inferBusinessAnalysisLocal
} = require('./_core');

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
  }

  // IP별 호출 제한 (1시간당 30회)
  const rl = checkRateLimit(req, 'analyze', 30, 60 * 60 * 1000);
  if (!rl.ok) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({ ok: false, message: '분석 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
  }

  try {
    const body = getJsonBody(req);
    const brand = String(body.brand || '').trim().slice(0, 120);
    const rawUrl = String(body.url || '').trim().slice(0, 1000);
    const pastedText = String(body.pastedText || '').trim().slice(0, 4000);

    if (!brand && !rawUrl && !pastedText) {
      return res.status(400).json({ ok: false, message: '상호명(브랜드명) 또는 플레이스·웹사이트 링크를 입력해 주세요.' });
    }

    const normalizedUrl = rawUrl
      ? (/^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl)
      : '';

    const snapshot = normalizedUrl
      ? await fetchWebPageSnapshot(normalizedUrl)
      : {
          fetched: false, blockedReason: '', title: '', description: '', keywords: '',
          headings: [], paragraphs: [],
          ldInfo: { types: [], names: [], descriptions: [], offerings: [], knowsAbout: [], addresses: [], faqs: [] },
          text: '', jsonLd: null, sourceType: '직접 입력', finalUrl: '', naverPlace: null, webReviews: []
        };

    // 보안(#2): 서버 환경변수 API 키만 사용 (클라이언트 키를 서버로 전송/처리하지 않음)
    const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    const envOpenaiKey = (process.env.OPENAI_API_KEY || '').trim();
    const preferredProvider = (process.env.AI_PROVIDER || '').toLowerCase();

    let analysis = null;
    const llmPrompt = buildBusinessAnalyzePrompt({
      brand,
      url: normalizedUrl,
      snapshot: {
        ...snapshot,
        text: [pastedText ? `[사용자 추가 입력 소개·메뉴·리뷰]\n${pastedText}` : '', snapshot.text, (snapshot.headings || []).join(' / ')].filter(Boolean).join('\n\n').slice(0, 5500)
      }
    });

    if (preferredProvider === 'openai' && envOpenaiKey) {
      analysis = await callBusinessAnalyzeOpenAI({ apiKey: envOpenaiKey, model: process.env.OPENAI_MODEL, prompt: llmPrompt }).catch(() => null);
    }
    if (!analysis && envGeminiKey) {
      analysis = await callBusinessAnalyzeGemini({ apiKey: envGeminiKey, model: process.env.GEMINI_MODEL, prompt: llmPrompt }).catch(() => null);
    }
    if (!analysis && envOpenaiKey) {
      analysis = await callBusinessAnalyzeOpenAI({ apiKey: envOpenaiKey, model: process.env.OPENAI_MODEL, prompt: llmPrompt }).catch(() => null);
    }

    const localFallback = inferBusinessAnalysisLocal({ brand, url: normalizedUrl, snapshot, pastedText });
    const aiKws = (analysis && Array.isArray(analysis.searchKeywords))
      ? analysis.searchKeywords.map(k => String(k || '').trim()).filter(k => k.length >= 2 && k.length <= 26).slice(0, 10)
      : [];

    const finalResult = {
      brand: brand || localFallback.brand,
      url: normalizedUrl,
      category: (analysis && analysis.category) || localFallback.category,
      region: (analysis && analysis.region) || localFallback.region,
      products: (analysis && analysis.products) || localFallback.products,
      strengths: (analysis && analysis.strengths) || localFallback.strengths,
      weaknesses: (analysis && analysis.weaknesses) || localFallback.weaknesses || '',
      targetAudience: (analysis && analysis.targetAudience) || localFallback.targetAudience,
      reviewInsights: (analysis && analysis.reviewInsights) || localFallback.reviewInsights || '',
      searchKeywords: aiKws.length >= 5 ? aiKws : (localFallback.searchKeywords || []),
      sourceType: snapshot.sourceType || localFallback.sourceType,
      fetched: Boolean(snapshot.fetched),
      usedPastedText: Boolean(pastedText.length >= 15),
      fetchedTitle: snapshot.title || '',
      evidence: localFallback.evidence,
      engine: analysis ? (analysis._engine || 'ai') : (snapshot.fetched || pastedText.length >= 15 ? 'real-page-extractor' : 'fallback-estimator')
    };

    return res.status(200).json({ ok: true, analysis: finalResult });
  } catch (err) {
    return res.status(500).json({ ok: false, message: '비즈니스 자동 분석 중 오류가 발생했습니다.' });
  }
};
