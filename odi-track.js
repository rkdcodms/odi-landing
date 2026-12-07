/*
 * ODI 랜딩 클릭·이탈 측정 (현장체험학습 랜딩 / 오디AI 랜딩 공용)
 *
 * 쓰는 법: 랜딩 HTML의 </body> 바로 앞에 두 줄을 넣는다.
 *   <script>window.ODI_TRACK = { page: 'fieldtrip' }</script>
 *   <script src="odi-track.js" defer></script>
 *   page: 'fieldtrip'(현장체험학습) 또는 'agent'(오디AI).
 *   ga: GA4 측정 ID. 적지 않으면 팀 속성(G-FJJL754FW9)으로 보낸다. ga: '' 이면 아무것도 보내지 않는다.
 *   내 컴퓨터(localhost, 127.0.0.1, 파일로 열기)에서는 GA로 보내지 않는다. 시험 기록이 실제 숫자에 섞이지 않게.
 *
 * 무엇을 세나 (sidekick 랜딩 방식: GA4 하나, 구획마다 이벤트 이름을 따로 둬서 기본 보고서만으로 본다)
 *   - 구획 도달: ft_hero, ft_problem … / ai_hero, ai_problem … 페이지 열 때마다 구획당 한 번.
 *     구획이 화면 위쪽 60% 안에 들어오면 센다. 이웃 구획끼리 숫자를 나누면 어디서 나갔는지 보인다.
 *     HTML에 data-section="problem"이 있으면 그걸 쓰고, 없으면(사이트 빌더 등) Figma 구획 위치 비율로 센다.
 *   - 버튼·링크 클릭: cta_click { cta, place }. cta = data-cta 값 또는 버튼 글자, place = 누른 곳의 구획.
 *   - 신청 폼: form_start(첫 칸에 입력 시작), form_submit. 입력한 값은 절대 보내지 않는다.
 *   - 유입 채널: 링크의 utm_* 를 GA4가 자동으로 읽는다. 다른 쿼리는 GA로 보내지 않는다.
 *
 * 확인·끄기
 *   - ?odi_debug=1 : 화면 오른쪽 아래에 보낸 이벤트를 보여 준다(GA 없이도 동작).
 *   - ?odi_ga_test=1 : 내 컴퓨터에서도 GA로 보낸다. 디버그 표시(debug_mode)를 달아 GA4 DebugView에서만 본다.
 *   - ?odi_optout=1 : 이 브라우저에서 측정을 끈다(처리방침의 "측정 끄기" 링크로 쓴다). ?odi_optout=0 으로 다시 켠다.
 *   - ?src=fax : <html data-src="fax">를 달아 준다. CSS로 팩스용 주 버튼(기관 도입 상담)을 위로 올릴 때 쓴다.
 */
(function () {
  'use strict';

  // Figma 구획 시작 위치(px)와 전체 높이. data-section이 없을 때만 쓴다. (2026-12-07 Figma 기준)
  var LAYOUTS = {
    fieldtrip: { prefix: 'ft', height: 10254, sections: [
      ['hero', 0], ['team', 806], ['problem', 1481], ['how', 2552], ['showcase', 4117],
      ['features', 5328], ['helper', 7297], ['target', 7853], ['earlybird', 8284],
      ['faq', 9017], ['end', 9905]
    ] },
    agent: { prefix: 'ai', height: 6912, sections: [
      ['hero', 0], ['team', 822], ['problem', 1497], ['how', 2090], ['showcase', 3045],
      ['features', 3744], ['book', 4903], ['faq', 5495], ['cta', 6127], ['end', 6563]
    ] }
  };

  var TEAM_GA = 'G-FJJL754FW9'; // ODI 랜딩 GA4 속성 (2026-12-07)

  var cfg = window.ODI_TRACK || {};
  if (cfg.ga === undefined) cfg.ga = TEAM_GA;
  var layout = LAYOUTS[cfg.page] || LAYOUTS.fieldtrip;
  var prefix = cfg.prefix || layout.prefix;
  var params = new URLSearchParams(location.search);
  var store = safeStorage();

  if (params.get('odi_optout') === '1') store.set('odi_optout', '1');
  if (params.get('odi_optout') === '0') store.remove('odi_optout');
  var optedOut = store.get('odi_optout') === '1';
  var debug = params.get('odi_debug') === '1';
  var gaTest = params.get('odi_ga_test') === '1';
  var isLocal = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (params.get('src')) document.documentElement.setAttribute('data-src', params.get('src'));

  var log = [];
  cfg.log = log;
  window.ODI_TRACK = cfg;

  // ---- 보내기 ----
  var gaReady = false;
  if (cfg.ga && !optedOut && (!isLocal || gaTest)) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.ga);
    document.head.appendChild(s);
    window.gtag('js', new Date());
    var conf = { page_location: cleanUrl(), anonymize_ip: true };
    if (gaTest) conf.debug_mode = true;
    window.gtag('config', cfg.ga, conf);
    gaReady = true;
  }

  function send(name, data) {
    data = data || {};
    data.page = cfg.page || 'fieldtrip';
    var entry = { name: name, data: data, at: Date.now() };
    log.push(entry);
    if (gaReady) window.gtag('event', name, gaTest ? Object.assign({ debug_mode: true }, data) : data);
    if (debug) showDebug(entry);
  }
  cfg.send = send; // 랜딩 코드에서 직접 보낼 때: ODI_TRACK.send('interest_book', { place: 'book' })

  // utm_*, src만 남기고 나머지 쿼리는 지운다(이름·연락처가 URL에 실려도 GA로 안 가게).
  function cleanUrl() {
    var keep = new URLSearchParams();
    params.forEach(function (v, k) { if (/^utm_/.test(k) || k === 'src') keep.set(k, v); });
    var q = keep.toString();
    return location.origin + location.pathname + (q ? '?' + q : '');
  }

  // ---- 구획 도달 ----
  var seen = {};
  var current = layout.sections[0][0];

  function reach(name) {
    current = name;
    if (seen[name]) return;
    seen[name] = true;
    send(prefix + '_' + name);
  }

  // 페이지 위에서부터 y(px) 지점이 어느 구획인지.
  // data-section이 있으면 그 요소의 실제 위치로, 없으면(사이트 빌더 등) Figma 구획 위치 비율로 본다.
  function sectionAtY(y) {
    var marked = document.querySelectorAll('[data-section]');
    var name = null;
    if (marked.length) {
      marked.forEach(function (el) {
        if (el.getBoundingClientRect().top + window.scrollY <= y) name = el.getAttribute('data-section');
      });
      return name || marked[0].getAttribute('data-section');
    }
    var ratio = y / Math.max(document.documentElement.scrollHeight, 1);
    layout.sections.forEach(function (sec) { if (sec[1] / layout.height <= ratio) name = sec[0]; });
    return name || layout.sections[0][0];
  }


  function initSections() {
    var ticking = false;
    function check() {
      ticking = false;
      var line = window.scrollY + window.innerHeight * 0.6; // 화면 위 60% 선까지 들어온 구획을 센다
      // 지금 화면에 들어온 구획만 센다. "신청하기" 같은 바로가기로 건너뛴 구획은 본 것이 아니므로 세지 않는다.
      reach(sectionAtY(line));
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(check); }
    }, { passive: true });
    check();
  }

  function sectionOf(el) {
    // data-place가 있으면 그 이름을 쓴다(하단 고정 버튼 'sticky', 신청 창은 연 버튼의 구획 등)
    var tag = el.closest && el.closest('[data-place]');
    if (tag) return tag.getAttribute('data-place');
    var box = el.closest && el.closest('[data-section]');
    if (box) return box.getAttribute('data-section');
    return sectionAtY(el.getBoundingClientRect().top + window.scrollY);
  }

  // ---- 클릭 ----
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-cta], a, button, [role="button"], summary');
    if (!el) return;
    if (el.tagName === 'SUMMARY') {
      send('faq_open', { q: label(el), place: sectionOf(el) });
      return;
    }
    send('cta_click', { cta: el.getAttribute('data-cta') || label(el), place: sectionOf(el) });
  }, true);

  function label(el) {
    var t = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
    return t.slice(0, 40) || '(이름 없음)';
  }

  // ---- 신청 폼 (값은 보내지 않는다) ----
  var started = new WeakSet();
  document.addEventListener('input', function (e) {
    var form = e.target.form || (e.target.closest && e.target.closest('form'));
    if (!form || started.has(form)) return;
    started.add(form);
    send('form_start', { form: form.getAttribute('data-form') || form.id || 'form', place: sectionOf(form) });
  }, true);
  document.addEventListener('submit', function (e) {
    var form = e.target;
    // novalidate 폼에서 빈 칸·미동의로 막힌 제출은 세지 않는다
    if (form.noValidate && form.checkValidity && !form.checkValidity()) return;
    send('form_submit', { form: form.getAttribute('data-form') || form.id || 'form', place: sectionOf(form) });
  }, true);

  // ---- 디버그 표시 ----
  var box;
  function showDebug(entry) {
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('aria-live', 'polite');
      box.style.cssText = 'position:fixed;right:8px;bottom:96px;z-index:2147483647;max-width:260px;max-height:40vh;overflow:auto;' +
        'font:12px/1.4 -apple-system,sans-serif;background:rgba(30,20,50,.88);color:#fff;padding:8px 10px;border-radius:10px;pointer-events:none';
      box.innerHTML = '<b>ODI 측정 ' + (gaReady ? 'GA 전송 중' : (optedOut ? '꺼짐' : (isLocal && cfg.ga ? '내 컴퓨터라 GA 안 보냄' : 'GA 없음(기록만)'))) + '</b>';
      document.body.appendChild(box);
    }
    var row = document.createElement('div');
    var extra = entry.data.cta || entry.data.q || entry.data.form || '';
    row.textContent = entry.name + (extra ? ' · ' + extra : '') + (entry.data.place ? ' @' + entry.data.place : '');
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  function safeStorage() {
    try {
      var k = '__odi'; localStorage.setItem(k, k); localStorage.removeItem(k);
      return {
        get: function (key) { return localStorage.getItem(key); },
        set: function (key, v) { localStorage.setItem(key, v); },
        remove: function (key) { localStorage.removeItem(key); }
      };
    } catch (err) {
      var mem = {};
      return { get: function (key) { return mem[key]; }, set: function (key, v) { mem[key] = v; }, remove: function (key) { delete mem[key]; } };
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initSections);
  else initSections();
})();
