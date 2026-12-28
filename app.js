/* 실검위젯 웹 UI (web-2.0.16)
 * - v2.0.16 (v2.0.13): 동명이인(다른 직함·지역) 사진·기사 차단(NamesakeGuard 웹 미러) + 대표 사진은 핵심 제목·요약 토큰이 겹치는 기사에서만
 * - v2.0.15 (v2.0.12): 동음이의어·무관 기사 배제(빈 '함께 나온 소식' 섹션 숨김) + 목록 초기 배치 분류에 대표 기사 제목·짧은 스니펫 전달(추가 호출 0회)
 * - v2.0.14 (v2.0.11): 상세 모달 `공유` → 안드로이드 기본 공유 창(대상 선택, 카톡 강제 지정 제거) + `공유` 옆 `링크 복사` 버튼(순수 `#s=...` 공유 URL만 복사 · SilgumBridge.copyText → navigator.clipboard → execCommand)
 * - v2.0.13 (v2.0.10): 상세 모달 우측 상단 `공유` 버튼(카톡 공유 창 우선 → 시스템 공유 창 → 클립보드) + 무서버 공유 링크 `#s=...`(deflate-raw base64url `s1.` / UTF-8 base64url `s0.` 폴백) + 상대방 단일 실검 카드 뷰
 * - v2.0.12 (v2.0.9): 해외 탭(미국·일본·영국) 목록에도 핵심 제목(headline > shortTitle > koTitle) 즉시 반영 + 상세 headline 을 목록에 즉시 반영
 * - v2.0.11 (v2.0.8): 목록 제목에도 실제 핵심 제목(headline/shortTitle) 즉시 반영(원래 키워드 보조 표기) + 상세 AI 요약 후 비-기타 오분류도 재분류
 * - v2.0.10: 요약 섹션 분리(핵심 요약·주요 내용·함께 나온 소식)를 모델 분류 그대로 유지 + 상세 모달에 Gemini '실제 핵심 제목'(headline)과 원래 키워드 보조 표기
 * - v2.0.9: 국내 '전체' 통합 목록이 중복 병합 후 20건 미만이면 네이버 많이 본 뉴스 → 사회·경제 인기 이슈로 부족분을 보충해 항상 1~20위 표시
 * - v2.0.8: 카테고리 탭 → 네이버 섹션/스포츠/엔터 인기 이슈 TOP 20 + 동일 사건 중복 병합(그룹/규칙 폴백)
 * - v2.0.7: 상세 AI 요약 도착 후 '기타' 항목 자동 재분류(배지·필터 카운트 즉시 갱신) + 해외 문맥 번역 제목(koTitles, shooting→총격 사건)
 * - v2.0.6: 항목 제목 옆 카테고리 pill 배지 + 국내/해외 탭 바로 아래 카테고리 필터 탭 바(전체 + 개수)
 * - v2.0.5: 상세 모달에 `상세 내용 분석` 버튼·심층 분석 카드 추가(여러 기사 취합 → AI 상세 분석/기사 취합 폴백, 상세 분석 복사·접기)
 * - v2.0.4: 국내 TOP 실제 개수 표시 · 네이버 많이 본 뉴스 순위 1..N 고유 표시 · Gemini 연결 테스트 버튼 · 소스 안내(구글 교차검증/한글 전용) 문구
 * - v2.0.3: 표시용 제목 정돈(느낌표·물결·말줄임 제거, 원본 키워드는 유지) + 일본·해외 번역 요약 찌꺼기 필터(안내문·홍보 문구·깨진 조각·껍데기 문장)
 * - v2.0.1: 요약 품질 후처리(기자 서명·클로징 문구 제거, 사건 문장 리드 재정렬, 무관 토픽 문장 제거)
 * - 실검위젯 v2.0.0~2.0.2 하이브리드 셸의 WebView 안에서 네이티브 브릿지(window.SilgumBridge)와 통신한다.
 * - 브릿지가 없는 일반 브라우저에서는 안내 배너와 함께 데모 데이터로 화면을 미리 보여 준다.
 * - 네이티브 브릿지 계약(모두 비동기, 결과는 window.__silgumResolve(reqId, jsonString)):
 *     getTrends(reqId, scope, source, force)
 *     getKeywordDetail(reqId, keyword, scope, country, sourceUrl, extraJson)  → 사진은 __silgumPhoto(reqId, json|null)
 *     fetchDeepAnalysis(reqId, keyword, scope, country, sourceUrl, extraJson)  → 상세 내용 분석(심층 분석)
 *     classifyKeywords(reqId, itemsJson, scope, geo)  → { ok, source, categories:{ 키워드: 카테고리 }, groups:{ 키워드: 그룹id }, shortTitles:{ 키워드: 짧은 핵심 제목 } (국내), koTitles:{ 키워드: 한국어 제목 } (해외) }
 *     fetchCategoryRanking(reqId, category, force)   → { ok, category, source, items:[{rank,title,keyword,press,url,badges}], count }
 *     translateKeyword(reqId, text, from, to)
 *     getSettings(reqId) / saveSettings(reqId, json) / testGemini(reqId)
 *     getAppInfo(reqId) / checkUpdate(reqId, force) / openExternalUrl(reqId, url)
 *     shareText(reqId, title, text)  → { ok, via:'chooser' } (기본 공유 창, v2.0.11) / copyText(reqId, text) → { ok } (네이티브 클립보드)
 *     openKeySettings(reqId) / openWidgetSettings(reqId) / getLaunchKeyword(reqId)
 */
(function () {
  'use strict';

  var WEB_UI_VERSION = 'web-2.0.16';
  var UPDATE_TTL_MS = 30 * 60 * 1000;
  var STALE_MS = 10 * 60 * 1000;
  var GEOS = ['US', 'JP', 'GB'];
  var GEO_LABELS = { US: '미국', JP: '일본', GB: '영국' };

  var bridge = window.SilgumBridge;
  var HAS_BRIDGE = !!(bridge && typeof bridge.getTrends === 'function' && typeof bridge.getKeywordDetail === 'function');
  var IS_DEMO = !HAS_BRIDGE;

  // ---------------------------------------------------------------- DOM helpers
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function boldHtml(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }
  function badgeClass(b) {
    if (b === '구글') return 'google';
    if (b === '시그널') return 'signal';
    if (b === '네이트') return 'nate';
    if (b === '뉴스') return 'news';
    if (b === '네이버 트렌드') return 'naver-trend';
    return '';
  }
  function badgeHtml(badges) {
    if (!badges || !badges.length) return '';
    var h = '<div class="badges">';
    badges.forEach(function (b) { h += '<span class="badge ' + badgeClass(b) + '">' + esc(b) + '</span>'; });
    return h + '</div>';
  }
  // ---------------------------------------------------------------- v2.0.6 카테고리 배지·필터
  // 고정 9개 카테고리(네이티브 TopicClassifier 와 같은 표기·순서). 항목당 정확히 1개.
  var CATS = ['정치', '스포츠', '연예', '사회', '경제', 'IT·과학', '국제', '생활', '기타'];
  var CAT_CLASS = { '정치': 'politics', '스포츠': 'sports', '연예': 'ent', '사회': 'society', '경제': 'economy', 'IT·과학': 'tech', '국제': 'world', '생활': 'life', '기타': 'etc' };
  function normalizeCat(c) {
    var s = String(c == null ? '' : c).trim();
    return CATS.indexOf(s) >= 0 ? s : '';
  }
  function catClass(c) { return CAT_CLASS[c] || 'etc'; }
  function catBadgeHtml(c) {
    if (!c) return '';
    return '<span class="cat-badge cat-' + catClass(c) + '" data-cat-badge="' + esc(c) + '">' + esc(c) + '</span>';
  }
  // ---------------------------------------------------------------- 표시용 제목 정돈 (web-2.0.3)
  // 화면(목록 카드·상세 시트 헤더)에 보여 줄 때만 쓰는 표시용 정리 함수.
  // 원본 키워드(item.keyword)는 브릿지 요청·검색 링크·캐시 키로 그대로 쓰고, 표시에서만
  // 어색한 느낌표·물결·말줄임을 걷어 낸다(예: "사발렌카 역전 우승!" → "사발렌카 역전 우승").
  // 중점(·), 숫자, 따옴표, 쌍점(:) 등은 그대로 둔다.
  function cleanDisplayTitle(title) {
    var orig = String(title == null ? '' : title);
    if (!orig.trim()) return orig;
    var t = orig;
    // v2.0.8 – 기사 제목 군더더기 대괄호 라벨([단독]·[속보]·[종합] 등)은 앞/뒤에서 걷어 낸다.
    var tagRe = /\s*\[(?:단독|속보|종합|영상|포토|사진|그래픽|인포그래픽|이슈|오피셜)\]\s*/g;
    t = t.replace(tagRe, ' ').replace(/\s+/g, ' ').trim();
    // "!?" → "?", "?!" → "?" : 느낌표만 걷어 내고 물음표는 남긴다.
    t = t.replace(/[!！]+\?/g, '?').replace(/[!！]+？/g, '？');
    t = t.replace(/([?？])[!！]+/g, '$1');
    // 느낌표(전각 포함)는 공백으로 바꿔 낱말이 붙지 않게 한다(뒤에서 공백을 다시 합친다).
    t = t.replace(/[!！]+/g, ' ');
    t = t.replace(/\s+/g, ' ').trim();
    // 끄트머리의 물결(~, ～)·말줄임(... , …) 제거. 끝에 닫는 따옴표·괄호가 있으면 그 안쪽만 정리한다.
    var tailRe = /(?:[~～]+|\.{2,}|…+)\s*([”’"'」』)\]]?)\s*$/;
    var prev;
    do {
      prev = t;
      t = t.replace(tailRe, '$1').replace(/\s+/g, ' ').trim();
    } while (t !== prev);
    // 느낌표를 걷어 낸 자리의 공백이 닫는 문장부호 앞에 남지 않게 한다(예: "우승 !" → "우승").
    t = t.replace(/\s+(?=[,.!?:;…)）」』\]”’"']|$)/g, '').trim();
    return t || orig;
  }

  /** v2.0.10 – Gemini 한 줄 제목(headline)이 원래 키워드와 의미상 다를 때만 표시용으로 고른다. */
  function normTitleKey(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
  }
  function meaningfulHeadline(headline, keyword) {
    var hd = cleanDisplayTitle(String(headline == null ? '' : headline).trim());
    var kw = cleanDisplayTitle(String(keyword == null ? '' : keyword).trim());
    if (!hd || hd.length < 2) return '';
    var nh = normTitleKey(hd), nk = normTitleKey(kw);
    if (!nh) return '';
    if (nh === nk) return '';
    // 거의 같은 말(키워드에 수식어만 조금 붙은 정도)이거나 키워드의 부분이면 보조 제목을 띄우지 않는다.
    if (nk && nh.indexOf(nk) >= 0 && nh.length - nk.length <= 2) return '';
    if (nk && nk.indexOf(nh) >= 0) return '';
    return hd;
  }
  // ---------------------------------------------------------------- v2.0.11 목록 핵심 제목(headline/shortTitle)
  // 우선순위: 상세 SummaryCache headline > 배치 분류 shortTitle > 원래 displayTitle.
  // 실제 핵심 제목이 원래 키워드와 의미상 다를 때만 메인 제목으로 쓰고, 원래 키워드는 작게 보조 표기한다.
  function titleEntryFor(key, keyword) {
    var m = S.titles && S.titles[key];
    return (m && keyword && m[keyword]) || null;
  }
  function setTitleEntry(key, keyword, field, value) {
    if (!key || !keyword || !value) return false;
    var v = String(value).trim();
    if (!v) return false;
    if (!S.titles[key]) S.titles[key] = {};
    var e = S.titles[key][keyword] || (S.titles[key][keyword] = { headline: '', shortTitle: '' });
    if (e[field] === v) return false;
    e[field] = v;
    return true;
  }
  /** 목록에 이미 알고 있는 핵심 제목을 반영한다(getTrends 응답의 headline·shortTitle · key: domestic 또는 US/JP/GB). */
  function ingestListTitles(items, key) {
    var k = key || 'domestic';
    (items || []).forEach(function (it) {
      if (!it || !it.keyword) return;
      if (it.headline) setTitleEntry(k, it.keyword, 'headline', it.headline);
      if (it.shortTitle) setTitleEntry(k, it.keyword, 'shortTitle', it.shortTitle);
    });
  }
  /**
   * v2.0.12 – baseTitle 을 기준으로 핵심 제목을 고른다(국내는 keyword, 해외는 번역 제목 koTitle).
   * 우선순위: 상세 headline > 배치 shortTitle > baseTitle.
   */
  function listTitleFor(key, keyword, baseTitle) {
    var base = baseTitle == null ? keyword : baseTitle;
    var orig = cleanDisplayTitle(base);
    var e = titleEntryFor(key, keyword);
    if (e) {
      var hd = meaningfulHeadline(e.headline, orig);
      if (hd) return { title: hd, orig: orig, source: 'headline' };
      var st = meaningfulHeadline(e.shortTitle, orig);
      if (st) return { title: st, orig: orig, source: 'shortTitle' };
    }
    return { title: orig, orig: '', source: '' };
  }
  /** 목록 행 제목 줄: 핵심 제목이 있으면 메인 제목 + `원래 키워드 · {원래 키워드}` 보조 표기. */
  function kwLineHtml(key, keyword, cat, baseTitle) {
    var ti = listTitleFor(key, keyword, baseTitle);
    return '<span class="kw-line"><span class="kw"' + (ti.source ? ' data-title-source="' + ti.source + '"' : '') + '>' + esc(ti.title) + '</span>' + catBadgeHtml(cat) + '</span>' +
      (ti.orig ? '<span class="kw-orig">원래 키워드 · ' + esc(ti.orig) + '</span>' : '');
  }
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2200);
  }
  function copyText(text, msg) {
    if (!text) return;
    var doneMsg = msg || '요약 내용을 복사했어요.';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(doneMsg); }, function () { legacyCopy(text, doneMsg); });
    } else {
      legacyCopy(text, doneMsg);
    }
  }
  /** v2.0.14 – execCommand('copy') 로 복사하고 성공 여부를 돌려준다(토스트 없음). */
  function legacyCopyRaw(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e0) { ok = false; }
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }
  function legacyCopy(text, msg) {
    if (legacyCopyRaw(text)) toast(msg || '요약 내용을 복사했어요.');
    else toast('복사하지 못했어요.');
  }

  // ---------------------------------------------------------------- v2.0.13 공유 (무서버 #s=... · 카톡/시스템 공유 · 상대방 카드 뷰)
  // 서버 비용 0원: GitHub Pages 정적 주소의 해시(#s=...)에 공개 정보만 압축해 담는다.
  // 절대 포함 금지: API 키(GEMINI_API_KEY 등), 사용자 설정, 기기 정보.
  var SHARE_BASE_URL = 'https://eastmary-creator.github.io/silgum-widget/';
  var SHARE_APP_URL = 'https://github.com/Eastmary-creator/silgum-widget/releases/latest';
  var SHARE_SUMMARY_MAX = 1600;
  var SHARE_JSON_MAX = 8000;
  var SHARE_CODE_MAX = 12000;
  var SHARE_ALLOWED_BADGES = ['구글', '시그널', '네이트', '뉴스', '네이버 트렌드'];
  var SHARE_PAYLOAD_KEYS = ['v', 't', 'k', 'c', 'src', 's', 'u', 'n', 'at', 'r'];
  var SHARE_ICON_SVG = '<svg class="share-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"></path></svg>';
  // v2.0.14 – `링크 복사` 버튼 아이콘(겹친 네모 = 복사)
  var COPY_ICON_SVG = '<svg class="copy-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"></path></svg>';
  var shareViewActive = false;
  var normalAppStarted = false;
  var shareBusy = false;

  /** http/https 주소만 허용한다. `javascript:`·`data:` 등은 빈 문자열로 차단. */
  function safeHttpUrl(u) {
    var s = String(u == null ? '' : u).trim();
    if (!s || s.length > 2000) return '';
    if (!/^https?:\/\//i.test(s)) return '';
    try {
      var x = new URL(s);
      if (x.protocol !== 'http:' && x.protocol !== 'https:') return '';
      return x.href;
    } catch (e) { return ''; }
  }
  function clipCodePoints(s, max) {
    var str = String(s == null ? '' : s);
    if (typeof Array.from === 'function') {
      var arr = Array.from(str);
      if (arr.length <= max) return str;
      return arr.slice(0, max).join('') + '…';
    }
    return str.length <= max ? str : str.slice(0, max) + '…';
  }
  function clipExactCodePoints(s, max) {
    var str = String(s == null ? '' : s);
    if (typeof Array.from === 'function') {
      var arr = Array.from(str);
      return arr.length <= max ? str : arr.slice(0, max).join('');
    }
    return str.length <= max ? str : str.slice(0, max);
  }
  /** 공유 요약 상한(~1,600자). 줄 단위로 자르고 이모지(서로게이트 쌍)를 깨지 않는다. */
  function capShareSummary(md) {
    var text = String(md == null ? '' : md).replace(/\r\n/g, '\n').trim();
    if (!text) return '';
    if (text.length <= SHARE_SUMMARY_MAX) return text;
    var lines = text.split('\n');
    var out = '';
    for (var i = 0; i < lines.length; i++) {
      var next = out ? out + '\n' + lines[i] : lines[i];
      if (next.length <= SHARE_SUMMARY_MAX) { out = next; continue; }
      // 남은 자리가 있으면 이 줄을 코드포인트 단위로 잘라 채운다(서로게이트 쌍·이모지 안 깨짐).
      var room = SHARE_SUMMARY_MAX - (out ? out.length + 1 : 0);
      if (room > 8) {
        var partial = clipExactCodePoints(lines[i], room);
        out = out ? out + '\n' + partial : partial;
      }
      break;
    }
    if (!out) out = clipExactCodePoints(text, SHARE_SUMMARY_MAX);
    return out.trim();
  }
  function utf8Encode(str) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(str);
    var bin = unescape(encodeURIComponent(str));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 255;
    return out;
  }
  function utf8Decode(bytes) {
    if (typeof TextDecoder === 'function') return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }
  function bytesToB64url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlToBytes(b64) {
    var s = String(b64).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 255;
    return out;
  }
  function deflateRawBytes(bytes) {
    return new Promise(function (resolve, reject) {
      try {
        if (typeof CompressionStream !== 'function') { reject(new Error('no CompressionStream')); return; }
        var cs = new CompressionStream('deflate-raw');
        var stream = new Blob([bytes]).stream().pipeThrough(cs);
        new Response(stream).arrayBuffer().then(function (buf) { resolve(new Uint8Array(buf)); }, reject);
      } catch (e) { reject(e); }
    });
  }
  function inflateRawBytes(bytes) {
    return new Promise(function (resolve, reject) {
      try {
        if (typeof DecompressionStream !== 'function') { reject(new Error('no DecompressionStream')); return; }
        var ds = new DecompressionStream('deflate-raw');
        var stream = new Blob([bytes]).stream().pipeThrough(ds);
        new Response(stream).arrayBuffer().then(function (buf) {
          if (buf.byteLength > SHARE_JSON_MAX) { reject(new Error('too large')); return; }
          resolve(new Uint8Array(buf));
        }, reject);
      } catch (e) { reject(e); }
    });
  }
  /** 공유 페이로드 검증·정규화. 공개 키 10개(v,t,k,c,src,s,u,n,at,r)만 남기고 나머지는 버린다. */
  function normalizeSharePayload(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (Number(raw.v) !== 1) return null;
    var t = String(raw.t == null ? '' : raw.t).replace(/\s+/g, ' ').trim();
    var k = String(raw.k == null ? '' : raw.k).replace(/\s+/g, ' ').trim();
    if (!t && !k) return null;
    var c = normalizeCat(raw.c);
    var src = [];
    if (Array.isArray(raw.src)) {
      for (var i = 0; i < raw.src.length && src.length < 5; i++) {
        var b = String(raw.src[i] == null ? '' : raw.src[i]).trim();
        if (SHARE_ALLOWED_BADGES.indexOf(b) >= 0 && src.indexOf(b) < 0) src.push(b);
      }
    }
    var s = capShareSummary(String(raw.s == null ? '' : raw.s));
    var u = safeHttpUrl(raw.u);
    var n = String(raw.n == null ? '' : raw.n).replace(/\s+/g, ' ').trim();
    var at = Number(raw.at);
    if (!isFinite(at) || at <= 0) at = 0;
    var r = String(raw.r == null ? '' : raw.r).trim();
    if (r === 'KR') r = 'domestic';
    if (['domestic', 'US', 'JP', 'GB'].indexOf(r) < 0) r = 'domestic';
    return {
      v: 1,
      t: clipCodePoints(t, 120),
      k: clipCodePoints(k, 120),
      c: c,
      src: src,
      s: s,
      u: u,
      n: clipCodePoints(n, 40),
      at: Math.round(at),
      r: r
    };
  }
  function parseShareJson(bytes) {
    try {
      if (!bytes || !bytes.length || bytes.length > SHARE_JSON_MAX) return null;
      var obj = JSON.parse(utf8Decode(bytes));
      return normalizeSharePayload(obj);
    } catch (e) { return null; }
  }
  /** 공유 코드 생성: deflate-raw base64url(`s1.`) 우선, 미지원/실패 시 UTF-8 base64url(`s0.`). */
  function encodeSharePayload(payload) {
    return new Promise(function (resolve, reject) {
      var p = normalizeSharePayload(payload);
      if (!p) { reject(new Error('invalid share payload')); return; }
      var bytes = utf8Encode(JSON.stringify(p));
      var fallback = function () { return 's0.' + bytesToB64url(bytes); };
      if (typeof CompressionStream === 'function') {
        deflateRawBytes(bytes).then(function (z) { resolve('s1.' + bytesToB64url(z)); }, function () { resolve(fallback()); });
      } else resolve(fallback());
    });
  }
  /** 공유 코드 해독. 손상·잘림·형식 오류면 null(호출부가 토스트 후 홈으로 안전 폴백). */
  function decodeSharePayload(code) {
    return new Promise(function (resolve) {
      try {
        var raw = String(code == null ? '' : code);
        if (!raw || raw.length > SHARE_CODE_MAX) { resolve(null); return; }
        var isDeflate = false;
        if (raw.indexOf('s1.') === 0) { isDeflate = true; raw = raw.slice(3); }
        else if (raw.indexOf('s0.') === 0) { raw = raw.slice(3); }
        else { resolve(null); return; }
        if (!raw || !/^[A-Za-z0-9_-]+$/.test(raw)) { resolve(null); return; }
        var bytes = b64urlToBytes(raw);
        if (!isDeflate) { resolve(parseShareJson(bytes)); return; }
        inflateRawBytes(bytes).then(function (out) { resolve(parseShareJson(out)); }, function () { resolve(null); });
      } catch (e) { resolve(null); }
    });
  }
  function shareSummaryMarkdown(st) {
    if (!st || !st.detail) return '';
    var d = st.detail;
    var orig = st.showOriginal;
    var raw = orig ? (d.summaryOrig || d.summaryKo || '') : (d.summaryKo || '');
    if (!raw) return '';
    var origKw = st.keyword || d.keyword || (d.item && d.item.keyword) || '';
    var kw = [origKw, d.koTitle || ''].join(' ').trim();
    var text = sumProcessSummary(raw, kw);
    text = namesakeTextFor(st, d, text);
    if (!orig && text) text = sumLocalizeNames(text, origKw, d.koTitle || '');
    return capShareSummary(text);
  }
  /** 공유 텍스트 2번째 줄(핵심 요약 1줄) — 요약 마크다운의 '핵심 요약' 첫 불릿을 평문으로. */
  function shareLeadLine(md) {
    if (!md) return '';
    var lines = String(md).split('\n');
    var inLead = false;
    function toPlain(ln) {
      return ln.replace(/^[•\-·▪◦]\s*/, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
    }
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (!ln) continue;
      if (ln.charAt(0) === '#') {
        inLead = sumCanonSection(ln.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim()) === '핵심 요약';
        continue;
      }
      if (inLead && /^[•\-·▪◦]\s*/.test(ln)) {
        var t = toPlain(ln);
        if (t) return clipCodePoints(t, 100);
      }
    }
    for (var j = 0; j < lines.length; j++) {
      var l2 = lines[j].trim();
      if (/^[•\-·▪◦]\s*/.test(l2)) {
        var t2 = toPlain(l2);
        if (t2) return clipCodePoints(t2, 100);
      }
    }
    return '';
  }
  function sharePressOf(d, it) {
    var u = safeHttpUrl((d && d.articleUrl) || (it && it.url) || '');
    function cleanPress(src) {
      var s = String(src == null ? '' : src).split('·')[0].split('|')[0].replace(/\s+/g, ' ').trim();
      if (!s || s.length > 30) return '';
      if (/^(google|naver|네이버\s*api|네이버\s*많이)/i.test(s)) return '';
      return s;
    }
    var lists = [d && d.rssNews, d && d.apiNews];
    for (var i = 0; i < lists.length; i++) {
      var arr = lists[i] || [];
      for (var j = 0; j < arr.length; j++) {
        if (arr[j] && u && safeHttpUrl(arr[j].url) === u) {
          var p = cleanPress(arr[j].source);
          if (p) return p;
        }
      }
    }
    for (var k = 0; k < lists.length; k++) {
      var a2 = lists[k] || [];
      for (var m = 0; m < a2.length; m++) {
        var p2 = cleanPress(a2[m] && a2[m].source);
        if (p2) return p2;
      }
    }
    if (it && it.press) { var p3 = cleanPress(it.press); if (p3) return p3; }
    if (d && d.contextLabel) { var p4 = cleanPress(d.contextLabel); if (p4) return p4; }
    return '';
  }
  function shareBaseTime(st) {
    var d = st && st.detail;
    if (d && typeof d.updatedAt === 'number' && d.updatedAt > 0) return d.updatedAt;
    if (st && st.scope === 'overseas') {
      var r = S.overseas[st.country || S.geo];
      if (r && r.updatedAt) return r.updatedAt;
    } else if (S.domestic && S.domestic.updatedAt) return S.domestic.updatedAt;
    return Date.now();
  }
  function shareTitleFor(st, d, it, key, kw) {
    var overseas = st.scope === 'overseas';
    var base = kw;
    if (overseas && !st.showOriginal) base = (d && d.koTitle) || (it && it.koTitle) || kw;
    var orig = cleanDisplayTitle(base);
    if (!(overseas && st.showOriginal)) {
      var dhd = meaningfulHeadline(d && d.headline, orig);
      if (dhd) return dhd;
      var te = titleEntryFor(key, kw);
      if (te) {
        var hd = meaningfulHeadline(te.headline, orig);
        if (hd) return hd;
        var stt = meaningfulHeadline(te.shortTitle, orig);
        if (stt) return stt;
      }
    }
    return orig;
  }
  /** 현재 상세 모달의 공개 정보만으로 공유 페이로드를 만든다(비공개 값·설정·키는 절대 넣지 않음). */
  function buildSharePayload() {
    var st = S.detail;
    if (!st) return null;
    var d = st.detail || {};
    var it = (d && d.item) || st.item || {};
    var overseas = st.scope === 'overseas';
    var region = overseas ? String(st.country || S.geo || 'US').toUpperCase() : 'domestic';
    if (['US', 'JP', 'GB'].indexOf(region) < 0) region = overseas ? 'US' : 'domestic';
    var key = catsKey(st.scope, st.country);
    var kw = String(st.keyword || d.keyword || it.keyword || '').trim();
    var cat = normalizeCat(catOf(st.scope, st.country, st.keyword));
    if (!cat) cat = normalizeCat(d.category || '');
    var src = [];
    (it.badges || []).forEach(function (b) {
      var x = String(b || '').trim();
      if (SHARE_ALLOWED_BADGES.indexOf(x) >= 0 && src.indexOf(x) < 0 && src.length < 5) src.push(x);
    });
    return normalizeSharePayload({
      v: 1,
      t: shareTitleFor(st, d, it, key, kw),
      k: kw,
      c: cat,
      src: src,
      s: shareSummaryMarkdown(st),
      u: safeHttpUrl(d.articleUrl || it.url || ''),
      n: sharePressOf(d, it),
      at: shareBaseTime(st),
      r: region
    });
  }
  /** 카톡에서 읽기 깔끔한 공유 텍스트 형식. */
  function buildShareText(title, lead, link) {
    var lines = ['[실검] ' + (title || '실시간 검색어')];
    if (lead) lines.push(lead);
    lines.push('');
    lines.push('자세히 보기 👇');
    lines.push(link);
    return lines.join('\n');
  }
  /**
   * v2.0.14 – 클립보드 복사(공유 폴백 · `링크 복사` 공용).
   * 순서: 네이티브 SilgumBridge.copyText(WebView 에서 가장 안정적) → navigator.clipboard → execCommand('copy').
   * 성공 시 '공유 링크를 복사했어요' 토스트, 모두 실패 시 '복사하지 못했어요.'.
   */
  function copyShareLink(text) {
    return new Promise(function (resolve) {
      var finish = function (ok) {
        toast(ok ? '공유 링크를 복사했어요' : '복사하지 못했어요.');
        resolve(ok ? 'copy' : 'fail');
      };
      var viaWeb = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { finish(true); }, function () { finish(legacyCopyRaw(text)); });
        } else {
          finish(legacyCopyRaw(text));
        }
      };
      if (HAS_BRIDGE && bridge && typeof bridge.copyText === 'function') {
        request('copyText', [text]).then(function (res) {
          if (res && res.ok) finish(true); else viaWeb();
        }, function () { viaWeb(); });
      } else {
        viaWeb();
      }
    });
  }
  /** 웹 전용 폴백: navigator.share 시도 → 미지원/실패 시 클립보드 복사 + 토스트. */
  function webShareFallback(title, text) {
    if (navigator.share) {
      try {
        return Promise.resolve(navigator.share({ title: title, text: text })).then(function () { return 'share'; }, function (err) {
          if (err && err.name === 'AbortError') return 'abort';
          return copyShareLink(text);
        });
      } catch (e) { /* 클립보드 폴백 */ }
    }
    return copyShareLink(text);
  }
  /** 네이티브 shareText(기본 공유 창) → 실패/미지원 시 웹 폴백(클립보드). v2.0.11: 카톡 강제 지정 없이 기본 공유 창. */
  function dispatchShare(title, text) {
    if (HAS_BRIDGE && bridge && typeof bridge.shareText === 'function') {
      return request('shareText', [title, text]).then(function (res) {
        if (res && res.ok) return res.via || 'bridge';
        return webShareFallback(title, text);
      }, function () { return webShareFallback(title, text); });
    }
    return webShareFallback(title, text);
  }
  function onShareDetail() {
    var st = S.detail;
    if (!st) return;
    if (shareBusy) return;
    if (!st.detail) { toast('요약을 불러오는 중이에요. 잠시 후 다시 눌러 주세요.'); return; }
    var payload = buildSharePayload();
    if (!payload) { toast('공유할 내용이 없어요.'); return; }
    shareBusy = true;
    encodeSharePayload(payload).then(function (code) {
      var link = SHARE_BASE_URL + '#s=' + code;
      var lead = shareLeadLine(payload.s);
      var text = buildShareText(payload.t || payload.k, lead, link);
      var title = '[실검] ' + (payload.t || payload.k);
      return dispatchShare(title, text);
    }).then(function () { shareBusy = false; }, function () {
      shareBusy = false;
      toast('공유 링크를 만들지 못했어요.');
    });
  }
  /** v2.0.14 – `링크 복사`: 공유 창 없이 순수 `#s=...` 공유 URL만 클립보드에 복사하고 토스트를 띄운다. */
  function onCopyShareLink() {
    var st = S.detail;
    if (!st) return;
    if (shareBusy) return;
    if (!st.detail) { toast('요약을 불러오는 중이에요. 잠시 후 다시 눌러 주세요.'); return; }
    var payload = buildSharePayload();
    if (!payload) { toast('공유할 내용이 없어요.'); return; }
    shareBusy = true;
    encodeSharePayload(payload).then(function (code) {
      var link = SHARE_BASE_URL + '#s=' + code;
      return copyShareLink(link);
    }).then(function () { shareBusy = false; }, function () {
      shareBusy = false;
      toast('공유 링크를 만들지 못했어요.');
    });
  }

  // ---- 상대방이 여는 #s=... 공유 카드 뷰 ----
  function shareRegionLabel(r) {
    if (r === 'US') return '미국';
    if (r === 'JP') return '일본';
    if (r === 'GB') return '영국';
    return '국내';
  }
  function fmtShareAt(ts) {
    var n = Number(ts);
    if (!n || !isFinite(n)) return '';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ' 기준';
  }
  function shareCodeFromHash() {
    var h = String(location.hash || '');
    if (h.indexOf('#s=') !== 0) return null;
    var raw = h.slice(3);
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }
  function clearShareHash() {
    try { history.replaceState(null, '', location.pathname + location.search); }
    catch (e) { try { location.hash = ''; } catch (e2) {} }
  }
  function openOutboundUrl(url) {
    var u = safeHttpUrl(url);
    if (!u) return;
    if (HAS_BRIDGE) { call('openExternalUrl', u); return; }
    try { window.open(u, '_blank', 'noopener'); } catch (e) { try { location.href = u; } catch (e2) {} }
  }
  function renderShareView(p) {
    var core = p.t || p.k || '실시간 검색어';
    var showHeadline = !!(p.k && meaningfulHeadline(core, p.k));
    var meta = '';
    if (p.c) meta += catBadgeHtml(p.c);
    (p.src || []).forEach(function (b) { meta += '<span class="badge ' + badgeClass(b) + '">' + esc(b) + '</span>'; });
    meta += '<span class="share-region" id="share-region">' + esc(shareRegionLabel(p.r)) + '</span>';
    if (fmtShareAt(p.at)) meta += '<span class="share-at" id="share-at">' + esc(fmtShareAt(p.at)) + '</span>';
    if (p.n) meta += '<span class="share-press" id="share-press">' + esc(p.n) + '</span>';
    var h = '<div class="share-page">' +
      '<header class="share-brand"><span class="share-logo">실검위젯</span><span class="share-brand-sub">공유된 실시간 검색어</span></header>' +
      '<article class="share-card" id="share-card">' +
      '<div class="share-head">' +
      (showHeadline ? '<div class="headline-label">실제 핵심 제목</div>' : '') +
      '<h1 class="share-title" id="share-title">' + esc(core) + '</h1>' +
      (showHeadline ? '<div class="detail-orig-keyword" id="share-orig-keyword">원래 키워드 · ' + esc(p.k) + '</div>' : '') +
      '<div class="meta-row share-meta" id="share-meta">' + meta + '</div>' +
      '</div>' +
      '</article>';
    if (p.s) {
      var shareMd = p.s;
      var nsgShare = nsGuard(p.k, [p.t, p.k]);
      if (nsgShare && nsgShare.refPerson) shareMd = nsFilterText(nsgShare, shareMd);
      h += '<section class="summary-card share-summary" id="share-summary">' +
        '<div class="summary-head"><span class="summary-icon">✨</span><span class="summary-title">핵심 요약</span></div>' +
        '<div class="summary-body">' + renderSummaryHtml(shareMd) + '</div>' +
        '</section>';
    }
    if (p.u) {
      h += '<div class="share-article-row"><button class="action-btn primary" id="share-article" type="button" data-url="' + esc(p.u) + '">기사 보기</button></div>';
    }
    h += '<div class="share-actions">' +
      '<button class="action-btn primary" id="share-home" type="button">실검위젯 전체 순위 보기</button>' +
      '<button class="action-btn" id="share-app" type="button">안드로이드 앱 받기</button>' +
      '</div>' +
      '<div class="share-note">실검위젯은 광고 없이 실시간 검색어를 모아 보여 주는 앱이에요.</div>' +
      '</div>';
    $('share-view').innerHTML = h;
    document.title = '[실검] ' + core;
  }
  function hideShareView() {
    shareViewActive = false;
    var view = $('share-view');
    if (view) { view.hidden = true; view.innerHTML = ''; }
    var app = $('app');
    if (app) app.hidden = false;
    document.title = '실검위젯 · 광고 없는 실시간 검색어';
  }
  function exitShareView() {
    hideShareView();
    clearShareHash();
    if (!normalAppStarted) startNormalApp();
    else { try { applyTheme(); } catch (e) {} }
  }
  function shareFallbackToHome() {
    hideShareView();
    clearShareHash();
    if (!normalAppStarted) startNormalApp();
    toast('공유 링크가 손상되어 홈 화면으로 이동했어요.');
  }
  function startShareView(code) {
    shareViewActive = true;
    if (S.sheetOpen) { try { closeSheetVisual(); } catch (e) {} }
    var app = $('app');
    if (app) app.hidden = true;
    var view = $('share-view');
    view.hidden = false;
    view.innerHTML = '<div class="share-page"><div class="share-loading">공유된 실검을 불러오는 중…</div></div>';
    try { applyTheme(); } catch (e) {}
    decodeSharePayload(code).then(function (payload) {
      if (!shareViewActive) return;
      if (!payload) { shareFallbackToHome(); return; }
      renderShareView(payload);
    }, function () {
      if (!shareViewActive) return;
      shareFallbackToHome();
    });
  }
  $('share-view').addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var art = t.closest('#share-article');
    if (art) { openOutboundUrl(art.getAttribute('data-url')); return; }
    if (t.closest('#share-home')) { exitShareView(); return; }
    if (t.closest('#share-app')) { openOutboundUrl(SHARE_APP_URL); return; }
  });
  // 테스트/디버그용 공유 유틸 노출(비밀값 없음)
  window.__silgumShare = {
    keys: SHARE_PAYLOAD_KEYS.slice(),
    baseUrl: SHARE_BASE_URL,
    summaryMax: SHARE_SUMMARY_MAX,
    safeHttpUrl: safeHttpUrl,
    normalize: normalizeSharePayload,
    encode: encodeSharePayload,
    decode: decodeSharePayload,
    leadLine: shareLeadLine,
    buildText: buildShareText
  };

  // ---------------------------------------------------------------- bridge call wrapper
  var seq = 0;
  var pending = new Map();
  var photoWaiters = new Map();

  function normalizeResult(res) {
    if (typeof res === 'string') {
      try { return JSON.parse(res); } catch (e) { return { ok: false, error: '응답을 해석하지 못했어요' }; }
    }
    return res || { ok: false, error: '응답이 없어요' };
  }

  function request(method, args, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (!HAS_BRIDGE) { resolve(Demo.call(method, args || [])); return; }
      var reqId = 'r' + (++seq) + '_' + Date.now();
      if (opts.photo) photoWaiters.set(reqId, opts.photo);
      pending.set(reqId, resolve);
      try {
        var strArgs = (args || []).map(function (a) { return a == null ? '' : String(a); });
        bridge[method].apply(bridge, [reqId].concat(strArgs));
      } catch (err) {
        pending.delete(reqId);
        if (opts.photo) photoWaiters.delete(reqId);
        resolve({ ok: false, error: String(err && err.message ? err.message : err) });
      }
    }).then(normalizeResult);
  }
  function call(method) {
    return request(method, Array.prototype.slice.call(arguments, 1));
  }

  window.__silgumResolve = function (reqId, payload) {
    var r = pending.get(reqId);
    if (r) { pending.delete(reqId); r(payload); }
  };
  window.__silgumPhoto = function (reqId, payload) {
    var cb = photoWaiters.get(reqId);
    if (!cb) return;
    photoWaiters.delete(reqId);
    var p = null;
    try { p = typeof payload === 'string' ? JSON.parse(payload) : payload; } catch (e) { p = null; }
    cb(p);
  };

  // ---------------------------------------------------------------- state
  var S = {
    settings: {
      darkMode: 'auto', defaultTab: 'domestic', overseasShowOriginal: false,
      widget: { theme: 'dark', fontLevel: 2, alphaPercent: 80 },
      hasNaverKeys: false, hasGeminiKey: false
    },
    tab: 'domestic',
    geo: 'US',
    domestic: null,
    overseas: {},
    loadingDomestic: false,
    loadingOverseas: false,
    showOriginal: false,
    appInfo: null,
    update: { checkedAt: 0, result: null, error: '' },
    updateBusy: false,
    detail: null,
    detailSeq: 0,
    settingsOpen: false,
    sheetOpen: null,
    sheetHistory: false,
    lastOpenKeyword: { kw: '', at: 0 },
    // v2.0.6 – 카테고리 필터(전체 | 카테고리) · 목록별 키워드→카테고리 맵(domestic / US / JP / GB)
    catFilter: '전체',
    cats: { domestic: {}, US: {}, JP: {}, GB: {} },
    // v2.0.8 – 같은 실제 사건 group 맵(키워드→그룹id) · 카테고리별 인기 이슈 TOP 20 상태
    groups: { domestic: {}, US: {}, JP: {}, GB: {} },
    // v2.0.11 – 목록 제목 보정 맵(키워드→{headline, shortTitle}). 우선순위: headline > shortTitle > 원래 키워드
    titles: { domestic: {}, US: {}, JP: {}, GB: {} },
    catRank: {},
    catLoading: {},
    catTried: {},
    catAgain: {},
    // v2.0.9 – 국내 '전체' 부족분 보충 목록(렌더 결과) · 보충용 카테고리 랭킹 자동 요청 여부
    backfillDomestic: [],
    backfillTried: {}
  };

  // ---------------------------------------------------------------- theme
  function effectiveDark() {
    var m = S.settings.darkMode || 'auto';
    if (m === 'dark') return true;
    if (m === 'light') return false;
    try { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
  }
  function applyTheme() {
    var dark = effectiveDark();
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = $('meta-theme');
    if (meta) meta.setAttribute('content', dark ? '#0F1115' : '#F5F7FB');
  }
  try {
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onMq = function () { if (S.settings.darkMode === 'auto') applyTheme(); };
      if (mq.addEventListener) mq.addEventListener('change', onMq);
      else if (mq.addListener) mq.addListener(onMq);
    }
  } catch (e) {}

  // ---------------------------------------------------------------- data loading
  var domReqSeq = 0;
  var ovReqSeq = 0;

  function loadTrends(scope, source, force) {
    if (scope === 'overseas') {
      var my = ++ovReqSeq;
      S.loadingOverseas = true;
      updateHeader();
      renderOverseasIfCurrent();
      return call('getTrends', 'overseas', source, force ? '1' : '0').then(function (res) {
        if (my === ovReqSeq) S.loadingOverseas = false;
        if (res && res.ok) {
          var prev = S.overseas[source];
          // 실패(에러/빈 목록)인데 이전 데이터가 있으면 이전 데이터를 유지하고 오류만 표시
          var hasItems = res.items && res.items.length;
          if (hasItems || !prev) S.overseas[source] = res;
          else { prev.error = res.error || '새로고침 실패'; }
          // v2.0.12 – 해외 목록 응답에 첨부된 캐시 headline·shortTitle 도 geo 키(US/JP/GB)로 반영한다.
          if (S.overseas[source] && S.overseas[source].items) ingestListTitles(S.overseas[source].items, source);
          if (my === ovReqSeq && S.tab === 'overseas' && S.geo === source) { renderOverseas(); ensureOverseasTranslations(source); }
        } else if (my === ovReqSeq && S.tab === 'overseas' && S.geo === source) {
          if (!S.overseas[source]) S.overseas[source] = { geo: source, items: [], error: (res && res.error) || '불러오지 못했어요', updatedAt: 0 };
          renderOverseas();
        }
        updateHeader();
        return res;
      });
    }
    var myD = ++domReqSeq;
    S.loadingDomestic = true;
    updateHeader();
    if (!S.domestic) renderDomestic();
    return call('getTrends', 'domestic', '', force ? '1' : '0').then(function (res) {
      if (myD === domReqSeq) S.loadingDomestic = false;
      if (res && res.ok) {
        var hasNew = res.items && res.items.length;
        if (hasNew) S.domestic = res;
        else if (!S.domestic) S.domestic = res;
        else if (res.errors) S.domestic.errors = res.errors;
      } else if (!S.domestic) {
        S.domestic = { items: [], naverTop: [], errors: {}, updatedAt: 0 };
      }
      if (S.domestic && S.domestic.items) ingestListTitles(S.domestic.items);
      if (S.tab === 'domestic') renderDomestic();
      updateHeader();
      maybePendingKeywordAfterLoad();
      return res;
    });
  }

  function currentListKey() { return S.tab === 'overseas' ? S.geo : 'domestic'; }
  function refreshCurrent(force) {
    var forced = force !== false;
    // v2.0.6 – 새로고침 때 실패했던 카테고리 분류도 다시 시도한다(성공한 키워드는 cats 에 남아 재요청하지 않음).
    if (forced) S.catTried[currentListKey()] = {};
    if (forced && S.tab === 'domestic' && !isOfficialCat(S.catFilter)) S.backfillTried = {};
    if (S.tab === 'overseas') loadTrends('overseas', S.geo, forced);
    else if (isOfficialCat(S.catFilter)) ensureCategoryRanking(S.catFilter, forced);
    else loadTrends('domestic', '', forced);
  }

  // ---------------------------------------------------------------- header
  function updateHeader() {
    var sub = $('subtitle');
    if (S.tab === 'domestic') {
      if (S.loadingDomestic && (!S.domestic || !S.domestic.items || !S.domestic.items.length)) sub.textContent = '불러오는 중…';
      else if (S.domestic && S.domestic.updatedAt && S.domestic.items && S.domestic.items.length) {
        sub.textContent = '기준 ' + hhmm(S.domestic.updatedAt) + ' · 소스 ' + (S.domestic.sourceCount || 0) + '개(구글 교차검증) · ' + modeLabel();
      } else sub.textContent = '광고 없는 실시간 검색어 · ' + modeLabel();
    } else {
      var r = S.overseas[S.geo];
      var label = GEO_LABELS[S.geo] || S.geo;
      if (S.loadingOverseas) sub.textContent = label + ' · 불러오는 중…';
      else if (r && r.updatedAt && !r.error) sub.textContent = '기준 ' + hhmm(r.updatedAt) + ' · Google Trends · ' + label;
      else sub.textContent = label + ' · Google Trends';
    }
  }
  function modeLabel() {
    if (!S.settings.hasNaverKeys) return '기본 모드';
    if (S.domestic && S.domestic.naverTrendApplied) return '네이버 트렌드 ON';
    return '네이버 트렌드 대기';
  }
  function applyTabStyles() {
    var td = $('tab-domestic'), to = $('tab-overseas');
    td.classList.toggle('selected', S.tab === 'domestic');
    to.classList.toggle('selected', S.tab === 'overseas');
    td.setAttribute('aria-selected', S.tab === 'domestic' ? 'true' : 'false');
    to.setAttribute('aria-selected', S.tab === 'overseas' ? 'true' : 'false');
    $('chips-row').hidden = S.tab !== 'overseas';
  }

  // ---------------------------------------------------------------- geo chips
  function buildGeoChips() {
    var box = $('geo-chips');
    box.innerHTML = '';
    GEOS.forEach(function (g) {
      var b = document.createElement('button');
      b.className = 'chip' + (S.geo === g ? ' selected' : '');
      b.textContent = GEO_LABELS[g] || g;
      b.setAttribute('data-geo', g);
      b.addEventListener('click', function () { selectGeo(g); });
      box.appendChild(b);
    });
  }
  function applyChipStyles() {
    var chips = $('geo-chips').querySelectorAll('.chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('selected', chips[i].getAttribute('data-geo') === S.geo);
    }
  }
  function updateOrigToggle() {
    $('btn-orig-toggle').textContent = S.showOriginal ? '번역 보기' : '원문 보기';
  }
  function selectGeo(g) {
    if (!g || g === S.geo) return;
    S.geo = g;
    applyChipStyles();
    renderOverseas();
    updateHeader();
    var cached = S.overseas[g];
    if (!cached || cached.error || !cached.items || !cached.items.length || Date.now() - cached.updatedAt > STALE_MS) {
      loadTrends('overseas', g, false);
    } else {
      ensureOverseasTranslations(g);
    }
  }
  function setTab(t) {
    if (S.tab === t) return;
    S.tab = t;
    applyTabStyles();
    updateHeader();
    if (t === 'domestic') {
      renderDomestic();
      var d = S.domestic;
      if (!d || !d.items || !d.items.length) loadTrends('domestic', '', false);
      else if (Date.now() - d.updatedAt > STALE_MS) loadTrends('domestic', '', false);
    } else {
      renderOverseas();
      var cached = S.overseas[S.geo];
      if (!cached || !cached.items || !cached.items.length || Date.now() - cached.updatedAt > STALE_MS) loadTrends('overseas', S.geo, false);
      else ensureOverseasTranslations(S.geo);
    }
  }

  // ---------------------------------------------------------------- lists
  // v2.0.6 – 카테고리 상태·필터 바·분류 요청
  function catsKey(scope, geo) { return scope === 'overseas' ? (geo || S.geo || 'US') : 'domestic'; }
  function catOf(scope, geo, keyword) {
    var k = catsKey(scope, geo);
    var m = S.cats[k];
    return (m && keyword && m[keyword]) || '';
  }
  function catItemsFor(scope, geo) {
    if (scope === 'overseas') {
      var r = S.overseas[geo || S.geo];
      return r && r.items ? r.items.slice(0, 20) : [];
    }
    var d = S.domestic;
    return d && d.items ? d.items.slice(0, 20) : [];
  }
  var OFFICIAL_CATS = ['정치', '스포츠', '연예', '사회', '경제', 'IT·과학', '국제', '생활'];
  function isOfficialCat(c) { return OFFICIAL_CATS.indexOf(c) >= 0; }

  // ---------------------------------------------------------------- v2.0.8 같은 사건 병합
  // Java Aggregator.sameEventCluster 와 같은 보수적 규칙. Gemini 그룹(group)이 없거나 실패했을 때만 쓴다.
  var EVENT_STOP = {};
  ('방문 둘러보는 둘러본 찾은 공개 발표 논란 오늘 내일 어제 속보 단독 종합 사진 영상 기사 뉴스 현장 상황 소식 화제 이슈 인기 사건 사고 '
    + '결과 승리 패배 우승 준우승 결승 대결 맞대결 대 vs v 인터뷰 화보 공식 확정 발언 입장 반응 전망 분석 정리 종영 첫방 방영 '
    + '출연 컴백 신곡 앨범 티저 예고 공연 콘서트 시상식 수상 후보 투표 라인업 명단 발표회 기자회견 회견 경기 중계 시즌 리그 '
    + '프로야구 축구 야구 농구 배구 골프 테니스 선수 감독 대표팀 국가대표 친선경기 개막')
    .split(' ').forEach(function (w) { if (w) EVENT_STOP[w] = true; });
  function eventTokens(kw) {
    var out = [];
    String(kw == null ? '' : kw).toLowerCase().split(/[^0-9a-z가-힣]+/).forEach(function (raw) {
      if (!raw || raw.length < 2) return;
      if (/^[0-9]+$/.test(raw)) return;
      var t = raw;
      if (/[가-힣]/.test(t) && t.length >= 3 && /의$/.test(t)) t = t.slice(0, -1);
      else if (/[가-힣]/.test(t) && t.length >= 4) {
        var ps = ['에서는', '으로는', '에게는', '까지', '부터', '처럼', '같이', '에서', '으로', '에게', '보다', '에는', '에도', '은', '는', '이', '가', '을', '를', '에', '로', '도', '만', '과', '와'];
        for (var i = 0; i < ps.length; i++) {
          if (t.length - ps[i].length >= 2 && t.slice(-ps[i].length) === ps[i]) { t = t.slice(0, -ps[i].length); break; }
        }
      }
      if (t.length < 2 || EVENT_STOP[t]) return;
      if (out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }
  function matchupTokens(kw) {
    var out = [];
    String(kw == null ? '' : kw).toLowerCase().split(/[^0-9a-z가-힣]+/).forEach(function (t) {
      if (!t || t.length < 2 || t === 'vs' || t === 'v' || t === '대') return;
      if (/^[0-9]+$/.test(t)) return;
      if (out.indexOf(t) < 0) out.push(t);
    });
    return out;
  }
  function sharedCountJs(a, b) {
    var used = {}, n = 0;
    a.forEach(function (x) { for (var i = 0; i < b.length; i++) { if (!used[i] && x === b[i]) { used[i] = true; n++; break; } } });
    return n;
  }
  function similarEventToken(a, b) {
    if (!a || !b || a.length < 2 || b.length < 2) return false;
    if (a === b) return true;
    var max = Math.min(a.length, b.length), common = 0;
    while (common < max && a.charAt(common) === b.charAt(common)) common++;
    return common >= 3 || (common >= 2 && max >= 2);
  }
  function isMatchupJs(kw) {
    var s = String(kw == null ? '' : kw).trim().replace(/\s+/g, ' ');
    if (!s) return false;
    if (/[가-힣A-Za-z0-9]\s*vs\.?\s*[가-힣A-Za-z0-9]/.test(s)) return true;
    var t = s.split(' ');
    for (var i = 1; i < t.length - 1; i++) {
      var m = t[i].toLowerCase();
      if (m === '대' || m === 'vs') {
        if (t[i - 1].replace(/[^0-9A-Za-z가-힣]/g, '') && t[i + 1].replace(/[^0-9A-Za-z가-힣]/g, '')) return true;
      }
    }
    return false;
  }
  function sameEventCluster(a, b) {
    var na = String(a == null ? '' : a).toLowerCase().replace(/[^0-9a-z가-힣+]/g, '');
    var nb = String(b == null ? '' : b).toLowerCase().replace(/[^0-9a-z가-힣+]/g, '');
    if (!na || !nb) return false;
    if (na === nb) return true;
    if (isMatchupJs(a) || isMatchupJs(b)) {
      var ma = matchupTokens(a), mb = matchupTokens(b);
      if (!ma.length || !mb.length) return false;
      var mshared = sharedCountJs(ma, mb);
      var mmin = Math.min(ma.length, mb.length);
      return mshared >= 2 && mmin > 0 && mshared / mmin >= 0.8;
    }
    var ta = eventTokens(a), tb = eventTokens(b);
    if (!ta.length || !tb.length) return false;
    var shared = sharedCountJs(ta, tb);
    if (shared >= 2) return true;
    for (var i = 0; i < ta.length; i++) {
      var rare = ta[i];
      if (rare.length < 3 || tb.indexOf(rare) < 0) continue;
      for (var j = 0; j < ta.length; j++) {
        if (ta[j] === rare) continue;
        for (var k = 0; k < tb.length; k++) {
          if (tb[k] === rare || tb[k] === ta[j]) continue;
          if (similarEventToken(ta[j], tb[k])) return true;
        }
      }
    }
    return false;
  }
  var BADGE_ORDER = ['구글', '시그널', '네이트', '뉴스', '네이버 트렌드'];
  function unionBadges(a, b) {
    var present = {}, extra = [];
    (a || []).concat(b || []).forEach(function (x) { if (x && !present[x]) { present[x] = true; if (BADGE_ORDER.indexOf(x) < 0 && extra.indexOf(x) < 0) extra.push(x); } });
    var out = [];
    BADGE_ORDER.forEach(function (x) { if (present[x]) out.push(x); });
    extra.forEach(function (x) { out.push(x); });
    return out;
  }
  function mergeNews(a, b) {
    var out = [], seen = {};
    (a || []).concat(b || []).forEach(function (n) {
      if (!n) return;
      var key = (n.url || '') + '|' + (n.title || '');
      if (seen[key]) return;
      seen[key] = true;
      out.push(n);
    });
    return out.slice(0, 10);
  }
  function cloneTrendItem(it) {
    var c = {};
    Object.keys(it || {}).forEach(function (k) { c[k] = it[k]; });
    c.badges = (it.badges || []).slice();
    c.news = (it.news || []).slice();
    c.sourceRanks = Object.assign({}, it.sourceRanks || {});
    c.sourceCount = c.badges.length;
    return c;
  }
  function mergeIntoRep(rep, sub) {
    rep.badges = unionBadges(rep.badges, sub.badges);
    rep.sourceCount = rep.badges.length;
    rep.news = mergeNews(rep.news, sub.news);
    if (!rep.summary && sub.summary) rep.summary = sub.summary;
    if (!rep.url && sub.url) rep.url = sub.url;
    if (!rep.imageUrl && sub.imageUrl) rep.imageUrl = sub.imageUrl;
    if (!rep.imageSource && sub.imageSource) rep.imageSource = sub.imageSource;
    if (!rep.rising && sub.rising) rep.rising = true;
    if ((rep.naverTrend == null || !rep.naverTrend) && sub.naverTrend) {
      rep.naverTrend = sub.naverTrend; rep.naverTrendChange = sub.naverTrendChange; rep.naverTrendApplied = true;
    }
    Object.keys(sub.sourceRanks || {}).forEach(function (b) {
      var v = sub.sourceRanks[b];
      if (v != null && (rep.sourceRanks[b] == null || v < rep.sourceRanks[b])) rep.sourceRanks[b] = v;
    });
    rep.mergedKeywords = (rep.mergedKeywords || [rep.keyword]).concat([sub.keyword]);
  }
  /**
   * v2.0.8 – 같은 실제 사건/뉴스(같은 group, 또는 규칙 sameEventCluster)를 앞쪽(높은 순위) 대표 1건으로 합친다.
   * 대표 항목은 출처 배지·sourceCount·관련 뉴스 URL을 합치고, 표시 순위를 1..N으로 다시 매긴다.
   */
  function computeMergedItems(items, key) {
    var out = [], byGroup = {}, ruleSeen = [];
    var gmap = (S.groups && S.groups[key]) || {};
    (items || []).forEach(function (it, idx) {
      if (!it || !it.keyword) return;
      var gid = gmap[it.keyword];
      var groupKey = gid ? ('e:' + gid) : '';
      if (!groupKey) {
        // Gemini group 이 없는 항목만 규칙 폴백(이미 나온 대표와 보수적으로만 비교).
        for (var i = 0; i < out.length; i++) {
          if (sameEventCluster(it.keyword, out[i].keyword)) { groupKey = out[i]._groupKey; break; }
        }
        if (!groupKey) { groupKey = 'r:' + idx; ruleSeen.push(it.keyword); }
      }
      if (byGroup[groupKey]) {
        mergeIntoRep(byGroup[groupKey], it);
        return;
      }
      var rep = cloneTrendItem(it);
      rep._groupKey = groupKey;
      rep._origIdx = idx;
      rep.rank = out.length + 1;
      byGroup[groupKey] = rep;
      out.push(rep);
    });
    out.forEach(function (r) { delete r._groupKey; });
    out.forEach(function (r, i) { r.rank = i + 1; });
    return out;
  }

  // ---------------------------------------------------------------- v2.0.9 국내 '전체' 20위 채우기(부족분 보충)
  // 중복 병합 후 20건 미만이면 ① 네이버 많이 본 뉴스(naverTop) ② 사회·경제 인기 이슈 TOP 20(이미 불러온 것)
  // 순서로 후보를 골라 기존 항목·서로 중복되지 않는 것만 채운다. 자동 추가 요청은 사회→경제 최대 2개 섹션.
  var BACKFILL_LIMIT = 20;
  var BACKFILL_CATS = ['사회', '경제'];
  function normDupText(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
  }
  function backfillRefs(merged) {
    var refs = { keywords: [], news: [], urls: {} };
    (merged || []).forEach(function (it) {
      if (!it) return;
      if (it.keyword && refs.keywords.indexOf(it.keyword) < 0) refs.keywords.push(it.keyword);
      (it.mergedKeywords || []).forEach(function (k) { if (k && refs.keywords.indexOf(k) < 0) refs.keywords.push(k); });
      if (it.url) refs.urls[it.url] = true;
      (it.news || []).forEach(function (n) {
        if (!n) return;
        if (n.title) refs.news.push(n.title);
        if (n.url) refs.urls[n.url] = true;
      });
    });
    // Gemini group: 이미 병합된 사건과 같은 그룹에 속한 키워드도 중복 비교 대상에 넣는다.
    var gmap = (S.groups && S.groups.domestic) || {};
    var usedGroups = {};
    (merged || []).forEach(function (it) {
      ((it && it.mergedKeywords) || (it && it.keyword ? [it.keyword] : [])).forEach(function (k) {
        if (gmap[k]) usedGroups[String(gmap[k])] = true;
      });
    });
    Object.keys(gmap).forEach(function (k) {
      if (usedGroups[String(gmap[k])] && refs.keywords.indexOf(k) < 0) refs.keywords.push(k);
    });
    return refs;
  }
  function isBackfillDuplicate(title, url, refs) {
    var nt = normDupText(title);
    if (!nt) return true;
    if (url && refs.urls[url]) return true;
    for (var i = 0; i < refs.keywords.length; i++) {
      var kw = refs.keywords[i];
      var nk = normDupText(kw);
      if (!nk) continue;
      if (nt === nk) return true;
      if (nk.length >= 3 && nt.length >= 6 && nt.indexOf(nk) >= 0) return true;
      if (nt.length >= 3 && nk.length >= 6 && nk.indexOf(nt) >= 0) return true;
      if (sameEventCluster(title, kw)) return true;
    }
    for (var j = 0; j < refs.news.length; j++) {
      var ntitle = normDupText(refs.news[j]);
      if (!ntitle) continue;
      if (nt === ntitle) return true;
      if (ntitle.length >= 8 && nt.indexOf(ntitle) >= 0) return true;
      if (nt.length >= 8 && ntitle.indexOf(nt) >= 0) return true;
      if (sameEventCluster(title, refs.news[j])) return true;
    }
    return false;
  }
  function backfillCandidates(d) {
    var out = [], seen = {};
    function push(source, title, press, url, cat) {
      if (!title) return;
      var k = source + '|' + normDupText(title) + '|' + (url || '');
      if (seen[k]) return;
      seen[k] = true;
      out.push({ source: source, title: String(title), press: press || '', url: url || '', cat: cat || '' });
    }
    (d && d.naverTop ? d.naverTop : []).forEach(function (a) {
      if (a && a.title) push('naver', a.title, a.press, a.url, '');
    });
    BACKFILL_CATS.forEach(function (c) {
      var st = S.catRank[c];
      if (!st || !st.ok || !st.items || !st.items.length) return;
      st.items.forEach(function (it) {
        if (it && (it.keyword || it.title)) push('category', it.keyword || it.title, it.press, it.url, c);
      });
    });
    return out;
  }
  /**
   * v2.0.9 – 병합 후 20건이 안 될 때 부족분(20 - K)만큼 보충 항목을 만든다.
   * 반환 항목은 기존 '전체' 행과 같은 모양(rank·keyword·badges·summary·press·url)이며
   * 클릭 시 기존 상세 모달을 그대로 연다.
   */
  function computeBackfillItems(merged, d) {
    merged = merged || [];
    var need = BACKFILL_LIMIT - merged.length;
    if (need <= 0) return [];
    var refs = backfillRefs(merged);
    var out = [];
    backfillCandidates(d).forEach(function (c) {
      if (out.length >= need) return;
      if (isBackfillDuplicate(c.title, c.url, refs)) return;
      refs.keywords.push(c.title);
      if (c.url) refs.urls[c.url] = true;
      out.push({
        keyword: c.title,
        rank: merged.length + out.length + 1,
        badges: ['뉴스'],
        press: c.press,
        url: c.url,
        summary: '',
        _backfill: true,
        _backfillSource: c.source,
        _backfillCat: c.cat
      });
    });
    return out;
  }
  /** 보충 후보가 아직 부족하면 사회 → 경제 순서로 캐시된 카테고리 랭킹을 자동 요청한다(최대 2개, 실패 시 조용히 중단). */
  function ensureBackfillRankings(merged, d) {
    if (!d || !merged) return;
    var have = merged.length + computeBackfillItems(merged, d).length;
    if (have >= BACKFILL_LIMIT) return;
    for (var i = 0; i < BACKFILL_CATS.length; i++) {
      var c = BACKFILL_CATS[i];
      if (merged.length + computeBackfillItems(merged, d).length >= BACKFILL_LIMIT) return;
      var st = S.catRank[c];
      if (st && st.ok && st.items && st.items.length) continue; // 이미 후보로 썼는데도 부족 → 다음 섹션
      if (st && st.loading) return;
      if (S.backfillTried[c]) continue;
      S.backfillTried[c] = true;
      ensureCategoryRanking(c, false);
      return; // 하나 요청 후 결과가 오면 다시 계산해 부족하면 다음 섹션으로
    }
  }
  function catCountsFor(items, key) {
    var counts = {};
    var map = S.cats[key] || {};
    (items || []).forEach(function (it) {
      if (!it || !it.keyword) return;
      var c = map[it.keyword];
      if (!c) return;
      counts[c] = (counts[c] || 0) + 1;
    });
    return counts;
  }
  /** 지금 필터 중인 카테고리가 이 목록에 1건도 없으면 '전체'로 되돌린다(탭·지역 전환·새로고침 대응). */
  function pruneCatFilter(items, key) {
    if (S.catFilter === '전체') return;
    // v2.0.8 – 국내 공식 8개 카테고리는 TOP 20에 0건이어도 카테고리별 랭킹 화면이 있으므로 유지한다.
    if (key === 'domestic' && isOfficialCat(S.catFilter)) return;
    var map = S.cats[key] || {};
    var exists = false;
    (items || []).forEach(function (it) {
      if (exists || !it || !it.keyword) return;
      if (map[it.keyword] === S.catFilter) exists = true;
    });
    if (!exists) S.catFilter = '전체';
  }
  /**
   * 국내/해외 탭 바로 아래 콤팩트 필터 바.
   * v2.0.8 – 국내에서는 공식 8개 카테고리(정치·스포츠·연예·사회·경제·IT·과학·국제·생활)를
   * 0건이어도 항상 노출해 카테고리별 TOP 20 화면에 들어갈 수 있게 한다. 해외는 기존처럼 1건 이상만.
   */
  function showCountForCat(domesticBar, official, n) {
    if (n <= 0) return false;
    if (domesticBar && official) return false;
    return true;
  }
  function renderCatBar(items, key) {
    var bar = $('cat-bar'), tabsEl = $('cat-tabs');
    if (!bar || !tabsEl) return;
    if (!items || !items.length) { bar.hidden = true; tabsEl.innerHTML = ''; return; }
    bar.hidden = false;
    var counts = catCountsFor(items, key);
    var h = '<button class="cat-tab' + (S.catFilter === '전체' ? ' selected' : '') + '" role="tab" aria-selected="' + (S.catFilter === '전체' ? 'true' : 'false') + '" data-cat="전체">' +
      '<span class="cat-tab-label">전체</span><span class="cat-tab-count">' + items.length + '</span></button>';
    var domesticBar = key === 'domestic';
    CATS.forEach(function (c) {
      var n = counts[c] || 0;
      var official = isOfficialCat(c);
      if (!domesticBar && n <= 0) return;
      if (domesticBar && !official && n <= 0) return;
      var sel = S.catFilter === c;
      // v2.0.8 – 국내 공식 8개 카테고리는 카테고리별 TOP 20 화면으로 들어가는 탭이므로
      // 통합 목록의 개수(0~n)를 붙이지 않고 이름만 보여 준다(오해 방지). 해외·기타는 기존처럼 개수 표시.
      var showCount = showCountForCat(domesticBar, official, n);
      h += '<button class="cat-tab' + (sel ? ' selected' : '') + '" role="tab" aria-selected="' + (sel ? 'true' : 'false') + '" data-cat="' + esc(c) + '">' +
        '<span class="cat-tab-label">' + esc(c) + '</span>' + (showCount ? '<span class="cat-tab-count">' + n + '</span>' : '') + '</button>';
    });
    tabsEl.innerHTML = h;
  }
  function selectCat(c) {
    if (!c) return;
    if (c === S.catFilter) {
      if (S.tab === 'domestic' && isOfficialCat(c) && S.catRank[c] && !S.catRank[c].loading && !S.catRank[c].ok) {
        ensureCategoryRanking(c, false);
      }
      return;
    }
    S.catFilter = c;
    rerenderCurrent();
    if (S.tab === 'domestic' && isOfficialCat(c)) ensureCategoryRanking(c, false);
  }
  function rerenderCurrent() {
    if (S.tab === 'overseas') renderOverseas();
    else renderDomestic();
  }

  /**
   * 아직 카테고리가 없는 항목만 모아 브릿지 classifyKeywords 로 한 번에 분류한다(최대 25개).
   * 목록이 뜬 직후 배지 없이 잠시 있다가 응답이 오면 조용히 교체한다(빈 규칙 임시값으로 깜빡이지 않음).
   * 결과는 S.cats[key] 에 키워드별로 병합되고, 실패한 키워드는 새로고침 전까지 재요청하지 않는다.
   */
  function ensureCategories(scope, geo) {
    var key = catsKey(scope, geo);
    var items = catItemsFor(scope, geo);
    // v2.0.9 – 국내 '전체'에 보충된 항목(뉴스 제목)도 카테고리 배지·필터 집계를 위해 함께 분류한다.
    if (scope === 'domestic' && S.domestic && S.domestic.items && S.domestic.items.length) {
      var mergedDom = computeMergedItems(S.domestic.items, 'domestic');
      var bfDom = computeBackfillItems(mergedDom, S.domestic);
      if (bfDom.length) items = items.concat(bfDom);
    }
    if (!items.length) return;
    if (!S.cats[key]) S.cats[key] = {};
    if (!S.groups[key]) S.groups[key] = {};
    var tried = S.catTried[key] || (S.catTried[key] = {});
    var need = [];
    var seen = {};
    items.forEach(function (it) {
      if (!it || !it.keyword) return;
      if (S.cats[key][it.keyword] || tried[it.keyword] || seen[it.keyword]) return;
      seen[it.keyword] = true;
      need.push(it);
    });
    if (!need.length) return;
    if (S.catLoading[key]) { S.catAgain[key] = true; return; }
    S.catLoading[key] = true;
    var batch = need.slice(0, 25);
    var payload = batch.map(function (it) {
      var titles = [];
      if (it.news && it.news.length) {
        it.news.forEach(function (n) {
          if (titles.length >= 3 || !n) return;
          // v2.0.7 – 원문 제목(문맥 번역용)과 한글 제목(분류용)을 함께 넘긴다.
          var raw = n.title || '';
          var ko = n.koTitle || '';
          var t = (raw && ko && raw !== ko) ? (raw + ' / ' + ko) : (raw || ko);
          if (t) titles.push(String(t));
        });
      }
      // v2.0.11 – 기사 제목 힌트(sampleTitle·snippet)도 함께 넘겨 shortTitle·카테고리 정확도를 높인다(추가 호출 0회).
      // v2.0.12 – 대표 기사(첫 뉴스)의 제목과 짧은 스니펫(앞 150자)을 그대로 문맥으로 넘긴다. 이미 받아 둔 뉴스라 추가 호출 0회.
      var sampleTitle = titles.length ? titles[0] : (it.title || it.headline || it.shortTitle || '');
      var sampleSnippet = '';
      if (it.news && it.news.length) {
        for (var ni = 0; ni < it.news.length; ni++) {
          var nn = it.news[ni];
          if (nn && nn.snippet && String(nn.snippet).trim()) { sampleSnippet = String(nn.snippet).trim(); break; }
        }
      }
      if (!sampleSnippet && it.summary) sampleSnippet = String(it.summary).trim();
      if (sampleSnippet.length > 150) sampleSnippet = sampleSnippet.substring(0, 150);
      return { id: 0, keyword: it.keyword, koTitle: it.koTitle || '', summary: it.summary || '', titles: titles,
        sampleTitle: sampleTitle, newsTitle: sampleTitle, sampleSnippet: sampleSnippet,
        snippet: sampleSnippet || it.summary || sampleTitle, lang: it.lang || '' };
    });
    payload.forEach(function (p, i) { p.id = i + 1; });
    batch.forEach(function (it) { tried[it.keyword] = true; });
    call('classifyKeywords', JSON.stringify(payload), scope === 'overseas' ? 'overseas' : 'domestic', scope === 'overseas' ? (geo || S.geo) : '')
      .then(function (res) {
        S.catLoading[key] = false;
        var cats = res && res.ok && res.categories ? res.categories : null;
        var grs = res && res.ok && res.groups ? res.groups : null;
        var kos = res && res.ok && res.koTitles ? res.koTitles : null;
        // v2.0.12 – 모호/단독 제목 정돈용 짧은 핵심 제목(shortTitle)을 국내·해외 목록 행에 반영한다.
        var sts = res && res.ok && res.shortTitles ? res.shortTitles : null;
        if (cats) {
          Object.keys(cats).forEach(function (kw) {
            var c = normalizeCat(cats[kw]);
            if (c) S.cats[key][kw] = c;
          });
        }
        if (grs) {
          Object.keys(grs).forEach(function (kw) {
            var g = grs[kw];
            if ((typeof g === 'string' || typeof g === 'number') && String(g).trim()) S.groups[key][kw] = String(g).trim();
          });
        }
        if (sts) {
          Object.keys(sts).forEach(function (kw) {
            if (typeof sts[kw] === 'string' && sts[kw].trim()) setTitleEntry(key, kw, 'shortTitle', sts[kw]);
          });
        }
        if (scope === 'overseas' && kos) applyOverseasKoTitles(geo, kos);
        if ((cats || grs || sts) && S.tab === scope && (scope !== 'overseas' || S.geo === (geo || S.geo))) rerenderCurrent();
        if (S.catAgain[key]) {
          S.catAgain[key] = false;
          ensureCategories(scope, geo);
        }
      }, function () { S.catLoading[key] = false; });
  }

  /** v2.0.7 – 해외 목록에 문맥 번역 제목(koTitles)을 반영하고, 열린 상세 제목도 맞춘다. */
  function applyOverseasKoTitles(geo, kos) {
    if (!kos) return;
    var g = geo || S.geo;
    var r = S.overseas[g];
    if (!r || !r.items) return;
    r.items.forEach(function (it) {
      if (!it || !it.keyword) return;
      var ko = kos[it.keyword];
      if (typeof ko === 'string' && ko.trim()) it.koTitle = ko.trim();
    });
    var st = S.detail;
    if (st && st.scope === 'overseas' && (st.country || S.geo) === g && st.keyword) {
      var ko2 = kos[st.keyword];
      if (typeof ko2 === 'string' && ko2.trim()) {
        if (st.item) st.item.koTitle = ko2.trim();
        if (st.detail) st.detail.koTitle = ko2.trim();
        renderDetailShell();
      }
    }
  }

  /**
   * v2.0.7 – 상세 AI 요약이 도착하면 카테고리가 '기타'이거나 비어 있는 항목을
   * 이제 확보된 요약 본문 + 기사 제목 맥락으로 다시 분류해 상세 헤더·뒤쪽 목록 배지·필터 카운트를 즉시 갱신한다.
   * v2.0.11 – 'AI 요약'이 도착하면 '기타'뿐 아니라 잘못 분류된 비-기타(예: 이재명 경제)도 재분류하고,
   *           요약의 실제 핵심 제목(headline)과 재분류 shortTitle 을 목록 행 제목에도 바로 반영한다.
   *           (요약당 1회 재분류는 네이티브 summary_reclass_v1 캐시가 보장한다.)
   */
  function maybeUpgradeCategoryFromDetail(state) {
    if (!state || !state.detail || !state.detail.ok) return;
    var scope = state.scope === 'overseas' ? 'overseas' : 'domestic';
    var geo = scope === 'overseas' ? (state.country || S.geo) : '';
    var key = catsKey(scope, geo);
    var kw = state.keyword;
    if (!kw) return;
    var d = state.detail;
    // v2.0.11 – 상세 AI 요약의 실제 핵심 제목(headline)을 목록 제목에도 즉시 반영한다.
    // v2.0.12 – 해외(미국·일본·영국) 상세도 같은 규칙으로 S.titles[key] 에 반영한다(key=US/JP/GB).
    var headChanged = false;
    if (d.headline) headChanged = setTitleEntry(key, kw, 'headline', d.headline);
    if (headChanged && S.tab === scope && (scope !== 'overseas' || S.geo === geo)) rerenderCurrent();
    var cur = catOf(scope, geo, kw);
    var aiSummary = d.summaryTag === 'AI 요약';
    if (!aiSummary && cur && cur !== '기타') return;
    if (state.catUpgrading) return;
    var summary = d.summaryPlain || d.summaryKo || '';
    if (summary.length > 900) summary = summary.substring(0, 900);
    var titles = [];
    var nsViewCat = computeNamesakeView(state, d);
    var nsLists = nsViewCat ? [nsViewCat.rssNews, nsViewCat.apiNews] : [d.rssNews || [], d.apiNews || []];
    nsLists.forEach(function (list) {
      list.forEach(function (n) {
        if (!n || titles.length >= 3) return;
        var raw = n.title || '';
        var ko = n.koTitle || '';
        var t = (raw && ko && raw !== ko) ? (raw + ' / ' + ko) : (raw || ko);
        if (t) titles.push(t);
      });
    });
    if (!summary && !titles.length) return;
    state.catUpgrading = true;
    var payload = [{
      id: 1,
      keyword: kw,
      koTitle: d.koTitle || (state.item && state.item.koTitle) || '',
      summary: summary,
      titles: titles,
      sampleTitle: titles[0] || '',
      snippet: summary || titles[0] || '',
      lang: d.lang || (state.item && state.item.lang) || '',
      force: true
    }];
    call('classifyKeywords', JSON.stringify(payload), scope, scope === 'overseas' ? geo : '')
      .then(function (res) {
        state.catUpgrading = false;
        if (!res || !res.ok) return;
        var newCat = res.categories ? normalizeCat(res.categories[kw]) : '';
        var changed = false;
        if (newCat && newCat !== '기타') {
          if (!S.cats[key]) S.cats[key] = {};
          if (S.cats[key][kw] !== newCat) { S.cats[key][kw] = newCat; changed = true; }
          if (S.catTried[key]) S.catTried[key][kw] = true;
        }
        // v2.0.12 – 재분류 응답의 shortTitle 도 국내·해외 목록 제목에 반영
        if (res.shortTitles && typeof res.shortTitles[kw] === 'string' && res.shortTitles[kw].trim()) {
          if (setTitleEntry(key, kw, 'shortTitle', res.shortTitles[kw])) changed = true;
        }
        if (scope === 'overseas' && res.koTitles && typeof res.koTitles[kw] === 'string' && res.koTitles[kw].trim()) {
          var ko = res.koTitles[kw].trim();
          var r = S.overseas[geo];
          if (r && r.items) r.items.forEach(function (it) { if (it && it.keyword === kw) it.koTitle = ko; });
          if (state.item) state.item.koTitle = ko;
          if (state.detail) state.detail.koTitle = ko;
          changed = true;
        }
        if (changed) {
          // 뒤쪽 목록 행 배지·필터 바 카운트 즉시 갱신
          if (S.tab === scope && (scope !== 'overseas' || S.geo === geo)) rerenderCurrent();
          // 열려 있는 상세 헤더 배지·제목 갱신
          if (S.detail && S.detail.id === state.id) renderDetail();
        }
      }, function () { state.catUpgrading = false; });
  }

  function renderSkeleton() {
    var h = '';
    for (var i = 0; i < 6; i++) h += '<div class="skeleton-row"></div>';
    return h;
  }

  // ---------------------------------------------------------------- v2.0.8 카테고리별 인기 이슈 TOP 20
  var CAT_RANK_TTL_MS = 8 * 60 * 1000;
  function ensureCategoryRanking(c, force) {
    if (!isOfficialCat(c)) return;
    var st = S.catRank[c];
    var now = Date.now();
    if (!force && st && st.loading) return;
    if (!force && st && st.ok && st.items && st.items.length && st.updatedAt && now - st.updatedAt <= CAT_RANK_TTL_MS) return;
    var prev = st ? Object.assign({}, st) : {};
    S.catRank[c] = Object.assign({}, prev, { loading: true });
    if (S.tab === 'domestic' && S.catFilter === c) renderDomestic();
    call('fetchCategoryRanking', c, force ? '1' : '0').then(function (res) {
      if (res && res.ok && res.items && res.items.length) {
        var items = res.items.slice(0, 20).map(function (it, i) {
          var title = it.keyword || it.title || '';
          return {
            rank: i + 1,
            keyword: title,
            title: title,
            press: it.press || '',
            url: it.url || '',
            badges: (it.badges && it.badges.length) ? it.badges : ['뉴스'],
            source: res.source || '',
            sourceLabel: res.sourceLabel || '네이버'
          };
        });
        S.catRank[c] = {
          loading: false, ok: true, items: items,
          updatedAt: res.updatedAt || Date.now(), fromCache: !!res.fromCache,
          source: res.source || '', sourceLabel: res.sourceLabel || '네이버', error: ''
        };
        if (!S.cats.domestic) S.cats.domestic = {};
        items.forEach(function (it) { if (it.keyword) S.cats.domestic[it.keyword] = c; });
      } else {
        var oldItems = prev && prev.items && prev.items.length ? prev.items : null;
        S.catRank[c] = Object.assign({}, prev, {
          loading: false, ok: !!(oldItems && oldItems.length),
          items: oldItems || [],
          error: (res && res.error) || '불러오지 못했어요'
        });
      }
      // v2.0.9 – 보충용으로 불러온 사회·경제 랭킹이 도착하면 '전체' 목록도 다시 그린다(부족하면 다음 섹션 요청).
      if (S.tab === 'domestic' && (S.catFilter === c || (S.catFilter === '전체' && BACKFILL_CATS.indexOf(c) >= 0))) renderDomestic();
    }, function () {
      var oldItems = prev && prev.items && prev.items.length ? prev.items : null;
      S.catRank[c] = Object.assign({}, prev, { loading: false, ok: !!(oldItems && oldItems.length), items: oldItems || [], error: '불러오지 못했어요' });
      if (S.tab === 'domestic' && (S.catFilter === c || (S.catFilter === '전체' && BACKFILL_CATS.indexOf(c) >= 0))) renderDomestic();
    });
  }

  function renderCategoryRanking(c, mergedDomestic) {
    var d = S.domestic;
    var st = S.catRank[c] || {};
    var items = st.items || [];
    var rowsEl = $('rows'), naverSec = $('naver-section'), emptyEl = $('empty'), statusEl = $('status-line');
    naverSec.hidden = true;
    emptyEl.hidden = true;
    if (items.length) {
      $('section-title').textContent = c + ' · 인기 이슈 TOP ' + Math.min(20, items.length);
      $('section-right').textContent = (st.updatedAt ? '기준 ' + hhmm(st.updatedAt) + ' · ' : '') + (st.sourceLabel || '네이버');
      if (st.error) {
        statusEl.hidden = false;
        statusEl.textContent = '새로고침 실패 – 이전 인기 이슈를 보여 주고 있어요.';
      } else {
        statusEl.hidden = true;
      }
      var h = '';
      items.forEach(function (it, i) {
        h += '<button class="row-card cat-rank" data-kind="catrank" data-cat="' + esc(c) + '" data-idx="' + i + '">' +
          '<span class="rank' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</span>' +
          '<span class="row-mid">' +
          '<span class="kw-line"><span class="kw">' + esc(cleanDisplayTitle(it.keyword)) + '</span>' + catBadgeHtml(c) + '</span>' +
          (it.press ? '<span class="kw-summary">' + esc(it.press) + '</span>' : '') +
          badgeHtml(it.badges && it.badges.length ? it.badges : ['뉴스']) +
          '</span>' +
          '<span class="chev">›</span>' +
          '</button>';
      });
      rowsEl.innerHTML = h;
      updateHeader();
      return;
    }
    if (st.loading) {
      $('section-title').textContent = c + ' · 인기 이슈 TOP 20';
      $('section-right').textContent = '불러오는 중…';
      rowsEl.innerHTML = renderSkeleton();
      statusEl.hidden = true;
      updateHeader();
      return;
    }
    // 실패 시: 통합 TOP 20 중 이 카테고리 항목만이라도 보여 준다(투명하게 라벨링).
    var local = [];
    (mergedDomestic || computeMergedItems(d && d.items ? d.items : [], 'domestic')).forEach(function (it) {
      if (catOf('domestic', '', it.keyword) === c) local.push(it);
    });
    if (local.length) {
      $('section-title').textContent = c + ' · 실시간 이슈';
      $('section-right').textContent = '통합 목록에서 표시';
      statusEl.hidden = false;
      statusEl.textContent = '네이버 ' + c + ' 인기 이슈를 불러오지 못해 실시간 통합 목록에서 골라 보여 드려요.';
      var lh = '';
      local.forEach(function (it) {
        var idx = it._origIdx != null ? it._origIdx : 0;
        lh += '<button class="row-card" data-kind="domestic" data-idx="' + idx + '">' +
          '<span class="rank' + (it.rank <= 3 ? ' top' : '') + '">' + esc(it.rank) + '</span>' +
          '<span class="row-mid">' + kwLineHtml('domestic', it.keyword, c) +
          (it.summary ? '<span class="kw-summary">' + esc(it.summary) + '</span>' : '') + badgeHtml(it.badges) + '</span>' +
          (it.rising ? '<span class="rising">↑</span>' : '') + '<span class="chev">›</span></button>';
      });
      rowsEl.innerHTML = lh;
    } else {
      $('section-title').textContent = c + ' · 인기 이슈 TOP 20';
      $('section-right').textContent = '';
      rowsEl.innerHTML = '';
      emptyEl.hidden = false;
      emptyEl.textContent = (st.error || '불러오지 못했어요') + '\n↻ 버튼으로 다시 시도해 주세요.';
      statusEl.hidden = true;
    }
    updateHeader();
  }

  function renderDomestic() {
    var d = S.domestic;
    var rowsEl = $('rows'), naverSec = $('naver-section'), emptyEl = $('empty'), statusEl = $('status-line');
    if (!d || !d.items || !d.items.length) {
      S.backfillDomestic = [];
      $('section-title').textContent = '실시간 통합 TOP 20';
      $('section-right').textContent = d && d.updatedAt ? '기준 ' + hhmm(d.updatedAt) : '';
      rowsEl.innerHTML = S.loadingDomestic ? renderSkeleton() : '';
      renderCatBar([], 'domestic');
      naverSec.hidden = true;
      statusEl.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = S.loadingDomestic ? '실시간 검색어를 불러오는 중…' : '불러오지 못했어요.\n↻ 버튼으로 다시 시도해 주세요.';
      updateHeader();
      return;
    }
    emptyEl.hidden = true;
    var key = 'domestic';
    var merged = computeMergedItems(d.items, key);
    // v2.0.9 – 병합 후 20건 미만이면 부족분을 보충한다(네이버 많이 본 뉴스 → 사회·경제 인기 이슈).
    var backfill = computeBackfillItems(merged, d);
    S.backfillDomestic = backfill;
    var allRows = merged.concat(backfill);
    pruneCatFilter(allRows, key);
    renderCatBar(allRows, key);
    // v2.0.8 – 공식 카테고리 탭이면 카테고리별 인기 이슈 TOP 20 화면을 보여 준다.
    if (isOfficialCat(S.catFilter)) {
      renderCategoryRanking(S.catFilter, merged);
      // 최초 1회만 자동 요청한다(실패 후 렌더마다 무한 재요청하지 않음 — 재시도는 ↻ 버튼/탭 재클릭).
      if (!S.catRank[S.catFilter]) ensureCategoryRanking(S.catFilter, false);
      ensureCategories('domestic');
      return;
    }
    var topCount = allRows.length ? Math.min(20, allRows.length) : 0;
    $('section-title').textContent = '실시간 통합 TOP ' + topCount;
    $('section-right').textContent = d && d.updatedAt ? '기준 ' + hhmm(d.updatedAt) : '';
    var errKeys = d.errors ? Object.keys(d.errors) : [];
    if (errKeys.length) {
      statusEl.hidden = false;
      statusEl.textContent = '일부 소스가 잠시 응답하지 않아요 (' + errKeys.join(', ') + ') · 나머지 소스로 계속 보여 드려요';
    } else {
      statusEl.hidden = true;
    }
    var h = '';
    allRows.forEach(function (it, rowIdx) {
      var cat = catOf('domestic', '', it.keyword);
      // '기타' 필터는 통합 목록에서 해당 항목만 보여 준다(공식 8개 카테고리는 위 카테고리 랭킹 화면).
      if (S.catFilter !== '전체' && cat !== S.catFilter) return;
      if (it._backfill) {
        var bIdx = rowIdx - merged.length;
        var bLabel = it._backfillSource === 'category' ? ('네이버 ' + (it._backfillCat || '') + ' 인기 이슈') : '네이버 많이 본 뉴스';
        h += '<button class="row-card backfill" data-kind="backfill" data-idx="' + bIdx + '" data-backfill="' + esc(it._backfillSource || 'naver') + '" data-backfill-label="' + esc(bLabel) + '">' +
          '<span class="rank' + (it.rank <= 3 ? ' top' : '') + '">' + esc(it.rank) + '</span>' +
          '<span class="row-mid">' +
          kwLineHtml('domestic', it.keyword, cat) +
          (it.press ? '<span class="kw-summary">' + esc(it.press) + '</span>' : '') +
          badgeHtml(it.badges) +
          '</span>' +
          '<span class="chev">›</span>' +
          '</button>';
        return;
      }
      var idx = it._origIdx != null ? it._origIdx : 0;
      h += '<button class="row-card" data-kind="domestic" data-idx="' + idx + '">' +
        '<span class="rank' + (it.rank <= 3 ? ' top' : '') + '">' + esc(it.rank) + '</span>' +
        '<span class="row-mid">' +
        kwLineHtml('domestic', it.keyword, cat) +
        (it.summary ? '<span class="kw-summary">' + esc(it.summary) + '</span>' : '') +
        badgeHtml(it.badges) +
        '</span>' +
        (it.rising ? '<span class="rising">↑</span>' : '') +
        '<span class="chev">›</span>' +
        '</button>';
    });
    rowsEl.innerHTML = h;

    // v2.0.6 – 네이버 많이 본 뉴스는 '전체' 필터일 때만 보여 준다(카테고리 필터 중에는 숨김).
    if (S.catFilter === '전체' && d.naverTop && d.naverTop.length) {
      naverSec.hidden = false;
      $('naver-title').textContent = '네이버 많이 본 뉴스 TOP ' + d.naverTop.length;
      var nh = '';
      d.naverTop.forEach(function (a, i) {
        // web-2.0.4 – 언론사별 랭킹(각 언론사 1위가 모두 '1')을 그대로 쓰면 순위가 1,1,1… 로 중복돼
        // 이 목록의 표시 순서 1..N 을 쓴다.
        nh += '<button class="news-card" data-kind="naver" data-idx="' + i + '">' +
          '<span class="rank">' + (i + 1) + '</span>' +
          '<span class="row-mid"><span class="title">' + esc(a.title) + '</span>' +
          '<span class="press" style="display:block">' + esc(a.press) + '</span></span>' +
          '<span class="chev">›</span></button>';
      });
      $('naver-rows').innerHTML = nh;
    } else {
      naverSec.hidden = true;
    }
    updateHeader();
    ensureBackfillRankings(merged, d);
    ensureCategories('domestic');
  }

  function overseasKeywordText(it) {
    if (S.showOriginal) return it.keyword;
    if (it.koTitle) return it.koTitle;
    return it.keyword;
  }
  function overseasNewsTitle(n) {
    if (S.showOriginal) return n.title;
    if (n.koTitle) return n.koTitle;
    return n.title;
  }
  function renderOverseasIfCurrent() {
    if (S.tab === 'overseas') renderOverseas();
  }
  function renderOverseas() {
    var g = S.geo;
    var label = GEO_LABELS[g] || g;
    var r = S.overseas[g];
    var key = catsKey('overseas', g);
    if (!S.cats[key]) S.cats[key] = {};
    $('section-title').textContent = 'Google Trends · ' + label;
    $('section-right').textContent = r && r.updatedAt ? '기준 ' + hhmm(r.updatedAt) : '예상 검색량 기준';
    var rowsEl = $('rows'), emptyEl = $('empty'), statusEl = $('status-line');
    $('naver-section').hidden = true;
    var usable = r && r.items && r.items.length;
    if (!usable) {
      rowsEl.innerHTML = S.loadingOverseas ? renderSkeleton() : '';
      renderCatBar([], key);
      emptyEl.hidden = false;
      if (S.loadingOverseas) emptyEl.textContent = label + ' 실시간 검색어를 불러오는 중…';
      else if (r && r.error) emptyEl.textContent = '불러오지 못했어요.\n' + r.error + '\n↻ 버튼으로 다시 시도해 주세요.';
      else emptyEl.textContent = '불러오지 못했어요.\n↻ 버튼으로 다시 시도해 주세요.';
      statusEl.hidden = true;
      updateHeader();
      return;
    }
    emptyEl.hidden = true;
    pruneCatFilter(r.items, key);
    renderCatBar(r.items, key);
    if (r.error) {
      statusEl.hidden = false;
      statusEl.textContent = '새로고침 실패 – 이전 데이터를 보여 주고 있어요.';
    } else {
      statusEl.hidden = true;
    }
    var h = '';
    r.items.forEach(function (it, i) {
      var cat = catOf('overseas', g, it.keyword);
      if (S.catFilter !== '전체' && cat !== S.catFilter) return;
      var firstNews = it.news && it.news.length ? it.news[0] : null;
      // v2.0.12 – 해외 목록도 핵심 제목(headline > shortTitle > koTitle)을 메인으로, 원래 번역 제목은 보조 표기.
      // 원문 보기 중에는 원문 키워드를 그대로 보여 주고 핵심 제목 보정은 쓰지 않는다.
      var baseTitle = overseasKeywordText(it);
      h += '<button class="row-card overseas" data-kind="overseas" data-idx="' + i + '">' +
        '<span class="ov-top">' +
        '<span class="rank' + (it.rank <= 3 ? ' top' : '') + '">' + esc(it.rank) + '</span>' +
        '<span class="ov-mid">' + kwLineHtml(S.showOriginal ? '' : key, it.keyword, cat, baseTitle) + '</span>' +
        (it.traffic ? '<span class="traffic">' + esc(it.traffic) + '회</span>' : '') +
        '</span>';
      if (firstNews) {
        h += '<div class="ov-news">' + esc(overseasNewsTitle(firstNews)) + '</div>';
        var src = (firstNews.source || '').trim();
        if (src) h += '<div class="ov-src">' + esc(src + (it.news.length > 1 ? '  ·  관련 뉴스 ' + it.news.length + '건' : '')) + '</div>';
      }
      h += '</button>';
    });
    rowsEl.innerHTML = h;
    updateHeader();
    ensureCategories('overseas', g);
  }

  /** 번역(koTitle)이 비어 있는 해외 항목이 있으면 브릿지 번역으로 채워 다시 그린다(최대 5개). */
  var translatingOverseas = false;
  function ensureOverseasTranslations(geo) {
    if (translatingOverseas) return;
    var r = S.overseas[geo];
    if (!r || !r.items || !r.items.length) return;
    var need = [];
    r.items.forEach(function (it) {
      if (!it.keyword || /[가-힣]/.test(it.keyword)) return;
      if (!it.koTitle) need.push(it);
    });
    if (!need.length) return;
    translatingOverseas = true;
    var hint = geo === 'JP' ? 'ja' : 'en';
    var slice = need.slice(0, 5);
    var chain = Promise.resolve();
    slice.forEach(function (it) {
      chain = chain.then(function () {
        return call('translateKeyword', it.keyword, hint, 'ko').then(function (res) {
          if (res && res.ok && res.text) it.koTitle = res.text;
        });
      });
    });
    chain.then(function () {
      translatingOverseas = false;
      if (S.tab === 'overseas' && S.geo === geo) { renderOverseas(); updateHeader(); }
    }, function () { translatingOverseas = false; });
  }

  // ---------------------------------------------------------------- rows click
  function onRowsClick(ev) {
    var el = ev.target.closest('[data-kind]');
    if (!el) return;
    var kind = el.getAttribute('data-kind');
    var idx = parseInt(el.getAttribute('data-idx'), 10);
    if (kind === 'domestic') {
      var d = S.domestic && S.domestic.items ? S.domestic.items[idx] : null;
      if (d) openDetail(d.keyword, d, { scope: 'domestic', contextLabel: '' });
    } else if (kind === 'overseas') {
      var r = S.overseas[S.geo];
      var it = r && r.items ? r.items[idx] : null;
      if (it) openDetail(it.keyword, it, { scope: 'overseas', country: S.geo, contextLabel: (GEO_LABELS[S.geo] || S.geo) + ' · Google Trends' });
    } else if (kind === 'naver') {
      var a = S.domestic && S.domestic.naverTop ? S.domestic.naverTop[idx] : null;
      if (a) openDetail(a.title, { keyword: a.title, badges: ['뉴스'], url: a.url }, {
        scope: 'domestic', sourceUrl: a.url,
        extra: { badges: ['뉴스'], press: a.press },
        contextLabel: a.press + ' · 네이버 많이 본 뉴스'
      });
    } else if (kind === 'backfill') {
      // v2.0.9 – 국내 '전체' 부족분 보충 행: 기존 상세 모달(핵심 요약·상세 내용 분석·기사 보기)을 그대로 연다.
      var bf = S.backfillDomestic && S.backfillDomestic[idx];
      if (bf) {
        var bfLabel = bf._backfillSource === 'category'
          ? ((bf.press ? bf.press + ' · ' : '') + '네이버 ' + (bf._backfillCat || '') + ' 인기 이슈')
          : ((bf.press ? bf.press + ' · ' : '') + '네이버 많이 본 뉴스');
        openDetail(bf.keyword, { keyword: bf.keyword, badges: bf.badges || ['뉴스'], url: bf.url, summary: '' }, {
          scope: 'domestic', sourceUrl: bf.url,
          extra: { badges: bf.badges || ['뉴스'], press: bf.press || '' },
          contextLabel: bfLabel
        });
      }
    } else if (kind === 'catrank') {
      // v2.0.8 – 카테고리별 인기 이슈 TOP 20 행: 기존 상세 모달(요약·사진·AI 분석·기사 보기)을 그대로 연다.
      var cc = el.getAttribute('data-cat') || '';
      var st = S.catRank[cc];
      var ci = st && st.items ? st.items[idx] : null;
      if (ci) {
        var label = (ci.press ? ci.press + ' · ' : '') + '네이버 ' + cc + ' 인기 이슈';
        openDetail(ci.keyword, { keyword: ci.keyword, badges: ci.badges || ['뉴스'], url: ci.url, summary: '' }, {
          scope: 'domestic', sourceUrl: ci.url,
          extra: { badges: ci.badges || ['뉴스'], press: ci.press || '' },
          contextLabel: label
        });
      }
    }
  }

  // ---------------------------------------------------------------- sheets
  function openSheet(type) {
    S.sheetOpen = type;
    $('scrim').hidden = false;
    requestAnimationFrame(function () { $('scrim').classList.add('show'); });
    var sheet = $(type === 'detail' ? 'detail-sheet' : 'settings-sheet');
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (!S.sheetHistory) {
      S.sheetHistory = true;
      try { history.pushState({ silgumSheet: type }, ''); } catch (e) { S.sheetHistory = false; }
    }
  }
  function closeSheetVisual() {
    S.sheetOpen = null;
    S.settingsOpen = false;
    var scrim = $('scrim');
    scrim.classList.remove('show');
    setTimeout(function () { if (!S.sheetOpen) scrim.hidden = true; }, 190);
    ['detail-sheet', 'settings-sheet'].forEach(function (id) {
      var s = $(id);
      s.classList.remove('open');
      s.setAttribute('aria-hidden', 'true');
    });
    document.body.style.overflow = '';
    if (S.detail) { S.detail = null; }
  }
  function closeSheet() {
    if (S.sheetHistory) {
      // popstate 에서 실제로 닫힌다
      history.back();
    } else {
      closeSheetVisual();
    }
  }
  window.addEventListener('popstate', function () {
    S.sheetHistory = false;
    closeSheetVisual();
  });

  // ---------------------------------------------------------------- detail sheet
  function openDetail(keyword, item, opts) {
    opts = opts || {};
    var state = {
      id: ++S.detailSeq,
      keyword: keyword,
      scope: opts.scope || 'domestic',
      country: opts.country || '',
      contextLabel: opts.contextLabel || '',
      item: item || { keyword: keyword },
      showOriginal: false,
      detail: null,
      photo: null,
      error: '',
      extra: null,
      // v2.0.5 – 상세 내용 분석 상태(키워드가 바뀌면 openDetail 이 새 상태를 만든다)
      deep: { status: 'idle', data: null, error: '', open: false }
    };
    S.detail = state;
    renderDetailShell();
    openSheet('detail');
    var extra = Object.assign({}, opts.extra || {});
    if (!extra.koTitle && item && item.koTitle) extra.koTitle = item.koTitle;
    if (!extra.lang && item && item.lang) extra.lang = item.lang;
    if (!extra.contextLabel && state.contextLabel) extra.contextLabel = state.contextLabel;
    // 네이티브 캐시에서 항목을 찾지 못한 경우(딥링크·뉴스 행 등)를 대비해 화면에 있는 요약 정보도 함께 넘긴다.
    if (!extra.badges && item && item.badges) extra.badges = item.badges;
    if (item && item.summary && extra.summary == null) extra.summary = item.summary;
    if (item && item.traffic && extra.traffic == null) extra.traffic = item.traffic;
    // v2.0.12 – 이미 받아 둔 핵심 제목(headline/shortTitle)을 상세의 동음이의어 문맥으로 함께 넘긴다.
    var teDetail = titleEntryFor(catsKey(state.scope, state.country || S.geo), keyword);
    if (teDetail) {
      if (!extra.headline && teDetail.headline) extra.headline = teDetail.headline;
      if (!extra.shortTitle && teDetail.shortTitle) extra.shortTitle = teDetail.shortTitle;
    }
    state.extra = extra;
    var photoCb = function (photo) {
      if (!S.detail || S.detail.id !== state.id) return;
      state.photo = photo;
      renderDetailPhoto();
    };
    request('getKeywordDetail', [keyword, state.scope, state.country, opts.sourceUrl || (item && item.url) || '', JSON.stringify(extra)], { photo: photoCb })
      .then(function (res) {
        if (!S.detail || S.detail.id !== state.id) return;
        if (!res || !res.ok) {
          state.error = (res && res.error) || '상세 정보를 불러오지 못했어요.';
          renderDetailShell();
          return;
        }
        state.detail = res;
        renderDetail();
        maybeUpgradeCategoryFromDetail(state);
      });
  }

  function detailSummaryText() {
    var st = S.detail;
    if (!st || !st.detail) return '';
    if (st.showOriginal) return st.detail.summaryOrig || st.detail.summaryKo || '';
    return st.detail.summaryKo || '';
  }

  function renderDetailShell() {
    var st = S.detail;
    if (!st) return;
    var d = st.detail;
    var overseas = st.scope === 'overseas';
    var title = overseas ? ((st.item && st.item.koTitle) || (d && d.koTitle) || st.keyword) : (st.keyword || '');
    if (d && overseas) title = st.showOriginal ? st.keyword : (d.koTitle || st.keyword);
    if (overseas && !d && st.item && st.item.koTitle && !st.showOriginal) title = st.item.koTitle;
    // v2.0.10 – 모호한 키워드를 Gemini의 실제 핵심 제목(headline)으로 보완하고 원래 키워드는 보조로 표기한다.
    var dHeadline = (d && !(overseas && st.showOriginal)) ? meaningfulHeadline(d.headline, title) : '';
    // v2.0.11 – 요약 headline 이 비어 있으면 배치 분류 shortTitle 로 보완한다.
    // v2.0.12 – 해외 상세도 S.titles[geo] 를 같은 규칙으로 본다(원문 보기 중에는 보정하지 않음).
    if (!dHeadline && d && !(overseas && st.showOriginal)) {
      var dTe = titleEntryFor(catsKey(st.scope, st.country), st.keyword);
      if (dTe) dHeadline = meaningfulHeadline(dTe.shortTitle, title);
    }
    var h = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="키워드 상세">' +
      '<div class="sheet-handle"></div>' +
      '<div class="detail-top">' +
      '<div class="detail-main">' +
      '<div class="detail-head">' +
      '<div class="detail-title-col">' +
      (dHeadline
        ? '<div class="headline-label" id="detail-headline-label">실제 핵심 제목</div>' +
          '<div class="detail-title" id="detail-title">' + esc(dHeadline) + '</div>' +
          '<div class="detail-orig-keyword" id="detail-orig-keyword">원래 키워드 · ' + esc(cleanDisplayTitle(title)) + '</div>'
        : '<div class="detail-title" id="detail-title">' + esc(cleanDisplayTitle(title)) + '</div>') +
      '</div>' +
      (overseas ? '<button class="pill-toggle" id="detail-orig-toggle">' + (st.showOriginal ? '번역 보기' : '원문 보기') + '</button>' : '') +
      '</div>';
    var trendHtml = '';
    if (d) {
      var it = d.item || {};
      // v2.0.6 – 상세 헤더의 소스 배지 줄에도 해당 카테고리를 함께 보여 준다(목록 배지와 일관).
      var dScope = st.scope === 'overseas' ? 'overseas' : 'domestic';
      var dCat = catOf(dScope, d.country || S.geo, d.keyword || st.keyword);
      var meta = '<div class="meta-row">';
      if (dCat) meta += catBadgeHtml(dCat);
      (it.badges || []).forEach(function (b) { meta += '<span class="badge ' + badgeClass(b) + '">' + esc(b) + '</span>'; });
      if (d.contextLabel) meta += '<span>' + esc(d.contextLabel) + '</span>';
      if (it.traffic) meta += '<span class="traffic">예상 검색량 ' + esc(it.traffic) + '</span>';
      meta += '</div>';
      h += meta;
      if (it.naverTrendApplied) {
        var c = it.naverTrendChange;
        var changeText = c > 0.05 ? '전일 대비 ▲ ' + fmt1(c) + '%' : (c < -0.05 ? '전일 대비 ▼ ' + fmt1(Math.abs(c)) + '%' : '전일 대비 변동 없음');
        trendHtml = '<div class="trend-box"><div class="trend-head">네이버 검색어 트렌드 · 최근 7일</div>' +
          '<div class="trend-body">관심도 지수 ' + fmt1(it.naverTrend) + ' (기준 100) · ' + changeText + '</div></div>';
      }
    }
    // v2.0.14 – 우측 상단(X 아래) `공유`(기본 공유 창 · 대상 선택) + `링크 복사`(순수 #s=... URL) 한 줄 배치. 국내·해외 상세 공통.
    h += '</div>' +
      '<div class="detail-side">' +
      '<button class="close-btn" id="detail-close" aria-label="닫기">✕</button>' +
      '<div class="detail-side-btns">' +
      '<button class="share-btn" id="detail-share" type="button" aria-label="공유하기" title="공유할 앱 선택">' + SHARE_ICON_SVG + '<span>공유</span></button>' +
      '<button class="share-btn copy-link-btn" id="detail-copy-link" type="button" aria-label="링크 복사" title="공유 링크만 복사">' + COPY_ICON_SVG + '<span>링크 복사</span></button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      trendHtml;
    h += '<div class="sheet-scroll" id="detail-scroll">';
    if (st.error) {
      h += '<div class="empty">' + esc(st.error) + '</div>';
    } else if (!d) {
      var loadingText = overseas ? '요약·번역을 준비하는 중…' : '요약을 준비하는 중…';
      h += '<div class="summary-card"><div class="summary-head"><span class="summary-icon">✨</span><span class="summary-title">핵심 요약</span></div>' +
        '<div class="summary-body"><div style="font-size:15px;color:var(--text-sub)">' + esc(loadingText) + '</div>' +
        '<div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div></div>';
    } else {
      h += buildDetailContentHtml();
    }
    h += '</div>';
    if (d) h += buildDetailActionsHtml();
    h += '</div>';
    $('detail-sheet').innerHTML = h;
  }

  function fmt1(v) {
    var n = Number(v || 0);
    return Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
  }

  function buildDetailContentHtml() {
    var st = S.detail;
    var d = st.detail;
    var it = d.item || {};
    var orig = st.showOriginal;
    var h = '';
    // v2.0.16 – 동명이인(다른 직함·지역) 기사·사진을 웹에서도 한 번 더 거른다.
    var nsView = computeNamesakeView(st, d);
    st._nsView = nsView;
    var apiList = nsView ? nsView.apiNews : (d.apiNews || []);
    var rssList = nsView ? nsView.rssNews : (d.rssNews || []);

    // ✨ 핵심 요약 (네이티브가 내려준 텍스트를 화면에 그리기 직전에 품질 후처리)
    var sumRaw = orig ? (d.summaryOrig || d.summaryKo || '') : (d.summaryKo || '');
    // 해외 항목은 원문 키워드(st.keyword)와 한글 제목(koTitle)을 함께 넘겨 "안야 테일러 조이" 같은
    // 번역 인명 토큰도 키워드로 인식하게 한다(중복 사실 판정에서 인명만 겹친 줄을 중복으로 보지 않기 위함).
    var sumOrigKeyword = st.keyword || d.keyword || it.keyword || '';
    var sumKeyword = [sumOrigKeyword, d.koTitle || ''].join(' ').trim();
    var sumText = sumProcessSummary(sumRaw, sumKeyword);
    sumText = namesakeTextFor(st, d, sumText);
    if (!orig && sumText) sumText = sumLocalizeNames(sumText, sumOrigKeyword, d.koTitle || '');
    var tag = d.summaryTag || (sumText ? '뉴스 정리' : '');
    h += '<div class="summary-card">' +
      '<div class="summary-head"><span class="summary-icon">✨</span><span class="summary-title">핵심 요약</span>' +
      (tag ? '<span class="summary-tag">' + esc(tag) + '</span>' : '') + '</div>' +
      '<div class="summary-body">' + renderSummaryHtml(sumText) + '</div>' +
      (d.summaryNote ? '<div class="summary-note">' + esc(d.summaryNote) + '</div>' : '') +
      '<div class="summary-div"></div><div class="copy-row">' +
      (sumText ? '<button class="copy-btn" id="btn-copy-summary">⧉  요약 내용 복사</button>' : '') +
      '<button class="copy-btn accent" id="btn-deep-analysis"' + (st.deep && st.deep.status === 'loading' ? ' disabled' : '') + '>' +
      (st.deep && st.deep.status === 'loading' ? '분석 중…' : '📊 상세 내용 분석') + '</button>' +
      '</div>' +
      '</div>';

    // v2.0.5 – 📊 상세 내용 분석 카드 (핵심 요약 바로 아래)
    h += buildDeepCardHtml();

    // 관련 사진 카드 (요약 바로 아래)
    h += '<div id="detail-photo-slot"></div>';

    // 왜 이슈?
    var why = orig ? (it.summary || '') : (d.whyKo || it.summary || '');
    if (why) {
      h += '<div class="why-box"><div class="why-head">왜 이슈?</div><div class="why-body">' + esc(why) + '</div></div>';
    }

    // 네이버 최신 뉴스 (API, 국내 + 키 있을 때만)
    if (d.hasNaverApi && apiList.length) {
      h += '<div class="news-section-head"><span class="label">네이버 최신 뉴스</span><span class="src">네이버 API HUB</span></div>' +
        '<div class="news-list">' + apiList.map(function (n) { return newsRowHtml(n, false); }).join('') + '</div>';
    }

    // 관련 뉴스 (RSS / 많이 본 뉴스)
    if (rssList.length) {
      h += '<div class="news-section-head"><span class="label">관련 뉴스 ' + (rssList.length) + '</span><span class="src">' + esc(d.contextLabel || '') + '</span></div>' +
        '<div class="news-list">' + rssList.map(function (n) { return newsRowHtml(n, orig); }).join('') + '</div>';
    } else if (!(d.hasNaverApi && apiList.length)) {
      h += '<div class="empty" style="padding:26px 8px 10px">관련 기사가 아직 없어요. 아래 검색 버튼으로 바로 찾아볼 수 있어요.</div>';
    }
    return h;
  }

  // ---------------------------------------------------------------- v2.0.5 – 상세 내용 분석 (심층 분석)
  function deepToPlain(marked) {
    if (!marked) return '';
    return String(marked)
      .replace(/^\s*#{1,4}\s*/gm, '')
      .replace(/\*\*/g, '')
      .replace(/^\s*[•\-*]\s+/gm, '• ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // 상세 분석 마크다운(## 섹션 → 좌측 컬러 바 소제목, • 불릿, 문단, **볼드**)
  function renderDeepHtml(marked) {
    if (!marked || !String(marked).trim()) return '<div class="deep-empty">상세 분석 내용이 아직 없어요.</div>';
    var lines = String(marked).split('\n');
    var out = '';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (line.charAt(0) === '#') {
        var label = line.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
        if (label) out += '<div class="deep-sec"><span class="deep-bar"></span><span>' + esc(label) + '</span></div>';
      } else if (/^[•\-·*]\s/.test(line)) {
        var body = line.replace(/^[•\-·*]\s*/, '').trim();
        if (body) out += '<div class="deep-bullet"><span class="deep-dot">•</span><span>' + boldHtml(body) + '</span></div>';
      } else {
        out += '<p class="deep-para">' + boldHtml(line) + '</p>';
      }
    }
    return out || '<div class="deep-empty">상세 분석 내용이 아직 없어요.</div>';
  }

  function buildDeepCardHtml() {
    var st = S.detail;
    if (!st || !st.deep) return '';
    var deep = st.deep;
    if (deep.status === 'idle') return '';
    var h = '<div class="deep-card" id="deep-card">';
    h += '<div class="deep-head"><span class="deep-icon">📊</span><span class="deep-title">상세 내용 분석</span>';
    if (deep.status === 'done' && deep.data) {
      h += '<span class="deep-tag" id="deep-tag">' + esc(deep.data.tag || 'AI 상세 분석') + '</span>';
    }
    h += '</div>';
    if (deep.status === 'loading') {
      h += '<div class="deep-loading" id="deep-loading">여러 기사를 취합해 상세 분석 중…</div>' +
        '<div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div>' +
        '</div>';
      return h;
    }
    if (deep.status === 'error') {
      h += '<div class="deep-note err" id="deep-note">' + esc(deep.error || '상세 내용을 분석하지 못했어요.') + '</div>' +
        '</div>';
      return h;
    }
    if (!deep.open) return '';
    var data = deep.data || {};
    h += '<div class="deep-body" id="deep-body">' + renderDeepHtml(data.text || '') + '</div>';
    if (data.note) h += '<div class="deep-note" id="deep-note">' + esc(data.note) + '</div>';
    var srcs = data.sources || [];
    if (srcs.length) {
      h += '<div class="deep-sources" id="deep-sources"><div class="deep-sources-head">참고 기사 ' + srcs.length + '건</div>';
      srcs.forEach(function (s) {
        var meta = [s.source || '', s.pubDate || ''].filter(function (x) { return !!String(x).trim(); }).join(' · ');
        h += '<button class="deep-source" data-url="' + esc(s.url || '') + '">' +
          '<span class="deep-source-mid"><span class="deep-source-title">' + esc(s.title || '') + '</span>' +
          (meta ? '<span class="deep-source-meta">' + esc(meta) + '</span>' : '') + '</span>' +
          '<span class="chev">›</span></button>';
      });
      h += '</div>';
    }
    h += '<div class="summary-div"></div><div class="copy-row">' +
      '<button class="copy-btn" id="btn-copy-deep">⧉  상세 분석 복사</button>' +
      '<button class="copy-btn plain" id="btn-collapse-deep">접기</button>' +
      '</div></div>';
    return h;
  }

  function toggleDeepAnalysis() {
    var st = S.detail;
    if (!st || !st.detail || !st.deep) return;
    if (st.deep.status === 'loading') return;
    if (st.deep.status === 'done' && st.deep.data) {
      // 이미 불러온 상태면 재호출 없이 펼치기/접기 토글만 한다.
      st.deep.open = !st.deep.open;
      renderDetail();
      if (st.deep.open) scrollDeepIntoView();
      return;
    }
    st.deep.status = 'loading';
    st.deep.error = '';
    st.deep.open = true;
    renderDetail();
    var stateId = st.id;
    var articleUrl = (st.detail && st.detail.articleUrl) || (st.item && st.item.url) || '';
    call('fetchDeepAnalysis', st.keyword, st.scope, st.country, articleUrl, JSON.stringify(st.extra || {}))
      .then(function (res) {
        if (!S.detail || S.detail.id !== stateId) return;
        var cur = S.detail;
        if (!res || !res.ok) {
          cur.deep.status = 'error';
          cur.deep.error = (res && res.error) || '상세 내용을 분석하지 못했어요.';
          renderDetail();
          return;
        }
        cur.deep.status = 'done';
        if (cur.detail) {
          var nsgDeep = namesakeGuardForDetail(cur, cur.detail);
          if (nsgDeep) {
            if (res.text) res.text = nsFilterText(nsgDeep, res.text);
            if (res.plain) res.plain = nsFilterText(nsgDeep, res.plain);
            if (res.sources && res.sources.length) res.sources = nsFilterNews(nsgDeep, res.sources, Date.now()).kept;
          }
        }
        cur.deep.data = res;
        cur.deep.open = true;
        renderDetail();
        scrollDeepIntoView();
      }, function (err) {
        if (!S.detail || S.detail.id !== stateId) return;
        S.detail.deep.status = 'error';
        S.detail.deep.error = '상세 내용을 분석하지 못했어요.' + (err ? ' (' + err + ')' : '');
        renderDetail();
      });
  }

  function scrollDeepIntoView() {
    var card = $('deep-card');
    if (!card || !card.scrollIntoView) return;
    try { card.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }

  function copyDeepAnalysis() {
    var st = S.detail;
    if (!st || !st.deep || !st.deep.data) return;
    var data = st.deep.data;
    copyText(data.plain || deepToPlain(data.text || ''), '상세 분석을 복사했어요.');
  }

  /**
   * v2.0.12 – 불릿·문단이 하나도 없는 빈 섹션(특히 '함께 나온 소식')은 머리글까지 통째로 숨긴다.
   */
  function renderSummaryHtml(marked) {
    if (!marked || !String(marked).trim()) return '<div class="sum-empty">요약할 내용이 아직 없어요.</div>';
    var lines = String(marked).split('\n');
    var out = '';
    var pendingHeader = '';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (line.charAt(0) === '#') {
        pendingHeader = line.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
        continue;
      }
      if (pendingHeader) {
        out += '<div class="sum-header"><span class="sum-bar"></span><span>' + esc(pendingHeader) + '</span></div>';
        pendingHeader = '';
      }
      if (/^[•\-·]\s/.test(line)) {
        var body = line.slice(1).trim();
        if (body) out += '<div class="sum-bullet"><span class="sum-dot">•</span><span>' + boldHtml(body) + '</span></div>';
      } else {
        out += '<p class="sum-para">' + boldHtml(line) + '</p>';
      }
    }
    return out || '<div class="sum-empty">요약할 내용이 아직 없어요.</div>';
  }

  // ---------------------------------------------------------------- 요약 품질 후처리 (web-2.0.1)
  // 네이티브(KeySummary/Gemini)가 내려준 요약을 화면에 그리기 직전에 한 번 더 다듬는다.
  //  1) 기자 서명·방송사 클로징·저작권/구독/제보/AI 안내 문구 제거
  //  2) 사건·발생 문장(누가·언제·어디서·무슨 일)을 맨 앞 '핵심 요약' 리드로, 후속·전망 문장은 뒤로
  //  3) 키워드의 흔한 단어(성탄절·오늘·진행·공개 …) 하나만 겹친 다른 주제 문장 제거
  function sumToSet(arr) { var o = {}; for (var i = 0; i < arr.length; i++) o[arr[i]] = true; return o; }

  var SUM_STOP = sumToSet(['같은', '이런', '그런', '저런', '대한', '관련', '이슈', '실검', '뉴스', '최신', '속보', '단독', '종합', '기자', '사진', '영상',
    '경우', '때문', '이번', '지금', '현재', '것으로', '있는', '없는', '하는', '되는', '한다', '된다', '이다', '아니다', '위해',
    '대해', '그리고', '하지만', '그러나', '또는', '모든', '여러', '다시', '매우', '정말', '이날', '이후', '오늘', '어제',
    '내일', '모레', '올해', '내년', '작년', '최근', '요즘', '밝혔다', '전했다', '따라', '통해', '의해', '부터', '까지',
    '에서', '에게', '으로', '라고', '다고', '으며', '하며', '있어', '있다', '없다', '했다', '됐다', '한', '두', '세', '네',
    '당시', '가운데', '약', '총', '각', '제', '그']);

  /** 키워드 토큰으로 쓰지 않는 흔한 단어 – 하나만 겹쳐서는 주제가 같다고 보지 않는다. */
  var SUM_WEAK = sumToSet(['성탄절', '크리스마스', '산타', '연말', '연초', '새해', '신년', '설날', '추석', '명절', '주말', '휴일', '연휴',
    '오늘', '어제', '내일', '모레', '올해', '내년', '작년', '이번', '최근', '요즘', '현재', '지금', '오전', '오후', '아침', '점심',
    '저녁', '밤', '낮', '날씨', '기온', '한파', '폭염', '더위', '추위', '미세먼지', '진행', '논란', '공개', '발표', '소식', '사건',
    '사고', '문제', '상황', '반응', '관심', '화제', '인기', '순위', '정리', '브리핑', '업데이트', '이야기', '사연', '근황', '화보',
    '인터뷰', '모음']);

  var SUM_PARTICLES = ['에서는', '에게서', '으로는', '까지는', '부터는', '에서', '에게', '한테', '으로', '까지', '부터', '보다',
    '처럼', '같이', '밖에', '마저', '조차', '은', '는', '이', '가', '을', '를', '에', '의', '와', '과', '도', '만', '로'];

  /** 사건 도메인 – 같은 사건을 다른 낱말로 쓴 문장(불이 나 ↔ 화재, 숨졌다 ↔ 사망)을 이어 준다. */
  var SUM_DOMAINS = [
    { tag: 'fire', cues: ['화재', '불길', '불이', '불을', '불은', '불도', '불에', '불에서', '발화', '방화', '진화', '소화', '연기', '화상', '화염', '불탄', '불타'] },
    { tag: 'death', cues: ['사망', '숨지', '숨졌', '숨진', '숨져', '숨질', '별세', '타계', '목숨', '희생', '사망자'] },
    { tag: 'injury', cues: ['부상', '다치', '다쳤', '중상', '경상', '골절'] },
    { tag: 'law', cues: ['경찰', '해경', '수사', '검찰', '구속', '체포', '영장', '혐의', '기소', '송치', '감식', '재판', '선고', '처벌', '수배', '조사'] },
    { tag: 'accident', cues: ['사고', '충돌', '추락', '전복', '전도', '폭발', '붕괴', '침몰', '침수', '급발진', '끼임'] },
    { tag: 'disaster', cues: ['지진', '태풍', '호우', '폭우', '대설', '산불', '홍수', '화산'] },
    { tag: 'crime', cues: ['마약', '음주운전', '폭행', '살인', '절도', '사기', '성범죄', '불법', '유죄', '무죄'] },
    { tag: 'politics', cues: ['대통령', '정부', '국회', '총리', '장관', '법안', '탄핵', '여당', '야당', '선거', '의원'] },
    { tag: 'world', cues: ['러시아', '우크라이나', '중국', '일본', '미국', '휴전', '전쟁', '분쟁', '정상회담', '외교', '이스라엘', '하마스', '유럽', '중동'] },
    { tag: 'economy', cues: ['주가', '증시', '환율', '금리', '물가', '수출', '수입', '실적', '영업이익', '매출', '부동산', '집값'] },
    { tag: 'biz', cues: ['발표', '공개', '체결', '계약', '인수', '합병', '출시', '출범', '투자', '유치', '수주'] },
    { tag: 'showbiz', cues: ['결혼', '재혼', '열애', '이혼', '컴백', '앨범', '드라마', '영화', '배우', '가수', '예능'] },
    { tag: 'sports', cues: ['우승', '홈런', '승리', '패배', '선수', '감독', '리그', '대회', '메달'] }
  ];

  var SUM_REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주',
    '수원', '성남', '용인', '고양', '부천', '안산', '안양', '시흥', '평택', '화성', '청주', '천안', '전주', '창원', '김해', '포항', '구미',
    '원주', '춘천', '목포', '여수', '순천', '강릉', '아산', '익산', '군산', '파주', '김포', '의정부', '남양주', '하남', '광명', '안성', '오산',
    '이천', '양주', '구리', '서산', '당진', '제천', '충주', '상주', '안동', '경주', '거제', '양산', '통영', '사천', '밀양', '나주', '광양',
    '남원', '정읍', '속초', '삼척', '동해', '홍천', '장흥', '해남', '완도', '진도', '무안', '영암', '보성', '고흥', '담양', '곡성', '구례',
    '화순', '함평', '영광', '신안', '강진', '순창', '고창', '부안', '임실', '진안', '무주', '장수', '남해', '하동', '산청', '함양', '거창',
    '합천', '창녕', '의령', '함안', '고성', '양양', '인제', '평창', '정선', '영월', '태백', '보령', '논산', '계룡', '공주', '부여', '서천',
    '청양', '예산', '태안', '괴산', '진천', '음성', '단양', '옥천', '영동', '증평'];

  var SUM_TIME_RE = /(?:어제|오늘|그제|엊그제|방금|수일\s*전|며칠\s*전|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*일\s*(?:오전|오후|밤|새벽|아침|저녁|낮)|\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?|지난\s*\d{1,2}\s*일|지난달|지난해|새벽|오전|오후)/;

  var SUM_EVENT_VERB_RE = /(?:했다|됐다|났다|왔다|갔다|졌다|텄다|켰다|폈다|냈다|섰다|열렸다|터졌다|일어났다|발생했다|드러났다|밝혔다|전했다|나왔다|붙었다|늘었다|줄었다|멈췄다|사망했다|부상했다|체결했다|발표했다|공개했다|출시했다|우승했다|당선됐다|선정됐다|임명됐다|사임했다|구속됐다|체포됐다|기소했다|선고했다|확정됐다|결정됐다|의결됐다|통과됐다|개막했다|개최했다|취소됐다|중단됐다|재개됐다|인상했다|인하했다|돌파했다|기록했다)\.?$/;

  /** 후속·전망 문장 – 리드로 올리지 않고 주요 내용 뒤쪽에 둔다. */
  var SUM_FOLLOWUP_CUES = ['예정', '계획이다', '계획이라고', '확인 중', '확인하고 있다', '확인에 나설', '관계자는', '관계자에 따르면', '지켜봐야',
    '전해졌다', '예상된다', '예상이다', '전망이다', '전망된다', '방침', '추진 중', '추진하고 있다', '이어질', '이어갈', '나설 것으로',
    '할 것으로', '밝힐', '진행하고 있다', '진행 중', '파악하고 있다', '조사 중', '수사 중', '분석하고 있다', '점검 중', '점검할',
    '될 것으로', '여전히', '확인될', '밝혀질', '드러날', '보인다'];

  /** 구어체·미완성 어색한 종결 – 리드 후보에서 밀어낸다. */
  var SUM_AWKWARD_CUES = ['현재까진', '지금까진', '있는데,', '는데,', '거고', '거다', '거니까', '잖아', '뭔가 ', '약간 ', '좀 ', '되게 ', '엄청 ', '그냥 ', '이런 ', '저런 ', '그런 '];

  var SUM_BROADCASTERS = 'YTN|KBS|MBC|SBS|TV조선|채널A|MBN|JTBC|연합뉴스TV|연합뉴스|뉴시스|뉴스1|헤럴드경제|한국경제|매일경제|서울경제|문화일보|경향신문|한겨레|조선일보|동아일보|국민일보|세계일보|이데일리|아시아경제|파이낸셜뉴스|머니투데이|노컷뉴스|오마이뉴스|프레시안|스포츠조선|스포츠서울|일간스포츠|엑스포츠뉴스|OSEN|뉴스엔|스포츠동아|스포탈코리아|인터풋볼|경기일보|인천일보|부산일보|매일신문|영남일보|전북일보|광주일보|강원일보|제민일보|충청일보|중부일보|기호일보|경인일보|서울신문|뉴데일리|데일리안|미디어오늘|시사저널|주간조선|월간조선|SBS Biz|SBS비즈|YTN사이언스|KBS월드';
  var SUM_BYLINE_RE = new RegExp('^(?:' + SUM_BROADCASTERS + ')\\s*(?:뉴스\\s*|TV\\s*)?[가-힣]{2,5}\\s*(?:기자|특파원|앵커|리포터|논설위원)?\\s*(?:이다|입니다|기자입니다|기자다|특파원입니다|앵커입니다|이었습니다|였습니다|였다)?\\s*[.!]?$');
  var SUM_BYLINE_ALT = [
    /^[가-힣]{2,5}\s*(?:기자|특파원|앵커|리포터|논설위원)\s*(?:입니다|이다|였습니다|였다|다)?\s*[.!]?$/,
    /^[가-힣]{2,5}\s*(?:기자|특파원|앵커)\s*=\s*/,
    new RegExp('^(?:' + SUM_BROADCASTERS + ')\\s*[가-힣]{2,5}\\s*(?:기자|특파원|앵커)\\s*=\\s*'),
    /(?:기자|특파원|앵커|리포터|논설위원)\s*(?:입니다|이다|였습니다|였다)\s*[.!]?$/,
    /[\[【][^\]】]{1,24}[=＝][^\]】]{1,24}[\]】]/,
    /^(?:'|“|")?(?:YTN|KBS|MBC|SBS|JTBC)\s*(?:뉴스)?\s*(?:입니다|이다)[.!]?$/,
    /^(?:이상입니다|이상\s+[가-힣A-Za-z]{1,8}\s*(?:였습니다|이었습니다|입니다))[.!]?$/
  ];
  var SUM_BYLINE_PREFIX_RE = /^(?:\[[^\]]{1,10}\]\s*)?(?:앵커|기자|리포터|캐스터|진행자)\s*[:：]/;
  /** 주제와 이어지지 않는 문장에서 다른 주제(외국·외부 정세)를 가리키는 말. */
  var SUM_FOREIGN_CUES = ['러시아', '우크라이나', '중국', '일본', '미국', '이스라엘', '하마스', '트럼프', '바이든', '나토', '대만', '중동', '유럽연합'];
  var SUM_LABEL_RE = /^[\[【(][^\]】)]{1,20}[\]】)]\s*[.!]?$/;
  var SUM_JUNK_WORDS = ['저작권', '무단전재', '무단 전재', '무단복제', '무단 복제', '재배포 금지', '재배포금지', 'ⓒ', '©',
    '뉴스레터 구독', '구독하기', '구독 신청', '유튜브 구독', '채널 구독', '구독과 좋아요',
    '제보는', '제보하기', '기사 제보', '제보 환영', '제보 및 문의', '제보·문의', '제보 채널',
    '카카오톡 채널', '채널 추가', '텔레그램 채널', '친구 추가',
    'AI 요약', 'AI가 요약', 'AI로 요약', 'AI가 작성', 'AI로 작성', 'AI가 생성', 'AI로 생성', '인공지능 요약', '자동 요약', '생성형 AI로',
    '이 기사는 AI', '본 기사는 AI', '전해드렸습니다', '전해 드렸습니다', '전해드립니다', '전해 드립니다',
    '▶', '☞', '기사 원문', '원문 보기', '원문보기', '앱에서 보기', '더 보기', '클릭하세요'];

  // web-2.0.3 – 일본·해외 번역문에 섞여 들어오는 사이트 안내문·홍보·푸터 문구(보수적 목록).
  // 예: あらかじめご了承ください → "미리 양해 바란다", 編集部おすすめ → "편집부 추천", チェックしていく → "체크해 간다"
  var SUM_TRANSLATED_JUNK_WORDS = ['미리 양해', '양해 부탁', '양해를 부탁', '양해해 주', '양해해주', '양해 바랍', '양해를 바랍',
    '편집부 추천', '편집부의 추천', '체크해 간다', '체크해간다', '체크해 나간다', '체크해나간다',
    '팔로우', '기사의 계속', '기사 계속', '전문을 읽', '전문 읽', '다음 페이지', '사진=', '사진＝',
    '계속 읽기', '더 읽기', '전체 기사를 읽', '구독해 주', '구독해주', '구독하기', '구독하세요', '구독을 부탁',
    '좋아요를 눌러', '알림 설정', '채널 등록'];
  var SUM_TRANSLATED_JUNK_RE = /(?:read\s+more|continue\s+reading|click\s+here|follow\s+us|follow\s+me|subscribe|sign\s+up|thank\s+you\s+for\s+reading|please\s+note|all\s+rights\s+reserved|for\s+more\s+information)/i;

  function sumIsTranslatedJunk(text) {
    var t = String(text == null ? '' : text).trim();
    if (!t) return true;
    for (var i = 0; i < SUM_TRANSLATED_JUNK_WORDS.length; i++) if (t.indexOf(SUM_TRANSLATED_JUNK_WORDS[i]) >= 0) return true;
    if (SUM_TRANSLATED_JUNK_RE.test(t)) return true;
    return false;
  }

  /**
   * web-2.0.3 – 문장 앞쪽에 여는 괄호(「 『 ( ) 없이 닫는 괄호(」 』 ))만 먼저 나오는 깨진 조각 문장.
   * 예: "길지요」 라고 솔직한 생각을 말했다." (원문은 「…길지요」 인데 앞이 잘려 나온 조각)
   */
  function sumIsBrokenBracketFragment(text) {
    var t = String(text == null ? '' : text).trim();
    if (!t) return true;
    var m = /[」』)）]/.exec(t);
    if (!m) return false;
    if (m.index > 14) return false; // 문장 앞쪽이 아니면 정상 본문으로 둔다
    var head = t.slice(0, m.index);
    if (/[「『(（]/.test(head)) return false; // 여는 괄호가 앞에 있으면 정상
    if (/^[\s0-9]{1,3}$/.test(head)) return false; // "1) …" 같은 번호 목록은 보호
    return true;
  }

  /**
   * web-2.0.3 – 정보 없는 초단문 껍데기 문장.
   * 예: "「명탐정 코난」 에 대해 말했다.", "길지요」 라고 솔직한 생각을 말했다."
   * 20자 미만이면서 '…에 대해 말했다 / 솔직한 생각을 말했다' 같은 말하기 동사로만 끝나는 줄.
   */
  var SUM_SHELL_SPEECH_RE = /(?:에\s*대해|에\s*관해|에\s*대한|에\s*관한|대해|관해|솔직한\s*생각을|솔직한\s*심정을|솔직히|진솔하게|생각을|심경을|소감을|입장을|반응을|이유를|배경을|의견을)\s*(?:말했다|말한다|밝혔다|밝힌다|전했다|전한다|언급했다|이야기했다|이야기한다|털어놨다|털어놓았다|표명했다|강조했다|설명했다)\s*[.!]?$/;
  function sumIsEmptyShellLine(text) {
    var t = String(text == null ? '' : text).trim();
    if (!t) return true;
    var compact = t.replace(/\s+/g, '');
    if (compact.length >= 20) return false;
    return SUM_SHELL_SPEECH_RE.test(compact);
  }

  function sumTokenize(s) {
    var raw = String(s == null ? '' : s).toLowerCase().split(/[^0-9a-z가-힣]+/);
    var out = [];
    for (var i = 0; i < raw.length; i++) if (raw[i].length >= 2) out.push(raw[i]);
    return out;
  }
  function sumStem(w) {
    for (var i = 0; i < SUM_PARTICLES.length; i++) {
      var p = SUM_PARTICLES[i];
      if (w.length > p.length + 1 && w.slice(w.length - p.length) === p) return w.slice(0, w.length - p.length);
    }
    return w;
  }
  function sumKeywordInfo(keyword) {
    var toks = sumTokenize(keyword);
    var concrete = [], weak = [];
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i];
      if (/^[0-9]+$/.test(w)) continue;
      if (SUM_WEAK[w]) { if (weak.indexOf(w) < 0) weak.push(w); continue; }
      if (SUM_STOP[w]) continue;
      if (concrete.indexOf(w) < 0) concrete.push(w);
    }
    return { concrete: concrete, weak: weak };
  }
  function sumHasWord(text, low, token) {
    if (/^[0-9a-z]+$/.test(token)) return sumTokenize(text).indexOf(token) >= 0;
    return low.indexOf(token) >= 0;
  }
  function sumDomainsOf(text) {
    var low = String(text || '').toLowerCase();
    var out = [];
    for (var i = 0; i < SUM_DOMAINS.length; i++) {
      var dm = SUM_DOMAINS[i];
      for (var j = 0; j < dm.cues.length; j++) {
        if (low.indexOf(dm.cues[j]) >= 0) { out.push(dm.tag); break; }
      }
    }
    return out;
  }
  function sumHasPlace(text) {
    for (var i = 0; i < SUM_REGIONS.length; i++) if (text.indexOf(SUM_REGIONS[i]) >= 0) return true;
    return false;
  }
  function sumLooksTangential(b, anchorText) {
    if (/^(?:한편|한편으로|그러면서|이와 별개로|이와 별도로|별개로|이와 관련 없이|관련 없이)\s*/.test(b.text)) return true;
    for (var i = 0; i < SUM_FOREIGN_CUES.length; i++) {
      var c = SUM_FOREIGN_CUES[i];
      if (b.text.indexOf(c) >= 0 && anchorText.indexOf(c.toLowerCase()) < 0) return true;
    }
    return false;
  }
  function sumIsFollowup(text) {
    for (var i = 0; i < SUM_FOLLOWUP_CUES.length; i++) if (text.indexOf(SUM_FOLLOWUP_CUES[i]) >= 0) return true;
    return false;
  }
  function sumIsAwkward(text) {
    for (var i = 0; i < SUM_AWKWARD_CUES.length; i++) if (text.indexOf(SUM_AWKWARD_CUES[i]) >= 0) return true;
    return false;
  }
  function sumIsJunk(text) {
    var t = String(text == null ? '' : text).trim();
    if (!t) return true;
    if (/^[•\-·▪◦]\s*/.test(t)) t = t.replace(/^[•\-·▪◦]\s*/, '').trim();
    if (!t) return true;
    if (SUM_LABEL_RE.test(t)) return true;
    if (SUM_BYLINE_PREFIX_RE.test(t)) return true;
    if (SUM_BYLINE_RE.test(t)) return true;
    for (var i = 0; i < SUM_BYLINE_ALT.length; i++) if (SUM_BYLINE_ALT[i].test(t)) return true;
    if (/^(?:자료\s?사진|자료\s?화면|사진\s*[=:：].{0,16}|영상\s*[=:：].{0,16}|그래픽\s*[=:：].{0,16}|출처\s*[=:：].{0,16})[.!]?$/.test(t)) return true;
    if (t.toLowerCase().indexOf('copyright') >= 0) return true;
    for (i = 0; i < SUM_JUNK_WORDS.length; i++) if (t.indexOf(SUM_JUNK_WORDS[i]) >= 0) return true;
    if (/https?:\/\//i.test(t)) return true;
    if (/[가-힣A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(t)) return true;
    return false;
  }
  function sumTidy(text) {
    var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    t = t.replace(/현재까진/g, '현재까지는').replace(/지금까진/g, '지금까지는');
    return t;
  }
  function sumAnalyzeBullet(b, kw) {
    var low = b.text.toLowerCase();
    b.concreteHits = 0; b.weakHits = 0;
    var i;
    for (i = 0; i < kw.concrete.length; i++) if (sumHasWord(b.text, low, kw.concrete[i])) b.concreteHits++;
    for (i = 0; i < kw.weak.length; i++) if (sumHasWord(b.text, low, kw.weak[i])) b.weakHits++;
    b.domains = sumDomainsOf(b.text);
    var toks = sumTokenize(b.text);
    var stems = [];
    for (i = 0; i < toks.length; i++) {
      var w = toks[i];
      if (SUM_STOP[w] || /^[0-9]/.test(w)) continue;
      var st = sumStem(w);
      if (SUM_STOP[st] || SUM_WEAK[st] || /^[0-9]/.test(st)) continue;
      if (st.length >= 2 && stems.indexOf(st) < 0) stems.push(st);
    }
    b.stems = stems;
  }
  function sumScoreBullet(b) {
    var s = 0;
    s += b.concreteHits * 4;
    if (b.weakHits > 0) s += 1;
    if (b.domains.length) s += 3;
    if (SUM_TIME_RE.test(b.text)) s += 2;
    if (sumHasPlace(b.text)) s += 2;
    if (SUM_EVENT_VERB_RE.test(b.text)) s += 2;
    if (b.followup) s -= 4;
    if (b.awkward) s -= 2;
    if (b.leadSection) s += 1;
    return s;
  }
  function sumToPlain(marked) {
    if (!marked) return '';
    return String(marked)
      .replace(/^#{1,4}\s*/gm, '')
      .replace(/\*\*/g, '')
      .replace(/^[•\-·]\s*/gm, '· ')
      .replace(/\n{2,}/g, '\n').trim();
  }

  function sumNormFacts(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
  }
  function sumContentStems(b, kw) {
    var out = [];
    var keywordSet = {};
    if (kw && kw.concrete) for (var ki = 0; ki < kw.concrete.length; ki++) keywordSet[kw.concrete[ki]] = true;
    for (var i = 0; i < b.stems.length; i++) {
      var st = b.stems[i];
      if (keywordSet[st]) continue;
      if (out.indexOf(st) < 0) out.push(st);
    }
    return out;
  }
  function sumBigrams(norm) {
    var out = [];
    for (var i = 0; i + 1 < norm.length; i++) {
      var g = norm.slice(i, i + 2);
      if (out.indexOf(g) < 0) out.push(g);
    }
    return out;
  }
  function sumBigramOverlap(na, nb) {
    var ba = sumBigrams(na), bb = sumBigrams(nb);
    if (!ba.length || !bb.length) return 0;
    var inter = 0;
    for (var i = 0; i < ba.length; i++) if (bb.indexOf(ba[i]) >= 0) inter++;
    return inter / Math.min(ba.length, bb.length);
  }
  /**
   * web-2.0.2 – 유사·중복 제목 줄 판정. 같은 인물·키워드의 다른 사실까지 합치지 않도록
   * 키워드 토큰은 빼고 남은 내용 토큰/2글자 접두 비교로 '같은 사실의 다른 제목'만 고른다.
   */
  function sumSimilarFacts(a, b, kw) {
    var na = sumNormFacts(a.text), nb = sumNormFacts(b.text);
    if (!na || !nb) return false;
    if (na === nb) return true;
    if (na.length >= 8 && nb.length >= 8 && (na.indexOf(nb) >= 0 || nb.indexOf(na) >= 0)) return true;
    if (na.length >= 10 && nb.length >= 10 && sumBigramOverlap(na, nb) >= 0.72) return true;
    var ta = sumContentStems(a, kw), tb = sumContentStems(b, kw);
    if (!ta.length || !tb.length) return false;
    var inter = 0;
    for (var i = 0; i < ta.length; i++) if (tb.indexOf(ta[i]) >= 0) inter++;
    var min = Math.min(ta.length, tb.length);
    var union = ta.length + tb.length - inter;
    if (inter >= 2 && (inter / union >= 0.5 || inter / min >= 0.66)) return true;
    // 예: "미니어처 역사 스릴러를 이끈다" ↔ "스릴 넘치는 3부작 미니시리즈는 … 완벽하다"
    // 키워드(인명)를 중심으로 한 제목 줄끼리, 앞 2글자가 같은 핵심어가 2개 이상(내용어 3개 이상)이면 같은 사건으로 본다.
    if (a.concreteHits > 0 && b.concreteHits > 0 && inter <= 1 && min >= 3) {
      var usedA = {}, usedB = {}, pairs = 0;
      for (var x = 0; x < ta.length; x++) {
        if (ta[x].length < 2) continue;
        for (var y = 0; y < tb.length; y++) {
          if (tb[y].length < 2) continue;
          if (ta[x].slice(0, 2) === tb[y].slice(0, 2)) {
            if (!usedA[x] && !usedB[y]) { usedA[x] = true; usedB[y] = true; pairs++; }
            break;
          }
        }
      }
      if (pairs >= 2 && pairs / min >= 0.4) return true;
    }
    return false;
  }

  /**
   * web-2.0.2 – 번역문 속에 영문 인명이 그대로 남은 경우(예: "Anya Taylor Joy가")
   * 원문 키워드와 한글 키워드(koTitle)가 1:1일 때만 한글 표기로 바꾼다.
   * "한글 이름(Original)" 괄호 병기는 중복이 되지 않게 괄호만 걷어 낸다.
   */
  function sumLocalizeNames(text, origKeyword, koTitle) {
    if (!text) return text;
    var orig = String(origKeyword || '').trim();
    var ko = String(koTitle || '').trim();
    if (!orig || !ko || orig.toLowerCase() === ko.toLowerCase()) return text;
    if (!/[\uAC00-\uD7A3]/.test(ko) || /[\uAC00-\uD7A3]/.test(orig)) return text;
    if (!/[A-Za-z]/.test(orig)) return text;
    if (ko.toLowerCase().indexOf(orig.toLowerCase()) >= 0) return text;
    var parts = orig.split(/[\s-]+/).filter(function (x) { return !!x; });
    if (!parts.length) return text;
    function escRe(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    var pat = parts.map(escRe).join('[\\s-]+');
    try {
      var out = String(text);
      var paren = new RegExp('([\\uAC00-\\uD7A3])\\s*[（(]\\s*' + pat + '\\s*[)）]', 'gi');
      out = out.replace(paren, '$1');
      var whole = new RegExp('(^|[^A-Za-z0-9])(' + pat + ')(?![A-Za-z0-9])', 'gi');
      out = out.replace(whole, function (m, pre) { return pre + ko; });
      return out;
    } catch (e) {
      return text;
    }
  }

  /** v2.0.10 – 모델이 준 섹션 이름을 고정 3섹션으로 정규화한다(알 수 없는 헤더는 빈 문자열). */
  function sumCanonSection(name) {
    var s = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    if (s === '핵심 요약' || s === '주요 내용' || s === '함께 나온 소식') return s;
    return '';
  }

  /**
   * 네이티브 요약 텍스트를 다듬어 '## 핵심 요약 / ## 주요 내용 / ## 함께 나온 소식' 3섹션으로 다시 조립한다.
   * 남길 문장이 하나도 없으면 빈 문자열.
   * v2.0.10 – 모델(Gemini)이 분류한 섹션을 섞어 재정렬하지 않고 그 섹션을 그대로 존중한다.
   *          (핵심 요약 = 최신 단일 사건 리드 1줄, 주요 내용 = 주인공·핵심 전개 최대 4줄, 함께 나온 소식 = 곁가지)
   *          단, '핵심 요약'에 후속·전망 문장만 있으면 주제의 사건 문장을 리드로 승격한다.
   */
  function sumProcessSummary(raw, keyword) {
    var text = raw == null ? '' : String(raw).trim();
    if (!text) return '';
    var lines = text.split('\n');
    var items = [];
    var section = '';
    var order = 0;
    var seen = {};
    var skipHeadlineNext = false;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (skipHeadlineNext) { skipHeadlineNext = false; continue; }
      if (line.charAt(0) === '#') {
        var hdr = line.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
        // v2.0.10 – 혹시 요약 본문에 남아 있는 '한 줄 제목' 헤더는 요약이 아니므로 건너뛴다.
        if (!sumCanonSection(hdr) && /^(?:한\s*줄\s*제목|핵심\s*제목|실제\s*핵심\s*제목)\s*[:：]?/.test(hdr)) {
          skipHeadlineNext = true;
          continue;
        }
        section = hdr;
        continue;
      }
      // v2.0.10 – 인라인 '한 줄 제목: …' 줄은 요약 불릿이 아니므로 건너뛴다.
      if (/^[•\-·▪◦]?\s*\*{0,2}(?:한\s*줄\s*제목|핵심\s*제목|실제\s*핵심\s*제목)\*{0,2}\s*[:：]/.test(line)) continue;
      var body = line.replace(/^[•\-·▪◦]\s*/, '').trim();
      if (sumIsJunk(body)) continue;
      body = sumTidy(body);
      if (!body) continue;
      // web-2.0.3 – 일본·해외 번역 요약 찌꺼기: 안내문·사이트 홍보, 깨진 조각, 껍데기 문장 제거
      if (sumIsTranslatedJunk(body)) continue;
      if (sumIsBrokenBracketFragment(body)) continue;
      if (sumIsEmptyShellLine(body)) continue;
      var ded = body.replace(/[\s\*•\-·.,!?"'“”‘’()\[\]]/g, '').toLowerCase();
      if (seen[ded]) continue;
      seen[ded] = true;
      var sec = sumCanonSection(section);
      items.push({ text: body, section: sec, order: order++, leadSection: sec === '핵심 요약' });
    }
    if (!items.length) return '';

    var kw = sumKeywordInfo(keyword);
    for (i = 0; i < items.length; i++) sumAnalyzeBullet(items[i], kw);

    // 1b) v2.0.2 – 제목·핵심 사실이 비슷한 문장이 연달아 쌓이지 않도록 유사 중복을 한 번 더 정리한다.
    var dedupedFacts = [];
    for (i = 0; i < items.length; i++) {
      var dupFact = false;
      for (var df = 0; df < dedupedFacts.length; df++) {
        if (sumSimilarFacts(items[i], dedupedFacts[df], kw)) { dupFact = true; break; }
      }
      if (!dupFact) dedupedFacts.push(items[i]);
    }
    items = dedupedFacts;
    if (!items.length) return '';

    // 3) 다른 주제 문장 제거 – 키워드의 흔한 단어 하나만 겹치고, 주제 핵심 문장과 이어지지 않는 문장
    var anchors = [];
    for (i = 0; i < items.length; i++) if (items[i].concreteHits > 0) anchors.push(items[i]);
    if (kw.concrete.length && anchors.length) {
      var anchorText = String(keyword || '').toLowerCase();
      var anchorDomains = {};
      for (i = 0; i < anchors.length; i++) {
        anchorText += ' ' + anchors[i].text.toLowerCase();
        for (var d = 0; d < anchors[i].domains.length; d++) anchorDomains[anchors[i].domains[d]] = true;
      }
      var kept = [];
      for (i = 0; i < items.length; i++) {
        var b = items[i];
        if (b.concreteHits > 0) { kept.push(b); continue; }
        var linked = false;
        for (var si = 0; si < b.stems.length; si++) if (anchorText.indexOf(b.stems[si]) >= 0) { linked = true; break; }
        if (!linked) {
          for (d = 0; d < b.domains.length; d++) if (anchorDomains[b.domains[d]]) { linked = true; break; }
        }
        if (linked) { kept.push(b); continue; }
        if (b.weakHits > 0) continue; // 흔한 단어 하나만 겹친 다른 주제 문장
        if (sumLooksTangential(b, anchorText)) continue; // '한편 …' 곁가지, 주제에 없는 외국 정세
        kept.push(b);
      }
      items = kept;
    }
    if (!items.length) return '';

    // 2) 점수·성격 분류 (섹션은 바꾸지 않는다)
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      it.followup = sumIsFollowup(it.text);
      it.awkward = sumIsAwkward(it.text);
      it.score = sumScoreBullet(it);
      if (it.followup || it.awkward) it.bucket = 2;
      else if (it.domains.length || SUM_EVENT_VERB_RE.test(it.text)) it.bucket = 0;
      else it.bucket = 1;
    }
    function byScore(a, b2) { return (b2.score - a.score) || (a.order - b2.order); }
    function pickLead(pool) {
      if (!pool || !pool.length) return null;
      return pool.slice().sort(byScore)[0];
    }
    var summaryPool = [];
    for (i = 0; i < items.length; i++) if (items[i].section === '핵심 요약') summaryPool.push(items[i]);
    // 1) 모델의 '핵심 요약' 중 후속·어색 문장이 아닌 최고 점수 문장
    var lead = pickLead(summaryPool.filter(function (x) { return !x.followup && !x.awkward; }));
    // 2) 없으면 전체에서 후속·어색 문장이 아닌 사건 문장을 리드로 승격(예: 후속 문장만 핵심 요약에 있던 경우)
    if (!lead) lead = pickLead(items.filter(function (x) { return !x.followup && !x.awkward; }));
    // 3) 그래도 없으면 '핵심 요약' 최고 점수, 마지막으로 전체 최고 점수
    if (!lead) lead = pickLead(summaryPool);
    if (!lead) lead = pickLead(items);
    if (!lead) return '';

    var rest = [];
    for (i = 0; i < items.length; i++) if (items[i] !== lead) rest.push(items[i]);
    // v2.0.10 – 모델의 섹션 분류 유지: '함께 나온 소식'은 곁가지로, 나머지는 주인공·핵심 내용으로 최대 4줄.
    var mainCandidates = [];
    var extraCandidates = [];
    for (i = 0; i < rest.length; i++) {
      if (rest[i].section === '함께 나온 소식') extraCandidates.push(rest[i]);
      else mainCandidates.push(rest[i]);
    }
    var mainOut = mainCandidates.slice(0, 4);
    var overflow = mainCandidates.slice(4);
    var extraOut = extraCandidates.concat(overflow);
    var maxExtra = Math.max(0, 9 - 1 - mainOut.length);
    if (extraOut.length > maxExtra) extraOut = extraOut.slice(0, maxExtra);

    var leadText = lead.text;
    if (leadText.indexOf('**') < 0) leadText = '**' + leadText + '**';
    var out = '## 핵심 요약\n• ' + leadText;
    if (mainOut.length) {
      out += '\n\n## 주요 내용';
      for (i = 0; i < mainOut.length; i++) out += '\n• ' + mainOut[i].text;
    }
    if (extraOut.length) {
      out += '\n\n## 함께 나온 소식';
      for (i = 0; i < extraOut.length; i++) out += '\n• ' + extraOut[i].text;
    }
    return out;
  }

  // ---------------------------------------------------------------- v2.0.16 (v2.0.13) – 동명이인(다른 직함·지역) 사진·기사 차단 가드
  // 네이티브 NamesakeGuard 와 같은 규칙을 웹에서도 한 번 더 적용한다(구버전 APK 로도 잘못된 사진·기사를 숨김).
  var NS_STALE_GAP_MS = 7 * 24 * 60 * 60 * 1000;
  var NS_AMBIGUOUS = { '눈': 1, '비': 1, '배': 1, '말': 1, '차': 1, '밤': 1, '김': 1, '장': 1, '선': 1, '발': 1, '손': 1 };
  var NS_PARTICLES = ['에서는', '에게서', '으로는', '까지는', '부터는', '이라는', '이라며', '이었던', '에서', '에게', '한테', '으로', '까지', '부터', '보다', '처럼', '같이', '밖에', '마저', '조차', '라며', '이며', '이다', '라고', '라는', '은', '는', '이', '가', '을', '를', '에', '의', '와', '과', '도', '만', '로'];
  var NS_STOP = {};
  ['같은', '이런', '그런', '저런', '대한', '관련', '이슈', '실검', '뉴스', '오늘', '어제', '내일', '최신', '속보', '단독', '종합', '기자', '사진', '영상',
   '경우', '때문', '이번', '지금', '현재', '것으로', '있는', '없는', '하는', '되는', '한다', '된다', '이다', '아니다', '위해', '대해', '그리고', '하지만', '그러나',
   '또는', '모든', '여러', '다시', '매우', '정말', '이날', '이후', '지난', '최근', '오전', '오후', '새벽', '올해', '내년', '작년', '오는', '한편', '특히', '이어',
   '사람', '사람들', '모습', '내용', '문제', '결과', '이유', '방법', '시간', '논란', '사건', '사고', '상황', '현장', '소식', '근황', '공개', '발표', '확정', '진행',
   '예정', '계획', '검토', '추진', '이름', '유명인', '가운데', '시작', '종료', '마감', '돌입', '중심', '위주', '정리', '업데이트', '인터뷰', '단상', '모아보기',
   '데일리', '라이브', '포토', '화보', '현황', '결국', '당시', '지금은', '네티즌', '누리꾼', '화제', '관심', '반응', '입장', '주장', '밝혀', '밝혔', '전해', '전했',
   '알려', '따르면', '대비', '기준'].forEach(function (w) { NS_STOP[w] = 1; });
  var NS_PERSON_ROLES = ['작곡가', '가수', '배우', '방송인', '개그맨', '코미디언', '예능인', '감독', '선수', '코치', '작가', '아티스트', '래퍼', '아이돌', '모델', '진행자', '아나운서',
    '성우', '정치인', '대통령', '국회의원', '의원', '시장', '군수', '구청장', '도지사', '지사', '장관', '총리', '교수', '교사', '변호사', '검사', '판사', '의사', '간호사', '기자',
    '앵커', '회장', '대표', '대표이사', '사장', '위원장', '조합장', '연구원', '박사', '목사', '신부', '스님', '장군', '경찰', '소방관', '유튜버', '인플루언서', '크리에이터',
    '프로게이머', '사무총장', '후보'];
  var NS_CONFLICT_ROLES = ['위원장', '부위원장', '수석부위원장', '노조', '노동조합', '당선', '출마', '후보', '선거', '투표', '개표', '득표', '의원', '시장', '군수', '구청장', '도지사',
    '지사', '장관', '총리', '교수', '총장', '대표이사', '대표', '사장', '회장', '부회장', '조합장', '이사장', '원장', '관장', '처장', '과장', '팀장', '본부장', '사무총장', '감사',
    '공무원', '공직', '정당', '시의회', '도의회', '국회', '농협', '수협', '축협', '교사', '선생님', '경찰', '소방관', '군인', '장교', '목사', '신부', '스님', '변호사', '판사', '검사'];
  var NS_REGION_MARKERS = ['충북도', '충청북도', '충남도', '충청남도', '전북도', '전북자치도', '전남도', '전라남도', '경북도', '경상북도', '경남도', '경상남도', '강원도',
    '강원특별자치도', '제주도', '경기도', '서울시', '부산시', '대구시', '인천시', '광주시', '대전시', '울산시', '세종시', '충북', '충남', '전북', '전남', '경북', '경남'];
  var NS_BINDING_ROLES = ['후보', '위원장', '대표', '교수', '의원', '시장', '군수', '구청장', '도지사', '작곡가', '가수', '배우', '감독', '선수', '작가', '기자', '사장', '회장', '조합장',
    '총장', '목사', '신부', '스님', '변호사', '판사', '검사', '장관', '대통령', '씨'];

  function nsNorm(s) {
    if (s == null) return '';
    var t = String(s);
    t = t.replace(/<\/?(?:b|strong|em|i|u|span)(?:\s[^>]*)?>/gi, '');
    t = t.replace(/<[^>]+>/g, ' ');
    t = t.replace(/&nbsp;/gi, ' ').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&amp;/gi, '&');
    return t.toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function nsRolesReady(s) { return String(s || '').replace(/대표(?:작|팀|적|하|곡|로|성)/g, ' '); }
  function nsStem(w) {
    if (!w || w.length < 4) return w || '';
    for (var i = 0; i < NS_PARTICLES.length; i++) {
      var p = NS_PARTICLES[i];
      if (w.length >= 3 + p.length && w.length - p.length >= 2 && w.slice(w.length - p.length) === p) return w.slice(0, w.length - p.length);
    }
    return w;
  }
  function nsStemsOf(normText) {
    var out = [];
    if (!normText) return out;
    var parts = normText.split(/[^0-9a-z가-힣]+/);
    for (var i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      var st = nsStem(parts[i]);
      if (st.length >= 2) out.push(st);
    }
    return out;
  }
  function nsLooksLikePersonName(kw) {
    var k = String(kw == null ? '' : kw).trim();
    return /^[가-힣]{2,4}$/.test(k) && !NS_AMBIGUOUS[k];
  }
  function nsMarkersIn(normText, list) {
    var out = [];
    if (!normText) return out;
    var ready = nsRolesReady(normText);
    for (var i = 0; i < list.length; i++) if (ready.indexOf(list[i]) >= 0) out.push(list[i]);
    return out;
  }
  function nsCoreTokens(kw, texts) {
    var out = [], seen = {};
    if (!texts || !texts.length) return out;
    var k = nsNorm(kw), ks = nsStem(k);
    for (var i = 0; i < texts.length; i++) {
      var stems = nsStemsOf(nsNorm(texts[i]));
      for (var j = 0; j < stems.length; j++) {
        var st = stems[j];
        if (st.length < 2 || /[0-9]/.test(st) || NS_STOP[st] || st === k || st === ks) continue;
        if (!seen[st]) { seen[st] = 1; out.push(st); }
      }
    }
    return out;
  }
  function nsCommonPrefix(a, b) { var n = Math.min(a.length, b.length), i = 0; while (i < n && a.charAt(i) === b.charAt(i)) i++; return i; }
  function nsOverlap(g, text) {
    if (!g || !g.tokens.length) return 0;
    var candNorm = nsNorm(text);
    if (!candNorm) return 0;
    var candStems = nsStemsOf(candNorm), hits = 0;
    for (var i = 0; i < g.tokens.length; i++) {
      var t = g.tokens[i], hit = candNorm.indexOf(t) >= 0;
      if (!hit) {
        for (var j = 0; j < candStems.length; j++) {
          var c = candStems[j];
          if (c.length >= 2 && (c.indexOf(t) === 0 || t.indexOf(c) === 0) && nsCommonPrefix(t, c) >= 2) { hit = true; break; }
        }
      }
      if (hit) hits++;
    }
    return hits;
  }
  function nsGuard(kw, texts) {
    if (!nsLooksLikePersonName(kw)) return null;
    var tokens = nsCoreTokens(kw, texts);
    if (!tokens.length) return null;
    var normed = [];
    (texts || []).forEach(function (x) { var n = nsNorm(x); if (n) normed.push(n); });
    var ref = normed.join(' ');
    var refConf = {};
    nsMarkersIn(ref, NS_CONFLICT_ROLES).concat(nsMarkersIn(ref, NS_REGION_MARKERS)).forEach(function (m) { refConf[m] = 1; });
    return { kw: String(kw == null ? '' : kw).trim(), kNorm: nsNorm(kw), tokens: tokens, ref: ref, refConf: refConf, refPerson: nsMarkersIn(ref, NS_PERSON_ROLES).length > 0 };
  }
  function nsConflict(g, text) {
    var out = [];
    if (!g) return out;
    var cand = nsNorm(text);
    if (!cand) return out;
    nsMarkersIn(cand, NS_CONFLICT_ROLES).concat(nsMarkersIn(cand, NS_REGION_MARKERS)).forEach(function (m) { if (!g.refConf[m] && out.indexOf(m) < 0) out.push(m); });
    return out;
  }
  function nsEscapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function nsHasBinding(g, candNorm) {
    if (!g || !candNorm) return false;
    try {
      var re = new RegExp(nsEscapeRe(g.kNorm) + '\\s?(?:' + NS_BINDING_ROLES.map(nsEscapeRe).join('|') + ')');
      return re.test(candNorm);
    } catch (e) { return false; }
  }
  function nsTextOf(n) { return n ? ((n.title || '') + ' ' + (n.snippet || '') + ' ' + (n.koTitle || '')) : ''; }
  function nsIsNamesake(g, text) {
    if (!g) return false;
    var cand = nsNorm(text);
    if (!cand || cand.indexOf(g.kNorm) < 0) return false;
    if (nsOverlap(g, text) > 0) return false;
    return nsConflict(g, text).length > 0;
  }
  function nsFilterNews(g, items, nowMs) {
    var arr = items || [];
    if (!g || !g.tokens.length || !arr.length) return { kept: arr.slice(), removed: [] };
    var newest = 0;
    arr.forEach(function (n) { var t = Number(n && n.pubTime || 0); if (t > newest) newest = t; });
    var anchor = newest > 0 ? newest : nowMs;
    var active = g.refPerson;
    if (!active) { for (var b = 0; b < arr.length; b++) { if (nsHasBinding(g, nsNorm(nsTextOf(arr[b])))) { active = true; break; } } }
    var kept = [], removed = [];
    arr.forEach(function (n) {
      if (!n) return;
      var text = nsTextOf(n);
      var ov = nsOverlap(g, text);
      var drop = false;
      if (active && ov === 0 && nsIsNamesake(g, text)) drop = true;
      if (!drop && Number(n.pubTime || 0) > 0 && anchor > 0 && (anchor - Number(n.pubTime)) >= NS_STALE_GAP_MS && ov === 0) drop = true;
      if (drop) removed.push(n); else kept.push(n);
    });
    if (!kept.length) return { kept: arr.slice(), removed: [] };
    return { kept: kept, removed: removed };
  }
  function nsFilterText(g, md) {
    if (!md || !g || !g.refPerson) return md;
    var lines = String(md).split('\n');
    var sections = [], cur = null, removed = false;
    for (var i = 0; i < lines.length; i++) {
      var t = lines[i].trim();
      if (!t) continue;
      if (t.charAt(0) === '#') { cur = { header: t, lines: [] }; sections.push(cur); continue; }
      if (!cur) { cur = { header: null, lines: [] }; sections.push(cur); }
      var body = t.replace(/^[•\-·*]\s*/, '').replace(/\*\*/g, '');
      if (nsOverlap(g, body) === 0 && nsConflict(g, body).length > 0) { removed = true; continue; }
      cur.lines.push(t);
    }
    if (!removed) return md;
    var parts = [];
    sections.forEach(function (s) {
      if (!s.lines.length) return;
      parts.push((s.header ? s.header + '\n' : '') + s.lines.join('\n'));
    });
    return parts.length ? parts.join('\n\n') : md;
  }
  /** 상세 화면 문맥(실제 핵심 제목·짧은 제목·요약·최신 대표 기사 제목)으로 동명이인 가드를 만든다. 적용 대상이 아니면 null. */
  function namesakeGuardForDetail(st, d) {
    if (!st || !d) return null;
    var kw = st.keyword || d.keyword || (d.item && d.item.keyword) || '';
    if (!nsLooksLikePersonName(kw)) return null;
    var texts = [];
    function push(x) { var t = (x == null ? '' : String(x)).trim(); if (t) texts.push(t); }
    push(d.headline);
    var te = titleEntryFor(catsKey(st.scope, st.country), kw);
    if (te) { push(te.headline); push(te.shortTitle); }
    push(d.item && d.item.summary);
    push(d.whyKo);
    push(d.koTitle);
    var all = (d.apiNews || []).concat(d.rssNews || []);
    var anchor = null, best = 0;
    all.forEach(function (n) { if (n && n.title && Number(n.pubTime || 0) > best) { best = Number(n.pubTime || 0); anchor = n; } });
    if (!anchor) { for (var i = 0; i < all.length; i++) { if (all[i] && all[i].title) { anchor = all[i]; break; } } }
    if (anchor) push(anchor.title);
    var g = nsGuard(kw, texts);
    if (!g) return null;
    var active = g.refPerson;
    if (!active) { for (var j = 0; j < all.length; j++) { if (nsHasBinding(g, nsNorm(nsTextOf(all[j])))) { active = true; break; } } }
    return active ? g : null;
  }
  function computeNamesakeView(st, d) {
    var g = namesakeGuardForDetail(st, d);
    if (!g) return null;
    var now = Date.now();
    var af = nsFilterNews(g, d.apiNews || [], now);
    var rf = nsFilterNews(g, d.rssNews || [], now);
    return { guard: g, apiNews: af.kept, rssNews: rf.kept };
  }
  function namesakeTextFor(st, d, text) {
    if (!text) return text;
    var g = namesakeGuardForDetail(st, d);
    if (!g) return text;
    return nsFilterText(g, text);
  }
  /** 동명이인 가드가 켜졌을 때 대표 사진이 남은 관련 기사(또는 대표 기사)에서 온 것인지 확인. 아니면 사진 숨김. */
  function photoAllowedForNamesake(st, p) {
    var v = st && st._nsView;
    if (!v) return true;
    var u = safeHttpUrl((p && p.articleUrl) || '');
    if (!u) return false;
    var kept = (v.apiNews || []).concat(v.rssNews || []);
    for (var i = 0; i < kept.length; i++) if (safeHttpUrl(kept[i] && kept[i].url) === u) return true;
    var d = st.detail || {};
    if (u === safeHttpUrl(d.articleUrl || '')) return true;
    if (d.item && u === safeHttpUrl(d.item.url || '')) return true;
    return false;
  }

  function newsRowHtml(n, showOrig) {
    var title = (!showOrig && n.koTitle) ? n.koTitle : n.title;
    var meta = (n.source || '').trim() || hostOf(n.url);
    return '<button class="news-row" data-url="' + esc(n.url || '') + '">' +
      '<span class="news-left"><span class="news-title">' + esc(title) + '</span>' +
      (meta ? '<span class="news-meta">' + esc(meta) + '</span>' : '') + '</span>' +
      '<span class="chev">›</span></button>';
  }

  function buildDetailActionsHtml() {
    var st = S.detail;
    var d = st.detail;
    var searchKw = st.keyword || (d.item && d.item.keyword) || '';
    var articleUrl = d.articleUrl || '';
    var h = '<div class="detail-actions">';
    if (articleUrl) h += '<button class="action-btn primary" data-action="article">기사 보기</button>';
    h += '<button class="action-btn" data-action="naver">네이버 검색</button>';
    h += '<button class="action-btn" data-action="google">구글 검색</button>';
    h += '</div>';
    // searchKw 는 렌더 후 액션 핸들러에서 S.detail.keyword 를 사용한다.
    void searchKw;
    return h;
  }

  function renderDetail() {
    var st = S.detail;
    if (!st) return;
    var scrollEl = $('detail-scroll');
    var prevScroll = scrollEl ? scrollEl.scrollTop : 0;
    renderDetailShell();
    var sc = $('detail-scroll');
    if (sc) sc.scrollTop = prevScroll;
    renderDetailPhoto();
  }

  function renderDetailPhoto() {
    var st = S.detail;
    if (!st) return;
    var slot = $('detail-photo-slot');
    if (!slot) return;
    var p = st.photo;
    if (!p || !p.dataUri) { slot.innerHTML = ''; return; }
    // v2.0.16 – 동명이인 가드가 켜졌는데 사진이 남은 관련 기사 밖(예: 충북도 노조위원장 기사 ggilbo.com)에서 왔으면 숨긴다.
    if (st.detail && !photoAllowedForNamesake(st, p)) { slot.innerHTML = ''; return; }
    var clickable = !!(p.articleUrl && /^https?:\/\//i.test(p.articleUrl));
    var cap = (p.label || '관련 사진') + (clickable ? '  ›' : '');
    slot.innerHTML = '<' + (clickable ? 'button' : 'div') + ' class="photo-card"' + (clickable ? ' data-url="' + esc(p.articleUrl) + '"' : '') + '>' +
      '<img src="' + esc(p.dataUri) + '" alt="관련 사진">' +
      '<span class="photo-cap">' + esc(cap) + '</span>' +
      '</' + (clickable ? 'button' : 'div') + '>';
  }

  // detail sheet delegated events
  $('detail-sheet').addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.closest('#detail-close')) { closeSheet(); return; }
    if (t.closest('#detail-share')) { onShareDetail(); return; }
    if (t.closest('#detail-copy-link')) { onCopyShareLink(); return; }
    if (t.closest('#detail-orig-toggle')) {
      var st = S.detail;
      if (!st) return;
      st.showOriginal = !st.showOriginal;
      renderDetail();
      return;
    }
    if (t.closest('#btn-copy-summary')) {
      var st2 = S.detail;
      if (st2 && st2.detail) {
        var d2 = st2.detail;
        var rawCopy = st2.showOriginal ? (d2.summaryOrig || d2.summaryKo || '') : (d2.summaryKo || '');
        var kwCopy = st2.keyword || d2.keyword || (d2.item && d2.item.keyword) || '';
        var kwCopyAll = [kwCopy || '', d2.koTitle || ''].join(' ').trim();
        var processedCopy = sumProcessSummary(rawCopy, kwCopyAll);
        processedCopy = namesakeTextFor(st2, d2, processedCopy);
        if (!st2.showOriginal && processedCopy) processedCopy = sumLocalizeNames(processedCopy, kwCopy, d2.koTitle || '');
        copyText(sumToPlain(processedCopy) || d2.summaryPlain || '');
      }
      return;
    }
    // v2.0.5 – 상세 내용 분석 버튼 · 접기 · 상세 분석 복사 · 참고 기사 링크
    if (t.closest('#btn-deep-analysis')) { toggleDeepAnalysis(); return; }
    if (t.closest('#btn-collapse-deep')) {
      var stD = S.detail;
      if (stD && stD.deep && stD.deep.data) { stD.deep.open = false; renderDetail(); }
      return;
    }
    if (t.closest('#btn-copy-deep')) { copyDeepAnalysis(); return; }
    var deepSrc = t.closest('.deep-source');
    if (deepSrc && deepSrc.getAttribute('data-url')) { call('openExternalUrl', deepSrc.getAttribute('data-url')); return; }
    var photo = t.closest('.photo-card');
    if (photo && photo.getAttribute('data-url')) { call('openExternalUrl', photo.getAttribute('data-url')); return; }
    var newsRow = t.closest('.news-row');
    if (newsRow && newsRow.getAttribute('data-url')) { call('openExternalUrl', newsRow.getAttribute('data-url')); return; }
    var act = t.closest('[data-action]');
    if (act) {
      var st3 = S.detail;
      if (!st3) return;
      var kw = st3.keyword || '';
      var a = act.getAttribute('data-action');
      if (a === 'article' && st3.detail && st3.detail.articleUrl) call('openExternalUrl', st3.detail.articleUrl);
      else if (a === 'naver') call('openExternalUrl', 'https://search.naver.com/search.naver?query=' + encodeURIComponent(kw));
      else if (a === 'google') call('openExternalUrl', 'https://www.google.com/search?q=' + encodeURIComponent(kw));
      return;
    }
  });

  // ---------------------------------------------------------------- update check (30분 TTL + visibility/focus)
  function updateDownloadUrl() {
    var r = S.update.result;
    if (r && r.downloadUrl) return r.downloadUrl;
    if (r && r.releasePage) return r.releasePage;
    return 'https://github.com/Eastmary-creator/silgum-widget/releases/latest';
  }

  function applyUpdateBanner() {
    var r = S.update.result;
    var banner = $('update-banner');
    var cur = S.appInfo && S.appInfo.versionName ? S.appInfo.versionName : '';
    var show = !!(r && r.ok && r.hasUpdate && r.latestVersion && (!cur || compareVersions(r.latestVersion, cur) > 0));
    if (show) {
      var v = String(r.latestVersion).replace(/^[vV]/, '');
      banner.innerHTML = '새 버전 v' + esc(v) + ' 있음 · 바로 받기<span class="chev">›</span>';
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  function compareVersions(a, b) {
    function parse(v) {
      var s = String(v == null ? '' : v).trim().replace(/^[vV]/, '');
      s = s.split(/[-+ ]/)[0];
      if (!s) return [0];
      return s.split('.').map(function (p) { var m = /^\d+/.exec(p.trim()); return m ? parseInt(m[0], 10) : 0; });
    }
    var va = parse(a), vb = parse(b);
    var n = Math.max(va.length, vb.length);
    for (var i = 0; i < n; i++) {
      var x = i < va.length ? va[i] : 0, y = i < vb.length ? vb[i] : 0;
      if (x !== y) return x < y ? -1 : 1;
    }
    return 0;
  }

  function refreshUpdate(force) {
    // v2.0.13 – 상대방 공유 카드 뷰(#s=...)에서는 앱 데이터·업데이트 확인을 부르지 않는다.
    if (shareViewActive) return Promise.resolve(null);
    // 30분 TTL: 복귀(visibilitychange/focus/네이티브 onResume) 때마다 불려도 30분이 지나지 않았으면 캐시를 쓴다.
    if (!force && S.update.result && S.update.checkedAt && Date.now() - S.update.checkedAt < UPDATE_TTL_MS) {
      applyUpdateBanner();
      renderSettingsUpdateState();
      return Promise.resolve(S.update.result);
    }
    if (!force && !S.update.result && S.update.checkedAt && Date.now() - S.update.checkedAt < UPDATE_TTL_MS) {
      return Promise.resolve(null); // 최근 확인 실패 직후 과도한 재확인 방지
    }
    if (S.updateBusy) return Promise.resolve(null);
    S.updateBusy = true;
    renderSettingsUpdateState();
    return call('checkUpdate', force ? '1' : '0').then(function (res) {
      S.updateBusy = false;
      if (res && res.ok) {
        S.update.result = res;
        S.update.error = '';
        S.update.checkedAt = res.checkedAt || Date.now();
      } else {
        S.update.error = (res && res.error) || '확인하지 못했어요';
        S.update.checkedAt = Date.now();
      }
      applyUpdateBanner();
      renderSettingsUpdateState();
      return res;
    }, function (err) {
      S.updateBusy = false;
      S.update.error = String(err);
      renderSettingsUpdateState();
      return null;
    });
  }

  function renderSettingsUpdateState() {
    if (!$('settings-sheet').classList.contains('open')) return;
    var el = $('set-update-result');
    var btn = $('btn-check-update');
    var getBtn = $('btn-get-update');
    var notes = $('set-update-notes');
    if (!el || !btn) return;
    if (S.updateBusy) {
      btn.disabled = true; btn.textContent = '확인 중…';
      el.className = 'set-result'; el.textContent = 'GitHub 릴리즈를 확인하는 중…';
      if (getBtn) getBtn.hidden = true;
      if (notes) notes.textContent = '';
      return;
    }
    btn.disabled = false; btn.textContent = '업데이트 확인';
    var r = S.update.result;
    var cur = S.appInfo && S.appInfo.versionName ? S.appInfo.versionName : '';
    if (S.update.error) {
      el.className = 'set-result err';
      el.textContent = '✗ 확인하지 못했어요' + (S.update.error ? ' (' + S.update.error + ')' : '');
      if (getBtn) getBtn.hidden = true;
      if (notes) notes.textContent = '';
      return;
    }
    if (!r) {
      el.className = 'set-result'; el.textContent = '';
      if (getBtn) getBtn.hidden = true;
      if (notes) notes.textContent = '';
      return;
    }
    var has = r.hasUpdate && (!cur || compareVersions(r.latestVersion, cur) > 0);
    if (has) {
      el.className = 'set-result';
      el.textContent = '새 버전 v' + String(r.latestVersion).replace(/^[vV]/, '') + ' 있음';
      if (getBtn) getBtn.hidden = false;
      if (notes) notes.textContent = r.notes || '';
    } else {
      el.className = 'set-result ok';
      el.textContent = '✓ 최신 버전입니다 (v' + cur + ')';
      if (getBtn) getBtn.hidden = true;
      if (notes) notes.textContent = '';
    }
  }

  // ---------------------------------------------------------------- settings sheet
  function openSettings() {
    S.settingsOpen = true;
    renderSettings();
    openSheet('settings');
  }

  function renderSettings() {
    var s = S.settings || {};
    var w = s.widget || { theme: 'dark', fontLevel: 2, alphaPercent: 80 };
    var info = S.appInfo || {};
    var appVer = info.versionName || '2.0.2';
    var h = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="설정">' +
      '<div class="sheet-handle"></div>' +
      '<div class="settings-head"><div class="sheet-title">설정</div><button class="close-btn" id="settings-close" aria-label="닫기">✕</button></div>' +
      '<div class="sheet-scroll">' +

      '<div class="set-section">' +
      '<div class="set-title">앱 버전 / 업데이트</div>' +
      '<div class="set-row"><span class="set-label">앱 버전</span><span class="set-value">v' + esc(appVer) + '</span></div>' +
      '<div class="set-row"><span class="set-label">웹 UI 버전</span><span class="set-value">' + esc(WEB_UI_VERSION) + '</span></div>' +
      '<div class="set-buttons"><button id="btn-check-update">업데이트 확인</button><button id="btn-get-update" class="primary" hidden>업데이트 받기</button></div>' +
      '<div class="set-result" id="set-update-result"></div>' +
      '<div class="set-note" id="set-update-notes"></div>' +
      '<div class="set-note">웹 화면은 GitHub Pages 에서 바로 내려받으므로, 대부분의 변경은 앱을 다시 설치하지 않아도 자동으로 반영돼요.</div>' +
      '</div>' +

      '<div class="set-section">' +
      '<div class="set-title">화면</div>' +
      '<div class="seg-label">테마</div>' +
      '<div class="segmented" id="seg-theme">' +
      '<button data-v="auto"' + (s.darkMode === 'auto' ? ' class="selected"' : '') + '>자동</button>' +
      '<button data-v="light"' + (s.darkMode === 'light' ? ' class="selected"' : '') + '>라이트</button>' +
      '<button data-v="dark"' + (s.darkMode === 'dark' ? ' class="selected"' : '') + '>다크</button>' +
      '</div>' +
      '<div class="seg-label">시작 탭</div>' +
      '<div class="segmented" id="seg-tab">' +
      '<button data-v="domestic"' + (s.defaultTab === 'domestic' ? ' class="selected"' : '') + '>국내</button>' +
      '<button data-v="overseas"' + (s.defaultTab === 'overseas' ? ' class="selected"' : '') + '>해외</button>' +
      '</div>' +
      '</div>' +

      '<div class="set-section">' +
      '<div class="set-title">홈 화면 위젯</div>' +
      '<div class="seg-label">위젯 테마</div>' +
      '<div class="segmented" id="seg-wtheme">' +
      '<button data-v="dark"' + (w.theme === 'dark' ? ' class="selected"' : '') + '>다크</button>' +
      '<button data-v="light"' + (w.theme === 'light' ? ' class="selected"' : '') + '>라이트</button>' +
      '<button data-v="auto"' + (w.theme === 'auto' ? ' class="selected"' : '') + '>자동</button>' +
      '</div>' +
      '<div class="seg-label">위젯 글자 크기 · ' + esc(fontLabel(w.fontLevel)) + '</div>' +
      '<div class="range-row"><input type="range" id="range-font" min="0" max="4" step="1" value="' + esc(w.fontLevel) + '"><span class="range-val" id="range-font-val">' + esc(fontLabel(w.fontLevel)) + '</span></div>' +
      '<div class="seg-label">위젯 배경 투명도 · ' + esc(100 - Number(w.alphaPercent || 0)) + '% 투명</div>' +
      '<div class="range-row"><input type="range" id="range-alpha" min="0" max="100" step="5" value="' + esc(w.alphaPercent) + '"><span class="range-val" id="range-alpha-val">' + esc(w.alphaPercent) + '%</span></div>' +
      '<div class="set-note">위젯은 30분마다 자동 갱신되고, 항목을 탭하면 이 앱에서 해당 키워드의 ✨ 핵심 요약이 바로 열려요. 4×2 위젯은 1~10위, 세로로 키우면 1~20위까지 보여 줘요.</div>' +
      '<button class="wide-btn plain" id="btn-widget-settings">홈 화면 위젯 설정 열기</button>' +
      '</div>' +

      '<div class="set-section">' +
      '<div class="set-title">API 설정</div>' +
      '<div class="set-row"><span class="set-label">네이버 API HUB (검색어트렌드·뉴스)</span><span class="status-chip' + (s.hasNaverKeys ? ' on' : '') + '">' + (s.hasNaverKeys ? '사용 중' : '미설정') + '</span></div>' +
      '<div class="set-row"><span class="set-label">Gemini AI 요약</span><span class="status-chip' + (s.hasGeminiKey ? ' on' : '') + '">' + (s.hasGeminiKey ? '사용 중' : '미설정') + '</span></div>' +
      '<button class="wide-btn" id="btn-key-settings">네이버 API · Gemini 키 설정</button>' +
      '<button class="wide-btn plain" id="btn-test-gemini">Gemini 연결 테스트</button>' +
      '<div class="set-result" id="gemini-test-result"></div>' +
      '<div class="set-note">국내 실검은 한글 검색어만 보여 주고, 구글 트렌드는 시그널·네이트·네이버 뉴스와 겹칠 때 교차 검증(+)으로 반영해요. ' +
      '키를 넣지 않아도 시그널·네이트·네이버 뉴스로 기본 작동해요. 키는 기기 안에만 저장되고 웹 화면으로는 전달되지 않아요.</div>' +
      '</div>' +

      '</div></div>';
    $('settings-sheet').innerHTML = h;
    renderSettingsUpdateState();
    if (S.geminiTest) renderGeminiTestResult(S.geminiTest);
  }

  // ---------------------------------------------------------------- v2.0.4 – Gemini 연결 테스트
  function renderGeminiTestResult(r) {
    var el = $('gemini-test-result');
    if (!el || !r) return;
    if (r.ok) {
      el.className = 'set-result ok';
      el.textContent = '✓ 연결 성공 · 모델 ' + (r.model || '-') + ' · HTTP ' + (r.httpCode || 200) + (r.ms ? ' · ' + r.ms + 'ms' : '');
    } else {
      var errText = r.error || '';
      var hasCode = errText.indexOf('HTTP ') === 0;
      el.className = 'set-result';
      el.textContent = '✗ 연결 실패' + (r.model ? ' · 모델 ' + r.model : '') + (!hasCode && r.httpCode ? ' · HTTP ' + r.httpCode : '') + (errText ? ' · ' + errText : '');
    }
  }
  function runGeminiTest() {
    var el = $('gemini-test-result');
    if (!S.settings || !S.settings.hasGeminiKey) {
      S.geminiTest = { ok: false, httpCode: 0, model: '', error: 'Gemini API 키가 설정되지 않았어요. 먼저 키 설정에서 입력해 주세요.' };
      renderGeminiTestResult(S.geminiTest);
      return;
    }
    if (IS_DEMO) {
      S.geminiTest = { ok: false, httpCode: 0, model: '', error: '앱(APK)에서만 Gemini 연결 테스트를 할 수 있어요.' };
      renderGeminiTestResult(S.geminiTest);
      return;
    }
    var btn = $('btn-test-gemini');
    if (S.geminiTesting) return;
    S.geminiTesting = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Gemini 연결 테스트 중…'; }
    if (el) { el.className = 'set-result'; el.textContent = 'Gemini에 연결해 보는 중…'; }
    call('testGemini').then(function (r) {
      S.geminiTesting = false;
      var res = r || { ok: false, error: '응답이 없어요' };
      S.geminiTest = res;
      var b2 = $('btn-test-gemini');
      if (b2) { b2.disabled = false; b2.textContent = 'Gemini 연결 테스트'; }
      if (S.sheetOpen === 'settings' && $('gemini-test-result')) renderGeminiTestResult(res);
    }, function (err) {
      S.geminiTesting = false;
      S.geminiTest = { ok: false, error: String(err || '테스트에 실패했어요') };
      var b2 = $('btn-test-gemini');
      if (b2) { b2.disabled = false; b2.textContent = 'Gemini 연결 테스트'; }
      if (S.sheetOpen === 'settings' && $('gemini-test-result')) renderGeminiTestResult(S.geminiTest);
    });
  }

  function fontLabel(level) {
    return ['매우 작음', '작음', '보통', '큼', '매우 큼'][Math.max(0, Math.min(4, Number(level) || 0))] || '보통';
  }

  function saveSettings(patch) {
    var next = {
      darkMode: S.settings.darkMode,
      defaultTab: S.settings.defaultTab,
      overseasShowOriginal: S.settings.overseasShowOriginal,
      widget: Object.assign({}, S.settings.widget)
    };
    if (patch.widget) next.widget = Object.assign({}, next.widget, patch.widget);
    Object.keys(patch).forEach(function (k) { if (k !== 'widget') next[k] = patch[k]; });
    return call('saveSettings', JSON.stringify(next)).then(function (res) {
      if (res && res.ok && res.settings) {
        var prevNaver = S.settings.hasNaverKeys;
        S.settings = res.settings;
        applyTheme();
        var cur = $('settings-sheet');
        if (cur.classList.contains('open') && S.sheetOpen === 'settings') {
          var scrollEl = cur.querySelector('.sheet-scroll');
          var top = scrollEl ? scrollEl.scrollTop : 0;
          renderSettings();
          var sc2 = cur.querySelector('.sheet-scroll');
          if (sc2) sc2.scrollTop = top;
        }
        if (prevNaver !== S.settings.hasNaverKeys) loadTrends('domestic', '', true);
        updateHeader();
      }
      return res;
    });
  }

  var saveTimer = null;
  function saveSettingsDebounced(patch, delay) {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; saveSettings(patch); }, delay || 250);
  }

  $('settings-sheet').addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.closest('#settings-close')) { closeSheet(); return; }
    if (t.closest('#btn-check-update')) {
      if (!S.updateBusy) refreshUpdate(true);
      return;
    }
    if (t.closest('#btn-get-update')) { call('openExternalUrl', updateDownloadUrl()); return; }
    if (t.closest('#btn-widget-settings')) { call('openWidgetSettings'); return; }
    if (t.closest('#btn-key-settings')) { call('openKeySettings'); return; }
    if (t.closest('#btn-test-gemini')) { runGeminiTest(); return; }
    var seg = t.closest('#seg-theme button');
    if (seg) { saveSettings({ darkMode: seg.getAttribute('data-v') }); return; }
    var segTab = t.closest('#seg-tab button');
    if (segTab) { saveSettings({ defaultTab: segTab.getAttribute('data-v') }); return; }
    var segW = t.closest('#seg-wtheme button');
    if (segW) { saveSettings({ widget: { theme: segW.getAttribute('data-v') } }); return; }
  });
  $('settings-sheet').addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.id === 'range-font') {
      var lvl = parseInt(t.value, 10) || 0;
      var lbl = $('range-font-val'); if (lbl) lbl.textContent = fontLabel(lvl);
      saveSettingsDebounced({ widget: { fontLevel: lvl } }, 350);
    } else if (t.id === 'range-alpha') {
      var val = parseInt(t.value, 10) || 0;
      var v = $('range-alpha-val'); if (v) v.textContent = val + '%';
      saveSettingsDebounced({ widget: { alphaPercent: val } }, 350);
    }
  });

  // ---------------------------------------------------------------- global hooks from native shell
  window.__silgumNativeResume = function () {
    // MainActivity.onResume → 30분 캐시 업데이트 재확인 (visibilitychange 와 같은 함수, TTL 로 중복 방지)
    refreshUpdate(false);
  };
  window.__silgumSettingsChanged = function () {
    call('getSettings').then(function (res) {
      if (res && res.ok && res.settings) {
        var prevNaver = S.settings.hasNaverKeys;
        S.settings = res.settings;
        applyTheme();
        if (S.settingsOpen) {
          var cur = $('settings-sheet');
          var scrollEl = cur.querySelector('.sheet-scroll');
          var top = scrollEl ? scrollEl.scrollTop : 0;
          renderSettings();
          var sc2 = cur.querySelector('.sheet-scroll');
          if (sc2) sc2.scrollTop = top;
        }
        if (prevNaver !== S.settings.hasNaverKeys) loadTrends('domestic', '', true);
        updateHeader();
      }
    });
  };

  var pendingOpen = null;
  function openKeywordFromLink(keyword, scope, country) {
    if (!keyword) return;
    var now = Date.now();
    if (S.lastOpenKeyword.kw === keyword && now - S.lastOpenKeyword.at < 800) return;
    S.lastOpenKeyword = { kw: keyword, at: now };
    pendingOpen = { keyword: keyword, scope: scope || 'domestic', country: country || '' };
    maybePendingKeywordAfterLoad();
  }
  window.__silgumOpenKeyword = function (keyword, scope, country) {
    openKeywordFromLink(keyword, scope, country);
  };

  function maybePendingKeywordAfterLoad() {
    if (!pendingOpen) return;
    var p = pendingOpen;
    if (p.scope === 'overseas') {
      var geo = p.country || 'US';
      var r = S.overseas[geo];
      if (!r || !r.items || !r.items.length) { loadTrends('overseas', geo, false); return; }
      if (S.tab !== 'overseas' || S.geo !== geo) { S.geo = geo; S.tab = 'overseas'; applyTabStyles(); applyChipStyles(); renderOverseas(); updateHeader(); }
      var found = findTrend(r.items, p.keyword);
      pendingOpen = null;
      if (found) openDetail(found.keyword, found, { scope: 'overseas', country: geo, contextLabel: (GEO_LABELS[geo] || geo) + ' · Google Trends' });
      else openDetail(p.keyword, { keyword: p.keyword }, { scope: 'overseas', country: geo });
      return;
    }
    var d = S.domestic;
    if (!d || !d.items || !d.items.length) return; // 로딩 후 다시 호출된다
    var item = findTrend(d.items, p.keyword);
    pendingOpen = null;
    if (S.tab !== 'domestic') { S.tab = 'domestic'; applyTabStyles(); renderDomestic(); updateHeader(); }
    if (item) openDetail(item.keyword, item, { scope: 'domestic', contextLabel: '' });
    else loadTrends('domestic', '', false).then(function () {
      var d2 = S.domestic;
      var it2 = d2 && d2.items ? findTrend(d2.items, p.keyword) : null;
      if (it2) openDetail(it2.keyword, it2, { scope: 'domestic', contextLabel: '' });
      else openDetail(p.keyword, { keyword: p.keyword }, { scope: 'domestic' });
    });
  }
  function findTrend(items, kw) {
    if (!items || !kw) return null;
    for (var i = 0; i < items.length; i++) if (items[i].keyword === kw) return items[i];
    for (var j = 0; j < items.length; j++) {
      if (items[j].keyword && (items[j].keyword.indexOf(kw) >= 0 || kw.indexOf(items[j].keyword) >= 0)) return items[j];
    }
    return null;
  }

  // ---------------------------------------------------------------- wiring
  function wire() {
    $('tab-domestic').addEventListener('click', function () { setTab('domestic'); });
    $('tab-overseas').addEventListener('click', function () { setTab('overseas'); });
    $('btn-refresh').addEventListener('click', function () {
      var b = $('btn-refresh');
      b.classList.add('spinning');
      var p = refreshCurrent(true);
      Promise.resolve(p).then(function () { setTimeout(function () { b.classList.remove('spinning'); }, 300); }, function () { b.classList.remove('spinning'); });
    });
    $('btn-settings').addEventListener('click', openSettings);
    $('btn-orig-toggle').addEventListener('click', function () {
      S.showOriginal = !S.showOriginal;
      updateOrigToggle();
      renderOverseas();
    });
    $('update-banner').addEventListener('click', function () { call('openExternalUrl', updateDownloadUrl()); });
    $('rows').addEventListener('click', onRowsClick);
    $('naver-rows').addEventListener('click', onRowsClick);
    $('cat-tabs').addEventListener('click', function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-cat]') : null;
      if (el) selectCat(el.getAttribute('data-cat'));
    });
    $('scrim').addEventListener('click', closeSheet);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') refreshUpdate(false);
    });
    window.addEventListener('focus', function () { refreshUpdate(false); });
    // v2.0.13 – 주소의 #s=... 공유 링크가 바뀌면 공유 카드 뷰로 전환한다.
    window.addEventListener('hashchange', function () {
      var sc = shareCodeFromHash();
      if (sc !== null) { startShareView(sc); return; }
      if (shareViewActive) {
        hideShareView();
        if (!normalAppStarted) startNormalApp();
      }
    });
  }

  // ---------------------------------------------------------------- init
  function init() {
    wire();
    // v2.0.13 – 공유 링크(#s=...)로 열었으면 앱 목록을 부르지 않고 상대방용 단일 실검 카드 뷰만 보여 준다.
    var shareCode = shareCodeFromHash();
    if (shareCode !== null) { startShareView(shareCode); return; }
    startNormalApp();
  }

  function startNormalApp() {
    if (normalAppStarted) return;
    normalAppStarted = true;
    if (IS_DEMO) {
      $('demo-banner').hidden = false;
      buildDemoGeoData();
    }
    applyTabStyles();
    buildGeoChips();
    applyChipStyles();
    updateOrigToggle();

    var boot = Promise.resolve();
    if (!IS_DEMO) {
      boot = call('getSettings').then(function (res) {
        if (res && res.ok && res.settings) {
          S.settings = res.settings;
          if (S.settings.overseasShowOriginal) S.showOriginal = true;
        }
        applyTheme();
        updateOrigToggle();
        return call('getAppInfo').then(function (info) {
          if (info && info.ok) {
            S.appInfo = info;
            $('footer').textContent = '광고 없음 · 시그널 · 네이트 · Naver News · Google Trends 교차검증 · v' + (info.versionName || '2.0.5') + ' · ' + WEB_UI_VERSION;
            if (info.update && info.update.checkedAt) {
              S.update.result = info.update.ok ? info.update : null;
              S.update.checkedAt = info.update.checkedAt;
              if (!info.update.ok) S.update.error = info.update.error || '';
              applyUpdateBanner();
            } else {
              refreshUpdate(false);
            }
          }
        });
      });
    } else {
      S.settings = Demo.settings();
      applyTheme();
      S.appInfo = Demo.appInfo();
      call('getAppInfo').then(function (info) {
        if (info && info.ok) { S.appInfo = info; applyUpdateBanner(); S.update.checkedAt = Date.now(); }
      });
    }

    boot.then(function () {
      // 시작 탭: 설정의 기본 탭
      S.tab = S.settings.defaultTab === 'overseas' ? 'overseas' : 'domestic';
      applyTabStyles();
      updateHeader();
      if (S.tab === 'domestic') loadTrends('domestic', '', false);
      else loadTrends('overseas', S.geo, false);
      // 위젯 딥링크로 열렸으면 글자 그대로 받아 온다(이미 onPageFinished 가 전달했으면 빈 값).
      return call('getLaunchKeyword');
    }).then(function (res) {
      if (res && res.ok && res.keyword) openKeywordFromLink(res.keyword, res.scope || 'domestic', res.country || '');
    });
  }

  // ---------------------------------------------------------------- demo bridge (브라우저 단독 미리보기)
  function svgPhoto(title) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#4F46E5"/><stop offset="55%" stop-color="#2563EB"/><stop offset="100%" stop-color="#0EA5E9"/></linearGradient></defs>' +
      '<rect width="800" height="450" fill="url(#g)"/>' +
      '<circle cx="660" cy="90" r="140" fill="rgba(255,255,255,0.12)"/>' +
      '<circle cx="120" cy="400" r="180" fill="rgba(255,255,255,0.08)"/>' +
      '<text x="50%" y="46%" text-anchor="middle" fill="rgba(255,255,255,0.92)" font-family="sans-serif" font-size="34" font-weight="700">' + esc(title) + '</text>' +
      '<text x="50%" y="58%" text-anchor="middle" fill="rgba(255,255,255,0.7)" font-family="sans-serif" font-size="20">미리보기용 대표 사진</text>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  var now = Date.now();
  var DEMO_CATS = {
    '진도 선박 충돌 사고': '사회', '오현규 시즌 9호골 폭발!': '스포츠', '서인영, 오늘 재혼식 진행': '연예', '임혜인': '연예',
    '서인영 “오늘 교회서 스몰웨딩”…가족·지인만 초대': '연예',
    '시흥 공장 화재': '사회', '김정은 백두산 기념촬영': '국제', '프로야구 자유계약': '스포츠', '연말정산 미리보기': '경제',
    '크리스마스 연휴 날씨': '생활', '대학 정시 원서접수': '사회',
    'coach': '경제', 'weather forecast': '생활', 'norad santa tracker': '생활', 'nba christmas games': '스포츠', 'boxing day deals': '경제', 'shooting': '사회',
    '大泉洋': '연예', '年末年始 天気': '생활', '高校サッカー': '스포츠', '名探偵コナン': '연예',
    'boxing day sales': '경제', 'premier league fixtures': '스포츠'
  };
  // v2.0.12 – 해외 목록 핵심 제목 데모(이미 명확한 키워드는 넣지 않는다)
  var DEMO_OV_SHORTS = {
    'coach': '코치 연말 세일',
    'shooting': '미시시피 와플 하우스 총격 사건'
  };
  var Demo = {
    _settings: null,
    settings: function () {
      if (!this._settings) {
        this._settings = {
          darkMode: 'auto', defaultTab: 'domestic', overseasShowOriginal: false,
          widget: { theme: 'dark', fontLevel: 2, alphaPercent: 80 },
          hasNaverKeys: false, hasGeminiKey: false
        };
      }
      return JSON.parse(JSON.stringify(this._settings));
    },
    appInfo: function () {
      return {
        ok: true, versionName: '2.0.13', versionCode: 25, webUiVersion: WEB_UI_VERSION, platform: 'web-demo',
        update: {
          ok: true, hasUpdate: false, currentVersion: '2.0.13', latestVersion: '2.0.13',
          downloadUrl: 'https://github.com/Eastmary-creator/silgum-widget/releases/download/v2.0.13/silgum-widget-v2.0.13.apk',
          releasePage: 'https://github.com/Eastmary-creator/silgum-widget/releases/latest',
          notes: '', error: '', checkedAt: Date.now(), fromCache: true
        }
      };
    },
    domestic: function () {
      var items = [
        { keyword: '진도 선박 충돌 사고', rank: 1, badges: ['시그널', '네이트', '뉴스'], rising: true, summary: '전남 진도 앞바다에서 화물선과 어선이 충돌해 해경이 구조에 나섰다.', naverTrendApplied: true, naverTrend: 182.4, naverTrendChange: 24.6, koTitle: '', lang: '' },
        { keyword: '오현규 시즌 9호골 폭발!', rank: 2, badges: ['시그널', '네이트'], rising: true, summary: '스코틀랜드 무대에서 뛰는 오현규가 시즌 9호 골을 터뜨렸다.', naverTrendApplied: true, naverTrend: 140.2, naverTrendChange: 12.1, koTitle: '', lang: '' },
        { keyword: '서인영, 오늘 재혼식 진행', rank: 3, badges: ['구글', '뉴스'], rising: true, summary: '가수 서인영이 오늘 교회에서 6세 연상의 사업가와 재혼식을 올린다.', naverTrendApplied: true, naverTrend: 131.7, naverTrendChange: 8.4, koTitle: '', lang: '' },
        { keyword: '임혜인', rank: 4, badges: ['구글'], rising: false, summary: '', naverTrendApplied: true, naverTrend: 118.0, naverTrendChange: -2.2, koTitle: '', lang: '' },
        { keyword: '시흥 공장 화재', rank: 5, badges: ['시그널', '뉴스'], rising: true, summary: '경기 시흥의 한 공장에서 불이 나 소방이 진화에 나섰다.', naverTrendApplied: true, naverTrend: 111.3, naverTrendChange: 5.0, koTitle: '', lang: '' },
        { keyword: '김정은 백두산 기념촬영', rank: 6, badges: ['네이트'], rising: false, summary: '', naverTrendApplied: false, koTitle: '', lang: '' },
        { keyword: '프로야구 자유계약', rank: 7, badges: ['네이트', '뉴스'], rising: false, summary: '', naverTrendApplied: false, koTitle: '', lang: '' },
        { keyword: '연말정산 미리보기', rank: 8, badges: ['시그널'], rising: true, summary: '', naverTrendApplied: false, koTitle: '', lang: '' },
        { keyword: '크리스마스 연휴 날씨', rank: 9, badges: ['구글', '시그널'], rising: false, summary: '', naverTrendApplied: false, koTitle: '', lang: '' },
        { keyword: '대학 정시 원서접수', rank: 10, badges: ['뉴스'], rising: false, summary: '', naverTrendApplied: false, koTitle: '', lang: '' }
      ];
      var naverTop = [
        { title: '서인영 “오늘 교회서 스몰웨딩”…가족·지인만 초대', press: '연합뉴스', url: 'https://n.news.naver.com/article/001/0000000001', rank: 1 },
        { title: '진도 앞바다 선박 충돌…해경, 승선원 구조 나서', press: '뉴시스', url: 'https://n.news.naver.com/article/003/0000000002', rank: 2 },
        { title: '오현규, 시즌 9호 골 폭발…리그 득점 순위 상위권', press: '스포츠서울', url: 'https://n.news.naver.com/article/073/0000000003', rank: 3 },
        { title: '연말정산 미리보기, 12월 말까지 확인하세요', press: '한국경제', url: 'https://n.news.naver.com/article/015/0000000004', rank: 4 },
        { title: '시흥 공장 화재 진화…인명피해 없어', press: '경기일보', url: 'https://n.news.naver.com/article/251/0000000005', rank: 5 }
      ];
      return { ok: true, scope: 'domestic', updatedAt: now - 4 * 60000, sourceCount: 4, naverTrendApplied: true, naverTrendCount: 5, errors: {}, items: items, naverTop: naverTop, fromCache: true };
    },
    categoryRanking: function (c) {
      var presses = ['연합뉴스', '뉴시스', 'KBS', '한국경제', 'JTBC'];
      var items = [];
      for (var i = 1; i <= 20; i++) {
        items.push({
          rank: i, title: c + ' 인기 이슈 ' + i, keyword: c + ' 인기 이슈 ' + i,
          press: presses[(i - 1) % presses.length], url: 'https://example.com/rank/' + encodeURIComponent(c) + '/' + i,
          badges: ['뉴스']
        });
      }
      return { ok: true, category: c, source: 'demo', sourceLabel: '네이버 ' + c, updatedAt: now - 2 * 60000, fromCache: true, items: items, count: items.length };
    },
    overseasData: function () {
      function mk(geo, arr) {
        return { ok: true, scope: 'overseas', geo: geo, updatedAt: now - 6 * 60000, error: '', fromCache: true, items: arr.map(function (a, i) {
          return { keyword: a.en, koTitle: a.ko, rank: i + 1, traffic: a.traffic, lang: geo === 'JP' ? 'ja' : 'en', badges: ['구글'], rising: false, news: a.news.map(function (n) { return { title: n[0], koTitle: n[1], source: n[2], url: n[3] }; }) };
        }) };
      }
      return {
        US: mk('US', [
          { en: 'coach', ko: '코치', traffic: '5000+', news: [['Coach holiday sale draws shoppers', '코치 연말 세일, 쇼핑객 몰려', 'AP · 2시간 전', 'https://example.com/us-news-1']] },
          { en: 'weather forecast', ko: '날씨 예보', traffic: '2000+', news: [['Winter storm warning issued for Midwest', '중서부에 겨울 폭풍 경보 발령', 'NWS · 1시간 전', 'https://example.com/us-news-2']] },
          { en: 'norad santa tracker', ko: '노라드 산타 추적기', traffic: '2000+', news: [["Where's Santa? NORAD tracks his route", '산타는 어디쯤? 노라드가 이동 경로 추적', 'CNN · 30분 전', 'https://example.com/us-news-3']] },
          { en: 'nba christmas games', ko: 'NBA 크리스마스 경기', traffic: '1000+', news: [['Christmas Day NBA schedule and scores', '크리스마스 NBA 일정과 점수', 'ESPN · 1시간 전', 'https://example.com/us-news-4']] },
          { en: 'boxing day deals', ko: '박싱데이 할인', traffic: '500+', news: [['Boxing Day sales kick off across the country', '박싱데이 세일 전국에서 시작', 'Reuters · 40분 전', 'https://example.com/us-news-5']] },
          { en: 'shooting', ko: '촬영', traffic: '500+', news: [['Waffle House shooting leaves 1 dead, police respond', '와플 하우스 총격 사건으로 1명 사망, 경찰 출동', 'AP · 1시간 전', 'https://example.com/us-news-6']] }
        ]),
        JP: mk('JP', [
          { en: '大泉洋', ko: '오이즈미 요', traffic: '1000+', news: [['大泉洋×松田龍平の名コンビが帰ってくる', '오이즈미 요×마쓰다 류헤이의 명콤비가 돌아온다', 'ORICON · 2시간 전', 'https://example.com/jp-news-1']] },
          { en: '年末年始 天気', ko: '연말연시 날씨', traffic: '500+', news: [['年末年始は荒れ模様 大雪に注意', '연말연시는 험한 날씨, 대설 주의', 'NHK · 1시간 전', 'https://example.com/jp-news-2']] },
          { en: '高校サッカー', ko: '고교 축구', traffic: '500+', news: [['全国高校サッカー選手権が開幕', '전국 고교 축구 선수권 개막', 'Sports Nippon · 3시간 전', 'https://example.com/jp-news-3']] }
        ]),
        GB: mk('GB', [
          { en: 'boxing day sales', ko: '박싱데이 세일', traffic: '5000+', news: [['Boxing Day sales: what to buy and what to skip', '박싱데이 세일: 살 것과 건너뛸 것', 'BBC · 1시간 전', 'https://example.com/gb-news-1']] },
          { en: 'weather forecast', ko: '날씨 예보', traffic: '1000+', news: [['UK weather: Mild Christmas followed by rain', '영국 날씨: 포근한 크리스마스 뒤 비', 'Met Office · 2시간 전', 'https://example.com/gb-news-2']] },
          { en: 'premier league fixtures', ko: '프리미어리그 일정', traffic: '500+', news: [['Premier League Boxing Day fixtures and kick-off times', '프리미어리그 박싱데이 경기 일정', 'Sky Sports · 1시간 전', 'https://example.com/gb-news-3']] }
        ])
      };
    },
    _ov: null,
    call: function (method, args) {
      args = args || [];
      if (method === 'getSettings') return { ok: true, settings: this.settings() };
      if (method === 'saveSettings') {
        try {
          var o = JSON.parse(args[0] || '{}');
          var s = this.settings();
          ['darkMode', 'defaultTab', 'overseasShowOriginal'].forEach(function (k) { if (o[k] !== undefined) s[k] = o[k]; });
          if (o.widget) Object.assign(s.widget, o.widget);
          this._settings = s;
        } catch (e) {}
        return { ok: true, settings: this.settings() };
      }
      if (method === 'getAppInfo') return this.appInfo();
      if (method === 'checkUpdate') return this.appInfo().update;
      if (method === 'openExternalUrl') { try { window.open(args[0], '_blank', 'noopener'); } catch (e) {} return { ok: true }; }
      if (method === 'openKeySettings') { toast('앱(APK)에서만 키를 설정할 수 있어요.'); return { ok: true }; }
      if (method === 'testGemini') return { ok: false, httpCode: 0, model: '', error: '앱(APK)에서만 Gemini 연결 테스트를 할 수 있어요.' };
      if (method === 'openWidgetSettings') { toast('앱(APK)에서만 위젯 설정을 열 수 있어요.'); return { ok: true }; }
      if (method === 'getLaunchKeyword') return { ok: true, keyword: '', scope: '', country: '' };
      if (method === 'translateKeyword') return { ok: true, text: args[0], from: args[2] || 'en', to: 'ko' };
      if (method === 'getTrends') {
        if (args[0] === 'overseas') {
          if (!this._ov) { this._ov = this.overseasData(); }
          return this._ov[args[1]] || this._ov.US;
        }
        return this.domestic();
      }
      if (method === 'getKeywordDetail') {
        return this.detail(args[0] || '', args[1] || 'domestic', args[2] || '', args[3] || '', args[4] || '{}');
      }
      if (method === 'fetchCategoryRanking') {
        return this.categoryRanking(args[0] || '정치');
      }
      if (method === 'classifyKeywords') {
        var arr = [];
        try { arr = JSON.parse(args[0] || '[]'); } catch (e) { arr = []; }
        var cats = {};
        var kts = {};
        var ov = args[1] === 'overseas';
        (arr || []).forEach(function (it) {
          var k = it && it.keyword ? String(it.keyword) : '';
          if (!k) return;
          // v2.0.9 – 보충된 카테고리 인기 이슈는 그 카테고리로 분류한다.
          var pcm = k.match(/^(정치|스포츠|연예|사회|경제|IT·과학|국제|생활) 인기 이슈/);
          cats[k] = pcm ? pcm[1] : (DEMO_CATS[k] || '기타');
          // v2.0.7 – 해외 문맥 번역 제목 데모(무문맥 오역 'shooting' → '촬영' 대신 문맥 제목)
          if (ov && k === 'shooting') kts[k] = '총격 사건';
        });
        var res = { ok: true, source: 'rule', categories: cats };
        if (ov) res.koTitles = kts;
        // v2.0.12 – 해외 목록 핵심 제목(shortTitle) 데모
        if (ov) {
          var sts = {};
          Object.keys(DEMO_OV_SHORTS).forEach(function (kk) { if (cats[kk]) sts[kk] = DEMO_OV_SHORTS[kk]; });
          if (Object.keys(sts).length) res.shortTitles = sts;
        }
        return res;
      }
      if (method === 'fetchDeepAnalysis') {
        return this.deep(args[0] || '', args[1] || 'domestic', args[2] || '', args[3] || '', args[4] || '{}');
      }
      return { ok: false, error: '지원하지 않는 호출' };
    },
    deep: function (keyword, scope, country, sourceUrl, extraJson) {
      var overseas = scope === 'overseas';
      var text = '## 배경과 발단\n' +
        '**' + keyword + '** 이슈가 오늘 실시간 검색어 상위권에 오르며 관심이 커졌다. 관련 보도가 잇따라 나오면서 주요 언론사들이 배경을 함께 전했다.\n\n' +
        '## 상세 경과 및 핵심 내용\n' +
        '• 현장·당국 설명에 따르면 **핵심 내용**은 이렇다. (미리보기 데모 상세 분석)\n' +
        '• 여러 기사에서 확인된 사실과 수치가 차례로 정리됐다.\n' +
        '• 관계 기관은 추가 확인에 나섰다.\n\n' +
        '## 반응과 입장\n' +
        '• 당사자와 관계자들의 입장이 엇갈려 논란이 이어지고 있다.\n\n' +
        '## 향후 전망 및 체크포인트\n' +
        '• 추가 발표와 후속 조치가 예정돼 있어 다음 보도가 지켜볼 지점이다.';
      var sources = overseas
        ? [{ title: keyword + ' 관련 현지 보도', source: '예시뉴스', pubDate: '1시간 전', url: 'https://example.com/deep-1' }]
        : [
          { title: keyword + ' 관련 최신 기사', source: '연합뉴스', pubDate: '12.26 11:20', url: 'https://example.com/api-1' },
          { title: keyword + ' 관련 보도', source: '한국일보', pubDate: '12.26 10:40', url: 'https://example.com/rss-1' }
        ];
      void sourceUrl; void extraJson;
      return { ok: true, keyword: keyword, scope: scope, country: country, text: text, plain: deepToPlain(text),
        tag: 'AI 상세 분석', note: '', sources: sources, cached: false };
    },
    detail: function (keyword, scope, country, sourceUrl, extraJson) {
      var overseas = scope === 'overseas';
      var d = this.domestic();
      var item = null;
      if (overseas) {
        if (!this._ov) this._ov = this.overseasData();
        var r = this._ov[country] || this._ov.US;
        item = r.items.filter(function (x) { return x.keyword === keyword; })[0] || null;
      } else {
        item = d.items.filter(function (x) { return x.keyword === keyword; })[0] || null;
      }
      var extra = {};
      try { extra = JSON.parse(extraJson || '{}'); } catch (e) {}
      if (!item) {
        item = { keyword: keyword, rank: 0, badges: extra.badges || ['뉴스'], summary: extra.summary || '', traffic: '', url: sourceUrl, rising: false, naverTrendApplied: false, naverTrend: 0, naverTrendChange: 0, koTitle: extra.koTitle || '', lang: extra.lang || '' };
      }
      var isNews = !!(item.badges && item.badges.indexOf('뉴스') >= 0);
      var summaryKo = '## 핵심 요약\n' +
        '• **' + keyword + '** 관련 소식이 오늘 실시간 검색어 상위권에 올랐어요.\n' +
        '• 주요 언론사들이 잇따라 관련 기사를 내보내며 관심이 커지고 있어요.\n' +
        '## 주요 내용\n' +
        '• 현장·당국 설명에 따르면 핵심 내용은 이렇습니다. (미리보기 데모 요약)\n' +
        '• 관련 기사 제목과 출처를 아래 목록에서 바로 확인할 수 있어요.\n' +
        '• 자세한 내용은 기사 보기 버튼으로 원문을 확인해 주세요.\n' +
        '## 함께 나온 소식\n' +
        '• 비슷한 시각에 함께 언급된 키워드와 후속 보도가 이어지고 있어요.\n' +
        '• 추가 발표가 나오면 이 카드가 다음 새로고침에 반영돼요.';
      var rss = item.news && item.news.length ? item.news : [
        { title: keyword + ' 관련 주요 보도 정리', koTitle: '', source: '예시뉴스 · 1시간 전', url: 'https://example.com/news-1' },
        { title: keyword + ' 현장 영상 공개', koTitle: '', source: '예시일보 · 2시간 전', url: 'https://example.com/news-2' }
      ];
      var apiNews = overseas ? [] : [
        { title: keyword + ' 관련 최신 기사 1', source: '연합뉴스 · 12.26 11:20', url: 'https://example.com/api-1' },
        { title: keyword + ' 관련 최신 기사 2', source: '뉴시스 · 12.26 10:40', url: 'https://example.com/api-2' }
      ];
      return {
        ok: true, keyword: keyword, scope: scope, country: country,
        lang: item.lang || '', koTitle: item.koTitle || keyword, whyKo: item.summary || '', contextLabel: extra.contextLabel || '',
        // v2.0.10 – 데모에서도 모호한 키워드의 '실제 핵심 제목' 보완을 미리 볼 수 있게 한 건에 headline 을 넣는다.
        headline: keyword === '진도 선박 충돌 사고' ? '진도 앞바다 화물선·어선 충돌' : '',
        item: item, hasNaverApi: !overseas && !IS_DEMO ? false : !overseas,
        apiNews: IS_DEMO ? apiNews : [], rssNews: rss, rssTotal: rss.length,
        articleUrl: (rss[0] && rss[0].url) || item.url || '',
        summaryKo: summaryKo, summaryOrig: summaryKo, summaryPlain: summaryKo.replace(/^#+.*$/gm, '').replace(/\*\*/g, '').replace(/^[•\-·]\s*/gm, '· ').replace(/\n{2,}/g, '\n').trim(),
        summaryTag: '뉴스 정리', summaryNote: ''
      };
    }
  };

  function buildDemoGeoData() {
    Demo._ov = Demo.overseasData();
  }

  // 사진은 브릿지 콜백과 같은 형태로 데모에서 지연 전달
  var origRequest = request;
  if (IS_DEMO) {
    Demo.call = (function (base) {
      return function (method, args) {
        var res = base.call(this, method, args);
        if (method === 'getKeywordDetail' && res && res.ok) {
          var extraJson = (args && args[4]) || '{}';
          var ctxLabel = '';
          try { ctxLabel = JSON.parse(extraJson).contextLabel || ''; } catch (e) {}
          res.contextLabel = ctxLabel;
          res.actionLabel = '사진 · 예시뉴스';
        }
        return res;
      };
    })(Demo.call);
  }

  // getKeywordDetail 의 사진 콜백(__silgumPhoto)을 데모에서도 흉내 낸다: request() 가 photo 옵션을 받으면 데모에서 지연 호출.
  var demoPhotoSeq = 0;
  (function patchDemoPhoto() {
    var demoDetailCall = request;
    void demoDetailCall;
    // request() 내부에서 HAS_BRIDGE 가 false 이면 Demo.call 결과를 그대로 resolve 한다.
    // 사진 콜백은 데모에서 별도로 예약한다.
    var origOpenDetail = openDetail;
    openDetail = function (keyword, item, opts) {
      origOpenDetail(keyword, item, opts);
      if (IS_DEMO && S.detail) {
        var st = S.detail;
        var seqId = st.id;
        setTimeout(function () {
          if (!S.detail || S.detail.id !== seqId) return;
          S.detail.photo = { dataUri: svgPhoto(keyword), label: '사진 · 예시뉴스', articleUrl: 'https://example.com/news-1' };
          renderDetailPhoto();
        }, 450);
      }
    };
  })();

  // 테스트/디버그용: 요약 품질 후처리·표시용 제목 정돈 결과를 직접 확인할 수 있게 노출
  window.__silgumProcessSummary = function (raw, keyword) { return sumProcessSummary(raw, keyword); };
  // v2.0.12 – 빈 섹션(특히 '함께 나온 소식') 숨김 렌더 결과를 직접 확인할 수 있게 노출
  window.__silgumRenderSummaryHtml = function (marked) { return renderSummaryHtml(marked); };
  // v2.0.16 – 동명이인 가드 단위 테스트용 훅
  window.__silgumNamesakeGuard = function (kw, texts) { return nsGuard(kw, texts || []); };
  window.__silgumNamesakeFilterNews = function (kw, texts, items, nowMs) { var g = nsGuard(kw, texts || []); if (!g) return { kept: (items || []).slice(), removed: [] }; var af = g.refPerson ? g : g; return nsFilterNews(af, items || [], nowMs || Date.now()); };
  window.__silgumNamesakeText = function (kw, texts, md) { var g = nsGuard(kw, texts || []); return g ? nsFilterText(g, md) : md; };
  window.__silgumCleanDisplayTitle = function (title) { return cleanDisplayTitle(title); };
  window.__silgumSameEventCluster = function (a, b) { return sameEventCluster(a, b); };
  window.__silgumComputeMergedItems = function (items, key) { return computeMergedItems(items || [], key || 'domestic'); };
  window.__silgumMergedDomestic = function () { return computeMergedItems(S.domestic && S.domestic.items ? S.domestic.items : [], 'domestic'); };
  window.__silgumBackfillDomestic = function () { return (S.backfillDomestic || []).slice(); };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
