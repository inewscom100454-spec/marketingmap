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

[중요 분류 규칙]
- 발관리·마사지·풋샵·족욕·아로마·스웨디시·타이·스포츠마사지·경락·지압·림프·피로회복·힐링테라피 샵은 절대 '뷰티/에스테틱/웰니스'로 분류하지 말고 반드시 '마사지/발관리/힐링테라피'로 분류해라. (네일·헤어·피부관리·에스테틱과 완전히 결이 다르다.)
- 수집된 실제 기업소개, 대표 메뉴/가격, 방문자 리뷰, 블로그 리뷰의 구체적 내용(예: 실제 코스명, 가격, 위치·역세권, 고객이 칭찬한 강점, 실제 방문 목적)을 최우선으로 반영하고, 가격 숫자(예: 60,000원 = 6만 원대)의 자릿수를 절대 오기하지 마라.

[입력 정보]
- 상호명(브랜드명): ${brand || '(미입력)'}
- 입력 링크: ${url || '(미입력)'}
- 링크 채널 유형: ${snapshot.sourceType || '직접 입력'}
- 수집된 페이지 제목: ${snapshot.title || '(수집 불가)'}
- 수집된 페이지 설명: ${snapshot.description || '(수집 불가)'}
- 수집된 키워드: ${snapshot.keywords || '(없음)'}${npSummary}${webRevSnippet}
- JSON-LD 데이터: ${ldSnippet}
- 수집된 전체 상세 본문(소개·메뉴·리뷰 발췌): ${(snapshot.text || '').slice(0, 4200) || '(수집 불가)'}

반드시 아래 JSON 스키마만 출력해라 (마크다운 코드블록 없이 순수 JSON):
{
  "category": "외식/카페/프랜차이즈 | 마사지/발관리/힐링테라피 | 병의원/헬스케어/약국 | 부동산/건설/인테리어 | 제조/유통/B2B산업 | 이커머스/브랜드/유통 | 뷰티/에스테틱/웰니스 | 교육/학원/스포츠/문화 | 전문서비스/컨설팅/IT 중 가장 적합한 1개",
  "region": "감지된 정확한 지역 상권·역세권 또는 주력 판매 채널",
  "products": "실제 수집된 주력 상품(메뉴·코스·제품·서비스 및 가격 특징)을 구체적으로 1~2문장으로 요약",
  "strengths": "기업소개와 방문자·블로그 리뷰에서 검증된 실제 강점 및 차별점을 구체적으로 1~2문장으로 요약",
  "weaknesses": "방문자·블로그 리뷰의 아쉬운 점, 경쟁 대비 단점, 예약·주차·가격·안내 등 보완할 부분을 구체적이고 건설적으로 1~2문장 요약",
  "targetAudience": "실제 소개글·리뷰에 나타난 타겟 고객을 지역, 성별, 나이, 방문목적·관심사 기준으로 구체적으로 1~2문장으로 요약",
  "reviewInsights": "방문자·블로그 리뷰에서 확인된 고객 핵심 만족 포인트와 마케팅에 활용할 개선·보완 인사이트 1~2문장",
  "searchKeywords": ["실제 잠재고객이 네이버·구글 검색창에 입력할 이 브랜드와 직접 연관된 핵심 검색 키워드 10개 (각 2~18자, 문장이 아닌 실제 검색어 형태)"]
}`;
}

function parseAnalyzeJson(rawText) {
  let cleaned = String(rawText || '').trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith('```')) cleaned = cleaned.slice(3);
  if (cleaned.endsWith('```')) cleaned = cleaned.slice(0, -3);
  const parsed = JSON.parse(cleaned.trim());
  return (parsed && typeof parsed === 'object') ? parsed : null;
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
  fetchWebPageSnapshot,
  buildBusinessAnalyzePrompt,
  parseAnalyzeJson,
  callBusinessAnalyzeGemini,
  callBusinessAnalyzeOpenAI,
  inferBusinessAnalysisLocal
};
