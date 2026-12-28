# 실검위젯 개발·배포 가이드라인 (GUIDELINES)

이 문서는 상훈님이 스크린샷·메시지로 짚어 준 피드백을 모아 확정한 **실검위젯(Silgum Widget · `com.eastmary.silgum`)의 단일 기준**이다.
앞으로 모든 버전 수정·배포는 이 가이드라인과 영구 회귀 테스트(`tests/regression/`)를 통과한 뒤에만 진행한다.

- 최신 버전: **v2.0.13** (`versionCode 25`) · 웹 **web-2.0.16**
- 공개 저장소: `Eastmary-creator/silgum-widget` (웹 UI = GitHub Pages, APK = Releases Latest)
- 작업 경로: `/workspace/work/silgum-widget`
- 영구 회귀 테스트: `tests/regression/regression_cases.json` + `tests/java/RegressionTest.java` + `tests/web/test_web_ui.py` + `tests/java/SummaryLiveTest.java`
- 회귀 실행 한 줄: `bash tests/regression/run_regression.sh` (빠른 오프라인만: `bash tests/regression/run_regression.sh --offline`)

---

## 1. 랭킹 진입 — 진짜 이슈만

- **국내는 한글 전용**: 한글 음절이 있고 외국 문자(태국어·중국어·가나·키릴 등)가 0인 키워드만 통과 (`KoreanText.isKoreanKeyword`). `애스턴빌라 พบ ลีดส์`, `明天的天氣`, `aston villa vs leeds` 는 제외.
- **초광범위 1단어 제외**: `기사`·`뉴스`·`속보`·`날씨`·`오늘`·`사진`·`영상`·`단독`·`종합` 등은 교차 검증과 무관하게 제외 (`Aggregator.isGenericSingleKeyword` · `KoreanText.isOverbroadKeyword`).
- **단독 국가명/지명·저관심도 구글 단독 제외** (`v2.0.7`): 시그널·네이트에 없는 **구글 단독 유입**이 ① 수식어·사건어 없는 단독 국가명/지명(`인도`·`미국`·`일본`·`중국`·`한국`·`영국`·`프랑스`·`독일`·`러시아`·`날씨` … `KoreanText.isGenericCountryOrPlaceOnly`)이거나 ② **네이버 트렌드 관심도 지수 0(≤1)이고 전일 대비 하락/보합**이면 국내 통합 TOP 20에서 제외한다.
  - `인도 지진`·`미국 대선`·`김영희 KBS 대상 수상`처럼 구체 사건어가 붙으면 유지.
  - `시그널`/`네이트`와 교차 검증된 `인도`는 유지.
  - 실시간 수집에서는 트렌드 보강 뒤 `Aggregator.pruneLowInterestGoogleOnly` 로 한 번 더 거르고, 단독 국가명과 구체 사건어는 같은 클러스터로 흡수 병합하지 않는다.
- **같은 사건은 1건으로 병합**: Gemini `group` + 규칙 폴백 `Aggregator.sameEventCluster` (예: `김정은의 삼지연 스키장 방문` + `삼지연 스키문화휴양지 둘러보는` → 1건, `울브스 대 스완지 시티` vs `울브스 대 리버풀` 은 다른 경기로 분리).
- **빈자리는 항상 20위까지 채운다** (`web-2.0.9` · `v2.0.9`): 중복 병합 후 20건 미만이면 ① 네이버 많이 본 뉴스 → ② 사회 인기 이슈 → ③ 경제 인기 이슈 순으로 **중복 없이** 보충해 `실시간 통합 TOP 20` 을 유지한다.
  - **홈 화면 위젯·네이티브 목록도 동일 (`v2.0.9`)**: `DomesticBackfill` 이 `TrendRepository.fetchDomesticLive` 의 `pruneLowInterestGoogleOnly` 뒤에 같은 규칙·같은 순서로 부족분을 채우고 순위를 1..20 으로 재번호한다. 보충 항목은 `뉴스` 배지·기사 URL·언론사(`NewsRef`)를 가져 위젯 `1..20` 렌더링과 클릭 시 상세 모달(`✨ 핵심 요약` · `📊 상세 내용 분석` · 기사 보기)로 이어지고, 카테고리 랭킹은 8분 캐시를 공유한다. 웹 UI 는 이미 20건이 내려오면 추가 보충·카테고리 요청을 하지 않는다(0회). 위젯 항목 제목은 이미 캐시된 `headline` > `shortTitle` > 원래 키워드만 쓰고(추가 API 호출 0회), 탭 시 여는 상세 검색 키는 원래 `keyword` 를 유지한다.
- 구글은 교차 검증(+4.0 가점) 보조로만 쓰고, 구글 단독 항목은 `web-2.0.9` 보충과 겹치지 않게 제한한다.

## 2. 제목 — 읽자마자 무슨 일인지

- 표시용 제목에서 `[단독]`·`[속보]`·`[종합]` 같은 대괄호 라벨과 `!`·끝 `~`·`...`/`…` 를 제거한다 (`cleanDisplayTitle` · `CategoryRankingService.cleanTitle`). 원본 키워드는 브릿지 요청·검색 링크·캐시 키에 그대로 보존.
- 해외 키워드는 **문맥 기반 자연스러운 한글 번역**을 쓴다: `shooting` + 총격 기사 제목 → `총격 사건` (`촬영` 금지, `KeywordTranslator.contextualTitle` · `isMistranslation` · 다의어 사전 `AMBIGUOUS`), 번역 캐시 `translations_v2`, 해외 목록 캐시 `overseas_v2_`.
- 모호하거나 낚시성인 키워드(예: `유재석, 가요제 난리`)는 상세 모달에서 Gemini가 뽑은 **`headline`(실제 핵심 제목 · 10~24자)** 으로 보완한다 (`web-2.0.10`):
  - 상단에 `실제 핵심 제목` 라벨 + headline 제목 + `원래 키워드 · {키워드}` 보조 표기를 보여 주고, headline 이 원래 키워드와 같거나 비어 있으면 기존처럼 키워드만 표시한다.
  - headline 은 `한 줄 제목: …` 줄로 받아 본문 요약과 분리하며, 없거나 이상하면 빈 값으로 안전 폴백한다 (`GeminiClient.splitHeadline` · `cleanHeadline`). 모델이 라벨 없이 첫 줄에 제목만 쓰고 다음 줄이 `## 핵심 요약`인 경우도 첫 줄을 headline 으로 구제한다(`v2.0.8`).
- **목록 제목에도 실제 핵심 제목 즉시 반영 (`v2.0.8` · `web-2.0.11`)**: 우선순위 **상세 `SummaryCache` headline > 배치 분류 `shortTitle` > 원래 키워드**.
  - `SilgumBridge.getTrends` 국내 목록 응답의 각 항목에 캐시된 `headline`(SummaryCache, 30분)·`shortTitle`(TopicCategoryCache, 24시간)을 함께 내려 보낸다.
  - 같은 1회 Gemini 배치 분류 응답의 선택 필드 **`shortTitle`**: 인물명 단독(`이재명`), 낚시성·모호한 제목(`유재석 그날 난리`), 끝이 잘린 조각(`이틀째 최강 밤사이 강한`)은 기사 힌트(`sampleTitle`·`titles`·`snippet`)를 참고해 자연스러운 한국어 핵심 제목(10~24자)을 쓰고, 이미 명확한 제목은 `""`. 추가 Gemini 호출 0회로 목록에 반영하며 24시간 캐시(`topic_category_v2`의 `st`)한다. 구버전 캐시(shortTitle 판정 전)는 다음 배치 1회에 카테고리·그룹·shortTitle을 함께 새로 받는다.
  - 목록 행은 핵심 제목을 메인으로, 원래 키워드는 작고 연한 한 줄 `원래 키워드 · {원래 키워드}`(`.kw-orig`)로 보여 준다. 의미상 다르지 않으면(같은 말이거나 수식어만 조금 붙음) 원래 키워드만 표시해 혼동·레이아웃 깨짐을 막는다.
  - 상세 모달의 headline 이 비어 있으면 배치 `shortTitle` 로 보완한다. 상세 headline 이 도착하면 목록 제목도 즉시 `headline` 우선으로 갱신한다.
- **해외 탭(`미국 · 일본 · 영국`) 목록에도 같은 핵심 제목 규칙 (`v2.0.9` · `web-2.0.12`)**: 우선순위 **상세 `SummaryCache` headline > 배치 `shortTitle` > `koTitle`**.
  - 해외 1회 Gemini 배치 호출(`classifyKeywords` overseas)의 JSON 스키마에 선택 필드 **`shortTitle`** 을 추가한다(추가 Gemini 호출 0회): 키워드가 사람 이름·작품명 단독이거나 모호하면(예: `Brian Flores` + 워싱턴 감독 영입설 기사) 관련 기사 힌트(`titles`·`sampleTitle`·`snippet`)를 바탕으로 자연스러운 한국어 핵심 제목(10~24자, 따옴표·느낌표·말줄임표 금지)을 쓰고, 이미 명확하거나 `koTitle` 만으로 충분하면 `"shortTitle":""` 로 둔다. `cleanShortTitle(raw, keyword, koTitle)` 은 원문 키워드와 `koTitle` 모두와 비교해 같거나 수식어만 조금 붙은 정도면 거부하고, `topic_category_v2` 의 `st` 에 24시간 캐시한다. 해외도 shortTitle 판정 전 구버전 캐시는 다음 배치 1회에 카테고리·그룹·`koTitle`·`shortTitle` 을 함께 새로 받아 저장한다.
  - `SilgumBridge.getTrends` 해외 목록 응답에도 `attachListTitles` 로 캐시된 `headline`(SummaryCache, 30분)·`shortTitle`(TopicCategoryCache, 24시간)을 함께 내려 보낸다. 웹은 `S.titles[US|JP|GB]` 에 `ingestListTitles(..., geo)` 로 반영하고, 해외 목록 행은 `listTitleFor(key, keyword, koTitle)` 로 핵심 제목을 메인으로, 원래 번역 제목은 작고 연한 한 줄 `원래 키워드 · {koTitle}`(`.kw-orig`, 예: `원래 키워드 · 브라이언 플로레스`) 보조 표기로 보여 준다(의미상 다르지 않으면 보조 표기 없음).
  - 해외 상세 모달에서 `headline` 이 반환되면 상세 헤더에 `실제 핵심 제목` 라벨과 함께 보여 주고 목록 제목도 즉시 `headline` 우선으로 갱신한다(`S.titles[geo]`). 상세 `headline` 이 비어 있으면 배치 `shortTitle` 로 보완한다. `원문 보기` 중에는 원문 키워드만 보여 주고 핵심 제목 보정·보조 표기는 쓰지 않는다.
  - 해외 행 레이아웃(`.ov-mid` + 국내와 같은 `.kw-line`/`.kw`/`.kw-orig`)은 412px 화면에서 카테고리 배지·`500+회` 배지와 겹치지 않고 제목 2줄 이내·원래 키워드 한 줄로 깨끗하게 줄바꿈된다. 해외 `shooting` + 총격 기사 문맥은 계속 `총격 사건`(촬영 0건)을 유지한다.
- 해외 중복 제목은 1줄만 남긴다 (`sumSimilarFacts`, 예: `Anya Taylor-Joy` 제목 3줄 → 1줄).

## 3. 요약 — 주인공·최신 사건 우선

- **기자 바이라인·홍보·찌꺼기 제거**: `YTN 김민성이다.` / `OO 기자` / 저작권·구독·제보·AI 안내 문구 / 깨진 인용 조각 / 껍데기 문장 / 일본어 번역 안내문(`미리 양해`, `편집부 추천`, `체크해 간다`)은 버린다.
- **3개 섹션 분리 원칙** (v2.0.7 프롬프트 + 웹 후처리):
  - **`핵심 요약`**: 가장 최신이고 비중이 큰 **단일 핵심 사건 1줄**. 과거 연도(예: 2024년) 기사·오래된 보도자료·무관한 기업 홍보 금지. 모델이 후속·전망 문장만 둔 경우에는 사건 문장을 리드로 승격한다.
  - **`주요 내용`**: 검색어·핵심 사건의 **주인공(인물·사건 당사자)에게 직접 일어난 일, 수상·기록, 직접 발언·무대 소감, 핵심 전개와 직접 반응**만 최대 4줄.
  - **`함께 나온 소식`**: 같은 시상식·방송·기사에 함께 실렸지만 주인공과 직접 관련 없는 **다른 사람·다른 프로그램 수상, 기부 총액·다른 사람의 기부 약속, 다른 후보 명단, 부수적 시청률·배경 통계**.
  - **동음이의어·무관 기사 절대 배제 (`v2.0.12` · REG-15)**: 검색어가 1글자이거나 대표 동음이의어(`눈`·`비`·`배`·`말`·`차`·`밤`·`김`·`장`·`선`·`발`·`손`)이면 `핵심 요약`·`주요 내용`은 물론 **`함께 나온 소식`에도** 실제 핵심 사건(`한 줄 제목`)과 다른 뜻·관용 표현 기사(예: 폭설 `눈` 요약에 `가상자산 … 눈길을 끌었다`, `최용수 … 눈을 반짝이며`, `야노 시호 … 눈을 감고`, `눈물`·`눈치`·`눈에 띄다`·`눈부심`)를 넣지 않는다. 관련 없는 기사만 남아 `함께 나온 소식` 에 쓸 내용이 없으면 **그 섹션을 통째로 생략**한다(웹 UI 도 불릿 없는 빈 섹션 머리글을 그리지 않는다 · `renderSummaryHtml` pendingHeader).
  - **문맥 가드 `HomonymGuard`**: 이미 확보한 대표 기사 제목·스니펫·`headline`/`shortTitle` 로 키워드의 우세 뜻(예: 눈=weather)을 판별해(우세 뜻 점수 2 이상·다른 뜻보다 엄격히 클 때만) 다른 뜻 기사를 기사 재료에서 빼고 같은 뜻 기사를 앞으로 정렬하고, 요약·상세 분석 문장에서 다른 뜻 줄을 걷어 내고 빈 섹션을 지운다. 우세 뜻이 분명한데 걸러진 기사가 3건 미만이면 같은 뜻 보강 검색 1회만 돌린다(예: `눈 폭설`). 문맥이 애매하면 아무것도 바꾸지 않는다(보수적 안전 폴백). 같은 규칙을 `핵심 요약`(`buildDetail`)과 `상세 내용 분석`(`buildDeepAnalysis`) 양쪽에 똑같이 적용한다.
  - **프롬프트**: `GeminiClient.buildPrompt` 규칙 15~17 · `buildDeepPrompt` 규칙 9~10에 동음이의어·관용 표현 기사 금지(함께 나온 소식 포함), 빈 섹션 생략, 먼저 실제 핵심 사건을 파악해 다른 뜻 기사는 쓰지 말 것을 명시한다.

### 3-1. 동명이인(같은 이름의 다른 사람) 사진·기사 절대 배제 (`v2.0.13` · REG-16)

- **실재현(2026-12-28)**: 실검 `유재환` — 실제 핵심 제목은 `작곡가 유재환 강제추행 벌금형 이후 또 무료 작곡 논란`(연예)인데, 네이버 뉴스 검색에는 같은 이름의 다른 인물인 `충북도 공무원 노조위원장에 유재환 당선`(2026-12-20, ccdailynews·ccdn·ggilbo) 기사가 섞임 → **대표 사진이 금강일보(ggilbo.com)의 충북도 노조위원장 당선 기사 사진(일반인 3명)**으로 노출되고, `네이버 최신 뉴스` 목록에도 동명이인 기사가 노출됨.
- **`NamesakeGuard`(순수 Java · 추가 Gemini 호출 0회)**:
  - **사람 이름 판별** `looksLikePersonName`: 2~4글자 순수 한글(동음이의어 제외). 예 `유재환`·`최용수`, `울브스 대 스완지 시티`·`눈` 아님.
  - **핵심 토큰** `coreTokens`: 실제 핵심 제목(`headline`)·짧은 제목(`shortTitle`)·요약·항목 설명·**가장 최신 대표 기사 제목**에서 키워드·일반어·숫자를 뺀 주제 토큰(예: `유재환` → `작곡가·강제추행·벌금형·무료·작곡·사기`). 오래된·뒤섞인 기사 제목·스니펫은 넣지 않는다.
  - **동명이인 판정** `isNamesake`: 키워드가 사람 이름으로 보이고 사람 직업/직함 단서(`namesakeContext`)가 있을 때, 후보 기사의 제목+스니펫에 키워드가 있고 **핵심 토큰 겹침 0개**이며, 핵심 문맥에는 없는 **다른 직업·직함·지역 표지**(`위원장·노조·당선·후보·의원·시장·교수·대표·충북도` 등)가 있으면 동명이인 기사로 본다.
  - **7일 안전장치** `isOldOffTopic`: 최신 기사(핵심 뉴스 시각) 대비 **7일 이상 오래됐고 핵심 토큰이 0개**인 기사는 일반 키워드에서도 이미지·목록 후보에서 제외한다. 핵심 토큰이 하나라도 겹치면 오래된 정상 기사(예: 12.15 복귀 기사)는 유지.
  - **적용** `filterNews`: `네이버 최신 뉴스(apiNews)`·`관련 뉴스(rssNews)`·요약/상세 분석 기사 재료에서 동명이인·오래된 무관 기사를 뺀다(전부 빠지면 안전을 위해 원본 유지).
  - **대표 사진** `isPhotoRelevant`: 대표 사진 후보는 **핵심 토큰이 1개 이상 겹치는 관련 기사에서만** 고른다. 맞는 사진이 없으면 후보 0건 → **사진 카드를 아예 숨긴다**(엉뚱한 사람 사진보다 낫다). `SummaryService.buildPhotoPlan` 이 후보의 제목+스니펫으로 검증한다.
  - **요약 문장 필터** `filterText`: `함께 나온 소식` 등에 동명이인 문장(다른 직함·지역 표지 + 핵심 토큰 0개)이 섞이면 그 줄을 걷어 내고 빈 섹션을 생략한다.
  - `SummaryService` 는 `핵심 요약`(`buildDetail`)과 `상세 내용 분석`(`buildDeepAnalysis`) 양쪽에서 같은 가드를 적용하고, 문맥은 `collectTopicContext`(headline·shortTitle·요약·최신 대표 기사 제목)으로 모은다. 호출 수 정책(상세 1회 Gemini 요약)은 그대로다. 요약 캐시 `gemini_summary_v7` · 상세 캐시 `gemini_deep_v3`(`deep_v3:`)로 올려 이전 오염 캐시를 버린다.
- **웹 미러(`web-2.0.16`)**: 같은 규칙의 `nsGuard·nsFilterNews·nsFilterText·namesakeGuardForDetail·computeNamesakeView·photoAllowedForNamesake` 를 `app.js` 에 두어, 구버전 APK 에서도 상세 `네이버 최신 뉴스`·`관련 뉴스`·`함께 나온 소식`·`상세 내용 분석 참고 기사`·공유 카드에서 동명이인을 거르고, 동명이인 기사에서 온 대표 사진은 숨긴다. 새 APK(v2.0.13)는 원본 단계에서 관련 기사 사진을 고른다.
  - **중요**: 웹 후처리(`sumProcessSummary`)는 모델이 분류한 섹션을 섞어 재정렬하지 않고 **그 섹션을 그대로 존중**한다(같은 섹션 안에서만 정리).
- 대표 검증 사례:
  - `김영희 KBS 대상 수상` → 무대 소감(눈물·외로움)은 **주요 내용**, `살림하는 남자들` 최고 프로그램상·후보 명단은 **함께 나온 소식**.
  - `유재석, 가요제 난리` → 이소라 상금 해프닝 전개·주우재 반응은 **주요 내용**, `'놀면 뭐하니?' 3억 8000만원 기부`·`로이킴 200만원 기부`는 **함께 나온 소식**, headline = `이소라 서울가요제 상금 분실 해프닝`.
  - `인도` 관련 복수 기사 → 핵심 요약에 2024년 KIC·한국투자공사 보도자료를 올리지 않고 최신·공통 사건 위주로 정리.
- AI 요약 캐시: `gemini_summary_v6` (본문+headline · v2.0.12 동음이의어 가드 이전 캐시 폐기), 상세 분석 캐시: `gemini_deep_v2` (`deep_v2:<keyword>`) 와 분리. 성공한 결과만 캐시.
- 톤: 해라체 `~다.` 통일, 주어 없는 도입부(`이어`, `그는`, `무대는`, `한편`)·출처 도입부(`OO 등에 따르면`) 금지, 핵심 구절 `**볼드**`, 기사 외 추측 금지.

## 4. 카테고리 — 문맥 우선

- 고정 9개: `정치 · 스포츠 · 연예 · 사회 · 경제 · IT·과학 · 국제 · 생활 · 기타` (항목당 정확히 1개).
- 억지 `기타` 금지: 일반 상식·문맥을 살려 분류(`울브스 대 스완지 시티` → 스포츠, `신의 구슬` + JTBC 토일드라마 → 연예). 정말 판단 불가할 때만 `기타`.
- **상세 `AI 요약` 도착 후 재분류 (`v2.0.8`)**: 목록 시점에 카테고리가 `기타`였거나 상세 **`AI 요약`**이 도착하면 `force` 재분류로 **헤더 배지·뒤쪽 목록 배지·필터 카운트를 즉시 갱신**한다(`maybeUpgradeCategoryFromDetail`). `이재명`처럼 잘못 `경제`/`사회`로 분류된 **비-기타도** `핵심 요약 + 주요 내용` 맥락으로 바로잡는다.
  - 재분류 Gemini 호출은 **요약당 1회**: 결과를 `summary_reclass_v2`(30분 = AI 요약 캐시와 동일)에 기록해 같은 요약으로 다시 열면 재호출하지 않는다(`TopicClassifier.getReclass/putReclass` · `TopicCategoryCache`).
  - Gemini 성공 결과만 `topic_category_v2`(24h)·`summary_reclass_v2` 캐시. 키가 없거나 실패한 규칙 폴백은 맥락으로 더 구체적인 카테고리가 나올 때만 캐시 카테고리를 대체한다(규칙 결과 자체는 미캐싱).
- **프롬프트 분류 규칙 (`v2.0.8`)**: 대통령·여야·국회·정당·탄핵·국정과제·공공기관 지방이전 공방은 `경제`가 아니라 **반드시 `정치`**. 인물명 단독(`이재명`)이어도 주변 기사가 정치 이슈면 `정치`로 분류한다.
- **목록 초기 배치도 대표 기사 문맥으로 분류 (`v2.0.12` · REG-15)**: 상세를 눌러야만 카테고리가 바뀌는 일이 없도록, 20개 배치 분류(`classifyKeywords` → `TopicClassifier.classify`)에 이미 확보된 **대표 기사 제목(`sampleTitle`/`newsTitle`)과 짧은 스니펫(`sampleSnippet`, 앞 150자)**을 함께 넘긴다(추가 네트워크·Gemini 호출 0회).
  - 웹 `ensureCategories` payload 가 `titles`·`sampleTitle`·`newsTitle`·`sampleSnippet`(첫 뉴스의 `snippet` 또는 `summary`, 150자 상한)·`snippet` 을 보내고, 네이티브 `SilgumBridge.classifyKeywords` 는 `TopicClassifier.attachTrendHints` 로 캐시된 `TrendItem`(대표 기사 제목·짧은 스니펫·요약)을 빈 항목에 채운다.
  - 배치 프롬프트 규칙 9~11: **첫 번째 대표 기사(제목+스니펫)의 사건만 기준**으로 삼고, 다른 기사 힌트가 서로 다른 사건을 다루면(예: 한 인물의 예능 출연 기사와 빌딩·재산 기사) 뒤의 다른 사건 기사 한 건 때문에 카테고리를 바꾸지 않는다. 인물의 학력(예: 경영학과)·재산·빌딩·과거 이력 곁가지 기사가 섞여도 대표 사건이 방송·예능이면 **`연예`**, 경기·구단·선수·감독이면 **`스포츠`** 로 분류하고 `경제` 로 넣지 않는다. `경제` 는 대표 사건 자체가 증시·환율·금리·부동산·기업 실적·물가·세금·할인일 때만.
  - 결정론 안전망 `TopicClassifier.refineCategoryByContext`: Gemini 가 대표 기사 문맥과 명백히 어긋나게 `경제`·`기타` 로 분류한 경우(대표 제목+스니펫에 경제 단서 0, 방송·예능 또는 경기·선수 단서 뚜렷) `연예`/`스포츠` 로 바로잡고, 문맥이 바뀌었으면 다른 사건(빌딩)을 가리키는 `shortTitle` 은 버린다.
  - **상세 진입 1회 재분류는 안전망으로 유지**(`force`, `summary_reclass_v2` · 요약당 1회). 상세 재분류 응답에 `shortTitle` 이 없으면 목록 배치의 `shortTitle` 을 지우지 않고, 분류 캐시·재분류 캐시는 `topic_category_v2`·`summary_reclass_v2` 로 올려 문맥 없는 구버전 분류(예: `최용수`=경제)를 폐기한다.
  - 대표 검증: `최용수` + TV조선 예능 `어른왕자` 대표 기사(제목·스니펫) + 곁가지 빌딩 기사 → 목록 초기 배치(force 아님)만으로 **`연예`**(경제 0건). `눈` + 폭설 문맥 → `생활`.
- 국내 카테고리별 탭: 네이버 공식 섹션·스포츠·연예 인기 이슈 **TOP 20** (`fetchCategoryRanking`, 8분 캐시). 해외는 같은 배치 호출로 문맥 번역 제목(`koTitles`)도 받는다.

## 5. 배포·검증 원칙

- **UI만 바뀌면 웹만 배포**: `web/*` 를 `Eastmary-creator/silgum-widget` `main` 에 푸시(GitHub Pages) → 앱 재설치 없이 반영(캐시 `max-age=600`, 약 10분). 캐시버스터 `?v=web-*` 갱신.
- **네이티브/로직 변경 시**: 고정 서명 키(`/workspace/work/keys/silgum-widget.jks`, 인증서 SHA-256 `8d78689e…c4f540`)로 APK 빌드 → 해시·서명·`versionCode/versionName` 검증 → GitHub Release **Latest** 배포(`/workspace/downloads/silgum-widget-v{버전}.apk`).
- **로직·프롬프트 변경 시 필수**: 금고의 `GEMINI_API_KEY` 실호출 검증(`SummaryLiveTest` · `CoreLiveTest`) + **영구 회귀 테스트 세트 전체 통과** 후에만 출시.
  - 비밀값은 금고에서 셸 환경변수로만 읽고 값·조각을 출력·하드코딩·파일·로그·커밋에 남기지 않는다. 소스·웹·테스트·dex·APK·로그 비밀값 0건 확인.
- **실배포 확인**: GitHub Pages `built` + 실배포 URL HTTP 200 + 로컬 파일과 SHA-256 일치 + 실배포 URL Playwright 통과.
- **미확인 사항은 항상 솔직히 명시**: 에뮬레이터가 없어 실제 Android WebView 왕복 등은 빌드마다 "미확인"으로 보고한다.
- 문서: 로컬 `README.md` 와 공개 저장소 `README.md` 에 변경 사항·버전·해시·검증 숫자·미확인 사항을 남기고, 이 `GUIDELINES.md` 도 공개 저장소에 함께 둔다.

---

## 6. 추가·변경 로그 (상훈님 피드백 누적)

새 요구사항이 들어오면 이 표 맨 아래에 한 줄을 추가하고, `tests/regression/regression_cases.json` 의 해당 `groups`(또는 새 `REG-번호`)와 실제 테스트(`RegressionTest.java` / `tests/web/test_web_ui.py` / `SummaryLiveTest.java`)에 같은 입력·기대를 추가한다.

| 날짜 | 버전 | 상훈님 피드백(요지) | 반영 | 회귀 |
|---|---|---|---|---|
| 2026-12-25 | v1.0.0~v1.2.5 | 자세히 보기 광고가 불편 → 광고 없는 실검·위젯·요약·해외 번역 | 광고 0개, 홈 위젯, 핵심 요약 카드, 해외 한글 번역 | 기존 테스트 |
| 2026-12-26 | v1.2.6~v1.2.8 | 다음/줌 403 정리, 관련 사진, 요약 보강, 새 버전 확인 30분 캐시 | 소스 제거, 관련 사진 카드, 30일 신선도 가드, 업데이트 30분 | ImageExtractTest · AppUpdateTest |
| 2026-12-26 | v2.0.0~v2.0.5 | 하이브리드 웹 UI, 국내는 한글만·구글은 교차검증, 상세 분석, 카테고리 배지·필터, `기타` 오분류·`shooting`→`촬영` 오역 | WebView 분리, `KoreanText`, `상세 내용 분석`, 9개 카테고리, 문맥 번역 | REG-1·REG-4·REG-5 |
| 2026-12-27 | v2.0.6 / web-2.0.8 | `삼지연` 중복 2건, `기사` 같은 1단어 잡음, 카테고리별 20개 | 같은 사건 병합(group+규칙), 초광범위 1단어 제외, 카테고리 TOP 20 | REG-5·REG-6·REG-7 |
| 2026-12-27 | web-2.0.9 | "전체카테고리도 20위까지 채워줘" | 부족분 네이버 많이 본 뉴스 → 사회 → 경제 보충, 중복 0 | REG-8 |
| 2026-12-27 | v2.0.7 / web-2.0.10 | ① `김영희 KBS 대상 수상` — `살림하는 남자들`이 주요 내용, 무대 소감이 함께 나온 소식 ② `인도` — 관심도 0·9.6% 하락인데 노출, 2024년 KIC·무관 기사 5개 혼합 ③ `유재석, 가요제 난리` — 이소라 상금 해프닝이 함께 나온 소식으로 밀림, 모호한 제목 | 요약 섹션 분리 원칙(프롬프트+웹 섹션 유지), `headline` 한 줄 제목, 단독 국가명·관심도 0 구글 단독 제외, 2024년 기사 배제 | REG-7·REG-9 · SummaryLiveTest(실호출) |
| 2026-12-27 | v2.0.7 | "가이드라인으로 만들어줘 … 회귀 테스트로 묶어줘. 추가 요구마다 거기에 추가" | `GUIDELINES.md` + 영구 회귀 세트(`tests/regression/` · `RegressionTest` · `SummaryLiveTest` · `summary_live_v207.json`) | 전체 14 suites |
| 2026-12-27 | v2.0.8 / web-2.0.11 | ① `이재명` — 카테고리 `경제` 오분류 + 제목이 `이재명` 3글자 단독 ② `유재석 그날 난리` — 상세는 `이소라 가요제 상금 분실 해프닝 전말`인데 목록은 그대로 ③ `이틀째 최강 밤사이 강한` — 상세는 `전국 이틀째 최강 한파와 폭설로 피해 확산`인데 목록은 잘린 조각 | 목록 제목에도 실제 핵심 제목 즉시 반영(`headline` > `shortTitle` > 원래 키워드 · `원래 키워드 · …` 보조) · 상세 AI 요약 후 비-기타도 재분류(`summary_reclass_v1` 요약당 1회) · 정치 분류 규칙 강화 · 라벨 없는 첫 줄 제목 구제 | REG-10 · REG-11 · SummaryLiveTest(실호출) |
| 2026-12-27 | v2.0.9 / web-2.0.12 | 해외 탭(`미국`) 목록이 `1. 브라이언 플로레스`, `2. 제이든 다니엘스`, `3. 케빈 오코넬`, `4. 존 콜린스`, `5. 오피스`처럼 이름만 뜨는데 상세 모달은 `워싱턴의 브라이언 플로레스 감독 영입설과 논란`으로 깔끔하게 나옴 → 해외 목록(`미국 · 일본 · 영국`)에도 핵심 제목 반영 · 홈 화면 위젯이 16위까지만 나오고 17~20위가 비어 있음 | 해외 배치 `shortTitle`(추가 호출 0회) · `attachListTitles` 해외 목록 적용 · `headline > shortTitle > koTitle` · `원래 키워드 · {koTitle}` 보조 · 상세 headline 즉시 목록 반영 · `.ov-mid` 412px 레이아웃 · `DomesticBackfill` 로 위젯·네이티브 목록도 네이버 많이 본 뉴스 → 사회 → 경제 순 20위 보충 · 위젯 제목 캐시 headline/shortTitle 표시 | REG-12 · REG-13 · SummaryLiveTest(실호출: Brian Flores·shooting) |
| 2026-12-27 | v2.0.10 / web-2.0.13 | 상세 모달 우측 상단(파란 동그라미 자리)에 실검 공유 버튼 추가 + "카톡공유창까지 바로뜨게해줘" | 상세 모달 우측 상단(X 아래) `공유` 버튼(국내·해외 동일) · 무서버 `#s=...` 링크(`s1.` deflate-raw / `s0.` UTF-8 폴백 · 요약 1,600자 상한 · http/https만) · 카톡 직접 공유(`Intent.setPackage("com.kakao.talk")`) → 시스템 공유 창(`createChooser`) → 클립보드 폴백 · 상대방 단일 실검 카드 뷰(`실제 핵심 제목`·`원래 키워드`·배지·3섹션 요약·`기사 보기`·`실검위젯 전체 순위 보기`·`안드로이드 앱 받기`) · 손상/잘린 링크 안전 폴백 | REG-14 |
| 2026-12-27 | v2.0.11 / web-2.0.14 | 실기기(v2.0.10)에서 `공유`를 누르니 "나와의 채팅"에 바로 공유됨 → "공유할 대상을 선택하게 하던지, 아니면 링크 복사 누르는 버튼을 만들던지" | `공유` = 카카오톡 `setPackage("com.kakao.talk")` 강제 호출 제거 → `Intent.createChooser` **기본 공유 창(대상 선택)** 바로 열기(실패 시에만 클립보드 폴백, manifest 카카오톡 `<queries>` 제거) · `공유` 옆 **`링크 복사`** 버튼 추가(순수 `#s=...` 공유 URL만 복사 + `공유 링크를 복사했어요` 토스트 · `SilgumBridge.copyText` → `navigator.clipboard` → `execCommand` 폴백) · 국내·해외 상세 모달 같은 한 줄 배치 | REG-14 |
| 2026-12-27 | v2.0.12 / web-2.0.15 | ① `눈` 폭설 요약 `함께 나온 소식`에 `가상자산 … 눈길`, `최용수 … 눈을 반짝이며`, `야노 시호 … 눈을 감고`가 섞임 → 동음이의어·무관 기사 제거 ② `최용수 어른왕자서 뒤늦은 역사 공부 눈길` 에 `경제` 오분류 + "막상 누르니까 연예로 다시 되었어. 이거 바로 반영은 어려운거야? 꼭 그 항목을 눌러야 반영이 되네" | `HomonymGuard` 문맥 가드(기사 재료 필터·요약/상세 문장 필터·빈 섹션 생략·보강 검색 1회) · 요약/상세 프롬프트 규칙 강화 · `SummaryCache` `gemini_summary_v6`·`gemini_deep_v2` · **목록 초기 배치에 대표 기사 제목·짧은 스니펫 문맥 전달(추가 호출 0회, 웹 payload + `attachTrendHints`)** · 배치 프롬프트 대표 사건 우선 규칙 + `refineCategoryByContext` 안전망 · 분류 캐시 `topic_category_v2`·`summary_reclass_v2` · 상세 재분류 안전망 유지·shortTitle 보존 · 웹 빈 `함께 나온 소식` 숨김 | REG-15 · SummaryLiveTest(실호출: `눈`·`최용수`) |
| 2026-12-28 | v2.0.13 / web-2.0.16 | 실검 `유재환` 상세 대표 사진이 내용과 무관한 사람(금강일보 ggilbo.com `충북도 공무원 노조위원장에 유재환 당선` 기사 사진)으로 나오고 `네이버 최신 뉴스`에도 동명이인 기사(`ccdailynews.com`)가 노출 | `NamesakeGuard` 신규 — 핵심 제목·요약·최신 기사 제목 토큰 대비 0개 겹침 + 다른 직함·지역 표지(위원장·노조·당선·후보·충북도 등) 동명이인 기사 차단 · 7일+ & 0개 겹침 제외 · 대표 사진은 핵심 토큰 1개 이상 겹치는 기사에서만(없으면 사진 숨김) · `함께 나온 소식` 동명이인 문장 제거 · 웹 미러 필터·사진 숨김 · 캐시 `gemini_summary_v7`·`gemini_deep_v3` | REG-16 · SummaryLiveTest(실호출: 유재환) · test_web_ui.py |

---

## 7. 영구 회귀 테스트 세트

- **실행 한 줄**: `bash tests/regression/run_regression.sh` (전체: 오프라인 Java 10종 + 실호출·실네트워크 3종 + Playwright 웹 UI)
- **빠른 오프라인**: `bash tests/regression/run_regression.sh --offline`
- **매니페스트**: `tests/regression/regression_cases.json` — `REG-1`~`REG-16` 각 항목의 입력·기대·`coveredBy` 매핑(16 groups · 63 cases).
- **구성**
  - `tests/java/RegressionTest.java`: 가이드라인의 핵심 로직을 오프라인으로 재검증(**131 checks** · v2.0.8 REG-10/REG-11 18 checks + v2.0.9 REG-12 10 · REG-13 10 + v2.0.10 REG-14 12 + v2.0.11 REG-14 15 + v2.0.12 REG-15 22 + **v2.0.13 REG-16 20 checks** 포함).
  - `tests/java/SummaryLiveTest.java`: 금고 `GEMINI_API_KEY` + NAVER 키로 `김영희 KBS 대상 수상` · `유재석, 가요제 난리` · `인도 기업` 실제 요약 + v2.0.8 `이재명` 실호출 요약(headline)·배치 분류(정치)·shortTitle + v2.0.9 해외 실호출(`Brian Flores` → `스포츠`·`브라이언 플로레스`·`워싱턴의 브라이언 플로레스 감독 영입설과 논란`, `shooting` → `총격 사건`·촬영 0건) + **v2.0.12 `눈` 혼합 기사 필터(가상자산·눈을 반짝·눈을 감고 0건·눈썰매 유지) · `최용수` 목록 초기 배치(`연예`, 경제 아님)** 검증 + **v2.0.13 `유재환` 실검색 동명이인(충북도 노조위원장) 기사·사진 차단(`filterNews`·`isPhotoRelevant`·Gemini 실호출 요약 0건)** 검증(**51 checks**). 실시간 뉴스 변동에 민감한 기존 실호출 문장 단언은 의미를 유지한 채 완화했다. 결과 fixture 는 `tests/fixtures/summary_live_v207.json` · `summary_live_v208.json` · `summary_live_v209.json`(갱신: `… SummaryLiveTest tests/fixtures save`).
  - `tests/web/test_web_ui.py`: Playwright 웹 UI 회귀(총 **346 checks**, 그중 REG-14 공유·링크 복사 46 = v2.0.13 32 + v2.0.14 14 · v2.0.15 REG-15 9 · **v2.0.16 REG-16 7**). 실제 Gemini 출력 fixture 로 섹션 분리·headline UI·목록 핵심 제목(`headline`/`shortTitle`/원래 키워드 보조)·비-기타 재분류(`이재명` 경제→정치)·해외 목록 핵심 제목(`미국 · 일본 · 영국`, 412px 레이아웃)·데모·공유 버튼/링크/상대방 카드 뷰·목록 배치 대표 기사 스니펫·빈 `함께 나온 소식` 숨김까지 검증.
  - 기존 회귀: `SummaryTest` · `TopicClassifierTest` · `TrendDirectionTest` · `WidgetRefreshPolicyTest` · `WidgetSizingTest` · `KeywordTranslatorTest` · `ImageExtractTest` · `AppUpdateTest` · `NaverApiHubTest` · `CoreLiveTest` · `CategoryRankingTest`.
  - **전체 회귀(v2.0.13 기준)**: `1388 passed, 0 failed across 14 suites — ALL PASS` (`build/regression-v2.0.13.log`).
- **새 요구를 받으면**
  1. 이 문서 §6 표에 날짜·버전·피드백·반영·회귀 번호를 한 줄 추가한다.
  2. `tests/regression/regression_cases.json` 에 `REG-번호`(또는 기존 그룹에 케이스)를 추가한다.
  3. `RegressionTest.java`(Java 로직) 또는 `tests/web/test_web_ui.py`(UI·후처리) 또는 `SummaryLiveTest.java`(실호출 요약)에 같은 입력·기대를 추가하고 `bash tests/regression/run_regression.sh` 로 전체 통과를 확인한다.

---

## 8. 공유 — 서버 없이 링크로 실검 카드 공유 (v2.0.11 / web-2.0.14)

- **무서버 `#s=...`**: `https://eastmary-creator.github.io/silgum-widget/#s=...` — 서버 비용 0원, GitHub Pages 정적 주소 그대로. 공유용 서버·단축 URL·외부 저장소는 두지 않는다.
- **공개 정보만(compact keys)**: `v`(1) · `t`(핵심 제목) · `k`(원래 키워드) · `c`(카테고리) · `src`(소스 배지 배열) · `s`(요약 마크다운: 핵심 요약 / 주요 내용 / 함께 나온 소식) · `u`(대표 기사 URL) · `n`(언론사명) · `at`(기준 시각) · `r`(국내/미국/일본/영국).
  - **절대 금지: 비공개 값 0건** — `GEMINI_API_KEY`·NAVER 키 등 API 키, `AIza...`, 사용자 설정, 기기 정보, 토큰은 공유 페이로드에 절대 넣지 않는다. 페이로드는 위 10개 키만 명시적으로 구성하고, 해독 시에도 10개 키 외의 값은 버린다.
- **인코딩**: 가능한 환경에서 `deflate-raw` + base64url(`s1.`), 미지원/실패 시 UTF-8 base64url(`s0.`) 안전 폴백. 요약은 **1,600자 상한**(줄 단위 절단, 이모지 코드포인트 안 깨짐).
- **안전한 URL만 허용**: `https://` 또는 `http://`만 허용하고 `javascript:`·`data:` 등은 차단한다(인코딩·디코딩 양쪽 검증). 잘못된 URL은 `기사 보기` 버튼 자체를 그리지 않는다.
- **`공유` 버튼 — 기본 공유 창(대상 선택)**: 상세 모달 우측 상단(`X` 아래 우측 칼럼)에 아이콘 + `공유` 버튼 — **국내·해외 상세 모달 동일**. 1번 탭 = `SilgumBridge.shareText` → `Intent(ACTION_SEND)` + `setType("text/plain")` + `EXTRA_SUBJECT`/`EXTRA_TEXT` → **`Intent.createChooser(send, "공유하기")` 를 바로 `startActivity`** → 사용자가 카카오톡 친구/채팅방·문자·메모 등 공유 대상을 직접 고른다.
  - **`setPackage("com.kakao.talk")` 강제 호출 금지(v2.0.10 의 카톡 직행·manifest `<queries>` 제거)** — v2.0.10 실기기에서 "나와의 채팅"으로 바로 공유되던 문제 수정. 기본 공유 창은 패키지 가시성(`<queries>`)이 필요 없다.
  - `createChooser` 실행 실패/예외 시에만 `{ok:false}` → 웹이 `navigator.share` → **클립보드 복사 + `"공유 링크를 복사했어요"` 토스트**로 폴백.
  - 공유 텍스트 형식: `[실검] {핵심 제목}` / `{핵심 요약 1줄}` / 빈 줄 / `자세히 보기 👇` / `https://eastmary-creator.github.io/silgum-widget/#s=...`.
- **`링크 복사` 버튼 — 순수 `#s=...` 공유 URL만 복사**: 상세 모달 우측 상단 `공유` **옆에 나란히**(`.detail-side-btns` 한 줄 · 국내·해외 동일, 360px·412px 좁은 화면에서도 줄바꿈·겹침 없음). 탭하면 공유 창 없이 **공유 URL(`https://eastmary-creator.github.io/silgum-widget/#s=...`)만** 클립보드에 복사하고 **`공유 링크를 복사했어요`** 토스트를 띄운다(제목·요약 텍스트 미포함).
  - 복사 순서: 네이티브 `SilgumBridge.copyText`(`ClipboardManager.setPrimaryClip(ClipData.newPlainText(...))` → `{ok:true}`) → 미지원/실패 시 `navigator.clipboard.writeText` → `document.execCommand('copy')` 폴백. 모두 실패하면 `복사하지 못했어요.`.
  - 카카오 SDK·앱 키·외부 서버는 추가하지 않는다(순수 Android Intent·ClipboardManager만 사용).
- **상대방 화면(`#s=...`)**: 앱이 없어도 브라우저로 열자마자 **단일 실검 카드 뷰** — `실제 핵심 제목`, `원래 키워드`, 카테고리/소스 배지, `핵심 요약` / `주요 내용` / `함께 나온 소식`, `기사 보기`, 하단 `실검위젯 전체 순위 보기`(해시를 비우고 정상 홈으로) / `안드로이드 앱 받기`(GitHub Releases Latest).
- **손상·잘린 링크**: `#s=bad`·`#s=s1.abc` 같은 링크가 들어와도 앱이 깨지지 않고 `"공유 링크가 손상되어 홈 화면으로 이동했어요."` 토스트 후 해시를 지우고 정상 홈 화면으로 안전 폴백한다.
- **회귀**: `REG-14` — 공유·링크 복사 버튼 국내·해외 412px·360px 겹침 없음 · `#s=...` 왕복 무손실(한글·따옴표·이모지) · 비공개 키 0건 + `javascript:` 차단 · 손상 링크 폴백 · `SilgumBridge.shareText` 기본 공유 창(`createChooser`) 바로 열기·`setPackage` 강제 호출 없음 · `링크 복사` = 순수 `#s=...` URL + 토스트 · `SilgumBridge.copyText` → `navigator.clipboard` → `execCommand` 폴백.
