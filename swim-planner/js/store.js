/* =========================================================================
   저장소: 브라우저(localStorage) + (Claude 아티팩트로 열었을 때) 개인 db
   - 데이터 구조: { programs: {id: program}, slots: {id: slot}, settings: {...} }
   - 화면과 분리되어 있어 UI를 바꿔도 데이터는 그대로입니다.
   ========================================================================= */
(function (global) {
  'use strict';
  const KEY = 'swimPlanner.v1';
  const listeners = [];
  const state = { programs: {}, slots: {}, settings: defaultSettings() };
  let db = null, userId = null, remoteReady = false;
  const pending = {}; let flushTimer = null;

  function defaultSettings() {
    return { profiles: {}, disabledRules: [], customEntries: [], center: { name: '', depthStart: '', depthDeep: '', diveAllowed: null, lanes: 6 }, updatedAt: 0 };
  }

  function loadLocal() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); merge(d); }
      return true;
    } catch (e) { return false; }
  }
  function saveLocal() {
    try { global.localStorage && global.localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }
  function merge(d) {
    if (!d) return;
    ['programs', 'slots'].forEach(function (k) {
      Object.keys(d[k] || {}).forEach(function (id) {
        const a = state[k][id], b = d[k][id];
        if (!a || (b.updatedAt || 0) >= (a.updatedAt || 0)) state[k][id] = b;
      });
      (d.deleted || []).forEach(function (id) { delete state[k][id]; });
    });
    if (d.settings && (d.settings.updatedAt || 0) >= (state.settings.updatedAt || 0)) state.settings = Object.assign(defaultSettings(), d.settings);
  }
  function emit() { listeners.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }

  /* ---------- 아티팩트 db (있을 때만) ---------- */
  function connectRemote() {
    if (!global.claude || typeof global.claude.use !== 'function') return;
    Promise.all([global.claude.use('db'), global.claude.use('user')]).then(function (r) {
      const d = r[0], u = r[1];
      if (!d || !u) return;
      return u.id().then(function (id) {
        if (!id) return;
        db = d; userId = id;
        const col = db.collection('data/users/' + userId);
        let first = true;
        const timer = setTimeout(function () { if (first) status('클라우드 저장 응답 없음 · 브라우저에만 저장 중'); }, 10000);
        col.onSnapshot(function (snap) {
          if (snap.metadata && snap.metadata.fromCache && first) return;
          clearTimeout(timer);
          const incoming = { programs: {}, slots: {}, settings: null };
          snap.docs.forEach(function (doc) {
            const v = doc.data(); if (!v || !v.kind) return;
            const val = JSON.parse(JSON.stringify(v.value));
            if (v.kind === 'program') incoming.programs[doc.id] = val;
            else if (v.kind === 'slot') incoming.slots[doc.id] = val;
            else if (v.kind === 'settings') incoming.settings = val;
          });
          merge(incoming);
          if (first) {
            first = false; remoteReady = true;
            // 브라우저에만 있던 항목을 올림 (최초 1회)
            Object.keys(state.programs).forEach(function (id) { if (!incoming.programs[id]) queue('program', id); });
            Object.keys(state.slots).forEach(function (id) { if (!incoming.slots[id]) queue('slot', id); });
            if (!incoming.settings && state.settings.updatedAt) queue('settings', 'settings');
            status('클라우드에 저장됨 (Claude 계정)');
          }
          saveLocal(); emit();
        }, function (err) { clearTimeout(timer); status('클라우드 저장 불가 · 브라우저에만 저장 중'); console.warn(err); });
      });
    }).catch(function (e) { console.warn(e); });
  }
  function queue(kind, id) {
    if (!db || !userId) return;
    pending[kind + ':' + id] = { kind: kind, id: id };
    clearTimeout(flushTimer); flushTimer = setTimeout(flush, 700);
  }
  function flush() {
    if (!db || !remoteReady) { flushTimer = setTimeout(flush, 1500); return; }
    const items = Object.keys(pending).map(function (k) { const v = pending[k]; delete pending[k]; return v; });
    (function next() {
      const it = items.shift(); if (!it) return;
      const ref = db.doc('data/users/' + userId + '/' + it.id);
      let p;
      if (it.kind === 'program') p = state.programs[it.id] ? ref.set({ kind: 'program', value: state.programs[it.id] }) : ref.delete();
      else if (it.kind === 'slot') p = state.slots[it.id] ? ref.set({ kind: 'slot', value: state.slots[it.id] }) : ref.delete();
      else p = ref.set({ kind: 'settings', value: state.settings });
      Promise.resolve(p).then(next, function (e) { console.warn(e); status('클라우드 저장 실패 · 브라우저에는 저장됨'); next(); });
    })();
  }
  let statusText = '브라우저에 저장 중';
  function status(t) { statusText = t; emit(); }

  /* ---------- 공개 API ---------- */
  const Store = {
    init: function () {
      const ok = loadLocal();
      if (!ok) statusText = '이 환경에서는 브라우저 저장이 막혀 있습니다. 백업 파일로 보관하세요.';
      connectRemote();
      return state;
    },
    state: state,
    status: function () { return statusText; },
    subscribe: function (fn) { listeners.push(fn); },
    programs: function () { return Object.keys(state.programs).map(function (k) { return state.programs[k]; }).sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); }); },
    slots: function () { const order = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 7 }; return Object.keys(state.slots).map(function (k) { return state.slots[k]; }).sort(function (a, b) { return ((order[a.day] || 9) - (order[b.day] || 9)) || String(a.time).localeCompare(String(b.time)); }); },
    getProgram: function (id) { return state.programs[id] || null; },
    saveProgram: function (p) { p.updatedAt = Date.now(); state.programs[p.id] = p; saveLocal(); queue('program', p.id); emit(); },
    deleteProgram: function (id) {
      delete state.programs[id];
      Object.keys(state.slots).forEach(function (sid) { const s = state.slots[sid]; let ch = false; (s.lanes || []).forEach(function (l) { if (l.programId === id) { l.programId = null; ch = true; } }); if (ch) { s.updatedAt = Date.now(); queue('slot', sid); } });
      saveLocal(); queue('program', id); emit();
    },
    saveSlot: function (s) { s.updatedAt = Date.now(); state.slots[s.id] = s; saveLocal(); queue('slot', s.id); emit(); },
    deleteSlot: function (id) { delete state.slots[id]; saveLocal(); queue('slot', id); emit(); },
    saveSettings: function (fn) { fn(state.settings); state.settings.updatedAt = Date.now(); saveLocal(); queue('settings', 'settings'); emit(); },
    exportJSON: function () { return JSON.stringify({ app: 'swim-planner', version: 1, exportedAt: new Date().toISOString(), programs: state.programs, slots: state.slots, settings: state.settings }, null, 1); },
    importJSON: function (text, replace) {
      const d = JSON.parse(text);
      if (!d || d.app !== 'swim-planner') throw new Error('이 도구의 백업 파일이 아닙니다.');
      if (replace) { state.programs = {}; state.slots = {}; }
      Object.assign(state.programs, d.programs || {});
      Object.assign(state.slots, d.slots || {});
      if (d.settings) state.settings = Object.assign(defaultSettings(), d.settings, { updatedAt: Date.now() });
      saveLocal();
      Object.keys(state.programs).forEach(function (id) { queue('program', id); });
      Object.keys(state.slots).forEach(function (id) { queue('slot', id); });
      queue('settings', 'settings');
      emit();
      return { programs: Object.keys(d.programs || {}).length, slots: Object.keys(d.slots || {}).length };
    }
  };
  global.SWIM_STORE = Store;
})(window);
