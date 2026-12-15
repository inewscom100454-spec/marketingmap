const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// --- .env 로더 (외부 패키지 없음): KEY=VALUE 형식. 이미 설정된 환경변수는 덮어쓰지 않는다. (.env 는 웹으로 제공되지 않음) ---
(function loadEnvFile() {
  try {
    const envPath = process.env.ENV_FILE || path.join(__dirname, '.env');
    if (!fs.existsSync(envPath)) return;
    fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach((line) => {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!m || line.trim().startsWith('#')) return;
      const value = m[2].replace(/^(['"])(.*)\1$/, '$2');
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    });
  } catch (e) {
    console.warn('[경고] .env 파일을 읽지 못했습니다:', e.message);
  }
})();

const PORT = Number(process.env.PORT) || 3000;
const USERS_DB_PATH = process.env.USERS_DB_PATH || path.join(__dirname, 'users.json');

// --- 소셜 로그인 서버 검증 설정 (클라이언트가 보낸 이메일/이름은 신뢰하지 않고, 제공사 API로 직접 확인한다) ---
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '922694159566-8t2dun8coqv923h9qvg1fd3hir4hkana.apps.googleusercontent.com';
const GOOGLE_TOKENINFO_URL = process.env.GOOGLE_TOKENINFO_URL || 'https://oauth2.googleapis.com/tokeninfo';
const GOOGLE_USERINFO_URL = process.env.GOOGLE_USERINFO_URL || 'https://www.googleapis.com/oauth2/v3/userinfo';
const KAKAO_API_BASE = process.env.KAKAO_API_BASE || 'https://kapi.kakao.com';
const KAKAO_APP_ID = process.env.KAKAO_APP_ID || ''; // 카카오 개발자 콘솔 > 앱 설정 > 앱 ID (설정 시 다른 앱에서 발급된 토큰 거부)
const NAVER_API_BASE = process.env.NAVER_API_BASE || 'https://openapi.naver.com';
const SOCIAL_PLACEHOLDER_DOMAIN = 'social.marketingmap.kr'; // 제공사가 이메일을 주지 않을 때 쓰는 내부용 주소 (이메일 가입에서는 사용 금지)
const PROVIDER_LABELS = { kakao: '카카오톡(Kakao)', google: 'Google', naver: '네이버(NAVER)', email: '이메일' };

// --- 오드리 고객지원 AI 챗봇 설정 (.env 환경변수 연동) ---
const GEMINI_API_BASE = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com';
const OPENAI_API_BASE = process.env.OPENAI_API_BASE || 'https://api.openai.com';
const AUDREY_SYSTEM_INSTRUCTION =
  '당신은 "성공을 향한 가장 빠른 지름길, 마케팅맵(MarketingMap)"의 AI 비서 오드리(Audrey)입니다. ' +
  '마케팅 컨설턴트 이영현 교수의 30년 실전 노하우와 3TAI 5단계 마케팅 로드맵(계기 Trigger → 목표 Target → 생각 Thinking → 실행 Action → 자기성찰 Introspection)을 바탕으로 대한민국 모든 사업자의 성장을 돕기 위해 다음 최신 기준에 따라 간결하고 정중하게 답변하세요:\n' +
  '1. MarketingMap Studio 이용 방법:\n' +
  '   - STEP 01: 좌측 입력창에 상호명(브랜드명)과 플레이스·웹사이트·쇼핑몰 링크를 넣고 [자동 분석]을 클릭합니다. (수집이 제한된 사이트는 소개글·메뉴 붙여넣기로 정밀 재분석 가능)\n' +
  '   - STEP 02: 자동 분석된 주력 상품, 비즈니스 강점 및 차별점, 타겟 고객을 확인·수정합니다.\n' +
  '   - STEP 03: 현재 가장 시급한 고민과 월 마케팅 예산을 입력한 뒤 [맞춤 마케팅 전략 생성] 버튼을 누릅니다. 다른 브랜드를 새로 분석하려면 상단 [새 브랜드 분석] 버튼으로 초기화할 수 있습니다.\n' +
  '2. 제공되는 5대 맞춤 마케팅 전략 리포트:\n' +
  '   - 01. 브랜드 스토리: 우리만의 헤리티지로 완성된 바로 쓰는 스토리 + ChatGPT·Gemini용 단일 통합 마스터 프롬프트\n' +
  '   - 02. 검색 포털 마케팅 전략: 우리 브랜드를 선택해야 하는 이유, 핵심 공략 키워드 TOP 10, 매출 올리는 키워드 추출 활용법(네이버 애즈·구글 애즈), 네이버 플레이스 상위 노출 최적화 5단계, 이영현 교수의 3TAI 5단계 로드맵\n' +
  '   - 03. AI 추천(AEO/GEO) 전략: 실전 적용 가이드 + AEO 노출 전략 5선 + GEO 추천 전략 5선 (ChatGPT·Gemini·네이버 AI 브리핑·Perplexity 추천 선점, 원클릭 복사)\n' +
  '   - 04. SNS 채널별 마케팅 전략: 블로그·유튜브·인스타그램·틱톡·당근 5대 채널 맞춤 프롬프트 19종 (ChatGPT·Gemini 바로 실행 연동)\n' +
  '   - 05. 인플루언서 마케팅 전략: 블로그 체험단·인스타그램·유튜버·PPL 실전 활용법 + 섭외 템플릿 + A4 PDF 리포트 출력\n' +
  '3. 요금제 및 보관함 정책:\n' +
  '   - Starter 무료 회원(0원/평생 무료): 웹주소 자동 분석 및 5대 전략 무제한 생성, PDF 출력, 보관함 최대 3개 저장. (3개가 가득 차도 전략 생성은 제한되지 않으며, 기존 항목을 삭제하면 새 전략을 계속 무료로 저장 가능)\n' +
  '   - 비즈니스 프로 Pro(월 19,000원): 다수 브랜드·캠페인 운영자를 위한 보관함 무제한, 실시간 Gemini AI 정밀 웹분석 및 전략 고도화, 캠페인 비교, PDF 무제한 출력.\n' +
  '   - Franchise & B2B(별도 문의): 다점포·프랜차이즈·대행사 맞춤형 도입 및 광고·파트너 배너 제휴 문의(inewscom100454@gmail.com).\n' +
  '4. 공식 추천 파트너 안내: 고려대학교 AI온라인마케팅과정(kuamp.co.kr), 1프로카페(1procafe.com · 노원 상계동 최대 40인 프라이빗 공간대여), 1프로마켓(smartstore.naver.com/1promarket · 단체선물 전문), 이영현 교수(20hyun.com), 러브리타투(m.lovelytattoo.co.kr · KC안전인증 타투스티커 직영 제작공장).\n' +
  '5. 답변 스타일: 이모지 남용 없이 깔끔한 한국어로 작성하고, 생성형 AI 언급 시 한국 사용자들이 주로 쓰는 ChatGPT와 Gemini를 반드시 함께 안내하세요. 이전 대화 맥락(history)을 기억해 자연스럽게 이어서 답변하세요.';

function sanitizeChatHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .slice(-20)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const roleRaw = String(item.role || '').toLowerCase();
      const role = (roleRaw === 'assistant' || roleRaw === 'model' || roleRaw === 'bot') ? 'assistant' : 'user';
      const content = String(item.content || item.text || '').trim().slice(0, 2000);
      if (!content) return null;
      return { role, content };
    })
    .filter(Boolean);
}

function buildContextPromptPrefix(context) {
  if (!context || typeof context !== 'object') return '';
  const parts = [];
  if (context.brand) parts.push(`상호명: ${String(context.brand).trim()}`);
  if (context.category) parts.push(`업종: ${String(context.category).trim()}`);
  if (context.idea) parts.push(`주력상품/메뉴: ${String(context.idea).trim()}`);
  if (context.region) parts.push(`지역/상권: ${String(context.region).trim()}`);
  if (context.target) parts.push(`강점/타깃: ${String(context.target).trim()}`);
  if (context.revenue) parts.push(`현재 마케팅 고민: ${String(context.revenue).trim()}`);
  return parts.length > 0 ? `[현재 대표님이 입력 중인 비즈니스 정보: ${parts.join(' | ')}]\n\n` : '';
}

async function callGeminiChatApi({ apiKey, model, message, history, context }) {
  const targetModel = (model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const base = (process.env.GEMINI_API_BASE || GEMINI_API_BASE).replace(/\/+$/, '');
  const url = `${base}/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [];
  for (const turn of history) {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }]
    });
  }
  const prefix = buildContextPromptPrefix(context);
  contents.push({
    role: 'user',
    parts: [{ text: prefix + message }]
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: AUDREY_SYSTEM_INSTRUCTION }]
        },
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048
        }
      }),
      signal: controller.signal
    });
    if (!resp.ok) {
      const errBody = await resp.json().catch(() => ({}));
      throw new Error(errBody.error?.message || `Gemini API status ${resp.status}`);
    }
    const data = await resp.json();
    const reply = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
    if (!reply) throw new Error('Empty Gemini response');
    return { reply, provider: 'gemini', model: targetModel };
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAIChatApi({ apiKey, model, message, history, context }) {
  const targetModel = (model || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const base = (process.env.OPENAI_API_BASE || OPENAI_API_BASE).replace(/\/+$/, '');
  const url = `${base}/v1/chat/completions`;

  const prefix = buildContextPromptPrefix(context);
  const messages = [
    { role: 'system', content: AUDREY_SYSTEM_INSTRUCTION },
    ...history.map((turn) => ({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: turn.content
    })),
    { role: 'user', content: prefix + message }
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: targetModel,
        messages,
        temperature: 0.7
      }),
      signal: controller.signal
    });
    if (!resp.ok) {
      const errBody = await resp.json().catch(() => ({}));
      throw new Error(errBody.error?.message || `OpenAI API status ${resp.status}`);
    }
    const data = await resp.json();
    const reply = (data.choices?.[0]?.message?.content || '').trim();
    if (!reply) throw new Error('Empty OpenAI response');
    return { reply, provider: 'openai', model: targetModel };
  } finally {
    clearTimeout(timer);
  }
}

function buildAudreyAssistantReply(message, history = [], context = {}) {
  const q = String(message || '').trim();
  const qLower = q.toLowerCase();
  const prevUserTurns = history.filter((h) => h.role === 'user').map((h) => h.content);
  const combinedContextText = [
    context.brand || '',
    context.category || '',
    context.idea || '',
    context.region || '',
    ...prevUserTurns,
    q
  ].join(' ');

  // 이전 대화나 현재 질문에서 업종/비즈니스 힌트 추출
  let detectedBiz = (context.brand || context.idea || context.category || '').trim();
  if (!detectedBiz) {
    const bizMatch = combinedContextText.match(/(고깃집|삼겹살|음식점|식당|카페|베이커리|디저트|술집|이자카야|미용실|헤어샵|네일|필라테스|헬스장|PT|학원|교습소|병원|치과|한의원|성형외과|피부과|부동산|인테리어|쇼핑몰|스마트스토어|프랜차이즈|스타트업|B2B|변호사|세무사|노무사)/);
    if (bizMatch) detectedBiz = bizMatch[1];
  }
  const bizPrefix = detectedBiz ? `**${detectedBiz}** 비즈니스 맥락을 기준으로 ` : '';

  if (/^(안녕|안녕하세요|반가워|하이|hello|hi|오드리)/i.test(q) && q.length < 18) {
    return `안녕하세요, 대표님. **MarketingMap AI 비서 오드리(Audrey)**입니다.\n\n${detectedBiz ? `현재 관심 있으신 **${detectedBiz}** 마케팅 전략부터 ` : ''}**웹주소 자동 분석, 5대 맞춤 마케팅 전략(브랜드 스토리 · 검색 포털 · AI 추천 AEO/GEO · SNS 5대 채널 · 인플루언서), 무료 보관함(3개) 및 Pro 요금제**까지 무엇이든 편하게 질문해 주세요.`;
  }

  if (/누구|정체|무슨\s*일|역할|어떤\s*봇/.test(qLower)) {
    return `저는 마케팅 컨설턴트 **이영현 교수의 30년 실전 노하우와 3TAI 전략**을 바탕으로 맞춤형 마케팅 설계도와 실행 가이드를 제시하는 **MarketingMap AI 비서 오드리(Audrey)**입니다.\n\n- **MarketingMap Studio 활용 안내**: 웹주소 자동 분석, 5대 전략 리포트 생성, 원클릭 복사, 보관함 관리, A4 PDF 출력\n- **실전 마케팅 자문**: 네이버 플레이스 상위노출, ChatGPT·Gemini AI 추천(AEO/GEO), SNS 5대 채널 콘텐츠, 인플루언서·체험단·PPL 전략\n\n현재 고민 중인 업종이나 마케팅 채널을 말씀해 주시면 맞춤 실행 방안을 바로 안내해 드리겠습니다.`;
  }

  if (/api\s*키|api\s*설정|키\s*오류|\.env|엔진\s*설정|제미나이|gemini|openai|gpt/.test(qLower) && !/aeo|geo|ai\s*추천|ai\s*검색/.test(qLower)) {
    return `**MarketingMap AI 엔진 및 API 연동 안내**입니다.\n\n1. **별도 키 없이 즉시 이용**: 별도 API 키를 입력하지 않아도 웹주소 자동 분석과 5대 마케팅 전략 리포트를 바로 생성하실 수 있습니다.\n2. **실시간 Gemini AI 정밀 분석**: 서버 환경 또는 우측 상단 **[설정]**에서 Google Gemini API 키를 연동하시면 실제 웹사이트 내용을 심층 분석해 브랜드 맞춤형 키워드와 전략을 한층 정밀하게 설계합니다.\n\n생성된 프롬프트는 **ChatGPT · Gemini** 등에 바로 복사해 무제한 확장하실 수 있습니다.`;
  }

  if (/요금|가격|결제|무료|유료|보관함|저장|회원가입/.test(qLower)) {
    return `**MarketingMap 요금제 및 보관함 안내**입니다.\n\n- **Starter 무료 회원 (0원 / 평생 무료)**: 웹주소 자동 분석 & 5대 전략 리포트 무제한 생성, PDF 출력, **보관함 최대 3개 저장**. (3개가 가득 찬 경우에도 전략 생성은 제한되지 않으며, 보관함에서 기존 항목을 삭제하시면 새 전략을 계속 무료로 저장하실 수 있습니다.)\n- **비즈니스 프로 Pro (월 19,000원)**: 다수 브랜드·시즌 캠페인을 운영하시는 대표님과 대행사를 위한 **보관함 무제한**, 실시간 Gemini AI 정밀 웹분석, 캠페인 비교, PDF 무제한 출력을 제공합니다.\n- **Franchise & B2B (별도 문의)**: 다점포·프랜차이즈·기업 맞춤형 도입을 지원합니다.`;
  }

  if (/사용법|사용\s*방법|어떻게\s*써|리포트\s*생성|시작하는\s*법|자동\s*분석|생성법/.test(qLower)) {
    return `**MarketingMap Studio 3단계 활용 가이드**입니다.\n\n1. **STEP 01 (브랜드 & 링크 자동 분석)**: 좌측 상단에 **상호명**과 **플레이스·웹사이트·쇼핑몰 링크**를 넣고 **[자동 분석]**을 클릭합니다.\n2. **STEP 02~03 (분석 확인 & 고민·예산 입력)**: 자동 추출된 주력 상품·강점·타겟 고객을 확인하고, **현재 가장 시급한 고민**과 **월 마케팅 예산**을 입력한 뒤 **[맞춤 마케팅 전략 생성]**을 누릅니다.\n3. **5대 전략 리포트 활용**: ① 브랜드 스토리 ② 검색 포털 마케팅(TOP 10 키워드·플레이스 최적화·3TAI 로드맵) ③ AI 추천(AEO/GEO 10선) ④ SNS 5대 채널 프롬프트(블로그·유튜브·인스타·틱톡·당근) ⑤ 인플루언서 전략을 바로 복사하거나 PDF로 출력하세요.\n\n새 브랜드를 분석할 때는 좌측 상단 **[새 브랜드 분석]** 버튼으로 한 번에 초기화할 수 있습니다.`;
  }

  if (/제휴|도입|다점포|프랜차이즈|대행사|엔터프라이즈|협업|파트너|배너|입점/.test(qLower)) {
    return `**다점포 · 기업 제휴 및 파트너 배너 입점 안내**입니다.\n\n- **프랜차이즈 · 대행사 B2B 도입**: 가맹점별 지역 키워드 및 전략 일괄 설계, 브랜드 전용 프롬프트 튜닝, 다중 클라이언트 보관함을 맞춤형으로 지원합니다.\n- **공식 파트너 배너 입점**: 고려대학교 AI온라인마케팅과정, 1프로카페, 1프로마켓, 이영현 교수, 러브리타투와 함께 마케팅맵 상단 롤링 배너·추천 파트너 영역 입점이 가능합니다.\n\n희망하시는 브랜드명과 연락처를 채팅으로 남겨주시거나 **inewscom100454@gmail.com**으로 문의 주시면 담당팀이 신속히 안내해 드리겠습니다.`;
  }

  if (/플레이스|스마트플레이스|지도|상위\s*노출|순위|영수증\s*리뷰|seo/.test(qLower)) {
    return `${bizPrefix}**네이버 플레이스 상위 노출(SEO) 핵심 실행 전략**입니다.\n\n1. **대표 키워드·상세 설명 정비**: 네이버 애즈(검색광고 키워드 도구)와 구글 애즈 키워드 플래너에서 확인한 세부 키워드를 플레이스 대표 키워드와 상세 설명 첫 문단에 일관되게 반영하세요.\n2. **새소식 정기 발행 및 최신성 유지**: 주 1~2회 시즌 혜택·신메뉴·이용 가이드를 키워드와 함께 업로드해 플레이스 활성도를 높이세요.\n3. **사진 포함 영수증 리뷰 & 키워드 답글**: 영수증 리뷰를 유도하고 24시간 내 답글에 지역명과 주력 상품 키워드를 자연스럽게 녹여 전환율과 검색 매칭을 동시에 끌어올리세요.`;
  }

  if (/블로그|체험단|포스팅|원고|인플루언서|ppl/.test(qLower)) {
    return `${bizPrefix}**블로그 & 인플루언서 마케팅 실전 전략**입니다.\n\n1. **세부 키워드 중심 포스팅**: 광역 키워드 대신 '[지역/상황 + 주력 상품 + 문제 해결]' 조합으로 상위 노출을 선점하세요.\n2. **채널별 인플루언서 믹스**: 검색 축적은 **블로그 체험단**, 단기 바이럴은 **인스타그램 릴스**, 신뢰·설득은 **유튜버 및 PPL**로 목적을 나누어 집행하세요.\n3. **바로 쓰는 프롬프트 & 템플릿**: 우측 **[SNS 채널별 마케팅 전략]**과 **[인플루언서 마케팅 전략]** 탭에서 채널별 프롬프트와 섭외 DM·가이드라인을 원클릭으로 복사해 바로 실행하실 수 있습니다.`;
  }

  if (/인스타|릴스|유튜브|쇼츠|숏폼|영상|틱톡|sns/.test(qLower)) {
    return `${bizPrefix}**SNS 5대 채널(블로그·유튜브·인스타·틱톡·당근) 실전 공식**입니다.\n\n1. **첫 3초 후킹(Hook)**: 릴스·쇼츠·틱톡은 가장 강한 비주얼이나 고객의 고민을 3초 안에 던져 이탈을 막으세요.\n2. **ChatGPT · Gemini 프롬프트 확장**: 우측 **[SNS 채널별 마케팅 전략]** 탭의 19종 맞춤 프롬프트(계정 개설·한 달 주제·글쓰기·카드뉴스·숏폼·롱폼)를 복사해 **ChatGPT**나 **Gemini**에 붙여 넣으면 즉시 대본과 원고가 완성됩니다.\n3. **명확한 전환 동선(CTA)**: 프로필 링크, 플레이스 저장, 고정 댓글 안내로 실제 문의·방문까지 연결하세요.`;
  }

  if (/당근|동네|지역\s*광고|단골|재방문|쿠폰|리뷰\s*이벤트/.test(qLower)) {
    return `${bizPrefix}**당근 비즈프로필 & 단골 재방문 전략**입니다.\n\n1. **당근 단골 전용 혜택 발행**: 동네 주민이 즉시 체감할 수 있는 웰컴 쿠폰·소식을 발행해 단골 맺기를 유도하세요.\n2. **2회차 방문 리텐션 설계**: 첫 이용 고객에게 14일 이내 재방문 혜택을 제공해 단골 전환율을 높이세요.\n3. **당근 전용 프롬프트 활용**: **[SNS 채널별 마케팅 전략 > 당근]** 탭에서 비즈프로필 개설·소식·쿠폰 문구 프롬프트를 바로 복사해 쓰실 수 있습니다.`;
  }

  if (/예산|비용|광고비|얼마|소액|10만원|적은\s*돈/.test(qLower)) {
    return `${bizPrefix}**월 마케팅 예산별 고효율 실행 전략**입니다.\n\n1. **무자본~소액 (0원~30만 원)**: 브랜드 스토리 정비, 네이버 플레이스 최적화, ChatGPT·Gemini를 활용한 블로그·숏폼 자체 발행에 집중하세요.\n2. **성장 구간 (월 50만~100만 원)**: 세부 키워드 기반 블로그 체험단과 당근 동네 소식·리뷰 이벤트를 병행해 검색과 전환을 동시에 끌어올리세요.\n3. **맞춤 전략 생성**: 좌측 STEP 03에서 월 마케팅 예산 구간을 선택해 전략을 생성하시면 예산에 맞춘 실행안을 받아보실 수 있습니다.`;
  }

  if (/ai\s*검색|ai\s*추천|챗gpt|chatgpt|gemini|제미나이|퍼플렉시티|perplexity|aeo|geo|ai\s*브리핑/.test(qLower)) {
    return `${bizPrefix}**AI 추천(AEO · GEO) 선점 및 ChatGPT·Gemini 활용 전략**입니다.\n\n최근 소비자들은 **ChatGPT · Gemini · 네이버 AI 브리핑 · Perplexity**에 문장형으로 추천을 묻습니다.\n1. **AEO(즉답 최적화)**: 고객이 자주 묻는 질문에 첫 문장부터 결론과 구체적 팩트(위치·가격·차별점)를 명확히 제시하세요.\n2. **GEO(생성형 AI 추천 최적화)**: 우측 **[AI 추천(AEO/GEO) 전략]** 탭의 AEO 5선·GEO 5선 예시를 복사해 스마트플레이스 상세 설명, 공식 블로그, 홈페이지 FAQ에 등록하고, 하단 통합 프롬프트로 **ChatGPT · Gemini**에서 문답을 무제한 확장해 보세요.`;
  }

  // 일반 마케팅/비즈니스 질문 또는 후속 질문에 대한 자연스러운 맞춤형 답변
  const prevNote = prevUserTurns.length > 0
    ? `앞서 말씀해주신 내용("${prevUserTurns[prevUserTurns.length - 1].slice(0, 35)}")에 이어 `
    : '';

  return `대표님, ${prevNote}${bizPrefix}질문해주신 **"${q}"**에 대한 오드리의 실전 마케팅 제안입니다.\n\n1. **브랜드 스토리 & 선택 이유 명확화**: 가격 경쟁을 넘어 고객이 우리 브랜드를 선택해야 하는 기준과 차별점을 한 문장으로 정리해 플레이스·홈페이지 상단에 배치하세요.\n2. **3TAI 5단계 흐름 구축**: SNS 접점(계기) → 네이버·구글·AI 검색(목표) → 후기·블로그 검증(생각) → 구매·예약(실행) → 리뷰 축적(자기성찰)의 선순환 구조를 만드세요.\n3. **ChatGPT · Gemini 즉시 실행**: 좌측 스튜디오에서 브랜드명과 링크로 5대 전략을 생성한 뒤 각 탭의 프롬프트를 복사해 바로 콘텐츠로 발행해 보세요.\n\n더 구체적인 **업종, 주력 상품, 또는 월 예산**을 알려주시면 맞춤 실행 순서를 상세히 정리해 드리겠습니다.`;
}

// --- 비즈니스 URL 자동 분석 엔진 (플레이스 / 웹사이트 / 쇼핑몰) ---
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
        if (Array.isArray(n.author) || n.workExample) {
          const works = Array.isArray(n.workExample) ? n.workExample : (n.workExample ? [n.workExample] : []);
          works.forEach(w => pushUniq(info.offerings, typeof w === 'string' ? w : (w && w.name), 80));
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
    } catch (e) { /* ignore malformed json-ld */ }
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
    const resp = await fetch(rawUrl, {
      method: 'GET',
      redirect: 'follow',
      headers,
      signal: controller.signal
    });
    if (!resp.ok) return { ok: false, status: resp.status, error: `HTTP ${resp.status}` };
    const ct = String(resp.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) {
      return { ok: false, status: resp.status, error: 'NON_HTML' };
    }
    const rawHtml = (await resp.text()).slice(0, maxBytes);
    return { ok: true, status: resp.status, finalUrl: resp.url || rawUrl, rawHtml };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      error: e && e.name === 'AbortError' ? 'TIMEOUT' : ((e && e.cause && e.cause.message) || (e && e.message) || 'NETWORK')
    };
  } finally {
    clearTimeout(timer);
  }
}

// --- 네이버 플레이스 5개 탭(홈·정보·메뉴·방문자리뷰·블로그리뷰) 정밀 수집기 ---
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
  let depth = 0;
  let inStr = false;
  let esc = false;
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
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch (e) {
          return null;
        }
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

  const praises = [];
  const painPoints = [];
  const joined = allTexts.join('\n');
  for (const p of praiseDict) {
    const cnt = (joined.match(new RegExp(p.re.source, 'g')) || []).length;
    if (cnt >= 1) praises.push({ label: p.label, count: cnt });
  }
  for (const pn of painDict) {
    const cnt = (joined.match(new RegExp(pn.re.source, 'g')) || []).length;
    if (cnt >= 1) painPoints.push({ label: pn.label, count: cnt });
  }
  praises.sort((a, b) => b.count - a.count);
  painPoints.sort((a, b) => b.count - a.count);
  return {
    praises: praises.slice(0, 5).map(x => x.label),
    painPoints: painPoints.slice(0, 3).map(x => x.label),
    themes: praises.slice(0, 4).map(x => x.label)
  };
}

async function fetchNaverPlaceDeepData(rawUrl) {
  let placeId = extractNaverPlaceIdFromUrl(rawUrl);
  let resolvedUrl = rawUrl;

  // naver.me 단축 URL 리다이렉트 추적
  if (!placeId && /naver\.me\//i.test(rawUrl)) {
    try {
      const resp = await fetch(rawUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' },
        signal: AbortSignal.timeout(7000)
      });
      if (resp && resp.url) {
        resolvedUrl = resp.url;
        placeId = extractNaverPlaceIdFromUrl(resp.url);
      }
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

  if (!homeApollo && !infoApollo && !menuApollo && !visitorApollo && !ugcApollo) {
    return null;
  }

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

  // 지하철역 & 주차 정보
  const subways = Array.isArray(infoRoot.subwayStations)
    ? infoRoot.subwayStations.map(s => decodeHtmlEntities(s.typeDesc || s.name || '')).filter(Boolean).slice(0, 3)
    : [];
  const parkingDesc = decodeHtmlEntities(
    (homeRoot.informationTab && homeRoot.informationTab.parkingInfo && homeRoot.informationTab.parkingInfo.basicParking && homeRoot.informationTab.parkingInfo.basicParking.normalFeeDescription)
    || (homeRoot.informationTab && homeRoot.informationTab.parkingInfo && homeRoot.informationTab.parkingInfo.description)
    || ''
  );

  // 메뉴 / 제품 / 코스 전체 추출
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
        menus.push({
          name: mName,
          price: priceStr,
          description: decodeHtmlEntities(v.description || '').slice(0, 120)
        });
      }
    }
  }

  // 방문자 리뷰 + 사장님 댓글 추출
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

  // 블로그 / UGC 리뷰 추출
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
      placeId,
      name,
      naverCategory,
      roadAddress,
      address,
      subways,
      parkingDesc,
      conveniences,
      description,
      menus: menus.slice(0, 25),
      menusCount: menus.length,
      visitorReviewsTotal,
      visitorReviews: visitorReviews.slice(0, 15),
      blogReviewsTotal,
      blogReviews: blogReviews.slice(0, 10),
      reviewInsights
    }
  };
}

function extractWebsiteReviewSnippets(rawHtml) {
  const reviews = [];
  const seen = new Set();
  // JSON-LD Review / AggregateRating 추출
  const ldMatches = rawHtml.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const block of ldMatches.slice(0, 8)) {
    try {
      const nodes = flattenJsonLdNodes(JSON.parse(block.replace(/<script[^>]*>|<\/script>/gi, '').trim()));
      for (const n of nodes) {
        if (n.review) {
          const arr = Array.isArray(n.review) ? n.review : [n.review];
          arr.slice(0, 10).forEach(rv => {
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
  // HTML 리뷰/후기/댓글 컨테이너 텍스트 추출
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
    fetched: false,
    blockedReason: '',
    title: '',
    description: '',
    keywords: '',
    headings: [],
    paragraphs: [],
    ldInfo: { types: [], names: [], descriptions: [], offerings: [], knowsAbout: [], addresses: [], faqs: [] },
    text: '',
    jsonLd: null,
    sourceType,
    finalUrl: rawUrl,
    naverPlace: null,
    webReviews: []
  };
  if (!isSafeExternalUrl(rawUrl)) {
    empty.blockedReason = '올바른 외부 웹 주소(http/https)가 아닙니다.';
    return empty;
  }

  // 네이버 플레이스 링크는 전용 5개 탭 정밀 수집기(홈·정보·메뉴·방문자리뷰·블로그리뷰)를 우선 실행!
  if (sourceType === '네이버 플레이스') {
    try {
      const npData = await fetchNaverPlaceDeepData(rawUrl);
      if (npData && npData.fetched) {
        return npData;
      }
    } catch (e) {
      console.warn('[NaverPlaceDeep] fallback:', e.message);
    }
  }

  // 1차 시도: Accept: */* 메타데이터 요청 (Clerk/Next.js text/html 핸드셰이크 리다이렉트 루프 방지, SSR HTML·SEO·JSON-LD 즉시 수신)
  let fetchedRes = await performSafeHtmlFetch(rawUrl, {
    'Accept': '*/*',
    'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.7'
  }, 8000);

  // 2차 폴백: 일부 일반 호스팅이 비브라우저 UA를 거부할 경우 브라우저 UA로 재시도
  if (!fetchedRes.ok) {
    fetchedRes = await performSafeHtmlFetch(rawUrl, {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.7'
    }, 8000);
  }

  if (!fetchedRes.ok) {
    if (fetchedRes.error === 'TIMEOUT') {
      empty.blockedReason = '사이트 응답 시간이 초과되어 자동 수집을 완료하지 못했습니다.';
    } else if (fetchedRes.error === 'NON_HTML') {
      empty.blockedReason = '웹페이지(HTML) 형식이 아니어서 본문을 읽을 수 없습니다.';
    } else if (fetchedRes.status) {
      empty.blockedReason = `사이트 응답 오류 (HTTP ${fetchedRes.status})로 자동 수집이 차단되었습니다.`;
    } else {
      empty.blockedReason = '네트워크 오류 또는 사이트 리다이렉트·보안 설정으로 페이지 본문에 접근하지 못했습니다.';
    }
    return empty;
  }

  const rawHtml = fetchedRes.rawHtml;
  const finalUrl = fetchedRes.finalUrl || rawUrl;
  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities(
    extractMetaContent(rawHtml, 'property', 'og:title') ||
    (titleMatch ? titleMatch[1] : '')
  ).slice(0, 200);
  const description = decodeHtmlEntities(
    extractMetaContent(rawHtml, 'property', 'og:description') ||
    extractMetaContent(rawHtml, 'name', 'description')
  ).slice(0, 600);
  const keywords = decodeHtmlEntities(extractMetaContent(rawHtml, 'name', 'keywords')).slice(0, 400);
  const ldInfo = extractJsonLdSummary(rawHtml);
  const headings = extractCleanTags(rawHtml, /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi, 24, 2, 110);
  const paragraphs = extractCleanTags(rawHtml, /<(?:p|li)[^>]*>([\s\S]*?)<\/(?:p|li)>/gi, 40, 12, 240);

  const cleanText = decodeHtmlEntities(
    rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  ).slice(0, 4000);

  // 봇 차단 / 로그인 벽 / 빈 SPA 껍데기 감지 (거짓 분석 방지!)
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

  const webReviews = extractWebsiteReviewSnippets(rawHtml);

  return {
    fetched: true,
    blockedReason: '',
    title,
    description,
    keywords,
    headings,
    paragraphs,
    ldInfo,
    text: cleanText,
    jsonLd: ldInfo.types.length ? ldInfo : null,
    sourceType: detectUrlSourceType(finalUrl),
    finalUrl,
    naverPlace: null,
    webReviews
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
  "region": "감지된 정확한 지역 상권·역세권 또는 주력 판매 채널 (예: 서울 용산구 신용산역·용산역 상권 / 네이버 스마트스토어·자사몰)",
  "products": "실제 수집된 주력 상품(메뉴·코스·제품·서비스 및 가격 특징)을 구체적으로 1~2문장으로 요약",
  "strengths": "기업소개와 방문자·블로그 리뷰에서 검증된 실제 강점 및 차별점을 구체적으로 1~2문장으로 요약",
  "weaknesses": "방문자·블로그 리뷰의 아쉬운 점, 경쟁 대비 단점, 예약·주차·가격·안내 등 보완할 부분을 구체적이고 건설적으로 1~2문장 요약",
  "targetAudience": "실제 소개글·리뷰에 나타난 타겟 고객을 지역, 성별, 나이, 방문목적·관심사 기준으로 구체적으로 1~2문장으로 요약",
  "reviewInsights": "방문자·블로그 리뷰에서 확인된 고객 핵심 만족 포인트와 마케팅에 활용할 개선·보완 인사이트 1~2문장",
  "searchKeywords": ["실제 잠재고객이 네이버·구글 검색창에 입력할 이 브랜드와 직접 연관된 핵심 검색 키워드 10개 (각 2~18자, 문장이 아닌 실제 검색어 형태, 업종/지역/대표코스/방문목적 조합 포함)"]
}`;
}

function parseAnalyzeJson(rawText) {
  let cleaned = String(rawText || '').trim();
  if (cleaned.startsWith('```json')) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith('```')) cleaned = cleaned.slice(3);
  if (cleaned.endsWith('```')) cleaned = cleaned.slice(0, -3);
  const parsed = JSON.parse(cleaned.trim());
  if (!parsed || typeof parsed !== 'object') return null;
  return parsed;
}

async function callBusinessAnalyzeGemini({ apiKey, model, prompt }) {
  const targetModel = (model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const base = (process.env.GEMINI_API_BASE || GEMINI_API_BASE).replace(/\/+$/, '');
  const url = `${base}/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: 2048 }
    }),
    signal: AbortSignal.timeout(25000)
  });
  if (!resp.ok) throw new Error(`Gemini analyze ${resp.status}`);
  const data = await resp.json();
  const txt = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
  const parsed = parseAnalyzeJson(txt);
  if (parsed) parsed._engine = `gemini:${targetModel}`;
  return parsed;
}

async function callBusinessAnalyzeOpenAI({ apiKey, model, prompt }) {
  const targetModel = (model || process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const base = (process.env.OPENAI_API_BASE || OPENAI_API_BASE).replace(/\/+$/, '');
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
    signal: AbortSignal.timeout(12000)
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
  const cleanPasted = String(pastedText || '').trim().slice(0, 3000);
  const hasRealContent = Boolean((snapshot && snapshot.fetched) || cleanPasted.length >= 15);

  const rawTitleBrand = (snapshot && snapshot.title)
    ? snapshot.title.split(/\s*[\-|｜:]\s*/)[0].trim()
    : '';
  const cleanBrand = String(brand || '').trim() || rawTitleBrand || '우리 브랜드';
  const sourceType = (snapshot && snapshot.sourceType) || detectUrlSourceType(url);

  const corpus = [
    cleanBrand,
    snapshot && snapshot.title,
    snapshot && snapshot.description,
    snapshot && snapshot.keywords,
    ld.names.join(' '),
    ld.descriptions.join(' '),
    ld.offerings.join(' '),
    ld.knowsAbout.join(' '),
    headings.join(' '),
    paragraphs.slice(0, 20).join(' '),
    cleanPasted
  ].filter(Boolean).join(' ');

  // 1. 업종 자동 감지 (실제 본문·네이버 카테고리 가중치 반영 — 마사지/발관리와 뷰티/에스테틱 엄격 분리!)
  const np = (snapshot && snapshot.naverPlace) || null;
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
    const matches = corpus.match(item.re);
    const cnt = matches ? matches.length : 0;
    if (cnt > bestScore) {
      bestScore = cnt;
      category = item.cat;
    }
  }
  if (np && np.naverCategory) {
    if (/발관리|마사지|지압|경락|아로마|테라피|스파|족욕/.test(np.naverCategory)) {
      category = '마사지/발관리/힐링테라피';
    }
  }

  // 2. 지역/주소 추출 (JSON-LD 주소 > 본문 행정구역 > 채널 추론)
  const addrFromLd = ld.addresses.join(', ');
  const regionRegex = /((?:서울(?:특별시)?|경기(?:도)?|인천|부산|대구|대전|광주|울산|세종|제주|강원|충북|충남|전북|전남|경북|경남)?\s*[가-힣]{1,5}(?:구|시|군)\s*[가-힣]{1,5}(?:동|읍|면|로|역)|(?:강남|서초|압구정|청담|성수|홍대|마포|연남|송파|잠실|여의도|종로|광화문|용산|이태원|건대|판교|분당|수원|일산|송도|해운대|서면|노원구|중계동|상계동|하계동|목동|대치동|위례|동탄|광교|마곡|고려대학교)[가-힣\s]{0,8})/;
  const regMatch = (addrFromLd || corpus).match(regionRegex);
  const detectedAddress = addrFromLd || (regMatch ? regMatch[1].trim() : '');
  let region = detectedAddress;
  if (!region) {
    if (sourceType.includes('스마트스토어') || sourceType.includes('쿠팡') || sourceType.includes('쇼핑몰') || category === '이커머스/브랜드/유통') {
      region = `전국 온라인 (${sourceType})`;
    } else if (category === '제조/유통/B2B산업' || category === '전문서비스/컨설팅/IT' || category === '교육/학원/스포츠/문화') {
      region = `전국 · 수도권 (${sourceType})`;
    } else {
      region = `핵심 상권 (${sourceType})`;
    }
  }

  // 3. 실제 페이지 내용 기반 정밀 추출 (수집 성공 또는 붙여넣기 텍스트 존재 시)
  if (hasRealContent) {
    const allSentences = [
      ...splitSentences(cleanPasted),
      ...splitSentences(snapshot && snapshot.description),
      ...ld.descriptions.flatMap(splitSentences),
      ...paragraphs.flatMap(splitSentences)
    ];
    const uniq = (arr) => Array.from(new Set(arr.map(s => s.trim()).filter(Boolean)));

    // (A) 주력 상품 (메뉴/제품/서비스/과정/저서) 실제 추출
    const productCandidates = [];
    // 1순위: JSON-LD offerings (Product, Course, Service, Book 등)
    ld.offerings.forEach(o => productCandidates.push(o));
    // 2순위: 타이틀의 파이프(|) / 가운뎃점(·) 뒤 핵심 직함/서비스
    if (snapshot && snapshot.title) {
      const titleParts = snapshot.title.split(/\s*[\-|｜]\s*/).map(s => s.trim()).filter(s => s.length >= 3 && s !== cleanBrand);
      titleParts.slice(0, 2).forEach(tp => productCandidates.push(tp));
    }
    // 3순위: 의미 있는 페이지 헤딩 중 상품·서비스·메뉴·과정·프로그램·저서·공간 관련 항목
    const prodHeadingRe = /과정|강의|특강|컨설팅|메뉴|세트|상품|제품|서비스|프로그램|대관|공간|클래스|시술|진료|클리닉|저서|솔루션|패키지|상담|제작|시공|장비|가격|요금|안내|시스템|교육|마케팅|카페|강의장|세미나/;
    const sloganNoiseRe = /꿈 깨|일장춘몽|stop thinking|welcome|about us|contact|faq|자주 묻는|공지사항|오시는 길|예약 안내/i;
    headings.forEach(h => {
      if (h.length >= 3 && h.length <= 48 && !sloganNoiseRe.test(h)) {
        if (prodHeadingRe.test(h) || productCandidates.length < 5) {
          productCandidates.push(h);
        }
      }
    });
    // 4순위: 붙여넣기/본문에서 메뉴·가격·서비스 문장
    if (cleanPasted) {
      splitSentences(cleanPasted).slice(0, 3).forEach(s => productCandidates.push(s.slice(0, 80)));
    }
    const cleanProductsList = uniq(productCandidates).filter(x => x.toLowerCase() !== cleanBrand.toLowerCase()).slice(0, 5);
    const products = cleanProductsList.length > 0
      ? cleanProductsList.join(' · ')
      : ((snapshot && snapshot.description) || cleanPasted || `${cleanBrand} 핵심 주력 상품 및 서비스`).slice(0, 140);

    // (B) 비즈니스 강점 및 차별점 실제 추출 (수치·최초·유일·경력·특징·차별 문장 우선)
    const uspRe = /최초|유일|경력|\d+년|\d+석|\d+명|\d+%|베스트셀러|무료|프라이빗|독립|전용|직접|전문|특화|맞춤|1:1|원스톱|정품|숙성|당일|자체|특허|수상|인증|검증|프리미엄|최고|최대|주차|도보|야간|주말|완비|차별|노하우|철학|국내|세계/;
    const strengthSentences = uniq(allSentences.filter(s => uspRe.test(s) && s.length >= 12)).slice(0, 3);
    let strengths = '';
    if (strengthSentences.length > 0) {
      strengths = strengthSentences.join(' / ').slice(0, 260);
    } else if (snapshot && snapshot.description) {
      strengths = snapshot.description.slice(0, 220);
    } else if (cleanPasted) {
      strengths = cleanPasted.slice(0, 220);
    } else {
      strengths = headings.slice(0, 3).join(' · ').slice(0, 200) || `${cleanBrand}만의 전문성과 차별화된 서비스`;
    }

    // (C) 타겟 고객 실제 추출 (페이지에 언급된 고객군 + 지역 + 페이지 핵심 키워드/관심사)
    const targetDictionary = [
      { re: /기업|법인|임직원|조직/, label: '기업·기관 담당자 및 임직원' },
      { re: /CEO|대표|경영자|사업가|최고위/i, label: '기업 대표·CEO·경영자' },
      { re: /소상공인|자영업|사장님|창업/, label: '소상공인·자영업자·예비 창업자' },
      { re: /직장인|오피스|비즈니스/, label: '직장인·비즈니스 실무자' },
      { re: /워크숍|스터디|강연|세미나|북토크|독서모임|모임/, label: '세미나·워크숍·강연·스터디 주최자 및 참가자' },
      { re: /가족|아이|어린이|부모|학부모|학생/, label: '가족 단위·학부모·학생 고객' },
      { re: /연인|데이트|커플|2030|MZ/i, label: '2030 연인·트렌드 소비층' },
      { re: /여성|주부|엄마|뷰티|피부/, label: '20~40대 여성 핵심 소비층' },
      { re: /환자|통증|진료|검진|건강/, label: '증상 해결·예방 검진 수요 환자층' },
      { re: /바이어|유통|발주|납품|OEM/i, label: 'B2B 구매담당자·유통 바이어' }
    ];
    const matchedTargets = [];
    for (const td of targetDictionary) {
      if (td.re.test(corpus)) matchedTargets.push(td.label);
    }
    const kwList = uniq([
      ...ld.knowsAbout,
      ...String((snapshot && snapshot.keywords) || '').split(/[,·|/]/).map(s => s.trim())
    ]).filter(k => k.length >= 2 && k.length <= 24).slice(0, 6);

    const targetRegionPart = detectedAddress ? `지역: ${detectedAddress} 및 인근/온라인 유입층` : `지역/채널: ${region}`;
    const targetWhoPart = matchedTargets.length > 0
      ? `핵심 대상: ${matchedTargets.slice(0, 3).join(', ')}`
      : `핵심 대상: ${category.split('/')[0]} 분야 관심 고객(20~50대)`;
    const targetInterestPart = kwList.length > 0
      ? `관심사: ${kwList.join(', ')}`
      : `관심사: ${cleanProductsList.slice(0, 3).join(', ')}`;

    const targetAudience = `${targetRegionPart} | ${targetWhoPart} | ${targetInterestPart}`;

    const extractedSearchKws = uniq([
      cleanBrand,
      ...(np && np.naverCategory && detectedAddress
        ? [
            `${detectedAddress.split(/\s+/).slice(0, 2).join(' ')} ${category === '마사지/발관리/힐링테라피' ? '마사지' : np.naverCategory}`,
            ...(np.subways || []).slice(0, 1).map(sw => `${sw.replace(/\s*\d+호선/g, '').trim()} ${category === '마사지/발관리/힐링테라피' ? '마사지' : np.naverCategory}`),
            `${detectedAddress.split(/\s+/).slice(0, 2).join(' ')} ${np.naverCategory}`
          ]
        : []),
      ...kwList,
      ...ld.offerings.map(o => o.replace(/\([^)]*\)/g, '').replace(/\/.*$/, '').trim()).filter(o => o.length >= 2 && o.length <= 20),
      ...cleanProductsList.map(p => p.replace(/\([^)]*\)/g, '').replace(/\/.*$/, '').trim()).filter(p => p.length >= 2 && p.length <= 20)
    ]).slice(0, 10);

    const reviewInsightsObj = (np && np.reviewInsights) || summarizeReviewInsights(snapshot && snapshot.webReviews || [], []);
    const reviewInsightsText = [
      reviewInsightsObj.praises.length ? `고객 주요 만족 포인트: ${reviewInsightsObj.praises.join(', ')}` : '',
      reviewInsightsObj.painPoints.length ? `리뷰 기반 개선 기회: ${reviewInsightsObj.painPoints.join(', ')}` : ''
    ].filter(Boolean).join(' | ');

    const enrichedStrengths = (np && reviewInsightsObj.praises.length)
      ? `${strengths}${np.parkingDesc ? ` / 주차: ${np.parkingDesc}` : ''}${reviewInsightsObj.praises.length ? ` / 리뷰 검증 강점: ${reviewInsightsObj.praises.slice(0, 3).join('·')}` : ''}`.slice(0, 320)
      : strengths;

    const weaknessesText = reviewInsightsObj.painPoints.length
      ? `리뷰 기반 보완 포인트: ${reviewInsightsObj.painPoints.join(', ')} (첫 방문 고객의 불안·불편 요소를 사전 안내하고 일관된 서비스 품질 기준을 정비할 필요)`
      : `초기 방문 고객이 가격·코스·위치·주차 정보를 한눈에 파악할 수 있도록 플레이스·홈페이지 상세 안내와 최신 실후기 콘텐츠를 보강할 필요`;

    return {
      brand: (np && np.name) || cleanBrand,
      category,
      region: (np && np.subways && np.subways.length && detectedAddress)
        ? `${detectedAddress} (${np.subways[0]})`
        : region,
      products,
      strengths: enrichedStrengths,
      weaknesses: weaknessesText,
      targetAudience,
      reviewInsights: reviewInsightsText,
      searchKeywords: extractedSearchKws,
      sourceType,
      evidence: {
        fetched: Boolean(snapshot && snapshot.fetched),
        usedPastedText: cleanPasted.length >= 15,
        blockedReason: (snapshot && snapshot.blockedReason) || '',
        finalUrl: (snapshot && snapshot.finalUrl) || url,
        pageTitle: (snapshot && snapshot.title) || '',
        headingsCount: headings.length,
        sampleHeadings: headings.slice(0, 5),
        jsonLdTypes: ld.types,
        detectedAddress,
        naverCategory: (np && np.naverCategory) || '',
        menusCount: (np && np.menusCount) || 0,
        visitorReviewsTotal: (np && np.visitorReviewsTotal) || (snapshot && snapshot.webReviews ? snapshot.webReviews.length : 0),
        blogReviewsTotal: (np && np.blogReviewsTotal) || 0,
        parkingDesc: (np && np.parkingDesc) || '',
        subways: (np && np.subways) || [],
        reviewPraises: reviewInsightsObj.praises,
        reviewPainPoints: reviewInsightsObj.painPoints,
        sampleVisitorReviews: (np && np.visitorReviews ? np.visitorReviews.slice(0, 3).map(r => r.body.slice(0, 90)) : []),
        sampleBlogTitles: (np && np.blogReviews ? np.blogReviews.slice(0, 3).map(b => b.title) : [])
      }
    };
  }

  // 4. 외부 링크 수집 차단/실패 또는 링크 미입력 시: 투명하게 추정치임을 밝히며 업종 기본값 제공
  const presets = {
    '마사지/발관리/힐링테라피': {
      products: `${cleanBrand} 발관리·종아리 순환 케어, 목·어깨·후면 집중 관리, 건식·아로마 전신 피로회복 코스 및 회원권`,
      strengths: `실력파 관리사의 부위별 맞춤 피로회복 관리, 프라이빗하고 쾌적한 힐링 공간, 역세권 접근성·주차 및 합리적 회원가`,
      targetAudience: `지역: ${region} 인근 직장인·거주민 | 성별·연령: 20~50대 남녀(야근 직장인·커플 데이트·가족 힐링·건전한 회식) | 관심사: 목·어깨·하체 피로회복, 족욕·수기관리, 재방문 단골 후기`
    },
    '외식/카페/프랜차이즈': {
      products: `${cleanBrand} 대표 시그니처 메뉴, 모임·가족용 세트 메뉴 및 계절 특선 라인업`,
      strengths: `신선한 원재료와 전문적인 조리·서비스 퀄리티, 쾌적한 매장 분위기 및 ${sourceType} 예약 편의성`,
      targetAudience: `지역: ${region} 반경 3km 거주민·직장인 | 성별·연령: 20~50대 남녀(가족 외식·데이트·회식) | 관심사: 맛집 탐방, 가성비·분위기, 플레이스 리뷰`
    },
    '병의원/헬스케어/약국': {
      products: `${cleanBrand} 질환별 정밀 진단 클리닉, 비수술 특화 치료 및 사후 정기 관리 프로그램`,
      strengths: `과잉 진료 없는 대표원장 책임 진료, 정밀 진단 장비 기반 투명한 설명 및 사후 관리 시스템`,
      targetAudience: `지역: ${region} 인근 거주민·직장인 | 성별·연령: 30~60대 남녀(증상 해결·예방 검진 수요층) | 관심사: 의료진 전문성, 통증 최소화, 야간·주말 진료`
    },
    '이커머스/브랜드/유통': {
      products: `${cleanBrand} 시그니처 주력 제품군, 입문용 베스트셀러 및 선물·재구매용 세트 구성`,
      strengths: `고객 불편을 해결하는 제품력·디자인 차별화, ${sourceType} 빠른 배송 및 실사용 포토리뷰 신뢰도`,
      targetAudience: `지역: 전국 온라인 구매자 | 성별·연령: 20~40대 온라인 쇼핑 핵심층 | 관심사: 내돈내산 리뷰, 가성비·효능 비교, 첫 구매 혜택`
    },
    '뷰티/에스테틱/웰니스': {
      products: `${cleanBrand} 1:1 맞춤 퍼스널 시술, 프리미엄 스페셜 관리 및 정기 회원권 프로그램`,
      strengths: `고객별 맞춤 진단과 프라이빗한 시술 환경, 정품 제품 사용 및 확실한 비포·애프터 만족도`,
      targetAudience: `지역: ${region} 생활권 및 역세권 | 성별·연령: 20~40대 여성 중심(자기관리 2030 남성 확장) | 관심사: 스타일링, 피부·체형 관리, 포트폴리오`
    },
    '교육/학원/스포츠/문화': {
      products: `${cleanBrand} 레벨별 맞춤 커리큘럼, 1:1 밀착 코칭·체험 클래스 및 정기 프로그램`,
      strengths: `검증된 강사진·운영 노하우, 체계적인 성과 피드백과 몰입도 높은 교육·공간 환경`,
      targetAudience: `지역: ${region} 및 관심 목적 방문층 | 성별·연령: 20~50대 자기계발·실무 성장 수요층 및 학부모 | 관심사: 실력 향상, 커리큘럼, 수강 후기`
    },
    '부동산/건설/인테리어': {
      products: `${cleanBrand} 실매물 맞춤 컨설팅, 3D 공간 설계 및 투명 견적 책임 시공`,
      strengths: `허위매물·추가금 없는 투명한 프로세스, 현장 포트폴리오와 준공·계약 후 철저한 사후 A/S`,
      targetAudience: `지역: ${region} 실거주·투자·창업 수요층 | 성별·연령: 30~50대 신혼부부·가족 및 상가 창업자 | 관심사: 실거래·시세, 시공 사례, 합리적 견적`
    },
    '제조/유통/B2B산업': {
      products: `${cleanBrand} 맞춤형 OEM/ODM 생산, 소량 다품종(MOQ 유연) 제작 및 기업 전용 공급`,
      strengths: `자체 설비 기반 엄격한 품질 검수(QC), 정확한 납기 준수율 및 발주처 맞춤형 단가 대응`,
      targetAudience: `지역: 전국 기업·유통사 및 바이어 | 성별·연령: 30~50대 기업 구매담당자·브랜드 기획자·대표 | 관심사: 납기 안정성, 불량률 최소화, 단가 경쟁력`
    },
    '전문서비스/컨설팅/IT': {
      products: `${cleanBrand} 기업·개인 맞춤형 정밀 진단 컨설팅, 원스톱 실무 대행 및 정기 자문`,
      strengths: `풍부한 실전 성공 레퍼런스와 전담 전문가 1:1 밀착 대응, 명확한 문제 해결 프로세스`,
      targetAudience: `지역: 전국 온라인 및 수도권 상담 고객 | 성별·연령: 30~50대 사업자·기업 대표·실무 의사결정권자 | 관심사: 전문성, 해결 사례, 신속한 피드백`
    }
  };

  const p = presets[category] || presets['외식/카페/프랜차이즈'];
  return {
    brand: cleanBrand,
    category,
    region,
    products: p.products,
    strengths: p.strengths,
    targetAudience: p.targetAudience,
    sourceType,
    evidence: {
      fetched: false,
      usedPastedText: false,
      blockedReason: (snapshot && snapshot.blockedReason) || (url ? '링크 본문을 수집하지 못해 상호명·업종 기준으로 초기 추정했습니다.' : '링크를 입력하지 않아 상호명 기준으로 초기 추정했습니다.'),
      finalUrl: (snapshot && snapshot.finalUrl) || url,
      pageTitle: (snapshot && snapshot.title) || '',
      headingsCount: 0,
      sampleHeadings: [],
      jsonLdTypes: [],
      detectedAddress: ''
    }
  };
}


const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// --- Signed auth token (HMAC-SHA256). 비밀키는 환경변수 AUTH_SECRET 또는 .auth_secret 파일(서버 최초 실행 시 자동 생성) ---
const AUTH_SECRET_PATH = path.join(__dirname, '.auth_secret');
function loadAuthSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  try {
    return fs.readFileSync(AUTH_SECRET_PATH, 'utf8').trim();
  } catch (e) {
    const secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(AUTH_SECRET_PATH, secret, { mode: 0o600 });
    return secret;
  }
}
const AUTH_SECRET = loadAuthSecret();
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function signToken(user) {
  const payload = Buffer.from(JSON.stringify({ uid: user.id, email: user.email, tv: user.tokenVersion || 0, exp: Date.now() + TOKEN_TTL_MS })).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function verifyToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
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

function getAuthUser(req) {
  const header = req.headers['authorization'] || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  return verifyToken(token);
}

// 토큰이 유효하고, 해당 회원이 아직 존재하며, 비밀번호 변경 등으로 무효화되지 않았을 때만 회원을 돌려준다
function authenticateUser(req, users) {
  const payload = getAuthUser(req);
  if (!payload) return null;
  const user = users.find(u => u.id === payload.uid && u.email.toLowerCase() === String(payload.email).toLowerCase());
  if (!user) return null;
  if ((payload.tv || 0) !== (user.tokenVersion || 0)) return null;
  return user;
}

function publicUser(user) {
  const isEmailAccount = normalizeProvider(user.provider) === 'email';
  return {
    id: user.id,
    name: user.name,
    brand: user.brand || '',
    email: user.email,
    marketingOptIn: Boolean(user.marketingOptIn),
    provider: user.provider || 'email',
    createdAt: user.createdAt,
    emailVerified: isEmailAccount ? user.emailVerified === true : true
  };
}

// --- 이메일 발송 (Brevo 무료 요금제: 하루 300통) ---
const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
const BREVO_API_URL = process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email';
const MAIL_FROM_EMAIL = process.env.MAIL_FROM_EMAIL || '';
const MAIL_FROM_NAME = process.env.MAIL_FROM_NAME || 'MarketingMap';
// 메일 속 링크는 반드시 설정된 주소로 만든다 (요청의 Host 헤더를 쓰면 비밀번호 재설정 링크 조작이 가능해짐)
const PUBLIC_BASE_URL = String(process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
const MAIL_DAILY_LIMIT = Number(process.env.MAIL_DAILY_LIMIT) || 250; // 무료 한도(300)보다 낮게
const MAIL_ENABLED = Boolean(BREVO_API_KEY && MAIL_FROM_EMAIL && PUBLIC_BASE_URL);
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
let mailDay = '';
let mailCount = 0;

function linkBase() {
  return PUBLIC_BASE_URL || `http://localhost:${PORT}`;
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

// 일회용 토큰: 메일에는 원본을, DB에는 해시만 저장한다
function newOneTimeToken() {
  const token = crypto.randomBytes(32).toString('base64url');
  return { token, hash: sha256Hex(token) };
}

function escapeHtmlServer(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function mailLayout(title, bodyHtml, ctaLabel, ctaLink) {
  return `<!doctype html><html lang="ko"><body style="margin:0;background:#f4f4f5;font-family:-apple-system,'Malgun Gothic',sans-serif;">
<div style="max-width:520px;margin:0 auto;padding:28px 16px;">
<div style="background:#ffffff;border-radius:14px;padding:32px 28px;border:1px solid #e5e7eb;">
<div style="font-size:13px;font-weight:800;color:#ff6b00;letter-spacing:.4px;margin-bottom:18px;">MarketingMap</div>
<h1 style="font-size:20px;color:#111;margin:0 0 14px;">${escapeHtmlServer(title)}</h1>
<div style="font-size:14px;line-height:1.7;color:#374151;">${bodyHtml}</div>
<div style="margin:26px 0;"><a href="${escapeHtmlServer(ctaLink)}" style="display:inline-block;background:#ff6b00;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:10px;">${escapeHtmlServer(ctaLabel)}</a></div>
<div style="font-size:12px;color:#6b7280;line-height:1.6;">버튼이 열리지 않으면 아래 주소를 브라우저에 붙여 넣어 주세요.<br><span style="word-break:break-all;color:#374151;">${escapeHtmlServer(ctaLink)}</span></div>
</div>
<div style="font-size:11px;color:#9ca3af;text-align:center;margin-top:16px;line-height:1.6;">본 메일은 MarketingMap 서비스 이용과 관련하여 발송된 안내 메일입니다.<br>본인이 요청하지 않았다면 이 메일을 무시하셔도 됩니다.</div>
</div></body></html>`;
}

function buildVerificationMail(user, link) {
  const subject = '[MarketingMap] 이메일 인증을 완료해 주세요';
  const html = mailLayout(
    '이메일 인증',
    `<strong>${escapeHtmlServer(user.name)}</strong>님, MarketingMap에 가입해 주셔서 감사합니다.<br>아래 버튼을 눌러 이메일 주소 인증을 완료해 주세요. 링크는 24시간 동안 유효합니다.`,
    '이메일 인증하기',
    link
  );
  const text = `${user.name}님, MarketingMap에 가입해 주셔서 감사합니다.\n아래 주소를 열어 이메일 인증을 완료해 주세요. (24시간 유효)\n\n${link}\n\n본인이 요청하지 않았다면 이 메일을 무시해 주세요.`;
  return { subject, html, text };
}

function buildResetMail(user, link) {
  const subject = '[MarketingMap] 비밀번호 재설정 안내';
  const html = mailLayout(
    '비밀번호 재설정',
    `<strong>${escapeHtmlServer(user.name)}</strong>님, 비밀번호 재설정을 요청하셨습니다.<br>아래 버튼을 눌러 새 비밀번호를 설정해 주세요. 링크는 30분 동안만 유효하며 한 번만 사용할 수 있습니다.`,
    '비밀번호 재설정하기',
    link
  );
  const text = `${user.name}님, 비밀번호 재설정을 요청하셨습니다.\n아래 주소를 열어 새 비밀번호를 설정해 주세요. (30분 유효, 1회용)\n\n${link}\n\n본인이 요청하지 않았다면 이 메일을 무시해 주세요. 비밀번호는 변경되지 않습니다.`;
  return { subject, html, text };
}

function buildPasswordChangedMail(user) {
  const subject = '[MarketingMap] 비밀번호가 변경되었습니다';
  const html = mailLayout(
    '비밀번호 변경 안내',
    `<strong>${escapeHtmlServer(user.name)}</strong>님의 계정 비밀번호가 방금 변경되었습니다.<br>본인이 변경하지 않았다면 즉시 비밀번호 재설정을 다시 진행해 주세요.`,
    'MarketingMap 열기',
    linkBase() + '/'
  );
  const text = `${user.name}님의 계정 비밀번호가 방금 변경되었습니다.\n본인이 변경하지 않았다면 즉시 비밀번호 재설정을 다시 진행해 주세요.\n${linkBase()}/`;
  return { subject, html, text };
}

// 반환: { ok, mode?, reason? } - 실패해도 예외를 던지지 않는다 (메일 장애가 가입/로그인을 막지 않도록)
async function sendMail({ to, subject, html, text }) {
  if (!MAIL_ENABLED) {
    console.log(`[메일(콘솔 모드)] 수신: ${to} | 제목: ${subject}\n${text}\n`);
    return { ok: true, mode: 'console' };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (mailDay !== today) { mailDay = today; mailCount = 0; }
  if (mailCount >= MAIL_DAILY_LIMIT) {
    console.warn('[메일] 일일 발송 한도에 도달해 발송하지 않았습니다.');
    return { ok: false, reason: 'daily_limit' };
  }
  mailCount++;
  try {
    const resp = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: { name: MAIL_FROM_NAME, email: MAIL_FROM_EMAIL }, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
      signal: AbortSignal.timeout(10000)
    });
    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      console.error(`[메일] 발송 실패 (${resp.status}): ${detail.slice(0, 200)}`);
      return { ok: false, reason: 'provider_error' };
    }
    return { ok: true, mode: 'brevo' };
  } catch (e) {
    console.error('[메일] 발송 오류:', e.message + (e.cause ? ' (' + (e.cause.code || e.cause.message || e.cause) + ')' : ''));
    return { ok: false, reason: 'network' };
  }
}

// --- Social credential verification ---
function authError(status, publicMessage) {
  const err = new Error(publicMessage);
  err.status = status;
  err.publicMessage = publicMessage;
  return err;
}

async function fetchProviderJson(url, headers = {}) {
  let resp;
  try {
    resp = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
  } catch (e) {
    throw authError(503, '소셜 인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }
  if (!resp.ok) {
    throw authError(401, '소셜 인증 정보가 유효하지 않거나 만료되었습니다. 다시 로그인해 주세요.');
  }
  try {
    return await resp.json();
  } catch (e) {
    throw authError(502, '소셜 인증 응답을 해석하지 못했습니다.');
  }
}

function normalizeProvider(label) {
  const s = String(label || '').toLowerCase();
  if (s.includes('kakao') || s.includes('카카오')) return 'kakao';
  if (s.includes('google') || s.includes('구글')) return 'google';
  if (s.includes('naver') || s.includes('네이버')) return 'naver';
  return 'email';
}

// 반환: { providerKey, providerId, email, emailVerified, name }  (모두 제공사 응답에서 가져온 값)
async function verifySocialCredential(body) {
  const key = String(body.providerKey || '').toLowerCase();
  const accessToken = typeof body.accessToken === 'string' ? body.accessToken.trim() : '';
  const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';

  if (key === 'kakao') {
    if (!accessToken) throw authError(401, '카카오 인증 정보가 없습니다. 다시 로그인해 주세요.');
    const auth = { Authorization: 'Bearer ' + accessToken };
    const me = await fetchProviderJson(KAKAO_API_BASE + '/v2/user/me', auth);
    if (!me || !me.id) throw authError(401, '카카오 계정 정보를 확인하지 못했습니다.');
    if (KAKAO_APP_ID) {
      const info = await fetchProviderJson(KAKAO_API_BASE + '/v1/user/access_token_info', auth);
      if (String(info.app_id) !== String(KAKAO_APP_ID)) {
        throw authError(401, '이 서비스에서 발급된 카카오 인증 정보가 아닙니다.');
      }
    }
    const acct = me.kakao_account || {};
    const hasVerifiedEmail = Boolean(acct.email && acct.is_email_valid && acct.is_email_verified);
    return {
      providerKey: 'kakao',
      providerId: String(me.id),
      email: String(acct.email || ('kakao_' + me.id + '@' + SOCIAL_PLACEHOLDER_DOMAIN)).toLowerCase(),
      emailVerified: hasVerifiedEmail,
      name: (acct.profile && acct.profile.nickname) || (me.properties && me.properties.nickname) || '카카오 회원'
    };
  }

  if (key === 'google') {
    if (!accessToken && !idToken) throw authError(401, 'Google 인증 정보가 없습니다. 다시 로그인해 주세요.');
    const query = idToken ? 'id_token=' + encodeURIComponent(idToken) : 'access_token=' + encodeURIComponent(accessToken);
    const info = await fetchProviderJson(GOOGLE_TOKENINFO_URL + '?' + query);
    if (info.aud !== GOOGLE_CLIENT_ID && info.azp !== GOOGLE_CLIENT_ID) {
      throw authError(401, '이 서비스에서 발급된 Google 인증 정보가 아닙니다.');
    }
    if (!info.sub) throw authError(401, 'Google 계정 정보를 확인하지 못했습니다.');
    if (!info.email) throw authError(401, 'Google 계정에서 이메일을 가져오지 못했습니다. 이메일 제공에 동의해 주세요.');
    let name = info.name || '';
    if (!name && accessToken) {
      try {
        const profile = await fetchProviderJson(GOOGLE_USERINFO_URL, { Authorization: 'Bearer ' + accessToken });
        name = profile.name || '';
      } catch (e) { /* 이름은 선택 정보 */ }
    }
    return {
      providerKey: 'google',
      providerId: String(info.sub),
      email: String(info.email).toLowerCase(),
      emailVerified: String(info.email_verified) === 'true',
      name: name || '구글 회원'
    };
  }

  if (key === 'naver') {
    if (!accessToken) throw authError(401, '네이버 인증 정보가 없습니다. 다시 로그인해 주세요.');
    const me = await fetchProviderJson(NAVER_API_BASE + '/v1/nid/me', { Authorization: 'Bearer ' + accessToken });
    const r = me && me.response;
    if (!me || me.resultcode !== '00' || !r || !r.id) throw authError(401, '네이버 계정 정보를 확인하지 못했습니다.');
    return {
      providerKey: 'naver',
      providerId: String(r.id),
      email: String(r.email || ('naver_' + r.id + '@' + SOCIAL_PLACEHOLDER_DOMAIN)).toLowerCase(),
      emailVerified: false, // 네이버 연락처 이메일은 소유 확인이 보장되지 않으므로 이메일만으로 기존 계정과 연결하지 않는다
      name: r.name || r.nickname || '네이버 회원'
    };
  }

  throw authError(400, '지원하지 않는 소셜 로그인 방식입니다.');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, originalHash] = storedHash.split(':');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

const USERS_BAK_PATH = USERS_DB_PATH + '.bak';

// 임시 파일에 쓴 뒤 교체(rename)하여, 쓰는 도중 중단되어도 기존 파일이 깨지지 않게 한다
function writeFileAtomic(filePath, data) {
  const tmpPath = filePath + '.tmp';
  fs.writeFileSync(tmpPath, data, { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function readUsersFile(filePath) {
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  if (!Array.isArray(parsed)) throw new Error('회원 파일 형식이 올바르지 않습니다(배열이 아님)');
  return parsed;
}

function restoreUsersFromBackup(reason) {
  if (!fs.existsSync(USERS_BAK_PATH)) return null;
  try {
    const users = readUsersFile(USERS_BAK_PATH);
    writeFileAtomic(USERS_DB_PATH, JSON.stringify(users, null, 2));
    console.warn('[복구] ' + reason + ' → 백업(' + path.basename(USERS_BAK_PATH) + ')에서 회원 ' + users.length + '명을 복구했습니다.');
    return users;
  } catch (e) {
    console.error('[치명] 백업 파일도 읽을 수 없습니다:', e.message);
    return null;
  }
}

// 손상된 파일을 빈 목록으로 간주해 덮어쓰지 않는다: 백업 복구에 실패하면 예외를 던져 서버가 멈추게 한다
function loadUsers() {
  if (!fs.existsSync(USERS_DB_PATH)) {
    const restored = restoreUsersFromBackup('회원 파일이 없음');
    if (restored) return restored;
    writeFileAtomic(USERS_DB_PATH, '[]');
    return [];
  }
  try {
    return readUsersFile(USERS_DB_PATH);
  } catch (err) {
    console.error('[치명] 회원 파일을 읽을 수 없습니다:', err.message);
    const corruptCopy = USERS_DB_PATH.replace(/\.json$/, '') + '.corrupt-' + Date.now() + '.json';
    try {
      fs.copyFileSync(USERS_DB_PATH, corruptCopy);
      console.error('[보존] 손상된 파일을 ' + path.basename(corruptCopy) + ' 로 보관했습니다.');
    } catch (copyErr) { /* 보관 실패는 무시 */ }
    const restored = restoreUsersFromBackup('회원 파일 손상');
    if (restored) return restored;
    const fatal = new Error('USERS_DB_UNREADABLE');
    fatal.code = 'USERS_DB_UNREADABLE';
    throw fatal;
  }
}

// 저장 실패 시 예외를 던진다 (실패했는데 성공으로 응답하는 일이 없도록)
function saveUsers(users) {
  if (!Array.isArray(users)) throw new Error('saveUsers: 배열이 아닙니다');
  if (fs.existsSync(USERS_DB_PATH)) {
    try {
      fs.copyFileSync(USERS_DB_PATH, USERS_BAK_PATH);
    } catch (e) {
      console.error('[경고] 회원 파일 백업 실패:', e.message);
    }
  }
  writeFileAtomic(USERS_DB_PATH, JSON.stringify(users, null, 2));
}

// --- 보안 헬퍼: 클라이언트 IP, 요청 제한(rate limit), CORS, 보안 헤더 ---
const RATE_SCALE = Number(process.env.RATE_LIMIT_SCALE) || 1; // 테스트용 배율
const rateBuckets = new Map();
const failureBuckets = new Map();

function pruneBucket(list, windowMs, now) {
  while (list.length && list[0] <= now - windowMs) list.shift();
  return list;
}

function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const list = pruneBucket(rateBuckets.get(key) || [], windowMs, now);
  if (list.length >= limit * RATE_SCALE) {
    rateBuckets.set(key, list);
    return { ok: false, retryAfter: Math.max(1, Math.ceil((list[0] + windowMs - now) / 1000)) };
  }
  list.push(now);
  rateBuckets.set(key, list);
  return { ok: true, retryAfter: 0 };
}

function failureCount(key, windowMs) {
  const list = pruneBucket(failureBuckets.get(key) || [], windowMs, Date.now());
  failureBuckets.set(key, list);
  return list.length;
}
function recordFailure(key) {
  const list = failureBuckets.get(key) || [];
  list.push(Date.now());
  failureBuckets.set(key, list);
}
function clearFailures(key) {
  failureBuckets.delete(key);
}

setInterval(() => {
  const now = Date.now();
  for (const [k, list] of rateBuckets) { pruneBucket(list, 3600 * 1000, now); if (!list.length) rateBuckets.delete(k); }
  for (const [k, list] of failureBuckets) { pruneBucket(list, 3600 * 1000, now); if (!list.length) failureBuckets.delete(k); }
}, 10 * 60 * 1000).unref();

// 프록시(Cloudflare 터널 등) 뒤에서는 로컬호스트로 접속하므로, 로컬 연결일 때만 전달 헤더의 실제 IP를 사용한다
function clientIp(req) {
  const remote = (req.socket && req.socket.remoteAddress) || '';
  const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  if (isLoopback) {
    const forwarded = req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return String(forwarded);
  }
  return remote || 'unknown';
}

const DEFAULT_ALLOWED_ORIGINS = ['https://marketingmap.co.kr', 'https://www.marketingmap.co.kr', 'https://inewscom100454-spec.github.io', 'http://localhost:3000', 'http://127.0.0.1:3000'];
const ALLOWED_ORIGINS = Array.from(new Set([
  ...DEFAULT_ALLOWED_ORIGINS,
  ...String(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean)
]));
function allowedCorsOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return '';
  if (ALLOWED_ORIGINS.includes(origin)) return origin;
  try {
    if (new URL(origin).host === req.headers.host) return origin; // 같은 출처
  } catch (e) { /* 잘못된 Origin */ }
  return '';
}

function applySecurityHeaders(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (String(req.url || '').startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  const corsOrigin = allowedCorsOrigin(req);
  if (corsOrigin) {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Vary', 'Origin');
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload), 'utf-8');
}

const MAX_BODY_BYTES = 100 * 1024;
function parseRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf-8');
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

if (!MAIL_ENABLED) console.warn('[메일] BREVO_API_KEY / MAIL_FROM_EMAIL / PUBLIC_BASE_URL 중 설정되지 않은 값이 있어 이메일을 실제로 보내지 않고 콘솔에만 출력합니다. (이메일 인증·비밀번호 재설정 메일 사용 시 .env 설정 필요)');
if (!KAKAO_APP_ID) console.warn('[보안] KAKAO_APP_ID가 설정되지 않았습니다. 다른 카카오 앱에서 발급된 토큰도 허용됩니다. (환경변수 KAKAO_APP_ID 설정 권장)');

// 시작 시 회원 DB 검사: 손상되었고 복구도 불가능하면 빈 목록으로 덮어쓰지 않고 서버를 중단한다
try {
  loadUsers();
} catch (e) {
  console.error('\n[치명] 회원 데이터를 불러올 수 없어 서버를 시작하지 않습니다.');
  console.error('       손상된 users 파일과 .bak 백업을 확인해 주세요. (손상 파일은 users.corrupt-*.json 으로 보관됨)\n');
  process.exit(1);
}

process.on('unhandledRejection', (reason) => {
  console.error('[오류] 처리되지 않은 비동기 오류:', reason);
});

const server = http.createServer(async (req, res) => {
  applySecurityHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '600'
    });
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const reqPath = parsedUrl.pathname;
  const ip = clientIp(req);
  const limited = (key, limit, windowMs) => {
    const r = rateLimit(key, limit, windowMs);
    if (r.ok) return false;
    res.setHeader('Retry-After', String(r.retryAfter));
    sendJson(res, 429, { ok: false, message: `요청이 너무 많습니다. ${r.retryAfter}초 후 다시 시도해 주세요.` });
    return true;
  };
  if (reqPath === '/api/auth/check-email' && req.method === 'GET' && limited('chk:' + ip, 30, 60 * 1000)) return;
  if (reqPath === '/api/auth/register' && req.method === 'POST' && limited('reg:' + ip, 10, 60 * 60 * 1000)) return;
  if (reqPath === '/api/auth/login' && req.method === 'POST' && limited('login:' + ip, 40, 15 * 60 * 1000)) return;
  if (reqPath === '/api/auth/social' && req.method === 'POST' && limited('soc:' + ip, 30, 10 * 60 * 1000)) return;
  if (reqPath === '/api/auth/account/delete' && req.method === 'POST' && limited('del:' + ip, 10, 15 * 60 * 1000)) return;
  if (reqPath === '/api/auth/profile/marketing' && req.method === 'POST' && limited('mkt:' + ip, 30, 10 * 60 * 1000)) return;
  if (reqPath === '/api/auth/verify-email' && req.method === 'GET' && limited('ver:' + ip, 30, 10 * 60 * 1000)) return;
  if (reqPath === '/api/auth/resend-verification' && req.method === 'POST' && limited('rsv:' + ip, 10, 60 * 60 * 1000)) return;
  if (reqPath === '/api/auth/password-reset/request' && req.method === 'POST' && limited('rstr:' + ip, 10, 60 * 60 * 1000)) return;
  if (reqPath === '/api/auth/password-reset/confirm' && req.method === 'POST' && limited('rstc:' + ip, 20, 60 * 60 * 1000)) return;
  if (reqPath === '/api/auth/me' && req.method === 'GET' && limited('me:' + ip, 60, 10 * 60 * 1000)) return;
  if (reqPath === '/api/chat' && req.method === 'POST' && limited('chat:' + ip, 60, 10 * 60 * 1000)) return;
  if (reqPath === '/api/analyze-business' && req.method === 'POST' && limited('anlz:' + ip, 30, 10 * 60 * 1000)) return;
  if (reqPath === '/api/generate-strategy' && req.method === 'POST' && limited('gen:' + ip, 20, 10 * 60 * 1000)) return;

  // --- AUTHENTICATION API ENDPOINTS ---
  if (reqPath === '/api/auth/check-email' && req.method === 'GET') {
    const email = (parsedUrl.searchParams.get('email') || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return sendJson(res, 400, { ok: false, message: '올바른 이메일 주소를 입력해 주세요.' });
    }
    const users = loadUsers();
    const exists = users.some(u => u.email.toLowerCase() === email);
    return sendJson(res, 200, {
      ok: true,
      available: !exists,
      message: exists ? '이미 가입된 이메일 주소입니다.' : '사용 가능한 이메일 주소입니다.'
    });
  }

  if (reqPath === '/api/auth/register' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      const name = (body.name || '').trim();
      const brand = (body.brand || '').trim();
      const email = (body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const marketingOptIn = Boolean(body.marketingOptIn);
      const termsAge = Boolean(body.termsAge);
      const termsService = Boolean(body.termsService);
      const termsPrivacy = Boolean(body.termsPrivacy);
        const phone = (body.phone || "").trim();
        const gender = (body.gender || "M").trim();
        const birth = (body.birth || "").trim();
        const vipCode = (body.vipCode || "").trim();
        const smsOptIn = Boolean(body.smsOptIn);
        const industry = (body.industry || '').trim();

      if (!name) {
        return sendJson(res, 400, { ok: false, message: '대표자 성함을 입력해 주세요.' });
      }
      if (!email || !email.includes('@')) {
        return sendJson(res, 400, { ok: false, message: '유효한 이메일 주소를 입력해 주세요.' });
      }
      if (email.endsWith('@' + SOCIAL_PLACEHOLDER_DOMAIN)) {
        return sendJson(res, 400, { ok: false, message: '사용할 수 없는 이메일 주소입니다.' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { ok: false, message: '비밀번호는 6자 이상 입력해 주세요.' });
      }
      if (!termsAge || !termsService || !termsPrivacy) {
        return sendJson(res, 400, { ok: false, message: '서비스 이용을 위해 필수 약관에 모두 동의해 주세요.' });
      }

      const users = loadUsers();
      const existing = users.find(u => u.email.toLowerCase() === email);
      if (existing) {
        return sendJson(res, 409, { ok: false, message: '이미 가입된 이메일 주소입니다. 로그인 탭에서 로그인해 주세요.' });
      }

      const now = new Date().toISOString();
      const newUser = {
        id: 'usr_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
        name,
        brand,
        email,
        passwordHash: hashPassword(password),
        marketingOptIn,
          phone,
          gender,
          birth,
          vipCode,
          smsOptIn,
          industry,
        termsAgreedAt: now,
        marketingConsentAt: (marketingOptIn || smsOptIn) ? now : null,
        provider: 'email',
        createdAt: now,
        lastLoginAt: now
      };

      const verification = newOneTimeToken();
      newUser.emailVerified = false;
      newUser.emailVerifyHash = verification.hash;
      newUser.emailVerifyExpiresAt = Date.now() + VERIFY_TOKEN_TTL_MS;

      users.push(newUser);
      saveUsers(users);

      const verifyLink = `${linkBase()}/api/auth/verify-email?token=${encodeURIComponent(verification.token)}`;
      const sentResult = await sendMail({ to: newUser.email, ...buildVerificationMail(newUser, verifyLink) });

      const token = signToken(newUser);
      return sendJson(res, 201, {
        verificationSent: sentResult.ok,
        ok: true,
        message: `환영합니다, ${newUser.name}님! 회원가입이 완료되었습니다.`,
        token,
        user: {
          id: newUser.id,
          name: newUser.name,
          brand: newUser.brand,
          email: newUser.email,
          provider: newUser.provider,
          createdAt: newUser.createdAt,
          emailVerified: false
        }
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: '회원가입 요청 처리 중 오류가 발생했습니다.' });
    }
  }

  if (reqPath === '/api/auth/login' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      const email = (body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!email || !password) {
        return sendJson(res, 400, { ok: false, message: '이메일과 비밀번호를 모두 입력해 주세요.' });
      }

      const failKey = 'login:' + ip + '|' + email;
      if (failureCount(failKey, 15 * 60 * 1000) >= 8 * RATE_SCALE) {
        res.setHeader('Retry-After', '900');
        return sendJson(res, 429, { ok: false, message: '로그인 시도가 너무 많습니다. 15분 후 다시 시도해 주세요.' });
      }

      const users = loadUsers();
      const user = users.find(u => u.email.toLowerCase() === email);
      if (!user) {
        recordFailure(failKey);
        return sendJson(res, 401, { ok: false, message: '가입되지 않은 이메일입니다. 먼저 무료 회원가입을 진행해 주세요.' });
      }

      if (!verifyPassword(password, user.passwordHash)) {
        recordFailure(failKey);
        return sendJson(res, 401, { ok: false, message: '비밀번호가 일치하지 않습니다. 다시 확인해 주세요.' });
      }

      clearFailures(failKey);
      user.lastLoginAt = new Date().toISOString();
      saveUsers(users);

      const token = signToken(user);
      return sendJson(res, 200, {
        ok: true,
        message: `${user.name}님, 환영합니다!`,
        token,
        user: {
          id: user.id,
          name: user.name,
          brand: user.brand || '',
          email: user.email,
          marketingOptIn: Boolean(user.marketingOptIn),
          emailVerified: normalizeProvider(user.provider) === 'email' ? user.emailVerified === true : true,
          provider: user.provider || 'email',
          createdAt: user.createdAt
        }
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: '로그인 처리 중 오류가 발생했습니다.' });
    }
  }

  if (reqPath === '/api/auth/social' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      const termsAgreed = Boolean(body.termsAgreed);
      const marketingOptIn = Boolean(body.marketingOptIn);

      // 이메일/이름은 클라이언트 입력이 아니라 제공사 API 응답으로만 결정한다
      let identity;
      try {
        identity = await verifySocialCredential(body);
      } catch (verifyErr) {
        return sendJson(res, verifyErr.status || 401, { ok: false, message: verifyErr.publicMessage || '소셜 인증 정보를 확인하지 못했습니다.' });
      }

      const users = loadUsers();
      const now = new Date().toISOString();
      let user = users.find(u => u.providerKey === identity.providerKey && u.providerId === identity.providerId);

      // 이전 버전에서 가입한 소셜 회원(providerId 없음)은, 제공사가 이메일 소유를 확인해 준 경우에만 연결한다
      if (!user && identity.emailVerified) {
        user = users.find(u => !u.providerId && u.email.toLowerCase() === identity.email && normalizeProvider(u.provider) === identity.providerKey);
        if (user) {
          user.providerKey = identity.providerKey;
          user.providerId = identity.providerId;
        }
      }

      if (!user) {
        // 같은 이메일로 이미 다른 방식(이메일 가입 등)으로 만든 계정이 있으면 자동 연결하지 않는다 (계정 선점 공격 방지)
        const sameEmail = users.find(u => u.email.toLowerCase() === identity.email);
        if (sameEmail) {
          const existingLabel = PROVIDER_LABELS[normalizeProvider(sameEmail.provider)] || sameEmail.provider;
          return sendJson(res, 409, { ok: false, message: '이 이메일은 이미 ' + existingLabel + ' 방식으로 가입되어 있습니다. 기존 방식으로 로그인해 주세요.' });
        }
        if (!termsAgreed) {
          return sendJson(res, 400, { ok: false, needsConsent: true, message: '서비스 이용약관과 개인정보 수집·이용에 동의해 주세요.' });
        }
        user = {
          id: 'usr_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
          name: identity.name,
          brand: '',
          email: identity.email,
          passwordHash: hashPassword(crypto.randomBytes(12).toString('hex')),
          marketingOptIn: marketingOptIn,
          termsAgreedAt: now,
          marketingConsentAt: marketingOptIn ? now : null,
          provider: PROVIDER_LABELS[identity.providerKey],
          providerKey: identity.providerKey,
          providerId: identity.providerId,
          emailVerified: identity.emailVerified,
          createdAt: now,
          lastLoginAt: now
        };
        users.push(user);
      } else {
        user.lastLoginAt = now;
        if (!user.name && identity.name) user.name = identity.name;
        if (termsAgreed) {
          user.termsAgreedAt = now;
          user.marketingOptIn = marketingOptIn;
          user.marketingConsentAt = marketingOptIn ? now : null;
        }
      }
      saveUsers(users);

      const token = signToken(user);
      return sendJson(res, 200, {
        ok: true,
        message: `${user.name}님, ${user.provider} 계정으로 시작합니다!`,
        token,
        user: {
          id: user.id,
          name: user.name,
          brand: user.brand || '',
          email: user.email,
          marketingOptIn: Boolean(user.marketingOptIn),
          emailVerified: normalizeProvider(user.provider) === 'email' ? user.emailVerified === true : true,
          provider: user.provider,
          createdAt: user.createdAt
        }
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, message: '소셜 인증 처리 중 오류가 발생했습니다.' });
    }
  }

  // Update marketing opt-in
  if (reqPath === '/api/auth/profile/marketing' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      const users = loadUsers();
      const user = authenticateUser(req, users);
      if (!user) {
        return sendJson(res, 401, { ok: false, message: '로그인이 필요합니다. 다시 로그인해 주세요.' });
      }
      const requestedEmail = (body.email || '').trim().toLowerCase();
      if (requestedEmail && requestedEmail !== user.email.toLowerCase()) {
        return sendJson(res, 403, { ok: false, message: '본인 계정의 수신 설정만 변경할 수 있습니다.' });
      }
      const marketingOptIn = Boolean(body.marketingOptIn);
      user.marketingOptIn = marketingOptIn;
      user.marketingConsentAt = marketingOptIn ? new Date().toISOString() : null;
      saveUsers(users);
      return sendJson(res, 200, { ok: true, message: '마케팅 수신 상태가 성공적으로 변경되었습니다.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: '서버 오류' });
    }
  }

  // 내 정보 조회 (로그인 상태 확인 + 최신 인증/수신 상태 동기화)
  if (reqPath === '/api/auth/me' && req.method === 'GET') {
    try {
      const users = loadUsers();
      const user = authenticateUser(req, users);
      if (!user) {
        return sendJson(res, 401, { ok: false, message: '로그인이 필요합니다.' });
      }
      return sendJson(res, 200, { ok: true, user: publicUser(user) });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: '서버 오류' });
    }
  }

  // 이메일 인증 링크 (메일 속 링크 클릭): 성공/실패와 관계없이 메인 화면으로 이동시키며 결과를 쿼리로 전달
  if (reqPath === '/api/auth/verify-email' && req.method === 'GET') {
    let verified = false;
    try {
      const token = parsedUrl.searchParams.get('token') || '';
      if (token) {
        const hash = sha256Hex(token);
        const users = loadUsers();
        const user = users.find(u => u.emailVerifyHash && u.emailVerifyHash === hash);
        if (user && (user.emailVerifyExpiresAt || 0) > Date.now()) {
          user.emailVerified = true;
          delete user.emailVerifyHash;
          delete user.emailVerifyExpiresAt;
          saveUsers(users);
          verified = true;
        }
      }
    } catch (err) {
      console.error('[이메일 인증] 처리 오류:', err.message);
    }
    res.writeHead(302, { Location: '/?emailVerified=' + (verified ? '1' : '0') });
    return res.end();
  }

  // 인증 메일 다시 보내기 (로그인 필요)
  if (reqPath === '/api/auth/resend-verification' && req.method === 'POST') {
    try {
      const users = loadUsers();
      const user = authenticateUser(req, users);
      if (!user) {
        return sendJson(res, 401, { ok: false, message: '로그인이 필요합니다. 다시 로그인해 주세요.' });
      }
      if (normalizeProvider(user.provider) !== 'email') {
        return sendJson(res, 400, { ok: false, message: '이메일로 가입한 회원만 이메일 인증이 필요합니다.' });
      }
      if (user.emailVerified === true) {
        return sendJson(res, 200, { ok: true, alreadyVerified: true, message: '이미 인증이 완료된 이메일입니다.' });
      }
      if (!rateLimit('rsvu:' + user.id, 3, 60 * 60 * 1000).ok) {
        return sendJson(res, 429, { ok: false, message: '인증 메일은 1시간에 3번까지 보낼 수 있습니다. 잠시 후 다시 시도해 주세요.' });
      }
      const verification = newOneTimeToken();
      user.emailVerifyHash = verification.hash;
      user.emailVerifyExpiresAt = Date.now() + VERIFY_TOKEN_TTL_MS;
      saveUsers(users);
      const link = `${linkBase()}/api/auth/verify-email?token=${encodeURIComponent(verification.token)}`;
      const result = await sendMail({ to: user.email, ...buildVerificationMail(user, link) });
      if (!result.ok) {
        return sendJson(res, 503, { ok: false, message: '인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.' });
      }
      return sendJson(res, 200, { ok: true, message: '인증 메일을 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: '인증 메일 처리 중 오류가 발생했습니다.' });
    }
  }

  // 비밀번호 재설정 요청: 가입 여부와 관계없이 항상 같은 응답을 주어 이메일 가입 여부를 알아낼 수 없게 한다
  if (reqPath === '/api/auth/password-reset/request' && req.method === 'POST') {
    const genericReply = { ok: true, message: '가입된 이메일이라면 비밀번호 재설정 안내 메일을 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요. 링크는 30분 동안 유효합니다.' };
    try {
      const body = await parseRequestBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      if (email && email.includes('@') && email.length <= 254) {
        const users = loadUsers();
        const user = users.find(u => u.email.toLowerCase() === email);
        if (user && normalizeProvider(user.provider) === 'email' && rateLimit('rstu:' + user.id, 3, 60 * 60 * 1000).ok) {
          const reset = newOneTimeToken();
          user.resetHash = reset.hash;
          user.resetExpiresAt = Date.now() + RESET_TOKEN_TTL_MS;
          saveUsers(users);
          const link = `${linkBase()}/?reset=${encodeURIComponent(reset.token)}`;
          // 응답 시간으로 가입 여부를 추측하지 못하도록 메일 발송을 기다리지 않는다
          sendMail({ to: user.email, ...buildResetMail(user, link) }).catch(() => {});
        }
      }
    } catch (err) {
      console.error('[비밀번호 재설정] 요청 처리 오류:', err.message);
    }
    return sendJson(res, 200, genericReply);
  }

  // 비밀번호 재설정 확정: 일회용 토큰 + 새 비밀번호
  if (reqPath === '/api/auth/password-reset/confirm' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      const token = String(body.token || '');
      const password = String(body.password || '');
      if (password.length < 6) {
        return sendJson(res, 400, { ok: false, message: '비밀번호는 6자 이상 입력해 주세요.' });
      }
      const users = loadUsers();
      const hash = token ? sha256Hex(token) : '';
      const user = hash ? users.find(u => u.resetHash && u.resetHash === hash) : null;
      if (!user || (user.resetExpiresAt || 0) < Date.now()) {
        return sendJson(res, 400, { ok: false, message: '재설정 링크가 만료되었거나 올바르지 않습니다. 비밀번호 찾기를 다시 진행해 주세요.' });
      }
      user.passwordHash = hashPassword(password);
      delete user.resetHash;
      delete user.resetExpiresAt;
      user.tokenVersion = (user.tokenVersion || 0) + 1; // 기존에 로그인되어 있던 모든 기기의 로그인 무효화
      user.emailVerified = true; // 메일의 링크를 열었으므로 이메일 소유가 확인됨
      saveUsers(users);
      for (const key of Array.from(failureBuckets.keys())) {
        if (key.endsWith('|' + user.email.toLowerCase())) failureBuckets.delete(key); // 로그인 잠금 해제
      }
      sendMail({ to: user.email, ...buildPasswordChangedMail(user) }).catch(() => {});
      return sendJson(res, 200, { ok: true, message: '비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: '비밀번호 재설정 처리 중 오류가 발생했습니다.' });
    }
  }

  // 회원 탈퇴: 로그인 토큰 필수, 이메일 가입 회원은 비밀번호 재확인. 계정 정보는 즉시 삭제된다.
  if (reqPath === '/api/auth/account/delete' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      const users = loadUsers();
      const user = authenticateUser(req, users);
      if (!user) {
        return sendJson(res, 401, { ok: false, message: '로그인이 필요합니다. 다시 로그인해 주세요.' });
      }
      if (normalizeProvider(user.provider) === 'email') {
        const failKey = 'del:' + ip + '|' + user.email.toLowerCase();
        if (failureCount(failKey, 15 * 60 * 1000) >= 5 * RATE_SCALE) {
          return sendJson(res, 429, { ok: false, message: '비밀번호 확인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
        }
        if (!verifyPassword(String(body.password || ''), user.passwordHash)) {
          recordFailure(failKey);
          return sendJson(res, 401, { ok: false, message: '비밀번호가 일치하지 않습니다.' });
        }
        clearFailures(failKey);
      }
      users.splice(users.indexOf(user), 1);
      saveUsers(users);
      return sendJson(res, 200, { ok: true, message: '회원 탈퇴가 완료되었습니다. 계정과 개인정보가 삭제되었습니다.' });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: '회원 탈퇴 처리 중 오류가 발생했습니다.' });
    }
  }

  // --- AI SUPPORT CHATBOT ENDPOINT (/api/chat) ---
  if (reqPath === '/api/chat' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      let message = String(body.message || '').trim();
      let rawHistory = Array.isArray(body.history) ? body.history : [];
      if (!message && Array.isArray(body.messages) && body.messages.length > 0) {
        const lastMsg = body.messages[body.messages.length - 1];
        message = String(lastMsg?.content || lastMsg?.text || '').trim();
        rawHistory = body.messages.slice(0, -1);
      }
      if (!message) {
        return sendJson(res, 400, { ok: false, message: '질문 내용을 입력해 주세요.' });
      }
      if (message.length > 2000) {
        return sendJson(res, 400, { ok: false, message: '질문은 2,000자 이내로 입력해 주세요.' });
      }

      const history = sanitizeChatHistory(rawHistory);
      const context = (body.context && typeof body.context === 'object') ? body.context : {};

      // 1순위: 서버 환경변수(.env)에 설정된 API 키 참조
      const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
      const envOpenaiKey = (process.env.OPENAI_API_KEY || '').trim();
      const preferredProvider = (process.env.AI_PROVIDER || body.clientProvider || '').toLowerCase();

      // 2순위: 클라이언트 AI 엔진 설정 모달에서 전달된 키(서버 .env 미설정 시 보조)
      const clientApiKey = String(body.clientApiKey || '').trim();
      const clientModel = String(body.clientModel || '').trim();

      let result = null;
      let upstreamError = null;

      if (preferredProvider === 'openai' && envOpenaiKey) {
        try {
          result = await callOpenAIChatApi({ apiKey: envOpenaiKey, model: process.env.OPENAI_MODEL, message, history, context });
        } catch (e) { upstreamError = e; }
      }
      if (!result && envGeminiKey) {
        try {
          result = await callGeminiChatApi({ apiKey: envGeminiKey, model: process.env.GEMINI_MODEL, message, history, context });
        } catch (e) { upstreamError = e; }
      }
      if (!result && envOpenaiKey) {
        try {
          result = await callOpenAIChatApi({ apiKey: envOpenaiKey, model: process.env.OPENAI_MODEL, message, history, context });
        } catch (e) { upstreamError = e; }
      }
      if (!result && clientApiKey) {
        try {
          if (preferredProvider === 'openai') {
            result = await callOpenAIChatApi({ apiKey: clientApiKey, model: clientModel, message, history, context });
          } else {
            result = await callGeminiChatApi({ apiKey: clientApiKey, model: clientModel, message, history, context });
          }
        } catch (e) { upstreamError = e; }
      }

      if (!result) {
        const fallbackReply = buildAudreyAssistantReply(message, history, context);
        result = { reply: fallbackReply, provider: 'audrey-ai', model: 'audrey-business-v1' };
      }

      return sendJson(res, 200, {
        ok: true,
        reply: result.reply,
        provider: result.provider,
        model: result.model,
        systemInstruction: AUDREY_SYSTEM_INSTRUCTION
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: '오드리 챗봇 응답 처리 중 오류가 발생했습니다.' });
    }
  }

  // --- BUSINESS URL AUTO-ANALYSIS ENDPOINT (/api/analyze-business) ---
  if (reqPath === '/api/analyze-business' && req.method === 'POST') {
    try {
      const body = await parseRequestBody(req);
      const brand = String(body.brand || '').trim().slice(0, 120);
      const rawUrl = String(body.url || '').trim().slice(0, 1000);
      const pastedText = String(body.pastedText || '').trim().slice(0, 3000);
      if (!brand && !rawUrl && !pastedText) {
        return sendJson(res, 400, { ok: false, message: '상호명(브랜드명) 또는 플레이스·웹사이트 링크를 입력해 주세요.' });
      }

      const normalizedUrl = rawUrl
        ? (/^https?:\/\//i.test(rawUrl) ? rawUrl : 'https://' + rawUrl)
        : '';

      const snapshot = normalizedUrl ? await fetchWebPageSnapshot(normalizedUrl) : { fetched: false, blockedReason: '', title: '', description: '', keywords: '', headings: [], paragraphs: [], ldInfo: { types: [], names: [], descriptions: [], offerings: [], knowsAbout: [], addresses: [], faqs: [] }, text: '', jsonLd: null, sourceType: '직접 입력', finalUrl: '' };

      // LLM key check (.env first, then client fallback)
      const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
      const envOpenaiKey = (process.env.OPENAI_API_KEY || '').trim();
      const preferredProvider = (process.env.AI_PROVIDER || body.clientProvider || '').toLowerCase();
      const clientApiKey = String(body.clientApiKey || '').trim();
      const clientModel = String(body.clientModel || '').trim();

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
      if (!analysis && clientApiKey) {
        if (preferredProvider === 'openai') {
          analysis = await callBusinessAnalyzeOpenAI({ apiKey: clientApiKey, model: clientModel, prompt: llmPrompt }).catch(() => null);
        } else {
          analysis = await callBusinessAnalyzeGemini({ apiKey: clientApiKey, model: clientModel, prompt: llmPrompt }).catch(() => null);
        }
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

      return sendJson(res, 200, { ok: true, analysis: finalResult });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: '비즈니스 자동 분석 중 오류가 발생했습니다.' });
    }
  }

  // --- SERVER-SIDE AI STRATEGY GENERATION PROXY (/api/generate-strategy) ---
  if (reqPath === '/api/generate-strategy' && req.method === 'POST') {
    try {
      const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
      if (!envGeminiKey) {
        return sendJson(res, 200, { ok: false, reason: 'no_server_key' });
      }
      const body = await parseRequestBody(req);
      const brand = String(body.brand || '').trim().slice(0, 120);
      if (!brand) {
        return sendJson(res, 400, { ok: false, reason: 'missing_brand', message: '상호명(브랜드명)을 입력해 주세요.' });
      }
      const coreApi = require('./api/_core');
      const userPrompt = coreApi.buildServerStrategyUserPrompt(body);
      const targetModel = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
      const base = (process.env.GEMINI_API_BASE || GEMINI_API_BASE).replace(/\/+$/, '');
      const url = `${base}/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(envGeminiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: coreApi.STRATEGY_SYSTEM_SCHEMA_PROMPT }] },
          contents: [{ parts: [{ text: userPrompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.3, maxOutputTokens: 8192 }
        }),
        signal: AbortSignal.timeout(40000)
      });
      if (resp.ok) {
        const data = await resp.json();
        const txt = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
        const parsed = coreApi.parseAnalyzeJson(txt);
        if (parsed) {
          return sendJson(res, 200, { ok: true, provider: 'gemini', model: targetModel, data: parsed });
        }
      }
      return sendJson(res, 200, { ok: false, reason: 'upstream_failed', message: 'AI 서버 응답이 지연되거나 일시적인 오류가 발생했습니다.' });
    } catch (err) {
      return sendJson(res, 200, { ok: false, reason: 'error', message: 'AI 전략 생성 중 오류가 발생했습니다.' });
    }
  }

  // --- STATIC FILE SERVING ---
  const relativePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  // 회원 데이터(users.*), 숨김 파일(.env, .auth_secret 등), 허용되지 않은 확장자, 폴더 밖 경로는 제공하지 않는다
  const baseName = path.basename(relativePath).toLowerCase();
  const resolvedPath = path.resolve(__dirname, relativePath);
  const blocked = baseName.startsWith('users.')
    || relativePath.split('/').some((seg) => seg.startsWith('.'))
    || !resolvedPath.startsWith(__dirname + path.sep)
    || !MIME_TYPES[path.extname(baseName)];
  if (blocked) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden');
  }

  let filePath = resolvedPath;
  const extname = path.extname(filePath);
  let contentType = MIME_TYPES[extname] || 'application/octet-stream';

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>404 Not Found</h1>', 'utf-8');
      } else {
        res.writeHead(500);
        res.end(`Server Error: ${error.code}`);
      }
    } else {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': extname === '.html' ? 'no-cache' : 'public, max-age=300'
      });
      res.end(content);
    }
  });
});

server.listen(PORT, () => {
  console.log(`MarketingMap Server running at http://localhost:${PORT}/`);
});
