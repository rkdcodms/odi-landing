/*
 * ODI 랜딩 신청서 → 구글 폼 (현장체험학습 랜딩 / 오디AI 랜딩 공용)
 *
 * 연결하는 법: 아래 PREFILL에 구글 폼의 "미리 채워진 링크"를 그대로 붙여 넣는다. 한 번만 넣으면 두 랜딩이 같이 쓴다.
 *   구글 폼 질문(모두 "단답형"): 이름 / 기관명 / 연락처 / 신청 종류 / 페이지
 *   미리 채워진 링크를 만들 때 각 칸에 영어 열쇠말을 적는다: name / org / contact / kind / page
 *   (열쇠말 대신 한글 질문 이름을 적어도 되고, 아무것도 못 알아보면 질문 순서대로 짝짓는다.)
 *
 * 보내는 값: 이름, 기관명, 연락처, 신청 종류(earlybird 또는 consult), 페이지(fieldtrip 또는 agent).
 *   동의 체크는 랜딩에서 받고 폼으로는 보내지 않는다. GA로는 아무 값도 보내지 않는다(odi-track.js와 별개).
 *
 * 주의: 구글 폼은 다른 사이트에서 보낸 응답의 성공·실패를 알려 주지 않는다(no-cors).
 *   그래서 게시 전에 한 번 직접 신청해 보고 구글 폼 "응답" 탭에 들어왔는지 꼭 확인한다.
 *   폼 설정에서 "로그인 필요"(응답 1회로 제한, 이메일 수집 '인증됨')를 켜 두면 응답이 들어오지 않는다.
 */
(function () {
  'use strict';

  var PREFILL = 'https://docs.google.com/forms/d/e/1FAIpQLSfJCHJERJPQVHlLRotOA4R8ZRd7wKdL5M84avx8dudZIu-f5A/viewform?usp=pp_url&entry.507855755=name&entry.594247030=org&entry.707229995=contact&entry.1755419054=kind&entry.1028048308=page'; // ← 여기에 미리 채워진 링크 붙여 넣기 (https://docs.google.com/forms/d/e/…/viewform?usp=pp_url&entry.…)

  var ORDER = ['name', 'org', 'contact', 'kind', 'page'];
  var ALIAS = {
    name: ['name', '이름'],
    org: ['org', '기관명', '기관'],
    contact: ['contact', '연락처'],
    kind: ['kind', '신청 종류', '종류'],
    page: ['page', '페이지']
  };

  // 미리 채워진 링크 → { action: …/formResponse, map: { name: 'entry.123', … } }. 못 읽으면 null.
  function parse(link) {
    if (!link) return null;
    var url;
    try { url = new URL(link); } catch (e) { return null; }
    if (!/(^|\.)google\.com$/.test(url.hostname) || !/\/forms\//.test(url.pathname)) return null;
    var entries = [];
    url.searchParams.forEach(function (v, k) { if (/^entry\.\d+$/.test(k)) entries.push([k, v.trim().toLowerCase()]); });
    if (!entries.length) return null;
    var map = {};
    entries.forEach(function (e) {
      ORDER.forEach(function (key) { if (!map[key] && ALIAS[key].indexOf(e[1]) !== -1) map[key] = e[0]; });
    });
    if (!map.name || !map.contact) { // 열쇠말을 못 알아보면 질문 순서대로
      map = {};
      entries.forEach(function (e, i) { if (ORDER[i]) map[ORDER[i]] = e[0]; });
    }
    var action = url.origin + url.pathname.replace(/\/(viewform|formResponse)$/, '') + '/formResponse';
    return { action: action, map: map };
  }

  var cfg = parse(PREFILL);

  window.ODI_FORM = {
    get ready() { return !!cfg; },
    // fields: { name, org, contact, kind, page }. 응답 내용은 알 수 없으므로 보내기만 하면 성공으로 본다.
    send: function (fields) {
      if (!cfg) return Promise.reject(new Error('구글 폼이 연결되지 않았어요'));
      var body = new URLSearchParams();
      Object.keys(cfg.map).forEach(function (key) {
        if (fields[key] != null && fields[key] !== '') body.append(cfg.map[key], String(fields[key]));
      });
      return fetch(cfg.action, { method: 'POST', mode: 'no-cors', body: body });
    },
    // 시험용: 브라우저 콘솔에서 ODI_FORM.use('미리 채워진 링크')로 잠시 연결해 볼 수 있다(새로고침하면 사라짐).
    use: function (link) { cfg = parse(link); return cfg; },
    parse: parse
  };
})();
