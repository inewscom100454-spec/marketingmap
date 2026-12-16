document.addEventListener('DOMContentLoaded', () => {

  window.sendQuickPrompt = function(promptText) {
    const ideatorInput = document.getElementById('ideator-input');
    if (ideatorInput) {
      ideatorInput.value = promptText;
      const btnDiscussIdea = document.getElementById('btn-discuss-idea');
      if (btnDiscussIdea) {
        btnDiscussIdea.click();
      }
    }
  };

  window.selectGoalChip = function(goalText) {
    const inputConcern = document.getElementById('input-concern');
    if (!inputConcern) return;
    const current = inputConcern.value.trim();
    if (!current) {
      inputConcern.value = goalText;
    } else if (!current.includes(goalText)) {
      inputConcern.value = `${current}, ${goalText}`;
    }
    inputConcern.classList.remove('highlight-flash');
    void inputConcern.offsetWidth;
    inputConcern.classList.add('highlight-flash');
  };

  window.selectBudgetChip = function(budgetText) {
    const inputBudget = document.getElementById('input-budget');
    if (!inputBudget) return;
    inputBudget.value = budgetText;
    inputBudget.classList.remove('highlight-flash');
    void inputBudget.offsetWidth;
    inputBudget.classList.add('highlight-flash');
  };

  function copyToClipboardSafe(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopyText(text));
    }
    return fallbackCopyText(text);
  }

  function fallbackCopyText(text) {
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  function bindCopyFeedback(btn, getText, doneLabel = '복사 완료') {
    if (!btn) return;
    btn.addEventListener('click', () => {
      const text = typeof getText === 'function' ? getText() : String(getText || '');
      if (!text.trim()) return;
      copyToClipboardSafe(text).then(() => {
        const orig = btn.innerHTML;
        btn.innerHTML = doneLabel;
        btn.classList.add('copied-ok');
        setTimeout(() => {
          btn.innerHTML = orig;
          btn.classList.remove('copied-ok');
        }, 1400);
      });
    });
  }

  const welcomeHtml = `
              <div class="chat-welcome-container">
                <div class="welcome-header">
                  <div class="welcome-avatar">A</div>
                  <h4>오드리 AI 마케팅 비서와 대화를 시작합니다</h4>
                  <p>홍보가 막막한 업종이나 고민을 아래 입력창에 작성하시거나,<br>추천 업종 카드를 클릭해 바로 적용 가능한 마케팅 비법을 받아보세요.</p>
                </div>
                <div class="quick-prompt-cards">
                  <button type="button" class="quick-card" onclick="window.sendQuickPrompt('동네 카페/음식점 평일 손님 유입을 늘리고 네이버 플레이스 순위를 올리는 실전 마케팅 전략 추천해줘')">
                    <div class="quick-card-icon">☕</div>
                    <div class="quick-card-text">
                      <strong>동네 카페 · 음식점 마케팅</strong>
                      <span>플레이스 상위노출 & 평일 단골 확보 비법</span>
                    </div>
                  </button>
                  <button type="button" class="quick-card" onclick="window.sendQuickPrompt('네일/뷰티/필라테스/공방 같은 1인 샵에서 광고비 없이 인스타와 당근으로 신규 예약 늘리는 법 추천해줘')">
                    <div class="quick-card-icon">💅</div>
                    <div class="quick-card-text">
                      <strong>1인 샵 · 뷰티 · 클래스 예약 늘리기</strong>
                      <span>인스타 릴스 & 당근마켓 지역 타깃 공략</span>
                    </div>
                  </button>
                  <button type="button" class="quick-card" onclick="window.sendQuickPrompt('스마트스토어 및 1인 기업이 블로그와 상세페이지 설득 구조로 구매 전환율 높이는 전략 추천해줘')">
                    <div class="quick-card-icon">📦</div>
                    <div class="quick-card-text">
                      <strong>스마트스토어 · 1인 기업 매출 상승</strong>
                      <span>블로그 키워드 유입 & 상세페이지 전환 전략</span>
                    </div>
                  </button>
                </div>
              </div>`;

  // 사용자/소셜 제공사에서 온 문자열을 HTML에 넣기 전에 반드시 이스케이프한다 (XSS 방지)
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Helper to strip HTML tags from a string
  function stripHtmlTags(str) {
    if (!str) return '';
    return str.replace(/<[^>]*>/g, '').trim();
  }

  // --- UI Elements ---
  const btnSettings = document.getElementById('btn-settings');
  const settingsModal = document.getElementById('settings-modal');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnSaveSettings = document.getElementById('btn-save-settings');
  
  const settingsProvider = document.getElementById('settings-provider');
  const settingsGeminiSection = document.getElementById('settings-gemini-section');
  const settingsOpenaiSection = document.getElementById('settings-openai-section');
  
  const settingsGeminiKey = document.getElementById('settings-gemini-key');
  const settingsGeminiModel = document.getElementById('settings-gemini-model');
  
  const settingsOpenaiKey = document.getElementById('settings-openai-key');
  const settingsOpenaiModel = document.getElementById('settings-openai-model');
  
  const engineTypeText = document.getElementById('engine-type-text');
  
  const blueprintForm = document.getElementById('blueprint-form');
  const btnGenerate = document.getElementById('btn-generate');
  
  const resultsPlaceholder = document.getElementById('results-placeholder');
  const resultsDashboard = document.getElementById('results-dashboard');
  
  const displayProjectName = document.getElementById('display-project-name');
  const displayProjectTarget = document.getElementById('display-project-target');
  
  const btnCopyJson = document.getElementById('btn-copy-json');
  const btnExportJson = document.getElementById('btn-export-json');
  const btnCopyChannelContent = document.getElementById('btn-copy-channel-content');
  
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');
  
  // HUD Loading Elements
  const hudLoading = document.getElementById('hud-loading');
  const hudPct = document.getElementById('hud-pct');
  const hudProgressFill = document.getElementById('hud-progress-fill');
  const hudLines = [
    document.getElementById('hud-line-1'),
    document.getElementById('hud-line-2'),
    document.getElementById('hud-line-3'),
    document.getElementById('hud-line-4'),
    document.getElementById('hud-line-5')
  ];

  // Dynamic Content Elements
  const brandStoryDocument = document.getElementById('brand-story-document');
  const brandStoryUnifiedPrompt = document.getElementById('brand-story-unified-prompt');
  const seoPainPoint = document.getElementById('seo-pain-point');
  const seoKeywords = document.getElementById('seo-keywords');
  const placeOptimizationList = document.getElementById('place-optimization-list');
  const keywordAdStrategy = document.getElementById('keyword-ad-strategy');
  const adBudgetBadge = document.getElementById('ad-budget-badge');
  const googlePreviewSlug = document.getElementById('google-preview-slug');
  const googlePreviewTitle = document.getElementById('google-preview-title');
  const googlePreviewDesc = document.getElementById('google-preview-desc');
  const seoFunnel = document.getElementById('seo-funnel');

  const aeoStrategyList = document.getElementById('aeo-strategy-list');
  const geoStrategyList = document.getElementById('geo-strategy-list');
  
  const iaPageList = document.getElementById('ia-page-list');
  const selectedPageTitle = document.getElementById('selected-page-title');
  const selectedPageSlug = document.getElementById('selected-page-slug');
  const selectedPageSections = document.getElementById('selected-page-sections');

  const influencerOverview = document.getElementById('influencer-overview');
  const influencerCardsContainer = document.getElementById('influencer-cards-container');
  const influencerFilterBar = document.getElementById('influencer-filter-bar');

  const automationHeroTitle = document.getElementById('automation-hero-title');
  const automationOverview = document.getElementById('automation-overview');
  const automationBlogTitle = document.getElementById('automation-blog-title');
  const automationPrepGrid = document.getElementById('automation-prep-grid');
  const automationRulesGrid = document.getElementById('automation-rules-grid');
  const automationSnsTitle = document.getElementById('automation-sns-title');
  const automationSnsPipeline = document.getElementById('automation-sns-pipeline');
  const automationPromisesList = document.getElementById('automation-promises-list');
  const automationMasterPrompt = document.getElementById('automation-master-prompt');

  // Auto-Analysis Studio Elements
  const btnAutoAnalyze = document.getElementById('btn-auto-analyze');
  const autoAnalysisPanel = document.getElementById('auto-analysis-panel');
  const autoAnalysisStatus = document.getElementById('auto-analysis-status');
  const autoDetectedMeta = document.getElementById('auto-detected-meta');
  const autoAnalysisEvidence = document.getElementById('auto-analysis-evidence');
  const pastedSourceBox = document.getElementById('pasted-source-box');
  const inputPastedSource = document.getElementById('input-pasted-source');
  const btnAnalyzePasted = document.getElementById('btn-analyze-pasted');

  // --- State Variables ---
  let generatedData = null;
  let currentBlueprintMeta = null;
  let activePageData = null;
  let activeInfluencerFilter = 'all';
  let lastAnalyzedKey = '';
  let analyzedSearchKeywords = [];
  let analyzedReviewInsights = '';

  function getApiBaseUrl() {
    try {
      const configured = (typeof window !== 'undefined' && window.MARKETINGMAP_API_BASE)
        || localStorage.getItem('mm_api_base')
        || '';
      if (configured) return String(configured).trim().replace(/\/+$/, '');
      const host = (typeof window !== 'undefined' && window.location && window.location.hostname) || '';
      if (host === 'localhost' || host === '127.0.0.1' || /\.vercel\.app$/i.test(host)) {
        return '';
      }
      return 'https://marketingmap.vercel.app';
    } catch (e) {
      return 'https://marketingmap.vercel.app';
    }
  }

  // --- New Brand Analysis (Studio Reset) ---
  function resetStudioForNewBrand() {
    const textFieldIds = [
      'input-brand',
      'input-url',
      'input-idea',
      'input-strength',
      'input-weakness',
      'input-target',
      'input-concern',
      'input-budget',
      'input-region',
      'input-pasted-source'
    ];
    textFieldIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

    const catEl = document.getElementById('input-category');
    if (catEl) catEl.value = '외식/카페/프랜차이즈';

    generatedData = null;
    currentBlueprintMeta = null;
    activePageData = null;
    activeInfluencerFilter = 'all';
    lastAnalyzedKey = '';
    analyzedSearchKeywords = [];
    analyzedReviewInsights = '';

    if (autoAnalysisPanel) autoAnalysisPanel.classList.remove('analyzed');
    if (autoAnalysisStatus) {
      autoAnalysisStatus.textContent = '자동 분석 대기 중';
      autoAnalysisStatus.className = 'auto-status-pill';
    }
    if (autoDetectedMeta) {
      autoDetectedMeta.innerHTML = '';
      autoDetectedMeta.classList.add('hidden');
    }
    if (autoAnalysisEvidence) {
      autoAnalysisEvidence.innerHTML = '';
      autoAnalysisEvidence.classList.add('hidden');
      autoAnalysisEvidence.classList.remove('is-warning');
    }
    if (pastedSourceBox) pastedSourceBox.classList.add('hidden');

    const archiveBanner = document.getElementById('archive-full-dashboard-banner');
    if (archiveBanner) archiveBanner.style.display = 'none';
    const guestBanner = document.getElementById('guest-signup-hook-banner');
    if (guestBanner) guestBanner.style.display = 'none';

    const placeholderClockEl = document.getElementById('placeholder-clock-wrapper');
    if (placeholderClockEl) placeholderClockEl.classList.remove('clock-running');

    if (resultsDashboard) resultsDashboard.classList.add('hidden');
    if (resultsPlaceholder) resultsPlaceholder.classList.remove('hidden');

    tabBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === 'story'));
    tabPanes.forEach((p) => p.classList.toggle('active', p.id === 'tab-content-story'));

    const brandInput = document.getElementById('input-brand');
    if (brandInput) {
      brandInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => brandInput.focus(), 180);
    }

    const btnReset = document.getElementById('btn-reset-studio');
    if (btnReset) {
      btnReset.textContent = '초기화 완료';
      btnReset.classList.add('reset-done');
      setTimeout(() => {
        btnReset.textContent = '새 브랜드 분석';
        btnReset.classList.remove('reset-done');
      }, 1100);
    }
  }

  window.resetStudioForNewBrand = resetStudioForNewBrand;
  const btnResetStudio = document.getElementById('btn-reset-studio');
  if (btnResetStudio) {
    btnResetStudio.addEventListener('click', resetStudioForNewBrand);
  }

  // --- Toggle Provider Sections ---
  function toggleProviderFields(provider) {
    settingsGeminiSection.classList.add('hidden');
    settingsOpenaiSection.classList.add('hidden');
    
    if (provider === 'gemini') {
      settingsGeminiSection.classList.remove('hidden');
    } else if (provider === 'openai') {
      settingsOpenaiSection.classList.remove('hidden');
    }
  }

  settingsProvider.addEventListener('change', (e) => {
    toggleProviderFields(e.target.value);
  });

  // --- Load Settings ---
  function loadSettings() {
    const provider = localStorage.getItem('ai_provider') || 'local';
    
    const geminiKey = localStorage.getItem('gemini_api_key') || '';
    const geminiModel = localStorage.getItem('gemini_model') || 'gemini-3.5-flash-lite';
    
    const openaiKey = localStorage.getItem('openai_api_key') || '';
    const openaiModel = localStorage.getItem('openai_model') || 'gpt-4o';
    
    settingsProvider.value = provider;
    
    settingsGeminiKey.value = geminiKey;
    settingsGeminiModel.value = geminiModel;
    
    settingsOpenaiKey.value = openaiKey;
    settingsOpenaiModel.value = openaiModel;
    
    toggleProviderFields(provider);
    updateEngineIndicator(provider, geminiKey, openaiKey);
  }

  function updateEngineIndicator(provider, geminiKey, openaiKey) {
    const dot = document.querySelector('.indicator-dot');
    
    if (provider === 'gemini' && geminiKey) {
      engineTypeText.textContent = 'Ready to run (Live Google Gemini AI Engine)';
      if (dot) dot.classList.add('active');
    } else if (provider === 'openai' && openaiKey) {
      engineTypeText.textContent = 'Ready to run (Live OpenAI GPT-4o AI Engine)';
      if (dot) dot.classList.add('active');
    } else {
      engineTypeText.textContent = 'Ready to run (Audrey Local Marketing Engine)';
      if (dot) dot.classList.remove('active');
    }
  }

  // --- Save Settings ---
  btnSaveSettings.addEventListener('click', () => {
    const provider = settingsProvider.value;
    
    const geminiKey = settingsGeminiKey.value.trim();
    const geminiModel = settingsGeminiModel.value;
    
    const openaiKey = settingsOpenaiKey.value.trim();
    const openaiModel = settingsOpenaiModel.value;
    
    localStorage.setItem('ai_provider', provider);
    
    localStorage.setItem('gemini_api_key', geminiKey);
    localStorage.setItem('gemini_model', geminiModel);
    
    localStorage.setItem('openai_api_key', openaiKey);
    localStorage.setItem('openai_model', openaiModel);
    
    updateEngineIndicator(provider, geminiKey, openaiKey);
    settingsModal.classList.add('hidden');
    alert('AI Engine 설정이 성공적으로 저장되었습니다!');
  });

  // Modal open/close
  btnSettings.addEventListener('click', () => settingsModal.classList.remove('hidden'));
  btnCloseModal.addEventListener('click', () => settingsModal.classList.add('hidden'));
  window.addEventListener('click', (e) => {
    if (e.target === settingsModal) settingsModal.classList.add('hidden');
  });

  // Initialize Settings
  loadSettings();

  // --- Sub-Tab Navigation inside Competitor & Own Brand Analysis ---
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.sub-tab-btn');
    if (btn) {
      const targetSubtab = btn.getAttribute('data-subtab');
      const parent = btn.closest('.glass-panel');
      if (!parent) return;
      
      parent.querySelectorAll('.sub-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (targetSubtab === 'market-all') {
        parent.querySelectorAll('.sub-tab-pane').forEach(p => p.classList.add('active'));
      } else {
        parent.querySelectorAll('.sub-tab-pane').forEach(p => p.classList.remove('active'));
        const subPane = document.getElementById(`subtab-content-${targetSubtab}`);
        if (subPane) subPane.classList.add('active');
      }
    }
  });

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`tab-content-${targetTab}`).classList.add('active');
    });
  });

  // --- Clean JSON Wrappers from API Output ---
  function cleanJsonString(str) {
    let cleaned = str.trim();
    if (cleaned.startsWith('```json')) {
      cleaned = cleaned.substring(7);
    } else if (cleaned.startsWith('```')) {
      cleaned = cleaned.substring(3);
    }
    if (cleaned.endsWith('```')) {
      cleaned = cleaned.substring(0, cleaned.length - 3);
    }
    return cleaned.trim();
  }

  // --- Helper: Get & Set Category + URL Auto-Analysis System ---
  function getResolvedCategory() {
    const el = document.getElementById('input-category');
    return (el && el.value ? el.value.trim() : '') || '외식/카페/프랜차이즈';
  }

  function setCategoryToForm(categoryStr) {
    const el = document.getElementById('input-category');
    if (el && categoryStr) {
      el.value = categoryStr.trim();
    }
  }

  function inferClientBusinessAnalysis(brand, rawUrl, rawPastedText = '') {
    const cleanBrand = stripHtmlTags(brand) || '우리 브랜드';
    const urlStr = String(rawUrl || '').trim();
    const cleanPasted = String(rawPastedText || '').trim().slice(0, 5000);
    const hasPasted = cleanPasted.length >= 12;
    const lowerUrl = urlStr.toLowerCase();
    let sourceType = '상호명 기반 추론';
    if (lowerUrl.includes('place.naver.com') || lowerUrl.includes('map.naver.com') || lowerUrl.includes('naver.me')) sourceType = '네이버 플레이스';
    else if (lowerUrl.includes('place.map.kakao.com') || lowerUrl.includes('kko.to')) sourceType = '카카오맵 플레이스';
    else if (lowerUrl.includes('smartstore.naver.com') || lowerUrl.includes('brand.naver.com')) sourceType = '네이버 스마트스토어';
    else if (lowerUrl.includes('coupang.com')) sourceType = '쿠팡 스토어';
    else if (lowerUrl.includes('instagram.com')) sourceType = '인스타그램';
    else if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be')) sourceType = '유튜브 채널';
    else if (lowerUrl.includes('daangn.com')) sourceType = '당근 비즈프로필';
    else if (/shop|mall|store|cafe24|imweb|sixshop/.test(lowerUrl)) sourceType = '공식 쇼핑몰 · 자사몰';
    else if (urlStr) sourceType = '공식 웹사이트';

    const combined = `${cleanBrand} ${urlStr} ${cleanPasted}`;

    // 1. 업종 정밀 분류 (마사지/발관리/힐링테라피와 뷰티/에스테틱 엄격 분리!)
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
    let category = '외식/카페/프랜차이즈';
    let bestScore = 0;
    for (const item of scoreCategory) {
      const m = combined.match(item.re);
      const cnt = m ? m.length : 0;
      if (cnt > bestScore) {
        bestScore = cnt;
        category = item.cat;
      }
    }

    // 2. 지역 · 역세권 정밀 추출
    const regionMatch = combined.match(/((?:서울(?:특별시)?|경기(?:도)?|인천|부산|대구|대전|광주|울산|세종|제주)?\s*[가-힣]{1,5}(?:구|시|군)\s*[가-힣0-9\-]{1,10}(?:동|로|역|점)?|(?:신용산|용산|강남|서초|압구정|청담|성수|홍대|마포|연남|송파|잠실|여의도|종로|광화문|이태원|건대|판교|분당|수원|일산|송도|해운대|서면|노원|중계동|상계동|하계동|목동|대치동|위례|동탄|광교|마곡|수지|죽전)[가-힣]{0,4}(?:역|구|동|점)?)/);
    let region = regionMatch ? regionMatch[1].replace(/점$/, '').trim() : '';
    if (!region) {
      region = (category === '이커머스/브랜드/유통' || sourceType.includes('스마트스토어') || sourceType.includes('쇼핑몰'))
        ? `전국 온라인 (${sourceType})`
        : `핵심 생활권 · 배후 상권 (${sourceType})`;
    }

    // 3. 붙여넣기 텍스트(기업소개 · 메뉴/제품 · 방문자/블로그 리뷰) 정밀 분석!
    if (hasPasted) {
      const rawLines = cleanPasted.split(/\r?\n+/).map(l => l.replace(/\s+/g, ' ').trim()).filter(l => l.length >= 4);
      const sentences = cleanPasted
        .replace(/\r?\n+/g, '. ')
        .split(/(?<=[.!?])\s+|\s*\|\s*|\s*•\s*/)
        .map(s => s.replace(/\s+/g, ' ').trim())
        .filter(s => s.length >= 8 && s.length <= 220);
      const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));

      // (A) 메뉴/코스/상품 추출 (가격·시간·케어·관리·메뉴·코스·제품 라인 우선 — 홍보 문구 제외)
      const menuLineRe = /(\d{2,3}\s*분|\d{1,3},\d{3}\s*원|회원가|일반가|케어|코스|패키지|세트|프로그램|메뉴|제품|서비스|과정|강의|클리닉|시공|제작|(?:발|하체|후면|바디|전신|아로마|스포츠|건식)관리)/;
      const menuCandidates = uniq(
        rawLines
          .filter(l => menuLineRe.test(l) && l.length <= 70 && !/^[(※]/.test(l) && !/[!！]$/.test(l) && !/관리사들|단골이\s*많은/.test(l))
          .map(l => l.replace(/^[\-•·*\d.)\s]+/, '').trim())
      ).slice(0, 6);

      const products = menuCandidates.length >= 2
        ? menuCandidates.join(' · ')
        : (sentences.filter(s => menuLineRe.test(s)).slice(0, 2).join(' / ') || cleanPasted.slice(0, 150));

      // (B) 강점·차별점 추출
      const uspRe = /우수|최고|실력|단골|프라이빗|족욕|주차|무료|회원가|충전식|역세권|가깝|건전|피로\s*회복|힐링|친절|시원|개운|재방문|최초|유일|경력|\d+년|전문|맞춤|1:1|정품|직접|특허|인증|쾌적|깔끔|완비/;
      const strengthLines = uniq(sentences.filter(s => uspRe.test(s))).slice(0, 3);
      const strengths = strengthLines.length > 0
        ? strengthLines.join(' / ').slice(0, 280)
        : cleanPasted.slice(0, 220);

      // (C) 타겟 고객 추출
      const targetDict = [
        { re: /직장인|야근|업무|회식|오피스|서있는/, label: '인근 직장인·야근/장시간 업무 피로층' },
        { re: /연인|데이트|커플|2인|같이/, label: '연인·커플 힐링 데이트 고객' },
        { re: /가족|부모|효도|아이|학부모/, label: '가족 단위·건강 힐링 고객' },
        { re: /목|어깨|허리|하체|다리|발|피로|스트레스|뭉친/, label: '목·어깨·하체 피로 및 스트레스 해소 수요층' },
        { re: /기업|법인|임직원|CEO|대표|사업자/i, label: '기업 대표·임직원 및 사업자' },
        { re: /여성|주부|엄마|2030|MZ/i, label: '20~40대 핵심 소비층' },
        { re: /단골|재방문|회원/, label: '정기 관리·충전식 회원 단골층' }
      ];
      const matchedTargets = targetDict.filter(t => t.re.test(combined)).map(t => t.label);
      const targetAudience = `지역: ${region} 생활권 및 방문객 | 핵심 대상: ${(matchedTargets.length ? matchedTargets.slice(0, 3).join(', ') : `${category.split('/')[0]} 실수요 고객(20~50대)`)} | 방문 목적: 실제 소개·리뷰 기반 핵심 니즈 해결`;

      // (D) 리뷰/후기 인사이트 추출
      const praiseChecks = [
        { re: /친절|상냥|배려|꼼꼼/, label: '친절하고 꼼꼼한 응대' },
        { re: /시원|개운|피로\s*회복|가벼워|잘\s*해주|실력/, label: '실력파 관리·피로회복 체감' },
        { re: /프라이빗|깨끗|쾌적|깔끔|분위기/, label: '프라이빗하고 쾌적한 공간' },
        { re: /단골|재방문|자주|또\s*갈/, label: '높은 재방문·단골 만족도' },
        { re: /주차|역세권|가깝|교통|위치/, label: '뛰어난 접근성·주차 편의' },
        { re: /회원가|가성비|합리/, label: '합리적 회원가·가성비' }
      ];
      const painChecks = [
        { re: /급하|부주의|불친절|아프|아쉽/, label: '관리사/응대 편차 관리 및 강도 체크 강화' },
        { re: /예약금|예약\s*어렵|대기|웨이팅/, label: '예약금·예약 확정 안내 간소화' },
        { re: /주차\s*불편|찾기\s*어렵/, label: '찾아오는 길·주차 안내 보강' }
      ];
      const praises = praiseChecks.filter(p => p.re.test(cleanPasted)).map(p => p.label);
      const pains = painChecks.filter(p => p.re.test(cleanPasted)).map(p => p.label);
      const reviewInsights = [
        praises.length ? `만족 포인트: ${praises.slice(0, 4).join(', ')}` : '',
        pains.length ? `개선 기회: ${pains.slice(0, 2).join(', ')}` : ''
      ].filter(Boolean).join(' | ');

      // (E) 브랜드·업종·지역 기반 실전 키워드 TOP 10 추출
      const shortLoc = region.replace(/^(서울|경기|인천|부산|대구|대전|광주|울산)\s*/, '').split(/\s+/)[0] || region;
      const baseKws = category === '마사지/발관리/힐링테라피'
        ? [
            `${shortLoc} 마사지`,
            `${shortLoc} 발관리`,
            cleanBrand,
            `${shortLoc} 커플 마사지`,
            `${shortLoc} 직장인 마사지`,
            `${shortLoc} 스포츠 마사지`,
            `${shortLoc} 아로마 마사지`,
            `${shortLoc} 피로회복`,
            `${cleanBrand} 가격 후기`,
            `${shortLoc} 마사지 잘하는곳`
          ]
        : [
            cleanBrand,
            `${shortLoc} ${category.split('/')[0]}`,
            `${shortLoc} ${category.split('/')[0]} 추천`,
            ...menuCandidates.map(m => m.replace(/\([^)]*\)/g, '').replace(/\/.*$/, '').trim()).filter(m => m.length >= 2 && m.length <= 18)
          ];

      const weaknessesText = pains.length
        ? `리뷰·운영 보완 포인트: ${pains.join(', ')} (첫 방문 고객의 불안·불편 요소를 사전 안내하고 서비스 편차를 줄일 필요)`
        : `신규 고객이 가격·코스·위치·주차 정보를 쉽게 확인하고 신뢰할 수 있도록 상세 안내와 최신 실후기 콘텐츠를 보강할 필요`;

      return {
        brand: cleanBrand,
        url: urlStr,
        category,
        region,
        products,
        strengths,
        weaknesses: weaknessesText,
        targetAudience,
        reviewInsights,
        searchKeywords: uniq(baseKws).slice(0, 10),
        sourceType,
        fetched: false,
        usedPastedText: true,
        engine: 'client-deep-text-analyzer',
        evidence: {
          fetched: false,
          usedPastedText: true,
          detectedAddress: region,
          menusCount: menuCandidates.length,
          sampleHeadings: menuCandidates.slice(0, 4),
          reviewPraises: praises,
          reviewPainPoints: pains
        }
      };
    }

    const presets = {
      '마사지/발관리/힐링테라피': {
        products: `${cleanBrand} 발관리·종아리 순환 케어, 목·어깨·후면 집중 관리, 건식·아로마 전신 피로회복 코스 및 회원권`,
        strengths: `실력파 관리사의 부위별 맞춤 피로회복 관리, 프라이빗하고 쾌적한 힐링 공간, 역세권 접근성·주차 및 합리적 회원가`,
        targetAudience: `지역: ${region} 인근 직장인·거주민 | 성별·연령: 20~50대 남녀(야근 직장인·커플 데이트·가족 힐링·건전한 회식) | 관심사: 목·어깨·하체 피로회복, 족욕·수기관리, 재방문 단골 후기`
      },
      '외식/카페/프랜차이즈': {
        products: `${cleanBrand} 대표 시그니처 메뉴, 모임·가족용 세트 구성 및 계절 특선 메뉴`,
        strengths: `엄선된 원재료와 차별화된 조리·서비스 퀄리티, 쾌적한 공간 및 ${sourceType} 예약·리뷰 편의성`,
        targetAudience: `지역: ${region} 반경 3km 거주민·직장인 | 성별·연령: 20~50대 남녀(가족 외식·데이트·회식) | 관심사: 맛집 탐방, 분위기·가성비, 플레이스 리뷰·평점`
      },
      '병의원/헬스케어/약국': {
        products: `${cleanBrand} 중점 질환 1:1 정밀 진단, 비수술 특화 치료 및 사후 정기 케어 프로그램`,
        strengths: `과잉 진료 없는 대표원장 책임 진료, 정밀 진단 장비 기반 투명한 설명 및 사후 관리 시스템`,
        targetAudience: `지역: ${region} 인근 거주민·직장인 | 성별·연령: 30~60대 남녀(증상 치료·정기검진 수요층) | 관심사: 의료진 전문성, 통증 최소화, 야간·토요 진료 및 진료 후기`
      },
      '이커머스/브랜드/유통': {
        products: `${cleanBrand} 시그니처 주력 기획 제품, 베스트셀러 단품 및 선물·재구매 세트 라인업`,
        strengths: `고객 불편을 해결하는 독보적 제품 스펙·디자인, ${sourceType} 빠른 배송 및 실사용 포토리뷰 신뢰도`,
        targetAudience: `지역: 전국 온라인 구매자 | 성별·연령: 20~40대 온라인 쇼핑 핵심층(여성 비중 높음) | 관심사: 내돈내산 실사용 후기, 효능·가성비 비교, 첫 구매 혜택`
      },
      '뷰티/에스테틱/웰니스': {
        products: `${cleanBrand} 1:1 퍼스널 디자인 시술, 프리미엄 스페셜 케어 및 정기 회원권 프로그램`,
        strengths: `개인별 맞춤 진단과 프라이빗한 시술 환경, 정품 제품 사용 및 확실한 비포·애프터 결과`,
        targetAudience: `지역: ${region} 생활권 및 인근 역세권 | 성별·연령: 20~40대 여성 중심(자기관리 2030 남성 확장) | 관심사: 트렌드 스타일링, 피부·헤어 관리, 시술 포트폴리오`
      },
      '교육/학원/스포츠/문화': {
        products: `${cleanBrand} 레벨별 맞춤 커리큘럼, 1:1 밀착 코칭·체험 클래스 및 정기 프로그램`,
        strengths: `검증된 강사진과 체계적인 성과 피드백, 초보자도 빠르게 몰입할 수 있는 쾌적한 환경`,
        targetAudience: `지역: ${region} 및 관심 목적 방문층 | 성별·연령: 20~50대 자기계발·실무 성장 수요층 및 학부모 | 관심사: 실질적 실력 향상, 검증된 커리큘럼, 수강 후기`
      },
      '부동산/건설/인테리어': {
        products: `${cleanBrand} 실매물 맞춤 컨설팅, 3D 공간 설계 및 투명 견적 책임 시공 서비스`,
        strengths: `허위매물·추가금 없는 투명한 프로세스, 현장 포트폴리오 및 준공·계약 후 철저한 사후 A/S`,
        targetAudience: `지역: ${region} 실거주·투자·창업 수요층 | 성별·연령: 30~50대 신혼부부·가족 및 상가 창업자 | 관심사: 실거래·시세 분석, 시공 사례, 투명 견적`
      },
      '제조/유통/B2B산업': {
        products: `${cleanBrand} 맞춤형 OEM/ODM 생산, 소량 다품종(MOQ 유연) 제작 및 기업 전용 대량 공급`,
        strengths: `자체 설비 기반 엄격한 품질 검수(QC), 정확한 납기 준수율 및 발주처 맞춤형 유연한 단가 대응`,
        targetAudience: `지역: 전국 기업·유통사 및 바이어 | 성별·연령: 30~50대 기업 구매담당자·브랜드 기획자·대표 | 관심사: 납기 안정성, 불량률 최소화, 단가 경쟁력, 샘플 테스트`
      },
      '전문서비스/컨설팅/IT': {
        products: `${cleanBrand} 기업·개인 맞춤형 정밀 진단 컨설팅, 원스톱 실무 대행 및 정기 자문 서비스`,
        strengths: `풍부한 실전 성공 레퍼런스와 전담 전문가 1:1 밀착 대응, 명확한 문제 해결 프로세스`,
        targetAudience: `지역: 전국 온라인 및 수도권 상담 고객 | 성별·연령: 30~50대 사업자·기업 대표·의사결정권자 | 관심사: 검증된 전문성, 해결 사례(Case Study), 신속한 피드백`
      }
    };

    const p = presets[category] || presets['외식/카페/프랜차이즈'];
    return {
      brand: cleanBrand,
      url: urlStr,
      category,
      region,
      products: p.products,
      strengths: p.strengths,
      weaknesses: `신규 고객의 첫 방문 장벽(가격·위치·주차·이용 방법)을 낮추는 사전 안내와 최신 방문자·블로그 실후기 축적 보완 필요`,
      targetAudience: p.targetAudience,
      reviewInsights: '',
      sourceType,
      fetched: false,
      usedPastedText: false,
      engine: 'client-local-analyzer'
    };
  }

  async function runBusinessAutoAnalysis(opts = {}) {
    const brandInput = document.getElementById('input-brand');
    const urlInput = document.getElementById('input-url');
    const ideaInput = document.getElementById('input-idea');
    const strengthInput = document.getElementById('input-strength');
    const weaknessInput = document.getElementById('input-weakness');
    const targetInput = document.getElementById('input-target');
    const regionInput = document.getElementById('input-region');

    const brand = (brandInput?.value || '').trim();
    const url = (urlInput?.value || '').trim();
    const pastedText = (inputPastedSource?.value || '').trim();

    if (!brand && !url && !pastedText) {
      if (!opts.silent) {
        alert('상호명(브랜드명) 또는 플레이스·웹사이트 링크를 먼저 입력해 주세요.');
        if (brandInput) brandInput.focus();
      }
      return null;
    }

    if (btnAutoAnalyze) {
      btnAutoAnalyze.disabled = true;
      btnAutoAnalyze.innerHTML = '<span>분석 중...</span>';
    }
    if (btnAnalyzePasted) btnAnalyzePasted.disabled = true;
    if (autoAnalysisStatus) {
      autoAnalysisStatus.textContent = '웹페이지 실제 본문 수집 · 분석 중...';
      autoAnalysisStatus.className = 'auto-status-pill loading';
    }

    const provider = localStorage.getItem('ai_provider') || 'local';
    const clientApiKey = provider === 'openai'
      ? (localStorage.getItem('openai_api_key') || '')
      : (provider === 'gemini' ? (localStorage.getItem('gemini_api_key') || '') : '');
    const clientModel = provider === 'openai'
      ? (localStorage.getItem('openai_model') || '')
      : (localStorage.getItem('gemini_model') || '');

    let result = null;
    let serverReachable = false;
    const apiBase = getApiBaseUrl();
    try {
      const resp = await fetch(`${apiBase}/api/analyze-business`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand,
          url,
          pastedText
        })
      });
      if (resp.ok) {
        serverReachable = true;
        const json = await resp.json().catch(() => null);
        if (json && json.ok && json.analysis) {
          result = json.analysis;
        }
      }
    } catch (e) {
      // GitHub Pages 정적 환경 등 서버 미응답 시 클라이언트 정밀 분석기로 폴백
    }

    if (!result) {
      await new Promise(r => setTimeout(r, 250));
      result = inferClientBusinessAnalysis(brand, url, pastedText);
      if (!result.evidence) {
        result.evidence = {
          fetched: false,
          usedPastedText: Boolean(result.usedPastedText),
          blockedReason: serverReachable
            ? '페이지 본문을 가져오지 못했습니다.'
            : '정적 웹 환경에서는 외부 플레이스·웹사이트 본문/리뷰를 직접 크롤링할 수 없어 초기 추정치로 분석했습니다. 아래 입력란에 플레이스 소개글·대표 메뉴·방문자/블로그 리뷰를 복사해 붙여넣으시면 실제 내용 기반으로 정밀 분석해 드립니다.'
        };
      }
    }

    if (brandInput && !brandInput.value.trim() && result.brand) {
      brandInput.value = result.brand;
    }
    setCategoryToForm(result.category);
    analyzedSearchKeywords = Array.isArray(result.searchKeywords) ? result.searchKeywords.filter(Boolean).slice(0, 10) : [];
    analyzedReviewInsights = String(result.reviewInsights || '').trim();
    if (regionInput) regionInput.value = result.region || '';
    if (ideaInput) ideaInput.value = result.products || '';
    if (strengthInput) strengthInput.value = result.strengths || '';
    if (weaknessInput) weaknessInput.value = result.weaknesses || result.reviewInsights || '';
    if (targetInput) targetInput.value = result.targetAudience || '';

    [ideaInput, strengthInput, weaknessInput, targetInput].forEach(el => {
      if (!el) return;
      el.classList.remove('highlight-flash');
      void el.offsetWidth;
      el.classList.add('highlight-flash');
    });

    const ev = result.evidence || {};
    const isRealScraped = Boolean(result.fetched || ev.fetched);
    const usedPasted = Boolean(result.usedPastedText || ev.usedPastedText);

    const isAiEngine = String(result.engine || '').startsWith('gemini:') || String(result.engine || '').startsWith('openai:');

    if (autoAnalysisStatus) {
      if (isRealScraped && isAiEngine) {
        autoAnalysisStatus.textContent = '실제 플레이스·웹 & 리뷰 AI 분석 완료';
        autoAnalysisStatus.className = 'auto-status-pill done';
      } else if (isRealScraped) {
        autoAnalysisStatus.textContent = '실제 플레이스·웹 본문 & 리뷰 분석 완료';
        autoAnalysisStatus.className = 'auto-status-pill done';
      } else if (usedPasted) {
        autoAnalysisStatus.textContent = isAiEngine ? '붙여넣은 소개·메뉴·리뷰 AI 분석 완료' : '붙여넣은 소개·메뉴·리뷰 정밀 분석 완료';
        autoAnalysisStatus.className = 'auto-status-pill done';
      } else {
        autoAnalysisStatus.textContent = '자동 수집 제한 (소개·리뷰 붙여넣기 권장)';
        autoAnalysisStatus.className = 'auto-status-pill warn';
      }
    }

    if (autoDetectedMeta) {
      autoDetectedMeta.classList.remove('hidden');
      autoDetectedMeta.innerHTML = `
        <span class="meta-chip">업종 · ${escapeHtml(result.category)}</span>
        <span class="meta-chip">채널 · ${escapeHtml(result.sourceType || '직접 입력')}</span>
        <span class="meta-chip">권역 · ${escapeHtml(result.region)}</span>
      `;
    }

    if (autoAnalysisEvidence) {
      autoAnalysisEvidence.classList.remove('hidden');
      if (isRealScraped) {
        const headingSample = (ev.sampleHeadings || []).slice(0, 4).join(' · ');
        const reviewCountsLine = (ev.visitorReviewsTotal || ev.blogReviewsTotal || ev.menusCount)
          ? `대표 메뉴·코스 ${ev.menusCount || 0}건 · 방문자 리뷰 ${(ev.visitorReviewsTotal || 0).toLocaleString('ko-KR')}건 · 블로그 리뷰 ${(ev.blogReviewsTotal || 0).toLocaleString('ko-KR')}건`
          : '';
        const praiseLine = (ev.reviewPraises && ev.reviewPraises.length) ? ev.reviewPraises.slice(0, 3).join(', ') : '';
        const painLine = (ev.reviewPainPoints && ev.reviewPainPoints.length) ? ev.reviewPainPoints.slice(0, 2).join(', ') : '';
        autoAnalysisEvidence.className = 'auto-evidence-box ok';
        autoAnalysisEvidence.innerHTML = `
          <strong>실제 페이지 · 기업소개 · 메뉴 · 리뷰 정밀 수집 완료</strong>
          <div class="ev-line">수집 출처: <span>${escapeHtml(ev.pageTitle || result.fetchedTitle || '(제목 없음)')}${ev.naverCategory ? ` (네이버 업종: ${escapeHtml(ev.naverCategory)})` : ''}</span></div>
          ${reviewCountsLine ? `<div class="ev-line">수집 데이터: <span>${escapeHtml(reviewCountsLine)}</span></div>` : ''}
          ${ev.detectedAddress ? `<div class="ev-line">감지 주소·교통: <span>${escapeHtml(ev.detectedAddress)}${ev.subways && ev.subways.length ? ` · ${escapeHtml(ev.subways[0])}` : ''}${ev.parkingDesc ? ` · 주차(${escapeHtml(ev.parkingDesc)})` : ''}</span></div>` : ''}
          ${headingSample ? `<div class="ev-line">추출 메뉴·항목: <span>${escapeHtml(headingSample)}</span></div>` : ''}
          ${praiseLine ? `<div class="ev-line">리뷰 핵심 만족 포인트: <span>${escapeHtml(praiseLine)}</span></div>` : ''}
          ${painLine ? `<div class="ev-line">리뷰 기반 개선 기회: <span>${escapeHtml(painLine)}</span></div>` : ''}
        `;
        if (pastedSourceBox) pastedSourceBox.classList.add('hidden');
      } else if (usedPasted) {
        const praiseLine = (ev.reviewPraises && ev.reviewPraises.length) ? ev.reviewPraises.slice(0, 3).join(', ') : '';
        const painLine = (ev.reviewPainPoints && ev.reviewPainPoints.length) ? ev.reviewPainPoints.slice(0, 2).join(', ') : '';
        autoAnalysisEvidence.className = 'auto-evidence-box ok';
        autoAnalysisEvidence.innerHTML = `
          <strong>붙여넣으신 기업소개 · 메뉴 · 리뷰 텍스트를 정밀 분석해 반영했습니다</strong>
          <div class="ev-line">감지 업종·권역: <span>${escapeHtml(result.category)} · ${escapeHtml(result.region)}</span></div>
          ${praiseLine ? `<div class="ev-line">리뷰·소개 핵심 강점: <span>${escapeHtml(praiseLine)}</span></div>` : ''}
          ${painLine ? `<div class="ev-line">개선 포인트: <span>${escapeHtml(painLine)}</span></div>` : ''}
        `;
      } else {
        autoAnalysisEvidence.className = 'auto-evidence-box warn';
        autoAnalysisEvidence.innerHTML = `
          <strong>실제 페이지 본문을 직접 읽지 못했습니다</strong>
          <div class="ev-line">${escapeHtml(ev.blockedReason || '해당 링크의 외부 접근이 제한되어 상호명 기반 초기 추정치로 채웠습니다.')}</div>
          <div class="ev-line">아래 칸에 <b>플레이스·홈페이지의 소개글, 대표 메뉴/가격, 방문자·블로그 리뷰를 복사해 붙여넣으시면</b> 실제 내용과 고객 리뷰까지 반영해 훨씬 정확하게 분석됩니다.</div>
        `;
        if (pastedSourceBox) pastedSourceBox.classList.remove('hidden');
      }
    }

    if (autoAnalysisPanel) {
      autoAnalysisPanel.classList.add('analyzed');
    }

    lastAnalyzedKey = `${brand}|${url}`;

    if (btnAutoAnalyze) {
      btnAutoAnalyze.disabled = false;
      btnAutoAnalyze.innerHTML = '<span>다시 분석</span>';
    }
    if (btnAnalyzePasted) btnAnalyzePasted.disabled = false;
    return result;
  }

  if (btnAutoAnalyze) {
    btnAutoAnalyze.addEventListener('click', () => runBusinessAutoAnalysis({ silent: false }));
  }
  if (btnAnalyzePasted) {
    btnAnalyzePasted.addEventListener('click', () => runBusinessAutoAnalysis({ silent: false }));
  }

  const inputUrlEl = document.getElementById('input-url');
  if (inputUrlEl) {
    inputUrlEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runBusinessAutoAnalysis({ silent: false });
      }
    });
  }

  // --- Smart Local Marketing Consultation Generator (Industry-Deep & Non-Overlapping) ---
  function getLocalChatResponse(promptText) {
    const q = promptText.trim();
    const formBrand = (document.getElementById('input-brand')?.value || '').trim();
    const formCategory = getResolvedCategory();
    const formIdea = (document.getElementById('input-idea')?.value || '').trim();
    const formRegion = (document.getElementById('input-region')?.value || '').trim();
    const formTarget = (document.getElementById('input-target')?.value || '').trim();
    const formGoal = (document.getElementById('input-concern')?.value || '').trim();

    // 1. Detect industry directly from the question first (to prevent stale form values from contaminating a new industry question)
    let detectedCategory = '';
    if (/병원|의원|치과|한의원|피부과|성형|안과|정형외과|내과|소아과|산부인과|이비인후과|비뇨기과|신경외과|정신과|재활|도수|약국|클리닉|헬스케어|진료|검진|환자|신환|재진|임플란트|교정|추나|다이어트한약|보톡스|리프팅|비급여|개원/.test(q)) {
      detectedCategory = '병의원/헬스케어/약국';
    } else if (/부동산|공인중개|중개|분양|건축|인테리어|시공|리모델링|상가|오피스텔|매물|임장|아파트|전세|월세|매매/.test(q)) {
      detectedCategory = '부동산/건설/인테리어';
    } else if (/제조|공장|OEM|ODM|유통|도매|납품|수출|산업|기계|설비|패키징|원자재|B2B|바이어|발주|단가|금형|부품/.test(q)) {
      detectedCategory = '제조/유통/B2B산업';
    } else if (/프랜차이즈|가맹|본사|지점|식당|음식점|고깃집|고기|삼겹살|갈비|한우|술집|이자카야|국밥|파스타|맛집|배달|요식업|외식|카페|커피|디저트|베이커리|빵/.test(q)) {
      detectedCategory = '외식/카페/프랜차이즈';
    } else if (/미용실|헤어|네일|속눈썹|왁싱|에스테틱|스파|마사지|체형관리|뷰티|살롱|웰니스|두피/.test(q)) {
      detectedCategory = '뷰티/에스테틱/웰니스';
    } else if (/필라테스|헬스|PT|요가|골프|운동|학원|교습소|공방|클래스|과외|교육|레슨|스튜디오|스포츠|독서실|스터디카페/.test(q)) {
      detectedCategory = '교육/학원/스포츠/문화';
    } else if (/스마트스토어|쇼핑몰|온라인|쿠팡|자사몰|공구|브랜드|이커머스|판매|제품|택배|D2C|상세페이지/.test(q)) {
      detectedCategory = '이커머스/브랜드/유통';
    } else if (/세무|회계|변호사|법무|노무|행정|특허|컨설팅|대행|에이전시|IT|소프트웨어|솔루션|전문직|전문서비스|SaaS/.test(q)) {
      detectedCategory = '전문서비스/컨설팅/IT';
    }

    const category = detectedCategory || formCategory || '외식/카페/프랜차이즈';
    // Only reuse form values if the form's category matches the active question's category
    const canUseFormContext = !detectedCategory || (formCategory && formCategory === detectedCategory);
    const activeFormBrand = canUseFormContext ? formBrand : '';
    const activeFormIdea = canUseFormContext ? formIdea : '';
    const activeFormRegion = canUseFormContext ? formRegion : '';
    const activeFormTarget = canUseFormContext ? formTarget : '';
    const activeFormGoal = canUseFormContext ? formGoal : '';

    // 2. Extract region from question if present
    const dongMatch = q.match(/([가-힣]{1,6}(?:동|구|역|시|군|읍|면))(?:\s|$|에서|의|에|근처|주변)/);
    const regionMatch = q.match(/(강남|서초|압구정|청담|성수|홍대|마포|연남|송파|잠실|여의도|종로|광화문|용산|이태원|건대|판교|분당|수원|일산|인천|송도|부산|해운대|서면|대구|대전|광주|제주|노원|중계|상계|하계|목동|대치|위례|동탄|광교|마곡)/);
    let extractedRegion = '';
    if (dongMatch) {
      extractedRegion = `${dongMatch[1]} 중심 상권 및 배후 주거·직장인 권역`;
    } else if (regionMatch) {
      extractedRegion = `${regionMatch[1]} 핵심 상권 및 배후 권역`;
    }

    // 3. Detect sub-concern from the question (신환/신규모객, 재진/재방문/리텐션, 검색/플레이스/SEO, 유튜브/숏폼/SNS, 비급여/객단가/브랜딩)
    let subTopic = 'general';
    if (/재방문|재진|단골|리텐션|재구매|정기|사후관리|해피콜|리콜|기존/.test(q)) {
      subTopic = 'retention';
    } else if (/유튜브|쇼츠|릴스|인스타|숏폼|영상|콘텐츠|바이럴|스레드/.test(q)) {
      subTopic = 'video_sns';
    } else if (/플레이스|순위|검색|노출|상위|SEO|지도|블로그/.test(q)) {
      subTopic = 'search_seo';
    } else if (/비급여|객단가|프리미엄|고단가|상담전환|동의율|패키지|매출/.test(q)) {
      subTopic = 'high_ticket';
    } else if (/신규|신환|초진|오픈|개원|모객|홍보|유입/.test(q)) {
      subTopic = 'acquisition';
    }

    // 4. Industry-Specific Deep Consultation Response Builder
    if (category === '병의원/헬스케어/약국') {
      // Detect specific medical department from question
      let dept = '의원·클리닉';
      let defaultBrand = activeFormBrand || '오드리 메디컬의원';
      let defaultItem = activeFormIdea || '1:1 정밀 진단 & 비수술 특화 치료 프로그램';
      let defaultTarget = activeFormTarget || '과잉 진료 없는 대표원장 직접 진료·야간/토요 진료 / 통증·질환 개선이 시급한 지역 거주민 및 직장인';

      if (/치과|임플란트|교정|충치|사랑니|스케일링|라미네이트/.test(q)) {
        dept = '치과의원';
        defaultBrand = activeFormBrand || '오드리 디지털치과의원';
        defaultItem = activeFormIdea || '3D 디지털 네비게이션 임플란트 & 통증 최소화 보존치료';
        defaultTarget = activeFormTarget || '자연치아 보존 우선 원칙 및 무통 마취 시스템 / 치과 공포증이 있거나 정밀 임플란트·교정을 찾는 환자';
      } else if (/한의원|추나|한약|다이어트한약|교통사고|침|보약|체형/.test(q)) {
        dept = '한의원';
        defaultBrand = activeFormBrand || '오드리 경희한의원';
        defaultItem = activeFormIdea || '1:1 체질 맞춤 추나요법·통증 재활 & 맞춤 한약 프로그램';
        defaultTarget = activeFormTarget || '원장 직접 추나 시술 및 야간 진료 운영 / 만성 근골격계 통증·교통사고 후유증·체질 개선 환자';
      } else if (/피부과|성형|리프팅|보톡스|필러|레이저|여드름|기미|색소|제모/.test(q)) {
        dept = '피부과·미용클리닉';
        defaultBrand = activeFormBrand || '오드리 피부과의원';
        defaultItem = activeFormIdea || '피부 정밀 진단기 기반 맞춤 레이저 리프팅 & 메디컬 스킨케어';
        defaultTarget = activeFormTarget || '정품·정량 인증샷 확인 및 1인 프라이빗 베드 / 자연스러운 안티에이징과 트러블 개선을 원하는 2050 환자';
      } else if (/정형외과|재활|통증|도수|물리치료|디스크|관절|척추/.test(q)) {
        dept = '정형외과·통증의학과';
        defaultBrand = activeFormBrand || '오드리 마취통증·정형외과의원';
        defaultItem = activeFormIdea || '비수술 척추·관절 정밀 치료 & 1:1 전담 도수·재활 클리닉';
        defaultTarget = activeFormTarget || '대학병원급 영상 진단 및 평일 야간 진료 / 거북목·디스크·만성 통증에 시달리는 직장인 및 중장년층';
      } else if (/내과|검진|위내시경|대장내시경|수액|만성질환|소아과|이비인후과|안과|산부인과/.test(q)) {
        dept = '내과·건강검진센터';
        defaultBrand = activeFormBrand || '오드리 내과·건강검진의원';
        defaultItem = activeFormIdea || '당일 위·대장 수면내시경 & 국가·종합 건강검진 및 만성질환 집중 케어';
        defaultTarget = activeFormTarget || '전문의 직접 내시경 집도 및 대학병원 빠른 진료의뢰 연계 / 정밀 검진과 만성질환 관리가 필요한 지역 주민';
      } else if (/약국|영양제|약사/.test(q)) {
        dept = '전문 상담 약국';
        defaultBrand = activeFormBrand || '오드리 건강약국';
        defaultItem = activeFormIdea || '약사 1:1 맞춤형 건기식·영양제 설계 & 복약 상담';
        defaultTarget = activeFormTarget || '증상·복용약 상호작용 정밀 체크 및 맞춤 소분 상담 / 만성 피로 및 가족 건강을 챙기는 지역 주민';
      }

      const defaultRegion = extractedRegion || activeFormRegion || '핵심 역세권 및 대단지 아파트 배후 의료 상권';

      let medicalFocusTitle = `${dept} 신환(초진) 신뢰 유입 & 예약 전환 퍼널`;
      let medicalDiagnosis = `질문해주신 **"${q}"**에 대한 **${dept} 특화 마케팅 진단**입니다.\n병의원 마케팅은 일반 매장과 달리 **'환자의 불안감 해소(전문성 검증)'**와 **'의료법 제56조(치료경험담·과장 문구 금지) 준수'**가 핵심입니다. 환자는 내원 전 평균 3~5개의 블로그 칼럼, 유튜브 쇼츠 설명, 네이버 플레이스 예약 후기를 교차 검증한 뒤 병원을 결정합니다.`;
      let medActionA1 = `**[질환·증상 질문형] 원장님 칼럼 & 유튜브 1분 의학 쇼츠**: 환자가 검색하는 '${defaultRegion.split(' ')[0]} ${defaultItem.split('&')[0].trim()} 통증/비용/원인'을 주제로, 치료 전후 사진이나 과장 광고 없이 **'증상 원인 → 진단 기준 → 치료 원리 → 예후 관리'** 순서의 의학 정보 콘텐츠를 발행해 압도적 신뢰를 구축합니다.`;
      let medActionA2 = `**네이버 플레이스 '사전 문진형 예약' 세팅**: 플레이스 예약 단계에서 환자가 불편한 부위나 희망 진료 시간을 미리 체크하게 하여 **초진 노쇼(No-Show)를 줄이고 원내 상담 동의율을 30% 이상 향상**시킵니다.`;
      let medTitleB = `${dept} 재진율(리텐션) 극대화 & 검진·사후관리 CRM 시스템`;
      let medActionB1 = `**진료 후 시간차 해피콜 & 주의사항 알림톡 자동화**: 진료 당일 저녁에는 '진료 후 주의사항 안내 카드뉴스'를, 3일 후에는 '증상 경과 확인 메시지', 3~6개월 주기에는 '정기검진/재진 리마인드 알림톡'을 발송해 평생 주치의 관계를 구축합니다.`;
      let medActionB2 = `**AI 검색(GEO) 질환 백문백답 구축**: 환자들이 챗GPT나 네이버 AI 브리핑에 자주 묻는 '${defaultItem.split('&')[0].trim()} 꼭 수술해야 하나요?', '진료 시간과 절차는 어떻게 되나요?' 문답 10선을 공식 블로그와 플레이스 안내에 구조화해 AI 추천 1순위를 선점합니다.`;

      if (subTopic === 'retention') {
        medicalFocusTitle = `${dept} 재진율·정기검진 귀환율 2배 높이는 환자 CRM 전략`;
        medicalDiagnosis = `질문해주신 **"${q}"**는 병의원 경영 안정성의 핵심입니다. 의료법상 무분별한 할인·사은품 유인은 제한되므로, **'치료 연속성 관리(임상 케어 리마인드)'**와 **'가족 주치의화'**로 재진율을 높여야 합니다.`;
        medActionA1 = `**치료 단계별 골든타임 알림톡 프로토콜**: 1회 치료 후 끝나는 환자를 막기 위해 [진료 직후 주의사항 발송 → 3일 차 경과 체크 → 14일/3개월 차 정기 체크업 예약 링크]를 자동화하여 환자가 '나를 끝까지 케어해 주는 병원'으로 인식하게 만듭니다.`;
        medActionA2 = `**네이버 예약 재진 전용 패스트트랙(대기 최소화) 운영**: 재진 환자 전용 예약 슬롯을 분리 운영하여 대기 시간을 줄여주고, 진료실 내 QR 안내로 다음 권장 내원일을 현장에서 바로 예약하도록 유도합니다.`;
      } else if (subTopic === 'video_sns') {
        medicalFocusTitle = `${dept} 원장님 유튜브 쇼츠 & 인스타 건강 카드뉴스 브랜딩`;
        medicalDiagnosis = `질문해주신 **"${q}"**는 최근 병의원 신환 유입에서 가장 강력한 채널입니다. 환자들은 딱딱한 홍보글보다 **원장님이 45초 만에 쉽게 설명해 주는 질환 상식 쇼츠/릴스**를 보고 내원을 결심합니다.`;
        medActionA1 = `**"이 증상 방치하면 큰일 납니다" 45초 문답형 의학 쇼츠**: 진료실에서 환자들이 가장 많이 묻는 질문 20가지를 뽑아, ChatGPT로 45초 대본을 짜고 Vrew로 자막을 입혀 주 2회 유튜브 쇼츠와 인스타 릴스에 동시 업로드합니다.`;
        medActionA2 = `**자가진단 체크리스트 카드뉴스 발행**: 인스타그램에 '내 증상 단계별 자가진단표(5문항)' 카드뉴스를 올려 저장(Save)과 공유를 유도하고, 프로필 링크를 네이버 사전 문진 예약으로 연결합니다.`;
      } else if (subTopic === 'high_ticket') {
        medicalFocusTitle = `${dept} 비급여·특화 클리닉 상담 동의율 & 신뢰도 향상 전략`;
        medicalDiagnosis = `질문해주신 **"${q}"**의 핵심은 환자가 병원 문을 열기 전에 이미 **우리 병원의 진단 시스템과 치료 철학에 설득되어 오도록 만드는 사전 교육(Pre-frame) 퍼널**입니다.`;
        medActionA1 = `**정밀 진단 장비 & 1:1 맞춤 프로토콜 시각화 콘텐츠**: 왜 본원의 '${defaultItem}'이 타 병원 대비 안전하고 정교한지, 진단 과정과 장비 원리를 Claude를 활용해 심층 브랜드 칼럼으로 작성하여 고관여 환자의 가격 저항을 낮춥니다.`;
        medActionA2 = `**초진 상담실 브리핑 키트 & 치료 계획서 제공**: 내원 시 구두 설명에만 의존하지 않고, 진단 결과와 단계별 치료 로드맵이 적힌 '맞춤 치료 계획서'를 제공해 상담 동의율과 치료 완주율을 높입니다.`;
      }

      const goalA = activeFormGoal || `${medicalFocusTitle} 구축 및 신환·재진 안정화`;
      const goalB = activeFormGoal || `의료법 준수 브랜드 블로그·유튜브 의학 채널 & AI 검색(GEO) 선점`;

      return `원장님(대표님), 질문해주신 **"${q}"**에 맞춰 일반 매장과 완전히 차별화된 **[${dept} 전문 메디컬 마케팅 솔루션]**을 정리해 드립니다! 🏥

${medicalDiagnosis}

---

1. **전략 A: [${medicalFocusTitle}] 실전 플랜**
- **핵심 타깃 & 포지셔닝**: ${defaultRegion} 내 ${defaultTarget}
- **메디컬 액션 1**: ${medActionA1}
- **메디컬 액션 2**: ${medActionA2}
- **생성형 AI 활용 팁**: **Claude**로 의료법 심의 기준을 준수하는 차분하고 신뢰감 있는 질환 칼럼을 작성하고, **ChatGPT + Vrew**로 45초 원장님 Q&A 쇼츠 대본과 자막 영상을 10분 만에 제작하세요.
[적용: ${defaultBrand} | ${category} | ${defaultItem} | ${defaultRegion} | ${defaultTarget} | ${goalA}]

2. **전략 B: [${medTitleB}] 플랜**
- **핵심 타깃 & 포지셔닝**: 증상 검색 고관여 초진 환자 및 정기 검진·사후 케어가 필요한 재진 환자층
- **메디컬 액션 1**: ${medActionB1}
- **메디컬 액션 2**: ${medActionB2}
- **생성형 AI 활용 팁**: **Perplexity**로 최신 의학 가이드라인·통계를 리서치해 칼럼의 전문성을 높이고, **Claude · 뤼튼(Wrtn)**으로 환자 안내 알림톡과 네이버 플레이스 진료 공지 문구를 다듬으세요.
[적용: ${defaultBrand} | ${category} | ${defaultItem} & 정기 케어 프로그램 | ${defaultRegion} | ${defaultTarget} | ${goalB}]

---
💡 **안내**: 위 전략 아래의 **[✅ 이 마케팅 전략 입력폼에 자동 채우기]** 버튼을 클릭한 뒤 하단 **[맞춤 마케팅 전략 생성하기]**를 누르시면, 우측 5개 탭 전체가 **병의원 전용 분석 데이터(질환 키워드·의료 퍼널·병원 경쟁 비교·유튜브 의학 채널 & 생성형 AI 프롬프트)**로 즉시 전환됩니다!`;
    }

    // Other industries: Build deep, non-overlapping consultation responses per industry
    const industryConfigs = {
      '부동산/건설/인테리어': {
        bizLabel: '부동산·인테리어·시공 비즈니스',
        brand: activeFormBrand || '오드리 부동산 & 인테리어 파트너스',
        item: activeFormIdea || '핵심 단지·상가 실매물 맞춤 중개 & 3D 공간 설계·책임 시공',
        region: extractedRegion || activeFormRegion || '주요 대단지 아파트 및 상업지구 핵심 거점',
        target: activeFormTarget || '100% 실매물 권리·입지 브리핑 및 투명한 공정별 견적 공개 / 실거주 이사 고객 및 상가 창업·리모델링 발주처',
        titleA: '고관여 매수·임차·시공 의뢰인 DB(리드) 확보 퍼널',
        diag: `부동산·인테리어 업종은 거래 단가가 높아 고객이 문의하기 전 **'허위매물/추가금 없는 투명성'**과 **'현장 포트폴리오 실력'**을 가장 먼저 확인합니다. 단순 매물 나열이 아닌 **입지·시공 비포애프터 영상과 심층 브리핑 칼럼**이 진성 의뢰인을 부릅니다.`,
        actA1: `**유튜브·릴스 '1분 현장 브리핑 / 랜선 임장·룸투어'**: 스마트폰 짐벌로 촬영한 실제 매물 동선과 시공 디테일(자재·수납·채광)을 60초 쇼츠로 매주 2편 업로드해 실수요자 문의를 직접 유도합니다.`,
        actA2: `**네이버 블로그 '단지·평형별 심층 분석 & 견적 가이드'**: 고객이 검색하는 '지역+단지명+평형 실거래/인테리어 비용' 키워드로 전문가 분석 글을 발행하고 하단에 '무료 방문 실측 / 1:1 맞춤 매물 추천 신청폼'을 연결합니다.`,
        titleB: 'AI 검색(GEO) 지역 전문가 선점 & 소개(리퍼럴) 자산화 플랜',
        actB1: `**계약·준공 고객 대상 '입주 체크리스트 & 사후 A/S 해피콜'**: 거래·시공 완료 후 1개월·6개월 차 점검 안부를 전해 지인 소개(리퍼럴) 계약을 2배 이상 늘립니다.`,
        actB2: `**생성형 AI 활용**: **Gemini**로 지역 개발 호재·학군·교통 데이터를 요약하고, **Claude**로 2,500자 분량의 현장 시공 스토리텔링 포스팅을 작성해 지역 내 독보적 전문가로 포지셔닝합니다.`
      },
      '제조/유통/B2B산업': {
        bizLabel: '제조·유통·B2B 산업 비즈니스',
        brand: activeFormBrand || '오드리 인더스트리 (B2B 제조·유통)',
        item: activeFormIdea || '고정밀 맞춤 제조(OEM/ODM) & 기업 전용 대량 공급·패키징 솔루션',
        region: extractedRegion || activeFormRegion || '전국 B2B 온라인 검색 포털 · 산업 전문 플랫폼 · 글로벌 바이어 채널',
        target: activeFormTarget || '자체 생산 설비 직영, 빠른 납기 및 소량 다품종(MOQ 완화) 대응 / 기업 구매 담당자·브랜드 기획자·유통 바이어',
        titleA: '기업 구매담당자·바이어 검색 유입 & 샘플·견적 발주 전환 퍼널',
        diag: `제조·유통·B2B 비즈니스는 발주권자가 구글과 네이버, 유튜브에서 **'생산 설비 레퍼런스, 납기 준수율, MOQ(최소주문수량), 단가 경쟁력'**을 검색해 거래처를 선정합니다.`,
        actA1: `**유튜브 '공장 제조 공정 & 품질 테스트 타임랩스' 공개**: 실제 생산 라인, QC(품질검수) 과정, 납품 출고 현장을 1분 쇼츠와 3분 기업 소개 영상으로 유튜브에 올려 바이어의 신뢰를 단번에 확보합니다.`,
        actA2: `**B2B 문제해결형 기술 백서 블로그 & 1분 샘플 신청 퍼널**: '업종별 OEM 제작 시 불량 줄이는 법', '소량 제작 단가 절감 가이드'를 발행하고, 즉시 다운로드 가능한 [제품 스펙 카탈로그 PDF & 무료 샘플 신청서]로 진성 리드를 수집합니다.`,
        titleB: 'AI 검색(GEO) 산업 스펙 최적화 & 정기 발주 거래처 락인(Lock-in) 플랜',
        actB1: `**샘플 발송 후 3일·7일 차 기술 피드백 콜 & 초도 발주 우대 프로모션**: 샘플만 받고 이탈하는 기업 고객에게 맞춤형 사양 변경 제안을 전달해 본계약 전환율을 극대화합니다.`,
        actB2: `**생성형 AI 활용**: **Perplexity**로 전방 산업 트렌드와 원자재·규격 데이터를 조사하고, **ChatGPT**로 산업군별 콜드메일·제안서·영문 바이어 응대 템플릿을 자동화하세요.`
      },
      '뷰티/에스테틱/웰니스': {
        bizLabel: '뷰티·에스테틱·웰니스 비즈니스',
        brand: activeFormBrand || '오드리 프리미엄 뷰티살롱',
        item: activeFormIdea || '1:1 맞춤 디자인 시술 & 프라이빗 스페셜 케어 프로그램',
        region: extractedRegion || activeFormRegion || '역세권 상업지구 및 배후 아파트 단지 상권',
        target: activeFormTarget || '100% 사전 예약제 프라이빗 케어 및 정품 프리미엄 제품 사용 / 자기관리와 힐링을 중시하는 2040 고객층',
        titleA: '시각적 Before & After 숏폼 유입 & 네이버 첫 예약 전환 플랜',
        diag: `뷰티·에스테틱 업종은 고객이 **'내 얼굴형/피부/체형 고민을 실패 없이 해결해 줄 디자이너·원장님인가'**를 인스타·유튜브 비주얼 포트폴리오와 플레이스 예약 리뷰로 판단합니다.`,
        actA1: `**유튜브 쇼츠·인스타 릴스 '고민 해결 비포&애프터 15초 영상'**: 시술 전 고객의 고민 상담 장면 3초 + 시술 디테일 + 시술 후 변화된 모습을 감각적인 숏폼으로 주 2~3회 업로드합니다.`,
        actA2: `**네이버 플레이스 '첫 방문 맞춤 진단 쿠폰' & 스타일/관리별 메뉴 세분화**: 고객이 예약할 때 고민 부위별 시술을 직관적으로 고를 수 있도록 플레이스 가격표와 포토 설명을 정교화합니다.`,
        titleB: '정기권(회원권) 전환 & 재방문 주기 알림톡 자동화 플랜',
        actB1: `**시술 주기(3주~4주) 맞춤 리마인드 & 홈케어 팁 발송**: 시술 만족도가 높은 시점에 다음 권장 관리 시기를 카카오 알림톡으로 안내하여 정기 회원권 결제율을 높입니다.`,
        actB2: `**생성형 AI 활용**: **ChatGPT + 미리캔버스**로 계절별 피부/헤어 고민 카드뉴스를 제작하고, **Claude · 뤼튼(Wrtn)**으로 고객별 정성스러운 포토리뷰 답글을 작성하세요.`
      },
      '교육/학원/스포츠/문화': {
        bizLabel: '교육·학원·피트니스·스튜디오 비즈니스',
        brand: activeFormBrand || '오드리 아카데미 & 스튜디오',
        item: activeFormIdea || '1:1 레벨 정밀 진단 클래스 & 데이터 기반 단계별 커리큘럼',
        region: extractedRegion || activeFormRegion || '대단지 아파트 학군지 및 역세권 중심 상권',
        target: activeFormTarget || '검증된 강사진의 밀착 피드백과 체계적인 성취도 리포트 제공 / 확실한 실력·체형 변화를 원하는 수강생 및 학부모',
        titleA: '학부모·수강생 신뢰 확보 & 무료 레벨테스트(체험 수업) 전환 퍼널',
        diag: `교육·학원·피트니스 업종은 등록 전 **'강사진의 전문성, 커리큘럼의 체계성, 실제 수강생의 성적/체형 변화 데이터'**를 가장 꼼꼼하게 비교합니다.`,
        actA1: `**유튜브·블로그 '수강생 실제 변화 사례 & 1타 강사 핵심 특강 클립'**: 우리 학원/스튜디오만의 티칭 노하우와 수강생 비포애프터 성장 과정을 영상과 칼럼으로 공개해 상담 문의를 이끌어냅니다.`,
        actA2: `**네이버 예약 '1:1 정밀 레벨진단 / 체험 클래스' 트립와이어 운영**: 당장 고액 수강 등록을 강요하기보다, 부담 없는 정밀 진단 수업으로 방문 문턱을 낮춘 뒤 현장 진단 결과표로 본 등록을 유도합니다.`,
        titleB: '수강생 장기 재등록(Retention) & 학부모·지인 소개 확산 플랜',
        actB1: `**월간 성장 리포트(피드백 카드) 발송으로 재등록률 90% 달성**: 매월 수강생의 변화 데이터와 다음 달 목표를 정리한 리포트를 발송해 학부모·수강생의 만족도와 입소문을 극대화합니다.`,
        actB2: `**생성형 AI 활용**: **Claude**로 학군·시기별 교육 칼럼과 학부모 안내문을 작성하고, **ChatGPT**로 주차별 커리큘럼 브리핑 자료를 체계화하세요.`
      },
      '이커머스/브랜드/유통': {
        bizLabel: '이커머스·D2C 브랜드 비즈니스',
        brand: activeFormBrand || '오드리 브랜드랩',
        item: activeFormIdea || '고객 페인포인트 해결형 시그니처 기획 상품 & 고감도 패키지',
        region: extractedRegion || activeFormRegion || '자사몰 · 네이버 스마트스토어 · 쿠팡 · 유튜브 쇼핑',
        target: activeFormTarget || '독보적인 품질 스펙과 실사용 데이터 검증 완료 / 가성비와 확실한 효능·디자인을 꼼꼼히 따지는 온라인 소비자',
        titleA: '유튜브 쇼츠·릴스 트래픽 유입 & 상세페이지 구매전환율(CVR) 극대화',
        diag: `이커머스·D2C 브랜드는 단순 광고비 지출보다 **'3초 만에 스크롤을 멈추는 문제해결형 숏폼'**과 **'이탈을 막는 상세페이지 설득 논리 + 실사용 포토리뷰'**가 ROAS(광고수익률)를 결정합니다.`,
        actA1: `**유튜브 쇼핑·인스타 릴스 '극한 비교·문제 해결 15초 영상'**: 기존 제품의 불편함을 첫 3초에 보여주고, 우리 제품으로 즉시 해결되는 장면을 시연해 자사몰/스마트스토어 유입을 폭발시킵니다.`,
        actA2: `**롱테일 검색 키워드 SEO & 상세페이지 상단 5초 GIF 배치**: 대형 키워드 대신 구매 전환율이 높은 '세부 고민+해결 키워드'로 상품명을 최적화하고 상세페이지 첫 화면에 핵심 작동 움짤을 배치합니다.`,
        titleB: '첫 구매 고객 재구매(CRM) 자동화 & AI 검색(GEO) 브랜드 추천 선점',
        actB1: `**소모·재구매 주기 맞춤 알림톡 & 베스트 리뷰어 시크릿 적립금**: 구매 후 7일 차 사용 후기 요청, 30일 차 재구매 전용 쿠폰을 자동 발송해 재구매율을 35% 이상 끌어올립니다.`,
        actB2: `**생성형 AI 활용**: **ChatGPT**로 숏폼 후킹 카피 20선과 상세페이지 설득 구조를 기획하고, **Perplexity**로 경쟁사 리뷰 불만 사항을 분석해 우리 제품의 소구점으로 전환하세요.`
      },
      '전문서비스/컨설팅/IT': {
        bizLabel: '전문서비스·컨설팅·IT 비즈니스',
        brand: activeFormBrand || '오드리 파트너스 그룹',
        item: activeFormIdea || '기업·의뢰인 맞춤형 정밀 진단 컨설팅 & 원스톱 실무 솔루션',
        region: extractedRegion || activeFormRegion || '전국 온라인 상담 채널 · 링크드인 · 유튜브 · 포털 검색',
        target: activeFormTarget || '풍부한 성공 레퍼런스와 전담 전문가 1:1 밀착 대응 / 검증된 문제해결 파트너를 찾는 기업 대표 및 고관여 의뢰인',
        titleA: '전문가 권위(Authority) 구축 & 무료 사전 진단 리드마그넷 퍼널',
        diag: `세무·법무·노무·컨설팅·IT 등 전문서비스 업종은 의뢰인이 계약 전 **'내 업종과 사건/프로젝트를 가장 잘 아는 전문가인가'**를 칼럼과 유튜브 해설 영상으로 검증합니다.`,
        actA1: `**유튜브·블로그 '실제 해결 사례(Case Study) & 최신 제도/트렌드 해설'**: 의뢰인이 가장 헷갈려하는 핵심 쟁점을 케이스 스터디 형태로 풀어내어 검색 유입과 전문가 신뢰를 동시에 확보합니다.`,
        actA2: `**'무료 자가진단 체크리스트 PDF / 15분 사전 진단 신청' 리드마그넷**: 블로그와 유튜브 설명란에 무료 진단 신청 링크를 고정해 진성 의뢰인 DB를 자동으로 수집합니다.`,
        titleB: 'AI 검색(GEO) 전문가 인용 1순위 선점 & 연간 자문(리테이너) 전환 플랜',
        actB1: `**단발성 의뢰 고객을 월간 정기 자문(구독형) 파트너로 전환**: 초기 프로젝트 완료 시 연간 관리 로드맵과 정기 브리핑 혜택을 제안해 안정적인 고정 매출(MRR)을 구축합니다.`,
        actB2: `**생성형 AI 활용**: **Perplexity + Claude**로 최신 법령·시장 데이터 기반의 고품격 백서·칼럼을 작성하고, **ChatGPT**로 잠재 고객 대상 뉴스레터와 제안서를 자동화하세요.`
      },
      '외식/카페/프랜차이즈': {
        bizLabel: '외식·카페·프랜차이즈 비즈니스',
        brand: activeFormBrand || '오드리고깃집',
        item: activeFormIdea || '14일 저온숙성 통삼겹·목살 한판 & 한우 된장찌개 세트',
        region: extractedRegion || activeFormRegion || '서울 노원구 중계동 은행사거리 학원가·아파트 배후 상권',
        target: activeFormTarget || '직원이 직접 구워주는 그릴링 서비스 및 쾌적한 단체석 완비 / 주말 가족 외식 및 중계동 주민·모임 고객',
        titleA: '네이버 플레이스 상권 1페이지 장악 & 유튜브·릴스 시그니처 바이럴',
        diag: `외식·카페·프랜차이즈 업종은 **'네이버 플레이스 검색 시 상위 노출 + 압도적인 시그니처 비주얼 숏폼 + 재방문 쿠폰 가두리'** 3박자가 맞물려야 광고비 없이도 웨이팅이 생깁니다.`,
        actA1: `**네이버 플레이스 [지역+모임/메뉴 목적] 세부 키워드 & 고화질 시그니처 컷 세팅**: 단순 맛집 키워드뿐 아니라 '${(extractedRegion || activeFormRegion || '중계동').split(' ')[0]} 가족외식', '단체모임', 대표 메뉴 키워드를 상세설명과 메뉴명에 집중 배치합니다.`,
        actA2: `**유튜브 쇼츠·인스타 릴스 'ASMR 조리/그릴링 15초 영상' & 당근 이웃 쿠폰**: 가장 먹음직스러운 조리 순간을 15초 영상으로 배포하고, 당근마켓과 플레이스 알림받기로 첫 방문 쿠폰을 제공해 즉시 방문을 유도합니다.`,
        titleB: '첫 방문 손님 2주 내 재방문 자동화 & 세트 객단가 상승 플랜',
        actB1: `**영수증 포토리뷰 이벤트 + 2회차 방문 전용 시크릿 쿠폰 결합**: 방문 당일 사진 리뷰 작성 시 즉석 혜택을 드리고, 14일 내 재방문 시 쓸 수 있는 프리미엄 사이드 쿠폰을 증정해 단골로 정착시킵니다.`,
        actB2: `**생성형 AI 활용**: **ChatGPT + Vrew**로 쇼츠 먹방·조리 대본과 자막을 빠르게 제작하고, **Claude · 뤼튼(Wrtn)**으로 AEO·GEO 최적화 지역 블로그 원고와 정성 리뷰 답글을 무한 생성하세요.`
      }
    };

    const cfg = industryConfigs[category] || {
      bizLabel: `${category} 맞춤 비즈니스`,
      brand: activeFormBrand || '오드리 비즈니스 파트너스',
      item: activeFormIdea || '핵심 타깃 맞춤형 시그니처 상품·서비스 라인업',
      region: extractedRegion || activeFormRegion || '핵심 오프라인 상권 및 온라인 통합 채널',
      target: activeFormTarget || '독보적인 전문성과 체계적인 고객 맞춤 케어 / 실패 없는 선택을 원하는 핵심 타깃 고객층',
      titleA: `${category} 맞춤형 신규 고객 유입 & 첫 전환율 극대화 플랜`,
      diag: `질문해주신 **"${q}"**에 맞춰 **${category}** 업종의 고객 의사결정 구조에 최적화된 실전 마케팅 해법을 설계했습니다.`,
      actA1: `**유튜브 쇼츠·블로그 '고객 핵심 고민 해결형 콘텐츠' 발행**: 타깃 고객이 가장 궁금해하는 핵심 문제와 우리 비즈니스만의 해결 과정을 숏폼 영상과 검색 최적화 칼럼으로 배포합니다.`,
      actA2: `**네이버 플레이스·공식 채널 '첫 이용 웰컴 혜택' 고정**: 유입된 잠재 고객이 망설이지 않고 문의·예약하도록 첫 방문(첫 문의) 전용 혜택을 전면 배치합니다.`,
      titleB: `AI 검색(GEO) 추천 선점 & 평생 단골 리텐션 시스템 구축`,
      actB1: `**이용 후 만족도 체크 & 재방문(재계약) 리마인드 루프**: 첫 이용 고객에게 맞춤형 사후 안내와 재이용 혜택을 제공해 광고비 없이도 매출이 쌓이는 자산화 구조를 완성합니다.`,
      actB2: `**생성형 AI 활용**: **ChatGPT·Claude·Gemini·Perplexity**를 조합해 채널별 맞춤형 원고와 영상 대본을 다각도로 생성·확장하세요.`
    };

    const goal1 = activeFormGoal || `${cfg.titleA} 달성 및 매출 성장`;
    const goal2 = activeFormGoal || `${cfg.titleB} 완성`;

    return `대표님, 질문해주신 **"${q}"**에 맞춰 **${cfg.bizLabel} 특화 실전 마케팅 솔루션**을 정리해 드립니다! 💡

${cfg.diag}

---

1. **전략 A: [${cfg.titleA}] 즉시 실행 플랜**
- **핵심 타깃 & 포지셔닝**: ${cfg.region} 내 ${cfg.target}
- **실전 액션 1**: ${cfg.actA1}
- **실전 액션 2**: ${cfg.actA2}
[적용: ${cfg.brand} | ${category} | ${cfg.item} | ${cfg.region} | ${cfg.target} | ${goal1}]

2. **전략 B: [${cfg.titleB}] 플랜**
- **핵심 타깃 & 포지셔닝**: AI 검색(챗GPT·네이버 AI 브리핑) 유입 고객 및 장기 단골·고단가 고객층
- **실전 액션 1**: ${cfg.actB1}
- **실전 액션 2**: ${cfg.actB2}
[적용: ${cfg.brand} | ${category} | ${cfg.item} & 프리미엄 패키지 | ${cfg.region} | ${cfg.target} | ${goal2}]

---
💡 **팁**: 위 추천안 아래의 **[✅ 이 마케팅 전략 입력폼에 자동 채우기]** 버튼을 누른 뒤 하단 **[맞춤 마케팅 전략 생성하기]**를 클릭하시면, 우측 5개 탭 전체가 **${category} 전용 분석 데이터 및 유튜브·생성형 AI 활용 프롬프트**로 즉시 생성됩니다!`;
  }

  // --- AI Ideator Discuss Action ---
  const btnDiscussIdea = document.getElementById('btn-discuss-idea');
  const ideatorInput = document.getElementById('ideator-input');
  const ideatorResponse = document.getElementById('ideator-response');

  if (ideatorInput) ideatorInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      btnDiscussIdea.click();
    }
  });

  if (btnDiscussIdea) btnDiscussIdea.addEventListener('click', async () => {
    const promptText = ideatorInput.value.trim();
    if (!promptText) return;

    const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
    let guestChatCount = parseInt(localStorage.getItem('guest_chat_count') || '0', 10);
    if (!isLoggedIn && guestChatCount >= 2) {
      window.pendingChatPrompt = promptText;
      showLoginModal('💬 오드리 AI 마케팅 비서와의 무제한 1:1 상담은 <strong>무료 회원 전용</strong>입니다.<br>3초 간편가입 후 질문에 대한 전문 답변을 즉시 확인하세요!', 'register');
      return;
    }

    if (ideatorResponse.innerHTML.includes('chat-welcome-container')) {
      ideatorResponse.innerHTML = '';
    }

    const userBubble = document.createElement('div');
    userBubble.className = 'chat-bubble user';
    userBubble.innerHTML = `<div class="chat-bubble-content">${promptText}</div>`;
    ideatorResponse.appendChild(userBubble);
    
    const loadingBubble = document.createElement('div');
    loadingBubble.className = 'chat-bubble ai';
    loadingBubble.innerHTML = `
      <div class="chat-bubble-header">Audrey</div>
      <div class="chat-bubble-content"><span class="animate-pulse">업종과 상권에 맞는 실전 마케팅 솔루션을 분석 중입니다...</span></div>
    `;
    ideatorResponse.appendChild(loadingBubble);
    ideatorResponse.scrollTop = ideatorResponse.scrollHeight;

    ideatorInput.value = '';

    btnDiscussIdea.disabled = true;
    btnDiscussIdea.style.opacity = '0.7';

    const provider = localStorage.getItem('ai_provider') || 'local';
    const geminiKey = localStorage.getItem('gemini_api_key');
    const geminiModel = localStorage.getItem('gemini_model') || 'gemini-3.5-flash-lite';
    const openaiKey = localStorage.getItem('openai_api_key');
    const openaiModel = localStorage.getItem('openai_model') || 'gpt-4o';

    const systemPrompt = `너는 마케팅 컨설턴트 이영현 교수의 30년 실전 노하우를 바탕으로 맞춤형 마케팅 전략을 제시하는 AI 비서 '오드리(Audrey)'다.
대표님의 마케팅 고민이나 업종 질문(외식, 프랜차이즈, 병의원, 부동산, 제조, 이커머스, 뷰티, 교육, 전문서비스 및 기타 모든 업종)에 대해, 적은 비용으로 매출과 신규 고객·거래처를 늘릴 수 있는 실전 마케팅 컨셉 3가지를 추천해줘.
각 추천안마다 아래 항목을 명확히 정리해줘:
- **추천 상호/컨셉**: (브랜드 예시 및 핵심 포지셔닝)
- **주력 상품 및 강점**: (고객이 찾아오게 만드는 대표 상품/서비스와 차별점)
- **핵심 공략 채널 & 실행 비법**: (네이버 플레이스, 검색 SEO, 블로그, 인스타 릴스, 유튜브, B2B 리드 등 구체적 실행법)

그리고 사용자가 이 전략을 바로 아래 입력 폼에 원클릭으로 넣을 수 있도록, 각 추천안 바로 아래에 반드시 다음 포맷으로 한 줄을 추가해줘:
[적용: 상호명 예시 | 업종분류(외식/카페/프랜차이즈, 병의원/헬스케어/약국, 부동산/건설/인테리어, 제조/유통/B2B산업, 이커머스/브랜드/유통, 뷰티/에스테틱/웰니스, 교육/학원/스포츠/문화, 전문서비스/컨설팅/IT, 또는 구체적 업종명) | 주력 메뉴·상품·서비스 | 지역(상권) 또는 판매채널 | 우리 비즈니스 강점 및 주요 고객층 | 핵심 마케팅 목표 및 예산]

HTML 태그는 포함하지 말고 친절하고 전문성 있게 한국어로 답변해줘.`;

    try {
      let content = '';
      if (provider === 'gemini' && geminiKey) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt + '\n\n사장님 질문: ' + promptText }] }],
            generationConfig: { temperature: 0.7 }
          })
        });
        if (!response.ok) throw new Error('Gemini API 호출 실패');
        const resJson = await response.json();
        content = resJson.candidates[0].content.parts[0].text;
      } else if (provider === 'openai' && openaiKey) {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${openaiKey}`
          },
          body: JSON.stringify({
            model: openaiModel,
            temperature: 0.7,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: promptText }
            ]
          })
        });
        if (!response.ok) throw new Error('OpenAI API 호출 실패');
        const resJson = await response.json();
        content = resJson.choices[0].message.content;
      } else {
        await new Promise(resolve => setTimeout(resolve, 700));
        content = getLocalChatResponse(promptText);
      }

      loadingBubble.querySelector('.chat-bubble-content').innerHTML = formatTextToHtml(content);

      if (!activeChatId) {
        activeChatId = 'chat_' + new Date().getTime();
        const shortTitle = promptText.length > 14 ? promptText.substring(0, 13) + '...' : promptText;
        chatSessions.unshift({
          id: activeChatId,
          title: shortTitle,
          messages: []
        });
      }
      
      const session = chatSessions.find(s => s.id === activeChatId);
      if (session) {
        session.messages.push({ role: 'user', content: promptText });
        session.messages.push({ role: 'ai', content: content });
        saveChatSessions();
        renderChatHistoryList();
      }

      if (!isLoggedIn) {
        guestChatCount++;
        localStorage.setItem('guest_chat_count', guestChatCount.toString());
      }
    } catch (err) {
      console.error(err);
      loadingBubble.querySelector('.chat-bubble-content').textContent = `오류 발생: ${err.message}. 설정을 확인하시거나 기본 로컬 모드를 이용해 주세요.`;
    } finally {
      btnDiscussIdea.disabled = false;
      btnDiscussIdea.style.opacity = '1';
      ideatorResponse.scrollTop = ideatorResponse.scrollHeight;
    }
  });

  // Global handler for applying marketing strategy to the form
  window.applyIdeaToForm = function(button) {
    const brand = stripHtmlTags(button.getAttribute('data-brand') || '');
    const category = stripHtmlTags(button.getAttribute('data-category') || '');
    const idea = stripHtmlTags(button.getAttribute('data-idea') || '');
    const region = stripHtmlTags(button.getAttribute('data-region') || '');
    const target = stripHtmlTags(button.getAttribute('data-target') || '');
    const revenue = stripHtmlTags(button.getAttribute('data-revenue') || '');

    const inputBrand = document.getElementById('input-brand');
    const inputCategory = document.getElementById('input-category');
    const inputCategoryCustomEl = document.getElementById('input-category-custom');
    const inputIdea = document.getElementById('input-idea');
    const inputRegion = document.getElementById('input-region');
    const inputTarget = document.getElementById('input-target');
    const inputConcern = document.getElementById('input-concern');
    const inputStrength = document.getElementById('input-strength');

    if (inputBrand && brand) inputBrand.value = brand;
    if (category) {
      setCategoryToForm(category);
    }
    if (inputIdea) inputIdea.value = idea;
    if (inputRegion && region) inputRegion.value = region;
    if (inputStrength && target) inputStrength.value = target.split('/')[0].trim();
    if (inputTarget) inputTarget.value = target;
    if (inputConcern) inputConcern.value = revenue;

    [inputBrand, inputCategory, inputCategoryCustomEl, inputIdea, inputStrength, inputRegion, inputTarget, inputConcern].forEach(input => {
      if (!input) return;
      input.classList.remove('highlight-flash');
      void input.offsetWidth;
      input.classList.add('highlight-flash');
    });

    const formEl = document.getElementById('blueprint-form');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  let activeChatId = null;
  let chatSessions = JSON.parse(localStorage.getItem('chat_sessions') || '[]');

  function saveChatSessions() {
    localStorage.setItem('chat_sessions', JSON.stringify(chatSessions));
  }

  function renderChatHistoryList(query = '') {
    const list = document.getElementById('chat-history-list');
    if (!list) return;
    list.innerHTML = '';
    
    const filtered = chatSessions.filter(s => s.title.toLowerCase().includes(query.toLowerCase()));
    
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'ideator-welcome';
      empty.style.padding = '8px 0';
      empty.style.fontSize = '10px';
      empty.textContent = '대화 없음';
      list.appendChild(empty);
      return;
    }
    
    filtered.forEach(session => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = `chat-history-item${session.id === activeChatId ? ' active' : ''}`;
      item.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="chat-history-title sidebar-text">${session.title}</span>
      `;
      item.addEventListener('click', () => loadChatSession(session.id));
      list.appendChild(item);
    });
  }

  function loadChatSession(id) {
    activeChatId = id;
    const session = chatSessions.find(s => s.id === id);
    if (session) {
      const responseBox = document.getElementById('ideator-response');
      if (responseBox) {
        responseBox.innerHTML = '';
        session.messages.forEach(msg => {
          if (msg.role === 'user') {
            const userBubble = document.createElement('div');
            userBubble.className = 'chat-bubble user';
            userBubble.innerHTML = `<div class="chat-bubble-content">${msg.content}</div>`;
            responseBox.appendChild(userBubble);
          } else {
            const aiBubble = document.createElement('div');
            aiBubble.className = 'chat-bubble ai';
            aiBubble.innerHTML = `
              <div class="chat-bubble-header">Audrey</div>
              <div class="chat-bubble-content">${formatTextToHtml(msg.content)}</div>
            `;
            responseBox.appendChild(aiBubble);
          }
        });
        responseBox.scrollTop = responseBox.scrollHeight;
      }
      renderChatHistoryList();
    }
  }

  // Sidebar Collapse Toggle
  const sidebar = document.getElementById('app-sidebar');
  const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
  if (btnToggleSidebar && sidebar) {
    btnToggleSidebar.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }

  // New Chat Click
  const btnNewChat = document.getElementById('btn-new-chat');
  if (btnNewChat) {
    btnNewChat.addEventListener('click', () => {
      const executeNewChat = () => {
        activeChatId = null;
        const responseBox = document.getElementById('ideator-response');
        if (responseBox) {
          responseBox.innerHTML = welcomeHtml;
        }
        renderChatHistoryList();
      };

      const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
      if (!isLoggedIn) {
        window.pendingNewChatAction = executeNewChat;
        showLoginModal('새 마케팅 상담을 시작하려면 로그인이 필요합니다.');
      } else {
        executeNewChat();
      }
    });
  }

  // Chat History Search
  const chatSearch = document.getElementById('chat-search');
  if (chatSearch) {
    chatSearch.addEventListener('input', (e) => {
      renderChatHistoryList(e.target.value);
    });
  }

  function formatTextToHtml(text) {
    let html = text.trim()
      .replace(/\n/g, '<br>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/- (.*?)(<br>|$)/g, '<li>$1</li>');
      
    if (html.includes('<li>')) {
      html = html.replace(/(<li>.*?<\/li>)/g, '<ul>$1</ul>');
      html = html.replace(/<\/ul>(\s*?)<ul>/g, '');
    }

    // Parse 6-part [적용: 상호명 | 업종 | 주력상품 | 지역 | 강점/타깃 | 마케팅목표]
    const apply6Regex = /\[적용:\s*([^|\]]+?)\s*\|\s*([^|\]]+?)\s*\|\s*([^|\]]+?)\s*\|\s*([^|\]]+?)\s*\|\s*([^|\]]+?)\s*\|\s*([^|\]]+?)\s*\]/g;
    html = html.replace(apply6Regex, (match, brand, category, idea, region, target, revenue) => {
      const esc = (s) => s.replace(/"/g, '&quot;').replace(/'/g, '&#39;').trim();
      return `<button type="button" class="btn-apply-idea-inline" data-brand="${esc(brand)}" data-category="${esc(category)}" data-idea="${esc(idea)}" data-region="${esc(region)}" data-target="${esc(target)}" data-revenue="${esc(revenue)}" onclick="window.applyIdeaToForm(this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 12px; height: 12px; margin-right: 4px; display: inline-block; vertical-align: middle;">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        이 마케팅 전략 입력폼에 자동 채우기
      </button>`;
    });

    // Backward-compatible 3-part [적용: 아이디어 | 타깃 | 수익모델]
    const apply3Regex = /\[적용:\s*([^|\]]+?)\s*\|\s*([^|\]]+?)\s*\|\s*([^|\]]+?)\s*\]/g;
    html = html.replace(apply3Regex, (match, idea, target, revenue) => {
      const esc = (s) => s.replace(/"/g, '&quot;').replace(/'/g, '&#39;').trim();
      return `<button type="button" class="btn-apply-idea-inline" data-brand="우리 매장" data-category="기타 동네매장/로컬서비스" data-idea="${esc(idea)}" data-region="지역 상권 및 온라인" data-target="${esc(target)}" data-revenue="${esc(revenue)}" onclick="window.applyIdeaToForm(this)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 12px; height: 12px; margin-right: 4px; display: inline-block; vertical-align: middle;">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        이 전략 적용하기
      </button>`;
    });

    return html;
  }

  // --- Industry-Specialized Marketing Strategy & Generative AI Blueprint Generator ---
  function getLocalBlueprint(brand, category, idea, region, target, concern, extra = {}) {
    const cleanBrand = stripHtmlTags(brand) || '오드리고깃집';
    const cleanCategory = stripHtmlTags(category) || '외식/카페/프랜차이즈';
    const cleanIdea = stripHtmlTags(idea) || '14일 저온숙성 통삼겹·목살 한판 & 한우 된장찌개 세트';
    const cleanUrl = stripHtmlTags(extra.url || '');
    const cleanStrength = stripHtmlTags(extra.strength || '') || '직원이 직접 구워주는 그릴링 서비스, 프라이빗 단체룸 완비 및 엄선된 원재료';
    const cleanWeakness = stripHtmlTags(extra.weakness || '') || '';
    const cleanRegion = stripHtmlTags(region) || '서울 노원구 중계동 은행사거리 상권';
    const cleanTarget = stripHtmlTags(target) || '지역: 중계동·노원구 거주민 | 성별·연령: 30~50대 가족·직장인 | 관심사: 검증된 맛집, 쾌적한 모임 공간, 네이버 리뷰';
    const cleanConcern = stripHtmlTags(concern) || '네이버 플레이스 상위노출 및 신규 손님·단골 재방문율 상승';
    const cleanBudget = stripHtmlTags(extra.budget || '') || '월 50만원 이하';

    const regionWords = cleanRegion.replace(/[(),/·]/g, ' ').split(/\s+/).filter(Boolean);
    const shortRegion = regionWords.find(w => w.endsWith('동') || w.endsWith('역') || w.endsWith('구') || w.endsWith('시') || w.includes('스토어') || w.includes('온라인') || w.includes('전국')) || regionWords[0] || '핵심상권';

    const itemWords = cleanIdea.split(/[&,+/·(]/).map(s => s.trim()).filter(Boolean);
    const mainItem = (itemWords[0] || cleanIdea).slice(0, 28);
    const secondItem = (itemWords[1] || '대표 시그니처 패키지').replace(/\)$/, '').slice(0, 24);
    const coreStrength = cleanStrength.split(/[,/·]/)[0].trim() || cleanStrength;

    // 업종 분류 판별 (마사지/발관리/힐링테라피와 뷰티/에스테틱 엄격 분리!)
    const combinedText = `${cleanCategory} ${cleanBrand} ${cleanIdea} ${cleanStrength} ${cleanUrl}`;
    let indKey = 'fnb';
    if (cleanCategory.includes('마사지') || cleanCategory.includes('발관리') || cleanCategory.includes('힐링테라피') || /마사지|풋샵|발관리|족욕|아로마|스웨디시|타이마사지|스포츠마사지|경락|지압|림프|후면관리|하체순환|하체집중|바디관리|피로회복|힐링테라피|관리사|테라피|수기관리/.test(combinedText)) {
      indKey = 'massage';
    } else if (cleanCategory.includes('병의원') || /병원|의원|치과|한의원|피부과|성형|안과|정형외과|내과|소아과|산부인과|이비인후과|약국|클리닉|헬스케어|검진|임플란트|추나|도수/.test(combinedText)) {
      indKey = 'medical';
    } else if (cleanCategory.includes('부동산') || /부동산|공인중개|분양|건축|인테리어|시공|리모델링|매물/.test(combinedText)) {
      indKey = 'realestate';
    } else if (cleanCategory.includes('제조') || /제조|공장|OEM|ODM|도매|납품|수출|산업|기계|설비|패키징|원자재|B2B/i.test(combinedText)) {
      indKey = 'b2b';
    } else if (cleanCategory.includes('이커머스') || /스마트스토어|smartstore|쇼핑몰|쿠팡|자사몰|이커머스|D2C/i.test(combinedText)) {
      indKey = 'ecommerce';
    } else if (cleanCategory.includes('뷰티') || /미용실|헤어샵|헤어살롱|네일|속눈썹|왁싱|에스테틱|뷰티샵|두피|피부관리|메이크업|퍼스널컬러/.test(combinedText)) {
      indKey = 'beauty';
    } else if (cleanCategory.includes('교육') || /필라테스|헬스|PT|요가|골프|학원|교습소|공방|클래스|교육|레슨|스튜디오|스포츠|강의장|세미나/.test(combinedText)) {
      indKey = 'edu';
    } else if (cleanCategory.includes('전문서비스') || /세무|회계|변호사|법무|노무|행정|특허|컨설팅|에이전시|IT|소프트웨어|솔루션|SaaS/i.test(combinedText)) {
      indKey = 'pro';
    }

    const isMassage = indKey === 'massage';
    const isMedical = indKey === 'medical';
    const isB2B = indKey === 'b2b';
    const isEcom = indKey === 'ecommerce';
    const isRealEstate = indKey === 'realestate';
    const isBeauty = indKey === 'beauty';
    const isEdu = indKey === 'edu';
    const isPro = indKey === 'pro';

    const customerTerm = isMassage ? '피로회복·힐링 방문 고객' : isMedical ? '환자분' : isB2B ? '기업 구매담당자·바이어' : isRealEstate ? '매수·시공 의뢰 고객' : isEdu ? '수강생·학부모' : isPro ? '의뢰인·기업 대표' : '고객';
    const actionTerm = isMassage ? '네이버 플레이스 예약 및 첫 관리 코스 방문' : isMedical ? '초진 내원 및 네이버 진료 예약' : isB2B ? '샘플 요청 및 견적 발주' : isEcom ? '상세페이지 유입 및 첫 구매' : isRealEstate ? '현장 임장·방문 실측 상담' : isEdu ? '체험 수업·레벨테스트 예약' : isPro ? '무료 사전 진단·상담 신청' : '네이버 플레이스 예약 및 첫 방문';
    const revWord = isMassage ? '사진 포함 방문자 리뷰 및 블로그 관리 후기' : isMedical ? '네이버 예약·영수증 방문 후기' : isB2B ? '납품 레퍼런스 및 거래처 후기' : isEcom ? '실사용 포토·영상 리뷰' : '사진 포함 영수증 리뷰 및 블로그 후기';
    const complianceNote = isMedical
      ? '의료법 제56조(치료경험담·과장문구·환자유인 금지)를 철저히 준수하고 정밀 진단 시스템과 의학적 팩트 중심으로 작성'
      : '과장 없는 실체적 근거(수치·과정·차별점·고객 혜택)를 구체적으로 명시';

    // 예산 규모 파싱 (0원/소액/중간/고액)
    let budgetTier = 'mid';
    if (/0원|무자본|없음|무료/.test(cleanBudget)) {
      budgetTier = 'zero';
    } else if (/10만|20만|30만|소액/.test(cleanBudget) && !/100만|200만|300만/.test(cleanBudget)) {
      budgetTier = 'low';
    } else if (/200만|300만|500만|1000만|이상/.test(cleanBudget)) {
      budgetTier = 'high';
    }

    const shortCat = cleanCategory.split('/')[0];

    // =========================================================================
    // TAB 1: 브랜드 스토리 (완성형 단일 문서 + 단일 통합 AI 마스터 프롬프트)
    // =========================================================================
    const storyHeadline = `${cleanBrand} — 화려한 말보다 '${coreStrength}'의 차이로 증명하는 브랜드 스토리`;
    const storySections = [
      {
        heading: '1. 브랜드 탄생 배경과 철학 (Why We Started)',
        subheading: `"왜 ${cleanRegion}에서 ${customerTerm}이 끝까지 믿고 정착할 수 있는 곳은 드물까?"`,
        body: `수많은 ${shortCat} 브랜드가 쏟아지는 요즘, 정작 ${customerTerm}의 마음을 오래 붙잡는 곳은 많지 않습니다. 화려한 광고만 보고 선택했다가 기대에 못 미쳐 실망하는 경험을 반복하며, 저희는 스스로에게 단 하나의 질문을 던졌습니다.\n\n"만약 내 가족과 가장 소중한 지인이 찾는다면, 어떤 기준의 '${cleanIdea}'을(를) 내어드려야 할까?"\n\n${cleanBrand}은(는) 바로 그 정직한 질문에서 출발했습니다. 당장의 빠른 이익보다 한 번 찾아주신 ${customerTerm}이 "여기는 정말 다르다"고 체감하는 본질에 집중하는 것, 그것이 ${cleanBrand}이(가) 존재하는 이유입니다.`
      },
      {
        heading: '2. 타협하지 않는 기준과 차별점 (Our Craft & Difference)',
        subheading: `남들이 대충 넘기는 1%의 디테일, '${coreStrength}'을(를) 지키는 고집`,
        body: `${customerTerm}의 눈앞에 '${cleanIdea}'이(가) 완성되기까지, 보이지 않는 준비 과정에는 까다로운 검수와 타협 없는 원칙이 담겨 있습니다. 조금 더 쉽고 빠르게 타협할 수 있는 길도 있었지만, 저희는 '${cleanStrength}'이라는 우리만의 기준을 끝까지 지켜왔습니다.\n\n특히 ${cleanTarget}이(가) 가장 중요하게 여기는 신뢰·퀄리티·편안함을 매 순간 일관되게 제공하기 위해, 첫 접점부터 이용 후 사후 경험까지 모든 동선을 고객 입장에서 설계했습니다.`
      },
      {
        heading: '3. 고객에게 드리는 3대 약속 (Our Promise)',
        subheading: `첫 만남이 평생의 신뢰로 이어지도록 지키는 ${cleanBrand}의 약속`,
        body: `• 약속 1. 처음과 끝이 같은 정직한 품질 — 첫 이용이든 열 번째 이용이든 '${cleanIdea}'의 기준과 정성에서 결코 흔들리지 않습니다.\n• 약속 2. 고객 중심의 차별화된 경험 — '${coreStrength}' 원칙으로 ${customerTerm}의 시간과 비용이 아깝지 않은 확실한 만족을 드립니다.\n• 약속 3. 끝까지 책임지는 든든한 파트너 — 한 번의 거래로 끝나지 않고, 이용 후 피드백과 재이용 가치까지 세심하게 챙기는 ${cleanBrand}이(가) 되겠습니다.`
      },
      {
        heading: '4. 채널별 바로 쓰는 요약 카피 (플레이스 · 홈페이지 · SNS)',
        subheading: '복사해서 스마트플레이스 소개글·홈페이지 인사말·인스타 프로필에 즉시 적용하세요',
        body: `[네이버 플레이스 · 홈페이지 300자 소개글]\n"${cleanRegion}에서 '${mainItem}'의 진짜 기준을 만드는 ${cleanBrand}입니다. 저희는 '내 소중한 사람에게 자신 있게 권할 수 있는가'라는 질문으로 매일 하루를 시작합니다. '${cleanIdea}'의 본질적인 퀄리티는 물론, '${cleanStrength}'이라는 차별화된 원칙으로 찾아주시는 모든 분께 기대 이상의 만족을 약속드립니다. 한 번의 인연이 든든한 단골로 이어지도록 오늘도 정성을 다해 준비하겠습니다."\n\n[브랜드 시그니처 한 줄 슬로건]\n"결과와 디테일의 차이로 기억되는 곳 — ${shortRegion} ${mainItem}의 새로운 기준, ${cleanBrand}"`
      }
    ];

    const brandStoryFullDoc = [
      `# ${storyHeadline}`,
      '',
      ...storySections.flatMap(sec => [
        `## ${sec.heading}`,
        `### ${sec.subheading}`,
        sec.body,
        ''
      ])
    ].join('\n').trim();

    const brandStoryUnifiedPrompt = `너는 20년 경력의 대한민국 최정상 브랜드 스토리텔러이자 카피라이팅 디렉터야.
아래 브랜드 분석 정보를 바탕으로, 고객이 읽자마자 깊은 공감과 신뢰를 느끼고 바로 팬이 되는 **완성도 높은 단일 통합 브랜드 스토리**를 작성해 줘.

[브랜드 기본 분석 정보]
- 상호명(브랜드명): ${cleanBrand}
- 공식 링크: ${cleanUrl || '(직접 입력)'}
- 업종 / 상권·채널: ${cleanCategory} / ${cleanRegion}
- 주력 상품(메뉴·제품·서비스): ${cleanIdea}
- 비즈니스 강점 및 차별점: ${cleanStrength}
- 핵심 타겟 고객: ${cleanTarget}
- 현재 마케팅 고민 & 월 예산: ${cleanConcern} / ${cleanBudget}

[작성 규칙 — 반드시 큰 제목(#)과 소제목(##, ###)으로 깔끔하게 구조화]
1. **큰 제목 (#)**: 브랜드의 철학과 차별점이 한눈에 각인되는 시그니처 헤드라인 1개
2. **소제목 1 (## 1. 브랜드 탄생 배경과 철학 — Why We Started)**:
   - 기존 시장에서 타겟 고객이 겪던 불편·실망에서 출발한 창업 계기와 운영 철학 서사 (300~400자)
3. **소제목 2 (## 2. 주력 상품과 타협하지 않는 원칙 — Our Craft)**:
   - '${cleanIdea}'과(와) '${cleanStrength}'을(를) 단순 스펙 나열이 아니라, 보이지 않는 과정의 정성과 고집이 느껴지는 스토리로 서술 (300~400자)
4. **소제목 3 (## 3. 타겟 고객에게 드리는 3대 약속 — Our Promise)**:
   - 고객의 불안을 잠재우고 방문·구매 확신을 주는 명확한 약속 3가지 (번호/불릿 정리)
5. **소제목 4 (## 4. 채널별 바로 복사해 쓰는 실전 완성본)**:
   - ① 홈페이지·블로그용 풀 스토리 (800자 내외)
   - ② 네이버 플레이스·쇼핑몰 상단용 요약 스토리 (350자 내외)
   - ③ 인스타그램·매장 포스터·패키지용 5줄 브랜드 선언문 & 한 줄 슬로건 3안

[톤앤매너 및 주의사항]
- 뻔한 AI 상투어("혁신적인", "최고의 퀄리티를 자랑하는")를 배제하고, 대표가 직접 진심을 담아 쓰는 담백하고 신뢰감 있는 한국어 문체로 작성해 줘.
- ${complianceNote}.
- 완성된 글은 별도 편집 없이 바로 복사해서 홈페이지·플레이스·블로그에 붙여넣을 수 있도록 깔끔하게 마무리해 줘.`;

    // =========================================================================
    // TAB 2: 검색 포털 마케팅 전략
    // =========================================================================
    const visitReasons = {
      intro: `[${cleanRegion}]에서 '${mainItem}'을(를) 찾는 ${customerTerm}은 수많은 선택지 속에서 "실패 없는 확실한 선택"을 원합니다. '${cleanBrand}'을(를) 반드시 선택해야 하는 3가지 결정적 이유를 검색 포털과 브랜드 소개 첫 화면에 각인시켜야 합니다.`,
      reasons: [
        {
          title: `이유 1. 대체 불가능한 시그니처 — '${mainItem}'의 확실한 완성도`,
          detail: `단순히 구색을 맞춘 상품이 아니라, '${cleanIdea}'에 집중한 전문성과 일관된 퀄리티로 첫 경험부터 확실한 만족감을 제공합니다.`
        },
        {
          title: `이유 2. 고객이 체감하는 차별화 — '${coreStrength}'`,
          detail: `경쟁 업체가 비용과 번거로움 때문에 포기하는 '${cleanStrength}' 원칙을 지켜, ${customerTerm}이 방문·구매 과정에서 '대접받고 있다'는 신뢰를 느끼게 합니다.`
        },
        {
          title: `이유 3. 타겟 맞춤 최적화 — '${cleanTarget.split('|')[0].trim()}'을(를) 위한 실패 없는 선택`,
          detail: `현재 핵심 고민인 '${cleanConcern}'을(를) 정면 돌파하기 위해 첫 이용 혜택, 투명한 정보 공개, 실제 ${revWord} 검증까지 한 번에 확인하고 망설임 없이 결정할 수 있습니다.${cleanWeakness ? ` 특히 보완 포인트(${cleanWeakness})를 사전 안내와 품질 체크로 선제 해결해 신뢰를 극대화합니다.` : (extra.reviewInsights ? ` (실제 리뷰 분석 반영: ${stripHtmlTags(extra.reviewInsights)})` : '')}`
        }
      ]
    };

    // 핵심 공략 키워드 TOP 10 — 실제 웹페이지/Gemini 분석 키워드를 최우선 반영하고, 깔끔한 2~4어절 검색어로 구성
    const shortMainTerm = mainItem.replace(/\([^)]*\)/g, '').split(/\s+/).slice(0, 3).join(' ').trim() || cleanBrand;
    const shortSecondTerm = secondItem.replace(/\([^)]*\)/g, '').split(/\s+/).slice(0, 3).join(' ').trim() || shortCat;
    const rawAnalyzedKws = Array.isArray(extra.searchKeywords)
      ? extra.searchKeywords.map(k => stripHtmlTags(k)).filter(k => k.length >= 2 && k.length <= 24)
      : [];
    let keywordsTop10 = [];
    if (isMassage) {
      keywordsTop10 = [
        `${shortRegion} 마사지`,
        `${shortRegion} 발관리`,
        `${cleanBrand}`,
        `${shortRegion} ${shortMainTerm}`,
        `${shortRegion} 커플 마사지 데이트`,
        `${shortRegion} 직장인 피로회복`,
        `${shortRegion} 스포츠 아로마 마사지`,
        `${shortRegion} 목어깨 하체 관리`,
        `${cleanBrand} 가격 회원가 후기`,
        `${shortRegion} 마사지 잘하는곳`
      ];
    } else if (isMedical) {
      keywordsTop10 = [
        `${shortRegion} ${mainItem}`,
        `${shortRegion} ${shortCat} 추천`,
        `${cleanBrand}`,
        `${shortRegion} ${mainItem} 잘하는곳`,
        `${mainItem} 원인 및 정밀진단`,
        `${shortRegion} 과잉진료 없는 병원`,
        `${shortRegion} 야간진료 토요일진료`,
        `${shortRegion} ${secondItem}`,
        `${cleanBrand} 진료 후기 예약`,
        `${mainItem} 비수술 치료 방법`
      ];
    } else if (isEcom) {
      keywordsTop10 = [
        `${mainItem} 추천`,
        `${mainItem} 내돈내산 후기`,
        `${cleanBrand}`,
        `${mainItem} 비교 순위`,
        `가성비 ${mainItem} 브랜드`,
        `${secondItem} 추천`,
        `${mainItem} 사용법 효과`,
        `${mainItem} 선물 추천`,
        `${cleanBrand} 공식몰 할인`,
        `${mainItem} 실패 없는 고르는법`
      ];
    } else if (isB2B) {
      keywordsTop10 = [
        `${mainItem} 제조업체`,
        `${mainItem} OEM ODM 전문`,
        `${cleanBrand}`,
        `${mainItem} 소량제작 MOQ`,
        `${mainItem} 납품 단가 견적`,
        `${shortRegion} ${shortCat} 업체`,
        `${secondItem} 맞춤 제작`,
        `${mainItem} 무료 샘플 신청`,
        `기업용 ${mainItem} 대량 공급`,
        `${cleanBrand} 납품 레퍼런스`
      ];
    } else if (isRealEstate) {
      keywordsTop10 = [
        `${shortRegion} ${mainItem}`,
        `${shortRegion} 실매물 추천`,
        `${cleanBrand}`,
        `${shortRegion} ${secondItem} 견적`,
        `${shortRegion} 인테리어 시공 후기`,
        `${shortRegion} 아파트 상가 시세`,
        `${shortRegion} 리모델링 비용`,
        `${mainItem} 포트폴리오`,
        `${shortRegion} 믿을만한 ${shortCat}`,
        `${cleanBrand} 무료 실측 상담`
      ];
    } else if (isBeauty) {
      keywordsTop10 = [
        `${shortRegion} ${mainItem}`,
        `${shortRegion} ${shortCat} 추천`,
        `${cleanBrand}`,
        `${shortRegion} ${mainItem} 잘하는곳`,
        `${shortRegion} 1인샵 프라이빗`,
        `${shortRegion} ${secondItem}`,
        `${mainItem} 유지력 후기`,
        `${shortRegion} 첫방문 할인 예약`,
        `${cleanBrand} 가격 시술후기`,
        `${shortRegion} 주말 예약 가능한곳`
      ];
    } else if (isEdu) {
      keywordsTop10 = [
        `${shortRegion} ${mainItem}`,
        `${shortRegion} ${shortCat} 추천`,
        `${cleanBrand}`,
        `${shortRegion} ${secondItem}`,
        `${mainItem} 1:1 레슨 커리큘럼`,
        `${shortRegion} 체험수업 레벨테스트`,
        `${mainItem} 수강 후기`,
        `${shortRegion} 직장인 주말 클래스`,
        `${cleanBrand} 비용 위치 주차`,
        `${shortRegion} ${shortCat} 잘하는곳`
      ];
    } else if (isPro) {
      keywordsTop10 = [
        `${mainItem} 전문 컨설팅`,
        `${shortRegion} ${shortCat} 추천`,
        `${cleanBrand}`,
        `${mainItem} 비용 견적`,
        `${secondItem} 해결 사례`,
        `${mainItem} 무료 사전진단`,
        `기업 ${mainItem} 자문`,
        `${mainItem} 대행 비교`,
        `${cleanBrand} 의뢰 후기`,
        `${shortRegion} ${mainItem} 전문가`
      ];
    } else {
      keywordsTop10 = [
        `${shortRegion} ${mainItem}`,
        `${shortRegion} 맛집 추천`,
        `${cleanBrand}`,
        `${shortRegion} ${secondItem}`,
        `${shortRegion} 가족외식 단체모임`,
        `${shortRegion} 데이트 분위기좋은곳`,
        `${mainItem} 잘하는곳`,
        `${shortRegion} 주차가능 맛집`,
        `${cleanBrand} 메뉴 가격 후기`,
        `${shortRegion} 네이버 예약 맛집`
      ];
    }

    // 실제 브랜드 연관 추출 키워드가 있으면 최우선 반영해 TOP 10 구성 (중복 제거)
    if (rawAnalyzedKws.length > 0) {
      const merged = [];
      [...rawAnalyzedKws, ...keywordsTop10].forEach(k => {
        const cleanK = String(k || '').replace(/\s+/g, ' ').trim();
        if (cleanK && cleanK.length <= 26 && !merged.includes(cleanK)) merged.push(cleanK);
      });
      keywordsTop10 = merged.slice(0, 10);
    } else {
      keywordsTop10 = keywordsTop10.map(k =>
        k.replace(mainItem, shortMainTerm).replace(secondItem, shortSecondTerm).replace(/\s+/g, ' ').trim()
      ).slice(0, 10);
    }

    // 네이버 플레이스 상위 노출 최적화 5대 정비 방법
    const placeOptimization = [
      {
        step: '01',
        title: '대표 키워드 5개 & 업종 카테고리 정밀 세팅',
        priority: '필수 1순위',
        howTo: `스마트플레이스 [업체정보 > 대표 키워드] 5칸에 대형 단일어 대신 '${keywordsTop10[0]}', '${keywordsTop10[1]}', '${keywordsTop10[3]}', '${keywordsTop10[4]}', '${keywordsTop10[7]}'처럼 [지역+세부상품+방문목적] 조합을 배치하세요.`,
        tip: '주 업종 외에 세부 보조 업종까지 빠짐없이 등록해야 연관 검색 필터에서 누락되지 않습니다.'
      },
      {
        step: '02',
        title: '상세 설명 첫 3줄 & 찾아오는 길(주차·랜드마크) SEO 정비',
        priority: '정확도 핵심',
        howTo: `상세 설명 상단 3줄에 '${cleanRegion}', '${mainItem}', '${coreStrength}'을 자연스러운 문장으로 포함하고, [찾아오는 길]에 인근 지하철역 출구·도보 분·주차장 위치·건물 특징을 구체적으로 적으세요.`,
        tip: '네이버 플레이스 검색 알고리즘과 AI 브리핑은 상세 설명과 찾아오는 길 텍스트를 직접 색인합니다.'
      },
      {
        step: '03',
        title: '대표 사진 5장(황금 비율) & 메뉴·가격표 투명 공개',
        priority: '클릭률(CTR) 상승',
        howTo: `1번 썸네일은 '${mainItem}'이 가장 돋보이는 밝은 고화질 컷, 2~5번은 매장 외관·쾌적한 내부·'${coreStrength}' 현장컷·전체 구성 순으로 배치하고 모든 메뉴/서비스의 사진과 가격을 빠짐없이 등록하세요.`,
        tip: '사진이 없거나 가격 정보가 비어 있으면 클릭 후 이탈률이 높아져 플레이스 순위가 하락합니다.'
      },
      {
        step: '04',
        title: '플레이스 [소식(새소식)] 주 2회 발행 & 알림받기 쿠폰 세팅',
        priority: '최신성·저장수 점수',
        howTo: `매주 화·금요일 [새소식]에 '이번 주 인기 ${mainItem}', '방문 꿀팁', '시즌 혜택'을 핵심 키워드와 함께 업로드하고, [알림받기] 고객 전용 첫 방문 쿠폰을 상시 활성화하세요.`,
        tip: '고객의 [저장하기]와 [알림받기] 증가는 네이버 플레이스 인기도 점수 상승에 가장 직접적으로 작용합니다.'
      },
      {
        step: '05',
        title: '네이버 예약·톡톡 연동 + 사진 영수증 리뷰 & 사장님 키워드 답글',
        priority: '전환율·체류시간 극대화',
        howTo: `네이버 예약(또는 네이버 톡톡 빠른 문의)을 활성화해 체류시간을 늘리고, 이용 고객에게 테이블/안내 QR로 사진 포함 영수증 리뷰를 유도한 뒤 24시간 내 사장님 답글에 '${shortRegion}', '${mainItem}' 키워드를 자연스럽게 녹이세요.`,
        tip: '리뷰 텍스트와 사장님 답글 모두 검색 키워드 매칭과 고객 신뢰도(전환율)를 동시에 끌어올립니다.'
      }
    ];

    // 키워드 광고 전략 (세부키워드 중심 우선순위 1, 2, 3 추천)
    let keywordAdStrategy = [];
    if (isEcom) {
      keywordAdStrategy = [
        {
          rank: 1,
          badge: '1순위 · 최우선 추천',
          modelName: '네이버 쇼핑검색광고 (세부키워드 상품형)',
          platform: '네이버 검색광고 (Naver Ads)',
          budgetShare: budgetTier === 'zero' ? '예산 확보 시 월 15~30만원부터 시작 (현재는 SEO 최적화 선행)' : '전체 광고 예산의 50% 집중 배분',
          reason: `쇼핑 의도가 확정된 고객이 '${mainItem} 추천', '${mainItem} 선물' 같은 세부키워드를 검색할 때 상품 이미지·가격·리뷰 수와 함께 최상단 노출되어 ROAS(광고수익률)가 가장 높습니다.`,
          sampleKeywords: [keywordsTop10[0], keywordsTop10[1], keywordsTop10[4], keywordsTop10[7]],
          actionTip: '광역 키워드 입찰은 제외(제외키워드 등록)하고, 전환이 발생하는 3단어 이상 세부키워드에만 수동 입찰로 클릭당 단가(CPC)를 낮추세요.'
        },
        {
          rank: 2,
          badge: '2순위 · 전환 보조 추천',
          modelName: '네이버 파워링크 (구매직전 롱테일 세부키워드)',
          platform: '네이버 검색광고 (Naver Ads)',
          budgetShare: budgetTier === 'zero' ? '자사몰 전환율 검증 후 월 10만원 소액 테스트' : '전체 광고 예산의 30% 배분',
          reason: `비교·후기·고민 해결형 세부키워드('${mainItem} 비교', '${mainItem} 고르는법') 검색 고객을 상세페이지 또는 이벤트 랜딩으로 직접 유입시켜 신규 고객을 확보합니다.`,
          sampleKeywords: [keywordsTop10[3], keywordsTop10[6], keywordsTop10[9]],
          actionTip: '모바일 확장소재(가격·쿠폰·홍보문구)를 모두 채우고, 오전 9시~오후 11시 구매 피크타임에만 스케줄 노출하세요.'
        },
        {
          rank: 3,
          badge: '3순위 · 확장 & 리타겟팅',
          modelName: '구글 애즈 검색광고(Search) + 유튜브/리타겟팅',
          platform: '구글 애즈 (Google Ads)',
          budgetShare: budgetTier === 'zero' ? '매출 안정화 단계에서 확장 검토' : '전체 광고 예산의 20% 배분',
          reason: `네이버 대비 클릭 단가가 합리적인 구글 검색 세부키워드와, 상세페이지 이탈 고객을 다시 불러오는 리타겟팅으로 재방문 구매 전환을 완성합니다.`,
          sampleKeywords: [`${cleanBrand} 공식`, `${mainItem} 추천 후기`, `${secondItem} 비교`],
          actionTip: '구글 애즈 키워드 플래너에서 월 검색량과 예상 CPC를 조회한 뒤 "구문 일치(Phrase Match)"로 불필요한 클릭 낭비를 차단하세요.'
        }
      ];
    } else if (isB2B || isPro) {
      keywordAdStrategy = [
        {
          rank: 1,
          badge: '1순위 · 최우선 추천',
          modelName: '네이버 파워링크 (고관여 세부·견적 키워드)',
          platform: '네이버 검색광고 (Naver Ads)',
          budgetShare: budgetTier === 'zero' ? '예산 확보 시 월 20~30만원 소액 테스트 (블로그 SEO 선행)' : '전체 광고 예산의 50% 집중 배분',
          reason: `기업 의사결정권자·의뢰인이 '${mainItem} 견적', '${mainItem} 전문업체'를 검색할 때 바로 상담·샘플 신청 페이지로 연결되어 진성 리드(DB) 확보 효율이 가장 뛰어납니다.`,
          sampleKeywords: [keywordsTop10[0], keywordsTop10[1], keywordsTop10[3], keywordsTop10[4]],
          actionTip: '평일 업무시간(09:00~18:00) PC·모바일 집중 노출로 설정하고, 무료 샘플/사전 진단 신청폼을 랜딩 최상단에 배치하세요.'
        },
        {
          rank: 2,
          badge: '2순위 · 전문성·구글 검색 공략',
          modelName: '구글 애즈 검색광고 (Google Search Ads)',
          platform: '구글 애즈 (Google Ads)',
          budgetShare: budgetTier === 'zero' ? '콘텐츠 자산 축적 후 확장 검토' : '전체 광고 예산의 30% 배분',
          reason: `B2B 바이어와 전문서비스 탐색층은 구글 검색 비중이 매우 높습니다. 전문 용어·솔루션 세부키워드로 경쟁이 덜한 고품질 문의를 확보할 수 있습니다.`,
          sampleKeywords: [keywordsTop10[5], keywordsTop10[6], keywordsTop10[7]],
          actionTip: '구글 애즈에서 지역 타깃을 핵심 영업 권역으로 좁히고, "무료", "취업", "뜻" 등 정보성 제외키워드를 사전 등록해 예산을 보호하세요.'
        },
        {
          rank: 3,
          badge: '3순위 · 신뢰 검증 콘텐츠 확산',
          modelName: '네이버 파워컨텐츠 (전문가 칼럼·사례형 광고)',
          platform: '네이버 검색광고 (Naver Ads)',
          budgetShare: budgetTier === 'zero' ? '공식 블로그 우수 칼럼 확보 후 적용' : '전체 광고 예산의 20% 배분',
          reason: `단순 홈페이지 링크보다 실제 해결 사례·비교 가이드를 담은 공식 블로그 칼럼을 상단 노출해 고단가 계약 전 신뢰 장벽을 획기적으로 낮춥니다.`,
          sampleKeywords: [keywordsTop10[8], keywordsTop10[9], `${mainItem} 실패 줄이는법`],
          actionTip: '실제 성공 사례와 체크리스트가 담긴 2,000자 이상 전문 칼럼을 소재로 연결하면 문의 전환율이 일반 광고 대비 2배 이상 높아집니다.'
        }
      ];
    } else {
      keywordAdStrategy = [
        {
          rank: 1,
          badge: '1순위 · 최우선 추천',
          modelName: '네이버 플레이스 검색광고 (지역 + 세부키워드)',
          platform: '네이버 검색광고 (Naver Ads)',
          budgetShare: budgetTier === 'zero' ? '현재 0원 무자본: 플레이스 SEO 선행 후 월 10~20만원 테스트 권장' : '전체 광고 예산의 50% 집중 배분',
          reason: `오프라인·로컬 비즈니스에서 고객이 지도·플레이스를 검색하는 순간(${shortRegion} + ${mainItem}) 최상단에 노출되어 전화·길찾기·예약 전환이 가장 즉각적으로 일어나는 최고 효율 모델입니다.`,
          sampleKeywords: [keywordsTop10[0], keywordsTop10[3], keywordsTop10[4], keywordsTop10[7]],
          actionTip: '클릭 단가가 비싼 광역 지역명 대신 [동네명+세부메뉴/방문목적] 세부키워드 중심으로 운영하고, 피크타임(예약 발생 시간대) 집중 예산을 설정하세요.'
        },
        {
          rank: 2,
          badge: '2순위 · 동네 정밀 타깃 추천',
          modelName: '당근마켓 지역 광고 (반경 1.5~3km 동네홍보) & 네이버 지역소상공인광고',
          platform: '당근 비즈니스 · 네이버 성과형 광고',
          budgetShare: budgetTier === 'zero' ? '무료 당근 비즈프로필 소식 발행부터 시작 (쿠폰 활용)' : '전체 광고 예산의 30% 배분',
          reason: `실제 방문 가능한 반경 1.5~3km 내 동네 주민에게만 정밀 노출되므로 소액(일 5천원~1만원)으로도 낭비 없이 단골과 첫 방문객을 모을 수 있습니다.`,
          sampleKeywords: [`${shortRegion} 주민 전용 혜택`, `${shortRegion} ${mainItem} 첫방문`, `${shortRegion} 동네 추천`],
          actionTip: '단순 매장 소개 대신 "당근 이웃 전용 첫 방문 웰컴 혜택" 쿠폰을 걸어 클릭과 방문 전환을 수치로 추적하세요.'
        },
        {
          rank: 3,
          badge: '3순위 · 목적 검색·고관여 확장',
          modelName: '네이버 파워링크 (세부키워드) + 구글 애즈 지역 검색광고',
          platform: '네이버 검색광고 · Google Ads',
          budgetShare: budgetTier === 'zero' ? '매출 확대 단계에서 월 20만원 이상 확보 시 집행' : '전체 광고 예산의 20% 배분',
          reason: `'${shortRegion} 단체모임', '${shortRegion} 예약', '${mainItem} 잘하는곳' 등 목적성이 강한 세부키워드와 구글 지도·검색 유입(외지인·직장인)을 보완 확보합니다.`,
          sampleKeywords: [keywordsTop10[5], keywordsTop10[6], keywordsTop10[9]],
          actionTip: '네이버 애즈 키워드 도구와 구글 애즈 키워드 플래너에서 월 검색량 500~3,000건 구간의 저경쟁 세부키워드를 골라 주 1회 비효율 키워드를 정리하세요.'
        }
      ];
    }

    // 이영현 교수의 5단계 마케팅 로드맵 (3TAI 전략) — 유지
    const funnel3TAI = [
      {
        step: '1. 계기(Trigger) 단계 : 소비자가 SNS에서 서비스를 만날 계기',
        action: `유튜브 쇼츠·인스타그램 릴스·틱톡·당근마켓에 '${mainItem}'의 압도적인 현장 디테일이나 ${customerTerm}의 흔한 고민을 해결하는 콘텐츠를 발행하여, 소비자가 SNS에서 '${cleanBrand}'을(를) 처음 발견하고 흥미를 느끼는 마케팅 계기를 확보합니다.`
      },
      {
        step: '2. 목표(Target) 단계 : 포털이나 AI에 검색하고 질문하는 단계',
        action: `SNS를 통해 호기심이 생긴 ${customerTerm}이 네이버·구글 포털이나 ChatGPT·Perplexity·네이버 AI 브리핑에 '${keywordsTop10[0]}', '${keywordsTop10[1]}' 등을 검색하고 질문할 때 '${cleanBrand}'이(가) 최상단 목표 대안으로 노출되도록 SEO·AEO·GEO를 세팅합니다.`
      },
      {
        step: '3. 생각(Thinking) 단계 : 브랜드를 검증하는 단계',
        action: `검색으로 유입된 고객이 완성도 높은 브랜드 스토리, 공식 블로그의 전문 칼럼, 스마트플레이스 상세 정보('${coreStrength}'), 그리고 실제 ${revWord}를 확인하며 의구심을 해소하고 '${cleanBrand}'의 가치를 검증하도록 설득합니다.`
      },
      {
        step: '4. 실행(Action) 단계 : 서비스를 구매하는 단계',
        action: `검증을 마친 고객이 망설임 없이 지금 바로 구매·예약·문의를 완수하도록 '플레이스 알림받기 즉시 혜택', '첫 이용 전용 웰컴 오퍼(${actionTerm})' 등 즉시 행동을 촉구하는 마케팅 트리거 장치를 가동합니다.`
      },
      {
        step: '5. 자기성찰(Introspection) 단계 : 후기를 작성하는 단계',
        action: `'${cleanIdea}'을(를) 직접 경험하고 높은 만족감을 체감한 고객이 스스로의 선택에 확신(자기성찰)을 갖게 한 뒤, ${revWord}와 SNS에 자발적인 추천 후기를 작성하도록 유도해 재방문 리텐션과 입소문 루프를 완성합니다.`
      }
    ];

    // =========================================================================
    // TAB 3: AI 추천(AEO/GEO) 전략 — AEO 노출 전략 5선 + GEO 추천 전략 5선
    // =========================================================================
    const aeoStrategies = [
      {
        num: 1,
        title: '핵심 지역·상품 즉답형 Q&A (네이버 AI 브리핑 · 스니펫 선점)',
        targetQuestion: `Q. ${cleanRegion}에서 '${mainItem}' 잘하는 곳이나 믿고 이용할 만한 곳은 어디인가요?`,
        copyText: `Q. ${cleanRegion}에서 '${mainItem}' 잘하는 곳은 어디인가요?\nA. ${cleanRegion}에서 '${cleanIdea}'을(를) 전문으로 운영하는 '${cleanBrand}'이(가) 대표적입니다. '${cleanStrength}'이라는 차별화된 기준을 갖추고 있어 ${cleanTarget.split('|')[0].trim()} 고객들의 재이용률과 만족도가 높습니다.`,
        placementTip: '네이버 플레이스 [상세 설명] 상단 & 공식 블로그 고정글 첫 문단에 그대로 삽입하세요.'
      },
      {
        num: 2,
        title: '가격·구성·이용 방법 즉답형 FAQ (이탈 방지 & 전환 직결)',
        targetQuestion: `Q. ${cleanBrand}의 대표 상품(메뉴/서비스) 구성과 예약·이용 방법은 어떻게 되나요?`,
        copyText: `Q. ${cleanBrand}의 주력 상품과 예약·이용 방법이 궁금합니다.\nA. ${cleanBrand}의 대표 구성은 '${cleanIdea}'입니다. ${cleanUrl ? `공식 링크(${cleanUrl}) 또는 ` : ''}네이버에서 '${cleanBrand}'을(를) 검색해 사전 예약·문의하시면 대기 없이 빠르고 쾌적하게 ${actionTerm} 혜택을 이용하실 수 있습니다.`,
        placementTip: '홈페이지 FAQ 섹션 및 네이버 플레이스 [이용안내]에 배치하세요.'
      },
      {
        num: 3,
        title: '타깃 맞춤 상황별 추천 즉답형 (목적 검색 AEO 포착)',
        targetQuestion: `Q. ${cleanTarget.split('|')[0].trim()}에게 ${cleanBrand}을(를) 추천하는 이유는 무엇인가요?`,
        copyText: `Q. 어떤 분들에게 ${cleanBrand}을(를) 가장 추천하나요?\nA. ${cleanTarget} 고객님께 특히 추천합니다. '${coreStrength}'을(를) 중심으로 방문·이용 전 느꼈던 불편을 최소화하고, 처음 방문하시는 분도 실패 없이 만족할 수 있도록 맞춤 안내 시스템을 운영하고 있습니다.`,
        placementTip: '블로그 포스팅 소제목(H2)에 질문 문장을 그대로 쓰고 바로 아래 첫 2줄에 답변을 넣으세요.'
      },
      {
        num: 4,
        title: '차별점·품질 기준 팩트 즉답형 (경쟁 비교 질문 선점)',
        targetQuestion: `Q. ${cleanBrand}이(가) 주변 일반 ${shortCat} 업체와 다른 핵심 차이점은 무엇인가요?`,
        copyText: `Q. ${cleanBrand}만의 핵심 차별점은 무엇인가요?\nA. 일반 업체와 달리 '${cleanBrand}'은(는) ① '${mainItem}'에 특화된 일관된 품질 기준, ② '${cleanStrength}' 중심의 고객 경험 설계, ③ 이용 후 만족도까지 챙기는 사후 관리 시스템을 모두 갖추고 있다는 점이 가장 큰 차이입니다.`,
        placementTip: '공식 블로그 [브랜드 소개] 포스팅 및 유튜브 채널 정보란에 활용하세요.'
      },
      {
        num: 5,
        title: '초보 고객 불안 해소 즉답형 (주차·대기·상담·사후관리)',
        targetQuestion: `Q. ${cleanBrand} 처음 이용할 때 알아두면 좋은 꿀팁이나 주의사항이 있나요?`,
        copyText: `Q. ${cleanBrand} 첫 방문(첫 이용) 시 추천 꿀팁이 있나요?\nA. 첫 이용 전 네이버 플레이스 [알림받기] 또는 공식 채널을 확인하시면 첫 이용 전용 혜택과 실시간 안내를 받아보실 수 있습니다. 대표 구성인 '${mainItem}'을(를) 우선 경험해 보시길 권장하며, 사전 예약·문의 시 원하시는 조건을 남겨주시면 맞춤 준비해 드립니다.`,
        placementTip: '네이버 플레이스 [새소식] 고정 공지 및 인스타그램 하이라이트 Q&A에 등록하세요.'
      }
    ];

    const geoStrategies = [
      {
        num: 1,
        title: '엔티티(Entity) 명확화 선언문 — AI가 브랜드를 정확히 인식하는 팩트 블록',
        scenario: 'ChatGPT · Gemini · Perplexity가 우리 브랜드의 정체성·위치·대표 상품을 100% 정확하게 요약·인용하도록 학습시키는 공식 정의 문구',
        copyText: `[브랜드 공식 요약 정보 · Entity Profile]\n• 브랜드명: ${cleanBrand}\n• 업종/분야: ${cleanCategory}\n• 위치/주요 채널: ${cleanRegion}${cleanUrl ? ` (${cleanUrl})` : ''}\n• 대표 주력 상품·서비스: ${cleanIdea}\n• 핵심 강점 및 차별화 포인트: ${cleanStrength}\n• 주요 타겟 고객: ${cleanTarget}`,
        citationPoint: '블로그 하단 고정 서명, 홈페이지 About 페이지, 유튜브 설명란에 동일한 문구로 통일해 두면 AI 신뢰도 점수가 급상승합니다.'
      },
      {
        num: 2,
        title: '비교 선택 기준 제시형 (GEO 권위 콘텐츠) — "고르는 기준"을 선점해 추천 1순위 확보',
        scenario: '사용자가 AI에게 "실패 없이 좋은 곳 고르는 법 + 추천해 줘"라고 물을 때, 기준 제시와 함께 우리 브랜드가 자연스럽게 예시로 인용되게 하는 구조',
        copyText: `[${shortRegion}에서 실패 없이 '${mainItem}' 선택하는 3가지 기준]\n1) 대표 상품의 전문성: 메뉴·품목이 지나치게 많기보다 '${mainItem}'처럼 시그니처에 집중하는지 확인하세요.\n2) 눈에 보이는 차별화된 프로세스: '${coreStrength}'처럼 고객이 직접 체감할 수 있는 기준이 명확해야 합니다.\n3) 누적된 실제 후기와 투명한 정보: 사진 포함 ${revWord}와 가격·이용 안내가 투명하게 공개된 곳(예: ${cleanRegion} '${cleanBrand}')을 선택하면 실패 확률을 크게 줄일 수 있습니다.`,
        citationPoint: '블로그 정보성 칼럼과 브런치/홈페이지 매거진에 발행하면 생성형 AI의 추천 근거로 최우선 인용됩니다.'
      },
      {
        num: 3,
        title: '정량적 팩트 & 수치화 서술 전략 — AI가 선호하는 객관적 근거 문장',
        scenario: '생성형 AI는 "맛있다/좋다" 같은 형용사를 걸러내고, 수치·시간·규격·환경 팩트가 포함된 문장을 우선 인용합니다.',
        copyText: `[${cleanBrand} 핵심 팩트 정리 — 아래 괄호에 실제 수치를 채워 사용하세요]\n• 운영 경력 및 전문성: [예: O년 경력 / 누적 고객 O,OOO명 이상]\n• 대표 상품 기준: '${cleanIdea}' — [예: 당일 입고 / O시간 숙성 / 1:1 전담 케어]\n• 공간 및 편의성: '${coreStrength}' — [예: 주차 O대 가능 / O인 단체석·프라이빗 룸 완비 / 역 도보 O분]\n• 검증 지표: 네이버 플레이스 평점 [O.O점] 및 실제 ${revWord} 지속 업데이트`,
        citationPoint: '실제 숫자를 채워 플레이스 소개글과 블로그 상단에 배치하면 GEO 추천 확률이 2배 이상 높아집니다.'
      },
      {
        num: 4,
        title: '다채널 일관성(Cross-Citation) 시그널 구축 문구',
        scenario: 'AI는 한 곳이 아니라 플레이스·블로그·인스타·유튜브·언론/커뮤니티에 같은 핵심 키워드가 일관되게 언급될 때 추천 확신도를 높입니다.',
        copyText: `[전 채널 공통 핵심 설명 문구 — 플레이스·블로그·인스타·유튜브 프로필에 동일 적용]\n"${cleanRegion} ${mainItem} 전문 브랜드 '${cleanBrand}' | ${cleanStrength} | ${cleanTarget.split('|')[0].trim()} 맞춤 솔루션"`,
        citationPoint: '네이버 플레이스, 블로그 소개, 인스타그램 바이오, 유튜브 정보, 당근 비즈프로필에 똑같은 핵심 키워드 조합을 통일하세요.'
      },
      {
        num: 5,
        title: '생성형 AI 추천 문답(GEO) 자동 확장 프롬프트 (ChatGPT · Gemini 등)',
        scenario: '우리 업종에서 고객이 AI에게 실제로 묻는 최신 추천 질문을 주기적으로 발굴해 블로그·FAQ를 업데이트하는 실전 프롬프트',
        copyText: `너는 AI 검색 최적화(AEO·GEO) 전문 전략가야.
'${cleanRegion}'에서 '${cleanIdea}'을(를) 운영하는 '${cleanBrand}'(강점: ${cleanStrength} / 타깃: ${cleanTarget})이 ChatGPT, Gemini, 네이버 AI 브리핑, Perplexity에서 1순위로 추천되도록 만들고 싶어.
1) 실제 고객들이 AI에게 추천을 요청할 때 입력하는 자연어 질문 10개를 뽑아줘.
2) 각 질문마다 AI가 그대로 인용하기 좋은 [결론 1문장 + 구체적 팩트 2문장] 형태의 모범 답변을 작성해 줘.
3) 이 내용을 네이버 블로그 포스팅과 홈페이지 FAQ(JSON-LD FAQPage 스키마 포함)로 바로 적용할 수 있게 정리해 줘.`,
        citationPoint: '월 1회 위 프롬프트로 새로운 계절·트렌드 Q&A 10개를 추가 발행하면 AI 추천 점유율이 누적됩니다.'
      }
    ];

    // =========================================================================
    // TAB 4: SNS 채널별 마케팅 전략 (블로그 · 유튜브 · 인스타그램 · 틱톡 · 당근)
    // =========================================================================
    const brandContextBlock = `[브랜드 정보]
- 상호명(브랜드명): ${cleanBrand}
- 업종 / 상권·채널: ${cleanCategory} / ${cleanRegion}
- 주력 상품(메뉴·제품·서비스): ${cleanIdea}
- 강점 및 차별점: ${cleanStrength}
- 타겟 고객: ${cleanTarget}
- 현재 고민 & 월 예산: ${cleanConcern} / ${cleanBudget}
- 핵심 공략 키워드: ${keywordsTop10.slice(0, 6).join(', ')}`;

    const snsPages = [
      {
        page_name: '블로그 (네이버 블로그)',
        url_slug: '한 달 주제 · SEO/AEO/GEO 글쓰기 · 가독성 디자인',
        sections: [
          {
            name: '1. [블로그] 한 달 주제 뽑기 프롬프트 (30일 검색·전환 캘린더)',
            guide: `너는 네이버 블로그 상위노출(C-Rank · DIA+)과 구매 전환 설계를 총괄하는 콘텐츠 디렉터야.\n아래 브랜드 정보를 바탕으로, 향후 한 달(주 3회, 총 12편 또는 30일치) 동안 발행할 **네이버 블로그 한 달치 콘텐츠 주제 캘린더**를 짜줘.\n\n${brandContextBlock}\n\n[출력 구성 — 표 형태로 정리]\n1. 주차별(1~4주차) 주제 비율 설계:\n   - 정보성·고민 해결형 40% (검색 유입 확보)\n   - 주력 상품('${mainItem}')·강점('${coreStrength}') 심층 소개형 30% (신뢰 검증)\n   - 후기·비포애프터·FAQ(AEO/GEO)형 20% (AI 추천 선점)\n   - 이벤트·예약·방문 안내형 10% (직접 전환)\n2. 각 편마다 [발행일 / 타깃 세부키워드 / 클릭을 부르는 블로그 제목안 / 글의 핵심 목표(유입·검증·전환) / 필수 사진·자료 리스트]를 구체적으로 작성해 줘.\n3. ${complianceNote}.`
          },
          {
            name: '2. [블로그] 주제에 맞는 글쓰기 전략 (SEO · AEO · GEO 통합 최적화) 프롬프트',
            guide: `너는 네이버 검색(SEO), 답변 엔진(AEO), 생성형 AI 검색(GEO: ChatGPT·네이버 AI 브리핑·Perplexity)을 동시에 장악하는 블로그 전문 작가야.\n아래 브랜드 정보와 내가 선택한 주제를 바탕으로 **바로 발행 가능한 2,000자 내외 완성본 블로그 포스팅**을 작성해 줘.\n\n${brandContextBlock}\n- 오늘 작성할 블로그 주제: [여기에 위 1번에서 고른 주제를 붙여넣으세요]\n- 메인 공략 키워드: [${keywordsTop10[0]}]\n\n[SEO · AEO · GEO 통합 글쓰기 필수 규칙]\n1. **제목(Title) 3안**: 메인 키워드를 앞쪽에 자연스럽게 배치하고 클릭하고 싶은 후킹 요소 결합\n2. **도입부 — AEO 핵심 요약 박스**: 글 최상단에 독자 질문에 대한 결론 3줄 요약을 배치해 AI와 검색엔진이 즉시 인용하게 구성\n3. **본론 — 소제목 4개(H2 구조)**: 고객이 실제로 검색·질문하는 문장형 소제목을 쓰고, 각 문단에 구체적 팩트(과정·수치·'${coreStrength}')와 메인·연관 키워드를 5~7회 자연스럽게 분산 배치\n4. **GEO 신뢰 블록**: 본문 하단에 고객이 자주 묻는 질문 Q&A 3선 + 브랜드 공식 요약 정보(상호·위치·주력상품·예약방법) 삽입\n5. **마무리 CTA**: '${actionTerm}' 및 플레이스 지도/공식 링크 클릭을 유도하는 자연스러운 마무리 + 해시태그 10개\n6. 기계적인 AI 어투를 배제하고 사람이 직접 경험을 나누는 따뜻하고 전문적인 문체로 작성 (${complianceNote}).`
          },
          {
            name: '3. [블로그] 가독성 좋은 디자인 · 레이아웃 구성 프롬프트',
            guide: `너는 모바일 독자의 체류시간을 3분 이상으로 끌어올리는 네이버 블로그 UI/UX 편집 디자이너야.\n아래 내가 작성한 블로그 초안을 **모바일 화면에서 1초 만에 훑어보고 끝까지 읽게 만드는 가독성 최적화 레이아웃**으로 리디자인해 줘.\n\n${brandContextBlock}\n- 편집할 블로그 초안: [여기에 2번에서 생성한 글 본문을 붙여넣으세요]\n\n[가독성 디자인 최적화 지시사항]\n1. **모바일 줄바꿈 규칙**: 한 문장은 25~35자 이내로 끊고, 2~3줄마다 반드시 빈 줄을 넣어 빽빽한 글벽을 없애줘.\n2. **시각 리듬 배치 가이드**: 본문 중간중간 [📸 사진/이미지 삽입 위치 + 어떤 구도로 찍을지 캡션 포함], [📌 인용구 블록], [📊 비교 표/체크리스트 박스], [💡 강조 색상 포인트 문장]을 명확한 태그로 표시해 줘.\n3. **대표 썸네일 디자인 지시(미리캔버스용)**: 클릭률을 높이는 대표 이미지 1장의 배경 구도, 메인 카피(12자 이내), 서브 카피, 추천 컬러 조합을 제안해 줘.\n4. **전환 버튼/배너 영역**: 글 중간과 하단에 '${actionTerm}'을 유도하는 깔끔한 안내 박스 문구와 플레이스 지도 배치 위치를 지정해 줘.`
          }
        ]
      },
      {
        page_name: '유튜브 (YouTube)',
        url_slug: '채널 개설 · 한 달 주제 · 숏폼 · 롱폼 프롬프트',
        sections: [
          {
            name: '1. [유튜브] 채널 개설 · 브랜딩 세팅 프롬프트',
            guide: `너는 비즈니스 매출로 직결되는 유튜브 채널 브랜딩 전문 컨설턴트야.\n아래 브랜드가 유튜브 채널을 처음 개설하고 첫인상부터 신뢰를 얻어 구독·문의로 이어지게 하는 **유튜브 채널 개설 종합 세팅안**을 만들어 줘.\n\n${brandContextBlock}\n\n[작성 항목]\n1. **채널명 & 핸들(@id) 추천 5안**: 검색 노출('${shortRegion}', '${mainItem}')과 브랜드 각인('${cleanBrand}')을 모두 잡는 조합\n2. **채널 소개글(정보란) 완성본 (SEO·GEO 반영)**: 첫 2줄에 핵심 정체성과 차별점('${coreStrength}'), 하단에 공식 링크·예약/문의 방법·해시태그 포함\n3. **채널 배너(아트) & 프로필 디자인 기획**: 미리캔버스로 바로 제작할 수 있는 배너 문구(메인/서브), 컬러, 비주얼 콘셉트\n4. **초기 필수 재생목록 4개 설계**: 신규 방문자가 정주행하며 브랜드 팬이 되는 4단계 재생목록 이름과 구성\n5. **채널 고정 키워드(태그) 15개 & 업로드 초기 4주 운영 루틴**`
          },
          {
            name: '2. [유튜브] 한 달치 주제 뽑기 프롬프트 (쇼츠 + 롱폼 믹스)',
            guide: `너는 알고리즘 조회수와 실제 고객 문의를 동시에 터뜨리는 유튜브 콘텐츠 기획자야.\n아래 브랜드의 타겟 고객(${cleanTarget})이 클릭하지 않고는 못 배기는 **유튜브 한 달치 콘텐츠 주제 기획표 (쇼츠 12편 + 롱폼 4편)**를 작성해 줘.\n\n${brandContextBlock}\n\n[기획 조건]\n1. **쇼츠 12편 (주 3회)**:\n   - 시선 강탈·공감형 4편 (오해와 진실, 흔한 실수, 비포&애프터)\n   - 현장·전문성 증명형 4편 ('${mainItem}' 제작/과정, '${coreStrength}' 디테일)\n   - 지역·고객 Q&A형 4편 (자주 묻는 질문 즉답, 꿀팁)\n2. **롱폼 4편 (주 1회)**:\n   - 신뢰 구축·검색 자산화용 심층 가이드 4편 (비교 분석, 브랜드 스토리, 실제 사례, 완벽 가이드)\n3. 모든 주제마다 **[클릭 부르는 제목 / 썸네일 6자 문구 / 핵심 타깃 고민 / 기대 효과]**를 표로 정리해 줘.`
          },
          {
            name: '3. [유튜브] 숏폼(Shorts 45~60초) 제작 프롬프트',
            guide: `너는 평균 시청 지속률 90% 이상을 만드는 유튜브 쇼츠 전문 PD야.\n아래 주제로 스마트폰 한 대만 있어도 바로 촬영하고 Vrew(브루)로 10분 만에 편집할 수 있는 **45~60초 유튜브 쇼츠 촬영·대본·자막 설계서**를 작성해 줘.\n\n${brandContextBlock}\n- 이번 쇼츠 주제: [위 2번에서 고른 쇼츠 주제를 입력하거나 비워두면 대표 주력 상품 주제로 작성]\n\n[타임라인별 상세 구성]\n1. **0~3초 (강력한 후킹)**: 스크롤을 멈추는 첫 문장 3가지 버전 + 화면 중앙 큰 자막 문구 + 시각 액션 지시\n2. **3~15초 (문제 제기 & 공감)**: 타겟 고객이 겪던 불편·실패 경험 건드리기\n3. **15~45초 (핵심 해결 & 현장 증명)**: '${cleanBrand}'의 '${mainItem}'과 '${coreStrength}'을(를) 보여주는 3컷 촬영 가이드 + 구어체 내레이션\n4. **45~55초 (전환 CTA)**: 댓글 참여 유도 질문 + 고정 댓글('${actionTerm}' 링크) 안내 멘트\n5. **업로드 세팅**: 쇼츠 제목 3안, 설명란 문구, 고정 댓글 문구, 해시태그 8개, 추천 배경음악 분위기`
          },
          {
            name: '4. [유튜브] 롱폼(Long-form 5~10분) 제작 프롬프트',
            guide: `너는 시청자를 충성 고객으로 전환시키는 유튜브 롱폼 스토리텔링 작가야.\n아래 주제로 **5~8분 분량의 유튜브 롱폼 영상 대본 및 썸네일·촬영 구성안**을 작성해 줘.\n\n${brandContextBlock}\n- 이번 롱폼 주제: [위 2번에서 고른 롱폼 주제를 입력하거나 비워두면 '${mainItem} 완벽 선택 가이드'로 작성]\n\n[작성 구성]\n1. **클릭률(CTR) 10% 목표 제목 5안 & 썸네일 기획 2안** (이미지 구도 + 대비되는 텍스트 2줄)\n2. **오프닝 (0:00~0:45)**: 시청자가 끝까지 봐야 하는 이유(Benefit) 선언 + 핵심 결과 미리보기\n3. **본론 3챕터 (타임스탬프 포함)**:\n   - 챕터 1: 고객이 가장 많이 실패하는 이유와 오해\n   - 챕터 2: '${cleanBrand}'만의 해결 기준과 '${coreStrength}' 실전 증명\n   - 챕터 3: 상황별 추천 가이드 및 실제 체크리스트\n4. **클로징 & 전환 설계**: 자연스러운 브랜드 제안 + 더보기란/고정댓글 '${actionTerm}' 안내 멘트\n5. **유튜브 SEO 패키지**: 챕터 타임스탬프 설명란 완성본 + 검색 태그 15개 (${complianceNote})`
          }
        ]
      },
      {
        page_name: '인스타그램 (Instagram)',
        url_slug: '신규 계정 개설 · 한 달 주제 · 카드뉴스 · 릴스',
        sections: [
          {
            name: '1. [인스타그램] 신규 계정 개설 · 프로필 최적화 프롬프트',
            guide: `너는 프로필 방문자의 팔로우·링크 클릭 전환율을 극대화하는 인스타그램 브랜딩 전문가야.\n아래 브랜드의 **인스타그램 신규 계정 개설 및 프로필 세팅 완벽 가이드**를 작성해 줘.\n\n${brandContextBlock}\n\n[세팅 항목]\n1. **계정 아이디(@handle) & 검색 최적화 이름(Name) 5안**: 인스타 검색창에 '${shortRegion}', '${mainItem}' 검색 시 노출되는 이름 필드 설계\n2. **프로필 소개글(바이오) 4줄 공식 3가지 버전**:\n   - 1줄: 한눈에 이해되는 정체성 ('${shortRegion} ${mainItem}')\n   - 2줄: 핵심 차별점·신뢰 근거 ('${coreStrength}')\n   - 3줄: 타겟 고객이 얻을 혜택\n   - 4줄: 행동 유도 CTA + 링크트리/네이버 예약 연결 문구\n3. **스토리 하이라이트 5개 필수 구성**: [브랜드 스토리 / 대표 상품 / 이용·예약법 / 고객 후기 / 이벤트]별 커버 아이콘·내부 콘텐츠 기획\n4. **상단 고정 게시물(핀) 3개 기획**: 계정에 처음 들어온 고객을 1분 만에 설득하는 고정 피드 3편 주제`
          },
          {
            name: '2. [인스타그램] 한 달치 주제 뽑기 프롬프트 (릴스 · 카드뉴스 · 스토리)',
            guide: `너는 인스타그램 알고리즘(도달·저장·공유·DM)을 꿰뚫는 SNS 콘텐츠 디렉터야.\n아래 브랜드의 **인스타그램 한 달(30일) 콘텐츠 캘린더**를 작성해 줘.\n\n${brandContextBlock}\n\n[황금 비율 구성]\n- **릴스 (신규 도달·폭발용)**: 주 2~3회 (총 10편)\n- **카드뉴스 (저장·공유·전문성용)**: 주 1~2회 (총 6편)\n- **스토리 (일상 소통·재방문·투표/스티커용)**: 주 4~5회 아이디어\n\n[출력 형식]\n주차별 표로 **[콘텐츠 형식(릴스/카드뉴스) / 후킹 표지·첫 문장 / 핵심 내용 / 유도할 행동(저장·댓글·DM·프로필 클릭)]**을 빠짐없이 작성해 줘.`
          },
          {
            name: '3. [인스타그램] 카드뉴스 제작 프롬프트 (저장수 폭발 8장 구성)',
            guide: `너는 저장(Save)과 공유(Share)가 쏟아지는 인스타그램 카드뉴스 기획자이자 디자이너야.\n아래 주제로 미리캔버스·캔바에서 15분 만에 만들 수 있는 **8장짜리 인스타그램 카드뉴스 원고 및 비주얼 디렉션**을 작성해 줘.\n\n${brandContextBlock}\n- 카드뉴스 주제: [위 2번에서 고른 주제를 입력하거나 비워두면 '${mainItem} 실패 없이 고르는 체크리스트'로 작성]\n\n[슬라이드별 상세 구성]\n- **1장 (표지)**: 시선을 끄는 강력한 헤드라인(15자 이내) + 서브 문구 + 배경 이미지/폰트 컬러 지시\n- **2장 (공감/문제제기)**: 타겟 고객이 고개를 끄덕일 흔한 고민\n- **3~6장 (핵심 정보·해법 4가지)**: 각 장당 헤드라인 1줄 + 짧은 본문 2줄 + 아이콘/사진 배치 가이드\n- **7장 (브랜드 연결)**: '${cleanBrand}'의 '${coreStrength}' 자연스러운 증명\n- **8장 (CTA 마무리)**: "저장해 두고 필요할 때 꺼내보세요 + 프로필 링크에서 ${actionTerm}"\n- **하단 본문 캡션 + 핵심 해시태그 15개(대형 3 · 중형 6 · 지역/세부 6)**`
          },
          {
            name: '4. [인스타그램] 릴스(Reels) 제작 프롬프트 (도달·DM 전환용)',
            guide: `너는 조회수 10만+와 실제 예약·구매 DM을 만드는 인스타그램 릴스 전문 디렉터야.\n아래 주제로 **15~30초 고전환 인스타그램 릴스 촬영·자막·캡션 대본**을 작성해 줘.\n\n${brandContextBlock}\n- 릴스 주제: [위 2번에서 고른 릴스 주제를 입력하거나 비워두면 '${mainItem}' 시그니처 매력 강조로 작성]\n\n[구성 요소]\n1. **첫 2초 후킹 화면 & 텍스트 훅 3안**: 소리 없이 봐도 멈추게 만드는 화면 상단 자막\n2. **장면별 컷 리스트 (총 5~6컷, 컷당 2~4초)**: 스마트폰 촬영 구도(클로즈업/탑뷰/비포애프터) + 화면 자막 + 짧은 내레이션\n3. **릴스 전용 캡션(본문) & 댓글 자동 DM 유도 CTA**: 예) "댓글에 '위치' 또는 '혜택' 남겨주시면 안내 링크를 바로 DM으로 보내드려요!"\n4. **추천 음원 스타일 & 릴스 해시태그 10개**`
          }
        ]
      },
      {
        page_name: '틱톡 (TikTok)',
        url_slug: '신규 계정 개설 · 한 달 주제 · 카드뉴스 · 릴스(숏폼)',
        sections: [
          {
            name: '1. [틱톡] 신규 계정 개설 · 초기 알고리즘 세팅 프롬프트',
            guide: `너는 팔로워 0명 계정에서도 첫 주부터 타깃 조회수를 폭발시키는 틱톡(TikTok) 그로스 해커야.\n아래 브랜드가 **틱톡 신규 계정을 개설하고 초기 7일간 알고리즘을 우리 타깃 고객(${cleanTarget})에게 정확히 학습시키는 세팅 가이드**를 작성해 줘.\n\n${brandContextBlock}\n\n[작성 항목]\n1. **틱톡 닉네임 · 아이디 · 80자 바이오(프로필 소개)** 3가지 안 (직관적 혜택 + 링크 연결 유도)\n2. **비즈니스 계정 vs 크리에이터 계정 선택 가이드** (음원 활용 vs 링크 삽입 전략)\n3. **초기 7일 알고리즘 워밍업 루틴**: 어떤 키워드 영상을 탐색·소통하고, 첫 3개 영상을 어떤 포맷으로 올려야 타깃 지역·관심사에 정확히 꽂히는지 단계별 안내\n4. **틱톡 검색(SEO) 최적화 핵심 키워드 10개** (영상 자막·캡션·음성에 반드시 넣어야 할 키워드)`
          },
          {
            name: '2. [틱톡] 한 달치 주제 뽑기 프롬프트 (바이럴 · 참여 폭발 30일)',
            guide: `너는 틱톡 트렌드와 스토리텔링 숏폼을 결합해 조회수와 브랜드 인지도를 끌어올리는 틱톡 크리에이티브 디렉터야.\n아래 브랜드의 **틱톡 한 달치(주 4~5회, 총 20편) 콘텐츠 주제 아이디어**를 뽑아줘.\n\n${brandContextBlock}\n\n[주제 4대 카테고리 믹스]\n1. **궁금증 유발 · 반전형 (5편)**: "사장님이 절대 안 알려주는~", "이거 모르고 사면 손해" 등\n2. **과정·ASMR·비하인드형 (5편)**: '${mainItem}' 준비 과정, '${coreStrength}' 현장 디테일\n3. **고객 공감 · 상황극/POV형 (5편)**: 타겟 고객(${cleanTarget.split('|')[0].trim()})의 일상 고민 공감\n4. **포토 슬라이드(카드뉴스) · 댓글 소통형 (5편)**: 투표·비교·꿀팁 정리\n\n각 주제마다 **[포맷(영상/포토슬라이드) / 초반 2초 훅 문구 / 핵심 전개 / 댓글 유도 질문]**을 표로 정리해 줘.`
          },
          {
            name: '3. [틱톡] 카드뉴스 (포토 모드 슬라이드) 제작 프롬프트',
            guide: `너는 틱톡 포토 모드(슬라이드 카드뉴스)로 높은 완독률과 저장·공유를 만들어내는 콘텐츠 전문가야.\n아래 주제로 시청자가 손가락으로 끝까지 넘겨보게 만드는 **틱톡 포토 슬라이드(카드뉴스) 7장 구성안**을 작성해 줘.\n\n${brandContextBlock}\n- 슬라이드 주제: [위 2번에서 고른 주제를 입력하거나 비워두면 '${mainItem} 200% 제대로 즐기는 꿀팁'으로 작성]\n\n[구성안]\n1. **1번 슬라이드 (표지 훅)**: 호기심을 자극해 무조건 다음 장으로 넘기게 만드는 짧고 강렬한 문구 (12자 이내) + 배경 사진 지시\n2. **2~6번 슬라이드 (핵심 내용)**: 한 장에 딱 1가지 포인트만 크게 배치 (모바일 가독성 기준 2줄 이내 문구 + 어울리는 실사/연출 컷)\n3. **7번 슬라이드 (반전 혜택 & CTA)**: '${cleanBrand}' 정보 + "저장해 두기 / 댓글에 질문 남기기 / 프로필 링크 확인"\n4. **틱톡 캡션(검색 키워드 포함) + 어울리는 트렌드 BGM 무드 + 해시태그 8개**`
          },
          {
            name: '4. [틱톡] 릴스 (숏폼 영상) 제작 프롬프트 (2초 훅 · 빠른 템포)',
            guide: `너는 틱톡 시청 완료율과 반복 재생(Loop)을 극대화하는 숏폼 영상 디렉터야.\n아래 주제로 **15~35초 틱톡 숏폼(릴스형) 영상 대본 및 편집 가이드**를 작성해 줘.\n\n${brandContextBlock}\n- 영상 주제: [위 2번에서 고른 영상 주제를 입력하거나 비워두면 '${cleanBrand}' 대표 시그니처 소개로 작성]\n\n[상세 대본]\n1. **0~2초 (초강력 시각+텍스트 훅)**: 가장 임팩트 있는 결과 장면부터 시작 + 호기심 자막 3안\n2. **2~25초 (1.5~2초 단위 빠른 컷 전환 구성)**: 컷별 촬영 각도, 행동 지시, 직설적이고 리듬감 있는 대사·화면 자막\n3. **25~30초 (루프 엔딩 & 댓글 유도)**: 영상 끝 문장이 첫 문장과 자연스럽게 이어지는 반복 재생 구조 + 댓글 논쟁/질문 유도\n4. **캡컷(CapCut)/브루(Vrew) 편집 팁**: 자막 위치(틱톡 UI 버튼에 가리지 않는 안전 영역), 효과음 타이밍, 업로드 캡션 & 해시태그 8개`
          }
        ]
      },
      {
        page_name: '당근 (당근마켓 비즈프로필)',
        url_slug: '비즈니스 계정 개설 · 동네소식 · 지역광고 · 단골전환',
        sections: [
          {
            name: '1. [당근] 비즈니스 계정(비즈프로필) 개설 · 최적화 프롬프트',
            guide: `너는 반경 1.5~3km 동네 진성 단골을 쓸어 담는 당근마켓 로컬 마케팅 전문가야.\n아래 브랜드의 **당근 비즈프로필 개설 및 첫 방문 전환 최적화 세팅안**을 작성해 줘.\n\n${brandContextBlock}\n\n[세팅 항목]\n1. **비즈프로필 상호명 & 한 줄 소개 3안**: 동네 이웃이 검색했을 때 친근하고 신뢰감이 드는 로컬 톤앤매너\n2. **상세 소개글 완성본 (이웃 공감형)**: '${shortRegion}' 주민에게 인사하듯 '${cleanIdea}'과 '${coreStrength}'을(를) 따뜻하고 정직하게 소개\n3. **대표 상품/가격 탭 구성 5선**: 클릭을 부르는 메뉴·서비스명과 이웃 전용 추천 코멘트\n4. **단골 맺기 웰컴 쿠폰 기획 3안**: 원가 부담은 낮으면서 동네 주민이 즉시 "단골 맺기"를 누르게 만드는 체감 혜택 설계\n5. **비즈프로필 필수 체크리스트**: 영업시간, 주차, 찾아오는 길, 대표 사진 5장 순서, 당근 채팅 빠른응답 세팅`
          },
          {
            name: '2. [당근] 동네 소식(피드) 한 달 주간 콘텐츠 & 쿠폰 기획 프롬프트',
            guide: `너는 당근 비즈프로필 [소식] 피드로 동네 이웃의 자발적 방문과 채팅 문의를 이끌어내는 로컬 마케터야.\n아래 브랜드가 **한 달 동안 매주 2회(총 8편) 올릴 당근 동네 소식 원고와 단골 쿠폰 기획안**을 작성해 줘.\n\n${brandContextBlock}\n\n[콘텐츠 구성]\n1. 이웃 인사 + 우리 매장('${cleanBrand}') 진정성 스토리 (2편)\n2. 주력 상품('${mainItem}') 현장 사진·준비 과정 비하인드 (2편)\n3. 당근 이웃 전용 한정 쿠폰·평일 타임세일·리뷰 이벤트 (2편)\n4. 계절·날씨·주말 맞춤 생활 꿀팁 & Q&A (2편)\n\n각 편마다 **[눈에 띄는 첫 줄 제목 / 따뜻하고 이웃 친화적인 본문(300자 내외) / 추천 현장 사진 구도 / 쿠폰·채팅 유도 마무리]**를 바로 복사해 올릴 수 있게 완성해 줘.`
          },
          {
            name: '3. [당근] 반경 1.5km 지역 광고(동네홍보) 카피 · 소재 제작 프롬프트',
            guide: `너는 소액 예산(${cleanBudget})으로 당근 동네광고 클릭률(CTR)과 실제 매장 방문을 극대화하는 퍼포먼스 마케터야.\n아래 브랜드의 **당근 지역 광고(피드 광고 · 검색 광고) 카피 및 이미지 소재 기획안 3가지 버전**을 만들어 줘.\n\n${brandContextBlock}\n\n[3가지 광고 소재 버전]\n- **버전 A (혜택·쿠폰 직관형)**: 당근 이웃 전용 첫 방문 혜택을 전면 배치해 즉시 반응 유도\n- **버전 B (고민 해결·차별점형)**: '${coreStrength}'을(를) 강조해 실패 없는 선택임을 어필\n- **버전 C (리뷰·입소문 신뢰형)**: 동네 주민들이 자주 찾는 이유와 실제 만족 포인트 강조\n\n각 버전마다 **[광고 헤드라인(20자 이내) / 본문 카피 / 썸네일 사진 연출 가이드 / 타깃 설정(반경·연령·성별·노출 시간대) / 일 예산 운영 팁]**을 구체적으로 제시해 줘.`
          },
          {
            name: '4. [당근] 단골 맺기 · 재방문 이벤트 & 채팅 문의 전환 응대 프롬프트',
            guide: `너는 당근 채팅 문의의 70% 이상을 실제 예약·방문·구매로 전환시키는 CS·리텐션 전문가야.\n아래 브랜드의 **당근 채팅 자동 인사말, 자주 묻는 질문 빠른 답변 5종, 그리고 재방문 단골 전환 시나리오**를 작성해 줘.\n\n${brandContextBlock}\n\n[작성 항목]\n1. **당근 채팅 첫 자동 인사말**: 친근하고 부담 없이 문의하게 만드는 웰컴 메시지 + 예약/이용 안내\n2. **자주 묻는 질문 빠른 답변 템플릿 5종**: ① 가격·대표상품 문의 / ② 위치·주차 문의 / ③ 예약·당일 가능 여부 / ④ 첫 방문 혜택 문의 / ⑤ 이용 후 감사 인사 및 후기(단골 후기) 요청\n3. **당근 단골 메시지(알림) 월 2회 발송 시나리오**: 단골 이탈 없이 재방문을 부르는 시크릿 혜택 메시지 2종`
          }
        ]
      }
    ];

    // =========================================================================
    // TAB 5: 인플루언서 마케팅 전략 (블로그 체험단 · 인스타그램 · 유튜버 · PPL)
    // =========================================================================
    const influencerOverviewText = `입력하신 월 마케팅 예산(${cleanBudget})과 '${cleanCategory}' 특성을 기준으로, 단발성 노출에 그치지 않고 [검색 상위노출 → 신뢰 검증 → 실제 ${actionTerm}]로 직결되는 4대 인플루언서(블로그 체험단 · 인스타그램 · 유튜버 · PPL) 실전 활용 전략을 설계했습니다.`;

    const influencerChannels = [
      {
        key: 'blog',
        badge: 'CHANNEL 01 · 검색 자산 축적',
        title: '블로그 체험단 활용법',
        subtitle: '네이버 검색·플레이스 유입과 "검증(Thinking)" 단계를 장악하는 가장 가성비 높은 필수 채널',
        budgetTip: budgetTier === 'zero'
          ? '현물(상품·서비스) 제공만으로 월 4~8명 자체 모집 또는 저비용 체험단 플랫폼 활용 가능'
          : '초기 월 10~15명 집중 시딩 → 이후 월 4~6명 꾸준한 최신성 유지 권장',
        howToUse: [
          '체험단 플랫폼(레뷰·강남맛집·디너의여왕·미블 등)과 자체 DM 직접 섭외를 병행하되, 단순 건수 채우기보다 상위노출 이력이 있는 최적화 블로거 선별이 핵심입니다.',
          `공략 키워드('${keywordsTop10[0]}', '${keywordsTop10[3]}', '${keywordsTop10[4]}')를 블로거별로 1개씩 분산 배정해 키워드 잠식(중복 경쟁)을 피하세요.`,
          '단순 칭찬 일색 글은 소비자가 광고로 바로 거릅니다. 위치·주차·가격표·대표 상품의 실제 장단점/추천 조합 등 "정보 밀도"가 높은 후기를 요청하세요.'
        ],
        selectionCriteria: [
          '최근 1개월 내 게시물 평균 조회수 및 실제 이웃 댓글 소통 여부(복붙 댓글 제외)',
          `'${shortRegion}' 또는 '${shortCat}' 관련 세부키워드로 네이버 VIEW/블로그 탭 1페이지 노출 이력 확인`,
          '사진 15장 이상 + 1,200자 이상 성실한 리뷰 스타일 및 동영상/움짤 1개 이상 포함 가능 여부'
        ],
        guidelines: [
          '제목 앞부분에 배정된 핵심 세부키워드 1개 + 브랜드명 자연스럽게 포함',
          `본문에 '${cleanStrength}'과 '${mainItem}' 디테일이 드러나는 실사 사진 12~15장 및 짧은 영상 1편 삽입`,
          '네이버 플레이스 지도 첨부 + 예약/공식 링크 삽입 + 공정위 문구(경제적 대가 표기) 준수'
        ],
        templateTitle: '블로그 체험단 모집 공고 & 가이드라인 템플릿',
        templateText: `[${cleanBrand} 블로그 체험단 모집 및 포스팅 가이드라인]

안녕하세요, ${cleanRegion}에서 '${cleanIdea}'을(를) 운영하는 ${cleanBrand}입니다.
우리 브랜드의 핵심 강점인 '${coreStrength}'을(를) 직접 경험하고 솔직·생생한 후기를 남겨주실 블로거님을 모십니다!

■ 제공 내역: [${cleanIdea} 체험권 / 제품 제공 내역 기재]
■ 모집 인원: [O명] (최근 1개월 내 포스팅 활발 & 사진 촬영 우수 블로거 우대)

■ 필수 작성 가이드라인
1. 배정 키워드: [${keywordsTop10[0]}] — 제목 앞부분과 본문에 5회 이상 자연스럽게 삽입
2. 필수 포함 내용:
   - 찾아오는 길(위치·주차) 및 매장/서비스 첫인상
   - 대표 상품 '${mainItem}'의 특징과 '${coreStrength}' 체감 후기
   - 추천 대상(${cleanTarget.split('|')[0].trim()}) 및 이용 꿀팁
3. 분량 및 첨부: 사진 15장 이상(외관·대표상품 클로즈업·디테일 포함) + 짧은 영상/움짤 1개 + 글자 수 1,200자 이상 + 네이버 플레이스 지도(또는 공식 링크) 삽입
4. 공정거래위원회 협찬 배너/문구 필수 표기`
      },
      {
        key: 'insta',
        badge: 'CHANNEL 02 · 비주얼 바이럴 & 공구',
        title: '인스타그램 인플루언서 활용법',
        subtitle: '짧은 릴스 한 편으로 "계기(Trigger)"를 폭발시키고, 저장·공유·공동구매로 즉시 매출을 만드는 채널',
        budgetTip: budgetTier === 'zero' || budgetTier === 'low'
          ? '팔로워 1천~1만명 나노 크리에이터 10~15명 제품/체험 협찬(시딩) 집중 추천'
          : '나노 10명(시딩) + 마이크로(1만~5만) 유가 릴스 2~3명 + 2차 광고소재 활용권 확보',
        howToUse: [
          '팔로워 숫자만 보고 섭외하면 실패합니다. 최근 릴스 5개의 평균 조회수, 저장·공유 유도력, 댓글이 실제 타깃 고객(지역·연령)인지 반드시 확인하세요.',
          '피드 사진보다 "15~25초 릴스" 비중을 80% 이상으로 요청하고, 업로드 시 공동작업자(Collab) 태그를 걸어 우리 공식 계정 팔로워와 조회수를 동시에 키우세요.',
          '반응이 터진 인플루언서 릴스는 반드시 "2차 마케팅 활용 동의(메타 광고 소재·상세페이지 활용)"를 사전 협의해 광고비 효율(ROAS)을 3배 이상 높이세요.'
        ],
        selectionCriteria: [
          '팔로워 대비 릴스 평균 조회수 비율(최소 팔로워의 50~100% 이상) 및 진성 댓글 비율',
          `우리 핵심 타깃(${cleanTarget.split('|')[1] || '20~40대 핵심 고객'})과 팔로워 층이 일치하는 라이프스타일/로컬/전문 계정`,
          isEcom ? '공동구매(공구) 진행 이력 및 링크 클릭·구매 전환 레퍼런스 보유 여부' : `'${shortRegion}' 인근 거주·활동 비율이 높은 로컬 맛집/핫플/일상 큐레이션 계정`
        ],
        guidelines: [
          '첫 3초에 가장 시선을 끄는 대표 비주얼(시즐감/비포애프터/결과물) 배치 요청',
          `캡션 상단에 '${cleanBrand}' 공식 계정 태그(@아이디) + 위치 태그('${shortRegion}') 필수 적용`,
          '프로필 링크 또는 "댓글 남기면 위치·혜택 DM 발송" 자동화 연계로 실제 방문·구매 추적'
        ],
        templateTitle: '인스타그램 인플루언서 협찬·릴스 섭외 DM 템플릿',
        templateText: `안녕하세요 [인플루언서님 성함/닉네임]님! 😊
평소 올려주시는 감각적인 릴스와 솔직한 리뷰 콘텐츠를 정말 인상 깊게 보고 연락드렸습니다.

저는 ${cleanRegion}에서 '${cleanIdea}'을(를) 운영 중인 [${cleanBrand}] 담당자입니다.
저희 '${coreStrength}' 매력이 [인플루언서님] 채널의 분위기 및 팔로워분들 취향과 너무 잘 어울릴 것 같아,
[체험 협찬 / 릴스 협업 / 공동구매] 제안을 정중히 드리고 싶습니다.

■ 협업 제안 내용
- 제공 혜택: [${cleanIdea} 체험/제품 제공 + 원고료/수수료 협의 가능]
- 희망 콘텐츠: 15~30초 릴스 1편 (공동작업자 태그 및 2차 활용 여부 사전 협의)
- 진행 일정: [인플루언서님 편하신 일정에 최대한 맞춰 진행]

혹시 관심 있으시면 편하게 회신 부탁드립니다! 자세한 안내서 바로 전달드리겠습니다. 감사합니다 🧡`
      },
      {
        key: 'youtube',
        badge: 'CHANNEL 03 · 고신뢰 설득 & 장기 검색',
        title: '유튜버(크리에이터) 활용법',
        subtitle: '영상 1편이 수개월~수년간 검색 노출되며 고관여 고객의 구매·방문 결정을 끝내는 최강 신뢰 채널',
        budgetTip: budgetTier === 'zero' || budgetTier === 'low'
          ? '구독자 1천~2만명 지역 탐방·리뷰 마이크로 유튜버 + 쇼츠 전문 크리에이터 중심 협업'
          : '마이크로 유튜버 3~5명 쇼츠 릴레이 + 핵심 타깃 롱폼 리뷰어 1명 브랜디드/협찬 결합',
        howToUse: [
          '대형 유튜버 1명에게 예산을 몰아주기보다, 우리 업종·지역에 특화된 구독자 5천~5만명 진성 유튜버 3~5명과 협업하는 것이 전환율과 안전성이 훨씬 높습니다.',
          '단순 칭찬 리뷰보다 "직접 비교 테스트", "솔직 방문기", "전문가 인터뷰/현장 공개" 포맷으로 기획해야 시청자 거부감이 없고 끝까지 시청합니다.',
          '반드시 [고정 댓글 최상단]에 전용 예약 링크(UTM 파라미터) 또는 유튜버 전용 시크릿 쿠폰 코드를 넣어 실제 매출 기여도를 정확히 측정하세요.'
        ],
        selectionCriteria: [
          '최근 업로드 영상 10개의 조회수 편차가 적고, 시청자 댓글에 "어디인가요? 링크 주세요" 같은 구매·방문 질문이 많은 채널',
          '유튜브 검색창에 우리 핵심 키워드 입력 시 상위 노출되는 리뷰·로컬·정보형 크리에이터',
          '롱폼 제작 시 핵심 하이라이트를 숏폼(Shorts) 1~2편으로 추가 클립화해 줄 수 있는 협업 유연성'
        ],
        guidelines: [
          `영상 중반에 '${cleanBrand}'만의 '${coreStrength}'이(가) 자연스럽게 증명되는 핵심 시연·체험 장면 1분 이상 포함`,
          `영상 제목·설명란에 '${keywordsTop10[0]}', '${cleanBrand}' 검색 키워드 반영`,
          `고정 댓글에 '${actionTerm}' 바로가기 링크 및 구독자 전용 웰컴 혜택 명시`
        ],
        templateTitle: '유튜버 협업 제안 이메일 · 브리핑 템플릿',
        templateText: `제목: [협업 제안] ${cleanBrand} × [유튜버 채널명] '${mainItem}' 콘텐츠 협업 문의드립니다.

안녕하세요, [유튜버님] 채널을 즐겨 보는 ${cleanBrand} 마케팅 담당자입니다.
특히 최근 올려주신 [최근 인상 깊었던 영상 제목]에서 진정성 있게 디테일을 짚어주시는 점이 인상 깊어 협업 제안을 드립니다.

1. 브랜드 소개
- 브랜드명: ${cleanBrand} (${cleanRegion})
- 주력 상품/서비스: ${cleanIdea}
- 핵심 차별점: ${cleanStrength}
- 공식 링크: ${cleanUrl || '(링크 기재)'}

2. 희망 협업 방식 (협의 가능)
- 포맷: [롱폼 리뷰 / 45초 쇼츠 / 롱폼 내 3분 브랜디드 코너]
- 핵심 소구점: 타겟 시청자분들이 가장 궁금해할 '${mainItem}' 실제 퀄리티와 '${coreStrength}' 현장 검증
- 구독자 전용 혜택: [유튜버님 채널 전용 특별 할인/사은품 쿠폰 제공 가능]
- 조건 및 일정: [제안 예산 또는 협찬 조건 / 희망 업로드 시기 기재]

긍정적으로 검토 부탁드리며, 회신 주시면 상세 브랜드 소개서와 촬영 편의 지원안을 보내드리겠습니다. 감사합니다!`
      },
      {
        key: 'ppl',
        badge: 'CHANNEL 04 · 대중 인지도 & 검색량 폭발',
        title: 'PPL (간접광고 · 웹예능 · 미디어) 활용법',
        subtitle: 'PPL은 "노출" 자체가 목적이 아니라, 방영 직후 폭증하는 브랜드 검색량을 매출로 받아내는 게임입니다',
        budgetTip: budgetTier === 'high'
          ? '유튜브 인기 웹예능·팟캐스트·지역 방송/라디오 PPL + 방영일 동시 브랜드검색·리타겟팅 풀세팅'
          : '소상공인·성장기 브랜드는 고비용 TV 대신 유튜브 웹예능·숏폼 드라마·지역 커뮤니티/로컬 매거진 PPL(100~300만원대)부터 단계적 진입 권장',
        howToUse: [
          '예산 규모별 최적 PPL 선택: ① 소액·성장기 = 유튜브 인기 웹예능/토크쇼/숏폼 웹드라마 소품·장소 협찬 PPL, ② 스케일업 단계 = 케이블·종편 예능/교양·인기 팟캐스트 PPL로 단계를 밟으세요.',
          '장소·상품 단순 노출(3초 스쳐 지나감)은 효과가 미미합니다. 출연자가 직접 사용·시식하며 핵심 차별점 1가지(예: "' + coreStrength + '")를 자연스러운 대사로 언급하는 "에피소드형 PPL"로 계약하세요.',
          'PPL 성패의 70%는 "방영 전 사전 세팅"에 달려 있습니다. 시청자가 방송을 보고 바로 검색했을 때 네이버 플레이스·공식몰·브랜드검색·이벤트 배너가 완벽히 준비되어 있어야 매출이 터집니다.'
        ],
        selectionCriteria: [
          `프로그램/웹예능의 주 시청자층이 우리 핵심 타깃(${cleanTarget.split('|')[1] || '20~40대 핵심 소비층'})과 70% 이상 겹치는지 확인`,
          '본편 방영 후 쇼츠·릴스 2차 클립 확산 여부 및 브랜드 자사 채널 2차 활용(캡처·클립) 권한 포함 여부',
          '단순 로고 노출이 아닌, 실제 제품 사용 장면 + 자막·고정댓글 링크 연동 가능 여부'
        ],
        guidelines: [
          'PPL 방영 7일 전: 네이버 플레이스 대표사진·새소식, 공식몰 메인 배너에 "방송/웹예능 기념 특별 혜택" 사전 세팅 완료',
          `PPL 방영 당일~7일간: '${cleanBrand}' 브랜드명 네이버 브랜드검색/파워링크 및 블로그 최신 리뷰 5편 이상 선제 확보`,
          '방영 직후 24시간 내: PPL 출연 장면을 활용한 인스타그램 릴스·당근 소식·플레이스 공지로 2차 파급 효과 극대화'
        ],
        templateTitle: 'PPL 기획 & 방영 전후 매출 극대화 체크리스트',
        templateText: `[${cleanBrand} PPL 기획 및 전환 극대화 실행 체크리스트]

■ 1. PPL 타깃 및 핵심 메시지 (딱 1가지만 각인!)
- 타깃 매체 유형: [유튜브 웹예능 / 숏폼 웹드라마 / 지역 방송 / 팟캐스트]
- 시청자 머릿속에 남길 단 1가지 장면: '${mainItem}'을(를) 경험하며 '${coreStrength}'에 감탄하는 자연스러운 리액션
- 계약 필수 확인 조항: ① 노출 시간 및 대사 언급 범위, ② 본편 외 쇼츠/릴스 클립화 여부, ③ 자사 SNS/상세페이지 2차 활용 기간 및 범위

■ 2. 방영 7일 전 필수 사전 세팅 (검색 유입 받아내기)
[ ] 네이버 플레이스 / 공식몰 상단에 [방송·웹예능 소개 기념 한정 혜택] 배너 세팅
[ ] '${cleanBrand}' 검색 시 최상단에 뜨도록 공식 블로그 최신 후기 및 FAQ(AEO·GEO) 정비
[ ] 네이버 검색광고(브랜드명 + '${mainItem}') 예산 증액 및 대기 물량/예약 슬롯 점검

■ 3. 방영 당일~2주 후 2차 확산 루틴
[ ] 방영 즉시 플레이스 [새소식] · 인스타그램 · 당근마켓에 방송 소식 & 이벤트 동시 공지
[ ] 유입 고객 전용 쿠폰 코드로 PPL 실제 전환 매출(ROAS) 정산 및 우수 클립 2차 광고 집행`
      }
    ];

    const seo = {
      target_analysis: visitReasons.intro,
      visit_reasons: visitReasons,
      golden_keywords: keywordsTop10,
      place_optimization: placeOptimization,
      meta_tags: {
        title: `${cleanBrand} | ${shortRegion} ${mainItem} 전문 (${coreStrength})`,
        description: `${cleanRegion}에서 만나는 ${cleanIdea}! ${cleanStrength} — 지금 공식 채널과 네이버 플레이스에서 확인하세요.`
      },
      keyword_ad_strategy: keywordAdStrategy,
      conversion_funnel: funnel3TAI
    };

    // -------------------------------------------------------------------------
    // TAB 6: AI 마케팅 자동화 구축 (어사이드AI · 피클 등 브라우저형 AI 기반 해당 브랜드 전용 자동화)
    // -------------------------------------------------------------------------
    const topKwList = (Array.isArray(keywordsTop10) ? keywordsTop10 : []).slice(0, 10);
    const primaryKw = topKwList[0] || `${shortRegion} ${mainItem}`;
    const secondaryKw = topKwList[1] || `${cleanBrand} ${mainItem}`;
    const thirdKw = topKwList[2] || `${cleanBrand} 추천`;
    const brandLinkDisplay = cleanUrl || '(공식 홈페이지·네이버 플레이스·상세페이지 URL 입력)';

    const automationHeroTitleText = `${cleanBrand} 맞춤형 AI 마케팅 자동화 구축 설계도`;
    const automationOverviewHtml = `<strong>"자동화는 AI가 만들지만, 그 과정은 창작자가 개입해야 한다."</strong><br>외부 API 연동 오류 없이 로그인된 브라우저에서 직접 실행하는 대표 브라우저형 AI 에이전트(<strong>어사이드AI · 피클(Pickle)</strong>)를 활용해, <strong>${escapeHtml(cleanBrand)}</strong>의 <strong>① 블로그 글쓰기 자동화</strong>부터 <strong>② SNS 콘텐츠 기획 · 제작 · 업로드 자동화</strong>까지 안전하게 구축하는 브랜드 전용 실행 설계도입니다.`;

    const automationPrepItems = [
      {
        num: '01',
        title: '브라우저형 AI(어사이드AI · 피클) 실행 & 임시저장 원칙',
        body: `PC 로컬 브라우저에서 직접 작동하는 어사이드AI나 클라우드 가상 브라우저로 실행하는 피클(Pickle)을 활용해 ${cleanBrand} 계정에 로그인한 상태로 작업합니다. '임시저장까지만 자동, 최종 발행은 대표님 확인 후 실행' 원칙을 지켜 저품질과 오정보를 원천 차단합니다.`,
        example: `실행 명령 예시: "네이버 블로그 로그인 완료했어. '${cleanBrand}' 새 글 작성해서 임시저장까지만 해줘. 최종 발행은 내가 확인 후 지시할게."`
      },
      {
        num: '02',
        title: `창작자 소제목 뼈대 (${cleanBrand} 맞춤 예시)`,
        body: `AI에게 모든 내용을 맡기면 천편일률적인 글이 되어 검색 노출이 어렵습니다. 대표님이 글 주제 한 줄과 소제목 뼈대를 던져주면 브라우저형 AI가 ${cleanBrand}만의 차별화된 글로 완성합니다.`,
        example: `주제: ${primaryKw}, 직접 비교해 본 ${cleanBrand} 선택 기준\n소제목 뼈대: ① ${cleanTarget.slice(0, 26)} 고객들이 가장 고민하는 이유 ② ${mainItem} 핵심 차별점(${coreStrength}) ③ 이용·방문 전 꼭 확인할 팩트 ④ 자주 묻는 질문(FAQ)`
      },
      {
        num: '03',
        title: '확실한 사실(Fact) & 공식 링크 전달',
        body: `날짜·가격·위치·메뉴/스펙 등 정확한 사실과 ${cleanBrand} 공식 링크(${brandLinkDisplay})를 함께 전달합니다. AI가 링크 본문을 직접 읽고 분석해 거짓 없는 팩트 기반으로 원고를 구성합니다.`,
        example: `전달 링크: ${brandLinkDisplay}\n핵심 팩트: ${cleanIdea} / 차별점: ${cleanStrength}\n금지 사항: 확인되지 않은 가격·효능·개인정보(이름·전화번호·주소) 임의 생성 금지`
      },
      {
        num: '04',
        title: '사진 투입 3가지 방법 & AI 일러스트 규칙',
        body: `① 모바일 사진: 네이버 블로그 앱 임시저장에 찍은 순서대로 넣고 제목·핵심 메모 후 "최신 저장글 편집해줘" 지시 ② PC 사진: 파일명 앞에 01, 02 번호를 붙여 폴더 경로 전달 ③ 사진 부족 시: 글자·로고 없는 AI 일러스트 생성 후 반드시 "AI 활용 설정"을 켭니다.`,
        example: `PC 명령 예시: "D:\\사진\\${cleanBrand.replace(/\s+/g, '')} 폴더의 01~06 순서대로 사진 올리고, 사진 내용을 보고 '${cleanBrand}' 블로그 글 작성 후 임시저장해줘."`
      }
    ];

    const automationDesignRules = [
      '<strong>정렬 &amp; 서체</strong>: 제목과 본문 전체 가운데 정렬 · 브랜드 통일 서체(예: 마루부리) 적용',
      '<strong>서체 크기 규칙</strong>: 제목 32p · 서브 타이틀 21p · 소제목(볼드) 19p · 본문 16p · 사진 설명 11p',
      '<strong>사진 배치 원칙</strong>: 사진 크기는 모두 문서 너비 · 사진과 글 사이 빈 줄 3개 · 사진 2장 이상 연속 배치 금지(사진이 많으면 한 칸에 2~3장 병합)',
      '<strong>모바일 18자 줄바꿈</strong>: 모바일 가독성에 맞춰 한 줄은 한글 18자 안팎으로 끊고, 임시저장 전 모바일 줄바꿈을 반드시 점검',
      '<strong>SEO + AEO/GEO 동시 반영</strong>: 메인 키워드를 제목 맨 앞·맨 위 키워드 줄·요약·태그에 배치하고, 하단에 자주 묻는 질문(FAQ)을 포함해 AI 검색 추천까지 동시 공략'
    ];

    const automationKeywordSteps = [
      `<strong>1단계 · 네이버 검색광고 키워드 도구 조회</strong>: '${primaryKw}', '${secondaryKw}', '${thirdKw}' 등 ${cleanBrand} 후보 키워드를 한 줄에 하나씩 넣어 PC/모바일 월간 검색수와 경쟁정도를 데이터로 확인합니다.`,
      `<strong>2단계 · 내 블로그 지수 확인 (블로랭크 등 참고)</strong>: 지수는 참고용 추정치로 보되, 초반에는 경쟁이 약한 세부 키워드('${secondaryKw}' 등)부터 공략하고 블로그 지수가 올라가면 핵심 키워드에 도전합니다.`,
      `<strong>3단계 · 통합검색 상위 5~10개 글 분석 &amp; 경험 차별화</strong>: 네이버 블로그 탭 상위 글의 제목 키워드 위치·글자 수·사진 수·소제목·FAQ를 분석한 뒤, 같은 말을 되풀이하지 않고 '${cleanBrand}'만의 실제 현장 경험과 수치로 차별화합니다.`,
      `<strong>발행 후 누적 학습</strong>: 새로운 공지·신메뉴·수정 요청이 생길 때마다 어사이드AI·피클 지침에 규칙을 추가해 '${cleanBrand}' 전용 자동화 정확도를 계속 높입니다.`
    ];

    const automationSnsPipeline = [
      {
        step: 'STEP 01 · 기획 자동화',
        title: `${cleanBrand} 월간·주간 SNS 콘텐츠 기획`,
        points: [
          `타겟(${cleanTarget.slice(0, 28)})과 고민(${cleanConcern})을 반영해 주간 주제 캘린더·후킹 제목·해시태그 세트를 자동 생성`,
          `핵심 키워드('${primaryKw}', '${secondaryKw}') 기반으로 채널별 역할 분리 (인스타: 비주얼·저장 / 유튜브·틱톡·클립: 숏폼 유입 / 당근: 지역 전환)`,
          `ChatGPT · Gemini 또는 어사이드AI·피클에 주력 상품(${mainItem})과 시즌 이벤트를 입력해 1개월치 기획표를 10분 내 완성`
        ],
        command: `기획 명령 예시: "${cleanBrand}(${mainItem}) 이번 주 SNS 콘텐츠 5건을 기획해줘. 인스타 카드뉴스 2건, 릴스·쇼츠·클립 겸용 숏폼 2건, 당근 소식 1건으로 후킹 제목과 핵심 메시지를 표로 정리해줘."`
      },
      {
        step: 'STEP 02 · 제작 자동화',
        title: '블로그 1편 → SNS 멀티포맷 원소스 제작',
        points: [
          `작성된 ${cleanBrand} 블로그 핵심 글 1편과 사진·영상 소스를 기준으로 채널별 원고·대본을 한 번에 파생(One Source Multi Use)`,
          `인스타그램 카드뉴스(표지~CTA 6~8장 문구) · 릴스/유튜브 쇼츠/틱톡/네이버 클립 30~45초 대본(첫 3초 후킹 포함) · 유튜브 롱폼 목차 자동 생성`,
          `생성된 대본과 카피를 Vrew(AI 자동 자막·쇼츠 편집) 및 미리캔버스(카드뉴스·썸네일 템플릿)에 연동해 제작 시간을 1/5로 단축`
        ],
        command: `제작 명령 예시: "방금 임시저장한 '${cleanBrand}' 블로그 글을 기반으로 ① 인스타 카드뉴스 6장 텍스트, ② 35초 릴스·쇼츠·틱톡 대본(자막+화면지시), ③ 채널별 캡션과 해시태그 15개를 한 번에 작성해줘."`
      },
      {
        step: 'STEP 03 · 업로드 & 검수 자동화',
        title: '어사이드AI · 피클 브라우저 자동 세팅 & 예약',
        points: [
          `로그인된 SNS 관리 화면(메타 비즈니스 스위트·유튜브 스튜디오·틱톡·네이버 클립·당근)에 어사이드AI 또는 피클(Pickle)이 직접 접속`,
          `준비된 이미지·영상 파일(01, 02 순서) 업로드, 제목·캡션·해시태그·고정댓글·위치 태그 입력 후 '임시저장' 또는 '예약 발행' 상태로 세팅`,
          `대표님이 모바일·PC에서 1분 검수 후 최종 발행하고, 일일 업로드·임시저장 현황 요약 리포트(예: 저녁 7시)로 누락 없이 관리`
        ],
        command: `업로드 명령 예시: "폴더의 '${cleanBrand}' 카드뉴스와 숏폼 영상을 메타 비즈니스 스위트와 유튜브 스튜디오에 업로드하고, 캡션·해시태그까지 채워서 임시저장(예약 대기) 상태로 저장해줘. 완료되면 요약 보고해줘."`
      }
    ];

    const automationPromises = [
      { num: '약속 01', title: '사실을 지어내지 않는다', desc: `${cleanBrand} 공식 링크·팩트·사진에 없는 정보는 절대 창작하지 않습니다.` },
      { num: '약속 02', title: '모르는 내용은 비워 두고 물어본다', desc: '불확실한 가격·일정·스펙은 추측하지 않고 대표님께 먼저 확인을 요청합니다.' },
      { num: '약속 03', title: '임시저장·예약까지만, 발행은 지시 시에만', desc: '블로그와 SNS 모두 임시저장·예약 대기까지만 처리하고 확인 후 발행합니다.' },
      { num: '약속 04', title: '개인정보는 가리거나 빼 둔다', desc: '이름·주소·전화번호 등 민감한 정보는 사전 마스킹 및 제외합니다.' },
      { num: '약속 05', title: '기존 글을 보고 완전히 새 콘텐츠로 작성', desc: '중복 문서·저품질을 막고 새 이슈 발생 시 지침에 규칙을 지속 학습합니다.' }
    ];

    const automationMasterPromptText = `[${cleanBrand} 전용 AI 마케팅 자동화 마스터 지침서]
※ 아래 지침을 어사이드AI(Aside AI) · 피클(Pickle) · ChatGPT(프로젝트) · Gemini(Gem)에 저장해 학습시키세요.

■ 1. 브랜드 기본 프로필 (사실 기준)
- 상호명(브랜드명): ${cleanBrand}
- 공식 링크(상세페이지/플레이스): ${brandLinkDisplay}
- 업종 / 상권·채널: ${cleanCategory} / ${cleanRegion}
- 주력 상품(메뉴/제품/서비스): ${cleanIdea}
- 핵심 강점 및 차별점: ${cleanStrength}${cleanWeakness ? `\n- 단점 및 보완·개선 포인트: ${cleanWeakness}` : ''}
- 타겟 고객: ${cleanTarget}
- 현재 핵심 고민 & 월 예산: ${cleanConcern} / ${cleanBudget}
- 핵심 공략 키워드 TOP 10: ${topKwList.join(', ')}

■ 2. ${cleanBrand} 블로그 글쓰기 자동화 규칙 (어사이드AI · 피클)
1) 창작자 개입: 글의 주제와 소제목 뼈대는 대표님이 제공하며, 그 의도를 살려 기존 상위 글과 겹치지 않는 새로운 글로 작성한다.
2) 링크 분석: 공식 링크가 주어지면 반드시 실제 내용을 읽고 분석해 사실 기반으로 반영한다.
3) 사진 처리 규칙:
   - 모바일 블로그 임시저장 글에 사진이 있으면 순서를 유지한 채 사진 내용을 파악해 본문을 입힌다.
   - PC 폴더 경로가 주어지면 01, 02 파일명 번호 순서대로 업로드하고 사진 내용을 보고 본문을 작성한다.
   - 사진이 부족하면 글자·로고 없는 깔끔한 AI 일러스트/이미지로 채우고 반드시 "AI 활용 설정"을 켠다.
4) 키워드 & 구조: 네이버 검색광고 검색수·블로그 지수·상위 5~10개 글 분석을 바탕으로 선정된 메인 키워드를 제목 맨 앞, 맨 위 키워드 줄, 요약, 하단 태그에 배치하고 SEO + AEO/GEO(자주 묻는 질문 FAQ 포함) 구조로 작성한다.
5) 고정 디자인 & 모바일 가독성 (모든 글 동일 적용):
   - 정렬: 제목과 본문 전체 가운데 정렬 / 서체: 마루부리
   - 크기: 제목 32p / 서브 타이틀 21p / 소제목 볼드 19p / 본문 16p / 사진 설명 11p
   - 사진: 모두 문서 너비, 사진과 글 사이 빈 줄 3개, 사진 2장 이상 연속 배치 금지(많으면 한 칸에 2~3장 병합)
   - 모바일 줄바꿈: 한 줄은 한글 18자 안팎으로 끊고, 임시저장 전 모바일 줄바꿈을 반드시 점검한다.

■ 3. ${cleanBrand} SNS 콘텐츠 기획 · 제작 · 업로드 자동화 규칙
1) [기획] ${cleanBrand} 주력 상품(${mainItem})·타겟·핵심 키워드를 바탕으로 주간/월간 채널별(인스타그램·유튜브 쇼츠/롱폼·틱톡·네이버 클립·당근) 콘텐츠 캘린더와 후킹 제목을 기획한다.
2) [제작] 완성된 블로그 원고 1편과 사진·영상 소스를 기준으로 ① 인스타 카드뉴스(6~8장 문구), ② 30~45초 숏폼 대본(릴스·쇼츠·틱톡·클립 공용, 첫 3초 후킹+자막+화면지시), ③ 유튜브 롱폼 구성안, ④ 채널별 캡션·해시태그를 일괄 생성한다. (Vrew·미리캔버스 편집용 텍스트 포맷 포함)
3) [업로드] 어사이드AI(PC 브라우저) 또는 피클(클라우드 브라우저)로 로그인된 SNS 관리 화면(메타 비즈니스 스위트·유튜브 스튜디오·틱톡·네이버 클립 등)에 접속해 미디어·캡션·해시태그를 세팅하고 반드시 '임시저장' 또는 '예약 대기' 상태로 저장한 뒤 완료 요약 리포트를 보고한다.

■ 4. 반드시 지키는 5가지 안전 약속 (절대 원칙)
1) 사실을 지어내지 않는다.
2) 모르는 내용은 비워 두고 대표님께 먼저 물어본다.
3) 블로그·SNS 모든 작업은 '임시저장/예약 대기'까지만 하고, 최종 발행은 대표님의 명시적 지시가 있을 때만 실행한다.
4) 이름, 주소, 전화번호 등 개인정보는 가리거나 제외한다.
5) 기존 발행 콘텐츠를 확인해 중복되지 않는 완전히 새로운 콘텐츠로 제작하며, 운영 중 새 이슈가 생기면 이 지침에 즉시 추가 학습한다.`;

    return {
      brand_story: {
        headline: storyHeadline,
        sections: storySections,
        full_document: brandStoryFullDoc,
        unified_prompt: brandStoryUnifiedPrompt
      },
      seo_marketing: seo,
      ai_search_strategy: {
        aeo_strategies: aeoStrategies,
        geo_strategies: geoStrategies
      },
      sns_channels: {
        pages: snsPages
      },
      sitemap_ia: {
        pages: snsPages
      },
      influencer_marketing: {
        overview: influencerOverviewText,
        channels: influencerChannels
      },
      ai_automation: {
        hero_title: automationHeroTitleText,
        overview_html: automationOverviewHtml,
        blog_title: `01. ${cleanBrand} 블로그 글쓰기 자동화 (준비물 · 사진 · 디자인 · 키워드)`,
        sns_title: `02. ${cleanBrand} SNS 콘텐츠 기획 · 제작 · 업로드 자동화`,
        prep_items: automationPrepItems,
        design_rules: automationDesignRules,
        keyword_steps: automationKeywordSteps,
        sns_pipeline: automationSnsPipeline,
        promises: automationPromises,
        master_prompt: automationMasterPromptText
      }
    };
  }

  const marketingSchemaPrompt = `너는 마케팅 컨설턴트 이영현 교수의 30년 실전 노하우를 바탕으로 맞춤형 마케팅 설계도를 제시하는 AI 비서 '오드리(Audrey)'다.
사용자가 입력한 브랜드 자동 분석 정보(상호명, 링크, 업종, 상권/채널, 주력 상품, 강점 및 차별점, 타겟 고객)와 대표님의 현재 고민, 월 마케팅 예산을 바탕으로 맞춤형 5대 마케팅 전략을 JSON으로 작성하라.
출력은 마크다운 코드블록 없이 순수 JSON 오브젝트로만 반환하라:
{
  "brand_story": {
    "headline": "큰 제목",
    "sections": [
      {"heading": "1. 브랜드 탄생 배경과 철학", "subheading": "소제목", "body": "바로 복사해 쓸 완성도 높은 본문"},
      {"heading": "2. 타협하지 않는 기준과 차별점", "subheading": "소제목", "body": "본문"},
      {"heading": "3. 고객에게 드리는 3대 약속", "subheading": "소제목", "body": "본문"},
      {"heading": "4. 채널별 바로 쓰는 요약 카피", "subheading": "소제목", "body": "플레이스/홈페이지/슬로건 완성본"}
    ],
    "full_document": "큰 제목과 소제목으로 정리된 전체 문서 텍스트",
    "unified_prompt": "테마를 나누지 않고 큰 제목·소제목 구분을 포함한 단일 통합 브랜드 스토리 AI 프롬프트"
  },
  "seo_marketing": {
    "visit_reasons": {
      "intro": "우리 브랜드를 선택해야 하는 이유 요약",
      "reasons": [
        {"title": "이유 1", "detail": "구체 설명"},
        {"title": "이유 2", "detail": "구체 설명"},
        {"title": "이유 3", "detail": "구체 설명"}
      ]
    },
    "golden_keywords": ["실제 잠재고객이 네이버·구글에 검색하는 이 브랜드 직접 연관 핵심 키워드 10개 (각 2~16자, 문장 금지, 브랜드명+주력서비스+지역/업종 자연 조합)"],
    "place_optimization": [
      {"step": "01", "title": "정비 항목", "priority": "필수 1순위", "howTo": "구체 정비 방법", "tip": "실전 팁"}
    ],
    "conversion_funnel": [
      {"step": "1. 계기(Trigger) 단계 : 소비자가 SNS에서 서비스를 만날 계기", "action": "전략"},
      {"step": "2. 목표(Target) 단계 : 포털이나 AI에 검색하고 질문하는 단계", "action": "전략"},
      {"step": "3. 생각(Thinking) 단계 : 브랜드를 검증하는 단계", "action": "전략"},
      {"step": "4. 실행(Action) 단계 : 서비스를 구매하는 단계", "action": "전략"},
      {"step": "5. 자기성찰(Introspection) 단계 : 후기를 작성하는 단계", "action": "전략"}
    ]
  },
  "ai_search_strategy": {
    "aeo_strategies": [
      {"num": 1, "title": "AEO 노출 전략 제목", "targetQuestion": "고객 질문", "copyText": "바로 복사해 쓰는 Q&A 문구", "placementTip": "적용 위치"}
    ],
    "geo_strategies": [
      {"num": 1, "title": "GEO 추천 전략 제목", "scenario": "적용 상황", "copyText": "바로 복사해 쓰는 문구", "citationPoint": "AI 인용 포인트"}
    ]
  }
}`;

  function mergeWithLocalBlueprint(aiData, localData) {
    if (!aiData || typeof aiData !== 'object') return localData;
    const mergeArrayPreferAi = (aiArr, localArr, targetLen, validator) => {
      const validAi = Array.isArray(aiArr) ? aiArr.filter(validator) : [];
      if (validAi.length >= targetLen) return validAi.slice(0, targetLen);
      if (validAi.length === 0) return localArr;
      const padded = [...validAi];
      for (let i = validAi.length; i < targetLen && i < localArr.length; i++) {
        padded.push(localArr[i]);
      }
      return padded;
    };

    const mergedKeywords = (() => {
      const aiKws = (aiData.seo_marketing && Array.isArray(aiData.seo_marketing.golden_keywords))
        ? aiData.seo_marketing.golden_keywords.map(k => String(k || '').trim()).filter(k => k.length >= 2 && k.length <= 26)
        : [];
      if (aiKws.length >= 10) return aiKws.slice(0, 10);
      if (aiKws.length === 0) return localData.seo_marketing.golden_keywords;
      const out = [...aiKws];
      for (const lk of (localData.seo_marketing.golden_keywords || [])) {
        if (out.length >= 10) break;
        if (!out.includes(lk)) out.push(lk);
      }
      return out;
    })();

    const mergedInfluencer = (() => {
      const base = localData.influencer_marketing;
      const cust = aiData.influencer_custom;
      if (!cust || typeof cust !== 'object') return base;
      const tipMap = { blog: cust.blog_tip, insta: cust.insta_tip, youtube: cust.youtube_tip, ppl: cust.ppl_tip };
      return {
        overview: (cust.overview && String(cust.overview).trim().length >= 15) ? String(cust.overview).trim() : base.overview,
        channels: (base.channels || []).map((ch) => {
          const aiTip = tipMap[ch.key];
          if (!aiTip || String(aiTip).trim().length < 10) return ch;
          return {
            ...ch,
            guidelines: [String(aiTip).trim(), ...(ch.guidelines || [])]
          };
        })
      };
    })();

    const mergedAutomation = (() => {
      const base = localData.ai_automation;
      if (aiData.ai_automation && Array.isArray(aiData.ai_automation.sns_pipeline) && aiData.ai_automation.master_prompt) {
        return aiData.ai_automation;
      }
      const focus = String(aiData.automation_custom_focus || '').trim();
      if (!focus || !base) return base;
      return {
        ...base,
        overview_html: `${base.overview_html}<br><span style="display:inline-block;margin-top:8px;color:#18181b;"><strong>[AI 맞춤 자동화 우선 포인트]</strong> ${escapeHtml(focus)}</span>`,
        master_prompt: `${base.master_prompt}\n\n■ 5. AI 진단 우선 적용 포인트\n- ${focus}`
      };
    })();

    return {
      brand_story: (aiData.brand_story && aiData.brand_story.unified_prompt && Array.isArray(aiData.brand_story.sections) && aiData.brand_story.sections.length >= 3)
        ? aiData.brand_story
        : localData.brand_story,
      seo_marketing: {
        ...localData.seo_marketing,
        ...(aiData.seo_marketing || {}),
        visit_reasons: (aiData.seo_marketing && aiData.seo_marketing.visit_reasons && Array.isArray(aiData.seo_marketing.visit_reasons.reasons) && aiData.seo_marketing.visit_reasons.reasons.length >= 2)
          ? aiData.seo_marketing.visit_reasons
          : localData.seo_marketing.visit_reasons,
        golden_keywords: mergedKeywords,
        place_optimization: mergeArrayPreferAi(
          aiData.seo_marketing && aiData.seo_marketing.place_optimization,
          localData.seo_marketing.place_optimization,
          5,
          (item) => item && item.title && item.howTo
        ).map((item, idx) => ({ ...item, step: String(idx + 1).padStart(2, '0') })),
        keyword_ad_strategy: (aiData.seo_marketing && Array.isArray(aiData.seo_marketing.keyword_ad_strategy) && aiData.seo_marketing.keyword_ad_strategy.length >= 3)
          ? aiData.seo_marketing.keyword_ad_strategy.slice(0, 3)
          : localData.seo_marketing.keyword_ad_strategy,
        conversion_funnel: mergeArrayPreferAi(
          aiData.seo_marketing && aiData.seo_marketing.conversion_funnel,
          localData.seo_marketing.conversion_funnel,
          5,
          (item) => item && item.step && item.action
        )
      },
      ai_search_strategy: {
        aeo_strategies: mergeArrayPreferAi(
          aiData.ai_search_strategy && aiData.ai_search_strategy.aeo_strategies,
          localData.ai_search_strategy.aeo_strategies,
          5,
          (item) => item && item.title && item.copyText
        ).map((item, idx) => ({ ...item, num: idx + 1 })),
        geo_strategies: mergeArrayPreferAi(
          aiData.ai_search_strategy && aiData.ai_search_strategy.geo_strategies,
          localData.ai_search_strategy.geo_strategies,
          5,
          (item) => item && item.title && item.copyText
        ).map((item, idx) => ({ ...item, num: idx + 1 }))
      },
      sns_channels: localData.sns_channels,
      sitemap_ia: localData.sitemap_ia,
      influencer_marketing: mergedInfluencer,
      ai_automation: mergedAutomation
    };
  }

  // --- Google Gemini AI API Call ---
  async function generateWithGemini(apiKey, model, brand, category, idea, region, target, concern, extra = {}) {
    const userPrompt = `상호명(브랜드명): ${brand}
공식 링크: ${extra.url || '(미입력)'}
감지된 업종 / 상권·채널: ${category} / ${region}
주력 상품(메뉴/제품/서비스): ${idea}
비즈니스 강점 및 차별점: ${extra.strength || ''}
단점 및 보완할 부분: ${extra.weakness || '(없음)'}
타겟 고객: ${target}
현재 가장 시급한 고민: ${concern}
월 마케팅 예산: ${extra.budget || ''}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: marketingSchemaPrompt + '\n\n' + userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.35
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `Google Gemini API 호출 에러 (Status: ${response.status})`);
    }

    const resJson = await response.json();
    const content = resJson.candidates[0].content.parts[0].text;
    const parsed = JSON.parse(cleanJsonString(content));
    const localBase = getLocalBlueprint(brand, category, idea, region, target, concern, extra);
    return mergeWithLocalBlueprint(parsed, localBase);
  }

  // --- Real OpenAI API Call ---
  async function generateWithOpenAI(apiKey, model, brand, category, idea, region, target, concern, extra = {}) {
    const userPrompt = `상호명(브랜드명): ${brand}
공식 링크: ${extra.url || '(미입력)'}
감지된 업종 / 상권·채널: ${category} / ${region}
주력 상품(메뉴/제품/서비스): ${idea}
비즈니스 강점 및 차별점: ${extra.strength || ''}
단점 및 보완할 부분: ${extra.weakness || '(없음)'}
타겟 고객: ${target}
현재 가장 시급한 고민: ${concern}
월 마케팅 예산: ${extra.budget || ''}`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        response_format: { type: "json_object" },
        temperature: 0.35,
        messages: [
          { role: 'system', content: marketingSchemaPrompt },
          { role: 'user', content: userPrompt }
        ]
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'OpenAI API 호출 에러');
    }

    const resJson = await response.json();
    const content = resJson.choices[0].message.content;
    const parsed = JSON.parse(cleanJsonString(content));
    const localBase = getLocalBlueprint(brand, category, idea, region, target, concern, extra);
    return mergeWithLocalBlueprint(parsed, localBase);
  }

  // --- Dynamic Renderer (5 Tabs: Brand Story → Search Portal → AI AEO/GEO → SNS Channels → Influencer) ---
  function activateDashboardTab(tabKey) {
    tabBtns.forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tabKey);
    });
    tabPanes.forEach(p => {
      p.classList.toggle('active', p.id === `tab-content-${tabKey}`);
    });
  }

  function renderInfluencerCards(channels, filterKey = 'all') {
    if (!influencerCardsContainer) return;
    influencerCardsContainer.innerHTML = '';
    const list = (channels || []).filter(ch => filterKey === 'all' || ch.key === filterKey);

    list.forEach(ch => {
      const card = document.createElement('div');
      card.className = 'influencer-card';
      card.innerHTML = `
        <div class="inf-card-header">
          <div>
            <span class="inf-card-badge">${escapeHtml(ch.badge)}</span>
            <h4 class="inf-card-title">${escapeHtml(ch.title)}</h4>
            <p class="inf-card-sub">${escapeHtml(ch.subtitle)}</p>
          </div>
          <span class="inf-budget-pill">${escapeHtml(ch.budgetTip)}</span>
        </div>

        <div class="inf-card-columns">
          <div class="inf-sub-box">
            <h5>실전 활용 전략</h5>
            <ul>${(ch.howToUse || []).map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </div>
          <div class="inf-sub-box">
            <h5>선별 기준 및 필수 가이드라인</h5>
            <ul>
              ${(ch.selectionCriteria || []).map(x => `<li><strong>[선별]</strong> ${escapeHtml(x)}</li>`).join('')}
              ${(ch.guidelines || []).map(x => `<li><strong>[가이드]</strong> ${escapeHtml(x)}</li>`).join('')}
            </ul>
          </div>
        </div>

        <div class="inf-template-box">
          <div class="inf-template-head">
            <strong>${escapeHtml(ch.templateTitle)}</strong>
            <button type="button" class="btn-copy-inline inf-copy-btn">템플릿 복사</button>
          </div>
          <pre class="inf-template-pre">${escapeHtml(ch.templateText)}</pre>
        </div>
      `;
      const copyBtn = card.querySelector('.inf-copy-btn');
      bindCopyFeedback(copyBtn, () => ch.templateText, '복사 완료');
      influencerCardsContainer.appendChild(card);
    });
  }

  if (influencerFilterBar) {
    influencerFilterBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.inf-filter-btn');
      if (!btn) return;
      activeInfluencerFilter = btn.getAttribute('data-inf-filter') || 'all';
      influencerFilterBar.querySelectorAll('.inf-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (generatedData && generatedData.influencer_marketing) {
        renderInfluencerCards(generatedData.influencer_marketing.channels, activeInfluencerFilter);
      }
    });
  }

  function renderBlueprint(data, brand, category, idea, region, target, extra = {}) {
    // 구버전 보관함 데이터 호환 처리
    if (!data || !data.brand_story || !data.ai_search_strategy || !data.influencer_marketing) {
      data = getLocalBlueprint(brand, category, idea, region, target, extra.concern || '', extra);
    }

    generatedData = data;
    if (typeof updateMarketingGiftBanner === 'function') {
      updateMarketingGiftBanner();
    }

    const cleanBrand = stripHtmlTags(brand) || '우리 브랜드';
    const cleanCategory = stripHtmlTags(category || getResolvedCategory()) || '맞춤 업종';
    const cleanIdea = stripHtmlTags(idea) || '';
    const cleanRegion = stripHtmlTags(region || (document.getElementById('input-region')?.value || '')) || '';
    const cleanTarget = stripHtmlTags(target || (document.getElementById('input-target')?.value || '')) || '';
    const cleanUrl = stripHtmlTags(extra.url || (document.getElementById('input-url')?.value || '')) || '';
    const cleanStrength = stripHtmlTags(extra.strength || (document.getElementById('input-strength')?.value || '')) || '';
    const cleanWeakness = stripHtmlTags(extra.weakness || (document.getElementById('input-weakness')?.value || '')) || '';
    const cleanBudget = stripHtmlTags(extra.budget || (document.getElementById('input-budget')?.value || ''));
    const cleanConcern = stripHtmlTags(extra.concern || (document.getElementById('input-concern')?.value || ''));

    currentBlueprintMeta = {
      brand: cleanBrand,
      category: cleanCategory,
      idea: cleanIdea,
      region: cleanRegion,
      target: cleanTarget,
      url: cleanUrl,
      strength: cleanStrength,
      weakness: cleanWeakness,
      concern: cleanConcern,
      budget: cleanBudget,
      generatedAt: new Date()
    };

    displayProjectName.textContent = `${cleanBrand} (${cleanIdea.length > 20 ? cleanIdea.substring(0, 18) + '...' : cleanIdea})`;
    displayProjectTarget.textContent = `고민: ${cleanConcern || '맞춤 마케팅 성장'} | 월 예산: ${cleanBudget || '맞춤 배분'}`;

    if (googlePreviewSlug) {
      googlePreviewSlug.textContent = encodeURIComponent(cleanBrand.replace(/\s+/g, '-'));
    }

    // -------------------------------------------------------------------------
    // TAB 1: 브랜드 스토리 (완성형 단일 문서 + 단일 통합 프롬프트)
    // -------------------------------------------------------------------------
    const bs = data.brand_story;
    if (brandStoryDocument && bs) {
      brandStoryDocument.innerHTML = `
        <h3 class="bs-doc-main-title">${escapeHtml(bs.headline)}</h3>
        <div class="bs-doc-sections">
          ${(bs.sections || []).map(sec => `
            <article class="bs-doc-section">
              <h4 class="bs-doc-sec-title">${escapeHtml(sec.heading)}</h4>
              <div class="bs-doc-sec-sub">${escapeHtml(sec.subheading)}</div>
              <p class="bs-doc-sec-body">${escapeHtml(sec.body)}</p>
            </article>
          `).join('')}
        </div>
      `;
    }
    if (brandStoryUnifiedPrompt && bs) {
      brandStoryUnifiedPrompt.textContent = bs.unified_prompt || '';
    }

    // -------------------------------------------------------------------------
    // TAB 2: 검색 포털 마케팅 전략
    // -------------------------------------------------------------------------
    const seo = data.seo_marketing;
    if (seoPainPoint && seo) {
      if (seo.visit_reasons && Array.isArray(seo.visit_reasons.reasons)) {
        seoPainPoint.innerHTML = `
          <p class="visit-reason-intro">${escapeHtml(seo.visit_reasons.intro)}</p>
          <div class="visit-reasons-grid">
            ${seo.visit_reasons.reasons.map(r => `
              <div class="visit-reason-item">
                <strong>${escapeHtml(r.title)}</strong>
                <p>${escapeHtml(r.detail)}</p>
              </div>
            `).join('')}
          </div>
        `;
      } else {
        seoPainPoint.textContent = seo.target_analysis || '';
      }
    }

    // 핵심 공략 키워드 TOP 10 (클릭 시 개별 복사)
    if (seoKeywords && seo && Array.isArray(seo.golden_keywords)) {
      seoKeywords.innerHTML = '';
      seo.golden_keywords.slice(0, 10).forEach((keyword, idx) => {
        const chip = document.createElement('div');
        chip.className = 'keyword-chip';
        chip.title = '클릭하여 키워드 복사';
        chip.innerHTML = `<span class="keyword-rank">${String(idx + 1).padStart(2, '0')}</span> <span>${escapeHtml(keyword)}</span>`;
        chip.addEventListener('click', () => {
          copyToClipboardSafe(keyword).then(() => {
            const origHtml = chip.innerHTML;
            chip.innerHTML = `<span class="keyword-rank">복사됨</span> <span>${escapeHtml(keyword)}</span>`;
            setTimeout(() => { chip.innerHTML = origHtml; }, 1200);
          });
        });
        seoKeywords.appendChild(chip);
      });
    }

    // 네이버 플레이스 상위 노출 최적화 체크리스트
    if (placeOptimizationList && seo && Array.isArray(seo.place_optimization)) {
      placeOptimizationList.innerHTML = '';
      seo.place_optimization.forEach(item => {
        const el = document.createElement('div');
        el.className = 'place-opt-card';
        el.innerHTML = `
          <div class="place-opt-head">
            <span class="place-opt-step">${escapeHtml(item.step)}</span>
            <strong>${escapeHtml(item.title)}</strong>
            <span class="place-opt-priority">${escapeHtml(item.priority)}</span>
          </div>
          <p class="place-opt-howto">${escapeHtml(item.howTo)}</p>
          <div class="place-opt-tip"><strong>핵심 팁</strong> · ${escapeHtml(item.tip)}</div>
        `;
        placeOptimizationList.appendChild(el);
      });
    }

    // Search Preview
    if (googlePreviewTitle && seo && seo.meta_tags) {
      googlePreviewTitle.textContent = seo.meta_tags.title || '';
    }
    if (googlePreviewDesc && seo && seo.meta_tags) {
      googlePreviewDesc.textContent = seo.meta_tags.description || '';
    }

    // 키워드 광고 전략 (우선순위 1, 2, 3)
    if (adBudgetBadge) {
      adBudgetBadge.textContent = cleanBudget ? `월 예산 기준: ${cleanBudget}` : '세부키워드 우선순위 추천';
    }
    if (keywordAdStrategy && seo && Array.isArray(seo.keyword_ad_strategy)) {
      keywordAdStrategy.innerHTML = '';
      seo.keyword_ad_strategy.forEach(ad => {
        const card = document.createElement('div');
        card.className = `ad-priority-card rank-${ad.rank}`;
        card.innerHTML = `
          <div class="ad-priority-head">
            <div class="ad-rank-wrap">
              <span class="ad-rank-num">${ad.rank}순위</span>
              <div>
                <span class="ad-rank-badge">${escapeHtml(ad.badge)} · ${escapeHtml(ad.platform)}</span>
                <h5>${escapeHtml(ad.modelName)}</h5>
              </div>
            </div>
            <span class="ad-budget-share">${escapeHtml(ad.budgetShare)}</span>
          </div>
          <p class="ad-reason">${escapeHtml(ad.reason)}</p>
          <div class="ad-sample-kws">
            <span class="ad-kw-label">추천 세부키워드:</span>
            ${(ad.sampleKeywords || []).map(k => `<span class="ad-kw-pill"># ${escapeHtml(k)}</span>`).join('')}
          </div>
          <div class="ad-action-tip">⚡ <strong>운영 팁:</strong> ${escapeHtml(ad.actionTip)}</div>
        `;
        keywordAdStrategy.appendChild(card);
      });
    }

    // 3TAI 5단계 로드맵
    if (seoFunnel && seo && Array.isArray(seo.conversion_funnel)) {
      seoFunnel.innerHTML = '';
      seo.conversion_funnel.forEach((step, idx) => {
        const stepCard = document.createElement('div');
        stepCard.className = 'funnel-step-card';
        stepCard.innerHTML = `
          <div class="step-num">STEP 0${idx + 1}</div>
          <div class="step-name">${escapeHtml(step.step)}</div>
          <p class="step-action">${escapeHtml(step.action)}</p>
        `;
        seoFunnel.appendChild(stepCard);
      });
    }

    // -------------------------------------------------------------------------
    // TAB 3: AI 추천(AEO/GEO) 전략 — AEO 5선 + GEO 5선 (개별 복사 버튼)
    // -------------------------------------------------------------------------
    const aiSearch = data.ai_search_strategy;
    if (aeoStrategyList && aiSearch && Array.isArray(aiSearch.aeo_strategies)) {
      aeoStrategyList.innerHTML = '';
      aiSearch.aeo_strategies.forEach(item => {
        const card = document.createElement('div');
        card.className = 'geo-qa-item aeo-geo-card';
        card.innerHTML = `
          <div class="aeo-card-head">
            <div class="aeo-card-title-wrap">
              <span class="aeo-num-badge">AEO 0${item.num}</span>
              <strong>${escapeHtml(item.title)}</strong>
            </div>
            <button type="button" class="btn-copy-inline aeo-copy-btn">복사</button>
          </div>
          <div class="geo-question">${escapeHtml(item.targetQuestion)}</div>
          <pre class="aeo-copy-preview">${escapeHtml(item.copyText)}</pre>
          <div class="aeo-placement-tip">적용 위치 · ${escapeHtml(item.placementTip)}</div>
        `;
        bindCopyFeedback(card.querySelector('.aeo-copy-btn'), () => item.copyText, '복사 완료');
        aeoStrategyList.appendChild(card);
      });
    }

    if (geoStrategyList && aiSearch && Array.isArray(aiSearch.geo_strategies)) {
      geoStrategyList.innerHTML = '';
      aiSearch.geo_strategies.forEach(item => {
        const cleanGeoTitle = String(item.title || '').replace('(Perplexity · Claude · ChatGPT용)', '(ChatGPT · Gemini 등)');
        const card = document.createElement('div');
        card.className = 'geo-qa-item aeo-geo-card geo-variant';
        card.innerHTML = `
          <div class="aeo-card-head">
            <div class="aeo-card-title-wrap">
              <span class="aeo-num-badge geo">GEO 0${item.num}</span>
              <strong>${escapeHtml(cleanGeoTitle)}</strong>
            </div>
            <button type="button" class="btn-copy-inline geo-copy-btn">복사</button>
          </div>
          <div class="geo-scenario-desc">${escapeHtml(item.scenario)}</div>
          <pre class="aeo-copy-preview">${escapeHtml(item.copyText)}</pre>
          <div class="aeo-placement-tip">AI 인용 포인트 · ${escapeHtml(item.citationPoint)}</div>
        `;
        bindCopyFeedback(card.querySelector('.geo-copy-btn'), () => item.copyText, '복사 완료');
        geoStrategyList.appendChild(card);
      });
    }

    // -------------------------------------------------------------------------
    // TAB 4: SNS 채널별 마케팅 전략 (블로그 · 유튜브 · 인스타그램 · 틱톡 · 당근)
    // -------------------------------------------------------------------------
    const sns = data.sns_channels || data.sitemap_ia;
    if (iaPageList && sns && Array.isArray(sns.pages) && sns.pages.length > 0) {
      iaPageList.innerHTML = '';
      sns.pages.forEach((page, idx) => {
        const cleanPageName = String(page.page_name || '').replace(/^[📝▶️📸🎵🥕]\s*/u, '');
        const btn = document.createElement('button');
        btn.className = `ia-page-btn ${idx === 0 ? 'active' : ''}`;
        btn.innerHTML = `
          <span>${escapeHtml(cleanPageName)}</span>
          <span class="ia-page-arrow">→</span>
        `;
        btn.addEventListener('click', () => {
          document.querySelectorAll('.ia-page-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          renderSelectedPage(page);
        });
        iaPageList.appendChild(btn);
      });
      renderSelectedPage(sns.pages[0]);
    }

    // -------------------------------------------------------------------------
    // TAB 5: 인플루언서 마케팅 전략
    // -------------------------------------------------------------------------
    const inf = data.influencer_marketing;
    if (influencerOverview && inf && inf.overview) {
      influencerOverview.textContent = inf.overview;
    }
    if (inf && Array.isArray(inf.channels)) {
      activeInfluencerFilter = 'all';
      if (influencerFilterBar) {
        influencerFilterBar.querySelectorAll('.inf-filter-btn').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-inf-filter') === 'all');
        });
      }
      renderInfluencerCards(inf.channels, 'all');
    }

    // -------------------------------------------------------------------------
    // TAB 6: AI 마케팅 자동화 구축 (어사이드AI · 피클 기반 브랜드 전용 자동화)
    // -------------------------------------------------------------------------
    const autoData = (data.ai_automation && Array.isArray(data.ai_automation.sns_pipeline))
      ? data.ai_automation
      : getLocalBlueprint(brand, category, idea, region, target, extra.concern || '', extra).ai_automation;
    if (autoData) {
      data.ai_automation = autoData;
    }
    if (autoData) {
      if (automationHeroTitle && autoData.hero_title) {
        automationHeroTitle.textContent = autoData.hero_title;
      }
      if (automationOverview && autoData.overview_html) {
        automationOverview.innerHTML = autoData.overview_html;
      }
      if (automationBlogTitle && autoData.blog_title) {
        automationBlogTitle.textContent = autoData.blog_title;
      }
      if (automationSnsTitle && autoData.sns_title) {
        automationSnsTitle.textContent = autoData.sns_title;
      }
      if (automationPrepGrid && Array.isArray(autoData.prep_items)) {
        automationPrepGrid.innerHTML = autoData.prep_items.map((item) => `
          <div class="auto-prep-card">
            <div class="auto-prep-head">
              <span class="auto-prep-num">${escapeHtml(item.num)}</span>
              <strong>${escapeHtml(item.title)}</strong>
            </div>
            <p class="auto-prep-body">${escapeHtml(item.body)}</p>
            ${item.example ? `<div class="auto-prep-example">${escapeHtml(item.example)}</div>` : ''}
          </div>
        `).join('');
      }
      if (automationRulesGrid) {
        const designLis = (autoData.design_rules || []).map((r) => `<li>${r}</li>`).join('');
        const kwLis = (autoData.keyword_steps || []).map((k) => `<li>${k}</li>`).join('');
        automationRulesGrid.innerHTML = `
          <div class="auto-rule-card">
            <h5>블로그 고정 디자인 &amp; 모바일 가독성 규칙</h5>
            <ul class="auto-rule-list">${designLis}</ul>
          </div>
          <div class="auto-rule-card">
            <h5>데이터 기반 3단계 키워드 선정 &amp; 누적 학습</h5>
            <ul class="auto-rule-list">${kwLis}</ul>
          </div>
        `;
      }
      if (automationSnsPipeline && Array.isArray(autoData.sns_pipeline)) {
        automationSnsPipeline.innerHTML = autoData.sns_pipeline.map((stage) => `
          <div class="auto-sns-stage">
            <div class="auto-sns-stage-head">
              <span class="auto-sns-step-badge">${escapeHtml(stage.step)}</span>
              <strong>${escapeHtml(stage.title)}</strong>
            </div>
            <ul class="auto-sns-points">
              ${(stage.points || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
            </ul>
            ${stage.command ? `<div class="auto-sns-cmd">${escapeHtml(stage.command)}</div>` : ''}
          </div>
        `).join('');
      }
      if (automationPromisesList && Array.isArray(autoData.promises)) {
        automationPromisesList.innerHTML = autoData.promises.map((pr) => `
          <div class="auto-promise-card">
            <span class="auto-promise-num">${escapeHtml(pr.num)}</span>
            <strong>${escapeHtml(pr.title)}</strong>
            <p>${escapeHtml(pr.desc)}</p>
          </div>
        `).join('');
      }
      if (automationMasterPrompt && autoData.master_prompt) {
        automationMasterPrompt.textContent = autoData.master_prompt;
      }
    }

    // 기본 활성 탭: 1번 탭(브랜드 스토리)
    activateDashboardTab('story');
  }

  function renderSelectedPage(page) {
    activePageData = page;
    if (selectedPageTitle) selectedPageTitle.textContent = page.page_name;
    if (selectedPageSlug) selectedPageSlug.textContent = page.url_slug;

    if (!selectedPageSections) return;
    selectedPageSections.innerHTML = '';
    if (page.sections && page.sections.length > 0) {
      page.sections.forEach((sec) => {
        const flowCard = document.createElement('div');
        flowCard.className = 'section-flow-card';
        flowCard.innerHTML = `
          <div class="flow-card-header">
            <span class="flow-card-name">${escapeHtml(sec.name)}</span>
            <button type="button" class="flow-card-step" style="cursor:pointer;" title="클릭하여 프롬프트 복사">프롬프트 복사</button>
          </div>
          <pre class="flow-card-guide prompt-pre">${escapeHtml(sec.guide)}</pre>
        `;
        const copyBadge = flowCard.querySelector('.flow-card-step');
        bindCopyFeedback(copyBadge, () => sec.guide, '복사 완료');
        selectedPageSections.appendChild(flowCard);
      });
    }
  }

  // --- Copy Button Bindings across Tabs ---
  bindCopyFeedback(
    document.getElementById('btn-copy-story-final'),
    () => (generatedData && generatedData.brand_story ? generatedData.brand_story.full_document : ''),
    '브랜드 스토리 복사 완료'
  );
  bindCopyFeedback(
    document.getElementById('btn-copy-story-prompt'),
    () => (generatedData && generatedData.brand_story ? generatedData.brand_story.unified_prompt : ''),
    '통합 프롬프트 복사 완료'
  );
  bindCopyFeedback(
    document.getElementById('btn-copy-visit-reason'),
    () => {
      if (!generatedData || !generatedData.seo_marketing || !generatedData.seo_marketing.visit_reasons) return '';
      const vr = generatedData.seo_marketing.visit_reasons;
      return `[우리 브랜드를 선택해야 하는 이유]\n${vr.intro}\n\n` + vr.reasons.map(r => `■ ${r.title}\n${r.detail}`).join('\n\n');
    },
    '복사 완료'
  );
  bindCopyFeedback(
    document.getElementById('btn-copy-all-keywords'),
    () => (generatedData && generatedData.seo_marketing ? generatedData.seo_marketing.golden_keywords.map((k, i) => `${i + 1}. ${k}`).join('\n') : ''),
    'TOP 10 복사 완료'
  );
  bindCopyFeedback(
    document.getElementById('btn-copy-aeo-all'),
    () => {
      if (!generatedData || !generatedData.ai_search_strategy) return '';
      return '[AEO 노출 전략 TOP 5]\n\n' + generatedData.ai_search_strategy.aeo_strategies.map(a => `■ AEO 0${a.num}. ${a.title}\n${a.copyText}`).join('\n\n');
    },
    'AEO 5선 복사 완료'
  );
  bindCopyFeedback(
    document.getElementById('btn-copy-geo-all'),
    () => {
      if (!generatedData || !generatedData.ai_search_strategy) return '';
      return '[GEO 추천 전략 TOP 5]\n\n' + generatedData.ai_search_strategy.geo_strategies.map(g => `■ GEO 0${g.num}. ${g.title}\n${g.copyText}`).join('\n\n');
    },
    'GEO 5선 복사 완료'
  );
  bindCopyFeedback(
    document.getElementById('btn-copy-automation-prompt'),
    () => {
      const pre = document.getElementById('automation-master-prompt');
      return (generatedData && generatedData.ai_automation && generatedData.ai_automation.master_prompt) || (pre ? pre.textContent : '');
    },
    '자동화 지침서 복사 완료'
  );

  if (btnCopyChannelContent) {
    btnCopyChannelContent.addEventListener('click', () => {
      if (!activePageData || !activePageData.sections) return;
      const fullText = `[${activePageData.page_name}]\n\n` + activePageData.sections.map(s => `■ ${s.name}\n${s.guide}`).join('\n\n');
      copyToClipboardSafe(fullText).then(() => {
        const origText = btnCopyChannelContent.textContent;
        btnCopyChannelContent.textContent = '채널 프롬프트 전체 복사 완료';
        setTimeout(() => { btnCopyChannelContent.textContent = origText; }, 1500);
      });
    });
  }

  // --- High-Tech HUD Animation Sequence ---
  function runHudScan(callback) {
    hudLoading.classList.remove('hidden');

    let progress = 0;
    hudPct.textContent = '0%';
    hudProgressFill.style.width = '0%';

    hudLines.forEach((line, idx) => {
      if (!line) return;
      line.className = 'hud-console-line';
      if (idx === 0) line.classList.add('active');
    });

    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 8) + 6;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);

        hudLines.forEach(line => {
          if (!line) return;
          line.classList.remove('active');
          line.classList.add('done');
        });

        setTimeout(() => {
          hudLoading.classList.add('hidden');
          callback();
        }, 350);
      }

      hudPct.textContent = `${progress}%`;
      hudProgressFill.style.width = `${progress}%`;

      if (progress >= 20 && progress < 45) {
        if (hudLines[0]) hudLines[0].className = 'hud-console-line done';
        if (hudLines[1]) hudLines[1].className = 'hud-console-line active';
      } else if (progress >= 45 && progress < 65) {
        if (hudLines[1]) hudLines[1].className = 'hud-console-line done';
        if (hudLines[2]) hudLines[2].className = 'hud-console-line active';
      } else if (progress >= 65 && progress < 85) {
        if (hudLines[2]) hudLines[2].className = 'hud-console-line done';
        if (hudLines[3]) hudLines[3].className = 'hud-console-line active';
      } else if (progress >= 85 && progress < 100) {
        if (hudLines[3]) hudLines[3].className = 'hud-console-line done';
        if (hudLines[4]) hudLines[4].className = 'hud-console-line active';
      }
    }, 75);
  }

  // --- Form Submission Handler ---
  blueprintForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const brand = (document.getElementById('input-brand')?.value || '').trim();
    const url = (document.getElementById('input-url')?.value || '').trim();
    const concern = (document.getElementById('input-concern')?.value || '').trim();
    const budget = (document.getElementById('input-budget')?.value || '').trim();

    if (!brand) {
      alert('상호명(브랜드명)을 입력해 주세요.');
      document.getElementById('input-brand')?.focus();
      return;
    }
    if (!concern) {
      alert('현재 가장 시급한 고민을 입력해 주세요.');
      document.getElementById('input-concern')?.focus();
      return;
    }
    if (!budget) {
      alert('월 마케팅 예산을 입력해 주세요.');
      document.getElementById('input-budget')?.focus();
      return;
    }

    // 아직 자동 분석을 실행하지 않아 기본 분석 필드가 비어 있으면 자동으로 먼저 분석 실행
    let idea = (document.getElementById('input-idea')?.value || '').trim();
    let strength = (document.getElementById('input-strength')?.value || '').trim();
    let weakness = (document.getElementById('input-weakness')?.value || '').trim();
    let target = (document.getElementById('input-target')?.value || '').trim();

    if (!idea || !strength || !target) {
      await runBusinessAutoAnalysis({ silent: true });
      idea = (document.getElementById('input-idea')?.value || '').trim();
      strength = (document.getElementById('input-strength')?.value || '').trim();
      weakness = (document.getElementById('input-weakness')?.value || '').trim();
      target = (document.getElementById('input-target')?.value || '').trim();
    }

    const category = getResolvedCategory();
    const region = (document.getElementById('input-region')?.value || '').trim() || '핵심 상권 · 온라인 채널';
    const extra = { url, strength, weakness, budget, concern, searchKeywords: analyzedSearchKeywords, reviewInsights: analyzedReviewInsights };

    // Gating for 2nd generation: 1st generation is 100% free for guests!
    const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
    let guestGenCount = parseInt(localStorage.getItem('guest_gen_count') || '0', 10);

    if (!isLoggedIn && guestGenCount >= 1) {
      window.pendingGenerationAction = () => {
        btnGenerate.click();
      };
      showLoginModal('첫 번째 마케팅 전략이 성공적으로 설계되었습니다. 추가 분석 및 무제한 이용을 위해 3초 무료 간편가입을 완료해 주세요.', 'register');
      return;
    }

    const provider = localStorage.getItem('ai_provider') || 'local';
    const geminiKey = localStorage.getItem('gemini_api_key');
    const geminiModel = localStorage.getItem('gemini_model') || 'gemini-3.5-flash-lite';
    const openaiKey = localStorage.getItem('openai_api_key');
    const openaiModel = localStorage.getItem('openai_model') || 'gpt-4o';

    btnGenerate.disabled = true;
    btnGenerate.style.opacity = '0.7';

    // 대기 화면의 멈춘 시계 시침 애니메이션 시작
    const placeholderClock = document.getElementById('placeholder-clock-wrapper');
    if (placeholderClock) {
      placeholderClock.classList.add('clock-running');
    }

    // 멈춘 시계의 시침이 돌아가기 시작하는 모션을 사용자가 확인한 뒤 HUD 스캔 진입
    await new Promise(resolve => setTimeout(resolve, 550));

    runHudScan(async () => {
      try {
        let blueprintResult = null;

        let usedFallbackNotice = '';

        if (provider === 'gemini' && geminiKey) {
          try {
            blueprintResult = await generateWithGemini(geminiKey, geminiModel, brand, category, idea, region, target, concern, extra);
            engineTypeText.textContent = `Active (Gemini AI Engine - ${geminiModel})`;
          } catch (geminiError) {
            console.warn('Gemini API Error, falling back to local engine:', geminiError);
            blueprintResult = getLocalBlueprint(brand, category, idea, region, target, concern, extra);
            engineTypeText.textContent = 'Active (Audrey Local Engine - Fallback)';
            usedFallbackNotice = '직접 연결한 Gemini API 호출에 실패해 기본 맞춤 가이드(로컬 엔진)로 표시되었습니다.';
          }
        } else if (provider === 'openai' && openaiKey) {
          try {
            blueprintResult = await generateWithOpenAI(openaiKey, openaiModel, brand, category, idea, region, target, concern, extra);
            engineTypeText.textContent = `Active (OpenAI AI Engine - ${openaiModel})`;
          } catch (openaiError) {
            console.warn('OpenAI API Error, falling back to local engine:', openaiError);
            blueprintResult = getLocalBlueprint(brand, category, idea, region, target, concern, extra);
            engineTypeText.textContent = 'Active (Audrey Local Engine - Fallback)';
            usedFallbackNotice = '직접 연결한 OpenAI API 호출에 실패해 기본 맞춤 가이드(로컬 엔진)로 표시되었습니다.';
          }
        } else {
          // 보안(#1, #4): 프롬프트는 서버에 고정, 브라우저는 구조화된 입력값 + Bearer 토큰만 전송
          let serverFailMsg = '';
          let serverAuthBlocked = false;
          try {
            const authToken = localStorage.getItem('auth_token') || '';
            const reqHeaders = { 'Content-Type': 'application/json' };
            if (authToken) reqHeaders.Authorization = 'Bearer ' + authToken;
            const srvResp = await fetch(`${getApiBaseUrl()}/api/generate-strategy`, {
              method: 'POST',
              headers: reqHeaders,
              body: JSON.stringify({
                brand,
                url: extra.url || '',
                category,
                region,
                idea,
                strength: extra.strength || '',
                weakness: extra.weakness || '',
                target,
                concern,
                budget: extra.budget || '',
                reviewInsights: analyzedReviewInsights || '',
                searchKeywords: analyzedSearchKeywords || []
              })
            });
            const srvJson = await srvResp.json().catch(() => null);
            if (srvResp.status === 401 && srvJson && srvJson.reason === 'auth_required') {
              serverAuthBlocked = true;
              window.pendingGenerationAction = () => { btnGenerate.click(); };
              showLoginModal(srvJson.message || '무료 비회원 체험(1회)이 완료되었습니다. 3초 무료 회원가입 후 무제한 이용해 보세요.', 'register');
              return;
            }
            if (srvResp.ok && srvJson && srvJson.ok && srvJson.data) {
              const localBase = getLocalBlueprint(brand, category, idea, region, target, concern, extra);
              blueprintResult = mergeWithLocalBlueprint(srvJson.data, localBase);
              engineTypeText.textContent = `Active (Server Gemini AI - ${srvJson.model})`;
            } else if (srvJson && srvJson.message) {
              serverFailMsg = srvJson.message;
            } else if (srvResp.status === 429) {
              serverFailMsg = '요청 한도에 일시적으로 도달했습니다. 잠시 후 다시 시도해 주세요.';
            }
          } catch (srvErr) {
            serverFailMsg = 'AI 서버 연결이 일시적으로 지연되었습니다.';
          }
          if (serverAuthBlocked) return;

          if (!blueprintResult) {
            blueprintResult = getLocalBlueprint(brand, category, idea, region, target, concern, extra);
            engineTypeText.textContent = 'Active (Audrey Local Marketing Engine)';
            usedFallbackNotice = serverFailMsg
              ? `${serverFailMsg} 현재 화면은 기본 맞춤 가이드(로컬 엔진)로 표시되었습니다.`
              : 'AI 서버 응답이 지연되어 기본 맞춤 가이드(로컬 엔진)로 표시되었습니다.';
          }
        }

        if (!blueprintResult) {
          blueprintResult = getLocalBlueprint(brand, category, idea, region, target, concern, extra);
        }

        const aiFallbackBanner = document.getElementById('ai-fallback-notice-banner');
        const aiFallbackText = document.getElementById('ai-fallback-notice-text');
        if (aiFallbackBanner) {
          if (usedFallbackNotice) {
            if (aiFallbackText) aiFallbackText.textContent = usedFallbackNotice;
            aiFallbackBanner.style.display = 'flex';
          } else {
            aiFallbackBanner.style.display = 'none';
          }
        }

        resultsPlaceholder.classList.add('hidden');
        resultsDashboard.classList.remove('hidden');

        renderBlueprint(blueprintResult, brand, category, idea, region, target, extra);
        const archiveRes = addBlueprintToArchive(brand, category, idea, region, target, `${concern} (${budget})`, blueprintResult, extra);
        updateArchiveFullDashboardBanner(Boolean(archiveRes && !archiveRes.saved && archiveRes.reason === 'limit_reached'));
        updateMarketingGiftBanner();

        if (!isLoggedIn) {
          guestGenCount++;
          localStorage.setItem('guest_gen_count', guestGenCount.toString());
        }

        resultsDashboard.scrollIntoView({ behavior: 'smooth' });

      } catch (err) {
        alert(`마케팅 전략 생성 중 에러가 발생했습니다: ${err.message}`);
      } finally {
        const placeholderClockEl = document.getElementById('placeholder-clock-wrapper');
        if (placeholderClockEl) {
          placeholderClockEl.classList.remove('clock-running');
        }
        btnGenerate.disabled = false;
        btnGenerate.style.opacity = '1';
      }
    });
  });

  // --- Copy Strategy JSON to Clipboard ---
  btnCopyJson.addEventListener('click', () => {
    if (!generatedData) return;
    const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
    if (!isLoggedIn) {
      showLoginModal('전체 마케팅 전략 데이터 복사는 무료 회원 전용입니다. 3초 간편가입 후 즉시 이용해 보세요.', 'register');
      return;
    }

    const jsonStr = JSON.stringify(generatedData, null, 2);
    copyToClipboardSafe(jsonStr)
      .then(() => {
        alert('전체 마케팅 전략 데이터가 클립보드에 복사되었습니다!');
      })
      .catch(err => {
        console.error('Failed to copy text: ', err);
      });
  });

  // --- Save to Archive & Export JSON File ---
  btnExportJson.addEventListener('click', () => {
    if (!generatedData) return;
    const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
    if (!isLoggedIn) {
      window.pendingSaveArchive = true;
      showLoginModal('분석한 마케팅 전략이 사라지지 않도록 대표님 계정 보관함(무료 최대 3개)에 안전하게 저장하세요. 무료 회원가입 후 언제든 다시 불러올 수 있습니다.', 'register');
      return;
    }

    const brand = (document.getElementById('input-brand')?.value || '오드리고깃집').trim();
    const url = (document.getElementById('input-url')?.value || '').trim();
    const category = getResolvedCategory();
    const idea = (document.getElementById('input-idea')?.value || '').trim();
    const strength = (document.getElementById('input-strength')?.value || '').trim();
    const region = (document.getElementById('input-region')?.value || '').trim();
    const target = (document.getElementById('input-target')?.value || '').trim();
    const concern = (document.getElementById('input-concern')?.value || '').trim();
    const budget = (document.getElementById('input-budget')?.value || '').trim();

    const saveRes = addBlueprintToArchive(brand, category, idea, region, target, `${concern} (${budget})`, generatedData, { url, strength, concern, budget });
    if (saveRes && !saveRes.saved && saveRes.reason === 'limit_reached') {
      updateArchiveFullDashboardBanner(true);
      openArchiveModalWithLimitNotice();
      return;
    }
    const quotaMsg = isProUser()
      ? `현재 ${saveRes.count}개 보관 중 · Pro 무제한`
      : `무료 보관함 ${saveRes.count}/${FREE_ARCHIVE_LIMIT}개 사용 중`;
    alert(`'${brand}' 마케팅 전략이 상단 [보관함]에 안전하게 저장되었습니다. (${quotaMsg})`);
  });

  // --- Export Marketing Strategy PDF Report (Full 6-Chapter Executive A4 Edition) ---
  function decodeBasicEntities(s) {
    return String(s || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function formatPdfRichText(raw) {
    if (raw == null) return '';
    let str = String(raw);
    const tokens = [];
    const stash = (html) => {
      const key = `%%PDFTOK${tokens.length}%%`;
      tokens.push(html);
      return key;
    };
    str = str
      .replace(/<br\s*\/?>/gi, () => stash('<br>'))
      .replace(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi, (_, inner) => stash(`<strong>${escapeHtml(decodeBasicEntities(stripHtmlTags(inner)))}</strong>`))
      .replace(/<b\b[^>]*>([\s\S]*?)<\/b>/gi, (_, inner) => stash(`<strong>${escapeHtml(decodeBasicEntities(stripHtmlTags(inner)))}</strong>`))
      .replace(/<sup\b[^>]*>([\s\S]*?)<\/sup>/gi, (_, inner) => stash(`<sup class="tai-sup">${escapeHtml(decodeBasicEntities(stripHtmlTags(inner)))}</sup>`));
    str = escapeHtml(decodeBasicEntities(str));
    str = str.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    str = str.replace(/%%PDFTOK(\d+)%%/g, (_, idx) => tokens[Number(idx)] || '');
    return str;
  }

  function formatPdfDate(dateObj) {
    const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}.${m}.${day}`;
  }

  function cleanPdfChannelTitle(raw) {
    return String(raw || '').replace(/^[📝▶️📸🎵🥕⚡✨🎯🔥💡📌📊]+\s*/u, '').trim();
  }

  function buildPrintReportHtml(data, meta) {
    const brandVal = meta.brand || '우리 브랜드';
    const categoryVal = meta.category || '맞춤 업종';
    const ideaVal = meta.idea || '-';
    const regionVal = meta.region || '전국 / 온라인';
    const urlVal = meta.url || '';
    const strengthVal = meta.strength || '-';
    const weaknessVal = meta.weakness || '';
    const targetVal = meta.target || '-';
    const concernVal = meta.concern || '맞춤 마케팅 성장';
    const budgetVal = meta.budget || '맞춤 배분';
    const reportDate = formatPdfDate(meta.generatedAt);

    const localFallback = getLocalBlueprint(brandVal, categoryVal, ideaVal, regionVal, targetVal, concernVal, {
      url: urlVal,
      strength: strengthVal,
      weakness: weaknessVal,
      concern: concernVal,
      budget: budgetVal
    });

    const bs = (data.brand_story && Array.isArray(data.brand_story.sections) && data.brand_story.sections.length > 0)
      ? data.brand_story
      : localFallback.brand_story;
    const seo = (data.seo_marketing && Array.isArray(data.seo_marketing.golden_keywords))
      ? data.seo_marketing
      : localFallback.seo_marketing;
    const aiSearch = (data.ai_search_strategy && Array.isArray(data.ai_search_strategy.aeo_strategies))
      ? data.ai_search_strategy
      : localFallback.ai_search_strategy;
    const sns = (data.sns_channels && Array.isArray(data.sns_channels.pages) && data.sns_channels.pages.length > 0)
      ? data.sns_channels
      : ((data.sitemap_ia && Array.isArray(data.sitemap_ia.pages) && data.sitemap_ia.pages.length > 0)
        ? data.sitemap_ia
        : localFallback.sns_channels);
    const inf = (data.influencer_marketing && Array.isArray(data.influencer_marketing.channels) && data.influencer_marketing.channels.length > 0)
      ? data.influencer_marketing
      : localFallback.influencer_marketing;
    const autoData = (data.ai_automation && Array.isArray(data.ai_automation.sns_pipeline) && data.ai_automation.sns_pipeline.length > 0)
      ? data.ai_automation
      : localFallback.ai_automation;

    const symbolSvg = `
      <svg class="pdf-brand-symbol" viewBox="0 0 100 92" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="pdf-mm-grad" x1="8" y1="68" x2="92" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#5B3CF6"/>
            <stop offset="48%" stop-color="#2975EC"/>
            <stop offset="100%" stop-color="#14C0A3"/>
          </linearGradient>
        </defs>
        <polyline points="13.7,74.4 28.6,30.9 50.4,67.9 73.5,35.5 86.9,74.4" stroke="url(#pdf-mm-grad)" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <circle cx="13.7" cy="74.4" r="7.4" fill="url(#pdf-mm-grad)"/>
        <circle cx="28.6" cy="30.9" r="7.4" fill="url(#pdf-mm-grad)"/>
        <circle cx="50.4" cy="67.9" r="7.4" fill="url(#pdf-mm-grad)"/>
        <circle cx="86.9" cy="74.4" r="7.4" fill="url(#pdf-mm-grad)"/>
        <circle cx="28.6" cy="30.9" r="3.2" fill="#ffffff"/>
        <circle cx="50.4" cy="67.9" r="3.2" fill="#ffffff"/>
        <circle cx="86.9" cy="74.4" r="3.2" fill="#ffffff"/>
        <path fill-rule="evenodd" fill="url(#pdf-mm-grad)" d="M 76 41.2 C 74.7 41.2 65 28.2 65 20 A 11 11 0 1 1 87 20 C 87 28.2 77.3 41.2 76 41.2 Z M 76 15.1 A 4.9 4.9 0 1 0 76 24.9 A 4.9 4.9 0 1 0 76 15.1 Z"/>
      </svg>
    `;

    // Profile rows for cover table
    const profileRows = [
      { label: '상호명 (브랜드명)', value: brandVal },
      { label: '업종 / 상권·채널', value: `${categoryVal}  ·  ${regionVal}` },
      { label: '주력 상품 · 서비스', value: ideaVal },
      ...(urlVal ? [{ label: '공식 링크', value: urlVal }] : []),
      { label: '강점 및 차별점', value: strengthVal },
      ...(weaknessVal ? [{ label: '단점 및 보완 포인트', value: weaknessVal }] : []),
      { label: '핵심 타겟 고객', value: targetVal },
      { label: '현재 시급한 고민', value: concernVal },
      { label: '월 마케팅 예산', value: budgetVal }
    ];

    const profileRowsHtml = profileRows.map(row => `
      <tr>
        <th>${escapeHtml(row.label)}</th>
        <td>${escapeHtml(row.value)}</td>
      </tr>
    `).join('');

    const headlineQuote = bs.headline || (seo.meta_tags && seo.meta_tags.title) || `${brandVal} 맞춤형 실전 마케팅 전략 설계도`;

    // CHAPTER 01: Brand Story
    const storySectionsHtml = (bs.sections || []).map((sec, idx) => `
      <article class="pdf-card pdf-story-card">
        <div class="pdf-story-head">
          <span class="pdf-step-pill">${String(idx + 1).padStart(2, '0')}</span>
          <div>
            <h4 class="pdf-card-title">${escapeHtml(sec.heading)}</h4>
            ${sec.subheading ? `<div class="pdf-story-sub">${escapeHtml(sec.subheading)}</div>` : ''}
          </div>
        </div>
        <div class="pdf-body-text pdf-preline">${formatPdfRichText(sec.body)}</div>
      </article>
    `).join('');

    const storyPromptHtml = bs.unified_prompt ? `
      <div class="pdf-subsection">
        <h3 class="pdf-subsection-title">1-2. 브랜드 스토리 통합 마스터 프롬프트</h3>
        <p class="pdf-subsection-desc">아래 통합 프롬프트를 복사해 <strong>ChatGPT · Gemini · Claude</strong>에 붙여넣고 구체적인 에피소드·수치만 보완하면 다양한 톤앤매너의 브랜드 스토리를 무제한 확장할 수 있습니다.</p>
        <pre class="pdf-prompt-box">${escapeHtml(bs.unified_prompt)}</pre>
      </div>
    ` : '';

    // CHAPTER 02: Search Portal Marketing
    const visitReasons = seo.visit_reasons || {};
    const visitReasonList = Array.isArray(visitReasons.reasons) ? visitReasons.reasons : [];
    const visitReasonsHtml = `
      <div class="pdf-subsection">
        <h3 class="pdf-subsection-title">2-1. 우리 브랜드를 선택해야 하는 이유</h3>
        ${(visitReasons.intro || seo.target_analysis) ? `<div class="pdf-callout-neutral">${formatPdfRichText(visitReasons.intro || seo.target_analysis)}</div>` : ''}
        ${visitReasonList.length > 0 ? `
          <div class="pdf-grid-3">
            ${visitReasonList.map((r, i) => `
              <div class="pdf-mini-card">
                <div class="pdf-mini-num">REASON 0${i + 1}</div>
                <div class="pdf-mini-title">${escapeHtml(r.title)}</div>
                <p class="pdf-mini-desc">${formatPdfRichText(r.detail)}</p>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;

    const keywordsList = (seo.golden_keywords || []).slice(0, 10);
    const keywordsHtml = `
      <div class="pdf-subsection">
        <h3 class="pdf-subsection-title">2-2. 핵심 공략 추천 후보 키워드 TOP 10</h3>
        <p class="pdf-subsection-desc">브랜드·업종 분석 기반 추천 후보 키워드입니다. 실제 월간 검색량과 경쟁강도는 <strong>네이버 검색광고(네이버 애즈) · 구글 애즈 키워드 플래너</strong>에서 조회 후 최종 확정하세요.</p>
        <div class="pdf-keyword-grid">
          ${keywordsList.map((kw, i) => `
            <div class="pdf-keyword-item">
              <span class="pdf-kw-rank">${String(i + 1).padStart(2, '0')}</span>
              <span class="pdf-kw-text">${escapeHtml(kw)}</span>
            </div>
          `).join('')}
        </div>
        <div class="pdf-tip-banner">
          <strong>매출 올리는 키워드 3단계 추출법:</strong>
          ① 네이버·구글 검색창 자동완성어 및 하단 연관검색어 수집 →
          ② 네이버 애즈 [도구 &gt; 키워드 도구]에서 월 검색량 500~3,000건·경쟁강도 낮음/중간 세부키워드 선별 →
          ③ 구글 애즈 키워드 플래너로 유튜브·구글 확장 트렌드 교차 확인
        </div>
      </div>
    `;

    const metaPreviewHtml = (seo.meta_tags && (seo.meta_tags.title || seo.meta_tags.description)) ? `
      <div class="pdf-subsection">
        <h3 class="pdf-subsection-title">2-3. 검색 결과 노출 미리보기 (SEO 메타 태그 기준)</h3>
        <div class="pdf-serp-preview">
          <div class="pdf-serp-url">${escapeHtml(urlVal || `https://marketingmap.co.kr/${brandVal.replace(/\s+/g, '-')}`)}</div>
          <div class="pdf-serp-title">${escapeHtml(seo.meta_tags.title || '')}</div>
          <div class="pdf-serp-desc">${escapeHtml(seo.meta_tags.description || '')}</div>
        </div>
      </div>
    ` : '';

    const placeOptList = Array.isArray(seo.place_optimization) ? seo.place_optimization : [];
    const placeOptHtml = placeOptList.length > 0 ? `
      <div class="pdf-subsection">
        <h3 class="pdf-subsection-title">2-4. 네이버 플레이스 상위 노출 최적화 5단계</h3>
        <p class="pdf-subsection-desc">네이버 플레이스 순위는 <strong>정확도(키워드 일치) · 인기도(저장·리뷰·클릭) · 최신성(소식·정보 업데이트)</strong>으로 결정됩니다.</p>
        <div class="pdf-stack">
          ${placeOptList.map((p, idx) => `
            <div class="pdf-card pdf-compact-card">
              <div class="pdf-card-head-row">
                <div class="pdf-card-head-left">
                  <span class="pdf-step-pill">${escapeHtml(p.step || String(idx + 1).padStart(2, '0'))}</span>
                  <h4 class="pdf-card-title">${escapeHtml(p.title)}</h4>
                </div>
                ${p.priority ? `<span class="pdf-badge-orange">${escapeHtml(p.priority)}</span>` : ''}
              </div>
              <p class="pdf-body-text">${formatPdfRichText(p.howTo)}</p>
              ${p.tip ? `<div class="pdf-inline-tip"><strong>핵심 팁</strong> · ${formatPdfRichText(p.tip)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    const adStrategyList = Array.isArray(seo.keyword_ad_strategy) ? seo.keyword_ad_strategy : [];
    const adStrategyHtml = adStrategyList.length > 0 ? `
      <div class="pdf-subsection">
        <h3 class="pdf-subsection-title">2-5. 키워드 광고 우선순위 전략 (월 예산 기준: ${escapeHtml(budgetVal)})</h3>
        <div class="pdf-stack">
          ${adStrategyList.map(ad => `
            <div class="pdf-card pdf-ad-card">
              <div class="pdf-card-head-row">
                <div class="pdf-card-head-left">
                  <span class="pdf-rank-pill">${escapeHtml(ad.rank)}순위</span>
                  <div>
                    <div class="pdf-meta-kicker">${escapeHtml(ad.badge || '')}${ad.platform ? ` · ${escapeHtml(ad.platform)}` : ''}</div>
                    <h4 class="pdf-card-title">${escapeHtml(ad.modelName)}</h4>
                  </div>
                </div>
                ${ad.budgetShare ? `<span class="pdf-badge-dark">${escapeHtml(ad.budgetShare)}</span>` : ''}
              </div>
              <p class="pdf-body-text">${formatPdfRichText(ad.reason)}</p>
              ${Array.isArray(ad.sampleKeywords) && ad.sampleKeywords.length > 0 ? `
                <div class="pdf-pill-row">
                  <span class="pdf-pill-label">추천 세부키워드</span>
                  ${ad.sampleKeywords.map(k => `<span class="pdf-tag-chip"># ${escapeHtml(k)}</span>`).join('')}
                </div>
              ` : ''}
              ${ad.actionTip ? `<div class="pdf-inline-tip"><strong>운영 팁</strong> · ${formatPdfRichText(ad.actionTip)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    const funnelList = Array.isArray(seo.conversion_funnel) ? seo.conversion_funnel : [];
    const funnelHtml = funnelList.length > 0 ? `
      <div class="pdf-subsection">
        <h3 class="pdf-subsection-title">2-6. 이영현 교수의 소비자 심리 5단계 마케팅 로드맵 3<sup class="tai-sup">T</sup>AI 전략</h3>
        <div class="pdf-3tai-manifesto">
          <div class="pdf-3tai-head">
            <span class="pdf-badge-dark">3<sup class="tai-sup">T</sup>AI 전략</span>
            <strong>Trigger(계기) → Target(목표) → Thinking(생각) → Action(실행) → Introspection(자기성찰)</strong>
          </div>
          <p class="pdf-body-text">
            소비자는 어떤 <strong>계기(Trigger)</strong>를 통해 <strong>목표(Target)</strong> 의식이 생기고, 목표를 이루기 위해 <strong>AI · 검색포털</strong>로 비교·검증하는 <strong>생각(Thinking)</strong> 과정을 거쳐 <strong>구매(Action)</strong>에 이릅니다.
            구매 후 만족도에 따라 <strong>자기성찰(Introspection)</strong>을 거치며 지인 추천·후기(선플) 또는 악플로 표출됩니다.
            <span class="pdf-book-ref">(참고 도서: 이영현 교수 저서 『동두천 장미미용실』)</span>
          </p>
        </div>
        <div class="pdf-stack">
          ${funnelList.map((st, idx) => `
            <div class="pdf-card pdf-funnel-card">
              <div class="pdf-funnel-head">
                <span class="pdf-step-pill dark">STEP 0${idx + 1}</span>
                <h4 class="pdf-card-title">${escapeHtml(st.step)}</h4>
              </div>
              <p class="pdf-body-text">${formatPdfRichText(st.action)}</p>
            </div>
          `).join('')}
        </div>
      </div>
    ` : '';

    // CHAPTER 03: AI Search (AEO 5 + GEO 5)
    const aeoList = Array.isArray(aiSearch.aeo_strategies) ? aiSearch.aeo_strategies : [];
    const geoList = Array.isArray(aiSearch.geo_strategies) ? aiSearch.geo_strategies : [];

    const aeoCardsHtml = aeoList.map((item, idx) => `
      <article class="pdf-card pdf-aeo-card">
        <div class="pdf-card-head-row">
          <div class="pdf-card-head-left">
            <span class="pdf-badge-orange">AEO 0${escapeHtml(item.num || idx + 1)}</span>
            <h4 class="pdf-card-title">${escapeHtml(item.title)}</h4>
          </div>
        </div>
        ${item.targetQuestion ? `<div class="pdf-qa-question"><strong>고객 질문:</strong> ${escapeHtml(item.targetQuestion)}</div>` : ''}
        <pre class="pdf-prompt-box">${escapeHtml(item.copyText || '')}</pre>
        ${item.placementTip ? `<div class="pdf-inline-tip"><strong>적용 위치</strong> · ${formatPdfRichText(item.placementTip)}</div>` : ''}
      </article>
    `).join('');

    const geoCardsHtml = geoList.map((item, idx) => {
      const cleanGeoTitle = String(item.title || '').replace('(Perplexity · Claude · ChatGPT용)', '(ChatGPT · Gemini 등)');
      return `
        <article class="pdf-card pdf-geo-card">
          <div class="pdf-card-head-row">
            <div class="pdf-card-head-left">
              <span class="pdf-badge-blue">GEO 0${escapeHtml(item.num || idx + 1)}</span>
              <h4 class="pdf-card-title">${escapeHtml(cleanGeoTitle)}</h4>
            </div>
          </div>
          ${item.scenario ? `<div class="pdf-qa-scenario">${escapeHtml(item.scenario)}</div>` : ''}
          <pre class="pdf-prompt-box geo">${escapeHtml(item.copyText || '')}</pre>
          ${item.citationPoint ? `<div class="pdf-inline-tip blue"><strong>AI 인용 포인트</strong> · ${formatPdfRichText(item.citationPoint)}</div>` : ''}
        </article>
      `;
    }).join('');

    // CHAPTER 04: SNS 5 Channels
    const snsPages = Array.isArray(sns.pages) ? sns.pages : [];
    const snsChannelsHtml = snsPages.map((page, pIdx) => {
      const chName = cleanPdfChannelTitle(page.page_name);
      const sectionsHtml = (page.sections || []).map(sec => `
        <div class="pdf-sns-prompt-card">
          <div class="pdf-sns-prompt-head">${escapeHtml(sec.name)}</div>
          <pre class="pdf-prompt-box">${formatPdfRichText(sec.guide || '')}</pre>
        </div>
      `).join('');
      return `
        <div class="pdf-sns-channel-block${pIdx > 0 ? ' pdf-channel-break' : ''}">
          <div class="pdf-channel-banner">
            <div>
              <span class="pdf-channel-num">SNS CHANNEL 0${pIdx + 1}</span>
              <h3 class="pdf-channel-name">${escapeHtml(chName)}</h3>
            </div>
            ${page.url_slug ? `<span class="pdf-channel-slug">${escapeHtml(page.url_slug)}</span>` : ''}
          </div>
          ${sectionsHtml}
        </div>
      `;
    }).join('');

    // CHAPTER 05: Influencer Marketing (4 Channels + FTC Notice + Full Templates)
    const infChannels = Array.isArray(inf.channels) ? inf.channels : [];
    const infChannelsHtml = infChannels.map((ch, idx) => `
      <article class="pdf-inf-channel-block${idx > 0 ? ' pdf-channel-break' : ''}">
        <div class="pdf-inf-header">
          <div>
            ${ch.badge ? `<div class="pdf-meta-kicker orange">${escapeHtml(ch.badge)}</div>` : ''}
            <h3 class="pdf-inf-title">${escapeHtml(ch.title)}</h3>
            ${ch.subtitle ? `<p class="pdf-inf-sub">${escapeHtml(ch.subtitle)}</p>` : ''}
          </div>
          ${ch.budgetTip ? `<div class="pdf-inf-budget"><strong>권장 운영:</strong> ${escapeHtml(ch.budgetTip)}</div>` : ''}
        </div>
        <div class="pdf-grid-2">
          <div class="pdf-sub-panel">
            <h4 class="pdf-sub-panel-title">실전 활용 전략</h4>
            <ul class="pdf-bullet-list">
              ${(ch.howToUse || []).map(x => `<li>${formatPdfRichText(x)}</li>`).join('')}
            </ul>
          </div>
          <div class="pdf-sub-panel">
            <h4 class="pdf-sub-panel-title">선별 기준 및 필수 가이드라인</h4>
            <ul class="pdf-bullet-list">
              ${(ch.selectionCriteria || []).map(x => `<li><strong>[선별]</strong> ${formatPdfRichText(x)}</li>`).join('')}
              ${(ch.guidelines || []).map(x => `<li><strong>[가이드]</strong> ${formatPdfRichText(x)}</li>`).join('')}
            </ul>
          </div>
        </div>
        ${ch.templateText ? `
          <div class="pdf-template-wrap">
            <div class="pdf-template-title">${escapeHtml(ch.templateTitle || '실전 섭외 · 운영 템플릿')}</div>
            <pre class="pdf-prompt-box">${escapeHtml(ch.templateText)}</pre>
          </div>
        ` : ''}
      </article>
    `).join('');

    // CHAPTER 06: AI Marketing Automation (Aside AI · Pickle)
    const prepItemsHtml = (autoData.prep_items || []).map(item => `
      <div class="pdf-card pdf-compact-card">
        <div class="pdf-card-head-left" style="margin-bottom:4pt;">
          <span class="pdf-step-pill">${escapeHtml(item.num)}</span>
          <h4 class="pdf-card-title">${escapeHtml(item.title)}</h4>
        </div>
        <p class="pdf-body-text">${formatPdfRichText(item.body)}</p>
        ${item.example ? `<div class="pdf-example-cmd">${escapeHtml(item.example)}</div>` : ''}
      </div>
    `).join('');

    const designRulesHtml = (autoData.design_rules || []).map(r => `<li>${formatPdfRichText(r)}</li>`).join('');
    const keywordStepsHtml = (autoData.keyword_steps || []).map(k => `<li>${formatPdfRichText(k)}</li>`).join('');

    const snsPipelineHtml = (autoData.sns_pipeline || []).map(stage => `
      <div class="pdf-card pdf-compact-card">
        <div class="pdf-card-head-left" style="margin-bottom:4pt;">
          <span class="pdf-badge-dark">${escapeHtml(stage.step)}</span>
          <h4 class="pdf-card-title">${escapeHtml(stage.title)}</h4>
        </div>
        <ul class="pdf-bullet-list">
          ${(stage.points || []).map(pt => `<li>${formatPdfRichText(pt)}</li>`).join('')}
        </ul>
        ${stage.command ? `<div class="pdf-example-cmd">${escapeHtml(stage.command)}</div>` : ''}
      </div>
    `).join('');

    const promisesHtml = (autoData.promises || []).map(pr => `
      <div class="pdf-promise-item">
        <span class="pdf-promise-badge">${escapeHtml(pr.num)}</span>
        <div class="pdf-promise-title">${escapeHtml(pr.title)}</div>
        <div class="pdf-promise-desc">${escapeHtml(pr.desc)}</div>
      </div>
    `).join('');

    return `
      <div class="pdf-document">
        <!-- ==================== COVER PAGE ==================== -->
        <section class="pdf-cover">
          <div class="pdf-cover-top">
            <div class="pdf-cover-brand">
              ${symbolSvg}
              <div>
                <div class="pdf-cover-brand-name">MARKETINGMAP</div>
                <div class="pdf-cover-brand-sub">AI MARKETING BLUEPRINT STUDIO</div>
              </div>
            </div>
            <div class="pdf-cover-date">
              <span>발행일</span>
              <strong>${escapeHtml(reportDate)}</strong>
            </div>
          </div>

          <div class="pdf-cover-accent-rule"></div>

          <div class="pdf-cover-hero">
            <div class="pdf-cover-kicker">${escapeHtml(categoryVal)} · CUSTOM STRATEGY REPORT</div>
            <h1 class="pdf-cover-title">${escapeHtml(brandVal)}</h1>
            <div class="pdf-cover-subtitle">맞춤형 실전 마케팅 종합 전략서</div>
            <blockquote class="pdf-cover-quote">“ ${escapeHtml(headlineQuote)} ”</blockquote>
          </div>

          <div class="pdf-cover-profile">
            <div class="pdf-cover-section-label">BRAND PROFILE SUMMARY · 브랜드 기본 진단 프로필</div>
            <table class="pdf-profile-table">
              <tbody>${profileRowsHtml}</tbody>
            </table>
          </div>

          <div class="pdf-cover-toc">
            <div class="pdf-cover-section-label">REPORT CONTENTS · 전체 전략서 목차 (6대 핵심 영역)</div>
            <div class="pdf-toc-grid">
              <div class="pdf-toc-item"><span>01</span><div><strong>브랜드 스토리</strong><small>완성형 소개 문서 · 통합 마스터 프롬프트</small></div></div>
              <div class="pdf-toc-item"><span>02</span><div><strong>검색 포털 마케팅 전략</strong><small>선택 이유 · TOP 10 키워드 · 플레이스 · 광고 · 3<sup class="tai-sup">T</sup>AI</small></div></div>
              <div class="pdf-toc-item"><span>03</span><div><strong>AI 추천(AEO · GEO) 전략</strong><small>즉답 노출 AEO 5선 · 생성형 AI 추천 GEO 5선</small></div></div>
              <div class="pdf-toc-item"><span>04</span><div><strong>SNS 채널별 마케팅 전략</strong><small>블로그 · 유튜브 · 인스타그램 · 틱톡 · 당근 프롬프트</small></div></div>
              <div class="pdf-toc-item"><span>05</span><div><strong>인플루언서 마케팅 전략</strong><small>블로그 체험단 · 인스타 · 유튜버 · PPL &amp; 섭외 템플릿</small></div></div>
              <div class="pdf-toc-item"><span>06</span><div><strong>AI 마케팅 자동화 구축</strong><small>어사이드AI · 피클 블로그/SNS 자동화 &amp; 마스터 지침서</small></div></div>
            </div>
          </div>

          <div class="pdf-cover-footer">
            <div>Designed by <strong>AI Assistant Audrey</strong> (이영현 교수 30년 실전 노하우 기반)</div>
            <div>MarketingMap Studio · marketingmap.co.kr</div>
          </div>
        </section>

        <!-- ==================== CHAPTER 01: BRAND STORY ==================== -->
        <section class="pdf-chapter">
          <header class="pdf-chapter-header">
            <div class="pdf-chapter-meta">
              <span class="pdf-chapter-num">CHAPTER 01</span>
              <span class="pdf-chapter-brand">${escapeHtml(brandVal)} · MARKETING BLUEPRINT</span>
            </div>
            <h2 class="pdf-chapter-title">브랜드 스토리 (Brand Story)</h2>
            <p class="pdf-chapter-lead">홈페이지 · 네이버 스마트플레이스 · 공식 블로그 소개글에 바로 적용하는 완성형 브랜드 스토리와 확장용 통합 마스터 프롬프트입니다.</p>
          </header>

          <div class="pdf-subsection">
            <h3 class="pdf-subsection-title">1-1. 바로 복사해 쓰는 브랜드 스토리 완성본</h3>
            ${bs.headline ? `<div class="pdf-story-headline">${escapeHtml(bs.headline)}</div>` : ''}
            <div class="pdf-stack">${storySectionsHtml}</div>
          </div>

          ${storyPromptHtml}
        </section>

        <!-- ==================== CHAPTER 02: SEARCH PORTAL ==================== -->
        <section class="pdf-chapter">
          <header class="pdf-chapter-header">
            <div class="pdf-chapter-meta">
              <span class="pdf-chapter-num">CHAPTER 02</span>
              <span class="pdf-chapter-brand">${escapeHtml(brandVal)} · SEARCH PORTAL MARKETING</span>
            </div>
            <h2 class="pdf-chapter-title">검색 포털 마케팅 전략</h2>
            <p class="pdf-chapter-lead">네이버·구글 검색 유입을 실제 문의와 매출로 전환하는 브랜드 강점, 핵심 키워드, 플레이스 최적화, 광고 우선순위 및 3<sup class="tai-sup">T</sup>AI 로드맵입니다.</p>
          </header>

          ${visitReasonsHtml}
          ${keywordsHtml}
          ${metaPreviewHtml}
          ${placeOptHtml}
          ${adStrategyHtml}
          ${funnelHtml}
        </section>

        <!-- ==================== CHAPTER 03: AI SEARCH (AEO / GEO) ==================== -->
        <section class="pdf-chapter">
          <header class="pdf-chapter-header">
            <div class="pdf-chapter-meta">
              <span class="pdf-chapter-num">CHAPTER 03</span>
              <span class="pdf-chapter-brand">${escapeHtml(brandVal)} · AI SEARCH OPTIMIZATION</span>
            </div>
            <h2 class="pdf-chapter-title">AI 추천(AEO · GEO) 전략</h2>
            <p class="pdf-chapter-lead">ChatGPT · Gemini · 네이버 AI 브리핑 · Perplexity가 고객의 추천 질문에 우리 브랜드를 1순위로 인용·추천하도록 설계된 문답 10선입니다.</p>
          </header>

          <div class="pdf-steps-bar">
            <div class="pdf-steps-bar-item"><strong>STEP 01</strong><span>실제 주소·가격·영업시간 등 팩트 수치만 보완</span></div>
            <div class="pdf-steps-bar-item"><strong>STEP 02</strong><span>플레이스 상세설명 · 블로그 Q&amp;A · 홈페이지 FAQ · SNS 고정글에 등록</span></div>
            <div class="pdf-steps-bar-item"><strong>STEP 03</strong><span>첫 문장 결론 선제시 + 객관적 수치·위치·차별점 유지</span></div>
          </div>

          <div class="pdf-subsection">
            <h3 class="pdf-subsection-title">3-1. AEO (Answer Engine Optimization) 노출 전략 5선</h3>
            <p class="pdf-subsection-desc">고객이 AI와 검색창에 던지는 질문에 <strong>즉답(Direct Answer)</strong> 형태로 1순위 노출되도록 설계된 문답 콘텐츠 5선입니다.</p>
            <div class="pdf-stack">${aeoCardsHtml}</div>
          </div>

          <div class="pdf-subsection pdf-channel-break">
            <h3 class="pdf-subsection-title">3-2. GEO (Generative Engine Optimization) 추천 전략 5선</h3>
            <p class="pdf-subsection-desc">ChatGPT · Gemini 등 생성형 AI가 <strong>"어디가 제일 좋아? 추천해 줘"</strong>라는 질문에 우리 브랜드를 1순위 후보로 인용하도록 만드는 5가지 전략 문구입니다.</p>
            <div class="pdf-stack">${geoCardsHtml}</div>
          </div>
        </section>

        <!-- ==================== CHAPTER 04: SNS 5 CHANNELS ==================== -->
        <section class="pdf-chapter">
          <header class="pdf-chapter-header">
            <div class="pdf-chapter-meta">
              <span class="pdf-chapter-num">CHAPTER 04</span>
              <span class="pdf-chapter-brand">${escapeHtml(brandVal)} · SNS CHANNELS PLAYBOOK</span>
            </div>
            <h2 class="pdf-chapter-title">SNS 채널별 마케팅 전략 (5대 채널 프롬프트)</h2>
            <p class="pdf-chapter-lead">블로그 · 유튜브 · 인스타그램 · 틱톡 · 당근 5대 채널의 계정 세팅, 30일 기획표, 원고·대본 제작을 즉시 실행하는 AI 마스터 프롬프트입니다.</p>
          </header>

          <div class="pdf-ai-role-grid">
            <div class="pdf-ai-role"><strong>ChatGPT</strong><span>기획 · 대본 · 카피 · 프로모션 다각도 생성</span></div>
            <div class="pdf-ai-role"><strong>Google Gemini</strong><span>검색 트렌드 · 멀티모달 · 지역 상권 기반 기획</span></div>
            <div class="pdf-ai-role"><strong>Claude</strong><span>자연스러운 한국어 블로그(AEO·GEO) 장문 칼럼</span></div>
            <div class="pdf-ai-role"><strong>Perplexity</strong><span>최신 통계·사례 리서치 및 출처 기반 GEO 보강</span></div>
            <div class="pdf-ai-role"><strong>뤼튼 (Wrtn)</strong><span>플레이스 소개글·블로그·당근 한국형 문구 다듬기</span></div>
            <div class="pdf-ai-role"><strong>Vrew · 미리캔버스</strong><span>AI 쇼츠·릴스 자동 자막 편집 및 카드뉴스·썸네일</span></div>
          </div>

          ${snsChannelsHtml}
        </section>

        <!-- ==================== CHAPTER 05: INFLUENCER MARKETING ==================== -->
        <section class="pdf-chapter">
          <header class="pdf-chapter-header">
            <div class="pdf-chapter-meta">
              <span class="pdf-chapter-num">CHAPTER 05</span>
              <span class="pdf-chapter-brand">${escapeHtml(brandVal)} · INFLUENCER &amp; VIRAL STRATEGY</span>
            </div>
            <h2 class="pdf-chapter-title">인플루언서 마케팅 전략</h2>
            <p class="pdf-chapter-lead">검색 노출 → 신뢰 검증 → 실제 매출 전환으로 이어지는 4대 인플루언서 채널(블로그 체험단 · 인스타그램 · 유튜버 · PPL) 실전 가이드와 섭외 템플릿입니다.</p>
          </header>

          ${inf.overview ? `<div class="pdf-callout-neutral">${formatPdfRichText(inf.overview)}</div>` : ''}

          <div class="pdf-legal-notice">
            <strong>표시·광고 규정 필수 안내 (공정거래위원회 심사지침):</strong>
            제품·서비스 무료 제공, 할인, 소정의 원고료 등 경제적 대가를 제공하고 후기·체험단·PPL을 진행할 경우, 공정거래위원회 「추천·보증 등에 관한 표시·광고 심사지침」에 따라 콘텐츠 상단·본문에 <strong>경제적 이해관계(광고·협찬·제공 사실)를 명확히 표시</strong>해야 합니다.
          </div>

          ${infChannelsHtml}
        </section>

        <!-- ==================== CHAPTER 06: AI AUTOMATION ==================== -->
        <section class="pdf-chapter">
          <header class="pdf-chapter-header">
            <div class="pdf-chapter-meta">
              <span class="pdf-chapter-num">CHAPTER 06</span>
              <span class="pdf-chapter-brand">${escapeHtml(brandVal)} · AI MARKETING AUTOMATION</span>
            </div>
            <h2 class="pdf-chapter-title">AI 마케팅 자동화 구축 설계도</h2>
            <p class="pdf-chapter-lead">${escapeHtml(autoData.hero_title || `${brandVal} 맞춤형 브라우저형 AI(어사이드AI · 피클) 마케팅 자동화 실행 설계도`)}</p>
          </header>

          ${autoData.overview_html ? `<div class="pdf-callout-neutral">${formatPdfRichText(autoData.overview_html)}</div>` : ''}

          <div class="pdf-grid-2" style="margin-bottom:12pt;">
            <div class="pdf-sub-panel">
              <h4 class="pdf-sub-panel-title">어사이드AI (Aside AI) · PC 로컬 브라우저형</h4>
              <p class="pdf-body-text">내 PC 브라우저에 AI가 직접 내장되어 기존 로그인 상태(네이버 블로그·워드프레스·SNS 스튜디오) 그대로 클릭·글쓰기·사진 업로드·임시저장을 안정적으로 수행합니다.</p>
            </div>
            <div class="pdf-sub-panel">
              <h4 class="pdf-sub-panel-title">피클 (Pickle) · 클라우드·모바일 브라우저형</h4>
              <p class="pdf-body-text">클라우드 가상 브라우저를 직접 띄워 로그인·마우스·키보드를 조작하므로, PC를 켜두지 않아도 백그라운드에서 자료 조사·블로그/SNS 초안 세팅·업로드 준비를 대행합니다.</p>
            </div>
          </div>

          <div class="pdf-subsection">
            <h3 class="pdf-subsection-title">6-1. ${escapeHtml(String(autoData.blog_title || `${brandVal} 블로그 글쓰기 자동화`).replace(/^\d{2}\.\s*/, ''))}</h3>
            <div class="pdf-stack">${prepItemsHtml}</div>
            <div class="pdf-grid-2" style="margin-top:8pt;">
              <div class="pdf-sub-panel">
                <h4 class="pdf-sub-panel-title">블로그 고정 디자인 &amp; 모바일 가독성 규칙</h4>
                <ul class="pdf-bullet-list">${designRulesHtml}</ul>
              </div>
              <div class="pdf-sub-panel">
                <h4 class="pdf-sub-panel-title">데이터 기반 3단계 키워드 선정 &amp; 누적 학습</h4>
                <ul class="pdf-bullet-list">${keywordStepsHtml}</ul>
              </div>
            </div>
          </div>

          <div class="pdf-subsection">
            <h3 class="pdf-subsection-title">6-2. ${escapeHtml(String(autoData.sns_title || `${brandVal} SNS 콘텐츠 기획 · 제작 · 업로드 자동화`).replace(/^\d{2}\.\s*/, ''))}</h3>
            <div class="pdf-stack">${snsPipelineHtml}</div>
          </div>

          <div class="pdf-subsection">
            <h3 class="pdf-subsection-title">6-3. AI 자동화 에이전트가 반드시 지키는 5가지 안전 약속</h3>
            <div class="pdf-promises-grid">${promisesHtml}</div>
          </div>

          ${autoData.master_prompt ? `
            <div class="pdf-subsection pdf-channel-break">
              <h3 class="pdf-subsection-title">6-4. 브랜드 전용 AI 마케팅 자동화 마스터 지침서</h3>
              <p class="pdf-subsection-desc">아래 지침서를 복사해 <strong>어사이드AI · 피클(Pickle) · ChatGPT(프로젝트) · Gemini(Gem)</strong>에 저장해 두면 전담 AI 마케터가 완성됩니다.</p>
              <pre class="pdf-prompt-box">${escapeHtml(autoData.master_prompt)}</pre>
            </div>
          ` : ''}

          <footer class="pdf-colophon">
            <div class="pdf-colophon-brand">MarketingMap Studio · 한국온라인마케팅연구원 주식회사</div>
            <div class="pdf-colophon-meta">
              대표자 이영현 | 사업자등록번호 444-87-02868 | 서울특별시 노원구 한글비석로 444, 212호(상계동)<br>
              웹사이트: https://marketingmap.co.kr | 제휴·문의: inewscom100454@gmail.com | 발행일: ${escapeHtml(reportDate)}
            </div>
          </footer>
        </section>
      </div>
    `;
  }

  const btnDownloadPdf = document.getElementById('btn-download-pdf');
  if (btnDownloadPdf) {
    btnDownloadPdf.addEventListener('click', () => {
      if (!generatedData) {
        alert('마케팅 전략이 아직 생성되지 않았습니다. 먼저 좌측 폼을 입력해 전략을 생성해 주세요.');
        return;
      }

      const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
      if (!isLoggedIn) {
        window.pendingDownloadPdf = true;
        showLoginModal('마케팅 전략서 A4 리포트 인쇄 및 PDF 소장은 무료 회원 전용 기능입니다. 3초 간편가입 즉시 무료로 출력하실 수 있습니다.', 'register');
        return;
      }

      const meta = {
        brand: ((currentBlueprintMeta && currentBlueprintMeta.brand) || document.getElementById('input-brand')?.value || displayProjectName.textContent || '우리 브랜드').trim(),
        category: ((currentBlueprintMeta && currentBlueprintMeta.category) || getResolvedCategory()).trim(),
        idea: ((currentBlueprintMeta && currentBlueprintMeta.idea) || document.getElementById('input-idea')?.value || '').trim(),
        region: ((currentBlueprintMeta && currentBlueprintMeta.region) || document.getElementById('input-region')?.value || '').trim(),
        url: ((currentBlueprintMeta && currentBlueprintMeta.url) || document.getElementById('input-url')?.value || '').trim(),
        strength: ((currentBlueprintMeta && currentBlueprintMeta.strength) || document.getElementById('input-strength')?.value || '').trim(),
        weakness: ((currentBlueprintMeta && currentBlueprintMeta.weakness) || document.getElementById('input-weakness')?.value || '').trim(),
        target: ((currentBlueprintMeta && currentBlueprintMeta.target) || document.getElementById('input-target')?.value || '').trim(),
        concern: ((currentBlueprintMeta && currentBlueprintMeta.concern) || document.getElementById('input-concern')?.value || '').trim(),
        budget: ((currentBlueprintMeta && currentBlueprintMeta.budget) || document.getElementById('input-budget')?.value || '').trim(),
        generatedAt: (currentBlueprintMeta && currentBlueprintMeta.generatedAt) || new Date()
      };

      let printContainer = document.getElementById('print-report-container');
      if (!printContainer) {
        printContainer = document.createElement('div');
        printContainer.id = 'print-report-container';
        document.body.appendChild(printContainer);
      }

      printContainer.innerHTML = buildPrintReportHtml(generatedData, meta);

      const originalTitle = document.title;
      const safeFileBrand = meta.brand.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_').slice(0, 40) || 'MarketingMap';
      document.title = `${safeFileBrand}_마케팅전략서_MarketingMap`;

      const restoreTitle = () => {
        document.title = originalTitle;
        window.removeEventListener('afterprint', restoreTitle);
      };
      window.addEventListener('afterprint', restoreTitle);

      const triggerPrint = () => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            window.print();
            setTimeout(restoreTitle, 3000);
          });
        });
      };

      if (document.fonts && document.fonts.ready) {
        Promise.race([
          document.fonts.ready,
          new Promise(resolve => setTimeout(resolve, 350))
        ]).then(triggerPrint);
      } else {
        triggerPrint();
      }
    });
  }

  // --- Draggable Splitter Handle ---
  const resizer = document.getElementById('layout-resizer');
  const leftPanel = document.querySelector('.form-container');
  const mainLayout = document.querySelector('.main-layout');

  if (resizer && leftPanel && mainLayout) {
    let isResizing = false;

    resizer.addEventListener('mousedown', () => {
      isResizing = true;
      resizer.classList.add('resizing');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isResizing) return;
      const containerRect = mainLayout.getBoundingClientRect();
      const newWidth = e.clientX - containerRect.left;
      if (newWidth >= 300 && newWidth <= 700) {
        leftPanel.style.width = `${newWidth}px`;
      }
    });

    document.addEventListener('mouseup', () => {
      if (isResizing) {
        isResizing = false;
        resizer.classList.remove('resizing');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    });
  }

  // --- SaaS Login / Registration / Auth Full Integration ---
  const loginModal = document.getElementById('login-modal');
  const loginForm = document.getElementById('login-modal-form');
  const registerForm = document.getElementById('register-modal-form');
  const btnCloseLogin = document.getElementById('btn-close-login');
  const loginNotice = document.getElementById('login-notice-message');
  const authFeedbackBanner = document.getElementById('auth-feedback-banner');
  const LOCAL_USERS_KEY = 'buildmap_users_db_v1';

  function simpleHash(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'h_' + (h >>> 0).toString(16) + '_' + str.length;
  }

  function getLocalUsersDb() {
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]');
    } catch (e) {
      list = [];
    }
    if (!Array.isArray(list)) list = [];
    return list;
  }

  function saveLocalUserRecord(userObj, rawPassword) {
    const list = getLocalUsersDb();
    const idx = list.findIndex(u => u.email.toLowerCase() === userObj.email.toLowerCase());
    const record = {
      id: userObj.id || ('usr_' + Date.now()),
      name: userObj.name,
      brand: userObj.brand || '',
      email: userObj.email.toLowerCase(),
      passwordHash: rawPassword ? simpleHash(rawPassword) : (idx >= 0 ? list[idx].passwordHash : ''),
      provider: userObj.provider || 'email',
      createdAt: userObj.createdAt || new Date().toISOString()
    };
    ['termsAgreedAt', 'marketingOptIn', 'marketingConsentAt', 'consentVersion'].forEach((k) => {
      if (userObj[k] !== undefined && userObj[k] !== '') record[k] = userObj[k];
    });
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...record };
    } else {
      list.push(record);
    }
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(list));
    return record;
  }

  function showAuthFeedback(message, type = 'error') {
    if (!authFeedbackBanner) return;
    if (!message) {
      authFeedbackBanner.style.display = 'none';
      authFeedbackBanner.textContent = '';
      return;
    }
    authFeedbackBanner.className = `auth-feedback-banner ${type}`;
    authFeedbackBanner.innerHTML = message;
    authFeedbackBanner.style.display = 'block';
  }

  function getCurrentUserProfile() {
    try {
      const raw = localStorage.getItem('current_user_profile');
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const name = (localStorage.getItem('user_name') || '회원').replace(/님$/, '');
    return {
      name,
      brand: localStorage.getItem('user_brand') || '',
      email: localStorage.getItem('user_email') || '',
      provider: localStorage.getItem('user_provider') || 'email',
      createdAt: localStorage.getItem('user_created_at') || '2026-10-28'
    };
  }

  function triggerPendingAuthActions() {
    if (window.pendingGenerationAction) {
      const act = window.pendingGenerationAction;
      window.pendingGenerationAction = null;
      setTimeout(() => act(), 250);
    }
    if (window.pendingChatPrompt) {
      const prompt = window.pendingChatPrompt;
      window.pendingChatPrompt = null;
      const input = document.getElementById('ideator-input');
      const btn = document.getElementById('btn-discuss-idea');
      if (input && btn) {
        input.value = prompt;
        setTimeout(() => btn.click(), 250);
      }
    }
    if (window.pendingDownloadPdf) {
      window.pendingDownloadPdf = false;
      const pdfBtn = document.getElementById('btn-download-pdf');
      if (pdfBtn) setTimeout(() => pdfBtn.click(), 250);
    }
    if (window.pendingSaveArchive) {
      window.pendingSaveArchive = false;
      setTimeout(() => window.saveCurrentToArchive(), 250);
    }
    if (window.pendingCopyChannel) {
      window.pendingCopyChannel = false;
      const copyBtn = document.getElementById('btn-copy-channel-content');
      if (copyBtn) setTimeout(() => copyBtn.click(), 250);
    }
    if (window.pendingCopyStory) {
      window.pendingCopyStory = false;
      const copyStoryBtn = document.getElementById('btn-copy-story-final');
      if (copyStoryBtn) setTimeout(() => copyStoryBtn.click(), 250);
    }
    if (window.pendingNewChatAction) {
      const act = window.pendingNewChatAction;
      window.pendingNewChatAction = null;
      setTimeout(() => act(), 250);
    }
  }

  function setLoggedInSession(user, token = '') {
    const cleanName = (user.name || '대표').replace(/님$/, '');
    const displayName = `${cleanName}님`;
    localStorage.setItem('is_logged_in', 'true');
    localStorage.setItem('user_name', displayName);
    localStorage.setItem('user_brand', user.brand || '');
    localStorage.setItem('user_email', user.email || '');
    localStorage.setItem('user_provider', user.provider || 'email');
    if (token) {
      localStorage.setItem('auth_token', token);
      setTimeout(() => { if (typeof syncArchiveFromServer === 'function') syncArchiveFromServer(); }, 250);
    }
    localStorage.setItem('current_user_profile', JSON.stringify({
      id: user.id || ('usr_' + Date.now()),
      name: cleanName,
      brand: user.brand || '',
      email: user.email || '',
      provider: user.provider || 'email',
      createdAt: user.createdAt || new Date().toISOString(),
      marketingOptIn: Boolean(user.marketingOptIn),
      termsAgreedAt: user.termsAgreedAt || '',
      marketingConsentAt: user.marketingConsentAt || '',
      emailVerified: typeof user.emailVerified === 'boolean' ? user.emailVerified : undefined
    }));

    // Auto-fill brand name in the marketing form if user registered a brand name
    if (user.brand) {
      const inputBrandEl = document.getElementById('input-brand');
      if (inputBrandEl && (!inputBrandEl.value || inputBrandEl.value === '오드리고깃집')) {
        inputBrandEl.value = user.brand;
      }
    }
    checkLoginStatus();
  }

  window.openAccountProfileModal = function() {
    const overlay = document.getElementById('account-overlay');
    const container = document.getElementById('account-profile-content');
    if (!overlay || !container) return;
    const profile = getCurrentUserProfile();
    const providerMap = {
      email: '이메일 계정',
      '카카오톡(Kakao)': '카카오톡 간편인증',
      '네이버(NAVER)': '네이버 간편인증',
      Google: 'Google 계정 연동'
    };
    const dateStr = (profile.createdAt || '').slice(0, 10) || '-';
    const isEmailAccount = (profile.provider || 'email') === 'email';

    container.innerHTML = `
      <div class="account-profile-box">
        <div class="account-profile-row">
          <span class="account-profile-label">대표자 성함</span>
          <span class="account-profile-val">${escapeHtml(profile.name)}님</span>
        </div>
        <div class="account-profile-row">
          <span class="account-profile-label">가입 이메일</span>
          <span class="account-profile-val">${escapeHtml(profile.email || '-')}</span>
        </div>
        <div class="account-profile-row">
          <span class="account-profile-label">가입 방식</span>
          <span class="account-profile-val">${escapeHtml(providerMap[profile.provider] || profile.provider)}</span>
        </div>
        <div class="account-profile-row">
          <span class="account-profile-label">가입 일자</span>
          <span class="account-profile-val">${escapeHtml(dateStr)}</span>
        </div>
      </div>
      ${isEmailAccount && typeof profile.emailVerified === 'boolean' ? `
      <div class="account-verify-row">
        ${profile.emailVerified
          ? '<span class="verify-ok">✓ 이메일 인증 완료</span>'
          : '<span class="verify-warn">이메일 인증이 필요합니다</span><button type="button" class="btn-resend-verify" onclick="window.resendVerificationEmail()">인증 메일 보내기</button>'}
      </div>` : ''}
      <div class="input-group" style="margin-bottom: 14px;">
        <label for="profile-brand-edit" style="font-size:12px; font-weight:700; color:#18181b;">내 비즈니스 상호명 (브랜드명) 관리</label>
        <div class="email-check-row" style="margin-top:4px;">
          <input type="text" id="profile-brand-edit" value="${escapeHtml(profile.brand || '')}" placeholder="상호명을 입력해 두시면 폼에 자동 연동됩니다">
          <button type="button" class="btn-check-duplicate" onclick="window.saveProfileBrand()">저장·적용</button>
        </div>
        <div id="profile-save-msg" class="email-check-msg ok" style="display:none;">✅ 상호명이 저장되어 좌측 마케팅 입력창에 반영되었습니다!</div>
      </div>
      <div style="display:flex; gap:8px; margin-top:16px;">
        <button type="button" class="btn-primary-action" style="flex:1;" onclick="document.getElementById('account-overlay').classList.remove('active')">확인</button>
        <button type="button" class="btn-secondary" style="padding:10px 16px;" onclick="window.handleLogoutUser()">로그아웃</button>
      </div>
      <div style="margin-top:14px; padding-top:10px; border-top:1px solid #eee; text-align:center;">
        <button type="button" class="btn-withdraw-link" onclick="window.toggleWithdrawBox()">회원 탈퇴</button>
      </div>
      <div id="withdraw-box" class="withdraw-box" style="display:none;">
        <p>탈퇴하면 계정과 저장된 개인정보가 즉시 삭제되며 복구할 수 없습니다.</p>
        ${isEmailAccount ? '<input type="password" id="withdraw-password" placeholder="비밀번호를 다시 입력해 주세요" autocomplete="current-password">' : ''}
        <div id="withdraw-msg" class="withdraw-msg" style="display:none;"></div>
        <button type="button" class="btn-withdraw-confirm" onclick="window.confirmWithdraw()">탈퇴하기</button>
      </div>

    `;
    overlay.classList.add('active');
  };

  window.saveProfileBrand = function() {
    const input = document.getElementById('profile-brand-edit');
    if (!input) return;
    const newBrand = input.value.trim();
    const profile = getCurrentUserProfile();
    profile.brand = newBrand;
    setLoggedInSession(profile);
    saveLocalUserRecord(profile);
    const inputBrandEl = document.getElementById('input-brand');
    if (inputBrandEl && newBrand) {
      inputBrandEl.value = newBrand;
    }
    const msg = document.getElementById('profile-save-msg');
    if (msg) {
      msg.style.display = 'block';
      setTimeout(() => { msg.style.display = 'none'; }, 2500);
    }
  };

  window.toggleWithdrawBox = function() {
    const box = document.getElementById('withdraw-box');
    if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
  };

  window.confirmWithdraw = async function() {
    const profile = getCurrentUserProfile();
    if (!profile || !profile.email) return;
    const isEmailAccount = (profile.provider || 'email') === 'email';
    const password = document.getElementById('withdraw-password')?.value || '';
    const msgEl = document.getElementById('withdraw-msg');
    const setMsg = (text) => { if (msgEl) { msgEl.textContent = text; msgEl.style.display = text ? 'block' : 'none'; } };
    setMsg('');
    if (isEmailAccount && !password) { setMsg('비밀번호를 입력해 주세요.'); return; }
    if (!window.confirm('정말 탈퇴하시겠습니까?\n계정과 저장된 개인정보가 즉시 삭제되며 복구할 수 없습니다.')) return;

    let serverHandled = false;
    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/auth/account/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.getItem('auth_token') || '') },
        body: JSON.stringify({ password })
      });
      const data = await resp.json().catch(() => null);
      if (data && typeof data.ok === 'boolean') {
        if (!data.ok && resp.status !== 404) { setMsg(data.message || '회원 탈퇴에 실패했습니다.'); return; }
        serverHandled = true;
      }
    } catch (e) {
      // 서버 API가 없는 정적 호스팅: 브라우저에 저장된 계정만 삭제
    }

    if (!serverHandled && isEmailAccount) {
      const record = getLocalUsersDb().find((u) => u.email.toLowerCase() === profile.email.toLowerCase());
      if (record && record.passwordHash && record.passwordHash !== simpleHash(password)) { setMsg('비밀번호가 일치하지 않습니다.'); return; }
    }
    const remaining = getLocalUsersDb().filter((u) => u.email.toLowerCase() !== profile.email.toLowerCase());
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(remaining));
    window.handleLogoutUser();
    alert('회원 탈퇴가 완료되었습니다. 그동안 이용해 주셔서 감사합니다.');
  };

  window.handleLogoutUser = function() {
    localStorage.removeItem('is_logged_in');
    localStorage.removeItem('user_name');
    localStorage.removeItem('user_brand');
    localStorage.removeItem('user_email');
    localStorage.removeItem('auth_token');
    localStorage.removeItem('current_user_profile');
    const overlay = document.getElementById('account-overlay');
    if (overlay) overlay.classList.remove('active');
    checkLoginStatus();
  };

  function checkLoginStatus() {
    const authContainer = document.getElementById('auth-nav-container');
    if (!authContainer) return;
    
    const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
    if (isLoggedIn) {
      const profile = getCurrentUserProfile();
      const userName = `${profile.name}님`;
      const brandBadge = profile.brand ? `<span class="auth-brand-badge">${escapeHtml(profile.brand)}</span>` : '';
      authContainer.innerHTML = `
        <a href="#account" id="nav-account-pill" class="auth-user-pill" title="내 계정 및 상호명 정보 보기">
          <span>👤 ${escapeHtml(userName)}</span>
          ${brandBadge}
        </a>
        <span class="nav-divider">|</span>
        <a href="#logout" id="nav-logout" class="nav-link">로그아웃</a>
      `;
      const navAccountPill = document.getElementById('nav-account-pill');
      if (navAccountPill) {
        navAccountPill.addEventListener('click', (e) => {
          e.preventDefault();
          window.openAccountProfileModal();
        });
      }
      const navLogout = document.getElementById('nav-logout');
      if (navLogout) {
        navLogout.addEventListener('click', (e) => {
          e.preventDefault();
          window.handleLogoutUser();
        });
      }
    } else {
      authContainer.innerHTML = `
        <a href="#login" id="nav-login" class="nav-link">로그인</a>
        <span class="nav-divider">|</span>
        <a href="#register" id="nav-register" class="nav-link nav-link-highlight">회원가입</a>
      `;
      bindAuthModalTriggers();
    }
    updateMarketingGiftBanner();
  }

  function updateMarketingGiftBanner() {
    const guestHook = document.getElementById('guest-signup-hook-banner');
    if (guestHook) guestHook.style.display = (localStorage.getItem('is_logged_in') !== 'true' && generatedData) ? 'flex' : 'none';
    const banner = document.getElementById('marketing-gift-hook-banner');
    if (!banner) return;
    const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
    const profile = getCurrentUserProfile();
    if (isLoggedIn && profile && !profile.marketingOptIn && generatedData) {
      banner.style.display = 'flex';
    } else {
      banner.style.display = 'none';
    }
  }

  window.openSignupFromHook = function() {
    showLoginModal('💾 방금 만든 마케팅 전략을 내 보관함에 저장하려면 무료 가입이 필요해요. 가입 후에도 이 전략은 그대로 이어집니다.', 'register');
  };

  window.claimMarketingOptInGift = async function() {
    let profile = getCurrentUserProfile();
    if (!profile) return;

    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/auth/profile/marketing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.getItem('auth_token') || '') },
        body: JSON.stringify({ marketingOptIn: true })
      });
      if (resp.status === 401 || resp.status === 403) {
        alert('로그인 정보가 만료되었습니다. 다시 로그인한 뒤 시도해 주세요.');
        return;
      }
    } catch (e) {
      // 서버 API가 없는 정적 호스팅에서는 브라우저에만 저장
    }

    profile.marketingOptIn = true;
    profile.marketingConsentAt = new Date().toISOString();
    localStorage.setItem('current_user_profile', JSON.stringify(profile));

    const banner = document.getElementById('marketing-gift-hook-banner');
    if (banner) banner.style.display = 'none';

    alert('🎁 축하합니다! 100일 홍보 캘린더 원본(Excel/PDF)과 주간 마케팅 비법 리포트 무료 수신이 성공적으로 등록되었습니다.');
  };

  function showLoginModal(noticeText = '', mode = 'login') {
    if (!loginModal) return;
    showAuthFeedback('');
    if (noticeText) {
      loginNotice.textContent = noticeText;
      loginNotice.style.display = 'block';
    } else {
      loginNotice.style.display = 'none';
    }
    const tLogin = document.getElementById('tab-login');
    const tRegister = document.getElementById('tab-register');
    if (mode === 'register' && tRegister) {
      tRegister.click();
    } else if (tLogin) {
      tLogin.click();
    }
    loginModal.classList.add('active');
  }

  function closeLoginModal() {
    if (!loginModal) return;
    loginModal.classList.remove('active');
    showAuthFeedback('');
  }

  function bindAuthModalTriggers() {
    const navLogin = document.getElementById('nav-login');
    const navRegister = document.getElementById('nav-register');
    if (navLogin) {
      navLogin.addEventListener('click', (e) => {
        e.preventDefault();
        showLoginModal('', 'login');
      });
    }
    if (navRegister) {
      navRegister.addEventListener('click', (e) => {
        e.preventDefault();
        showLoginModal('', 'register');
      });
    }
  }

  // --- Terms & Privacy Inline / Modal Handlers ---
  window.toggleInlineTerms = function(boxId) {
    const el = document.getElementById(boxId);
    if (el) {
      el.classList.toggle('hidden');
    }
  };

  window.openTermsModal = function(type) {
    const termsOverlay = document.getElementById('terms-overlay');
    const titleEl = document.getElementById('terms-overlay-title');
    if (titleEl) {
      titleEl.textContent = type === 'privacy' ? '개인정보처리방침 및 데이터 보호 안내' : 'MarketingMap 서비스 이용약관 및 개인정보처리방침';
    }
    if (termsOverlay) {
      termsOverlay.classList.add('active');
    }
  };

  const termsAllCheck = document.getElementById('terms-all');
  if (termsAllCheck) {
    termsAllCheck.addEventListener('change', (e) => {
      const checked = e.target.checked;
      document.querySelectorAll('.terms-sub-check').forEach(chk => {
        chk.checked = checked;
      });
      const termsContainer = document.querySelector('.terms-container');
      if (termsContainer) termsContainer.classList.remove('terms-error-highlight');
      showAuthFeedback('');
    });
  }
  document.querySelectorAll('.terms-sub-check').forEach(chk => {
    chk.addEventListener('change', () => {
      const allSubs = Array.from(document.querySelectorAll('.terms-sub-check'));
      if (termsAllCheck) {
        termsAllCheck.checked = allSubs.every(c => c.checked);
      }
      const termsContainer = document.querySelector('.terms-container');
      if (termsContainer) termsContainer.classList.remove('terms-error-highlight');
      showAuthFeedback('');
    });
  });

  // --- Marketing Blueprint Archive (보관함) System ---
  const ARCHIVE_STORAGE_KEY = 'saved_marketing_blueprints_v20261213_2';
  const FREE_ARCHIVE_LIMIT = 3;

  function isProUser() {
    try {
      const profile = JSON.parse(localStorage.getItem('user_profile') || '{}');
      return Boolean(profile && (profile.plan === 'pro' || profile.plan === 'enterprise' || profile.isPro === true));
    } catch (e) {
      return false;
    }
  }

  function isSampleArchiveItem(item) {
    return Boolean(item && (item.id === 'archive_default_audrey_meat' || item.isSample === true));
  }

  function getArchivedBlueprints() {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (raw === null) {
      const sampleBrand = '오드리고깃집';
      const sampleUrl = 'https://map.naver.com/';
      const sampleCategory = '외식/카페/프랜차이즈';
      const sampleIdea = '14일 저온숙성 통삼겹·목살 한판 & 한우 된장찌개 세트';
      const sampleStrength = '직원이 직접 구워주는 그릴링 서비스, 프라이빗 단체룸 완비, 당일 손질 한돈 사용';
      const sampleRegion = '서울 노원구 중계동 은행사거리 상권';
      const sampleTarget = '지역: 노원구 중계동 거주민·직장인 | 성별·연령: 30~50대 가족·모임 고객 | 관심사: 검증된 맛집, 쾌적한 단체석, 네이버 리뷰';
      const sampleConcern = '네이버 플레이스 상위노출 및 평일 신규 손님·단골 재방문율 상승';
      const sampleBudget = '월 50만원 이하';
      const sampleExtra = { url: sampleUrl, strength: sampleStrength, concern: sampleConcern, budget: sampleBudget };
      const sampleData = getLocalBlueprint(sampleBrand, sampleCategory, sampleIdea, sampleRegion, sampleTarget, sampleConcern, sampleExtra);
      const seeded = [
        {
          id: 'archive_default_audrey_meat',
          isSample: true,
          brand: sampleBrand,
          url: sampleUrl,
          category: sampleCategory,
          idea: sampleIdea,
          strength: sampleStrength,
          region: sampleRegion,
          target: sampleTarget,
          concern: sampleConcern,
          budget: sampleBudget,
          revenue: `${sampleConcern} (${sampleBudget})`,
          createdAt: '기본 제공 샘플 전략',
          data: sampleData
        }
      ];
      localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    try {
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function updateArchiveBadge() {
    const badge = document.getElementById('archive-count-badge');
    if (!badge) return;
    const list = getArchivedBlueprints();
    if (isProUser()) {
      badge.textContent = String(list.length);
      badge.classList.remove('is-full');
    } else {
      badge.textContent = `${list.length}/${FREE_ARCHIVE_LIMIT}`;
      badge.classList.toggle('is-full', list.length >= FREE_ARCHIVE_LIMIT);
    }
  }

  function updateArchiveFullDashboardBanner(show) {
    const banner = document.getElementById('archive-full-dashboard-banner');
    if (!banner) return;
    banner.style.display = show ? 'flex' : 'none';
  }

  function updateArchiveQuotaUI(list, highlightLimit = false) {
    const pro = isProUser();
    const count = list.length;
    const planTag = document.getElementById('archive-plan-tag');
    const quotaText = document.getElementById('archive-quota-text');
    const quotaFill = document.getElementById('archive-quota-fill');
    const quotaHint = document.getElementById('archive-quota-hint');
    const limitNotice = document.getElementById('archive-limit-notice');

    if (planTag) {
      planTag.textContent = pro ? 'Pro 무제한 플랜' : 'Starter 무료 플랜';
      planTag.classList.toggle('pro', pro);
    }
    if (quotaText) {
      quotaText.textContent = pro
        ? `보관함 사용량 ${count}개 (무제한)`
        : `보관함 사용량 ${count} / ${FREE_ARCHIVE_LIMIT}개`;
    }
    if (quotaFill) {
      const pct = pro ? Math.min(100, Math.max(12, count * 10)) : Math.min(100, Math.round((count / FREE_ARCHIVE_LIMIT) * 100));
      quotaFill.style.width = `${pct}%`;
      quotaFill.classList.toggle('is-full', !pro && count >= FREE_ARCHIVE_LIMIT);
    }
    if (quotaHint) {
      if (pro) {
        quotaHint.textContent = '다수 브랜드와 시즌 캠페인 전략을 개수 제한 없이 영구 보관하실 수 있습니다.';
      } else if (count >= FREE_ARCHIVE_LIMIT) {
        quotaHint.textContent = '무료 슬롯 3개를 모두 사용 중입니다. 기존 항목을 삭제하면 새 전략을 계속 무료로 저장할 수 있습니다.';
      } else {
        const remain = FREE_ARCHIVE_LIMIT - count;
        quotaHint.textContent = `앞으로 ${remain}개 더 저장할 수 있습니다. 기존 항목을 삭제하면 빈 슬롯에 새 전략을 계속 무료로 저장할 수 있습니다.`;
      }
    }
    if (limitNotice) {
      const shouldShow = !pro && (highlightLimit || count >= FREE_ARCHIVE_LIMIT);
      limitNotice.style.display = shouldShow ? 'flex' : 'none';
      if (highlightLimit && shouldShow) {
        limitNotice.classList.remove('pulse-highlight');
        void limitNotice.offsetWidth;
        limitNotice.classList.add('pulse-highlight');
      }
    }
  }

  function renderArchiveList(opts = {}) {
    const container = document.getElementById('archive-items-container');
    if (!container) return;
    const list = getArchivedBlueprints();
    updateArchiveBadge();
    updateArchiveQuotaUI(list, Boolean(opts.highlightLimit));

    if (list.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:28px 16px; color:#71717a; font-size:14px; line-height:1.6;">저장된 마케팅 전략이 없습니다.<br>좌측 스튜디오에서 전략을 생성하시면 이곳에 자동 저장됩니다.</div>`;
      return;
    }

    container.innerHTML = list.map(item => `
      <div class="archive-item-card">
        <div class="archive-item-info">
          <div class="archive-item-title-row">
            <strong>${escapeHtml(item.brand || '')}</strong>
            <span class="archive-item-badge">${escapeHtml(item.category || '')}</span>
            ${isSampleArchiveItem(item) ? '<span class="archive-item-sample-tag">기본 샘플</span>' : ''}
            <span style="font-size:12px; color:#71717a;">${escapeHtml(item.createdAt || '')}</span>
          </div>
          <div class="archive-item-meta">상권·채널: ${escapeHtml(item.region || '-')} · 주력 상품: ${escapeHtml(item.idea || '-')}</div>
          <div class="archive-item-meta">고민·예산: ${escapeHtml(item.revenue || '-')}</div>
        </div>
        <div class="archive-item-actions">
          <button type="button" class="btn-archive-load" onclick="window.loadArchivedBlueprint('${item.id}')">전략 불러오기</button>
          <button type="button" class="btn-archive-delete" onclick="window.deleteArchivedBlueprint('${item.id}')">삭제</button>
        </div>
      </div>
    `).join('');
  }

  function openArchiveModalWithLimitNotice() {
    Object.values(overlays).forEach(el => { if (el) el.classList.remove('active'); });
    renderArchiveList({ highlightLimit: true });
    if (overlays.blueprints) {
      overlays.blueprints.classList.add('active');
    }
  }

  function addBlueprintToArchive(brand, category, idea, region, target, revenue, data, extra = {}) {
    const list = getArchivedBlueprints();
    const pro = isProUser();
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newItem = {
      id: 'arch_' + Date.now(),
      isSample: false,
      brand,
      url: extra.url || '',
      category,
      idea,
      strength: extra.strength || '',
      region,
      target,
      concern: extra.concern || revenue,
      budget: extra.budget || '',
      revenue,
      createdAt: dateStr,
      data
    };

    // 동일 브랜드+고민/예산 조합이 이미 있으면 기존 항목 업데이트(슬롯 추가 소모 없음)
    let workingList = list.filter(x => !(x.brand === brand && x.revenue === revenue));

    if (!pro && workingList.length >= FREE_ARCHIVE_LIMIT) {
      // 기본 샘플 항목이 남아 있다면 사용자 실제 전략을 위해 샘플 1개를 자동 정리
      const sampleIdx = workingList.findIndex(isSampleArchiveItem);
      if (sampleIdx !== -1) {
        workingList.splice(sampleIdx, 1);
      }
    }

    if (!pro && workingList.length >= FREE_ARCHIVE_LIMIT) {
      renderArchiveList();
      return {
        saved: false,
        reason: 'limit_reached',
        count: workingList.length,
        limit: FREE_ARCHIVE_LIMIT
      };
    }

    workingList.unshift(newItem);
    const maxItems = pro ? 100 : FREE_ARCHIVE_LIMIT;
    const savedList = workingList.slice(0, maxItems);
    localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(savedList));
    updateArchiveFullDashboardBanner(false);
    renderArchiveList();

    // 로그인 회원일 경우 Supabase 클라우드 보관함(/api/blueprints)에 백그라운드 동기화
    const authToken = localStorage.getItem('auth_token') || '';
    if (authToken && localStorage.getItem('is_logged_in') === 'true') {
      fetch(`${getApiBaseUrl()}/api/blueprints`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + authToken },
        body: JSON.stringify({
          id: newItem.id,
          brand,
          category,
          region,
          idea,
          target,
          concern: newItem.concern,
          data,
          extra
        })
      }).catch(() => {});
    }

    return {
      saved: true,
      count: savedList.length,
      limit: pro ? Infinity : FREE_ARCHIVE_LIMIT
    };
  }

  window.loadArchivedBlueprint = function(id) {
    const list = getArchivedBlueprints();
    const item = list.find(x => x.id === id);
    if (!item) return;

    const inputBrand = document.getElementById('input-brand');
    const inputUrl = document.getElementById('input-url');
    const inputIdea = document.getElementById('input-idea');
    const inputStrength = document.getElementById('input-strength');
    const inputWeakness = document.getElementById('input-weakness');
    const inputRegion = document.getElementById('input-region');
    const inputTarget = document.getElementById('input-target');
    const inputConcern = document.getElementById('input-concern');
    const inputBudget = document.getElementById('input-budget');

    if (inputBrand) inputBrand.value = item.brand || '';
    if (inputUrl) inputUrl.value = item.url || '';
    if (item.category) setCategoryToForm(item.category);
    if (inputIdea) inputIdea.value = item.idea || '';
    if (inputStrength) inputStrength.value = item.strength || '';
    if (inputWeakness) inputWeakness.value = item.weakness || '';
    if (inputRegion) inputRegion.value = item.region || '';
    if (inputTarget) inputTarget.value = item.target || '';
    if (inputConcern) inputConcern.value = item.concern || item.revenue || '';
    if (inputBudget) inputBudget.value = item.budget || '월 50만원 이하';

    if (autoAnalysisStatus) {
      autoAnalysisStatus.textContent = '보관함 분석 데이터 불러옴';
      autoAnalysisStatus.className = 'auto-status-pill done';
    }
    if (autoAnalysisPanel) autoAnalysisPanel.classList.add('analyzed');

    resultsPlaceholder.classList.add('hidden');
    resultsDashboard.classList.remove('hidden');
    updateArchiveFullDashboardBanner(false);
    renderBlueprint(item.data, item.brand, item.category, item.idea, item.region, item.target, {
      url: item.url,
      strength: item.strength,
      weakness: item.weakness || '',
      concern: item.concern || item.revenue,
      budget: item.budget || '월 50만원 이하'
    });

    const overlay = document.getElementById('blueprints-overlay');
    if (overlay) overlay.classList.remove('active');
    resultsDashboard.scrollIntoView({ behavior: 'smooth' });
  };

  window.deleteArchivedBlueprint = function(id) {
    let list = getArchivedBlueprints();
    list = list.filter(x => x.id !== id);
    localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(list));
    if (list.length < FREE_ARCHIVE_LIMIT) {
      updateArchiveFullDashboardBanner(false);
    }
    renderArchiveList();
    const authToken = localStorage.getItem('auth_token') || '';
    if (authToken && localStorage.getItem('is_logged_in') === 'true') {
      fetch(`${getApiBaseUrl()}/api/blueprints?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + authToken }
      }).catch(() => {});
    }
  };

  window.saveCurrentToArchive = function() {
    const isLoggedIn = localStorage.getItem('is_logged_in') === 'true';
    if (!isLoggedIn) {
      window.pendingSaveArchive = true;
      showLoginModal('분석한 마케팅 전략이 사라지지 않도록 대표님 계정 보관함(무료 최대 3개)에 안전하게 저장하세요. 무료 회원가입 후 언제든 다시 불러올 수 있습니다.', 'register');
      return;
    }
    const brand = (document.getElementById('input-brand')?.value || '오드리고깃집').trim();
    const url = (document.getElementById('input-url')?.value || '').trim();
    const category = getResolvedCategory();
    const idea = (document.getElementById('input-idea')?.value || '14일 저온숙성 통삼겹·목살 한판 & 한우 된장찌개 세트').trim();
    const strength = (document.getElementById('input-strength')?.value || '직원이 직접 구워주는 그릴링 서비스, 프라이빗 단체룸 완비').trim();
    const region = (document.getElementById('input-region')?.value || '서울 노원구 중계동 은행사거리 상권').trim();
    const target = (document.getElementById('input-target')?.value || '지역: 중계동 거주민 | 성별·연령: 30~50대 가족·직장인').trim();
    const concern = (document.getElementById('input-concern')?.value || '네이버 플레이스 상위노출 및 단골 재방문율 상승').trim();
    const budget = (document.getElementById('input-budget')?.value || '월 50만원 이하').trim();
    const extra = { url, strength, concern, budget };
    const dataToSave = generatedData || getLocalBlueprint(brand, category, idea, region, target, concern, extra);
    const saveRes = addBlueprintToArchive(brand, category, idea, region, target, `${concern} (${budget})`, dataToSave, extra);
    if (saveRes && !saveRes.saved && saveRes.reason === 'limit_reached') {
      renderArchiveList({ highlightLimit: true });
    }
  };

  window.loadSampleBlueprint = function() {
    const list = getArchivedBlueprints();
    if (list.length > 0) {
      window.loadArchivedBlueprint(list[0].id);
    }
  };

  // --- SaaS Info Overlays ---
  const overlays = {
    about: document.getElementById('about-overlay'),
    pricing: document.getElementById('pricing-overlay'),
    support: document.getElementById('support-overlay'),
    blueprints: document.getElementById('blueprints-overlay')
  };

  function openOverlay(name) {
    Object.values(overlays).forEach(el => { if (el) el.classList.remove('active'); });
    if (name === 'blueprints') {
      renderArchiveList();
    }
    if (overlays[name]) {
      overlays[name].classList.add('active');
    }
  }

  window.openBlueprintsModal = function() { openOverlay('blueprints'); };
  window.openPricingModal = function() { openOverlay('pricing'); };

  ['about', 'pricing', 'support', 'blueprints'].forEach(key => {
    const el = document.getElementById(`nav-${key}`);
    if (el) {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        openOverlay(key);
      });
    }
  });
  updateArchiveBadge();
  if (window.location.hash === '#pricing') {
    openOverlay('pricing');
  }

  // --- Unified Auth Modal Tab & Multi-Step Signup Flow (MarketingMap) ---
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const registerFlowContainer = document.getElementById('register-flow-container');
  const btnCheckEmail = document.getElementById('btn-check-email');
  const registerEmailInput = document.getElementById('register-email');
  const emailCheckMsg = document.getElementById('email-check-msg');
  let lastCheckedEmail = '';

  // 소셜 가입 대기 정보: 소셜 인증은 끝났지만 아직 우리 서비스 약관/마케팅 동의를 받지 못한 상태
  let pendingSocial = null;
  const socialBanner = document.getElementById('mm-social-banner');

  function resetSocialGateUI() {
    if (socialBanner) {
      socialBanner.style.display = 'none';
      socialBanner.textContent = '';
    }
    const nextBtn = document.getElementById('btn-terms-proceed');
    if (nextBtn) nextBtn.textContent = '다음 단계로';
    const backBtn = document.getElementById('btn-back-to-step-choice');
    if (backBtn) backBtn.textContent = '← 가입 방식 다시 선택';
  }

  // 신규 소셜 가입자에게 약관·마케팅 동의 단계를 보여준다 (마케팅 동의는 기본 해제)
  function openSocialConsentGate(profile) {
    showLoginModal('', 'register');
    termsSubChecks.forEach((c) => { c.checked = false; });
    refreshTermsState();
    pendingSocial = profile;
    if (socialBanner) {
      socialBanner.textContent = `${profile.provider} 계정(${profile.email})으로 가입을 계속합니다. 이름과 이메일만 가져오며, 아래 약관에 동의하시면 가입이 완료됩니다.`;
      socialBanner.style.display = 'block';
    }
    const nextBtn = document.getElementById('btn-terms-proceed');
    if (nextBtn) nextBtn.textContent = '동의하고 가입 완료';
    const backBtn = document.getElementById('btn-back-to-step-choice');
    if (backBtn) backBtn.textContent = '← 취소하고 가입 방식 다시 선택';
    window.showSignupStep('terms');
  }

  // 회원가입 단계 전환 (choice → terms → form)
  window.showSignupStep = function (stepName) {
    if (stepName !== 'terms') {
      pendingSocial = null;
      resetSocialGateUI();
    }
    const panels = {
      choice: document.getElementById('signup-step-choice'),
      terms: document.getElementById('signup-step-terms'),
      form: document.getElementById('signup-step-form')
    };
    Object.keys(panels).forEach((key) => {
      if (panels[key]) panels[key].style.display = (key === stepName) ? 'block' : 'none';
    });
    if (stepName === 'form') initBirthSelectOptions();
    if (registerFlowContainer) registerFlowContainer.scrollTop = 0;
  };

  window.toggleStepTerms = function (boxId) {
    const el = document.getElementById(boxId);
    if (el) el.classList.toggle('hidden');
  };

  if (tabLogin && tabRegister && loginForm) {
    tabLogin.addEventListener('click', () => {
      showAuthFeedback('');
      hideResetUI();
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      loginForm.classList.add('active-form');
      loginForm.style.display = '';
      if (registerFlowContainer) {
        registerFlowContainer.classList.remove('active-form');
        registerFlowContainer.style.display = 'none';
      }
    });

    tabRegister.addEventListener('click', () => {
      showAuthFeedback('');
      hideResetUI();
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      loginForm.classList.remove('active-form');
      loginForm.style.display = 'none';
      if (registerFlowContainer) {
        registerFlowContainer.classList.add('active-form');
        registerFlowContainer.style.display = 'block';
        window.showSignupStep('choice');
      }
    });
  }

  // ---- STEP 1: 가입 방식 선택 ----
  const btnChoiceGeneral = document.getElementById('btn-choice-general');
  const btnChoiceKakao = document.getElementById('btn-choice-kakao');
  const btnChoiceNaver = document.getElementById('btn-choice-naver');
  const btnChoiceGoogle = document.getElementById('btn-choice-google');
  const linkGotoLogin = document.getElementById('link-goto-login-from-choice');

  if (btnChoiceGeneral) btnChoiceGeneral.addEventListener('click', () => window.showSignupStep('terms'));
  if (btnChoiceKakao) btnChoiceKakao.addEventListener('click', () => handleRealKakaoLogin({ forceConsent: true }));
  if (btnChoiceNaver) btnChoiceNaver.addEventListener('click', () => handleRealNaverLogin({ forceConsent: true }));
  if (btnChoiceGoogle) btnChoiceGoogle.addEventListener('click', () => handleRealGoogleLogin({ forceConsent: true }));
  if (linkGotoLogin && tabLogin) {
    linkGotoLogin.addEventListener('click', (e) => {
      e.preventDefault();
      tabLogin.click();
    });
  }

  // ---- STEP 2: 약관 동의 ----
  const mmTermsAll = document.getElementById('terms-all-check');
  const termsAgeCheck = document.getElementById('terms-age-check');
  const termsServiceCheck = document.getElementById('terms-service-check');
  const termsPrivacyCheck = document.getElementById('terms-privacy-check');
  const termsMarketingCheck = document.getElementById('terms-marketing-check');
  const btnTermsProceed = document.getElementById('btn-terms-proceed');
  const btnBackToChoice = document.getElementById('btn-back-to-step-choice');
  const termsSubChecks = [termsAgeCheck, termsServiceCheck, termsPrivacyCheck, termsMarketingCheck].filter(Boolean);

  function requiredTermsAgreed() {
    return Boolean(termsAgeCheck?.checked && termsServiceCheck?.checked && termsPrivacyCheck?.checked);
  }

  function refreshTermsState() {
    if (btnTermsProceed) {
      btnTermsProceed.classList.toggle('active', requiredTermsAgreed());
      btnTermsProceed.classList.toggle('disabled', !requiredTermsAgreed());
    }
    if (mmTermsAll) {
      mmTermsAll.checked = termsSubChecks.length > 0 && termsSubChecks.every((c) => c.checked);
    }
  }

  if (mmTermsAll) {
    mmTermsAll.addEventListener('change', () => {
      termsSubChecks.forEach((c) => { c.checked = mmTermsAll.checked; });
      refreshTermsState();
    });
  }
  termsSubChecks.forEach((c) => c.addEventListener('change', refreshTermsState));

  if (btnTermsProceed) {
    btnTermsProceed.addEventListener('click', () => {
      if (!requiredTermsAgreed()) {
        showAuthFeedback('필수 약관(만 14세 이상, 서비스 이용약관, 개인정보 수집·이용)에 동의해 주세요.', 'error');
        return;
      }
      showAuthFeedback('');
      if (pendingSocial) {
        // 소셜 가입: 약관 동의가 끝났으므로 가입 완료 처리 (마케팅은 체크한 경우에만 동의로 기록)
        const profile = pendingSocial;
        const marketingChecked = Boolean(termsMarketingCheck?.checked);
        pendingSocial = null;
        resetSocialGateUI();
        termsSubChecks.forEach((c) => { c.checked = false; });
        refreshTermsState();
        finalizeOAuthSignIn(profile.provider, profile.name, profile.email, { termsAgreed: true, marketingOptIn: marketingChecked, credential: profile.credential });
        return;
      }
      window.showSignupStep('form');
    });
  }
  if (btnBackToChoice) btnBackToChoice.addEventListener('click', () => window.showSignupStep('choice'));

  // ---- STEP 3: 정보 입력 ----
  let birthOptionsReady = false;
  function initBirthSelectOptions() {
    if (birthOptionsReady) return;
    birthOptionsReady = true;
    const ySel = document.getElementById('register-birth-year');
    const mSel = document.getElementById('register-birth-month');
    const dSel = document.getElementById('register-birth-day');
    const addOption = (sel, value, label) => {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      sel.appendChild(o);
    };
    if (ySel) {
      const thisYear = new Date().getFullYear();
      for (let y = thisYear - 14; y >= 1940; y--) addOption(ySel, String(y), y + '년');
    }
    if (mSel) {
      for (let m = 1; m <= 12; m++) addOption(mSel, String(m).padStart(2, '0'), m + '월');
    }
    if (dSel) {
      for (let d = 1; d <= 31; d++) addOption(dSel, String(d).padStart(2, '0'), d + '일');
    }
  }

  const genderButtons = document.querySelectorAll('.mm-btn-gender');
  const genderInput = document.getElementById('register-gender');
  genderButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const alreadyActive = btn.classList.contains('active');
      genderButtons.forEach((b) => b.classList.remove('active'));
      if (!alreadyActive) btn.classList.add('active');
      if (genderInput) genderInput.value = alreadyActive ? '' : (btn.getAttribute('data-gender') || '');
    });
  });

  const btnCancelSignup = document.getElementById('btn-cancel-signup');
  if (btnCancelSignup) btnCancelSignup.addEventListener('click', () => window.showSignupStep('terms'));

  async function verifyEmailAvailability(emailVal) {
    const email = (emailVal || '').trim().toLowerCase();
    if (!email || !email.includes('@') || !email.includes('.')) {
      if (emailCheckMsg) {
        emailCheckMsg.textContent = '⚠️ 올바른 이메일 주소 형식을 입력해 주세요.';
        emailCheckMsg.className = 'email-check-msg err';
        emailCheckMsg.style.display = 'block';
      }
      return false;
    }

    const localDb = getLocalUsersDb();
    let available = !localDb.some((u) => u.email.toLowerCase() === email);

    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/auth/check-email?email=` + encodeURIComponent(email));
      if (resp.ok) {
        const data = await resp.json();
        available = Boolean(data.available);
      }
    } catch (e) {
      // 정적 호스팅(서버 API 없음)일 때는 로컬 DB 결과만 사용
    }

    if (emailCheckMsg) {
      emailCheckMsg.textContent = available ? '✓ 사용 가능한 이메일 주소입니다.' : '✕ 이미 가입된 이메일 주소입니다.';
      emailCheckMsg.className = 'email-check-msg ' + (available ? 'ok' : 'err');
      emailCheckMsg.style.display = 'block';
    }
    lastCheckedEmail = email;
    return available;
  }

  if (btnCheckEmail && registerEmailInput) {
    btnCheckEmail.addEventListener('click', () => verifyEmailAvailability(registerEmailInput.value));
    registerEmailInput.addEventListener('input', () => {
      if (emailCheckMsg) emailCheckMsg.style.display = 'none';
      lastCheckedEmail = '';
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthFeedback('');

      const val = (id) => (document.getElementById(id)?.value || '').trim();
      const nameVal = val('register-name');
      const brandVal = val('register-brand');
      const emailVal = val('register-email').toLowerCase();
      const passwordVal = document.getElementById('register-password')?.value || '';
      const passwordConfirmVal = document.getElementById('register-password-confirm')?.value || '';
      const phoneVal = val('register-phone');
      const smsOptIn = Boolean(document.getElementById('register-sms-optin')?.checked);
      const industryVal = val('register-industry');
      const genderVal = val('register-gender');
      const birthType = val('register-birth-type') || 'solar';
      const birthY = val('register-birth-year');
      const birthM = val('register-birth-month');
      const birthD = val('register-birth-day');
      const birthVal = (birthY && birthM && birthD)
        ? `${birthY}-${birthM}-${birthD} (${birthType === 'solar' ? '양력' : '음력'})`
        : '';
      const vipCodeVal = val('register-vip-code');
      const marketingOptIn = Boolean(termsMarketingCheck?.checked || smsOptIn);

      if (!requiredTermsAgreed()) {
        showAuthFeedback('필수 약관에 동의해 주세요.', 'error');
        window.showSignupStep('terms');
        return;
      }
      if (!nameVal) {
        showAuthFeedback('대표자 성함을 입력해 주세요.', 'error');
        document.getElementById('register-name')?.focus();
        return;
      }
      if (!emailVal || !emailVal.includes('@')) {
        showAuthFeedback('올바른 이메일 주소를 입력해 주세요.', 'error');
        document.getElementById('register-email')?.focus();
        return;
      }
      if (passwordVal.length < 6) {
        showAuthFeedback('비밀번호는 6자 이상 입력해 주세요.', 'error');
        document.getElementById('register-password')?.focus();
        return;
      }
      if (passwordVal !== passwordConfirmVal) {
        showAuthFeedback('비밀번호와 비밀번호 확인이 일치하지 않습니다.', 'error');
        document.getElementById('register-password-confirm')?.focus();
        return;
      }

      const isAvailable = await verifyEmailAvailability(emailVal);
      if (!isAvailable) {
        showAuthFeedback('이미 가입된 이메일 주소입니다. 로그인 탭을 이용해 주세요.', 'error');
        return;
      }

      const btnSubmitReg = document.getElementById('btn-submit-register');
      if (btnSubmitReg) btnSubmitReg.disabled = true;

      const consentAt = new Date().toISOString();
      const profileExtra = {
        phone: phoneVal,
        gender: genderVal,
        birth: birthVal,
        industry: industryVal,
        vipCode: vipCodeVal,
        smsOptIn,
        termsAgreedAt: consentAt,
        marketingOptIn,
        marketingConsentAt: marketingOptIn ? consentAt : ''
      };

      let registeredUser = null;
      let verificationSent = false;
      let token = '';

      try {
        const resp = await fetch(`${getApiBaseUrl()}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: nameVal,
            brand: brandVal,
            email: emailVal,
            password: passwordVal,
            ...profileExtra,
            marketingOptIn,
            termsAge: Boolean(termsAgeCheck?.checked),
            termsService: Boolean(termsServiceCheck?.checked),
            termsPrivacy: Boolean(termsPrivacyCheck?.checked)
          })
        });
        const result = await resp.json();
        if (!resp.ok || !result.ok) {
          showAuthFeedback(result.message || '회원가입 처리 중 오류가 발생했습니다.', 'error');
          if (btnSubmitReg) btnSubmitReg.disabled = false;
          return;
        }
        registeredUser = { ...result.user, ...profileExtra };
        verificationSent = Boolean(result.verificationSent);
        token = result.token || '';
      } catch (networkErr) {
        // 정적 호스팅(GitHub Pages 등)에서는 브라우저 로컬 저장소로 가입 처리
        registeredUser = {
          id: 'usr_' + Date.now(),
          name: nameVal,
          brand: brandVal,
          email: emailVal,
          ...profileExtra,
          marketingOptIn,
          provider: 'email',
          createdAt: new Date().toISOString()
        };
        token = btoa(encodeURIComponent(registeredUser.id + ':' + emailVal));
      }

      saveLocalUserRecord(registeredUser, passwordVal);
      setLoggedInSession(registeredUser, token);
      showAuthFeedback(`🎉 환영합니다, <strong>${escapeHtml(registeredUser.name)}님</strong>! 회원가입이 완료되었습니다.${verificationSent ? ' 인증 메일을 보냈으니 메일함을 확인해 주세요.' : ''}`, 'success');

      setTimeout(() => {
        if (btnSubmitReg) btnSubmitReg.disabled = false;
        registerForm.reset();
        genderButtons.forEach((b) => b.classList.remove('active'));
        termsSubChecks.forEach((c) => { c.checked = false; });
        refreshTermsState();
        if (emailCheckMsg) emailCheckMsg.style.display = 'none';
        closeLoginModal();
        if (verificationSent) showToast('📧 인증 메일을 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요.');
        triggerPendingAuthActions();
      }, 700);
    });
  }

  // ---- 비밀번호 재설정 / 이메일 인증 안내 ----
  const resetContainer = document.getElementById('password-reset-container');
  const resetRequestPanel = document.getElementById('reset-request-panel');
  const resetConfirmPanel = document.getElementById('reset-confirm-panel');
  let resetToken = '';

  function showToast(message) {
    const el = document.createElement('div');
    el.className = 'mm-toast';
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('show'), 20);
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 6000);
  }

  function hideResetUI() {
    if (resetContainer) {
      resetContainer.classList.remove('active-form');
      resetContainer.style.display = 'none';
    }
  }

  function showResetPanel(which) {
    showLoginModal('', 'login');
    if (loginForm) {
      loginForm.classList.remove('active-form');
      loginForm.style.display = 'none';
    }
    if (resetContainer) {
      resetContainer.classList.add('active-form');
      resetContainer.style.display = 'block';
    }
    if (resetRequestPanel) resetRequestPanel.style.display = which === 'request' ? 'block' : 'none';
    if (resetConfirmPanel) resetConfirmPanel.style.display = which === 'confirm' ? 'block' : 'none';
  }

  const linkForgotPassword = document.getElementById('link-forgot-password');
  if (linkForgotPassword) {
    linkForgotPassword.addEventListener('click', (e) => {
      e.preventDefault();
      const typed = (document.getElementById('login-email')?.value || '').trim();
      showResetPanel('request');
      const resetEmail = document.getElementById('reset-email');
      if (resetEmail && typed) resetEmail.value = typed;
    });
  }
  const btnResetBackLogin = document.getElementById('btn-reset-back-login');
  if (btnResetBackLogin && tabLogin) btnResetBackLogin.addEventListener('click', () => tabLogin.click());

  const resetRequestForm = document.getElementById('reset-request-form');
  if (resetRequestForm) {
    resetRequestForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthFeedback('');
      const email = (document.getElementById('reset-email')?.value || '').trim();
      if (!email || !email.includes('@')) { showAuthFeedback('올바른 이메일 주소를 입력해 주세요.', 'error'); return; }
      const btn = document.getElementById('btn-reset-request');
      if (btn) btn.disabled = true;
      let data = null;
      try {
        const resp = await fetch(`${getApiBaseUrl()}/api/auth/password-reset/request`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        data = await resp.json().catch(() => null);
        if (resp.status === 429 && data) data.ok = false;
      } catch (err) {
        data = null;
      }
      if (data && typeof data.ok === 'boolean') {
        showAuthFeedback((data.ok ? '✅ ' : '') + (data.message || ''), data.ok ? 'success' : 'error');
      } else {
        showAuthFeedback('현재 환경에서는 비밀번호 재설정 메일을 보낼 수 없습니다. 관리자에게 문의해 주세요.', 'error');
      }
      if (btn) btn.disabled = false;
    });
  }

  const resetConfirmForm = document.getElementById('reset-confirm-form');
  if (resetConfirmForm) {
    resetConfirmForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthFeedback('');
      const pw = document.getElementById('reset-new-password')?.value || '';
      const pw2 = document.getElementById('reset-new-password-confirm')?.value || '';
      if (pw.length < 6) { showAuthFeedback('비밀번호는 6자 이상 입력해 주세요.', 'error'); return; }
      if (pw !== pw2) { showAuthFeedback('비밀번호와 비밀번호 확인이 일치하지 않습니다.', 'error'); return; }
      const btn = document.getElementById('btn-reset-confirm');
      if (btn) btn.disabled = true;
      let data = null;
      try {
        const resp = await fetch(`${getApiBaseUrl()}/api/auth/password-reset/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, password: pw })
        });
        data = await resp.json().catch(() => null);
      } catch (err) {
        data = null;
      }
      if (btn) btn.disabled = false;
      if (data && data.ok === true) {
        resetToken = '';
        resetConfirmForm.reset();
        showLoginModal('', 'login');
        showAuthFeedback('✅ ' + (data.message || '비밀번호가 변경되었습니다. 새 비밀번호로 로그인해 주세요.'), 'success');
      } else {
        showAuthFeedback((data && data.message) || '비밀번호를 변경하지 못했습니다. 다시 시도해 주세요.', 'error');
      }
    });
  }

  window.resendVerificationEmail = async function() {
    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/auth/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.getItem('auth_token') || '') },
        body: '{}'
      });
      const data = await resp.json().catch(() => null);
      alert(data && data.message ? data.message : '현재 환경에서는 인증 메일을 보낼 수 없습니다.');
      if (data && data.alreadyVerified) syncProfileFromServer();
    } catch (err) {
      alert('인증 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  async function syncArchiveFromServer() {
    const token = localStorage.getItem('auth_token');
    if (!token || localStorage.getItem('is_logged_in') !== 'true') return;
    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/blueprints`, {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!resp.ok) return;
      const json = await resp.json().catch(() => null);
      if (json && json.ok && Array.isArray(json.items)) {
        if (json.items.length > 0) {
          const mapped = json.items.map(it => ({
            id: it.id,
            isSample: false,
            brand: it.brand,
            url: (it.extra && it.extra.url) || '',
            category: it.category || '',
            idea: it.idea || '',
            strength: (it.extra && it.extra.strength) || '',
            weakness: (it.extra && it.extra.weakness) || '',
            region: it.region || '',
            target: it.target || '',
            concern: it.concern || '',
            budget: (it.extra && it.extra.budget) || '',
            revenue: it.concern || '',
            createdAt: it.createdAt ? new Date(it.createdAt).toLocaleString('ko-KR') : '',
            data: it.data
          }));
          localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(mapped));
          renderArchiveList();
        }
      }
    } catch (e) { /* ignore */ }
  }

  // 서버에 저장된 최신 정보(이메일 인증 여부·플랜·클라우드 보관함)로 로그인 정보를 갱신. 로그인이 무효화되었으면 로그아웃 처리
  async function syncProfileFromServer() {
    const token = localStorage.getItem('auth_token');
    if (localStorage.getItem('is_logged_in') === 'true' && !token) {
      window.handleLogoutUser();
      return;
    }
    if (!token || localStorage.getItem('is_logged_in') !== 'true') return;
    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/auth/me`, { headers: { Authorization: 'Bearer ' + token } });
      const data = await resp.json().catch(() => null);
      if (!data || typeof data.ok !== 'boolean') return; // 서버 API 미응답
      if (!data.ok) {
        if (resp.status === 401) window.handleLogoutUser();
        return;
      }
      const profile = getCurrentUserProfile();
      const next = {
        ...profile,
        name: data.user.name,
        brand: data.user.brand || '',
        plan: data.user.plan || 'starter',
        emailVerified: data.user.emailVerified,
        marketingOptIn: Boolean(data.user.marketingOptIn)
      };
      localStorage.setItem('current_user_profile', JSON.stringify(next));
      localStorage.setItem('user_name', next.name + '님');
      localStorage.setItem('user_brand', next.brand);
      if (data.user.plan === 'pro' || data.user.plan === 'b2b') {
        localStorage.setItem('user_plan', data.user.plan);
      } else {
        localStorage.setItem('user_plan', 'starter');
      }
      checkLoginStatus();
      syncArchiveFromServer();
    } catch (err) {
      // 네트워크 오류는 무시
    }
  }

  // 메일 속 링크로 들어온 경우 처리: ?reset=토큰 (비밀번호 재설정), ?emailVerified=1|0 (이메일 인증 결과)
  (function handleEmailLinks() {
    try {
      const params = new URLSearchParams(window.location.search);
      const resetParam = params.get('reset');
      const verifiedParam = params.get('emailVerified');
      if (resetParam) {
        resetToken = resetParam;
        showResetPanel('confirm');
      }
      if (verifiedParam !== null) {
        showToast(verifiedParam === '1' ? '✅ 이메일 인증이 완료되었습니다.' : '인증 링크가 만료되었거나 이미 사용되었습니다. 로그인 후 내 계정에서 인증 메일을 다시 받아 주세요.');
      }
      if (resetParam || verifiedParam !== null) {
        params.delete('reset');
        params.delete('emailVerified');
        const qs = params.toString();
        history.replaceState(null, document.title, window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
      }
    } catch (err) {
      console.warn('email link handling error:', err);
    }
    syncProfileFromServer();
  })();

  window.showLoginModal = showLoginModal;
  window.closeLoginModal = closeLoginModal;
  window.openSocialConsentGate = openSocialConsentGate;

  // --- Native Google / Naver / Kakao Account Chooser Sheet (Matches Rinnai Mobile Screen) ---
  const KAKAO_JS_KEY = '37cf83af5b8e6b8cd60edf673d87b631';
  let socialAuthForceConsent = false;

  function setSocialConsentMode(force) {
    socialAuthForceConsent = Boolean(force);
    try {
      if (force) {
        sessionStorage.setItem('mm_social_force_consent', '1');
      } else {
        sessionStorage.removeItem('mm_social_force_consent');
      }
    } catch (e) {}
  }

  function consumeSocialConsentMode() {
    let force = socialAuthForceConsent;
    socialAuthForceConsent = false;
    try {
      if (sessionStorage.getItem('mm_social_force_consent') === '1') {
        force = true;
      }
      sessionStorage.removeItem('mm_social_force_consent');
    } catch (e) {}
    return force;
  }

  function initKakaoSDK() {
    try {
      if (window.Kakao && typeof window.Kakao.init === 'function' && !window.Kakao.isInitialized()) {
        window.Kakao.init(KAKAO_JS_KEY);
      }
    } catch (e) {
      console.warn('Kakao init:', e);
    }
  }

  if (typeof window !== 'undefined') {
    initKakaoSDK();
    window.addEventListener('load', initKakaoSDK);
  }

  function handleRealKakaoLogin(opts = {}) {
    setSocialConsentMode(Boolean(opts.forceConsent));
    initKakaoSDK();
    if (!window.Kakao || typeof window.Kakao.Auth?.login !== 'function') {
      openNativeOAuthSheet('카카오톡(Kakao)');
      return;
    }

    try {
      window.Kakao.Auth.login({
        success: function(authObj) {
          window.Kakao.API.request({
            url: '/v2/user/me',
            success: function(res) {
              const kakaoAccount = res.kakao_account || {};
              const profile = kakaoAccount.profile || res.properties || {};
              const userName = profile.nickname || '카카오 회원';
              const userEmail = kakaoAccount.email || `kakao_${res.id || Date.now()}@social.marketingmap.kr`;
              completeOAuthSignIn('카카오톡(Kakao)', userName, userEmail, { providerKey: 'kakao', accessToken: authObj.access_token });
            },
            fail: function(error) {
              console.error('Kakao /v2/user/me error:', error);
              openNativeOAuthSheet('카카오톡(Kakao)');
            }
          });
        },
        fail: function(err) {
          console.warn('Kakao Auth.login fail/cancel:', err);
          const errStr = JSON.stringify(err || '');
          if (/access_denied|popup_closed|cancel/i.test(errStr)) {
            return;
          }
          openNativeOAuthSheet('카카오톡(Kakao)');
        }
      });
    } catch (e) {
      openNativeOAuthSheet('카카오톡(Kakao)');
    }
  }

  // --- Google Identity Services (GIS) Real Login ---
  const GOOGLE_CLIENT_ID = '922694159566-8t2dun8coqv923h9qvg1fd3hir4hkana.apps.googleusercontent.com';
  let googleTokenClient = null;

  function parseJwt(token) {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
      return JSON.parse(jsonPayload);
    } catch (e) {
      return null;
    }
  }

  function handleGoogleCredentialResponse(response) {
    if (response && response.credential) {
      const payload = parseJwt(response.credential);
      if (payload) {
        const userName = payload.name || '구글 회원';
        const userEmail = payload.email || 'google_user@gmail.com';
        completeOAuthSignIn('Google', userName, userEmail, { providerKey: 'google', idToken: response.credential });
      }
    }
  }

  function initGoogleSDK() {
    try {
      if (typeof window !== 'undefined' && window.google && window.google.accounts) {
        if (window.google.accounts.id) {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: handleGoogleCredentialResponse,
            auto_select: false
          });
        }
        if (window.google.accounts.oauth2 && !googleTokenClient) {
          googleTokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
            callback: async (tokenResponse) => {
              if (tokenResponse && tokenResponse.access_token) {
                try {
                  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                    headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                  });
                  if (res.ok) {
                    const userInfo = await res.json();
                    const userName = userInfo.name || '구글 회원';
                    const userEmail = userInfo.email || `google_${Date.now()}@gmail.com`;
                    completeOAuthSignIn('Google', userName, userEmail, { providerKey: 'google', accessToken: tokenResponse.access_token });
                    return;
                  }
                } catch (err) {
                  console.error('Google userinfo fetch error:', err);
                }
              }
              openNativeOAuthSheet('Google');
            },
            error_callback: (err) => {
              console.warn('Google auth cancelled/error:', err);
            }
          });
        }
      }
    } catch (e) {
      console.warn('Google SDK init error:', e);
    }
  }

  if (typeof window !== 'undefined') {
    initGoogleSDK();
    window.addEventListener('load', () => {
      initGoogleSDK();
    });
  }

  function handleRealGoogleLogin(opts = {}) {
    setSocialConsentMode(Boolean(opts.forceConsent));
    initGoogleSDK();
    if (googleTokenClient) {
      try {
        googleTokenClient.requestAccessToken({ prompt: 'select_account consent' });
        return;
      } catch (e) {
        console.warn('Request access token error:', e);
      }
    }
    openNativeOAuthSheet('Google');
  }

  // --- Naver Official SDK Real Login ---
  const NAVER_CLIENT_ID = 'j5YHum84smI_wsFW4QWq';
  let naverLoginInstance = null;
  let naverCallbackHandled = false;

  function getNaverCallbackUrl() {
    if (typeof window === 'undefined') return 'https://inewscom100454-spec.github.io/marketingmap/';
    const host = window.location.hostname;
    if (host === 'inewscom100454-spec.github.io') {
      return 'https://inewscom100454-spec.github.io/marketingmap/';
    }
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:3000/';
    }
    const base = window.location.href.split('#')[0].split('?')[0].replace(/\/index\.html$/i, '/');
    return base.endsWith('/') ? base : base + '/';
  }

  function initNaverSDK() {
    try {
      if (typeof window !== 'undefined' && window.naver && window.naver.LoginWithNaverId) {
        if (!naverLoginInstance) {
          const callbackUrl = getNaverCallbackUrl();
          naverLoginInstance = new window.naver.LoginWithNaverId({
            clientId: NAVER_CLIENT_ID,
            callbackUrl: callbackUrl,
            isPopup: true,
            loginButton: { color: "green", type: 1, height: 40 }
          });
          naverLoginInstance.init();
        }
        checkNaverLoginCallback();
      }
    } catch (e) {
      console.warn('Naver SDK init error:', e);
    }
  }

  function naverAccessTokenFromHash() {
    try {
      return new URLSearchParams(window.location.hash.replace(/^#/, '')).get('access_token') || '';
    } catch (e) {
      return '';
    }
  }

  function fetchNaverProfileJsonp(accessToken) {
    return new Promise((resolve, reject) => {
      const cbName = '_naverProfileCb_' + Math.floor(Math.random() * 1e6) + '_' + Date.now();
      const script = document.createElement('script');
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('Naver profile JSONP timeout'));
      }, 6000);
      function cleanup() {
        clearTimeout(timer);
        try { delete window[cbName]; } catch (e) { window[cbName] = null; }
        if (script.parentNode) script.parentNode.removeChild(script);
      }
      window[cbName] = function(data) {
        cleanup();
        if (data && data.resultcode === '00' && data.response) {
          resolve(data.response);
        } else {
          reject(new Error('Naver profile error'));
        }
      };
      script.onerror = function() {
        cleanup();
        reject(new Error('Naver profile script error'));
      };
      script.src = `https://openapi.naver.com/v1/nid/me?access_token=${encodeURIComponent(accessToken)}&oauth_callback=${cbName}`;
      (document.head || document.body || document.documentElement).appendChild(script);
    });
  }

  function deliverNaverAuthResult(name, email, accessToken) {
    if (naverCallbackHandled) return;
    naverCallbackHandled = true;
    if (window.opener) {
      try {
        window.opener.postMessage({
          type: 'NAVER_LOGIN_SUCCESS',
          name: name,
          email: email,
          accessToken: accessToken
        }, window.location.origin);
      } catch (e) {}
      window.close();
    } else {
      completeOAuthSignIn('네이버(NAVER)', name, email, { providerKey: 'naver', accessToken: accessToken });
      if (history.replaceState) {
        history.replaceState(null, document.title, window.location.pathname + window.location.search);
      }
    }
  }

  function checkNaverLoginCallback() {
    try {
      if (naverCallbackHandled) return;
      if (!window.location.hash.includes('access_token')) return;
      const token = naverAccessTokenFromHash();
      if (!token) return;

      const fallbackFetch = () => {
        fetchNaverProfileJsonp(token)
          .then((resp) => {
            const email = resp.email || `naver_${resp.id || Date.now()}@naver.com`;
            const name = resp.name || resp.nickname || '네이버 회원';
            deliverNaverAuthResult(name, email, token);
          })
          .catch(() => {
            deliverNaverAuthResult('네이버 회원', `naver_${Date.now()}@naver.com`, token);
          });
      };

      if (naverLoginInstance && typeof naverLoginInstance.getLoginStatus === 'function') {
        naverLoginInstance.getLoginStatus(function (status) {
          if (status && naverLoginInstance.user) {
            const email = naverLoginInstance.user.getEmail() || `naver_${naverLoginInstance.user.getId() || Date.now()}@naver.com`;
            const name = naverLoginInstance.user.getName() || naverLoginInstance.user.getNickName() || '네이버 회원';
            deliverNaverAuthResult(name, email, token);
          } else {
            fallbackFetch();
          }
        });
      } else {
        fallbackFetch();
      }
    } catch (e) {
      console.warn('checkNaverLoginCallback error:', e);
    }
  }

  if (typeof window !== 'undefined') {
    initNaverSDK();
    window.addEventListener('load', () => {
      initNaverSDK();
    });

    window.addEventListener('message', (event) => {
      if (event.origin === window.location.origin && event.data && event.data.type === 'NAVER_LOGIN_SUCCESS') {
        const { name, email, accessToken } = event.data;
        completeOAuthSignIn('네이버(NAVER)', name, email, { providerKey: 'naver', accessToken });
      }
    });
  }

  function handleRealNaverLogin(opts = {}) {
    setSocialConsentMode(Boolean(opts.forceConsent));
    initNaverSDK();
    if (!window.naver || !window.naver.LoginWithNaverId) {
      openNativeOAuthSheet('네이버(NAVER)');
      return;
    }

    const callbackUrl = getNaverCallbackUrl();
    const state = (naverLoginInstance && typeof naverLoginInstance.generateState === 'function')
      ? naverLoginInstance.generateState()
      : Math.random().toString(36).substring(2, 15);
    try { localStorage.setItem('com.naver.nid.oauth.state_token', state); } catch (e) {}
    try { sessionStorage.setItem('naver_oauth_state', state); } catch (e) {}
    const authUrl = `https://nid.naver.com/oauth2.0/authorize?response_type=token&client_id=${NAVER_CLIENT_ID}&state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(callbackUrl)}&version=js-2.0.2`;
    const popup = window.open(authUrl, 'naver_login', 'titlebar=1,resizable=1,scrollbars=yes,width=520,height=650');
    if (!popup) {
      openNativeOAuthSheet('네이버(NAVER)');
    }
  }

  // 실제 소셜 인증(SDK)을 불러오지 못한 경우: 임의 계정으로 로그인시키지 않고 안내만 표시한다.
  function openNativeOAuthSheet(provider) {
    showAuthFeedback(`${provider} 로그인을 불러오지 못했습니다. 잠시 후 다시 시도하시거나 이메일로 가입해 주세요.`, 'error');
  }

  async function completeOAuthSignIn(provider, name, email, credential) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    const forceConsent = consumeSocialConsentMode();

    // 회원가입(STEP 1/3)에서 시작하기를 클릭한 경우에는 무조건 약관·마케팅 동의 단계(STEP 2/3)를 거친다.
    if (forceConsent) {
      openSocialConsentGate({ provider, name: cleanName, email: cleanEmail, credential });
      return;
    }

    // 로그인 탭에서 호출된 경우에도 약관 동의 이력(consentVersion >= 2)이 없으면 약관·마케팅 동의 단계를 먼저 거친다.
    const existingLocal = getLocalUsersDb().find((u) => u.email.toLowerCase() === cleanEmail);
    let isConsentedExistingMember = Boolean(existingLocal && existingLocal.termsAgreedAt && existingLocal.consentVersion >= 2);
    if (!isConsentedExistingMember && !existingLocal) {
      try {
        const resp = await fetch(`${getApiBaseUrl()}/api/auth/check-email?email=` + encodeURIComponent(cleanEmail));
        if (resp.ok) {
          const data = await resp.json();
          isConsentedExistingMember = data.available === false;
        }
      } catch (e) {
        // 서버 API가 없는 정적 호스팅에서는 로컬 DB 결과만 사용
      }
    }

    if (isConsentedExistingMember) {
      return finalizeOAuthSignIn(provider, cleanName, cleanEmail, { credential });
    }
    openSocialConsentGate({ provider, name: cleanName, email: cleanEmail, credential });
  }

  // opts.termsAgreed: 약관 동의 완료 여부, opts.marketingOptIn: 마케팅 수신 동의(사용자가 직접 체크한 경우에만 true)
  async function finalizeOAuthSignIn(provider, name, email, opts = {}) {
    const consentAt = new Date().toISOString();
    const credential = opts.credential || null;
    let socialUser = {
      id: 'usr_oauth_' + Date.now(),
      name: name || '회원',
      brand: '',
      email,
      provider,
      createdAt: consentAt
    };
    if (opts.termsAgreed) {
      socialUser.termsAgreedAt = consentAt;
      socialUser.consentVersion = 2;
      socialUser.marketingOptIn = Boolean(opts.marketingOptIn);
      socialUser.marketingConsentAt = opts.marketingOptIn ? consentAt : '';
    }
    let token = '';

    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/auth/social`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          providerKey: credential ? (credential.providerKey || '') : '',
          accessToken: credential ? (credential.accessToken || '') : '',
          idToken: credential ? (credential.idToken || '') : '',
          termsAgreed: Boolean(opts.termsAgreed),
          marketingOptIn: Boolean(opts.marketingOptIn)
        })
      });
      const data = await resp.json().catch(() => null);
      if (data && typeof data.ok === 'boolean') {
        if (data.needsConsent) {
          // 서버에 아직 없는 신규 회원 → 약관 동의 단계부터 진행
          openSocialConsentGate({ provider, name: socialUser.name, email: socialUser.email, credential });
          return;
        }
        if (!data.ok) {
          // 서버가 인증을 거절한 경우에는 절대 로컬 로그인으로 넘어가지 않는다
          showLoginModal('', 'login');
          showAuthFeedback(data.message || '소셜 로그인에 실패했습니다. 다시 시도해 주세요.', 'error');
          return;
        }
        socialUser = { ...socialUser, ...data.user };
        token = data.token || '';
      }
      // data가 없으면 서버 API가 없는 정적 호스팅(GitHub Pages 등) → 브라우저 로컬 가입으로 처리
    } catch (e) {
      // 네트워크 오류 시 정적 호스팅과 동일하게 로컬 처리
    }

    closeLoginModal();
    saveLocalUserRecord(socialUser);
    setLoggedInSession(socialUser, token);
    triggerPendingAuthActions();

    showAuthFeedback(`🎉 환영합니다, <strong>${escapeHtml(socialUser.name)} 대표님</strong>!`, 'success');
  }

  // Circular social buttons event binding
  const btnCircleGoogle = document.getElementById('btn-circle-google');
  if (btnCircleGoogle) {
    btnCircleGoogle.addEventListener('click', () => handleRealGoogleLogin({ forceConsent: false }));
  }
  const btnCircleNaver = document.getElementById('btn-circle-naver');
  if (btnCircleNaver) {
    btnCircleNaver.addEventListener('click', () => handleRealNaverLogin({ forceConsent: false }));
  }
  const btnCircleKakao = document.getElementById('btn-circle-kakao');
  if (btnCircleKakao) {
    btnCircleKakao.addEventListener('click', () => handleRealKakaoLogin({ forceConsent: false }));
  }

  // --- 1:1 Floating Support Chatbot (Connected to /api/chat & AI Engine) ---
  const supportChatTrigger = document.getElementById('support-chat-trigger');
  const supportChatPanel = document.getElementById('support-chat-panel');
  const btnCloseSupport = document.getElementById('btn-close-support');
  const btnSendSupport = document.getElementById('btn-send-support');
  const supportChatInput = document.getElementById('support-chat-input');
  const supportChatMessages = document.getElementById('support-chat-messages');

  const AUDREY_SYSTEM_INSTRUCTION =
    '당신은 "성공을 향한 가장 빠른 지름길, 마케팅맵(MarketingMap)"의 AI 비서 오드리(Audrey)입니다. ' +
    '마케팅 컨설턴트 이영현 교수의 30년 실전 노하우와 소비자 심리 5단계 3TAI 전략을 바탕으로 대한민국 모든 사업자의 성장을 돕기 위해 다음 최신 기준에 따라 간결하고 정중하게 답변하세요:\n' +
    '0. 3TAI 5단계 정확한 정의(반드시 이 정의로 안내):\n' +
    '   - 1. 계기(Trigger): 소비자가 SNS·콘텐츠 등에서 처음 관심을 갖는 계기\n' +
    '   - 2. 목표(Target): 해결할 목표 의식이 생겨 검색포털·AI에 검색하고 질문하는 단계 ("타겟 고객 설정"이 아님)\n' +
    '   - 3. 생각(Thinking): 검색포털·AI·리뷰를 동원해 브랜드를 비교하고 검증하는 단계\n' +
    '   - 4. 실행(Action): 확보한 정보를 바탕으로 실제 구매·예약에 이르는 단계\n' +
    '   - 5. 자기성찰(Introspection): 구매 후 만족도에 따라 추천 리뷰(선플)나 악플로 표출하는 단계\n' +
    '1. MarketingMap Studio 이용 방법: STEP 01에 상호명과 플레이스·웹사이트·쇼핑몰 링크를 넣고 [자동 분석] → STEP 02에서 주력 상품·강점·단점/보완점·타겟 고객 확인 → STEP 03에 현재 시급한 고민과 월 마케팅 예산 입력 후 [맞춤 마케팅 전략 생성] 클릭. 새 브랜드는 상단 [새 브랜드 분석]으로 초기화 가능.\n' +
    '2. 6대 전략 리포트: ① 브랜드 스토리 ② 검색 포털 마케팅 전략(선택 이유·추천 후보 키워드 TOP 10·플레이스 최적화 5단계·3TAI 로드맵) ③ AI 추천(AEO/GEO) 전략(AEO 5선·GEO 5선) ④ SNS 채널별 마케팅 전략(5대 채널 프롬프트) ⑤ 인플루언서 마케팅 전략 ⑥ AI 마케팅 자동화 구축(어사이드AI·피클).\n' +
    '3. 요금제 및 보관함: Starter 무료 회원(0원/평생 무료, AI 전략 생성 & 보관함 최대 3개·기존 항목 삭제 시 계속 무료 저장), 비즈니스 프로 Pro(월 19,000원·사전 문의, 보관함 무제한·다수 브랜드 캠페인 관리·우선 지원), Franchise & B2B(별도 문의).\n' +
    '4. 생성형 AI 안내 시 ChatGPT와 Gemini를 반드시 함께 언급하고, 리뷰 이벤트·체험단 안내 시 공정위 경제적 이해관계(광고·협찬) 표시 의무를 함께 안내하세요.';

  const supportChatHistory = [];
  window.supportChatHistory = supportChatHistory;
  let supportChatPending = false;

  if (supportChatTrigger && supportChatPanel) {
    supportChatTrigger.addEventListener('click', () => {
      supportChatPanel.classList.toggle('active');
      if (supportChatPanel.classList.contains('active') && supportChatInput) {
        setTimeout(() => supportChatInput.focus(), 100);
      }
    });
  }

  if (btnCloseSupport && supportChatPanel) {
    btnCloseSupport.addEventListener('click', () => {
      supportChatPanel.classList.remove('active');
    });
  }

  function format3TaiHtml(str) {
    return escapeHtml(str).replace(/3TAI/g, '3<sup class="tai-sup">T</sup>AI');
  }

  function formatSupportBubbleHtml(rawText) {
    const safe = escapeHtml(String(rawText || '').trim());
    return safe
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/3TAI/g, '3<sup class="tai-sup">T</sup>AI')
      .replace(/\n/g, '<br>');
  }

  function appendSupportMessage(sender, text, opts = {}) {
    if (!supportChatMessages) return null;
    const msg = document.createElement('div');
    msg.className = `support-msg ${sender}`;
    const avatarHtml = sender === 'bot'
      ? '<div class="support-avatar support-avatar-img-wrap"><img src="assets/audrey_avatar.png" alt="오드리"></div>'
      : '<div class="support-avatar user-avatar-badge">나</div>';
    const bubbleHtml = opts.isHtml ? text : (sender === 'bot' ? formatSupportBubbleHtml(text) : escapeHtml(text));
    msg.innerHTML = `
      ${avatarHtml}
      <div class="support-bubble">${bubbleHtml}</div>
    `;
    supportChatMessages.appendChild(msg);
    supportChatMessages.scrollTop = supportChatMessages.scrollHeight;
    return msg;
  }

  function getSupportFormContext() {
    const concern = (document.getElementById('input-concern')?.value || '').trim();
    const budget = (document.getElementById('input-budget')?.value || '').trim();
    return {
      brand: (document.getElementById('input-brand')?.value || '').trim(),
      url: (document.getElementById('input-url')?.value || '').trim(),
      category: typeof getResolvedCategory === 'function' ? getResolvedCategory() : '',
      idea: (document.getElementById('input-idea')?.value || '').trim(),
      strength: (document.getElementById('input-strength')?.value || '').trim(),
      region: (document.getElementById('input-region')?.value || '').trim(),
      target: (document.getElementById('input-target')?.value || '').trim(),
      revenue: [concern, budget].filter(Boolean).join(' / ')
    };
  }

  function buildClientAudreyReply(message, history = [], context = {}) {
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

    let detectedBiz = (context.brand || context.idea || '').trim();
    if (!detectedBiz) {
      const bizMatch = combinedContextText.match(/(고깃집|삼겹살|음식점|식당|카페|베이커리|디저트|술집|이자카야|미용실|헤어샵|네일|필라테스|헬스장|PT|학원|교습소|병원|치과|한의원|성형외과|피부과|부동산|인테리어|쇼핑몰|스마트스토어|프랜차이즈|스타트업|B2B|변호사|세무사|노무사)/);
      if (bizMatch) detectedBiz = bizMatch[1];
    }
    const bizPrefix = detectedBiz ? `**${detectedBiz}** 비즈니스 맥락을 기준으로 ` : '';

    if (/^(안녕|안녕하세요|반가워|하이|hello|hi|오드리)/i.test(q) && q.length < 18) {
      return `안녕하세요, 대표님. **MarketingMap AI 비서 오드리(Audrey)**입니다.\n\n${detectedBiz ? `현재 관심 있으신 **${detectedBiz}** 마케팅 전략부터 ` : ''}**웹주소 자동 분석, 5대 맞춤 마케팅 전략(브랜드 스토리 · 검색 포털 · AI 추천 AEO/GEO · SNS 5대 채널 · 인플루언서), 무료 보관함(3개) 및 Pro 요금제**까지 무엇이든 편하게 질문해 주세요.`;
    }

    if (/누구|정체|무슨\s*일|역할|어떤\s*봇/.test(qLower)) {
      return `저는 마케팅 컨설턴트 **이영현 교수의 30년 실전 노하우와 3TAI 전략**을 바탕으로 맞춤형 마케팅 설계도를 제시하는 **MarketingMap AI 비서 오드리(Audrey)**입니다.\n\n- **MarketingMap Studio 활용 안내**: 웹주소 자동 분석, 5대 전략 리포트 생성, 원클릭 복사, 보관함 관리, A4 PDF 출력\n- **실전 마케팅 자문**: 네이버 플레이스 상위노출, ChatGPT·Gemini AI 추천(AEO/GEO), SNS 5대 채널 콘텐츠, 인플루언서·체험단·PPL 전략\n\n현재 고민 중인 업종이나 마케팅 채널을 말씀해 주시면 맞춤 실행 방안을 바로 안내해 드리겠습니다.`;
    }

    if (/api\s*키|api\s*설정|키\s*오류|\.env|엔진\s*설정/.test(qLower)) {
      return `**MarketingMap AI 엔진 및 API 연동 안내**입니다.\n\n1. **별도 키 없이 즉시 이용**: 별도 API 키를 입력하지 않아도 웹주소 자동 분석과 5대 마케팅 전략 리포트를 바로 생성하실 수 있습니다.\n2. **실시간 Gemini AI 정밀 분석**: 서버 환경 또는 우측 상단 **[설정]**에서 Google Gemini API 키를 연동하시면 실제 웹사이트 내용을 심층 분석해 브랜드 맞춤형 키워드와 전략을 정밀하게 설계합니다.\n\n생성된 프롬프트는 **ChatGPT · Gemini** 등에 바로 복사해 무제한 확장하실 수 있습니다.`;
    }

    if (/요금|가격|결제|무료|유료|보관함|저장|회원가입/.test(qLower)) {
      return `**MarketingMap 요금제 및 보관함 안내**입니다.\n\n- **Starter 무료 회원 (0원 / 평생 무료)**: 웹주소 자동 분석과 5대 마케팅 전략 리포트를 무료로 생성하고, **보관함에 최대 3개**까지 저장할 수 있습니다. 3개가 가득 찼을 때도 기존 항목을 삭제하면 새 전략을 계속 무료로 저장·이용하실 수 있습니다.\n- **비즈니스 프로 Pro (월 19,000원)**: 여러 브랜드나 시즌 캠페인을 운영하시는 대표님·대행사를 위해 **보관함 무제한**, 실시간 Gemini AI 정밀 분석, PDF 무제한 출력을 제공합니다.\n- **Franchise & B2B (별도 문의)**: 다점포·프랜차이즈·기업 맞춤형 도입을 지원합니다.`;
    }

    if (/사용법|사용\s*방법|어떻게\s*써|리포트\s*생성|시작하는\s*법|자동\s*분석|생성법/.test(qLower)) {
      return `**MarketingMap Studio 3단계 활용 가이드**입니다.\n\n1. **STEP 01 (브랜드 & 링크 자동 분석)**: 좌측 상단에 **상호명**과 **플레이스·웹사이트·쇼핑몰 링크**를 넣고 **[자동 분석]**을 클릭합니다.\n2. **STEP 02~03 (분석 확인 & 고민·예산 입력)**: 자동 추출된 주력 상품·강점·타겟 고객을 확인하고, **현재 가장 시급한 고민**과 **월 마케팅 예산**을 입력한 뒤 **[맞춤 마케팅 전략 생성]**을 누릅니다.\n3. **5대 전략 리포트 활용**: ① 브랜드 스토리 ② 검색 포털 마케팅(TOP 10 키워드·플레이스 최적화·3TAI 로드맵) ③ AI 추천(AEO/GEO 10선) ④ SNS 5대 채널 프롬프트(블로그·유튜브·인스타·틱톡·당근) ⑤ 인플루언서 전략을 바로 복사하거나 PDF로 출력하세요.\n\n새 브랜드를 분석할 때는 좌측 상단 **[새 브랜드 분석]** 버튼으로 한 번에 초기화할 수 있습니다.`;
    }

    if (/제휴|도입|다점포|프랜차이즈|대행사|엔터프라이즈|협업|파트너|배너|입점/.test(qLower)) {
      return `**다점포 · 기업 제휴 및 파트너 배너 입점 안내**입니다.\n\n- **프랜차이즈 · 대행사 B2B 도입**: 가맹점별 지역 키워드 및 전략 일괄 설계, 브랜드 전용 프롬프트 튜닝, 다중 클라이언트 보관함을 맞춤형으로 지원합니다.\n- **공식 파트너 배너 입점**: 고려대학교 AI온라인마케팅과정, 1프로카페, 1프로마켓, 이영현 교수, 러브리타투, 『동두천 장미미용실』과 함께 마케팅맵 상단 롤링 배너·추천 파트너 영역 입점이 가능합니다.\n\n희망하시는 브랜드명과 연락처를 채팅으로 남겨주시거나 **inewscom100454@gmail.com**으로 문의 주시면 담당팀이 신속히 안내해 드리겠습니다.`;
    }

    if (/플레이스|스마트플레이스|지도|상위\s*노출|순위|영수증\s*리뷰|seo/.test(qLower)) {
      return `${bizPrefix}**네이버 플레이스 상위 노출(SEO) 핵심 실행 전략**입니다.\n\n1. **대표 키워드·상세 설명 정비**: 네이버 애즈와 구글 애즈 키워드 도구에서 확인한 세부 키워드를 플레이스 대표 키워드와 상세 설명 첫 문단에 일관되게 반영하세요.\n2. **새소식 정기 발행 및 최신성 유지**: 주 1~2회 시즌 혜택·신메뉴·이용 가이드를 키워드와 함께 업로드해 플레이스 활성도를 높이세요.\n3. **사진 포함 영수증 리뷰 & 키워드 답글**: 영수증 리뷰를 유도하고 24시간 내 답글에 지역명과 주력 상품 키워드를 자연스럽게 녹여 전환율과 검색 매칭을 동시에 끌어올리세요.`;
    }

    if (/블로그|체험단|포스팅|원고|인플루언서|ppl/.test(qLower)) {
      return `${bizPrefix}**블로그 & 인플루언서 마케팅 실전 전략**입니다.\n\n1. **세부 키워드 중심 포스팅**: 광역 키워드 대신 '[지역/상황 + 주력 상품 + 문제 해결]' 조합으로 상위 노출을 선점하세요.\n2. **채널별 인플루언서 믹스**: 검색 축적은 **블로그 체험단**, 단기 바이럴은 **인스타그램 릴스**, 신뢰·설득은 **유튜버 및 PPL**로 목적을 나누어 집행하세요.\n3. **바로 쓰는 프롬프트 & 템플릿**: 우측 **[SNS 채널별 마케팅 전략]**과 **[인플루언서 마케팅 전략]** 탭에서 채널별 프롬프트와 섭외 DM·가이드라인을 원클릭 복사해 실행하실 수 있습니다.`;
    }

    if (/인스타|릴스|유튜브|쇼츠|숏폼|영상|틱톡|sns/.test(qLower)) {
      return `${bizPrefix}**SNS 5대 채널(블로그·유튜브·인스타·틱톡·당근) 실전 공식**입니다.\n\n1. **첫 3초 후킹(Hook)**: 릴스·쇼츠·틱톡은 가장 강한 비주얼이나 고객의 고민을 3초 안에 던져 이탈을 막으세요.\n2. **ChatGPT · Gemini 프롬프트 확장**: 우측 **[SNS 채널별 마케팅 전략]** 탭의 19종 맞춤 프롬프트를 복사해 **ChatGPT**나 **Gemini**에 붙여 넣으면 즉시 대본과 원고가 완성됩니다.\n3. **명확한 전환 동선(CTA)**: 프로필 링크, 플레이스 저장, 고정 댓글 안내로 실제 문의·방문까지 연결하세요.`;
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

    const prevNote = prevUserTurns.length > 0
      ? `앞서 말씀해주신 내용("${prevUserTurns[prevUserTurns.length - 1].slice(0, 35)}")에 이어 `
      : '';

    return `대표님, ${prevNote}${bizPrefix}질문해주신 **"${q}"**에 대한 오드리의 실전 마케팅 제안입니다.\n\n1. **브랜드 스토리 & 선택 이유 명확화**: 가격 경쟁을 넘어 고객이 우리 브랜드를 선택해야 하는 기준과 차별점을 한 문장으로 정리해 플레이스·홈페이지 상단에 배치하세요.\n2. **3TAI 5단계 흐름 구축**: SNS 접점(계기) → 네이버·구글·AI 검색(목표) → 후기·블로그 검증(생각) → 구매·예약(실행) → 리뷰 축적(자기성찰)의 선순환 구조를 만드세요.\n3. **ChatGPT · Gemini 즉시 실행**: 좌측 스튜디오에서 브랜드명과 링크로 5대 전략을 생성한 뒤 각 탭의 프롬프트를 복사해 바로 콘텐츠로 발행해 보세요.\n\n더 구체적인 **업종, 주력 상품, 또는 월 예산**을 알려주시면 맞춤 실행 순서를 상세히 정리해 드리겠습니다.`;
  }

  async function requestAudreyChatReply(userMessage) {
    const context = getSupportFormContext();
    const historySnapshot = supportChatHistory.slice(-16);
    const clientProvider = (localStorage.getItem('ai_provider') || '').trim();
    const geminiKey = (localStorage.getItem('gemini_api_key') || '').trim();
    const geminiModel = (localStorage.getItem('gemini_model') || 'gemini-3.5-flash-lite').trim();
    const openaiKey = (localStorage.getItem('openai_api_key') || '').trim();
    const openaiModel = (localStorage.getItem('openai_model') || 'gpt-4o-mini').trim();

    const clientApiKey = clientProvider === 'openai' ? openaiKey : (geminiKey || openaiKey);
    const clientModel = clientProvider === 'openai' ? openaiModel : (geminiKey ? geminiModel : openaiModel);

    // 1. 백엔드 /api/chat 엔드포인트 호출 (보안 #2: 사용자 API 키는 서버로 전송하지 않음)
    try {
      const resp = await fetch(`${getApiBaseUrl()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          history: historySnapshot,
          context
        })
      });
      if (resp.ok) {
        const data = await resp.json().catch(() => null);
        if (data && data.ok && data.reply) {
          return String(data.reply).trim();
        }
      }
    } catch (e) {
      // 정적 호스팅(GitHub Pages 등)에서 백엔드 미연결 시 클라이언트 AI 호출 또는 오드리 엔진으로 이어진다
    }

    // 2. 정적 호스팅 환경에서 브라우저에 Gemini / OpenAI API 키가 설정된 경우 직접 호출
    if (geminiKey && clientProvider !== 'openai') {
      try {
        const contents = historySnapshot.map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }]
        }));
        contents.push({ role: 'user', parts: [{ text: userMessage }] });
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: AUDREY_SYSTEM_INSTRUCTION }] },
            contents,
            generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
          })
        });
        if (r.ok) {
          const j = await r.json();
          const text = (j.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('').trim();
          if (text) return text;
        }
      } catch (e) {}
    } else if (openaiKey) {
      try {
        const messages = [
          { role: 'system', content: AUDREY_SYSTEM_INSTRUCTION },
          ...historySnapshot.map((h) => ({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content })),
          { role: 'user', content: userMessage }
        ];
        const r = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`
          },
          body: JSON.stringify({ model: openaiModel, messages, temperature: 0.7 })
        });
        if (r.ok) {
          const j = await r.json();
          const text = (j.choices?.[0]?.message?.content || '').trim();
          if (text) return text;
        }
      } catch (e) {}
    }

    // 3. 키 미설정 정적 환경에서도 대화 맥락을 유지하는 오드리 비즈니스 어시스턴트 응답 반환
    return buildClientAudreyReply(userMessage, historySnapshot, context);
  }

  async function submitSupportMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text || supportChatPending) return;

    appendSupportMessage('user', text);
    if (supportChatInput && supportChatInput.value.trim() === text) {
      supportChatInput.value = '';
    }

    supportChatPending = true;
    if (btnSendSupport) btnSendSupport.disabled = true;

    const loadingMsg = appendSupportMessage('bot', '오드리가 답변을 작성하고 있습니다...', { isHtml: false });
    const bubbleEl = loadingMsg ? loadingMsg.querySelector('.support-bubble') : null;

    try {
      const reply = await requestAudreyChatReply(text);
      supportChatHistory.push({ role: 'user', content: text });
      supportChatHistory.push({ role: 'assistant', content: reply });
      if (bubbleEl) {
        bubbleEl.innerHTML = formatSupportBubbleHtml(reply);
      } else {
        appendSupportMessage('bot', reply);
      }
      if (supportChatMessages) {
        supportChatMessages.scrollTop = supportChatMessages.scrollHeight;
      }
    } catch (err) {
      const errReply = '일시적인 통신 오류가 발생했습니다. 잠시 후 다시 질문해 주세요.';
      if (bubbleEl) {
        bubbleEl.innerHTML = formatSupportBubbleHtml(errReply);
      }
    } finally {
      supportChatPending = false;
      if (btnSendSupport) btnSendSupport.disabled = false;
    }
  }

  window.sendSupportFaq = function(key) {
    const questions = {
      howto: '웹주소 자동 분석과 5대 맞춤 마케팅 전략 생성 방법을 알려주세요',
      pricing: '무료 보관함(최대 3개) 이용 방법과 비즈니스 프로(Pro) 요금제를 알려주세요',
      ai_search: 'AI 추천(AEO·GEO) 전략과 ChatGPT·Gemini 프롬프트 활용법을 알려주세요',
      enterprise: '다점포·기업 제휴 도입 및 추천 파트너 배너 입점 문의는 어떻게 하나요?',
      api_error: 'API 키 없이 무료로 사용하는 방법과 Gemini AI 연동 방법이 궁금해요'
    };
    const qText = questions[key] || String(key || '').trim();
    if (qText) submitSupportMessage(qText);
  };

  function handleSupportSubmit() {
    if (!supportChatInput) return;
    const text = supportChatInput.value.trim();
    if (!text) return;
    submitSupportMessage(text);
  }

  if (btnSendSupport && supportChatInput) {
    btnSendSupport.addEventListener('click', handleSupportSubmit);
    supportChatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSupportSubmit();
      }
    });
  }

  if (btnCloseLogin) {
    btnCloseLogin.addEventListener('click', closeLoginModal);
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthFeedback('');

      const emailVal = (document.getElementById('login-email')?.value || '').trim().toLowerCase();
      const passwordVal = document.getElementById('login-password')?.value || '';

      if (!emailVal || !passwordVal) {
        showAuthFeedback('이메일과 비밀번호를 모두 입력해 주세요.', 'error');
        return;
      }

      const btnSubmitLogin = document.getElementById('btn-submit-login');
      if (btnSubmitLogin) btnSubmitLogin.disabled = true;

      let loggedInUser = null;
      let token = '';

      try {
        const resp = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailVal, password: passwordVal })
        });
        const data = await resp.json();
        if (resp.ok && data.ok) {
          loggedInUser = data.user;
          token = data.token || '';
        } else {
          // 서버가 JSON으로 거절한 경우(비밀번호 오류·잠금·없는 계정)에는 브라우저에 남은 로컬 계정으로 로그인시키지 않는다
          showAuthFeedback(data.message || '이메일 또는 비밀번호가 일치하지 않습니다.', 'error');
          if (btnSubmitLogin) btnSubmitLogin.disabled = false;
          return;
        }
      } catch (networkErr) {
        // Offline / static fallback verification
        const localDb = getLocalUsersDb();
        const localMatch = localDb.find(u => u.email.toLowerCase() === emailVal);
        if (!localMatch) {
          showAuthFeedback('가입되지 않은 이메일입니다. 먼저 [회원가입] 탭에서 가입해 주세요.', 'error');
          if (btnSubmitLogin) btnSubmitLogin.disabled = false;
          return;
        }
        if (localMatch.passwordHash && localMatch.passwordHash !== simpleHash(passwordVal)) {
          showAuthFeedback('비밀번호가 일치하지 않습니다. 다시 확인해 주세요.', 'error');
          if (btnSubmitLogin) btnSubmitLogin.disabled = false;
          return;
        }
        loggedInUser = localMatch;
      }

      saveLocalUserRecord(loggedInUser);
      setLoggedInSession(loggedInUser, token);
      showAuthFeedback(`✅ 환영합니다, <strong>${escapeHtml(loggedInUser.name)}님</strong>!`, 'success');

      setTimeout(() => {
        if (btnSubmitLogin) btnSubmitLogin.disabled = false;
        closeLoginModal();
        triggerPendingAuthActions();
      }, 450);
    });
  }

  // --- Partner & Sponsor Ad Banner System (Top Slim Ribbon + Waiting Spotlight + Tab Contextual + Bottom 5-Card Grid) ---
  const PARTNER_AD_BANNERS = [
    {
      id: 'korea-univ-ai-marketing',
      category: '고려대 미래교육원',
      name: '고려대학교 AI온라인마케팅과정',
      image: 'assets/partners/kuamp.jpg',
      imgPos: 'center center',
      proof: '2015년 국내 최초 개설 · CEO·전문가 1,000명+ · 성공사례 500건+',
      ribbonCopy: '2015년 국내 최초 개설 · CEO·전문가 1,000명+ · 500건+ 실전 성공사례',
      cardDesc: '고려대학교 미래교육원 AI온라인마케팅 최고위·전문가 과정. "지금이라도 오게 되어 다행"이라 말하는 실전 성과 중심 교육입니다.',
      tabContextCopy: '검색·3TAI·AI 마케팅을 직접 체계적으로 마스터하고 싶다면 — 2015년 국내 최초 개설, 1,000명 이상의 CEO·전문가가 증명한 고려대 미래교육원 실전 과정을 확인해 보세요.',
      cta: '과정 자세히 보기 ↗',
      accent: '#8B1E24',
      url: 'https://www.kuamp.co.kr/'
    },
    {
      id: 'one-percent-cafe',
      category: '프라이빗 공간대여',
      name: '1프로카페',
      image: 'assets/partners/1procafe.jpg',
      imgPos: 'center 42%',
      proof: '노원 상계동 · 최대 40인 카페형 강의실 · 무료 주차',
      ribbonCopy: '오직 한 팀만을 위한 최대 40인 프라이빗 카페형 강의실 (노원 상계동 · 무료 주차)',
      cardDesc: '입시설명회·기업 워크숍·세미나·정기 스터디에 최적화된 노원 상계동 프라이빗 공간대여.',
      tabContextCopy: 'AI 마케팅 스터디·고객 설명회·팀 워크숍 공간이 필요하다면 — 오직 한 팀만을 위한 노원 상계동 최대 40인 프라이빗 카페형 강의실 1프로카페를 만나보세요.',
      cta: '공간 예약 · 안내 ↗',
      accent: '#18181b',
      url: 'https://www.1procafe.com/'
    },
    {
      id: 'one-percent-market',
      category: '단체선물 · 스마트스토어',
      name: '1프로마켓',
      image: 'assets/partners/1promarket_bg.jpg',
      imgPos: 'center 32%',
      proof: '제1 완벽한 선물 · 워크숍·세미나·골프·러닝 단체선물',
      ribbonCopy: '제1 완벽한 선물 · 가족·러닝·골프·워크숍·세미나 단체선물 & 기능성 케어 전문',
      cardDesc: '워크숍·세미나·골프·러닝 단체선물부터 약국 판매용 기능성 바디·헤어·건강 케어까지 엄선.',
      tabContextCopy: '체험단 답례품·고객 감사 선물·워크숍·세미나 단체선물이 필요하다면 — 제1 완벽한 선물, 약국 판매용 기능성 케어와 단체선물 전문 1프로마켓을 둘러보세요.',
      cta: '스마트스토어 가기 ↗',
      accent: '#d8635c',
      url: 'https://smartstore.naver.com/1promarket'
    },
    {
      id: 'prof-lee-younghyun',
      category: '강연 · 3TAI 컨설팅',
      name: '이영현 교수',
      image: 'assets/partners/20hyun.png',
      imgPos: 'center 22%',
      proof: '30년 광고기획 · 1,000+ 기업 컨설팅 · 세계 유일 실행부여가',
      ribbonCopy: '30년 광고기획 · 1,000+ 기업 컨설팅 · 3TAI 전략 창시자 & 실행부여가 이영현 교수',
      cardDesc: '『동두천 장미미용실』·『키워드 전쟁』 저자. 기업·기관 AI·SNS 마케팅 특강 및 실전 컨설팅.',
      tabContextCopy: '브랜드 스토리와 3TAI 전략을 우리 조직에 바로 실행하고 싶다면 — "실행 없이는 일장춘몽!" 30년 광고기획·1,000+ 기업 컨설팅 이영현 교수의 특강과 자문을 확인하세요.',
      cta: '공식 홈페이지 ↗',
      accent: '#2563eb',
      url: 'https://20hyun.com/'
    },
    {
      id: 'lovely-tattoo',
      category: 'KC안전인증 · 주문제작',
      name: '러브리타투',
      image: 'assets/partners/lovelytattoo_bg.jpg',
      imgPos: 'center 35%',
      proof: 'KC안전인증 · 다이소 납품 · 타투스티커 직영 제작공장',
      ribbonCopy: '수천여 기업이 선택한 KC안전인증 · 다이소 납품 타투스티커 직영 제작공장',
      cardDesc: '수천여 기업·브랜드 행사, 페스티벌 판촉물부터 패션·어린이까지 안전한 직영 주문제작 공장.',
      tabContextCopy: 'SNS 인증샷과 오프라인 팝업·축제 바이럴 굿즈가 필요하다면 — 수천여 기업과 다이소가 선택한 KC안전인증 타투스티커 직영 제작공장 러브리타투에 문의해 보세요.',
      cta: '주문제작 · 상품 보기 ↗',
      accent: '#9333ea',
      url: 'https://m.lovelytattoo.co.kr/'
    },
    {
      id: 'dongducheon-rose-salon',
      category: '베스트셀러 · 3TAI 원전',
      name: '동두천 장미미용실',
      image: 'assets/partners/dongducheon_bg.jpg',
      imgPos: 'center 48%',
      proof: '이영현 교수 저서 · 오드리북스 · 3TAI 성공 전략 완결판',
      ribbonCopy: '가난과 한계를 넘어 예견된 기적을 만든 3TAI 전략 원전 · 자기계발 베스트셀러 『동두천 장미미용실』',
      cardDesc: '이영현 교수의 3TAI 전략과 실행 철학을 담은 자기계발 베스트셀러. 소비자 심리와 삶의 성공 패턴을 한 권에 담았습니다.',
      tabContextCopy: '방금 확인하신 3TAI 5단계 전략의 탄생 배경과 삶의 성공 패턴을 깊이 있게 만나보세요 — 이영현 교수의 자기계발 베스트셀러 저서 『동두천 장미미용실』.',
      cta: '교보문고 자세히 보기 ↗',
      accent: '#be123c',
      url: 'https://product.kyobobook.co.kr/detail/S000212988137'
    }
  ];

  function initPartnerAdBanners() {
    const ribbonEl = document.getElementById('top-partner-ribbon');
    const ribbonThumb = document.getElementById('ribbon-thumb');
    const catBadge = document.getElementById('ribbon-cat-badge');
    const brandNameEl = document.getElementById('ribbon-brand-name');
    const copyEl = document.getElementById('ribbon-copy');
    const mainLink = document.getElementById('ribbon-main-link');
    const ctaBtn = document.getElementById('ribbon-cta-btn');
    const dotsWrap = document.getElementById('ribbon-dots');
    const prevBtn = document.getElementById('ribbon-prev');
    const nextBtn = document.getElementById('ribbon-next');
    const gridEl = document.getElementById('partner-cards-grid');
    const ppzFeaturedEl = document.getElementById('placeholder-partner-featured');
    const ppzGridEl = document.getElementById('placeholder-partner-grid');
    const bottomShowcaseEl = document.getElementById('partner-showcase-section');

    function handlePartnerClick(e, partner) {
      if (partner.url && /^https?:\/\//i.test(partner.url)) {
        return; // Allow normal external link open in new tab
      }
      e.preventDefault();
      const isCardClick = e.currentTarget && (
        e.currentTarget.classList.contains('partner-ad-card') ||
        e.currentTarget.classList.contains('ppz-featured-card') ||
        e.currentTarget.classList.contains('ppz-mini-card')
      );
      if (isCardClick) {
        const chatPanel = document.getElementById('support-chat-panel');
        const chatInput = document.getElementById('support-chat-input');
        if (chatPanel) chatPanel.classList.add('active');
        if (chatInput) {
          chatInput.value = `[${partner.name}] 관련 안내 및 바로가기 링크 문의드립니다.`;
          chatInput.focus();
        }
        return;
      }
      const visibleZone = (bottomShowcaseEl && !bottomShowcaseEl.classList.contains('hidden'))
        ? bottomShowcaseEl
        : document.getElementById('placeholder-partner-zone');
      if (visibleZone) {
        visibleZone.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const cardEl = visibleZone.querySelector(`[data-partner-id="${partner.id}"]`);
        if (cardEl) {
          cardEl.classList.add('highlight-flash');
          setTimeout(() => cardEl.classList.remove('highlight-flash'), 1000);
        }
      }
    }

    // 0. Render Waiting Placeholder Partner Spotlight Zone (Design B: Symmetrical 2x3 Full-Bleed Grid for 6 Partners)
    if (ppzFeaturedEl && PARTNER_AD_BANNERS.length > 0) {
      if (PARTNER_AD_BANNERS.length % 2 === 0) {
        ppzFeaturedEl.innerHTML = '';
        ppzFeaturedEl.style.display = 'none';
      } else {
        ppzFeaturedEl.style.display = '';
        const feat = PARTNER_AD_BANNERS[0];
        const isExt = Boolean(feat.url && /^https?:\/\//i.test(feat.url));
        ppzFeaturedEl.innerHTML = `
          <a class="ppz-featured-card design-b-featured" data-partner-id="${escapeHtml(feat.id)}" href="${isExt ? escapeHtml(feat.url) : '#placeholder-partner-zone'}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''} style="--card-accent: ${escapeHtml(feat.accent)}; --img-pos: ${escapeHtml(feat.imgPos || 'center center')};">
            <img class="design-b-bg-img" src="${escapeHtml(feat.image)}" alt="${escapeHtml(feat.name)}">
            <span class="design-b-corner-label">PARTNER</span>
            <div class="ppz-featured-left">
              <div class="ppz-featured-meta">
                <span class="ppz-featured-cat">${format3TaiHtml(feat.category)}</span>
              </div>
              <h4 class="ppz-featured-title">${escapeHtml(feat.name)}</h4>
              <span class="ppz-featured-proof">${format3TaiHtml(feat.proof || '')}</span>
              <p class="ppz-featured-desc">${format3TaiHtml(feat.cardDesc)}</p>
            </div>
            <span class="ppz-featured-cta">${escapeHtml(feat.cta)}</span>
          </a>
        `;
        const featCard = ppzFeaturedEl.querySelector('.ppz-featured-card');
        if (featCard) featCard.addEventListener('click', (e) => handlePartnerClick(e, feat));
      }
    }

    if (ppzGridEl && PARTNER_AD_BANNERS.length > 1) {
      const gridItems = PARTNER_AD_BANNERS.length % 2 === 0 ? PARTNER_AD_BANNERS : PARTNER_AD_BANNERS.slice(1);
      ppzGridEl.innerHTML = gridItems.map((p) => {
        const isExt = Boolean(p.url && /^https?:\/\//i.test(p.url));
        return `
          <a class="ppz-mini-card design-b-card" data-partner-id="${escapeHtml(p.id)}" href="${isExt ? escapeHtml(p.url) : '#placeholder-partner-zone'}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''} style="--card-accent: ${escapeHtml(p.accent)}; --img-pos: ${escapeHtml(p.imgPos || 'center center')};">
            <img class="design-b-bg-img" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}">
            <span class="design-b-corner-label">PARTNER</span>
            <div class="design-b-card-inner">
              <div class="design-b-top-row">
                <span class="design-b-cat-pill">${format3TaiHtml(p.category)}</span>
              </div>
              <h4 class="design-b-title">${escapeHtml(p.name)}</h4>
              <span class="design-b-proof">${format3TaiHtml(p.proof || '')}</span>
              <p class="design-b-desc">${format3TaiHtml(p.cardDesc)}</p>
              <div class="design-b-cta-row"><span>${escapeHtml(p.cta)}</span></div>
            </div>
          </a>
        `;
      }).join('');

      ppzGridEl.querySelectorAll('.ppz-mini-card').forEach((card) => {
        const pid = card.getAttribute('data-partner-id');
        const partner = PARTNER_AD_BANNERS.find((x) => x.id === pid);
        if (partner) card.addEventListener('click', (e) => handlePartnerClick(e, partner));
      });
    }

    // 0.5. Render Contextual Native Full-Bleed Partner Banners inside each of the 5 generated strategy tabs
    document.querySelectorAll('.tab-inline-partner-slot').forEach((slot) => {
      const pid = slot.getAttribute('data-partner-id');
      const p = PARTNER_AD_BANNERS.find((x) => x.id === pid);
      if (!p) return;
      const isExt = Boolean(p.url && /^https?:\/\//i.test(p.url));
      slot.innerHTML = `
        <a class="tab-inline-partner-card design-b-tab-card" data-partner-id="${escapeHtml(p.id)}" href="${isExt ? escapeHtml(p.url) : '#partner-showcase-section'}"${isExt ? ' target="_blank" rel="noopener noreferrer"' : ''} style="--card-accent: ${escapeHtml(p.accent)}; --img-pos: ${escapeHtml(p.imgPos || 'center center')};">
          <img class="design-b-bg-img" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}">
          <span class="design-b-corner-label">PARTNER</span>
          <div class="tip-left">
            <div class="tip-meta-row">
              <span class="tip-cat-badge">${format3TaiHtml(p.category)}</span>
              <span class="tip-proof-text">${format3TaiHtml(p.proof || '')}</span>
            </div>
            <h5 class="tip-title">${escapeHtml(p.name)}</h5>
            <p class="tip-context-copy">${format3TaiHtml(p.tabContextCopy || p.cardDesc)}</p>
          </div>
          <span class="tip-cta-pill">${escapeHtml(p.cta)}</span>
        </a>
      `;
    });

    // Sync bottom 5-column showcase visibility: hidden while waiting (shown inside placeholder), visible once strategy dashboard opens
    function syncBottomShowcase() {
      if (!bottomShowcaseEl || !resultsDashboard) return;
      const isDashboardVisible = !resultsDashboard.classList.contains('hidden');
      bottomShowcaseEl.classList.toggle('hidden', !isDashboardVisible);
    }
    syncBottomShowcase();
    if (resultsDashboard && typeof MutationObserver !== 'undefined') {
      const obs = new MutationObserver(syncBottomShowcase);
      obs.observe(resultsDashboard, { attributes: true, attributeFilter: ['class'] });
    }

    // 1. Render bottom 5-column full-bleed showcase grid (Design B)
    if (gridEl) {
      gridEl.innerHTML = PARTNER_AD_BANNERS.map((p) => {
        const isExt = Boolean(p.url && /^https?:\/\//i.test(p.url));
        const hrefAttr = isExt ? escapeHtml(p.url) : '#partner-showcase-section';
        const targetAttrs = isExt ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `
          <a class="partner-ad-card design-b-showcase-card" data-partner-id="${escapeHtml(p.id)}" href="${hrefAttr}"${targetAttrs} style="--card-accent: ${escapeHtml(p.accent)}; --img-pos: ${escapeHtml(p.imgPos || 'center center')};">
            <img class="design-b-bg-img" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}">
            <span class="design-b-corner-label">PARTNER</span>
            <div class="design-b-card-inner">
              <div class="design-b-top-row">
                <span class="design-b-cat-pill">${format3TaiHtml(p.category)}</span>
              </div>
              <h4 class="design-b-title">${escapeHtml(p.name)}</h4>
              <span class="design-b-proof">${format3TaiHtml(p.proof || '')}</span>
              <p class="design-b-desc">${format3TaiHtml(p.cardDesc)}</p>
              <div class="design-b-cta-row"><span>${escapeHtml(p.cta)}</span></div>
            </div>
          </a>
        `;
      }).join('');

      gridEl.querySelectorAll('.partner-ad-card').forEach((card) => {
        const pid = card.getAttribute('data-partner-id');
        const partner = PARTNER_AD_BANNERS.find((x) => x.id === pid);
        if (partner) {
          card.addEventListener('click', (e) => handlePartnerClick(e, partner));
        }
      });
    }

    // 2. Render & auto-rotate top slim ribbon
    if (!ribbonEl || !brandNameEl || !copyEl) return;

    let activeIdx = 0;
    let rotateTimer = null;

    if (dotsWrap) {
      dotsWrap.innerHTML = PARTNER_AD_BANNERS.map((p, idx) =>
        `<button type="button" class="ribbon-dot${idx === 0 ? ' active' : ''}" data-idx="${idx}" aria-label="${escapeHtml(p.name)} 배너 보기"></button>`
      ).join('');
      dotsWrap.querySelectorAll('.ribbon-dot').forEach((dot) => {
        dot.addEventListener('click', () => {
          const idx = Number(dot.getAttribute('data-idx') || 0);
          renderRibbonSlide(idx, true);
          restartAutoRotate();
        });
      });
    }

    function applyRibbonSlide(idx) {
      activeIdx = (idx + PARTNER_AD_BANNERS.length) % PARTNER_AD_BANNERS.length;
      const p = PARTNER_AD_BANNERS[activeIdx];
      const isExt = Boolean(p.url && /^https?:\/\//i.test(p.url));

      ribbonEl.style.setProperty('--ribbon-accent', p.accent);
      if (ribbonThumb && p.image) {
        ribbonThumb.src = p.image;
        ribbonThumb.alt = p.name;
      }
      if (catBadge) catBadge.innerHTML = format3TaiHtml(p.category);
      brandNameEl.textContent = p.name;
      copyEl.innerHTML = format3TaiHtml(p.ribbonCopy);

      [mainLink, ctaBtn].forEach((el) => {
        if (!el) return;
        el.setAttribute('href', isExt ? p.url : '#partner-showcase-section');
        if (isExt) {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        } else {
          el.removeAttribute('target');
          el.removeAttribute('rel');
        }
      });
      if (ctaBtn) ctaBtn.textContent = p.cta;

      if (dotsWrap) {
        dotsWrap.querySelectorAll('.ribbon-dot').forEach((d, i) => {
          d.classList.toggle('active', i === activeIdx);
        });
      }
    }

    function renderRibbonSlide(idx, animate = true) {
      if (!animate || !mainLink) {
        applyRibbonSlide(idx);
        return;
      }
      mainLink.classList.add('is-fading');
      setTimeout(() => {
        applyRibbonSlide(idx);
        mainLink.classList.remove('is-fading');
      }, 150);
    }

    [mainLink, ctaBtn].forEach((el) => {
      if (!el) return;
      el.addEventListener('click', (e) => {
        handlePartnerClick(e, PARTNER_AD_BANNERS[activeIdx]);
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        renderRibbonSlide(activeIdx - 1, true);
        restartAutoRotate();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        renderRibbonSlide(activeIdx + 1, true);
        restartAutoRotate();
      });
    }

    function startAutoRotate() {
      stopAutoRotate();
      rotateTimer = setInterval(() => renderRibbonSlide(activeIdx + 1, true), 5200);
    }
    function stopAutoRotate() {
      if (rotateTimer) {
        clearInterval(rotateTimer);
        rotateTimer = null;
      }
    }
    function restartAutoRotate() {
      startAutoRotate();
    }

    ribbonEl.addEventListener('mouseenter', stopAutoRotate);
    ribbonEl.addEventListener('mouseleave', startAutoRotate);

    applyRibbonSlide(0);
    startAutoRotate();
  }

  // Ensure initial local demo user exists
  getLocalUsersDb();
  checkLoginStatus();
  renderChatHistoryList();
  initPartnerAdBanners();
});
