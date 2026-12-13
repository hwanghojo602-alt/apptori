/* =========================================================================
   화면(UI) — 이 파일과 css만 바꾸면 모양을 바꿀 수 있습니다.
   데이터(library.js)·계산(engine.js)·저장(store.js)은 건드리지 않습니다.
   ========================================================================= */
(function () {
  'use strict';
  const L = window.SWIM_LIB, E = window.SWIM_ENGINE, S = window.SWIM_STORE;
  const ui = { view: 'program', currentId: null, search: '', filterCls: '', libCat: '전체', libQuery: '', openSets: {}, lastLocal: {}, saveTimer: null };
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function opt(v, label, sel) { return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2200); }
  function cur() { return ui.currentId ? S.getProgram(ui.currentId) : null; }
  function ctxOf(p) { return { settings: S.state.settings, prev: p && p.prevId ? S.getProgram(p.prevId) : null }; }
  function entries() { return L.ENTRIES.concat((S.state.settings.customEntries || []).map(function (e) { return Object.assign({ cat: '내 기준', grade: '실무', ruleIds: [] }, e); })); }
  function entryById(id) { return entries().find(function (e) { return e.id === id; }); }
  function zb(z) { return '<span class="zb z' + z + '">Z' + z + '</span>'; }
  function copyText(t) {
    function fallback() { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; } ta.remove(); toast(ok ? '복사했습니다' : '복사가 막혔습니다. 글상자에서 직접 복사하세요'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('복사했습니다'); }, fallback); else fallback();
  }
  function download(name, text) {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); return true; } catch (e) { return false; }
  }

  /* ---------------- 저장 ---------------- */
  function touch(p, structural) {
    clearTimeout(ui.saveTimer);
    ui.saveTimer = setTimeout(function () { p.updatedAt = Date.now(); ui.lastLocal[p.id] = p.updatedAt; S.saveProgram(p); }, 350);
    if (structural) renderEditor(); else refreshLive();
  }
  let pending = false;
  S.subscribe(function () { if (pending) return; pending = true; setTimeout(function () { pending = false; onStore(); }, 0); });
  function onStore() {
    $('#status').textContent = S.status();
    const p = cur();
    const editing = document.activeElement && document.activeElement.closest && document.activeElement.closest('#editor');
    if (p && ui.lastLocal[p.id] === p.updatedAt && editing) { renderList(); return; }
    if (ui.view === 'program') { renderList(); if (!editing) { renderEditor(); } else refreshLive(); }
    else render();
  }

  /* ---------------- 예시 ---------------- */
  function examples() {
    const s = E.newSet, b = function (stage, title, min, sets) { const x = E.newBlock(stage, min, sets); x.title = title; return x; };
    const ex1 = E.newProgram({ title: '중급 화 · 평영 팔 먼저 (가이드 예시 1)', cls: '중급', goal: 'refine', pattern: '화목', day: '화', week: 2, cue: '당기고, 숨, 차고, 쭉', headcount: 12,
      blocks: [b('check', '출석·오늘의 목표', 3, []),
        b('warmup', '워밍업', 7, [{ reps: 1, dist: 100, stroke: '자유형', zone: 1, rest: 15, desc: '편하게' }, { reps: 1, dist: 100, stroke: '배영', zone: 1, rest: 15 }, { reps: 1, dist: 100, stroke: '킥', type: 'kick', zone: 1, rest: 15, equip: ['킥판'] }]),
        b('skill', '평영 타이밍', 15, [{ reps: 2, dist: 25, stroke: '평영', type: 'kick', zone: 1, rest: 15, desc: '누워서 평영 킥' }, { reps: 4, dist: 25, stroke: '평영', type: 'drill', zone: 1, rest: 15, desc: '2킥 1풀', cue: '팔 먼저, 다리는 나중에', easier: '킥판 잡고' }, { reps: 2, dist: 25, stroke: '평영', zone: 1, rest: 20, desc: '같은 큐로 평영' }]),
        b('main', '메인 · 세트 #8', 15, [{ reps: 3, dist: 100, stroke: '혼합', zone: 2, interval: '2:30', desc: '자유형 50 + 배영 50', easier: '마지막 25 생략' }]),
        b('apply', '적용·놀이', 7, [{ reps: 2, dist: 25, stroke: '평영', type: 'play', zone: 2, rest: 40, desc: '스트로크 수 줄이기 대결' }, { reps: 1, dist: 0, stroke: '기타', type: 'float', zone: 0, rest: 0, desc: '누워 뜨기 30초 (안전 줄기)' }]),
        b('cooldown', '정리', 3, [{ reps: 1, dist: 50, stroke: '평영', zone: 0, rest: 0, desc: '편한 평영, 오늘 큐 복습' }])] });
    const ex2 = E.newProgram({ title: '시니어 목 · 건강교실 (가이드 예시 2)', cls: '시니어', goal: 'senior', pattern: '화목', day: '목', week: 1, cue: '천장을 봐', headcount: 10,
      specials: [{ id: E.uid('sp'), who: 'P.J', note: '고혈압약 복용' }],
      blocks: [b('check', '컨디션 확인', 5, [{ reps: 1, dist: 0, stroke: '걷기', type: 'walk', zone: 0, rest: 0, desc: '혈압약·저혈당·통증 질문, 물속 걷기' }]),
        b('warmup', '수중 걷기·관절', 10, [{ reps: 1, dist: 0, stroke: '걷기', type: 'walk', zone: 0, rest: 0, desc: '물속 걷기·관절 가동' }, { reps: 4, dist: 25, stroke: '킥', type: 'kick', zone: 1, rest: 30, equip: ['누들'], desc: '누들 사용 킥' }]),
        b('main', '수영', 15, [{ reps: 4, dist: 25, stroke: '배영', type: 'kick', zone: 1, rest: 40, desc: '배영 킥 (누워 뜨기)' }, { reps: 4, dist: 25, stroke: '혼합', zone: 1, rest: 40, desc: '자유형 또는 평영, RPE 4~5', easier: '고개 든 평영' }]),
        b('balance', '균형·근력', 12, [{ reps: 1, dist: 0, stroke: '걷기', type: 'walk', zone: 0, rest: 0, desc: '한발 서기·옆걸음·누들 저항 팔 운동' }]),
        b('cooldown', '정리', 8, [{ reps: 1, dist: 100, stroke: '혼합', zone: 0, rest: 0, desc: '편한 수영 + 스트레칭, 다음 주 예고' }])] });
    const ex3 = E.newProgram({ title: '연수 금 · 스타트·턴 (가이드 예시 3)', cls: '연수', goal: 'speed', pattern: '월수금', day: '금', week: 3, cue: '벽까지 속도를 가져가', headcount: 14,
      blocks: [b('warmup', '워밍업', 10, [{ reps: 1, dist: 200, stroke: '자유형', zone: 1, rest: 20 }, { reps: 1, dist: 200, stroke: '개인혼영', type: 'drill', zone: 1, rest: 20, desc: 'IM 드릴' }, { reps: 4, dist: 25, stroke: '개인혼영', zone: 2, rest: 15, desc: 'IM 25 연결' }]),
        b('startturn', '플립턴 단계 4~6', 9, [{ reps: 8, dist: 25, stroke: '자유형', zone: 2, rest: 20, desc: '플립턴 단계 4~6, 수중 돌핀킥 2~4회' }]),
        b('startturn', '스타트', 8, [{ reps: 6, dist: 15, stroke: '자유형', zone: 6, rest: 60, desc: '스타트 + 15m (단계 5~6)', dive: true }]),
        b('main', '메인 · 세트 #19 턴', 15, [{ reps: 10, dist: 25, stroke: '자유형', zone: 5, rest: 60, desc: '벽 앞 10m 빠르게 → 턴 → 5m 활주, SPL 기준 +2' }]),
        b('cooldown', '정리', 8, [{ reps: 1, dist: 200, stroke: '혼합', zone: 0, rest: 0, desc: '편하게' }])] });
    return [ex1, ex2, ex3];
  }

  /* ---------------- 공통 렌더 ---------------- */
  function render() {
    $$('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.view === ui.view); });
    $$('.view').forEach(function (v) { v.classList.toggle('on', v.id === 'v-' + ui.view); });
    $('#status').textContent = S.status();
    if (ui.view === 'program') { renderList(); renderEditor(); }
    if (ui.view === 'timetable') renderTimetable();
    if (ui.view === 'library') renderLibrary();
    if (ui.view === 'settings') renderSettings();
  }

  /* ---------------- 프로그램 목록 ---------------- */
  function renderList() {
    const q = ui.search.trim();
    const list = S.programs().filter(function (p) { return (!ui.filterCls || p.cls === ui.filterCls) && (!q || (p.title + p.cls + (p.cue || '')).indexOf(q) >= 0); });
    let h = '<div class="row"><button class="btn primary grow" data-act="new">+ 새 프로그램</button></div>';
    h += '<div class="row" style="margin-top:8px"><input type="text" class="grow" placeholder="검색" data-ui="search" value="' + esc(ui.search) + '"></div>';
    h += '<div class="row" style="margin:6px 0">' + ['', '초급', '중급', '고급', '상급', '연수', '시니어'].map(function (c) { return '<button class="chip' + (ui.filterCls === c ? ' on' : '') + '" data-act="filterCls" data-v="' + c + '">' + (c || '전체') + '</button>'; }).join('') + '</div>';
    if (!list.length) h += '<div class="empty small">프로그램이 없습니다.' + (S.programs().length ? '' : '<br><button class="btn small" data-act="examples" style="margin-top:8px">가이드 예시 3개 불러오기</button>') + '</div>';
    list.forEach(function (p) {
      const st = E.computeStats(p, S.state.settings);
      h += '<button class="item' + (p.id === ui.currentId ? ' on' : '') + '" data-act="open" data-id="' + p.id + '"><b>' + esc(p.title) + '</b><span>' + esc(p.cls) + ' · ' + esc((L.GOALS[p.goal] || {}).label || '') + ' · ' + (p.month || '') + '월 ' + (p.week || '') + '주 · ' + st.total + 'm</span></button>';
    });
    $('#plist').innerHTML = h;
  }

  /* ---------------- 편집기 ---------------- */
  function renderEditor() {
    const p = cur();
    if (!p) { $('#editor').innerHTML = '<div class="card empty">왼쪽에서 프로그램을 고르거나 새로 만드세요.<br><span class="small">처음이면 <button class="btn small" data-act="examples">가이드 예시 3개 불러오기</button></span></div>'; $('#feedback').innerHTML = ''; return; }
    const days = p.pattern && L.DAY_ROLES[p.pattern] ? Object.keys(L.DAY_ROLES[p.pattern]) : ['월', '화', '수', '목', '금'];
    let h = '<div class="card">';
    h += '<div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">프로그램 설계</h2><div class="row">' +
      '<button class="btn small" data-act="print2">② 레인 상세 인쇄</button>' +
      '<button class="btn small" data-act="nextWeek" title="이 프로그램을 복제해 다음 주차로">다음 주 복제</button>' +
      '<button class="btn small" data-act="dup">복제</button>' +
      '<button class="btn small" data-act="claudePrompt">Claude 요청문</button>' +
      '<button class="btn small" data-act="claudeImport">Claude 답 붙여넣기</button>' +
      '<button class="btn small danger" data-act="delProgram">삭제</button></div></div>';
    h += '<div class="meta">';
    h += '<label class="f span3">제목<input type="text" data-f="title" value="' + esc(p.title) + '"></label>';
    h += '<label class="f">반<select data-f="cls" data-structural="1">' + Object.keys(L.CLASS_PROFILES).map(function (c) { return opt(c, c, p.cls); }).join('') + '</select></label>';
    h += '<label class="f span2">방향성(목표)<select data-f="goal">' + Object.keys(L.GOALS).map(function (k) { return opt(k, L.GOALS[k].label, p.goal); }).join('') + '</select></label>';
    h += '<label class="f">요일 구분<select data-f="pattern" data-structural="1">' + opt('', '없음', p.pattern) + ['월수금', '화목', '매일'].map(function (k) { return opt(k, k, p.pattern); }).join('') + '</select></label>';
    h += '<label class="f">요일<select data-f="day">' + days.map(function (d) { return opt(d, d, p.day); }).join('') + '</select></label>';
    h += '<label class="f">월<select data-f="month" data-num="1">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) { return opt(m, m + '월', p.month); }).join('') + '</select></label>';
    h += '<label class="f">주차<select data-f="week" data-num="1">' + [1, 2, 3, 4, 5].map(function (w) { return opt(w, w + '주차', p.week); }).join('') + '</select></label>';
    h += '<label class="f">레인 인원<input type="number" min="0" data-f="headcount" data-num="1" value="' + esc(p.headcount) + '"></label>';
    h += '<label class="f">수업(분)<input type="number" min="10" data-f="duration" data-num="1" value="' + esc(p.duration) + '"></label>';
    h += '<label class="f span3">오늘의 외적 큐 (1개)<span class="row"><input type="text" class="grow" data-f="cue" value="' + esc(p.cue) + '" placeholder="예: 팔뚝으로 벽을 잡아"><button class="btn small" data-act="cuePicker">큐 고르기</button></span></label>';
    h += '<label class="f span2">레벨·진도 메모<input type="text" data-f="level" value="' + esc(p.level) + '" placeholder="예: L4 배영 25m 목표"></label>';
    h += '<label class="f" style="justify-content:flex-end"><span><input type="checkbox" data-f="returnWeek"' + (p.returnWeek ? ' checked' : '') + '> 복귀·신규 주</span></label>';
    h += '<label class="f span6">메모<textarea rows="1" data-f="notes">' + esc(p.notes) + '</textarea></label>';
    h += '</div><div class="direction" id="direction"></div>';
    // 특이사항
    h += '<div style="margin-top:10px"><div class="row"><b class="small">특이사항 수강생</b><span class="small muted">이니셜과 한 줄만 (예: 어깨 통증, 고혈압약, 물 공포)</span><button class="btn small" data-act="addSpecial">+ 추가</button></div>';
    (p.specials || []).forEach(function (sp) {
      h += '<div class="row" style="margin-top:4px"><input type="text" style="width:80px" data-sp="' + sp.id + '" data-k="who" value="' + esc(sp.who) + '" placeholder="이니셜"><input type="text" class="grow" data-sp="' + sp.id + '" data-k="note" value="' + esc(sp.note) + '" placeholder="내용"><button class="btn small ghost" data-act="delSpecial" data-id="' + sp.id + '">✕</button></div>';
    });
    h += '</div></div>';
    // 블록
    let t = 0;
    (p.blocks || []).forEach(function (b, bi) { h += blockHTML(p, b, bi, t); t += E.num(b.minutes); });
    h += '<div class="row" style="margin-top:10px">' + Object.keys(L.STAGES).map(function (k) { return '<button class="btn small" data-act="addBlock" data-stage="' + k + '">+ ' + L.STAGES[k].label + '</button>'; }).join('') + '</div>';
    // 회고
    const rf = p.reflection || {};
    h += '<div class="card" style="margin-top:12px"><h3>수업 후 체크</h3><div class="row">' + ['잘됨', '보통', '수정'].map(function (r) { return '<button class="chip' + (rf.result === r ? ' on' : '') + '" data-act="reflect" data-v="' + r + '">' + r + '</button>'; }).join('') +
      '<input type="text" class="grow" data-rf="next" value="' + esc(rf.next) + '" placeholder="다음 주에 바꿀 것 한 줄"></div></div>';
    $('#editor').innerHTML = h;
    refreshLive();
  }

  function blockHTML(p, b, bi, t0) {
    let h = '<div class="block" id="blk-' + b.id + '" data-bid="' + b.id + '"><div class="bhead"><span class="t0">' + t0 + '′</span>';
    h += '<select data-bf="stage">' + Object.keys(L.STAGES).map(function (k) { return opt(k, L.STAGES[k].label, b.stage); }).join('') + '</select>';
    h += '<input type="text" class="title" data-bf="title" value="' + esc(b.title) + '">';
    h += '<input type="number" class="min" min="0" data-bf="minutes" value="' + esc(b.minutes) + '"><span class="small muted">분</span>';
    h += '<span class="bmeta" data-bmeta="' + b.id + '"></span><span class="grow"></span>';
    h += '<button class="btn small ghost" data-act="moveBlock" data-d="-1" title="위로">↑</button><button class="btn small ghost" data-act="moveBlock" data-d="1" title="아래로">↓</button><button class="btn small ghost danger" data-act="delBlock" title="블록 삭제">✕</button></div>';
    h += '<div class="sets">';
    if (b.sets.length) h += '<div class="sethead"><span></span><span>반복</span><span>거리(m)</span><span>영법</span><span>유형</span><span>강도</span><span>출발간격</span><span>휴식(초)</span><span>설명</span><span></span></div>';
    b.sets.forEach(function (s, si) { h += setHTML(b, s, si); });
    if (!b.sets.length) h += '<div class="small muted" style="padding:6px 0">세트가 없습니다.</div>';
    h += '</div><div class="bfoot"><button class="btn small" data-act="addSet">+ 세트</button><button class="btn small" data-act="bank">세트 뱅크에서</button><button class="btn small" data-act="errDrill">오류 → 드릴에서</button></div></div>';
    return h;
  }
  function setHTML(b, s, si) {
    const open = ui.openSets[s.id];
    let h = '<div class="set" id="set-' + s.id + '" data-sid="' + s.id + '">';
    h += '<button class="btn small ghost n" data-act="toggleSet" title="세부 항목">' + (open ? '▾' : '▸') + (si + 1) + '</button>';
    h += '<input type="number" min="1" data-sf="reps" data-num="1" value="' + esc(s.reps) + '">';
    h += '<input type="number" min="0" step="5" data-sf="dist" data-num="1" value="' + esc(s.dist) + '">';
    h += '<select data-sf="stroke">' + L.STROKES.map(function (x) { return opt(x, x, s.stroke); }).join('') + '</select>';
    h += '<select data-sf="type">' + Object.keys(L.TYPES).map(function (k) { return opt(k, L.TYPES[k], s.type); }).join('') + '</select>';
    h += '<select data-sf="zone" data-num="1">' + [0, 1, 2, 3, 4, 5, 6].map(function (z) { return opt(z, 'Z' + z, s.zone); }).join('') + '</select>';
    h += '<input type="text" data-sf="interval" value="' + esc(s.interval || '') + '" placeholder="m:ss">';
    h += '<input type="number" min="0" step="5" data-sf="rest" data-num="1" value="' + esc(s.rest === null || s.rest === undefined ? '' : s.rest) + '">';
    h += '<input type="text" class="desc" data-sf="desc" value="' + esc(s.desc) + '" placeholder="내용 (예: 2킥 1풀)">';
    h += '<button class="btn small ghost danger" data-act="delSet" title="세트 삭제">✕</button>';
    if (open) {
      h += '<div class="more"><input type="text" data-sf="easier" value="' + esc(s.easier) + '" placeholder="쉬운 변형 (예: 오리발 허용, 마지막 25 생략)"><input type="text" data-sf="cue" value="' + esc(s.cue) + '" placeholder="이 세트의 큐"><span></span></div>';
      h += '<div class="opts"><span class="small muted">도구</span>' + L.EQUIP.map(function (e) { return '<button class="chip' + ((s.equip || []).indexOf(e) >= 0 ? ' on' : '') + '" data-act="equip" data-v="' + esc(e) + '">' + esc(e) + '</button>'; }).join('') +
        '<span style="width:10px"></span><label><input type="checkbox" data-sf="isNew"' + (s.isNew ? ' checked' : '') + '>새 드릴</label><label><input type="checkbox" data-sf="dive"' + (s.dive ? ' checked' : '') + '>다이빙 스타트</label><label><input type="checkbox" data-sf="breath"' + (s.breath ? ' checked' : '') + '>잠영·숨참기</label>' +
        '<span class="grow"></span><button class="btn small ghost" data-act="moveSet" data-d="-1">↑</button><button class="btn small ghost" data-act="moveSet" data-d="1">↓</button><button class="btn small ghost" data-act="copySet">세트 복제</button></div>';
    }
    h += '</div>';
    return h;
  }

  /* 입력 중에는 편집기를 다시 그리지 않고 수치·피드백만 갱신 */
  function refreshLive() {
    const p = cur(); if (!p) return;
    const a = E.analyze(p, ctxOf(p));
    // 방향성 요약
    const g = L.GOALS[p.goal] || {}, m = L.MONTHS[E.num(p.month)] || {}, w = L.WEEKS[E.num(p.week)] || {};
    const role = p.pattern && L.DAY_ROLES[p.pattern] && L.DAY_ROLES[p.pattern][p.day];
    const pr = a.profile;
    const d = $('#direction');
    if (d) d.innerHTML = '<div><b>목표</b> ' + esc(g.desc || '') + '</div><div><b>' + esc(p.month) + '월</b> ' + esc(m.theme || '') + ' (Z' + (m.zones || []).join('·') + ')<br><b>' + esc(p.week) + '주차</b> ' + esc(w.purpose || '') + '</div><div><b>요일</b> ' + esc(role ? p.pattern + ' ' + p.day + ': ' + role.role : '지정 안 함') + '<br><b>' + esc(p.cls) + '</b> ' + pr.volMin + '~' + pr.volMax + 'm · Z' + pr.main.join('·') + (pr.forbidden.length ? ' · 금지 Z' + pr.forbidden.join('·') : '') + '</div>';
    // 블록 메타
    a.stats.blocks.forEach(function (bs) {
      const el = document.querySelector('[data-bmeta="' + bs.id + '"]'); if (!el) return;
      const over = bs.estMin > bs.minutes * 1.2 + 1;
      el.textContent = bs.dist + 'm · 예상 ' + bs.estMin.toFixed(1) + '분';
      el.classList.toggle('over', over);
    });
    // 세트 강조
    $$('.set').forEach(function (el) { el.classList.remove('flag', 'err'); });
    $$('.block').forEach(function (el) { el.classList.remove('flag'); });
    a.findings.forEach(function (f) {
      if (!f.target) return;
      if (f.target.setId) { const el = document.getElementById('set-' + f.target.setId); if (el && (f.level === 'error' || f.level === 'warn')) el.classList.add(f.level === 'error' ? 'err' : 'flag'); }
      else if (f.target.blockId && f.level !== 'info') { const el = document.getElementById('blk-' + f.target.blockId); if (el) el.classList.add('flag'); }
    });
    // 시작 시각 갱신
    let t = 0; (p.blocks || []).forEach(function (b) { const el = document.querySelector('#blk-' + b.id + ' .t0'); if (el) el.textContent = t + '′'; t += E.num(b.minutes); });
    renderFeedback(p, a);
  }

  function renderFeedback(p, a) {
    const st = a.stats, sm = a.summary;
    let h = '<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">자동 피드백</h2><button class="btn small" data-act="reviewPrompt" title="이 수업안과 검사 결과를 Claude에게 보낼 글로 복사">Claude 검토 요청문</button></div>';
    h += '<div class="score" style="margin-top:8px"><div class="e"><b>' + sm.error + '</b>꼭 고칠 것</div><div class="w"><b>' + sm.warn + '</b>확인 필요</div><div class="i"><b>' + sm.info + '</b>참고</div><div class="o"><b>' + sm.passed + '/' + sm.checked + '</b>기준 통과</div></div>';
    h += '<div class="stats"><div>총거리 <b>' + st.total + 'm</b> <span class="muted">(' + a.profile.volMin + '~' + a.profile.volMax + ')</span></div><div>블록 시간 <b>' + st.minutes + '분</b> <span class="muted">/ ' + E.num(p.duration, 50) + '</span></div>' +
      '<div>예상 수영 <b>' + st.estMinutes.toFixed(0) + '분</b></div><div>고강도 Z4+ <b>' + st.hiPct + '%</b> <span class="muted">(≤' + a.profile.hiMax + ')</span></div>' +
      '<div>Z0~Z2 <b>' + st.lowPct + '%</b></div><div>도구 <b>' + st.equipPct + '%</b> <span class="muted">(≤' + a.profile.equipMax + ')</span></div></div>';
    h += '<div class="zbar">' + st.byZone.map(function (d, z) { return d ? '<span style="width:' + (d / st.total * 100) + '%;background:var(--z' + z + ')" title="Z' + z + ' ' + d + 'm"></span>' : ''; }).join('') + '</div>';
    h += '<div class="zlegend">' + st.byZone.map(function (d, z) { return d ? zb(z) + ' ' + d + 'm' : ''; }).filter(Boolean).join(' ') + '</div></div>';
    const names = { error: '꼭 고칠 것', warn: '확인 필요', info: '참고', ok: '확인됨' };
    const groups = ['방향성', '구성', '운동량·강도', '안전'];
    const list = a.findings;
    h += '<div style="margin-top:10px">';
    if (!list.filter(function (f) { return f.level !== 'ok'; }).length) h += '<div class="find ok">모든 기준을 통과했습니다.</div>';
    list.forEach(function (f) {
      h += '<div class="find ' + f.level + '"><span class="lv">' + names[f.level] + ' · ' + esc(f.group) + '</span>' + esc(f.msg);
      h += '<div class="refs">' + f.refs.map(function (r) { const e = entryById(r); return e ? '<button class="chip" data-act="entry" data-id="' + r + '">📖 ' + esc(e.title.replace(/^\d+\.\s*/, '').slice(0, 22)) + '</button>' : ''; }).join('') +
        (f.target ? '<button class="chip goto" data-act="goto" data-b="' + esc(f.target.blockId || '') + '" data-s="' + esc(f.target.setId || '') + '">해당 위치로</button>' : '') + '</div></div>';
    });
    h += '</div>';
    h += '<details class="card" style="margin-top:10px"><summary>검사한 기준 ' + a.checked.length + '개 (방향성·구성·강도·안전)</summary><div class="passlist">';
    groups.forEach(function (g) {
      h += '<div style="margin-top:6px"><b class="small">' + g + '</b></div>';
      a.checked.filter(function (c) { return c.group === g; }).forEach(function (c) { h += '<div class="' + (c.pass ? 'p' : 'x') + '">' + (c.pass ? '✓ ' : '△ ') + esc(c.label) + '</div>'; });
    });
    h += '<div class="small muted" style="margin-top:6px">기준 값과 검사 켜기/끄기는 자료실에서 바꿀 수 있습니다.</div></div></details>';
    $('#feedback').innerHTML = h;
  }

  /* ---------------- 시간표 ---------------- */
  function renderTimetable() {
    const slots = S.slots(); const progs = S.programs();
    let h = '<div class="row" style="margin-bottom:12px"><h2 style="margin:0">시간표 · 타임별 레인 배정</h2><span class="grow"></span><button class="btn primary" data-act="addSlot">+ 타임 추가</button></div>';
    h += '<p class="small muted">타임마다 레인을 배정하면 ① 타임 전체 한 장(A4 가로)과 ② 레인별 상세(A4 세로)를 바로 인쇄할 수 있습니다.</p>';
    if (!slots.length) h += '<div class="card empty">타임이 없습니다. "+ 타임 추가"로 시작하세요.</div>';
    h += '<div class="slots">';
    slots.forEach(function (s) {
      h += '<div class="card" data-slot="' + s.id + '"><div class="row"><select data-slf="day">' + ['월', '화', '수', '목', '금', '토', '일'].map(function (d) { return opt(d, d, s.day); }).join('') + '</select>' +
        '<input type="text" style="width:70px" data-slf="time" value="' + esc(s.time) + '" placeholder="07:00"><input type="text" class="grow" data-slf="name" value="' + esc(s.name) + '" placeholder="이름 (예: 화목 7시)">' +
        '<button class="btn small ghost danger" data-act="delSlot">✕</button></div>';
      h += '<div class="small muted" style="margin:8px 0 2px">레인 · 프로그램 · 인원</div>';
      (s.lanes || []).forEach(function (l) {
        h += '<div class="lane" data-lane="' + l.id + '"><input type="text" data-lf="lane" value="' + esc(l.lane) + '" placeholder="레인"><select data-lf="programId">' + opt('', '— 프로그램 선택 —', l.programId) +
          progs.map(function (p) { return opt(p.id, '[' + p.cls + '] ' + p.title, l.programId); }).join('') + '</select><input type="number" min="0" data-lf="headcount" value="' + esc(l.headcount) + '" placeholder="인원"><button class="btn small ghost danger" data-act="delLane">✕</button></div>';
      });
      h += '<div class="row" style="margin-top:8px"><button class="btn small" data-act="addLane">+ 레인</button><span class="grow"></span><button class="btn small" data-act="print1">① 전체 인쇄</button><button class="btn small" data-act="print12">①+② 모두</button></div>';
      h += '<label class="f" style="margin-top:8px">하단 메모 (인쇄물 ①)<input type="text" data-slf="notes" value="' + esc(s.notes) + '"></label></div>';
    });
    h += '</div>';
    $('#v-timetable').innerHTML = h;
  }

  /* ---------------- 자료실 ---------------- */
  function renderLibrary() {
    const all = entries(); const cats = ['전체'];
    all.forEach(function (e) { if (cats.indexOf(e.cat) < 0) cats.push(e.cat); });
    ['반별 기준 표', '강도·월별 표', '세트 뱅크', '오류→드릴→큐', '외적 큐 모음'].forEach(function (c) { cats.push(c); });
    if (cats.indexOf('내 기준') < 0) cats.push('내 기준');
    const p = cur(); const a = p ? E.analyze(p, ctxOf(p)) : null;
    let side = '<input type="text" placeholder="자료실 검색" data-ui="libQuery" value="' + esc(ui.libQuery) + '" style="margin-bottom:6px">';
    side += cats.map(function (c) { return '<button class="' + (ui.libCat === c ? 'on' : '') + '" data-act="libCat" data-v="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
    if (p) side += '<div class="small muted" style="margin-top:10px;padding:0 10px">기준 옆 ✓/△는 지금 열린 프로그램<br>「' + esc(p.title) + '」의 검사 결과입니다.</div>';
    let h = '';
    const q = ui.libQuery.trim();
    const special = { '반별 기준 표': profilesTable, '강도·월별 표': zonesTable, '세트 뱅크': bankTable, '오류→드릴→큐': errorsTable, '외적 큐 모음': cuesTable };
    if (special[ui.libCat] && !q) h = special[ui.libCat]();
    else {
      const list = all.filter(function (e) { return (ui.libCat === '전체' || e.cat === ui.libCat) && (!q || (e.title + e.body + (e.source || '')).indexOf(q) >= 0); });
      if (ui.libCat === '내 기준') h += '<div class="card" style="margin-bottom:10px"><h3>내 기준 추가</h3><div class="row"><input type="text" id="ce-title" class="grow" placeholder="제목"></div><textarea id="ce-body" rows="2" style="width:100%;margin-top:6px" placeholder="내용 (센터 규정, 나만의 원칙 등)"></textarea><div class="row" style="margin-top:6px"><input type="text" id="ce-src" class="grow" placeholder="출처·메모"><button class="btn primary small" data-act="addCustom">추가</button></div></div>';
      if (!list.length) h += '<div class="empty">해당하는 기준이 없습니다.</div>';
      list.forEach(function (e) { h += entryCard(e, a); });
      if (q) ['세트 뱅크', '오류→드릴→큐'].forEach(function (c) { h += '<h3 style="margin-top:14px">' + c + ' 검색 결과</h3>' + special[c](q); });
    }
    $('#v-library').innerHTML = '<div class="lib"><div class="cats">' + side + '</div><div>' + h + '</div></div>';
  }
  function entryCard(e, a) {
    const dis = S.state.settings.disabledRules || [];
    let h = '<div class="card entry" id="entry-' + esc(e.id) + '"><div class="eh"><span class="chip">' + esc(e.cat) + '</span><h3>' + esc(e.title) + '</h3><span class="grade ' + esc(e.grade) + '">' + esc(e.grade) + '</span>';
    if (e.cat === '내 기준') h += '<span class="grow"></span><button class="btn small ghost danger" data-act="delCustom" data-id="' + esc(e.id) + '">삭제</button>';
    h += '</div><div style="margin-top:6px">' + esc(e.body) + '</div>';
    if (e.source) h += '<div class="src">출처: ' + esc(e.source) + '</div>';
    if ((e.ruleIds || []).length) {
      h += '<div class="rules"><span class="small muted">자동 검사:</span>';
      e.ruleIds.forEach(function (rid) {
        const r = E.RULES.find(function (x) { return x.id === rid; }); if (!r) return;
        const off = dis.indexOf(rid) >= 0;
        let st = '';
        if (a && !off) { const c = a.checked.find(function (x) { return x.id === rid; }); st = c ? (c.pass ? '<span class="st p">✓</span>' : '<span class="st x">△</span>') : '<span class="st muted">–</span>'; }
        h += '<button class="chip' + (off ? '' : ' on') + '" data-act="toggleRule" data-id="' + rid + '" title="눌러서 검사 ' + (off ? '켜기' : '끄기') + '">' + st + ' ' + esc(r.label) + (off ? ' (꺼짐)' : '') + '</button>';
      });
      h += '</div>';
    }
    return h + '</div>';
  }
  function profilesTable() {
    const ov = S.state.settings.profiles || {};
    let h = '<div class="card"><h3>반별 기준 (자동 피드백이 이 값을 씁니다)</h3><p class="small muted">가이드 [실무] 기본값입니다. 센터 사정에 맞게 바꾸면 바로 피드백에 반영됩니다.</p><table class="t ptable"><tr><th>반</th><th>레벨</th><th>총거리 최소</th><th>최대</th><th>Z4+ 상한 %</th><th>도구 상한 %</th><th>주로 쓰는 구간</th><th>쓰지 않음</th><th>평균 페이스(초/100m)</th></tr>';
    Object.keys(L.CLASS_PROFILES).forEach(function (c) {
      const pr = Object.assign({}, L.CLASS_PROFILES[c], ov[c] || {});
      const inp = function (k) { return '<input type="number" data-prof="' + c + '" data-k="' + k + '" value="' + esc(pr[k]) + '"' + (ov[c] && ov[c][k] !== undefined ? ' style="border-color:var(--accent)"' : '') + '>'; };
      h += '<tr><td><b>' + c + '</b></td><td>' + pr.levels + '</td><td>' + inp('volMin') + '</td><td>' + inp('volMax') + '</td><td>' + inp('hiMax') + '</td><td>' + inp('equipMax') + '</td><td>' + pr.main.map(zb).join(' ') + (pr.limited.length ? ' <span class="small muted">제한 ' + pr.limited.map(function (z) { return 'Z' + z; }).join('·') + '</span>' : '') + '</td><td>' + (pr.forbidden.map(zb).join(' ') || '—') + '</td><td>' + inp('pace') + '</td></tr>';
    });
    h += '</table><div class="row" style="margin-top:8px"><button class="btn small" data-act="resetProfiles">기본값으로 되돌리기</button><span class="small muted">평균 페이스는 블록 예상 시간 계산에만 씁니다. 실제 레인 기록에 맞추면 정확해집니다.</span></div></div>';
    h += '<div class="card" style="margin-top:10px"><h3>반별 시간 배분(분)</h3><table class="t"><tr><th>반</th><th>워밍업</th><th>제시+드릴</th><th>메인</th><th>확인+정리</th><th>연습 구조</th><th>피드백</th><th>교수 스타일</th></tr>';
    Object.keys(L.CLASS_PROFILES).forEach(function (c) { const pr = L.CLASS_PROFILES[c], m = pr.minutes; const r = function (x) { return x ? (x[0] === x[1] ? x[0] : x[0] + '~' + x[1]) : ''; }; h += '<tr><td><b>' + c + '</b></td><td>' + r(m.warmup) + '</td><td>' + r(m.skill) + (m.balance ? ' + 균형 ' + r(m.balance) : '') + '</td><td>' + r(m.main) + '</td><td>' + r(m.close) + '</td><td>' + esc(pr.practice) + '</td><td>' + esc(pr.feedback) + '</td><td>' + esc(pr.style) + '</td></tr>'; });
    return h + '</table></div>';
  }
  function zonesTable() {
    let h = '<div class="card"><h3>강도 구간 Z0~Z6</h3><table class="t"><tr><th>구간</th><th>이름</th><th>RPE</th><th>벽에서 대화</th><th>휴식</th><th>페이스</th><th>예시</th></tr>';
    L.ZONES.forEach(function (z) { h += '<tr><td>' + zb(z.z) + '</td><td>' + esc(z.name) + '</td><td>' + esc(z.rpe) + '</td><td>' + esc(z.talk) + '</td><td>' + esc(z.rest) + '</td><td>' + esc(z.pace) + '</td><td>' + esc(z.ex) + '</td></tr>'; });
    h += '</table></div><div class="card" style="margin-top:10px"><h3>연간 계획</h3><table class="t"><tr><th>월</th><th>주제</th><th>강조 구간</th><th>연수반 추가</th><th>측정</th></tr>';
    Object.keys(L.MONTHS).forEach(function (m) { const x = L.MONTHS[m]; h += '<tr><td>' + m + '월</td><td>' + esc(x.theme) + '</td><td>' + x.zones.map(zb).join(' ') + '</td><td>' + esc(x.extra) + '</td><td>' + esc(x.measure) + '</td></tr>'; });
    h += '</table></div><div class="card" style="margin-top:10px"><h3>월간 4주 · 요일 역할</h3><table class="t"><tr><th>주</th><th>목적</th><th>메인 총량</th><th>고강도</th></tr>';
    Object.keys(L.WEEKS).forEach(function (w) { const x = L.WEEKS[w]; h += '<tr><td>' + w + '주</td><td>' + esc(x.purpose) + '</td><td>' + esc(x.volume) + '</td><td>' + esc(x.hi) + '</td></tr>'; });
    h += '</table><table class="t" style="margin-top:10px"><tr><th>구분</th><th>요일</th><th>역할</th></tr>';
    Object.keys(L.DAY_ROLES).forEach(function (k) { Object.keys(L.DAY_ROLES[k]).forEach(function (d) { h += '<tr><td>' + k + '</td><td>' + d + '</td><td>' + esc(L.DAY_ROLES[k][d].role) + '</td></tr>'; }); });
    return h + '</table></div>';
  }
  function bankTable(q) {
    const p = cur();
    const list = L.SET_BANK.filter(function (b) { return !q || (b.text + b.purpose + b.tip + b.cls).indexOf(q) >= 0; });
    let h = '<div class="card"><table class="t"><tr><th>#</th><th>반</th><th>목적</th><th>세트</th><th>강도</th><th>운영 팁</th><th></th></tr>';
    list.forEach(function (b) { h += '<tr><td>' + b.n + '</td><td>' + b.cls + '</td><td>' + esc(b.purpose) + '</td><td>' + esc(b.text) + '</td><td>Z' + esc(b.zone) + '</td><td class="small">' + esc(b.tip) + '</td><td>' + (p ? '<button class="btn small" data-act="bankToMain" data-n="' + b.n + '">메인에 추가</button>' : '') + '</td></tr>'; });
    return h + '</table>' + (p ? '' : '<p class="small muted">프로그램을 열면 세트를 바로 추가할 수 있습니다.</p>') + '</div>';
  }
  function errorsTable(q) {
    const list = L.ERRORS.filter(function (e) { return !q || (e.error + e.cause + e.drill + e.cue + e.stroke).indexOf(q) >= 0; });
    let h = '<div class="card"><table class="t"><tr><th>영법</th><th>오류</th><th>원인</th><th>교정 드릴</th><th>외적 큐</th></tr>';
    list.forEach(function (e) { h += '<tr><td>' + e.stroke + '</td><td>' + esc(e.error) + '</td><td>' + esc(e.cause) + '</td><td>' + esc(e.drill) + '</td><td><b>"' + esc(e.cue) + '"</b></td></tr>'; });
    return h + '</table><p class="small muted">드릴 전이 근거는 약합니다. 드릴 25 뒤에 같은 큐로 전체 영법을 붙이세요.</p></div>';
  }
  function cuesTable() {
    let h = '<div class="card"><table class="t"><tr><th>영법</th><th>국면</th><th>외적 큐</th></tr>';
    L.CUES.forEach(function (c) { h += '<tr><td>' + c[0] + '</td><td>' + c[1] + '</td><td>' + esc(c[2]) + '</td></tr>'; });
    return h + '</table></div>' + entryCard(entryById('t-cue'), null);
  }

  /* ---------------- 설정·백업 ---------------- */
  function renderSettings() {
    const c = S.state.settings.center || {};
    const dis = S.state.settings.disabledRules || [];
    let h = '<div class="card"><h2>센터 정보</h2><div class="meta">' +
      '<label class="f span2">센터 이름<input type="text" data-cf="name" value="' + esc(c.name) + '"></label>' +
      '<label class="f">스타트 쪽 수심(m)<input type="number" step="0.05" data-cf="depthStart" value="' + esc(c.depthStart) + '"></label>' +
      '<label class="f">깊은 쪽 수심(m)<input type="number" step="0.05" data-cf="depthDeep" value="' + esc(c.depthDeep) + '"></label>' +
      '<label class="f span2">다이빙 허용<select data-cf="diveAllowed">' + opt('', '확인 안 함', c.diveAllowed === null || c.diveAllowed === undefined ? '' : String(c.diveAllowed)) + opt('true', '허용', String(c.diveAllowed)) + opt('false', '금지', String(c.diveAllowed)) + '</select></label>' +
      '</div><p class="small muted">수심과 다이빙 허용 여부는 다이빙 스타트 안전 검사에 쓰입니다.</p></div>';
    h += '<div class="card" style="margin-top:12px"><h2>백업·복원</h2><p class="small muted">데이터는 이 브라우저' + (S.status().indexOf('클라우드') >= 0 ? '와 Claude 계정' : '') + '에 저장됩니다. 기기를 바꾸거나 브라우저 데이터를 지울 때를 대비해 주 1회 백업 파일을 받아두세요.</p>' +
      '<div class="row"><button class="btn primary" data-act="exportFile">백업 파일 받기</button><button class="btn" data-act="exportText">백업 텍스트 보기</button><label class="btn">백업 파일 불러오기<input type="file" accept=".json,application/json" data-act-file="import" style="display:none"></label><button class="btn" data-act="importText">텍스트로 불러오기</button></div></div>';
    h += '<div class="card" style="margin-top:12px"><h2>자동 검사 켜기/끄기</h2><div class="row">';
    E.RULES.forEach(function (r) { const off = dis.indexOf(r.id) >= 0; h += '<button class="chip' + (off ? '' : ' on') + '" data-act="toggleRule" data-id="' + r.id + '">' + esc(r.group) + ' · ' + esc(r.label) + '</button>'; });
    h += '</div></div>';
    h += '<div class="card" style="margin-top:12px"><h2>사용법</h2><ol class="small">' +
      '<li><b>프로그램</b>: 반·방향성·요일·주차를 정하고 블록 안에 세트를 자유롭게 넣습니다. 오른쪽 자동 피드백이 실시간으로 바뀝니다.</li>' +
      '<li>피드백의 📖 버튼을 누르면 근거가 된 자료실 기준이 열립니다.</li>' +
      '<li><b>Claude 요청문</b>을 복사해 Claude에 붙여넣으면 정해진 형식의 수업안을 받습니다. 답을 <b>Claude 답 붙여넣기</b>에 넣으면 프로그램이 되고 바로 검사됩니다.</li>' +
      '<li><b>시간표</b>에서 타임마다 레인을 배정하고 ① 전체 한 장, ② 레인 상세를 인쇄합니다.</li>' +
      '<li><b>자료실</b>에서 기준 값(반별 거리·강도 상한 등)을 바꾸거나 검사를 끌 수 있고, 내 기준을 추가할 수 있습니다.</li></ol></div>';
    $('#v-settings').innerHTML = h;
  }

  /* ---------------- 모달·서랍 ---------------- */
  function modal(title, body, onMount) {
    const bg = $('#modal'); bg.innerHTML = '<div class="modal"><div class="row" style="justify-content:space-between"><h2 style="margin:0">' + esc(title) + '</h2><button class="btn small ghost" data-act="closeModal">✕</button></div><div style="margin-top:10px">' + body + '</div></div>';
    bg.classList.add('on'); if (onMount) onMount(bg);
  }
  function closeModal() { $('#modal').classList.remove('on'); $('#modal').innerHTML = ''; }
  function openEntry(id) {
    const e = entryById(id); if (!e) return;
    const p = cur(); const a = p ? E.analyze(p, ctxOf(p)) : null;
    $('#drawer').innerHTML = '<div class="row" style="justify-content:space-between"><b class="small muted">자료실</b><button class="btn small ghost" data-act="closeDrawer">✕</button></div>' + entryCard(e, a) +
      '<button class="btn small" data-act="toLibrary" data-id="' + esc(id) + '">자료실에서 보기</button>';
    $('#drawer').classList.add('on');
  }

  /* ---------------- 인쇄 ---------------- */
  function laneSheetBlocks(p) {
    return (p.blocks || []).map(function (b) {
      const d = b.sets.reduce(function (a, s) { return a + E.setDist(s); }, 0);
      return '<div class="bk"><div class="bt"><span class="box"></span>' + esc(b.title) + (d ? ' · ' + d + 'm' : '') + ' <span class="sub">' + esc(b.minutes) + '분</span></div>' +
        b.sets.map(function (s) { return '<div class="sl">' + esc(E.setLabel(s)) + (s.desc ? ' · ' + esc(s.desc) : '') + '</div>'; }).join('') + '</div>';
    }).join('');
  }
  function sheetOverview(slot) {
    const lanes = (slot.lanes || []).filter(function (l) { return l.programId && S.getProgram(l.programId); });
    const n = Math.max(1, lanes.length);
    let h = '<section class="sheet land"><div class="sh-head"><h1>' + esc(slot.day) + ' ' + esc(slot.time) + (slot.name ? ' · ' + esc(slot.name) : '') + '</h1><div class="r">' + esc((S.state.settings.center || {}).name || '') + ' · 날짜 ______</div></div>';
    h += '<div class="lanes-p" style="grid-template-columns:repeat(' + n + ',1fr)">';
    if (!lanes.length) h += '<div class="lane-p">배정된 레인이 없습니다.</div>';
    lanes.forEach(function (l) {
      const p = S.getProgram(l.programId); const st = E.computeStats(p, S.state.settings);
      h += '<div class="lane-p"><div class="lh">레인 ' + esc(l.lane) + ' · ' + esc(p.cls) + ' · ' + esc(l.headcount || p.headcount || '__') + '명</div>';
      h += '<div class="cue">큐 "' + esc(p.cue || '') + '"</div><div class="sub">' + esc((L.GOALS[p.goal] || {}).label || '') + '</div>';
      h += laneSheetBlocks(p);
      h += '<div class="tot">총 ' + st.total + 'm · Z4+ ' + st.hiPct + '%</div>';
      (p.specials || []).forEach(function (sp) { h += '<div class="sp"><span class="box"></span>' + esc(sp.who) + ' ' + esc(sp.note) + '</div>'; });
      h += '</div>';
    });
    h += '</div><div class="sh-foot"><span><span class="box"></span>수심 확인</span><span><span class="box"></span>장비</span><span><span class="box"></span>특이자 컨디션</span><span><span class="box"></span>인원 점검</span><span><span class="box"></span>안전요원 위치</span>' + (slot.notes ? '<span>' + esc(slot.notes) + '</span>' : '') + '</div></section>';
    return h;
  }
  function sheetLane(p, slot, lane) {
    const a = E.analyze(p, ctxOf(p)); const st = a.stats;
    const role = p.pattern && L.DAY_ROLES[p.pattern] && L.DAY_ROLES[p.pattern][p.day];
    let h = '<section class="sheet port"><div class="sh-head"><h1>' + (lane ? '레인 ' + esc(lane.lane) + ' · ' : '') + esc(p.cls) + ' · ' + esc(p.title) + '</h1><div class="r">' + (slot ? esc(slot.day) + ' ' + esc(slot.time) : esc(p.day || '')) + ' · 날짜 ______</div></div>';
    h += '<div class="pd-goal">목표 ' + esc((L.GOALS[p.goal] || {}).label || '') + ' · 큐 "' + esc(p.cue || '') + '"</div>';
    h += '<div class="pd-meta"><div>' + esc(p.month) + '월 ' + esc(p.week) + '주차 · ' + esc((L.WEEKS[E.num(p.week)] || {}).purpose || '') + '</div><div>' + esc(role ? p.pattern + ' ' + p.day + ': ' + role.role : '') + '</div><div>인원 ' + esc((lane && lane.headcount) || p.headcount || '__') + '명 · 총 ' + st.total + 'm · 약 ' + st.minutes + '분</div><div>' + esc(p.level || '') + '</div></div>';
    h += '<table class="tl"><tr><th>시각</th><th>단계</th><th>세트</th><th>쉬운 변형</th><th class="c">✓</th></tr>';
    let t = 0;
    (p.blocks || []).forEach(function (b) {
      const rows = b.sets.length ? b.sets : [null];
      rows.forEach(function (s, i) {
        h += '<tr class="' + (b.stage === 'main' ? 'main' : '') + '"><td>' + (i === 0 ? t + '′' : '') + '</td><td>' + (i === 0 ? esc(b.title) + ' <span class="sub">' + esc(b.minutes) + '분</span>' : '') + '</td><td>' + (s ? esc(E.setLabel(s)) + (s.desc ? ' <span class="sub">' + esc(s.desc) + '</span>' : '') + (s.cue ? ' <span class="sub">큐 "' + esc(s.cue) + '"</span>' : '') : '<span class="sub">—</span>') + '</td><td><span class="sub">' + (s ? esc(s.easier || '') + ((s.equip || []).length ? ' [' + esc(s.equip.join(', ')) + ']' : '') : '') + '</span></td><td class="c"><span class="box"></span></td></tr>';
      });
      t += E.num(b.minutes);
    });
    h += '</table>';
    const drills = []; (p.blocks || []).forEach(function (b) { b.sets.forEach(function (s) { if (s.type === 'drill') drills.push(s); }); });
    if (drills.length) h += '<div class="pd-box"><b>드릴 → 큐</b>' + drills.map(function (s) { return '<div>' + esc(s.stroke) + ' ' + esc(s.desc || '드릴') + (s.cue ? ' → "' + esc(s.cue) + '"' : '') + ' → 같은 큐로 전체 영법</div>'; }).join('') + '</div>';
    if ((p.specials || []).length) h += '<div class="pd-box"><b>특이사항</b>' + p.specials.map(function (sp) { return '<div><span class="box"></span>' + esc(sp.who) + ' · ' + esc(sp.note) + '</div>'; }).join('') + '</div>';
    const warn = a.findings.filter(function (f) { return f.level === 'error' || f.level === 'warn'; }).slice(0, 4);
    if (warn.length) h += '<div class="pd-box pd-check"><b>자동 점검에서 확인할 것</b>' + warn.map(function (f) { return '<div>· ' + esc(f.msg) + '</div>'; }).join('') + '</div>';
    if (p.notes) h += '<div class="pd-box"><b>메모</b>' + esc(p.notes) + '</div>';
    h += '<div class="pd-after"><b>수업 후</b> <span class="box"></span>잘됨 <span class="box"></span>보통 <span class="box"></span>수정 &nbsp; 다음 주에 바꿀 것:<div class="pd-line"></div><div class="pd-line"></div></div></section>';
    return h;
  }
  function printSheets(html) {
    const root = $('#print-root');
    root.innerHTML = '<div class="ptoolbar"><b>인쇄 미리보기</b><span class="grow"></span><span class="small">인쇄 창에서 "배경 그래픽"을 켜면 메인 세트 음영이 나옵니다.</span><button class="btn primary" data-act="doPrint">인쇄</button><button class="btn" data-act="closePrint">닫기</button></div>' + html;
    root.classList.add('preview'); document.body.classList.add('printing');
  }

  /* ---------------- 이벤트 ---------------- */
  function findBlock(p, el) { const bid = el.closest('[data-bid]') && el.closest('[data-bid]').dataset.bid; return p.blocks.find(function (b) { return b.id === bid; }); }
  function findSet(b, el) { const sid = el.closest('[data-sid]') && el.closest('[data-sid]').dataset.sid; return b && b.sets.find(function (s) { return s.id === sid; }); }

  const actions = {
    tab: function (el) { ui.view = el.dataset.view; render(); },
    new: function () { const p = E.newProgram({ cls: ui.filterCls || '중급' }); ui.currentId = p.id; ui.lastLocal[p.id] = p.updatedAt; S.saveProgram(p); render(); },
    examples: function () { const ex = examples(); ex.forEach(function (p) { S.saveProgram(p); }); ui.currentId = ex[0].id; render(); toast('가이드 예시 3개를 불러왔습니다'); },
    open: function (el) { ui.currentId = el.dataset.id; render(); window.scrollTo(0, 0); },
    filterCls: function (el) { ui.filterCls = el.dataset.v; renderList(); },
    dup: function () { const p = cur(); const c = E.cloneProgram(p, false); S.saveProgram(c); ui.currentId = c.id; render(); toast('복제했습니다'); },
    nextWeek: function () { const p = cur(); const c = E.cloneProgram(p, true); S.saveProgram(c); ui.currentId = c.id; render(); toast(c.week + '주차로 복제했습니다. 메인 세트는 변수 하나만 바꿔보세요'); },
    delProgram: function () { const p = cur(); if (!confirm('「' + p.title + '」를 삭제할까요?')) return; S.deleteProgram(p.id); ui.currentId = null; render(); },
    addSpecial: function () { const p = cur(); p.specials = p.specials || []; p.specials.push({ id: E.uid('sp'), who: '', note: '' }); touch(p, true); },
    delSpecial: function (el) { const p = cur(); p.specials = p.specials.filter(function (s) { return s.id !== el.dataset.id; }); touch(p, true); },
    addBlock: function (el) { const p = cur(); p.blocks.push(E.newBlock(el.dataset.stage, 5, [])); touch(p, true); },
    delBlock: function (el) { const p = cur(); const b = findBlock(p, el); if (b.sets.length && !confirm('「' + b.title + '」 블록과 세트를 삭제할까요?')) return; p.blocks = p.blocks.filter(function (x) { return x !== b; }); touch(p, true); },
    moveBlock: function (el) { const p = cur(); const b = findBlock(p, el); const i = p.blocks.indexOf(b), j = i + Number(el.dataset.d); if (j < 0 || j >= p.blocks.length) return; p.blocks.splice(i, 1); p.blocks.splice(j, 0, b); touch(p, true); },
    addSet: function (el) { const p = cur(); const b = findBlock(p, el); const last = b.sets[b.sets.length - 1]; const z = b.stage === 'warmup' || b.stage === 'cooldown' ? (b.stage === 'cooldown' ? 0 : 1) : (b.stage === 'main' ? 2 : 1);
      const s = E.newSet(last ? { stroke: last.stroke, zone: last.zone, dist: last.dist, reps: last.reps, rest: last.rest, interval: last.interval } : { zone: z, type: b.stage === 'skill' ? 'drill' : 'swim' }); b.sets.push(s); ui.openSets[s.id] = false; touch(p, true); },
    delSet: function (el) { const p = cur(); const b = findBlock(p, el); const s = findSet(b, el); b.sets = b.sets.filter(function (x) { return x !== s; }); touch(p, true); },
    copySet: function (el) { const p = cur(); const b = findBlock(p, el); const s = findSet(b, el); const c = E.newSet(JSON.parse(JSON.stringify(Object.assign({}, s, { id: undefined })))); c.id = E.uid('s'); b.sets.splice(b.sets.indexOf(s) + 1, 0, c); touch(p, true); },
    moveSet: function (el) { const p = cur(); const b = findBlock(p, el); const s = findSet(b, el); const i = b.sets.indexOf(s), j = i + Number(el.dataset.d); if (j < 0 || j >= b.sets.length) return; b.sets.splice(i, 1); b.sets.splice(j, 0, s); touch(p, true); },
    toggleSet: function (el) { const sid = el.closest('[data-sid]').dataset.sid; ui.openSets[sid] = !ui.openSets[sid]; renderEditor(); },
    equip: function (el) { const p = cur(); const b = findBlock(p, el); const s = findSet(b, el); s.equip = s.equip || []; const v = el.dataset.v; const i = s.equip.indexOf(v); if (i >= 0) s.equip.splice(i, 1); else s.equip.push(v); el.classList.toggle('on'); touch(p, false); },
    reflect: function (el) { const p = cur(); p.reflection = p.reflection || {}; p.reflection.result = p.reflection.result === el.dataset.v ? '' : el.dataset.v; touch(p, true); },
    goto: function (el) {
      const t = el.dataset.s ? document.getElementById('set-' + el.dataset.s) : document.getElementById('blk-' + el.dataset.b);
      if (el.dataset.s && !ui.openSets[el.dataset.s]) { ui.openSets[el.dataset.s] = true; renderEditor(); }
      const tt = el.dataset.s ? document.getElementById('set-' + el.dataset.s) : t;
      if (tt) { tt.scrollIntoView({ behavior: 'smooth', block: 'center' }); tt.animate && tt.animate([{ outline: '3px solid #E8833A' }, { outline: '3px solid transparent' }], { duration: 1600 }); }
    },
    entry: function (el) { openEntry(el.dataset.id); },
    closeDrawer: function () { $('#drawer').classList.remove('on'); },
    toLibrary: function (el) { const e = entryById(el.dataset.id); ui.view = 'library'; ui.libCat = e ? e.cat : '전체'; ui.libQuery = ''; $('#drawer').classList.remove('on'); render(); setTimeout(function () { const t = document.getElementById('entry-' + el.dataset.id); if (t) t.scrollIntoView({ block: 'center' }); }, 50); },
    closeModal: closeModal,
    cuePicker: function () {
      const p = cur();
      let h = '<p class="small muted">누르면 오늘의 큐로 들어갑니다. 외적 큐는 물·벽·바닥을 주어로, 5단어 안팎.</p><table class="t"><tr><th>영법</th><th>국면 / 오류</th><th>큐</th></tr>';
      L.CUES.forEach(function (c) { c[2].split(' / ').forEach(function (q) { h += '<tr><td>' + c[0] + '</td><td>' + c[1] + '</td><td><button class="chip" data-act="setCue" data-v="' + esc(q) + '">' + esc(q) + '</button></td></tr>'; }); });
      L.ERRORS.forEach(function (e) { h += '<tr><td>' + e.stroke + '</td><td>' + esc(e.error) + '</td><td><button class="chip" data-act="setCue" data-v="' + esc(e.cue) + '">' + esc(e.cue) + '</button></td></tr>'; });
      modal('큐 고르기 · ' + p.title, h + '</table>');
    },
    setCue: function (el) { const p = cur(); p.cue = el.dataset.v; closeModal(); touch(p, true); },
    bank: function (el) {
      const p = cur(); const b = findBlock(p, el); ui.bankTarget = b.id;
      const list = L.SET_BANK.slice().sort(function (x, y) { return (x.cls === p.cls ? -1 : 0) - (y.cls === p.cls ? -1 : 0); });
      let h = '<p class="small muted">「' + esc(b.title) + '」에 추가합니다. ' + esc(p.cls) + '반 세트가 위에 있습니다.</p><table class="t"><tr><th>#</th><th>반</th><th>목적</th><th>세트</th><th>강도</th><th></th></tr>';
      list.forEach(function (s) { h += '<tr' + (s.cls === p.cls ? ' style="background:var(--accent-soft)"' : '') + '><td>' + s.n + '</td><td>' + s.cls + '</td><td>' + esc(s.purpose) + '</td><td>' + esc(s.text) + '<div class="small muted">' + esc(s.tip) + '</div></td><td>Z' + esc(s.zone) + '</td><td><button class="btn small primary" data-act="bankAdd" data-n="' + s.n + '">추가</button></td></tr>'; });
      modal('세트 뱅크', h + '</table>');
    },
    bankAdd: function (el) { const p = cur(); const b = p.blocks.find(function (x) { return x.id === ui.bankTarget; }); addBank(p, b, Number(el.dataset.n)); closeModal(); },
    bankToMain: function (el) { const p = cur(); let b = p.blocks.find(function (x) { return x.stage === 'main'; }); if (!b) { b = E.newBlock('main', 15, []); p.blocks.push(b); } addBank(p, b, Number(el.dataset.n)); ui.view = 'program'; render(); },
    errDrill: function (el) {
      const p = cur(); const b = findBlock(p, el); ui.bankTarget = b.id;
      let h = '<p class="small muted">누르면 「' + esc(b.title) + '」에 <b>드릴 2×25 → 같은 큐로 전체 영법 2×25</b>가 들어갑니다(드릴 1 : 전체 2 원칙).</p><table class="t"><tr><th>영법</th><th>오류</th><th>드릴</th><th>큐</th><th></th></tr>';
      L.ERRORS.forEach(function (e) { h += '<tr><td>' + e.stroke + '</td><td>' + esc(e.error) + '<div class="small muted">' + esc(e.cause) + '</div></td><td>' + esc(e.drill) + '</td><td>"' + esc(e.cue) + '"</td><td><button class="btn small primary" data-act="errAdd" data-id="' + e.id + '">추가</button></td></tr>'; });
      modal('오류 → 드릴 → 큐', h + '</table>');
    },
    errAdd: function (el) {
      const p = cur(); const b = p.blocks.find(function (x) { return x.id === ui.bankTarget; }); const e = L.ERRORS.find(function (x) { return x.id === el.dataset.id; });
      b.sets.push(E.newSet({ reps: 2, dist: 25, stroke: e.stroke, type: 'drill', zone: 1, rest: 15, desc: e.drill.split(',')[0], cue: e.cue, isNew: false }));
      b.sets.push(E.newSet({ reps: 2, dist: 25, stroke: e.stroke, type: 'swim', zone: 1, rest: 20, desc: '같은 큐로 ' + e.stroke, cue: e.cue }));
      if (!p.cue) p.cue = e.cue;
      closeModal(); touch(p, true); toast('드릴과 전체 영법 세트를 추가했습니다');
    },
    claudePrompt: function () {
      const p = cur(); const t = E.buildClaudePrompt(p, ctxOf(p));
      modal('Claude 요청문', '<p class="small muted">복사해서 Claude에 붙여넣으세요. 이 프로그램의 반·방향성·요일·주차·특이사항·가이드 기준이 들어 있습니다. 받은 답은 "Claude 답 붙여넣기"에 넣으면 됩니다.</p><textarea readonly id="cp-text">' + esc(t) + '</textarea><div class="row" style="margin-top:8px"><button class="btn primary" data-act="copyArea" data-t="cp-text">복사</button></div>');
    },
    reviewPrompt: function () {
      const p = cur(); const t = E.buildReviewPrompt(p, ctxOf(p));
      modal('Claude 검토 요청문', '<p class="small muted">수업안과 자동 검사 결과를 함께 담았습니다. Claude에 붙여넣어 더 깊은 검토를 받으세요.</p><textarea readonly id="rv-text">' + esc(t) + '</textarea><div class="row" style="margin-top:8px"><button class="btn primary" data-act="copyArea" data-t="rv-text">복사</button></div>');
    },
    copyArea: function (el) { const ta = document.getElementById(el.dataset.t); copyText(ta.value); },
    claudeImport: function () {
      modal('Claude 답 붙여넣기', '<p class="small muted">Claude 답 전체나 ```json 코드블록을 붙여넣으세요. 반·방향성·요일·주차·특이사항은 지금 프로그램 값을 그대로 씁니다.</p><textarea id="ci-text" placeholder="여기에 붙여넣기"></textarea><div id="ci-msg" class="small" style="margin-top:6px"></div><div class="row" style="margin-top:8px"><button class="btn primary" data-act="ciNew">새 프로그램으로 만들기</button><button class="btn" data-act="ciReplace">지금 프로그램의 블록을 바꾸기</button></div>');
    },
    ciNew: function () { importClaude(false); },
    ciReplace: function () { importClaude(true); },
    print2: function () { const p = cur(); printSheets(sheetLane(p, null, null)); },
    print1: function (el) { const s = S.state.slots[el.closest('[data-slot]').dataset.slot]; printSheets(sheetOverview(s)); },
    print12: function (el) { const s = S.state.slots[el.closest('[data-slot]').dataset.slot]; let h = sheetOverview(s); (s.lanes || []).forEach(function (l) { const p = l.programId && S.getProgram(l.programId); if (p) h += sheetLane(p, s, l); }); printSheets(h); },
    doPrint: function () { window.print(); },
    closePrint: function () { const r = $('#print-root'); r.classList.remove('preview'); r.innerHTML = ''; document.body.classList.remove('printing'); },
    addSlot: function () { const id = E.uid('t'); S.saveSlot({ id: id, day: '월', time: '', name: '', notes: '', lanes: [{ id: E.uid('l'), lane: '1', programId: null, headcount: '' }] }); },
    delSlot: function (el) { if (!confirm('이 타임을 삭제할까요? (프로그램은 남습니다)')) return; S.deleteSlot(el.closest('[data-slot]').dataset.slot); },
    addLane: function (el) { const s = S.state.slots[el.closest('[data-slot]').dataset.slot]; s.lanes.push({ id: E.uid('l'), lane: String((s.lanes.length || 0) + 1), programId: null, headcount: '' }); S.saveSlot(s); },
    delLane: function (el) { const s = S.state.slots[el.closest('[data-slot]').dataset.slot]; const lid = el.closest('[data-lane]').dataset.lane; s.lanes = s.lanes.filter(function (l) { return l.id !== lid; }); S.saveSlot(s); },
    libCat: function (el) { ui.libCat = el.dataset.v; ui.libQuery = ''; renderLibrary(); },
    toggleRule: function (el) { S.saveSettings(function (st) { st.disabledRules = st.disabledRules || []; const i = st.disabledRules.indexOf(el.dataset.id); if (i >= 0) st.disabledRules.splice(i, 1); else st.disabledRules.push(el.dataset.id); }); toast('검사 설정을 바꿨습니다'); },
    resetProfiles: function () { if (!confirm('반별 기준을 가이드 기본값으로 되돌릴까요?')) return; S.saveSettings(function (st) { st.profiles = {}; }); },
    addCustom: function () { const t = $('#ce-title').value.trim(); if (!t) return toast('제목을 입력하세요'); S.saveSettings(function (st) { st.customEntries = st.customEntries || []; st.customEntries.push({ id: E.uid('ce'), title: t, body: $('#ce-body').value.trim(), source: $('#ce-src').value.trim() }); }); },
    delCustom: function (el) { S.saveSettings(function (st) { st.customEntries = (st.customEntries || []).filter(function (e) { return e.id !== el.dataset.id; }); }); },
    exportFile: function () { const ok = download('수영프로그램-백업-' + new Date().toISOString().slice(0, 10) + '.json', S.exportJSON()); if (!ok) actions.exportText(); else toast('백업 파일을 저장했습니다'); },
    exportText: function () { modal('백업 텍스트', '<p class="small muted">파일 저장이 막힌 환경이면 이 글 전체를 복사해 메모장 등에 .json으로 저장하세요.</p><textarea readonly id="bk-text">' + esc(S.exportJSON()) + '</textarea><div class="row" style="margin-top:8px"><button class="btn primary" data-act="copyArea" data-t="bk-text">복사</button></div>'); },
    importText: function () { modal('텍스트로 불러오기', '<textarea id="im-text" placeholder="백업 텍스트 붙여넣기"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" data-act="doImportText">합치기</button><button class="btn danger" data-act="doImportReplace">전부 바꾸기</button></div>'); },
    doImportText: function () { doImport($('#im-text').value, false); },
    doImportReplace: function () { if (confirm('지금 데이터를 모두 지우고 백업으로 바꿀까요?')) doImport($('#im-text').value, true); }
  };
  function addBank(p, b, n) {
    const bank = L.SET_BANK.find(function (x) { return x.n === n; });
    bank.sets.forEach(function (s) { b.sets.push(E.newSet(JSON.parse(JSON.stringify(s)))); });
    touch(p, true); toast('세트 #' + n + '를 「' + b.title + '」에 추가했습니다');
  }
  function importClaude(replace) {
    const p = cur(); const msg = $('#ci-msg');
    try {
      const r = E.parseClaudeAnswer($('#ci-text').value, p);
      if (replace) { p.blocks = r.program.blocks; if (r.program.cue) p.cue = r.program.cue; touch(p, true); }
      else { r.program.title = r.program.title || (p.title + ' (Claude)'); S.saveProgram(r.program); ui.currentId = r.program.id; render(); }
      closeModal(); toast('가져왔습니다. 오른쪽 자동 피드백을 확인하세요' + (r.warnings.length ? ' (' + r.warnings.length + '건 자동 보정)' : ''));
    } catch (e) { msg.textContent = '⚠ ' + e.message; msg.style.color = 'var(--error)'; }
  }
  function doImport(text, replace) {
    try { const r = S.importJSON(text, replace); closeModal(); toast('불러왔습니다: 프로그램 ' + r.programs + '개, 타임 ' + r.slots + '개'); render(); }
    catch (e) { alert('불러오기 실패: ' + e.message); }
  }

  document.addEventListener('click', function (ev) {
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const fn = actions[el.dataset.act]; if (fn) { ev.preventDefault(); fn(el); }
  });
  document.addEventListener('change', function (ev) {
    const el = ev.target;
    if (el.dataset.actFile === 'import') { const f = el.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = function () { doImport(rd.result, false); }; rd.readAsText(f); return; }
    handleInput(ev, true);
  });
  document.addEventListener('input', function (ev) { handleInput(ev, false); });

  function val(el) { if (el.type === 'checkbox') return el.checked; if (el.dataset.num) { return el.value === '' ? '' : Number(el.value); } return el.value; }
  function handleInput(ev, isChange) {
    const el = ev.target;
    if (el.dataset.ui) { if (isChange) return; ui[el.dataset.ui] = el.value; if (el.dataset.ui === 'search') renderList(); if (el.dataset.ui === 'libQuery') { renderLibrary(); const i = $('[data-ui="libQuery"]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } return; }
    const p = cur();
    if (el.dataset.f && p) {
      if (el.tagName === 'SELECT' && !isChange) return;
      p[el.dataset.f] = val(el);
      if (el.dataset.f === 'pattern') { const days = p.pattern && L.DAY_ROLES[p.pattern] ? Object.keys(L.DAY_ROLES[p.pattern]) : null; if (days && days.indexOf(p.day) < 0) p.day = days[0]; }
      if (el.dataset.f === 'cls' && isChange && p.blocks.every(function (b) { return !b.sets.length; })) p.blocks = E.templateBlocks(p.cls);
      touch(p, !!el.dataset.structural && isChange); return;
    }
    if (el.dataset.sp && p) { const sp = p.specials.find(function (s) { return s.id === el.dataset.sp; }); if (sp) { sp[el.dataset.k] = el.value; touch(p, false); } return; }
    if (el.dataset.rf && p) { p.reflection = p.reflection || {}; p.reflection[el.dataset.rf] = el.value; touch(p, false); return; }
    if (el.dataset.bf && p) {
      if (el.tagName === 'SELECT' && !isChange) return;
      const b = findBlock(p, el); if (!b) return;
      b[el.dataset.bf] = el.dataset.bf === 'minutes' ? Number(el.value || 0) : el.value;
      if (el.dataset.bf === 'stage' && Object.keys(L.STAGES).some(function (k) { return L.STAGES[k].label === b.title; })) { b.title = L.STAGES[b.stage].label; touch(p, true); return; }
      touch(p, false); return;
    }
    if (el.dataset.sf && p) {
      if (el.tagName === 'SELECT' && !isChange) return;
      const b = findBlock(p, el); const s = findSet(b, el); if (!s) return;
      let v = val(el);
      if (el.dataset.sf === 'rest') v = el.value === '' ? null : Number(el.value);
      if (el.dataset.sf === 'interval') v = el.value.trim() || null;
      s[el.dataset.sf] = v; touch(p, false); return;
    }
    if (el.dataset.slf) { if (!isChange && el.tagName === 'SELECT') return; const s = S.state.slots[el.closest('[data-slot]').dataset.slot]; s[el.dataset.slf] = el.value; debounceSlot(s); return; }
    if (el.dataset.lf) { if (!isChange && el.tagName === 'SELECT') return; const s = S.state.slots[el.closest('[data-slot]').dataset.slot]; const l = s.lanes.find(function (x) { return x.id === el.closest('[data-lane]').dataset.lane; }); l[el.dataset.lf] = el.value || (el.dataset.lf === 'programId' ? null : ''); debounceSlot(s); return; }
    if (el.dataset.cf) { if (!isChange) return; S.saveSettings(function (st) { st.center = st.center || {}; let v = el.value; if (el.dataset.cf === 'diveAllowed') v = v === '' ? null : v === 'true'; st.center[el.dataset.cf] = v; }); return; }
    if (el.dataset.prof) { if (!isChange) return; S.saveSettings(function (st) { st.profiles = st.profiles || {}; st.profiles[el.dataset.prof] = st.profiles[el.dataset.prof] || {}; st.profiles[el.dataset.prof][el.dataset.k] = Number(el.value); }); toast(el.dataset.prof + '반 기준을 바꿨습니다'); }
  }
  let slotTimer = null;
  function debounceSlot(s) { clearTimeout(slotTimer); slotTimer = setTimeout(function () { S.saveSlot(s); }, 400); }

  window.addEventListener('afterprint', function () { /* 미리보기는 그대로 둠 */ });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeModal(); $('#drawer').classList.remove('on'); } });

  /* ---------------- 시작 ---------------- */
  S.init();
  const first = S.programs()[0]; if (first) ui.currentId = first.id;
  render();
})();
