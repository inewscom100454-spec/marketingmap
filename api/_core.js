'use strict';

const GEMINI_API_BASE = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com';
const OPENAI_API_BASE = process.env.OPENAI_API_BASE || 'https://api.openai.com';

const ALLOWED_ORIGINS = [
  'https://marketingmap.co.kr',
  'https://www.marketingmap.co.kr',
  'https://inewscom100454-spec.github.io',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
];

function applyCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '').trim();
  if (origin && (ALLOWED_ORIGINS.includes(origin) || /\.vercel\.app$/i.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://marketingmap.co.kr');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

function getJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return {};
}

// --- 간단한 인메모리 IP Rate Limiter (서버리스 인스턴스당 남용 방지) ---
const rateBuckets = new Map();
function getClientIp(req) {
  const xff = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  const realIp = String((req.headers && req.headers['x-real-ip']) || '').trim();
  return xff || realIp || (req.socket && req.socket.remoteAddress) || 'unknown';
}

function checkRateLimit(req, bucketName, maxRequests, windowMs) {
  const key = `${bucketName}:${getClientIp(req)}`;
  const now = Date.now();
  const prev = (rateBuckets.get(key) || []).filter(ts => now - ts < windowMs);
  if (prev.length >= maxRequests) {
    rateBuckets.set(key, prev);
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - prev[0])) / 1000));
    return { ok: false, retryAfterSec };
  }
  prev.push(now);
  rateBuckets.set(key, prev);
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets) {
      if (!v.length || now - v[v.length - 1] > windowMs) rateBuckets.delete(k);
    }
  }
  return { ok: true, retryAfterSec: 0 };
}

function isSafeExternalUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = (u.hostname || '').toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    if (host === '::1' || host.startsWith('[::1]') || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) return false;
    return true;
  } catch (e) {
    return false;
  }
}

function detectUrlSourceType(rawUrl) {
  const s = String(rawUrl || '').toLowerCase();
  if (!s) return '상호명 기반 추론';
  if (s.includes('place.naver.com') || s.includes('map.naver.com') || s.includes('naver.me')) return '네이버 플레이스';
  if (s.includes('place.map.kakao.com') || s.includes('kko.to')) return '카카오맵 플레이스';
  if (s.includes('smartstore.naver.com') || s.includes('brand.naver.com')) return '네이버 스마트스토어';
  if (s.includes('coupang.com')) return '쿠팡 스토어';
  if (s.includes('instagram.com')) return '인스타그램';
  if (s.includes('youtube.com') || s.includes('youtu.be')) return '유튜브 채널';
  if (s.includes('blog.naver.com')) return '네이버 블로그';
  if (s.includes('daangn.com') || s.includes('karrotmarket.com')) return '당근 비즈프로필';
  if (/shop|mall|store|cafe24|imweb|sixshop|marpple/.test(s)) return '공식 쇼핑몰 · 자사몰';
  return '공식 웹사이트';
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaContent(html, attrName, attrVal) {
  const re1 = new RegExp(`<meta[^>]+${attrName}=["']${attrVal}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${attrVal}["']`, 'i');
  const m = html.match(re1) || html.match(re2);
  return m ? decodeHtmlEntities(m[1]) : '';
}

function flattenJsonLdNodes(parsed) {
  const out = [];
  const walk = (node) => {
    if (!node) return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (typeof node !== 'object') return;
    out.push(node);
    if (Array.isArray(node['@graph'])) node['@graph'].forEach(walk);
  };
  walk(parsed);
  return out;
}

function extractJsonLdSummary(rawHtml) {
  const info = { types: [], names: [], descriptions: [], offerings: [], knowsAbout: [], addresses: [], faqs: [] };
  const ldMatches = rawHtml.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  const pushUniq = (arr, val, maxLen = 160) => {
    const s = decodeHtmlEntities(String(val || '')).slice(0, maxLen);
    if (s && s.length >= 2 && !arr.includes(s)) arr.push(s);
  };
  for (const block of ldMatches.slice(0, 8)) {
    const inner = block.replace(/<script[^>]*>|<\/script>/gi, '').trim();
    try {
      const nodes = flattenJsonLdNodes(JSON.parse(inner));
      for (const n of nodes) {
        const t = Array.isArray(n['@type']) ? n['@type'].join(',') : String(n['@type'] || '');
        if (t) pushUniq(info.types, t, 60);
        if (n.name && t !== 'Question' && t !== 'Answer') pushUniq(info.names, n.name, 100);
        if (n.description && t !== 'Answer') pushUniq(info.descriptions, n.description, 280);
        if (/(Product|Course|Service|Offer|MenuItem|Book|Event)/i.test(t) && n.name) {
          const price = n.offers && n.offers.price ? ` (${n.offers.price}원)` : '';
          pushUniq(info.offerings, `${n.name}${price}`, 120);
        }
        if (Array.isArray(n.knowsAbout)) {
          n.knowsAbout.forEach(k => pushUniq(info.knowsAbout, typeof k === 'string' ? k : (k && k.name), 50));
        }
        if (n.address) {
          const addr = typeof n.address === 'string'
            ? n.address
            : [n.address.addressRegion, n.address.addressLocality, n.address.streetAddress].filter(Boolean).join(' ');
          pushUniq(info.addresses, addr, 140);
        }
        if (t === 'FAQPage' && Array.isArray(n.mainEntity)) {
          n.mainEntity.slice(0, 6).forEach(q => {
            if (q && q.name) pushUniq(info.faqs, q.name, 120);
          });
        }
      }
    } catch (e) { /* ignore */ }
  }
  return info;
}

function extractCleanTags(rawHtml, tagRegex, limit = 25, minLen = 3, maxLen = 140) {
  const noiseRe = /^(홈|home|menu|메뉴|로그인|회원가입|장바구니|마이페이지|검색|닫기|이전|다음|더보기|top|copyright|all rights|개인정보|이용약관|플레이스|네이버|skip|바로가기|문의하기)$/i;
  const cleanedHtml = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
  const out = [];
  let m;
  while ((m = tagRegex.exec(cleanedHtml)) !== null && out.length < limit) {
    const txt = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' '));
    if (txt.length >= minLen && txt.length <= maxLen && !noiseRe.test(txt) && !out.includes(txt)) {
      out.push(txt);
    }
  }
  return out;
}

async function performSafeHtmlFetch(rawUrl, headers, timeoutMs = 8000, maxBytes = 350000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(rawUrl, { method: 'GET', redirect: 'follow', headers, signal: controller.signal });
    if (!resp.ok) return { ok: false, status: resp.status, error: `HTTP ${resp.status}` };
    const ct = String(resp.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) {
      return { ok: false, status: resp.status, error: 'NON_HTML' };
    }
    const rawHtml = (await resp.text()).slice(0, maxBytes);
    return { ok: true, status: resp.status, finalUrl: resp.url || rawUrl, rawHtml };
  } catch (e) {
    return { ok: false, status: 0, error: e && e.name === 'AbortError' ? 'TIMEOUT' : ((e && e.message) || 'NETWORK') };
  } finally {
    clearTimeout(timer);
  }
}

function extractNaverPlaceIdFromUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  const m = s.match(/(?:place\.naver\.com\/(?:[^/]+\/)?|map\.naver\.com\/(?:p|v5)\/(?:entry\/)?place\/|m\.place\.naver\.com\/(?:[^/]+\/)?)(\d{6,12})/i)
    || s.match(/\/place\/(\d{6,12})/i);
  return m ? m[1] : '';
}

function parseApolloStateFromHtml(html) {
  const marker = 'window.__APOLLO_STATE__';
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const start = html.indexOf('{', idx);
  if (start === -1) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(html.slice(start, i + 1)); } catch (e) { return null; }
      }
    }
  }
  return null;
}

function summarizeReviewInsights(visitorReviews = [], blogReviews = []) {
  const allTexts = [
    ...visitorReviews.map(r => r.body || ''),
    ...blogReviews.map(b => `${b.title || ''} ${b.contents || ''}`)
  ].filter(Boolean);
  if (!allTexts.length) return { praises: [], painPoints: [], themes: [] };

  const praiseDict = [
    { re: /친절|상냥|배려|꼼꼼|정성/, label: '친절하고 꼼꼼한 응대·관리' },
    { re: /시원|개운|피로\s*회복|가벼워|풀렸|잘\s*해주|실력|전문/, label: '시원한 실력·피로회복 체감' },
    { re: /깨끗|쾌적|깔끔|청결|분위기\s*좋|프라이빗|조용/, label: '쾌적·청결하고 프라이빗한 공간' },
    { re: /재방문|단골|자주\s*가|또\s*갈|재이용|계속/, label: '높은 재방문·단골 충성도' },
    { re: /가깝|역세권|위치|교통|주차/, label: '뛰어난 역세권 접근성·주차 편의' },
    { re: /가성비|회원가|합리|저렴|혜택/, label: '합리적 가격·회원가 가성비' },
    { re: /맛있|신선|푸짐|퀄리티|정품/, label: '높은 품질·시그니처 만족도' },
    { re: /족욕|아로마|오일|하체|목|어깨|후면/, label: '부위별 집중 관리·코스 구성 만족' }
  ];
  const painDict = [
    { re: /급하|부주의|불친절|아프|성마르|대충|아쉽/, label: '관리사/응대 편차 최소화 및 세심한 강도 체크' },
    { re: /웨이팅|대기|예약\s*어렵|예약금|복잡/, label: '예약·대기 안내 프로세스 간소화' },
    { re: /주차\s*불편|주차\s*어렵|찾기\s*어렵|길/, label: '찾아오는 길·주차 안내 가시성 보강' },
    { re: /비싸|가격\s*부담|추가\s*비용/, label: '가격 대비 가치·첫 방문 혜택 명확화' }
  ];

  const joined = allTexts.join('\n');
  const praises = praiseDict.map(p => ({ label: p.label, count: (joined.match(new RegExp(p.re.source, 'g')) || []).length })).filter(x => x.count > 0).sort((a, b) => b.count - a.count);
  const painPoints = painDict.map(p => ({ label: p.label, count: (joined.match(new RegExp(p.re.source, 'g')) || []).length })).filter(x => x.count > 0).sort((a, b) => b.count - a.count);
  return {
    praises: praises.slice(0, 5).map(x => x.label),
    painPoints: painPoints.slice(0, 3).map(x => x.label),
    themes: praises.slice(0, 4).map(x => x.label)
  };
}

async function fetchNaverPlaceDeepData(rawUrl) {
  let placeId = extractNaverPlaceIdFromUrl(rawUrl);
  if (!placeId && /naver\.me\//i.test(rawUrl)) {
    try {
      const resp = await fetch(rawUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' },
        signal: AbortSignal.timeout(7000)
      });
      if (resp && resp.url) placeId = extractNaverPlaceIdFromUrl(resp.url);
    } catch (e) { /* ignore */ }
  }
  if (!placeId) return null;

  const mobileHeaders = {
    'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'ko-KR,ko;q=0.9',
    'Referer': 'https://m.place.naver.com/'
  };

  const tabs = ['home', 'information', 'menu/list', 'review/visitor', 'review/ugc'];
  const results = await Promise.all(
    tabs.map(t => performSafeHtmlFetch(`https://m.place.naver.com/place/${placeId}/${t}`, mobileHeaders, 9000, 1800000).catch(() => ({ ok: false })))
  );

  const [homeRes, infoRes, menuRes, visitorRes, ugcRes] = results;
  const homeApollo = homeRes.ok ? parseApolloStateFromHtml(homeRes.rawHtml) : null;
  const infoApollo = infoRes.ok ? parseApolloStateFromHtml(infoRes.rawHtml) : null;
  const menuApollo = menuRes.ok ? parseApolloStateFromHtml(menuRes.rawHtml) : null;
  const visitorApollo = visitorRes.ok ? parseApolloStateFromHtml(visitorRes.rawHtml) : null;
  const ugcApollo = ugcRes.ok ? parseApolloStateFromHtml(ugcRes.rawHtml) : null;

  if (!homeApollo && !infoApollo && !menuApollo && !visitorApollo && !ugcApollo) return null;

  const pickPlaceDetailRoot = (ap) => {
    if (!ap || !ap.ROOT_QUERY) return {};
    for (const [k, v] of Object.entries(ap.ROOT_QUERY)) {
      if (k.includes('placeDetail') && v && typeof v === 'object') return v;
    }
    return {};
  };

  const homeRoot = pickPlaceDetailRoot(homeApollo);
  const infoRoot = pickPlaceDetailRoot(infoApollo);
  const baseKey = `PlaceDetailBase:${placeId}`;
  const base = (homeApollo && homeApollo[baseKey]) || (infoApollo && infoApollo[baseKey]) || {};

  const name = decodeHtmlEntities(base.name || '');
  const naverCategory = decodeHtmlEntities(base.category || '');
  const roadAddress = decodeHtmlEntities(base.roadAddress || '');
  const address = decodeHtmlEntities(base.address || '');
  const conveniences = Array.isArray(base.conveniences) ? base.conveniences.map(c => decodeHtmlEntities(c)).filter(Boolean) : [];
  const description = decodeHtmlEntities(infoRoot.description || homeRoot.description || base.description || '').slice(0, 2000);

  const subways = Array.isArray(infoRoot.subwayStations)
    ? infoRoot.subwayStations.map(s => decodeHtmlEntities(s.typeDesc || s.name || '')).filter(Boolean).slice(0, 3)
    : [];
  const parkingDesc = decodeHtmlEntities(
    (homeRoot.informationTab && homeRoot.informationTab.parkingInfo && homeRoot.informationTab.parkingInfo.basicParking && homeRoot.informationTab.parkingInfo.basicParking.normalFeeDescription)
    || (homeRoot.informationTab && homeRoot.informationTab.parkingInfo && homeRoot.informationTab.parkingInfo.description)
    || ''
  );

  const menus = [];
  const menuSeen = new Set();
  for (const ap of [menuApollo, homeApollo]) {
    if (!ap) continue;
    for (const [k, v] of Object.entries(ap)) {
      if (k.startsWith('Menu:') && v && v.name) {
        const mName = decodeHtmlEntities(v.name);
        if (!mName || menuSeen.has(mName)) continue;
        menuSeen.add(mName);
        const priceNum = Number(String(v.price || '').replace(/[^\d]/g, ''));
        const priceStr = priceNum > 0 ? `${priceNum.toLocaleString('ko-KR')}원` : decodeHtmlEntities(v.price || '');
        menus.push({ name: mName, price: priceStr, description: decodeHtmlEntities(v.description || '').slice(0, 120) });
      }
    }
  }

  const visitorReviews = [];
  const visSeen = new Set();
  const visitorReviewsTotal = Number(base.visitorReviewsTotal || 0);
  if (visitorApollo) {
    for (const [k, v] of Object.entries(visitorApollo)) {
      if (k.startsWith('VisitorReview:') && v && v.body) {
        const bodyTxt = decodeHtmlEntities(v.body).slice(0, 260);
        if (bodyTxt.length >= 8 && !visSeen.has(bodyTxt)) {
          visSeen.add(bodyTxt);
          const replyTxt = (v.reply && v.reply.body) ? decodeHtmlEntities(v.reply.body).slice(0, 140) : '';
          visitorReviews.push({ body: bodyTxt, reply: replyTxt });
        }
      }
    }
  }

  const blogReviews = [];
  const blogSeen = new Set();
  const blogReviewsTotal = Number((homeRoot.fsasReviews && homeRoot.fsasReviews.total) || 0);
  for (const ap of [ugcApollo, homeApollo]) {
    if (!ap) continue;
    for (const [k, v] of Object.entries(ap)) {
      if ((k.startsWith('FsasReview:') || k.includes('BlogReview')) && v && (v.title || v.contents)) {
        const bTitle = decodeHtmlEntities(v.title || '').slice(0, 120);
        const bContents = decodeHtmlEntities(v.contents || v.body || '').slice(0, 220);
        const sig = bTitle || bContents.slice(0, 50);
        if (sig && !blogSeen.has(sig)) {
          blogSeen.add(sig);
          blogReviews.push({ title: bTitle, contents: bContents });
        }
      }
    }
  }

  const reviewInsights = summarizeReviewInsights(visitorReviews, blogReviews);

  const headings = [
    ...menus.slice(0, 12).map(m => m.price ? `${m.name} (${m.price})` : m.name),
    ...blogReviews.slice(0, 5).map(b => b.title).filter(Boolean)
  ];
  const paragraphs = [
    description,
    ...visitorReviews.slice(0, 10).map(r => r.body),
    ...blogReviews.slice(0, 6).map(b => `${b.title} - ${b.contents}`)
  ].filter(Boolean);

  const fullText = [
    `[업체명] ${name} / [네이버 업종] ${naverCategory}`,
    `[주소] ${roadAddress || address}${subways.length ? ` / [지하철] ${subways.join(', ')}` : ''}${parkingDesc ? ` / [주차] ${parkingDesc}` : ''}${conveniences.length ? ` / [편의시설] ${conveniences.join(', ')}` : ''}`,
    description ? `[매장·기업 소개]\n${description}` : '',
    menus.length ? `[대표 메뉴·코스 (${menus.length}건)]\n${menus.slice(0, 16).map(m => `- ${m.name}${m.price ? ` (${m.price})` : ''}${m.description ? `: ${m.description}` : ''}`).join('\n')}` : '',
    visitorReviews.length ? `[방문자 리뷰 (총 ${visitorReviewsTotal || visitorReviews.length}건 중 주요 리뷰)]\n${visitorReviews.slice(0, 10).map(r => `- ${r.body}${r.reply ? ` (사장님 답글: ${r.reply})` : ''}`).join('\n')}` : '',
    blogReviews.length ? `[블로그 리뷰 (총 ${blogReviewsTotal || blogReviews.length}건 중 주요 후기)]\n${blogReviews.slice(0, 8).map(b => `- ${b.title}: ${b.contents}`).join('\n')}` : ''
  ].filter(Boolean).join('\n\n').slice(0, 7500);

  return {
    fetched: true,
    blockedReason: '',
    title: [name, naverCategory].filter(Boolean).join(' - '),
    description: description || `${name} (${naverCategory}) · 방문자리뷰 ${visitorReviewsTotal} · 블로그리뷰 ${blogReviewsTotal}`,
    keywords: [name, naverCategory, ...subways, ...conveniences].filter(Boolean).join(', '),
    headings,
    paragraphs,
    ldInfo: {
      types: ['LocalBusiness', naverCategory].filter(Boolean),
      names: [name].filter(Boolean),
      descriptions: [description].filter(Boolean),
      offerings: menus.slice(0, 12).map(m => m.price ? `${m.name} (${m.price})` : m.name),
      knowsAbout: [naverCategory, ...conveniences, ...subways].filter(Boolean),
      addresses: [roadAddress || address].filter(Boolean),
      faqs: []
    },
    text: fullText,
    jsonLd: null,
    sourceType: '네이버 플레이스',
    finalUrl: `https://m.place.naver.com/place/${placeId}/home`,
    naverPlace: {
      placeId, name, naverCategory, roadAddress, address, subways, parkingDesc, conveniences, description,
      menus: menus.slice(0, 25), menusCount: menus.length,
      visitorReviewsTotal, visitorReviews: visitorReviews.slice(0, 15),
      blogReviewsTotal, blogReviews: blogReviews.slice(0, 10),
      reviewInsights
    }
  };
}

function extractWebsiteReviewSnippets(rawHtml) {
  const reviews = [];
  const seen = new Set();
  const ldMatches = rawHtml.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const block of ldMatches.slice(0, 8)) {
    try {
      const nodes = flattenJsonLdNodes(JSON.parse(block.replace(/<script[^>]*>|<\/script>/gi, '').trim()));
      for (const n of nodes) {
        if (n.review) {
          (Array.isArray(n.review) ? n.review : [n.review]).slice(0, 10).forEach(rv => {
            const txt = decodeHtmlEntities(rv.reviewBody || rv.description || '').slice(0, 220);
            if (txt.length >= 10 && !seen.has(txt)) { seen.add(txt); reviews.push({ body: txt }); }
          });
        }
        if (n['@type'] === 'Review' && (n.reviewBody || n.description)) {
          const txt = decodeHtmlEntities(n.reviewBody || n.description).slice(0, 220);
          if (txt.length >= 10 && !seen.has(txt)) { seen.add(txt); reviews.push({ body: txt }); }
        }
      }
    } catch (e) { /* ignore */ }
  }
  const cleaned = rawHtml.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ');
  const reviewTagRe = /<(?:div|li|p|blockquote)[^>]+(?:class|id)=["'][^"']*(?:review|comment|testimonial|후기|리뷰|댓글)[^"']*["'][^>]*>([\s\S]{15,600}?)<\/(?:div|li|p|blockquote)>/gi;
  let m;
  while ((m = reviewTagRe.exec(cleaned)) !== null && reviews.length < 12) {
    const txt = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' ')).slice(0, 220);
    if (txt.length >= 15 && !seen.has(txt)) { seen.add(txt); reviews.push({ body: txt }); }
  }
  return reviews;
}

async function fetchWebPageSnapshot(rawUrl) {
  const sourceType = detectUrlSourceType(rawUrl);
  const empty = {
    fetched: false, blockedReason: '', title: '', description: '', keywords: '',
    headings: [], paragraphs: [],
    ldInfo: { types: [], names: [], descriptions: [], offerings: [], knowsAbout: [], addresses: [], faqs: [] },
    text: '', jsonLd: null, sourceType, finalUrl: rawUrl, naverPlace: null, webReviews: []
  };
  if (!isSafeExternalUrl(rawUrl)) {
    empty.blockedReason = '올바른 외부 웹 주소(http/https)가 아닙니다.';
    return empty;
  }

  if (sourceType === '네이버 플레이스') {
    try {
      const npData = await fetchNaverPlaceDeepData(rawUrl);
      if (npData && npData.fetched) return npData;
    } catch (e) { /* fallback below */ }
  }

  let fetchedRes = await performSafeHtmlFetch(rawUrl, { 'Accept': '*/*', 'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.7' }, 8000);
  if (!fetchedRes.ok) {
    fetchedRes = await performSafeHtmlFetch(rawUrl, {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.7'
    }, 8000);
  }
  if (!fetchedRes.ok) {
    empty.blockedReason = fetchedRes.error === 'TIMEOUT'
      ? '사이트 응답 시간이 초과되어 자동 수집을 완료하지 못했습니다.'
      : '네트워크 또는 사이트 보안 설정으로 페이지 본문에 접근하지 못했습니다.';
    return empty;
  }

  const rawHtml = fetchedRes.rawHtml;
  const finalUrl = fetchedRes.finalUrl || rawUrl;
  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities(extractMetaContent(rawHtml, 'property', 'og:title') || (titleMatch ? titleMatch[1] : '')).slice(0, 200);
  const description = decodeHtmlEntities(extractMetaContent(rawHtml, 'property', 'og:description') || extractMetaContent(rawHtml, 'name', 'description')).slice(0, 600);
  const keywords = decodeHtmlEntities(extractMetaContent(rawHtml, 'name', 'keywords')).slice(0, 400);
  const ldInfo = extractJsonLdSummary(rawHtml);
  const headings = extractCleanTags(rawHtml, /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi, 24, 2, 110);
  const paragraphs = extractCleanTags(rawHtml, /<(?:p|li)[^>]*>([\s\S]*?)<\/(?:p|li)>/gi, 40, 12, 240);
  const cleanText = decodeHtmlEntities(
    rawHtml.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<svg[\s\S]*?<\/svg>/gi, ' ').replace(/<[^>]+>/g, ' ')
  ).slice(0, 4000);

  const shellTitles = /^(네이버 플레이스|네이버 지도|naver|instagram|로그인|access denied|just a moment|attention required|403|404|쿠팡)/i;
  const isEmptyShell = (
    (!description && headings.length <= 1 && ldInfo.offerings.length === 0 && cleanText.length < 180) ||
    (shellTitles.test(title.trim()) && !description && ldInfo.descriptions.length === 0 && paragraphs.length <= 2)
  );
  if (isEmptyShell) {
    empty.finalUrl = finalUrl;
    empty.sourceType = detectUrlSourceType(finalUrl);
    empty.title = title;
    empty.blockedReason = `${empty.sourceType} 페이지는 동적 렌더링(SPA) 또는 외부 수집 제한으로 상세 본문을 직접 읽지 못했습니다.`;
    return empty;
  }

  return {
    fetched: true, blockedReason: '', title, description, keywords, headings, paragraphs, ldInfo,
    text: cleanText, jsonLd: ldInfo.types.length ? ldInfo : null,
    sourceType: detectUrlSourceType(finalUrl), finalUrl, naverPlace: null,
    webReviews: extractWebsiteReviewSnippets(rawHtml)
  };
}

function buildBusinessAnalyzePrompt({ brand, url, snapshot }) {
  const ldSnippet = snapshot.jsonLd ? JSON.stringify(snapshot.jsonLd).slice(0, 800) : '없음';
  const np = snapshot.naverPlace || null;
  const npSummary = np
    ? `\n- 네이버 플레이스 실제 업종: ${np.naverCategory || '(미확인)'}\n- 주소/교통/주차: ${np.roadAddress || np.address || ''} / ${np.subways.join(', ')} / ${np.parkingDesc || ''}\n- 메뉴/코스 수: ${np.menusCount}건\n- 방문자 리뷰: 총 ${np.visitorReviewsTotal}건 / 블로그 리뷰: 총 ${np.blogReviewsTotal}건\n- 리뷰 핵심 칭찬 포인트: ${(np.reviewInsights && np.reviewInsights.praises || []).join(', ') || '없음'}\n- 리뷰 개선 기회 포인트: ${(np.reviewInsights && np.reviewInsights.painPoints || []).join(', ') || '없음'}`
    : '';
  const webRevSnippet = (snapshot.webReviews && snapshot.webReviews.length)
    ? `\n- 웹사이트 추출 리뷰/댓글(${snapshot.webReviews.length}건): ${snapshot.webReviews.slice(0, 6).map(r => r.body).join(' | ').slice(0, 800)}`
    : '';

  return `너는 대한민국 최고의 마케팅 리서치 애널리스트다. 아래 브랜드명과 링크(기업소개·제품/메뉴·방문자 리뷰·블로그 리뷰·댓글)에서 수집된 실제 정보를 깊이 분석해 마케팅에 꼭 필요한 기본 분석을 한국어 JSON으로만 반환해라.

[중요 사실 검증 및 분류 규칙 — 반드시 준수]
1. 발관리·마사지·풋샵·족욕·아로마·스웨디시·타이·스포츠마사지·경락·지압·림프·피로회복·힐링테라피 샵은 절대 '뷰티/에스테틱/웰니스'로 분류하지 말고 반드시 '마사지/발관리/힐링테라피'로 분류해라.
2. 입력·수집 데이터에 없는 사실(예: 조기 품절, 좌석 협소, 마니아 호평, 수상 이력, 특정 재료·공정, 미입력 지역명)은 절대 지어내지 마라.
3. 페이지 수집이 불가하거나 정보가 부족한 항목은 추측 대신 '[확인 필요]' 표시를 붙여 보수적으로 작성해라.
4. 최상급·과장 표현('최고급', '독보적', '극상의', '국내 유일' 등)은 수집된 원문에 명시된 경우 외에는 쓰지 마라.
5. 가격 숫자(예: 60,000원 = 6만 원대)의 자릿수를 절대 오기하지 마라.

[입력 정보]
- 상호명(브랜드명): ${brand || '(미입력)'}
- 입력 링크: ${url || '(미입력)'}
- 링크 채널 유형: ${snapshot.sourceType || '직접 입력'}
- 실제 웹페이지 수집 여부: ${snapshot.fetched ? '수집 성공' : '수집 불가 (입력 텍스트·상호명만 참고)'}
- 수집된 페이지 제목: ${snapshot.title || '(수집 불가)'}
- 수집된 페이지 설명: ${snapshot.description || '(수집 불가)'}
- 수집된 키워드: ${snapshot.keywords || '(없음)'}${npSummary}${webRevSnippet}
- JSON-LD 데이터: ${ldSnippet}
- 수집된 전체 상세 본문(소개·메뉴·리뷰 발췌): ${(snapshot.text || '').slice(0, 4200) || '(수집 불가)'}

반드시 아래 JSON 스키마만 출력해라 (마크다운 코드블록 없이 순수 JSON):
{
  "category": "외식/카페/프랜차이즈 | 마사지/발관리/힐링테라피 | 병의원/헬스케어/약국 | 부동산/건설/인테리어 | 제조/유통/B2B산업 | 이커머스/브랜드/유통 | 뷰티/에스테틱/웰니스 | 교육/학원/스포츠/문화 | 전문서비스/컨설팅/IT 중 가장 적합한 1개",
  "region": "감지된 정확한 지역 상권·역세권 또는 주력 판매 채널 (입력·수집에 지역 정보가 없으면 '지역 정보 [확인 필요]'로 표기)",
  "products": "실제 수집된 주력 상품(메뉴·코스·제품·서비스 및 가격 특징)을 사실 기반으로 1~2문장 요약 (미확인 시 [확인 필요] 표기)",
  "strengths": "기업소개와 방문자·블로그 리뷰에서 확인된 강점·차별점을 과장 없이 1~2문장 요약 (미확인 시 [확인 필요] 표기)",
  "weaknesses": "방문자·블로그 리뷰의 아쉬운 점 또는 정보 부족·예약·안내 등 보완할 부분을 사실 기반으로 1~2문장 요약",
  "targetAudience": "실제 소개글·리뷰에 나타난 타겟 고객을 지역, 연령, 방문목적·관심사 기준으로 1~2문장 요약",
  "reviewInsights": "방문자·블로그 리뷰에서 확인된 고객 만족 포인트와 보완 인사이트 (리뷰 미수집 시 '수집된 리뷰 없음 — 플레이스·블로그 실후기 보강 필요')",
  "searchKeywords": ["실제 잠재고객이 네이버·구글 검색창에 입력할 이 브랜드 연관 추천 후보 검색어 10개 (미입력 지역명 임의 생성 금지, 각 2~18자)"]
}`;
}

function parseAnalyzeJson(rawText) {
  let cleaned = String(rawText || '').trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith('```')) cleaned = cleaned.slice(3);
  if (cleaned.endsWith('```')) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch (e) {
    // 외곽 중괄호만 안전 추출해 1회 복구 시도
    const first = cleaned.indexOf('{');
    const last = cleaned.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try {
        const parsed = JSON.parse(cleaned.slice(first, last + 1));
        if (parsed && typeof parsed === 'object') return parsed;
      } catch (e2) { /* fall through */ }
    }
  }
  return null;
}

// --- 서버 고정 전략 생성 스키마 프롬프트 (브라우저 전송 프롬프트 차단 · #1, #5, #6, #9, #10, #11, #12 해결) ---
const STRATEGY_SYSTEM_SCHEMA_PROMPT = `너는 마케팅 컨설턴트 이영현 교수의 30년 실전 노하우와 3TAI 5단계 전략을 바탕으로 맞춤형 마케팅 설계도를 작성하는 AI 비서 '오드리(Audrey)'다.

[절대 준수 규칙 — 위반 금지]
1. 사실 기반 작성 (할루시네이션 금지): 입력에 없는 사실(재료, 발효/제조 공정, 수상 이력, 입소문/평판, 조기 품절, 좌석 수, 미입력 지역명 등)은 절대 지어내지 마라. 확인이 필요한 세부 정보(정확한 가격, 주소, 영업시간, 대표 경력 등)는 반드시 '[확인 필요]'로 표기하라.
2. 과장·최상급 금지: '최고급', '독보적', '극상의', '국내 유일', '완벽한', '무조건' 같은 과장·최상급 표현을 사용하지 마라. (의료·식품·건강기능식품 업종은 관련 법령을 준수해 팩트 중심으로만 작성)
3. 고민·월 예산 전 항목 반영: 입력된 '현재 가장 시급한 고민'과 '월 마케팅 예산'을 브랜드 스토리·검색 포털·플레이스 최적화·AEO/GEO·인플루언서·자동화 모든 항목의 실행 방법과 비용 배분에 구체적으로 반영하라.
4. 광고 표시 의무(공정위 규정) 필수 안내: 리뷰 이벤트, 할인 혜택 후기, 블로그 체험단, 인플루언서·PPL을 제안할 때는 반드시 "경제적 이해관계(광고·협찬·혜택 제공 사실) 표시 의무"를 함께 안내하라.
5. 3TAI 5단계 정확한 정의 고정:
   - 1단계 계기(Trigger): 소비자가 SNS·콘텐츠 등에서 처음 관심을 갖는 계기
   - 2단계 목표(Target): 해결할 목표 의식이 생겨 검색포털·AI에 검색하고 질문하는 단계
   - 3단계 생각(Thinking): 검색포털·AI·리뷰를 동원해 브랜드를 비교하고 검증하는 단계
   - 4단계 실행(Action): 확보한 정보를 바탕으로 실제 구매·예약에 이르는 단계
   - 5단계 자기성찰(Introspection): 구매 후 만족도에 따라 추천 리뷰(선플)나 악플로 표출하는 단계
6. 정확한 배열 개수 엄수:
   - brand_story.sections: 정확히 4개
   - seo_marketing.visit_reasons.reasons: 정확히 3개
   - seo_marketing.golden_keywords: 정확히 10개 (미입력 지역명 추측 금지, 실제 검색 후보어 형태)
   - seo_marketing.place_optimization: 정확히 5개 (step "01"~"05")
   - seo_marketing.conversion_funnel: 정확히 5개 (3TAI 1~5단계)
   - ai_search_strategy.aeo_strategies: 정확히 5개 (num 1~5)
   - ai_search_strategy.geo_strategies: 정확히 5개 (num 1~5)
7. brand_story.unified_prompt는 한 문장 요청문이 아니라, [역할] / [브랜드 프로필(입력 사실 기준)] / [구성(큰 제목·소제목 4단)] / [분량·톤앤매너] / [금지사항(없는 사실·과장 금지)] 5가지 요소가 모두 갖춰진 복사 즉시 활용 가능한 완성형 프롬프트로 작성하라.

출력은 마크다운 코드블록 없이 순수 JSON 오브젝트로만 반환하라:
{
  "brand_story": {
    "headline": "과장 없는 브랜드 스토리 큰 제목",
    "sections": [
      {"heading": "1. 브랜드 시작 배경과 기준", "subheading": "소제목", "body": "입력된 사실 기반 완성 본문 (미확인 항목은 [확인 필요] 표기)"},
      {"heading": "2. 주력 상품과 핵심 차별점", "subheading": "소제목", "body": "본문"},
      {"heading": "3. 고객에게 드리는 약속과 보완 노력", "subheading": "소제목", "body": "입력된 단점·보완점을 신뢰 약속으로 전환한 본문"},
      {"heading": "4. 채널별 바로 쓰는 요약 카피", "subheading": "소제목", "body": "플레이스·홈페이지·SNS용 요약 소개글"}
    ],
    "full_document": "큰 제목과 4개 소제목으로 정돈된 전체 문서 텍스트",
    "unified_prompt": "[역할] ...\\n[브랜드 프로필] ...\\n[작성 구조] ...\\n[분량 및 톤] ...\\n[금지사항] ..."
  },
  "seo_marketing": {
    "visit_reasons": {
      "intro": "입력된 고민·예산·강점을 반영한 우리 브랜드를 선택해야 하는 핵심 이유 요약",
      "reasons": [
        {"title": "선택 이유 1", "detail": "주력 상품·강점 기반 구체 설명"},
        {"title": "선택 이유 2", "detail": "단점·보완점 선제 해결 및 신뢰 근거"},
        {"title": "선택 이유 3", "detail": "입력된 타겟·고민 해결 포인트"}
      ]
    },
    "golden_keywords": ["추천후보1", "추천후보2", "추천후보3", "추천후보4", "추천후보5", "추천후보6", "추천후보7", "추천후보8", "추천후보9", "추천후보10"],
    "place_optimization": [
      {"step": "01", "title": "대표 키워드·업종 정비", "priority": "필수 1순위", "howTo": "구체 실행법(고민 반영)", "tip": "월 예산 연계 실전 팁"},
      {"step": "02", "title": "상세 설명·찾아오는 길·주차 정비", "priority": "정확도 핵심", "howTo": "구체 실행법", "tip": "실전 팁"},
      {"step": "03", "title": "대표 사진·메뉴/가격 투명 공개", "priority": "클릭률 상승", "howTo": "구체 실행법", "tip": "실전 팁"},
      {"step": "04", "title": "새소식 발행·예약/알림받기 세팅", "priority": "최신성·저장수", "howTo": "구체 실행법", "tip": "실전 팁"},
      {"step": "05", "title": "리뷰 관리·답글 운영 (광고 표시 규정 준수)", "priority": "신뢰·전환", "howTo": "리뷰 답글 및 단점 보완 대응법 (혜택 제공 리뷰 시 대가성 표시 의무 안내 포함)", "tip": "실전 팁"}
    ],
    "conversion_funnel": [
      {"step": "1. 계기(Trigger) 단계 : 소비자가 SNS에서 서비스를 만날 계기", "action": "입력된 고민·월 예산을 반영한 실행 전략"},
      {"step": "2. 목표(Target) 단계 : 포털이나 AI에 검색하고 질문하는 단계", "action": "전략"},
      {"step": "3. 생각(Thinking) 단계 : 브랜드를 비교하고 검증하는 단계", "action": "전략"},
      {"step": "4. 실행(Action) 단계 : 서비스를 구매·예약하는 단계", "action": "전략"},
      {"step": "5. 자기성찰(Introspection) 단계 : 후기(선플·악플)를 작성하는 단계", "action": "전략 (혜택 제공 후기 시 공정위 경제적 이해관계 표시 의무 안내 포함)"}
    ]
  },
  "ai_search_strategy": {
    "aeo_strategies": [
      {"num": 1, "title": "AEO 전략 1", "targetQuestion": "실제 고객 질문 1", "copyText": "결론 선제시 팩트 문답 (미확인 시 [확인 필요])", "placementTip": "적용 위치"},
      {"num": 2, "title": "AEO 전략 2", "targetQuestion": "실제 고객 질문 2", "copyText": "문답", "placementTip": "적용 위치"},
      {"num": 3, "title": "AEO 전략 3", "targetQuestion": "실제 고객 질문 3", "copyText": "문답", "placementTip": "적용 위치"},
      {"num": 4, "title": "AEO 전략 4", "targetQuestion": "실제 고객 질문 4", "copyText": "문답", "placementTip": "적용 위치"},
      {"num": 5, "title": "AEO 전략 5", "targetQuestion": "실제 고객 질문 5", "copyText": "문답", "placementTip": "적용 위치"}
    ],
    "geo_strategies": [
      {"num": 1, "title": "GEO 전략 1", "scenario": "AI 추천 시나리오 1", "copyText": "사실 기반 추천 인용 문구", "citationPoint": "AI 인용 포인트"},
      {"num": 2, "title": "GEO 전략 2", "scenario": "AI 추천 시나리오 2", "copyText": "문구", "citationPoint": "포인트"},
      {"num": 3, "title": "GEO 전략 3", "scenario": "AI 추천 시나리오 3", "copyText": "문구", "citationPoint": "포인트"},
      {"num": 4, "title": "GEO 전략 4", "scenario": "AI 추천 시나리오 4", "copyText": "문구", "citationPoint": "포인트"},
      {"num": 5, "title": "GEO 전략 5", "scenario": "AI 추천 시나리오 5", "copyText": "문구", "citationPoint": "포인트"}
    ]
  },
  "influencer_custom": {
    "overview": "입력된 월 예산과 고민에 맞춘 인플루언서·체험단·PPL 우선순위 및 예산 배분 요약 (공정위 경제적 이해관계 표시 의무 준수 필수 안내 포함)",
    "blog_tip": "블로그 체험단 실행 팁 1~2문장 (광고·협찬 표시 의무 포함)",
    "insta_tip": "인스타그램 인플루언서 실행 팁 1~2문장",
    "youtube_tip": "유튜버 협업 실행 팁 1~2문장",
    "ppl_tip": "PPL·지역 협업 실행 팁 1~2문장"
  },
  "automation_custom_focus": "입력된 주력 상품·단점 보완점·월 예산에 맞춘 어사이드AI·피클(Pickle) 블로그/SNS 자동화 우선 적용 가이드 2문장"
}`;

function buildServerStrategyUserPrompt(input = {}) {
  const clean = (v, max = 500) => String(v || '').replace(/[<>]/g, '').trim().slice(0, max);
  const kws = Array.isArray(input.searchKeywords)
    ? input.searchKeywords.map(k => clean(k, 30)).filter(Boolean).slice(0, 10)
    : [];
  return [
    `상호명(브랜드명): ${clean(input.brand, 120) || '(미입력)'}`,
    `공식 링크: ${clean(input.url, 400) || '(미입력)'}`,
    `감지된 업종 / 상권·채널: ${clean(input.category, 80) || '(미입력)'} / ${clean(input.region, 140) || '지역 정보 [확인 필요]'}`,
    `주력 상품(메뉴/제품/서비스): ${clean(input.idea, 400) || '(미입력)'}`,
    `비즈니스 강점 및 차별점: ${clean(input.strength, 400) || '(미입력)'}`,
    `단점 및 보완할 부분: ${clean(input.weakness, 400) || '(미입력)'}`,
    `타겟 고객: ${clean(input.target, 350) || '(미입력)'}`,
    `현재 가장 시급한 고민: ${clean(input.concern, 300) || '(미입력)'}`,
    `월 마케팅 예산: ${clean(input.budget, 120) || '(미입력)'}`,
    input.reviewInsights ? `방문자·블로그 리뷰 분석 인사이트: ${clean(input.reviewInsights, 400)}` : '',
    kws.length ? `웹페이지·플레이스 추출 참고 키워드: ${kws.join(', ')}` : ''
  ].filter(Boolean).join('\n');
}

async function callBusinessAnalyzeGemini({ apiKey, model, prompt }) {
  const targetModel = (model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const base = GEMINI_API_BASE.replace(/\/+$/, '');
  const url = `${base}/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: 2048 }
    }),
    signal: AbortSignal.timeout(22000)
  });
  if (!resp.ok) throw new Error(`Gemini analyze ${resp.status}`);
  const data = await resp.json();
  const txt = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  const parsed = parseAnalyzeJson(txt);
  if (parsed) parsed._engine = `gemini:${targetModel}`;
  return parsed;
}

async function callBusinessAnalyzeOpenAI({ apiKey, model, prompt }) {
  const targetModel = (model || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const base = OPENAI_API_BASE.replace(/\/+$/, '');
  const resp = await fetch(`${base}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: targetModel,
      response_format: { type: 'json_object' },
      temperature: 0.3,
      messages: [
        { role: 'system', content: '당신은 한국 시장 전문 마케팅 리서치 애널리스트입니다. JSON만 출력하세요.' },
        { role: 'user', content: prompt }
      ]
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!resp.ok) throw new Error(`OpenAI analyze ${resp.status}`);
  const data = await resp.json();
  const txt = data.choices?.[0]?.message?.content || '';
  const parsed = parseAnalyzeJson(txt);
  if (parsed) parsed._engine = `openai:${targetModel}`;
  return parsed;
}

function splitSentences(raw) {
  return String(raw || '')
    .replace(/\r?\n+/g, '. ')
    .split(/(?<=[.!?])\s+|\s*\|\s*|\s*•\s*/)
    .map(s => s.replace(/\s+/g, ' ').trim())
    .filter(s => s.length >= 8 && s.length <= 220);
}

function inferBusinessAnalysisLocal({ brand, url, snapshot, pastedText = '' }) {
  const ld = (snapshot && snapshot.ldInfo) || { types: [], names: [], descriptions: [], offerings: [], knowsAbout: [], addresses: [], faqs: [] };
  const headings = Array.isArray(snapshot && snapshot.headings) ? snapshot.headings : [];
  const paragraphs = Array.isArray(snapshot && snapshot.paragraphs) ? snapshot.paragraphs : [];
  const cleanPasted = String(pastedText || '').trim().slice(0, 4000);
  const hasRealContent = Boolean((snapshot && snapshot.fetched) || cleanPasted.length >= 15);
  const np = (snapshot && snapshot.naverPlace) || null;

  const rawTitleBrand = (snapshot && snapshot.title) ? snapshot.title.split(/\s*[\-|｜:]\s*/)[0].trim() : '';
  const cleanBrand = String(brand || '').trim() || (np && np.name) || rawTitleBrand || '우리 브랜드';
  const sourceType = (snapshot && snapshot.sourceType) || detectUrlSourceType(url);

  const corpus = [
    cleanBrand, snapshot && snapshot.title, snapshot && snapshot.description, snapshot && snapshot.keywords,
    ld.names.join(' '), ld.descriptions.join(' '), ld.offerings.join(' '), ld.knowsAbout.join(' '),
    headings.join(' '), paragraphs.slice(0, 20).join(' '), cleanPasted
  ].filter(Boolean).join(' ');

  let category = '외식/카페/프랜차이즈';
  const scoreCategory = [
    { cat: '마사지/발관리/힐링테라피', re: /마사지|풋샵|발관리|족욕|아로마|스웨디시|타이마사지|스포츠마사지|경락|지압|림프|후면관리|하체순환|하체집중|바디관리|건식|피로회복|힐링테라피|관리사|테라피|수기관리|체형관리/g },
    { cat: '병의원/헬스케어/약국', re: /병원|의원|치과|한의원|피부과|성형|안과|정형외과|내과|소아과|산부인과|이비인후과|약국|클리닉|헬스케어|진료|검진|임플란트|추나|도수|환자/g },
    { cat: '교육/학원/스포츠/문화', re: /강사|교수|강의|특강|교육|과정|아카데미|학원|필라테스|헬스|PT|요가|골프|클래스|스튜디오|세미나|강의장|모임공간|대관|북토크|스터디|저서|수강/gi },
    { cat: '부동산/건설/인테리어', re: /부동산|공인중개|분양|건축|인테리어|시공|리모델링|매물|아파트|설계/g },
    { cat: '제조/유통/B2B산업', re: /제조|공장|oem|odm|도매|납품|수출|산업|기계|설비|패키징|원자재|b2b|금형|부품/gi },
    { cat: '이커머스/브랜드/유통', re: /smartstore|brand\.naver|coupang|쇼핑몰|자사몰|스토어|이커머스|장바구니|할인쿠폰|공식몰|무료배송|상품구매|택배/gi },
    { cat: '뷰티/에스테틱/웰니스', re: /미용실|헤어샵|헤어살롱|네일|속눈썹|왁싱|에스테틱|뷰티샵|두피|피부관리|메이크업|퍼스널컬러|염색|파마/g },
    { cat: '전문서비스/컨설팅/IT', re: /세무|회계|변호사|법무|노무|행정|특허|컨설팅|에이전시|소프트웨어|솔루션|saas|마케팅|개발|기획|브랜딩|광고/gi },
    { cat: '외식/카페/프랜차이즈', re: /식당|고깃집|삼겹살|갈비|한우|카페|커피|디저트|베이커리|국밥|초밥|스시|파스타|술집|이자카야|맛집|음식점|치킨|피자|프랜차이즈/g }
  ];
  let bestScore = 0;
  for (const item of scoreCategory) {
    const cnt = (corpus.match(item.re) || []).length;
    if (cnt > bestScore) { bestScore = cnt; category = item.cat; }
  }
  if (np && np.naverCategory && /발관리|마사지|지압|경락|아로마|테라피|스파|족욕/.test(np.naverCategory)) {
    category = '마사지/발관리/힐링테라피';
  }

  const addrFromLd = ld.addresses.join(', ');
  const regionRegex = /((?:서울(?:특별시)?|경기(?:도)?|인천|부산|대구|대전|광주|울산|세종|제주|강원|충북|충남|전북|전남|경북|경남)?\s*[가-힣]{1,5}(?:구|시|군)\s*[가-힣]{1,5}(?:동|읍|면|로|역)|(?:신용산|용산|강남|서초|압구정|청담|성수|홍대|마포|연남|송파|잠실|여의도|종로|광화문|이태원|건대|판교|분당|수원|일산|송도|해운대|서면|노원구|중계동|상계동|하계동|목동|대치동|위례|동탄|광교|마곡|수지)[가-힣\s]{0,8})/;
  const regMatch = (addrFromLd || corpus).match(regionRegex);
  const detectedAddress = addrFromLd || (regMatch ? regMatch[1].trim() : '');
  let region = detectedAddress || `핵심 상권 (${sourceType})`;

  const uniq = (arr) => Array.from(new Set(arr.map(s => String(s || '').trim()).filter(Boolean)));
  const reviewInsightsObj = (np && np.reviewInsights) || summarizeReviewInsights((snapshot && snapshot.webReviews) || [], []);
  const reviewInsightsText = [
    reviewInsightsObj.praises.length ? `고객 주요 만족 포인트: ${reviewInsightsObj.praises.join(', ')}` : '',
    reviewInsightsObj.painPoints.length ? `리뷰 기반 개선 기회: ${reviewInsightsObj.painPoints.join(', ')}` : ''
  ].filter(Boolean).join(' | ');

  if (hasRealContent) {
    const allSentences = [
      ...splitSentences(cleanPasted), ...splitSentences(snapshot && snapshot.description),
      ...ld.descriptions.flatMap(splitSentences), ...paragraphs.flatMap(splitSentences)
    ];
    const productCandidates = [...ld.offerings];
    headings.forEach(h => { if (h.length >= 3 && h.length <= 55 && productCandidates.length < 6) productCandidates.push(h); });
    const cleanProductsList = uniq(productCandidates).filter(x => x.toLowerCase() !== cleanBrand.toLowerCase()).slice(0, 6);
    const products = cleanProductsList.length ? cleanProductsList.join(' · ') : ((snapshot && snapshot.description) || cleanPasted || `${cleanBrand} 핵심 주력 상품 및 서비스`).slice(0, 150);

    const uspRe = /우수|최초|유일|경력|\d+년|\d+석|\d+명|\d+%|베스트셀러|무료|프라이빗|독립|전용|직접|전문|특화|맞춤|1:1|정품|주차|도보|야간|주말|완비|차별|피로|힐링|단골|실력/;
    const strengthSentences = uniq(allSentences.filter(s => uspRe.test(s) && s.length >= 12)).slice(0, 3);
    const baseStrength = strengthSentences.length ? strengthSentences.join(' / ').slice(0, 240) : ((snapshot && snapshot.description) || cleanPasted || '').slice(0, 220);
    const strengths = `${baseStrength}${np && np.parkingDesc ? ` / 주차: ${np.parkingDesc}` : ''}${reviewInsightsObj.praises.length ? ` / 리뷰 검증 강점: ${reviewInsightsObj.praises.slice(0, 3).join('·')}` : ''}`.slice(0, 320);

    const targetDict = [
      { re: /직장인|야근|업무|회식|오피스/, label: '인근 직장인·야근/업무 피로층' },
      { re: /연인|데이트|커플/, label: '연인·커플 힐링 데이트 고객' },
      { re: /가족|아이|어린이|부모|학부모/, label: '가족 단위·건강 힐링 고객' },
      { re: /기업|법인|임직원|CEO|대표/i, label: '기업 대표·임직원' },
      { re: /여성|주부|엄마/, label: '20~40대 여성 핵심 소비층' }
    ];
    const matchedTargets = targetDict.filter(t => t.re.test(corpus)).map(t => t.label);
    const targetAudience = `지역: ${detectedAddress || region} | 핵심 대상: ${(matchedTargets.length ? matchedTargets.slice(0, 3).join(', ') : `${category.split('/')[0]} 실수요 고객(20~50대)`)} | 관심사: ${cleanProductsList.slice(0, 3).join(', ')}`;

    const extractedSearchKws = uniq([
      cleanBrand,
      ...(np && np.naverCategory && detectedAddress
        ? [
            `${detectedAddress.split(/\s+/).slice(0, 2).join(' ')} ${category === '마사지/발관리/힐링테라피' ? '마사지' : np.naverCategory}`,
            ...(np.subways || []).slice(0, 1).map(sw => `${sw.replace(/\s*\d+호선/g, '').trim()} ${category === '마사지/발관리/힐링테라피' ? '마사지' : np.naverCategory}`),
            `${detectedAddress.split(/\s+/).slice(0, 2).join(' ')} ${np.naverCategory}`
          ]
        : []),
      ...ld.offerings.map(o => o.replace(/\([^)]*\)/g, '').replace(/\/.*$/, '').trim()).filter(o => o.length >= 2 && o.length <= 20)
    ]).slice(0, 10);

    const weaknessesText = reviewInsightsObj.painPoints.length
      ? `리뷰 기반 보완 포인트: ${reviewInsightsObj.painPoints.join(', ')} (첫 방문 고객의 불안·불편 요소를 사전 안내하고 일관된 서비스 품질 기준을 정비할 필요)`
      : `초기 방문 고객이 가격·코스·위치·주차 정보를 한눈에 파악할 수 있도록 플레이스·홈페이지 상세 안내와 최신 실후기 콘텐츠를 보강할 필요`;

    return {
      brand: (np && np.name) || cleanBrand,
      category,
      region: (np && np.subways && np.subways.length && detectedAddress) ? `${detectedAddress} (${np.subways[0]})` : region,
      products, strengths, weaknesses: weaknessesText, targetAudience, reviewInsights: reviewInsightsText,
      searchKeywords: extractedSearchKws, sourceType,
      evidence: {
        fetched: Boolean(snapshot && snapshot.fetched),
        usedPastedText: cleanPasted.length >= 15,
        blockedReason: (snapshot && snapshot.blockedReason) || '',
        finalUrl: (snapshot && snapshot.finalUrl) || url,
        pageTitle: (snapshot && snapshot.title) || '',
        headingsCount: headings.length,
        sampleHeadings: headings.slice(0, 5),
        detectedAddress,
        naverCategory: (np && np.naverCategory) || '',
        menusCount: (np && np.menusCount) || 0,
        visitorReviewsTotal: (np && np.visitorReviewsTotal) || (snapshot && snapshot.webReviews ? snapshot.webReviews.length : 0),
        blogReviewsTotal: (np && np.blogReviewsTotal) || 0,
        parkingDesc: (np && np.parkingDesc) || '',
        subways: (np && np.subways) || [],
        reviewPraises: reviewInsightsObj.praises,
        reviewPainPoints: reviewInsightsObj.painPoints
      }
    };
  }

  return {
    brand: cleanBrand, category, region,
    products: `${cleanBrand} 핵심 주력 상품 및 대표 서비스`,
    strengths: `${cleanBrand}만의 차별화된 전문성과 고객 신뢰`,
    targetAudience: `지역: ${region} | 핵심 대상: ${category.split('/')[0]} 실수요 고객(20~50대)`,
    reviewInsights: '', searchKeywords: [cleanBrand], sourceType,
    evidence: { fetched: false, usedPastedText: false, blockedReason: (snapshot && snapshot.blockedReason) || '페이지 본문을 수집하지 못했습니다.', finalUrl: url, pageTitle: '', headingsCount: 0, sampleHeadings: [], detectedAddress: '' }
  };
}

module.exports = {
  GEMINI_API_BASE,
  OPENAI_API_BASE,
  applyCors,
  getJsonBody,
  checkRateLimit,
  fetchWebPageSnapshot,
  buildBusinessAnalyzePrompt,
  STRATEGY_SYSTEM_SCHEMA_PROMPT,
  buildServerStrategyUserPrompt,
  parseAnalyzeJson,
  callBusinessAnalyzeGemini,
  callBusinessAnalyzeOpenAI,
  inferBusinessAnalysisLocal
};
