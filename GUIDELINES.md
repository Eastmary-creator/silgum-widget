# 실검위젯 개발·배포 가이드라인 (GUIDELINES)

이 문서는 상훈님이 스크린샷·메시지로 짚어 준 피드백을 모아 확정한 **실검위젯(Silgum Widget · `com.eastmary.silgum`)의 단일 기준**이다.
앞으로 모든 버전 수정·배포는 이 가이드라인과 영구 회귀 테스트(`tests/regression/`)를 통과한 뒤에만 진행한다.

- 최신 버전: **v2.0.7** (`versionCode 19`) · 웹 **web-2.0.10**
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
- **빈자리는 항상 20위까지 채운다** (`web-2.0.9`): 중복 병합 후 20건 미만이면 ① 네이버 많이 본 뉴스 → ② 사회 인기 이슈 → ③ 경제 인기 이슈 순으로 **중복 없이** 보충해 `실시간 통합 TOP 20` 을 유지한다.
- 구글은 교차 검증(+4.0 가점) 보조로만 쓰고, 구글 단독 항목은 `web-2.0.9` 보충과 겹치지 않게 제한한다.

## 2. 제목 — 읽자마자 무슨 일인지

- 표시용 제목에서 `[단독]`·`[속보]`·`[종합]` 같은 대괄호 라벨과 `!`·끝 `~`·`...`/`…` 를 제거한다 (`cleanDisplayTitle` · `CategoryRankingService.cleanTitle`). 원본 키워드는 브릿지 요청·검색 링크·캐시 키에 그대로 보존.
- 해외 키워드는 **문맥 기반 자연스러운 한글 번역**을 쓴다: `shooting` + 총격 기사 제목 → `총격 사건` (`촬영` 금지, `KeywordTranslator.contextualTitle` · `isMistranslation` · 다의어 사전 `AMBIGUOUS`), 번역 캐시 `translations_v2`, 해외 목록 캐시 `overseas_v2_`.
- 모호하거나 낚시성인 키워드(예: `유재석, 가요제 난리`)는 상세 모달에서 Gemini가 뽑은 **`headline`(실제 핵심 제목 · 10~24자)** 으로 보완한다 (`web-2.0.10`):
  - 상단에 `실제 핵심 제목` 라벨 + headline 제목 + `원래 키워드 · {키워드}` 보조 표기를 보여 주고, headline 이 원래 키워드와 같거나 비어 있으면 기존처럼 키워드만 표시한다.
  - headline 은 `한 줄 제목: …` 줄로 받아 본문 요약과 분리하며, 없거나 이상하면 빈 값으로 안전 폴백한다 (`GeminiClient.splitHeadline` · `cleanHeadline`).
- 해외 중복 제목은 1줄만 남긴다 (`sumSimilarFacts`, 예: `Anya Taylor-Joy` 제목 3줄 → 1줄).

## 3. 요약 — 주인공·최신 사건 우선

- **기자 바이라인·홍보·찌꺼기 제거**: `YTN 김민성이다.` / `OO 기자` / 저작권·구독·제보·AI 안내 문구 / 깨진 인용 조각 / 껍데기 문장 / 일본어 번역 안내문(`미리 양해`, `편집부 추천`, `체크해 간다`)은 버린다.
- **3개 섹션 분리 원칙** (v2.0.7 프롬프트 + 웹 후처리):
  - **`핵심 요약`**: 가장 최신이고 비중이 큰 **단일 핵심 사건 1줄**. 과거 연도(예: 2024년) 기사·오래된 보도자료·무관한 기업 홍보 금지. 모델이 후속·전망 문장만 둔 경우에는 사건 문장을 리드로 승격한다.
  - **`주요 내용`**: 검색어·핵심 사건의 **주인공(인물·사건 당사자)에게 직접 일어난 일, 수상·기록, 직접 발언·무대 소감, 핵심 전개와 직접 반응**만 최대 4줄.
  - **`함께 나온 소식`**: 같은 시상식·방송·기사에 함께 실렸지만 주인공과 직접 관련 없는 **다른 사람·다른 프로그램 수상, 기부 총액·다른 사람의 기부 약속, 다른 후보 명단, 부수적 시청률·배경 통계**.
  - **중요**: 웹 후처리(`sumProcessSummary`)는 모델이 분류한 섹션을 섞어 재정렬하지 않고 **그 섹션을 그대로 존중**한다(같은 섹션 안에서만 정리).
- 대표 검증 사례:
  - `김영희 KBS 대상 수상` → 무대 소감(눈물·외로움)은 **주요 내용**, `살림하는 남자들` 최고 프로그램상·후보 명단은 **함께 나온 소식**.
  - `유재석, 가요제 난리` → 이소라 상금 해프닝 전개·주우재 반응은 **주요 내용**, `'놀면 뭐하니?' 3억 8000만원 기부`·`로이킴 200만원 기부`는 **함께 나온 소식**, headline = `이소라 서울가요제 상금 분실 해프닝`.
  - `인도` 관련 복수 기사 → 핵심 요약에 2024년 KIC·한국투자공사 보도자료를 올리지 않고 최신·공통 사건 위주로 정리.
- AI 요약 캐시: `gemini_summary_v5` (본문+headline), 상세 분석 캐시: `gemini_deep_v1` (`deep_v1:<keyword>`) 와 분리. 성공한 결과만 캐시.
- 톤: 해라체 `~다.` 통일, 주어 없는 도입부(`이어`, `그는`, `무대는`, `한편`)·출처 도입부(`OO 등에 따르면`) 금지, 핵심 구절 `**볼드**`, 기사 외 추측 금지.

## 4. 카테고리 — 문맥 우선

- 고정 9개: `정치 · 스포츠 · 연예 · 사회 · 경제 · IT·과학 · 국제 · 생활 · 기타` (항목당 정확히 1개).
- 억지 `기타` 금지: 일반 상식·문맥을 살려 분류(`울브스 대 스완지 시티` → 스포츠, `신의 구슬` + JTBC 토일드라마 → 연예). 정말 판단 불가할 때만 `기타`.
- 목록 시점에 `기타`였더라도 상세 `AI 요약`이 도착하면 `force` 재분류로 **헤더 배지·뒤쪽 목록 배지·필터 카운트를 즉시 갱신**한다(`maybeUpgradeCategoryFromDetail`). Gemini 성공 결과만 `topic_category_v1`(24h) 캐시.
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

---

## 7. 영구 회귀 테스트 세트

- **실행 한 줄**: `bash tests/regression/run_regression.sh` (전체: 오프라인 Java 10종 + 실호출·실네트워크 3종 + Playwright 웹 UI)
- **빠른 오프라인**: `bash tests/regression/run_regression.sh --offline`
- **매니페스트**: `tests/regression/regression_cases.json` — `REG-1`~`REG-9` 각 항목의 입력·기대·`coveredBy` 매핑.
- **구성**
  - `tests/java/RegressionTest.java`: 9개 가이드라인의 핵심 로직을 오프라인으로 재검증(36 checks).
  - `tests/java/SummaryLiveTest.java`: 금고 `GEMINI_API_KEY` + NAVER 키로 `김영희 KBS 대상 수상` · `유재석, 가요제 난리` · `인도 기업` 실제 요약 검증. 결과 fixture 는 `tests/fixtures/summary_live_v207.json`(갱신: `… SummaryLiveTest tests/fixtures save`).
  - `tests/web/test_web_ui.py`: Playwright 웹 UI 회귀(기존 222 + v2.0.10 22 = 244 checks). 실제 Gemini 출력 fixture 로 섹션 분리·headline UI·데모까지 검증.
  - 기존 회귀: `SummaryTest` · `TopicClassifierTest` · `TrendDirectionTest` · `WidgetRefreshPolicyTest` · `WidgetSizingTest` · `KeywordTranslatorTest` · `ImageExtractTest` · `AppUpdateTest` · `NaverApiHubTest` · `CoreLiveTest` · `CategoryRankingTest`.
- **새 요구를 받으면**
  1. 이 문서 §6 표에 날짜·버전·피드백·반영·회귀 번호를 한 줄 추가한다.
  2. `tests/regression/regression_cases.json` 에 `REG-번호`(또는 기존 그룹에 케이스)를 추가한다.
  3. `RegressionTest.java`(Java 로직) 또는 `tests/web/test_web_ui.py`(UI·후처리) 또는 `SummaryLiveTest.java`(실호출 요약)에 같은 입력·기대를 추가하고 `bash tests/regression/run_regression.sh` 로 전체 통과를 확인한다.
