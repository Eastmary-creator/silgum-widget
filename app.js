/* 실검위젯 웹 UI (web-2.0.0)
 * - 실검위젯 v2.0.0 하이브리드 셸의 WebView 안에서 네이티브 브릿지(window.SilgumBridge)와 통신한다.
 * - 브릿지가 없는 일반 브라우저에서는 안내 배너와 함께 데모 데이터로 화면을 미리 보여 준다.
 * - 네이티브 브릿지 계약(모두 비동기, 결과는 window.__silgumResolve(reqId, jsonString)):
 *     getTrends(reqId, scope, source, force)
 *     getKeywordDetail(reqId, keyword, scope, country, sourceUrl, extraJson)  → 사진은 __silgumPhoto(reqId, json|null)
 *     translateKeyword(reqId, text, from, to)
 *     getSettings(reqId) / saveSettings(reqId, json)
 *     getAppInfo(reqId) / checkUpdate(reqId, force) / openExternalUrl(reqId, url)
 *     openKeySettings(reqId) / openWidgetSettings(reqId) / getLaunchKeyword(reqId)
 */
(function () {
  'use strict';

  var WEB_UI_VERSION = 'web-2.0.0';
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
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2200);
  }
  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('요약 내용을 복사했어요.'); }, function () { legacyCopy(text); });
    } else {
      legacyCopy(text);
    }
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      toast('요약 내용을 복사했어요.');
    } catch (e) { toast('복사하지 못했어요.'); }
  }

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
    lastOpenKeyword: { kw: '', at: 0 }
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
      if (S.tab === 'domestic') renderDomestic();
      updateHeader();
      maybePendingKeywordAfterLoad();
      return res;
    });
  }

  function refreshCurrent(force) {
    if (S.tab === 'overseas') loadTrends('overseas', S.geo, force !== false);
    else loadTrends('domestic', '', force !== false);
  }

  // ---------------------------------------------------------------- header
  function updateHeader() {
    var sub = $('subtitle');
    if (S.tab === 'domestic') {
      if (S.loadingDomestic && (!S.domestic || !S.domestic.items || !S.domestic.items.length)) sub.textContent = '불러오는 중…';
      else if (S.domestic && S.domestic.updatedAt && S.domestic.items && S.domestic.items.length) {
        sub.textContent = '기준 ' + hhmm(S.domestic.updatedAt) + ' · 소스 ' + (S.domestic.sourceCount || 0) + '개 · ' + modeLabel();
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
  function renderSkeleton() {
    var h = '';
    for (var i = 0; i < 6; i++) h += '<div class="skeleton-row"></div>';
    return h;
  }

  function renderDomestic() {
    var d = S.domestic;
    $('section-title').textContent = '실시간 통합 TOP 20';
    $('section-right').textContent = d && d.updatedAt ? '기준 ' + hhmm(d.updatedAt) : '';
    var rowsEl = $('rows'), naverSec = $('naver-section'), emptyEl = $('empty'), statusEl = $('status-line');
    if (!d || !d.items || !d.items.length) {
      rowsEl.innerHTML = S.loadingDomestic ? renderSkeleton() : '';
      naverSec.hidden = true;
      statusEl.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = S.loadingDomestic ? '실시간 검색어를 불러오는 중…' : '불러오지 못했어요.\n↻ 버튼으로 다시 시도해 주세요.';
      updateHeader();
      return;
    }
    emptyEl.hidden = true;
    var errKeys = d.errors ? Object.keys(d.errors) : [];
    if (errKeys.length) {
      statusEl.hidden = false;
      statusEl.textContent = '일부 소스가 잠시 응답하지 않아요 (' + errKeys.join(', ') + ') · 나머지 소스로 계속 보여 드려요';
    } else {
      statusEl.hidden = true;
    }
    var h = '';
    d.items.forEach(function (it, i) {
      h += '<button class="row-card" data-kind="domestic" data-idx="' + i + '">' +
        '<span class="rank' + (it.rank <= 3 ? ' top' : '') + '">' + esc(it.rank) + '</span>' +
        '<span class="row-mid">' +
        '<span class="kw">' + esc(it.keyword) + '</span>' +
        (it.summary ? '<span class="kw-summary">' + esc(it.summary) + '</span>' : '') +
        badgeHtml(it.badges) +
        '</span>' +
        (it.rising ? '<span class="rising">↑</span>' : '') +
        '<span class="chev">›</span>' +
        '</button>';
    });
    rowsEl.innerHTML = h;

    if (d.naverTop && d.naverTop.length) {
      naverSec.hidden = false;
      $('naver-title').textContent = '네이버 많이 본 뉴스 TOP ' + d.naverTop.length;
      var nh = '';
      d.naverTop.forEach(function (a, i) {
        nh += '<button class="news-card" data-kind="naver" data-idx="' + i + '">' +
          '<span class="rank">' + esc(a.rank) + '</span>' +
          '<span class="row-mid"><span class="title">' + esc(a.title) + '</span>' +
          '<span class="press" style="display:block">' + esc(a.press) + '</span></span>' +
          '<span class="chev">›</span></button>';
      });
      $('naver-rows').innerHTML = nh;
    } else {
      naverSec.hidden = true;
    }
    updateHeader();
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
    $('section-title').textContent = 'Google Trends · ' + label;
    $('section-right').textContent = r && r.updatedAt ? '기준 ' + hhmm(r.updatedAt) : '예상 검색량 기준';
    var rowsEl = $('rows'), emptyEl = $('empty'), statusEl = $('status-line');
    $('naver-section').hidden = true;
    var usable = r && r.items && r.items.length;
    if (!usable) {
      rowsEl.innerHTML = S.loadingOverseas ? renderSkeleton() : '';
      emptyEl.hidden = false;
      if (S.loadingOverseas) emptyEl.textContent = label + ' 실시간 검색어를 불러오는 중…';
      else if (r && r.error) emptyEl.textContent = '불러오지 못했어요.\n' + r.error + '\n↻ 버튼으로 다시 시도해 주세요.';
      else emptyEl.textContent = '불러오지 못했어요.\n↻ 버튼으로 다시 시도해 주세요.';
      statusEl.hidden = true;
      updateHeader();
      return;
    }
    emptyEl.hidden = true;
    if (r.error) {
      statusEl.hidden = false;
      statusEl.textContent = '새로고침 실패 – 이전 데이터를 보여 주고 있어요.';
    } else {
      statusEl.hidden = true;
    }
    var h = '';
    r.items.forEach(function (it, i) {
      var firstNews = it.news && it.news.length ? it.news[0] : null;
      h += '<button class="row-card overseas" data-kind="overseas" data-idx="' + i + '">' +
        '<span class="ov-top">' +
        '<span class="rank' + (it.rank <= 3 ? ' top' : '') + '">' + esc(it.rank) + '</span>' +
        '<span class="ov-kw">' + esc(overseasKeywordText(it)) + '</span>' +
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
      error: ''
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
    var h = '<div class="sheet-card" role="dialog" aria-modal="true" aria-label="키워드 상세">' +
      '<div class="sheet-handle"></div>' +
      '<div class="detail-head">' +
      '<div class="detail-title" id="detail-title">' + esc(title) + '</div>' +
      (overseas ? '<button class="pill-toggle" id="detail-orig-toggle">' + (st.showOriginal ? '번역 보기' : '원문 보기') + '</button>' : '') +
      '<button class="close-btn" id="detail-close" aria-label="닫기">✕</button>' +
      '</div>';
    if (d) {
      var it = d.item || {};
      var meta = '<div class="meta-row">';
      (it.badges || []).forEach(function (b) { meta += '<span class="badge ' + badgeClass(b) + '">' + esc(b) + '</span>'; });
      if (d.contextLabel) meta += '<span>' + esc(d.contextLabel) + '</span>';
      if (it.traffic) meta += '<span class="traffic">예상 검색량 ' + esc(it.traffic) + '</span>';
      meta += '</div>';
      h += meta;
      if (it.naverTrendApplied) {
        var c = it.naverTrendChange;
        var changeText = c > 0.05 ? '전일 대비 ▲ ' + fmt1(c) + '%' : (c < -0.05 ? '전일 대비 ▼ ' + fmt1(Math.abs(c)) + '%' : '전일 대비 변동 없음');
        h += '<div class="trend-box"><div class="trend-head">네이버 검색어 트렌드 · 최근 7일</div>' +
          '<div class="trend-body">관심도 지수 ' + fmt1(it.naverTrend) + ' (기준 100) · ' + changeText + '</div></div>';
      }
    }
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

    // ✨ 핵심 요약
    var sumText = orig ? (d.summaryOrig || d.summaryKo || '') : (d.summaryKo || '');
    var tag = d.summaryTag || (sumText ? '뉴스 정리' : '');
    h += '<div class="summary-card">' +
      '<div class="summary-head"><span class="summary-icon">✨</span><span class="summary-title">핵심 요약</span>' +
      (tag ? '<span class="summary-tag">' + esc(tag) + '</span>' : '') + '</div>' +
      '<div class="summary-body">' + renderSummaryHtml(sumText) + '</div>' +
      (d.summaryNote ? '<div class="summary-note">' + esc(d.summaryNote) + '</div>' : '') +
      (sumText ? '<div class="summary-div"></div><div class="copy-row"><button class="copy-btn" id="btn-copy-summary">⧉  요약 내용 복사</button></div>' : '') +
      '</div>';

    // 관련 사진 카드 (요약 바로 아래)
    h += '<div id="detail-photo-slot"></div>';

    // 왜 이슈?
    var why = orig ? (it.summary || '') : (d.whyKo || it.summary || '');
    if (why) {
      h += '<div class="why-box"><div class="why-head">왜 이슈?</div><div class="why-body">' + esc(why) + '</div></div>';
    }

    // 네이버 최신 뉴스 (API, 국내 + 키 있을 때만)
    if (d.hasNaverApi && d.apiNews && d.apiNews.length) {
      h += '<div class="news-section-head"><span class="label">네이버 최신 뉴스</span><span class="src">네이버 API HUB</span></div>' +
        '<div class="news-list">' + d.apiNews.map(function (n) { return newsRowHtml(n, false); }).join('') + '</div>';
    }

    // 관련 뉴스 (RSS / 많이 본 뉴스)
    if (d.rssNews && d.rssNews.length) {
      h += '<div class="news-section-head"><span class="label">관련 뉴스 ' + (d.rssTotal || d.rssNews.length) + '</span><span class="src">' + esc(d.contextLabel || '') + '</span></div>' +
        '<div class="news-list">' + d.rssNews.map(function (n) { return newsRowHtml(n, orig); }).join('') + '</div>';
    } else if (!(d.hasNaverApi && d.apiNews && d.apiNews.length)) {
      h += '<div class="empty" style="padding:26px 8px 10px">관련 기사가 아직 없어요. 아래 검색 버튼으로 바로 찾아볼 수 있어요.</div>';
    }
    return h;
  }

  function renderSummaryHtml(marked) {
    if (!marked || !String(marked).trim()) return '<div class="sum-empty">요약할 내용이 아직 없어요.</div>';
    var lines = String(marked).split('\n');
    var out = '';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (line.charAt(0) === '#') {
        var label = line.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
        if (label) out += '<div class="sum-header"><span class="sum-bar"></span><span>' + esc(label) + '</span></div>';
      } else if (/^[•\-·]\s/.test(line)) {
        var body = line.slice(1).trim();
        if (body) out += '<div class="sum-bullet"><span class="sum-dot">•</span><span>' + boldHtml(body) + '</span></div>';
      } else {
        out += '<p class="sum-para">' + boldHtml(line) + '</p>';
      }
    }
    return out || '<div class="sum-empty">요약할 내용이 아직 없어요.</div>';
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
    if (t.closest('#detail-orig-toggle')) {
      var st = S.detail;
      if (!st) return;
      st.showOriginal = !st.showOriginal;
      renderDetail();
      return;
    }
    if (t.closest('#btn-copy-summary')) {
      var st2 = S.detail;
      if (st2 && st2.detail) copyText(st2.detail.summaryPlain || '');
      return;
    }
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
    var appVer = info.versionName || (IS_DEMO ? '2.0.0' : '2.0.0');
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
      '<div class="set-note">키를 넣지 않아도 4개 소스(구글·시그널·네이트·네이버 뉴스)로 기본 작동해요. 키는 기기 안에만 저장되고 웹 화면으로는 전달되지 않아요.</div>' +
      '</div>' +

      '</div></div>';
    $('settings-sheet').innerHTML = h;
    renderSettingsUpdateState();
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
    $('scrim').addEventListener('click', closeSheet);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') refreshUpdate(false);
    });
    window.addEventListener('focus', function () { refreshUpdate(false); });
  }

  // ---------------------------------------------------------------- init
  function init() {
    wire();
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
            $('footer').textContent = '광고 없음 · Google Trends · Signal · Nate · Naver News · v' + (info.versionName || '2.0.0');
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
        ok: true, versionName: '2.0.0', versionCode: 12, webUiVersion: WEB_UI_VERSION, platform: 'web-demo',
        update: {
          ok: true, hasUpdate: false, currentVersion: '2.0.0', latestVersion: '2.0.0',
          downloadUrl: 'https://github.com/Eastmary-creator/silgum-widget/releases/download/v2.0.0/silgum-widget-v2.0.0.apk',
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
          { en: 'boxing day deals', ko: '박싱데이 할인', traffic: '500+', news: [['Boxing Day sales kick off across the country', '박싱데이 세일 전국에서 시작', 'Reuters · 40분 전', 'https://example.com/us-news-5']] }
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
      return { ok: false, error: '지원하지 않는 호출' };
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
