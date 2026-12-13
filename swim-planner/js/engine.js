/* =========================================================================
   피드백 엔진 (화면과 무관한 순수 계산)
   - analyze(program, ctx) → { stats, findings, summary }
   - 규칙마다 자료실 기준(refs)을 연결합니다.
   - UI를 바꿔도 이 파일은 그대로 둡니다.
   ========================================================================= */
(function (global) {
  'use strict';
  const L = global.SWIM_LIB;

  /* ---------------- 유틸 ---------------- */
  function uid(prefix) { return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); }
  function num(v, d) { const n = Number(v); return Number.isFinite(n) ? n : (d === undefined ? 0 : d); }
  function fmtSec(s) { s = Math.round(num(s)); if (!s) return ''; const m = Math.floor(s / 60), r = s % 60; return m + ':' + String(r).padStart(2, '0'); }
  function parseSec(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return v;
    const t = String(v).trim().replace(/^@/, '');
    if (/^\d+:\d{1,2}$/.test(t)) { const [m, s] = t.split(':').map(Number); return m * 60 + s; }
    const n = Number(t.replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : null;
  }
  function pct(a, b) { return b > 0 ? Math.round((a / b) * 100) : 0; }
  function text(set) { return [set.desc, set.easier, set.cue].join(' '); }
  function allSets(p) { const out = []; (p.blocks || []).forEach(function (b, bi) { (b.sets || []).forEach(function (s, si) { out.push({ set: s, block: b, bi: bi, si: si }); }); }); return out; }

  function profileOf(p, settings) {
    const base = L.CLASS_PROFILES[p.cls] || L.CLASS_PROFILES['중급'];
    const ov = settings && settings.profiles && settings.profiles[p.cls];
    return ov ? Object.assign({}, base, ov) : base;
  }

  /* ---------------- 새 객체 ---------------- */
  function newSet(o) {
    return Object.assign({ id: uid('s'), reps: 4, dist: 25, stroke: '자유형', type: 'swim', zone: 1, interval: null, rest: 20, equip: [], desc: '', easier: '', cue: '', isNew: false, dive: false, breath: false }, o || {});
  }
  function newBlock(stage, minutes, sets) {
    return { id: uid('b'), stage: stage, title: (L.STAGES[stage] || L.STAGES.other).label, minutes: minutes, sets: (sets || []).map(newSet) };
  }
  function templateBlocks(cls) {
    const pr = L.CLASS_PROFILES[cls] || L.CLASS_PROFILES['중급'];
    const m = pr.minutes;
    const mid = function (r) { return Math.round((r[0] + r[1]) / 2); };
    if (cls === '시니어') {
      return [newBlock('check', 3), newBlock('warmup', mid(m.warmup) - 3, [{ reps: 1, dist: 0, stroke: '걷기', type: 'walk', zone: 0, rest: 0, desc: '수중 걷기·관절 가동' }]),
        newBlock('balance', mid(m.balance), [{ reps: 1, dist: 0, stroke: '걷기', type: 'walk', zone: 0, rest: 0, desc: '한발 서기·옆걸음·수중 스쿼트·누들 저항' }]),
        newBlock('main', mid(m.main) + 4, []), newBlock('cooldown', mid(m.close), [{ reps: 1, dist: 50, stroke: '배영', type: 'swim', zone: 0, rest: 0, desc: '편한 수영 + 스트레칭' }])];
    }
    const close = mid(m.close);
    return [newBlock('check', 3), newBlock('warmup', mid(m.warmup), []), newBlock('skill', mid(m.skill), []),
      newBlock('main', mid(m.main), []), newBlock('apply', Math.max(2, close - 3), []), newBlock('cooldown', 3, [])];
  }
  function newProgram(o) {
    const cls = (o && o.cls) || '중급';
    const now = new Date();
    return Object.assign({
      id: uid('p'), title: '새 프로그램', cls: cls, level: '', goal: 'refine', pattern: '월수금', day: '월',
      month: now.getMonth() + 1, week: 1, returnWeek: false, duration: 50, pool: 25, headcount: '', cue: '', notes: '',
      specials: [], prevId: null, blocks: templateBlocks(cls), reflection: { result: '', next: '' },
      createdAt: Date.now(), updatedAt: Date.now()
    }, o || {});
  }
  function cloneProgram(p, asNextWeek) {
    const c = JSON.parse(JSON.stringify(p));
    c.id = uid('p'); c.createdAt = Date.now(); c.updatedAt = Date.now();
    c.blocks.forEach(function (b) { b.id = uid('b'); b.sets.forEach(function (s) { s.id = uid('s'); s.isNew = false; }); });
    c.reflection = { result: '', next: '' };
    if (asNextWeek) {
      c.prevId = p.id; c.week = Math.min(5, num(p.week, 1) + 1);
      c.title = p.title.replace(/\s*\(\d주차\)$/, '') + ' (' + c.week + '주차)';
    } else { c.prevId = null; c.title = p.title + ' 사본'; }
    return c;
  }

  /* ---------------- 통계 ---------------- */
  const TYPE_FACTOR = { swim: 1, drill: 1.3, kick: 1.45, pull: 1.05, test: 1, play: 1.2, walk: 0, float: 1.5 };
  function setWork(set, pr) {
    // 한 번 반복의 예상 수영 시간(초)
    const z = L.ZONES[Math.max(0, Math.min(6, num(set.zone)))];
    const tf = TYPE_FACTOR[set.type] === undefined ? 1 : TYPE_FACTOR[set.type];
    let f = z.factor * tf;
    if ((set.equip || []).some(function (e) { return /오리발|숏핀/.test(e); })) f *= 0.85;
    return (num(set.dist) / 100) * pr.pace * f;
  }
  function setTime(set, pr) {
    const reps = Math.max(1, num(set.reps, 1));
    const work = setWork(set, pr);
    const iv = parseSec(set.interval);
    if (iv) return { total: reps * iv, work: work, rest: iv - work, interval: iv };
    const rest = num(parseSec(set.rest), 0);
    return { total: reps * (work + rest) - (reps > 1 ? 0 : 0), work: work, rest: rest, interval: null };
  }
  function setDist(s) { return Math.max(0, num(s.reps, 1)) * Math.max(0, num(s.dist)); }

  function computeStats(p, settings) {
    const pr = profileOf(p, settings);
    const st = { total: 0, byZone: [0, 0, 0, 0, 0, 0, 0], byType: {}, byStroke: {}, equipDist: 0, hiDist: 0, mainDist: 0,
      mainZoneDist: [0, 0, 0, 0, 0, 0, 0], minutes: 0, estMinutes: 0, blocks: [], maxZone: 0, mainMaxZone: 0, groupMinutes: {} };
    (p.blocks || []).forEach(function (b) {
      let bd = 0, bt = 0;
      (b.sets || []).forEach(function (s) {
        const d = setDist(s); const z = Math.max(0, Math.min(6, num(s.zone)));
        bd += d; bt += setTime(s, pr).total;
        st.total += d; st.byZone[z] += d;
        st.byType[s.type] = (st.byType[s.type] || 0) + d;
        st.byStroke[s.stroke] = (st.byStroke[s.stroke] || 0) + d;
        if ((s.equip || []).length) st.equipDist += d;
        if (z >= 4 && d > 0) st.hiDist += d;
        if (d > 0 && s.type !== 'walk') st.maxZone = Math.max(st.maxZone, z);
        if (b.stage === 'main') { st.mainDist += d; st.mainZoneDist[z] += d; if (d > 0) st.mainMaxZone = Math.max(st.mainMaxZone, z); }
      });
      const mins = num(b.minutes);
      st.minutes += mins;
      const grp = (L.STAGES[b.stage] || L.STAGES.other).group;
      st.groupMinutes[grp] = (st.groupMinutes[grp] || 0) + mins;
      st.blocks.push({ id: b.id, dist: bd, estMin: bt / 60, minutes: mins });
      st.estMinutes += bt / 60;
    });
    st.hiPct = pct(st.hiDist, st.total);
    st.equipPct = pct(st.equipDist, st.total);
    st.lowPct = pct(st.byZone[0] + st.byZone[1] + st.byZone[2], st.total);
    return st;
  }

  /* ---------------- 키워드 ---------------- */
  const KW = {
    safety: /뜨기|입영|서기|롤|생존|누워|잠수|퇴수|착의|부상|떠오르/,
    back: /배영|누워|등 대고|기초배영/,
    test: /측정|기록|테스트|평가|타임|트라이얼|SPL|스트로크 수/,
    play: /놀이|게임|릴레이|대결|이벤트|재미/,
    breath: /잠영|숨\s?참|저산소|하이폭|hypox|무호흡/i,
    dive: /다이빙|스타트대|블록 스타트|그랩|트랙 스타트|레이싱 스타트/,
    flip: /플립턴|플립 턴/,
    body: /팔꿈치|손목|손바닥|손가락|팔|어깨|무릎|발목|엉덩이|허리|골반|머리|고개|다리|몸통|등|턱|시선|배꼽|허벅지/,
    ext: /물|벽|바닥|라인|레인|천장|수면|킥판|레일|통|공|터널|시계|컵|하트|구멍|주머니|장대|앞으로|멀리|끝까지|스치|당기고|숨|쭉/
  };
  function hasKw(p, re) { return allSets(p).some(function (x) { return re.test(text(x.set)) || (re === KW.safety && x.set.type === 'float'); }); }

  /* ---------------- 규칙 ---------------- */
  // level: error(꼭 고칠 것) / warn(확인 필요) / info(참고) / ok(통과)
  function F(level, msg, refs, target) { return { level: level, msg: msg, refs: refs || [], target: target || null }; }

  const RULES = [
    /* --- 방향성 --- */
    { id: 'goal', group: '방향성', label: '목표와 구성이 맞는가', refs: ['per-month', 'c-time'],
      run: function (p, st, pr) {
        const out = []; const g = p.goal; const dur = num(p.duration, 50);
        const skillMin = (st.groupMinutes.skill || 0);
        const drills = allSets(p).filter(function (x) { return x.set.type === 'drill'; });
        if (g === 'newskill') {
          if (skillMin < dur * 0.3) out.push(F('warn', "목표가 '새 기술 도입'인데 기술 블록이 " + skillMin + '분(' + pct(skillMin, dur) + '%)입니다. 30% 이상(약 ' + Math.round(dur * 0.3) + '분)을 권합니다.', ['proto', 'c-time']));
          if (st.mainMaxZone > 2 && p.cls !== '연수') out.push(F('warn', "새 기술을 배우는 날 메인 세트 강도가 Z" + st.mainMaxZone + '입니다. 새 기술은 피로 전에, 메인은 Z2 이하로 두는 편이 좋습니다.', ['rules5', 'per-day']));
          if (!drills.length) out.push(F('info', '드릴 세트가 없습니다. 새 기술은 드릴 → 전체 영법 순서로 넣으세요.', ['p4']));
        } else if (g === 'refine') {
          if (!drills.length) out.push(F('info', '기술 정교화 수업에 드릴이 없습니다. 지난주 드릴을 이어 쓰면(3~4주) 기술이 굳습니다.', ['rules5']));
          if (!hasKw(p, KW.test)) out.push(F('info', '효율을 확인할 지표(스트로크 수·25m 기록)가 없습니다. 확인 블록에 하나 넣어보세요.', ['proto']));
        } else if (g === 'aerobic') {
          if (st.total && st.lowPct < 60) out.push(F('warn', '유산소 기초 목표인데 Z0~Z2 비중이 ' + st.lowPct + '%입니다. 60% 이상을 권합니다.', ['z-scale', 'p8']));
          if (st.mainMaxZone >= 3) out.push(F('info', '메인 세트에 Z' + st.mainMaxZone + '가 있습니다. 유산소 기초 주는 Z1~Z2 중심입니다.', ['z-scale']));
        } else if (g === 'threshold') {
          if (pr.forbidden.indexOf(3) >= 0) out.push(F('error', p.cls + '반은 Z3를 쓰지 않습니다. 목표를 바꾸거나 반 유형을 확인하세요.', ['c-vol']));
          else if (st.mainDist && pct(st.mainZoneDist[3], st.mainDist) < 50) out.push(F('warn', '역치 목표인데 메인 세트의 Z3 비중이 ' + pct(st.mainZoneDist[3], st.mainDist) + '%입니다. 메인의 절반 이상을 Z3로 구성하세요.', ['z-scale', 'per-day']));
          else if (!st.mainDist) out.push(F('warn', '역치 목표인데 메인 세트가 비어 있습니다.', ['proto']));
        } else if (g === 'speed') {
          if (pr.forbidden.indexOf(4) >= 0 || pr.hiMax === 0) out.push(F('error', p.cls + '반은 Z4 이상 고강도를 쓰지 않습니다. 목표와 반 유형이 충돌합니다.', ['c-vol']));
          else if (st.hiDist === 0 && st.byZone[6] === 0) out.push(F('warn', 'VO2·스피드 목표인데 Z4 이상 세트가 없습니다.', ['z-scale']));
        } else if (g === 'test') {
          if (!hasKw(p, KW.test) && !allSets(p).some(function (x) { return x.set.type === 'test'; })) out.push(F('warn', "평가·측정 목표인데 측정 세트가 없습니다. 세트 유형을 '측정'으로 지정하거나 기록 항목을 넣으세요.", ['per-month', 'lv']));
        } else if (g === 'recovery') {
          if (st.maxZone >= 3) out.push(F('warn', '회복·재미 목표인데 Z' + st.maxZone + ' 세트가 있습니다. Z0~Z2로 낮추세요.', ['per-month']));
          if (!hasKw(p, KW.play) && !allSets(p).some(function (x) { return x.set.type === 'play'; })) out.push(F('info', '놀이·릴레이·대결 같은 재미 요소를 하나 넣어보세요.', ['p10']));
        } else if (g === 'safety') {
          const n = allSets(p).filter(function (x) { return KW.safety.test(text(x.set)) || x.set.type === 'float'; }).length;
          if (n < 2) out.push(F('warn', '안전·생존수영 목표인데 안전 줄기 세트(뜨기·입영·서기 복귀·롤)가 ' + n + '개입니다. 2개 이상 넣으세요.', ['p1', 'lv']));
        } else if (g === 'senior') {
          if (!(p.blocks || []).some(function (b) { return b.stage === 'balance'; })) out.push(F('warn', "시니어 건강 목표인데 '균형·근력' 블록이 없습니다.", ['s-senior']));
        }
        return out;
      } },
    { id: 'monthTheme', group: '방향성', label: '연간 계획(월 주제)과 맞는가', refs: ['per-year'],
      applies: function (p) { return !!p.month; },
      run: function (p, st) {
        const m = L.MONTHS[num(p.month)]; if (!m) return [];
        const adv = ['고급', '상급', '연수'].indexOf(p.cls) >= 0;
        if (adv && st.mainDist) {
          const lo = Math.min.apply(null, m.zones) - 1, hi = Math.max.apply(null, m.zones) + 1;
          if (st.mainMaxZone > hi) return [F('info', p.month + '월 주제는 "' + m.theme + '"(강조 Z' + m.zones.join('·') + ')입니다. 메인 최고 강도 Z' + st.mainMaxZone + '는 이 달 흐름보다 높습니다.', ['per-year'])];
          if (st.mainMaxZone < lo) return [F('info', p.month + '월 주제는 "' + m.theme + '"(강조 Z' + m.zones.join('·') + ')입니다. 메인 강도가 이 달 흐름보다 낮습니다.', ['per-year'])];
        }
        if (!adv && num(p.month) === 1 && st.maxZone >= 3) return [F('info', '1월은 신규 등록이 많은 적응 달입니다. Z3 이상은 다음 달부터를 권합니다.', ['per-year', 'p9'])];
        return [];
      } },
    { id: 'weekCycle', group: '방향성', label: '월간 4주 사이클과 맞는가', refs: ['per-month'],
      applies: function (p) { return !!p.week; },
      run: function (p, st, pr) {
        const w = num(p.week); const out = [];
        if (w === 1 && st.hiDist > 0) out.push(F('info', '1주차(새 주제 도입)는 고강도가 낮은 주입니다. Z4 이상은 3주차에 두는 흐름을 권합니다.', ['per-month']));
        if (w === 3 && st.maxZone <= 1 && pr.forbidden.indexOf(2) < 0 && p.cls !== '초급' && p.cls !== '시니어') out.push(F('info', '3주차는 한 달 중 핵심 세트가 가장 강한 주입니다. 반 기준 안에서 강도를 한 단계 올려보세요.', ['per-month']));
        if (w === 4) {
          const mid = (pr.volMin + pr.volMax) / 2;
          if (st.total > mid) out.push(F('info', '4주차(평가·회복)는 부하를 30~40% 낮추는 주입니다. 현재 ' + st.total + 'm로 반 기준 중간값(' + Math.round(mid) + 'm)보다 많습니다.', ['per-month']));
          if (!hasKw(p, KW.test) && !allSets(p).some(function (x) { return x.set.type === 'test'; })) out.push(F('info', '4주차는 평가 주간입니다. 진급 기준을 확인할 측정·과제를 넣어보세요(○ 안정 / △ 부분 / × 미흡).', ['lv', 'per-month']));
        }
        return out;
      } },
    { id: 'dayRole', group: '방향성', label: '요일 역할과 맞는가', refs: ['per-day'],
      applies: function (p) { return !!(p.pattern && p.day && L.DAY_ROLES[p.pattern] && L.DAY_ROLES[p.pattern][p.day]); },
      run: function (p, st, pr) {
        const r = L.DAY_ROLES[p.pattern][p.day]; const out = [];
        if (st.maxZone > r.maxZone) out.push(F('warn', p.pattern + '반 ' + p.day + '요일 역할은 "' + r.role + '"입니다. Z' + st.maxZone + '는 이 요일 상한(Z' + r.maxZone + ')을 넘습니다. 고강도는 주 2회 이하, 사이에 저강도 하루.', ['per-day', 'p8']));
        if (r.wantZone !== null && st.maxZone < Math.min(r.wantZone, 3) - 0) {
          const allowed = pr.forbidden.indexOf(r.wantZone) < 0;
          if (allowed && p.goal !== 'test' && p.goal !== 'recovery' && num(p.week) !== 4) out.push(F('info', p.pattern + '반 ' + p.day + '요일은 "' + r.role + '" 날입니다. 이번 수업 최고 강도는 Z' + st.maxZone + '입니다.', ['per-day']));
        }
        return out;
      } },
    { id: 'returnWeek', group: '방향성', label: '복귀·신규 주 부하 조절', refs: ['p9'],
      applies: function (p) { return !!p.returnWeek; },
      run: function (p, st, pr, ctx) {
        const prev = ctx.prev;
        const base = prev ? computeStats(prev, ctx.settings).total : (pr.volMin + pr.volMax) / 2;
        if (st.total > base * 0.7) return [F('warn', '복귀·신규 주로 표시했습니다. 부하를 30~40% 낮추는 기준이면 약 ' + Math.round(base * 0.6) + '~' + Math.round(base * 0.7) + 'm입니다(현재 ' + st.total + 'm, 기준 ' + Math.round(base) + 'm' + (prev ? ' = 지난주' : ' = 반 중간값') + ').', ['p9'])];
        return [];
      } },

    /* --- 구성 --- */
    { id: 'timeTotal', group: '구성', label: '블록 시간 합계와 예상 소요 시간', refs: ['proto'],
      run: function (p, st) {
        const out = []; const dur = num(p.duration, 50);
        if (Math.abs(st.minutes - dur) > 2) out.push(F('warn', '블록 시간 합계가 ' + st.minutes + '분입니다(수업 ' + dur + '분).', ['proto']));
        (p.blocks || []).forEach(function (b, i) {
          const s = st.blocks[i]; if (!s || !b.sets.length) return;
          if (s.estMin > s.minutes * 1.2 + 1) out.push(F('warn', '「' + b.title + '」 예상 소요 ' + s.estMin.toFixed(1) + '분 > 배정 ' + s.minutes + '분. 반복 수나 거리를 줄이거나 시간을 늘리세요(예상은 반 평균 속도 기준 추정).', ['proto', 'z-lane'], { blockId: b.id }));
          else if (b.stage === 'main' && s.estMin < s.minutes * 0.5 && s.minutes >= 6) out.push(F('info', '「' + b.title + '」 예상 소요 ' + s.estMin.toFixed(1) + '분으로 배정 ' + s.minutes + '분보다 많이 짧습니다. 피드백·설명 시간이 아니라면 세트를 보강할 여유가 있습니다.', ['proto'], { blockId: b.id }));
        });
        return out;
      } },
    { id: 'timeAlloc', group: '구성', label: '반별 시간 배분', refs: ['c-time'],
      run: function (p, st, pr) {
        const out = []; const names = { warmup: '워밍업', skill: '기술(제시·드릴)', main: '메인', close: '체크·확인·정리', balance: '균형·근력' };
        Object.keys(pr.minutes).forEach(function (k) {
          const r = pr.minutes[k]; const v = st.groupMinutes[k] || 0;
          if (v < r[0] - 3 || v > r[1] + 3) out.push(F('info', names[k] + ' ' + v + '분 (반 기준 ' + (r[0] === r[1] ? r[0] : r[0] + '~' + r[1]) + '분). 의도한 배분이면 괜찮습니다.', ['c-time']));
        });
        return out;
      } },
    { id: 'warmupFirst', group: '구성', label: '워밍업이 메인 앞에 있고 강도가 낮은가', refs: ['proto'],
      run: function (p) {
        const out = []; const bl = p.blocks || [];
        const wi = bl.findIndex(function (b) { return b.stage === 'warmup'; });
        const mi = bl.findIndex(function (b) { return b.stage === 'main'; });
        if (wi < 0) out.push(F('warn', '워밍업 블록이 없습니다.', ['proto']));
        else {
          if (mi >= 0 && wi > mi) out.push(F('warn', '워밍업이 메인 세트 뒤에 있습니다.', ['proto']));
          bl[wi].sets.forEach(function (s) { if (num(s.zone) >= 3) out.push(F('warn', '워밍업에 Z' + s.zone + ' 세트가 있습니다. 워밍업은 Z0~Z1, 마지막 빌드 2~4개 정도.', ['proto', 'z-scale'], { blockId: bl[wi].id, setId: s.id })); });
        }
        return out;
      } },
    { id: 'hasMain', group: '구성', label: '메인 세트가 있는가', refs: ['proto'],
      run: function (p, st) {
        const m = (p.blocks || []).filter(function (b) { return b.stage === 'main'; });
        if (!m.length) return [F(p.cls === '초급' ? 'info' : 'warn', '메인 세트 블록이 없습니다.' + (p.cls === '초급' ? ' 초급은 게임·적용 5~8분으로 대신해도 됩니다.' : ''), ['proto'])];
        if (!st.mainDist && p.cls !== '시니어') return [F('warn', '메인 세트 블록이 비어 있습니다.', ['proto'])];
        return [];
      } },
    { id: 'cooldownLast', group: '구성', label: '정리로 끝나는가', refs: ['proto', 's-stop'],
      run: function (p) {
        const bl = p.blocks || []; const out = [];
        const ci = bl.map(function (b) { return b.stage; }).lastIndexOf('cooldown');
        if (ci < 0) out.push(F('warn', '쿨다운·정리 블록이 없습니다. 이지 100m + 느낀 점 1개 + 다음 예고로 마무리하세요.', ['proto']));
        else if (ci < bl.length - 1 && bl.slice(ci + 1).some(function (b) { return b.sets.some(function (s) { return num(s.zone) >= 2; }); })) out.push(F('warn', '정리 뒤에 Z2 이상 세트가 있습니다.', ['proto']));
        if (p.cls === '시니어' && ci >= 0 && num(bl[ci].minutes) < 7) out.push(F('warn', '시니어반 정리는 7~8분, 천천히(운동 후 저혈압 예방).', ['s-stop', 'c-time']));
        return out;
      } },
    { id: 'drillTransfer', group: '구성', label: '드릴 뒤에 전체 영법이 붙어 있는가', refs: ['p4'],
      run: function (p) {
        const out = []; const flat = allSets(p);
        flat.forEach(function (x, i) {
          if (x.set.type !== 'drill') return;
          const after = flat.slice(i + 1, i + 4).filter(function (y) { return y.bi <= x.bi + 1; });
          const ok = after.some(function (y) { return (y.set.type === 'swim' || y.set.type === 'test') && (y.set.stroke === x.set.stroke || /혼합|개인혼영/.test(y.set.stroke)); });
          if (!ok) out.push(F('warn', '「' + x.block.title + '」의 ' + x.set.stroke + ' 드릴 뒤에 같은 영법 전체 수영이 없습니다. 드릴 25 + 같은 큐로 전체 영법 25~50을 붙이세요.', ['p4'], { blockId: x.block.id, setId: x.set.id }));
        });
        const drill = flat.filter(function (x) { return x.set.type === 'drill'; }).reduce(function (a, x) { return a + setDist(x.set); }, 0);
        const swim = flat.filter(function (x) { return x.set.type === 'swim' && (x.block.stage === 'skill' || x.block.stage === 'startturn'); }).reduce(function (a, x) { return a + setDist(x.set); }, 0);
        if (drill > 0 && swim < drill) out.push(F('info', '기술 블록의 드릴 ' + drill + 'm : 전체 영법 ' + swim + 'm. 권장 비율은 드릴 1 : 전체 2입니다.', ['p4']));
        return out;
      } },
    { id: 'newDrills', group: '구성', label: '새 드릴은 2개 이하', refs: ['rules5'],
      run: function (p) {
        const n = allSets(p).filter(function (x) { return x.set.isNew; }).length;
        return n > 2 ? [F('warn', "'새 드릴'로 표시한 세트가 " + n + '개입니다. 한 수업 새 드릴은 최대 2개.', ['rules5'])] : [];
      } },
    { id: 'cueMissing', group: '구성', label: '오늘의 큐가 1개 있는가', refs: ['t-cue', 'rules5'],
      run: function (p) {
        const out = [];
        if (!String(p.cue || '').trim()) out.push(F('warn', '오늘의 외적 큐가 비어 있습니다. 수업 전체를 관통하는 큐 1개를 정하세요.', ['t-cue', 'p3']));
        const cues = {}; allSets(p).forEach(function (x) { const c = String(x.set.cue || '').trim(); if (c) cues[c] = 1; });
        const n = Object.keys(cues).length;
        if (n > 2) out.push(F('info', '세트별 큐가 ' + n + '종류입니다. 큐는 한 번에 1개, 같은 큐를 반복하는 편이 좋습니다.', ['rules5']));
        return out;
      } },
    { id: 'cueExternal', group: '구성', label: '큐가 외적 초점인가', refs: ['t-cue'],
      run: function (p) {
        const out = []; const list = [];
        if (p.cue) list.push({ c: p.cue, where: '오늘의 큐' });
        allSets(p).forEach(function (x) { if (x.set.cue) list.push({ c: x.set.cue, where: '「' + x.block.title + '」 세트 큐', t: { blockId: x.block.id, setId: x.set.id } }); });
        const seen = {};
        list.forEach(function (it) {
          const c = String(it.c).trim(); if (!c || seen[c]) return; seen[c] = 1;
          if (KW.body.test(c) && !KW.ext.test(c)) out.push(F(p.cls === '연수' ? 'warn' : 'info', it.where + ' "' + c + '"는 몸에 초점을 둔 내적 큐로 보입니다. 물·벽·바닥·레인을 주어로 바꿔보세요. 예: "팔꿈치 세워" → "팔뚝으로 벽을 잡아"' + (p.cls === '연수' ? ' (숙련자에겐 내적 큐가 수행을 떨어뜨림)' : ''), ['t-cue', 'p3'], it.t));
          if (c.split(/\s+/).length > 7) out.push(F('info', it.where + ' "' + c + '"가 깁니다. 5단어 안팎으로 줄이세요.', ['t-cue'], it.t));
        });
        return out;
      } },
    { id: 'practiceStructure', group: '구성', label: '반 단계에 맞는 연습 구조', refs: ['p6', 'c-design'],
      run: function (p) {
        const strokes = {}; allSets(p).forEach(function (x) { if (x.block.stage === 'main' || x.block.stage === 'skill') { const s = x.set.stroke; if (['자유형', '배영', '평영', '접영'].indexOf(s) >= 0) strokes[s] = 1; } });
        const n = Object.keys(strokes).length;
        if (p.cls === '초급' && n > 2) return [F('info', '초급 기술·메인에 영법이 ' + n + '가지입니다. 초급은 한 동작 반복(구획 연습)이 효과적입니다.', ['p6', 'c-design'])];
        if (p.cls === '중급' && n === 1 && p.goal !== 'newskill') return [F('info', '중급은 영법 2개 이상을 섞는 단계입니다(연합 단계).', ['c-design'])];
        if ((p.cls === '상급' || p.cls === '연수') && n === 1 && p.goal !== 'newskill') return [F('info', p.cls + '반은 영법·속도·템포를 섞는 무선 혼합이 파지·전이에 유리합니다.', ['p6'])];
        return [];
      } },

    /* --- 운동량·강도 --- */
    { id: 'volume', group: '운동량·강도', label: '총거리가 반 기준 안인가', refs: ['c-vol'],
      run: function (p, st, pr) {
        if (!st.total) return [F('info', '아직 세트가 없습니다.', ['c-vol'])];
        if (st.total < pr.volMin) return [F(p.cls === '시니어' || p.goal === 'test' || p.goal === 'newskill' ? 'info' : 'warn', '총 ' + st.total + 'm로 ' + p.cls + '반 기준(' + pr.volMin + '~' + pr.volMax + 'm)보다 적습니다.' + (p.goal === 'newskill' ? ' 새 기술 날이면 괜찮습니다.' : ''), ['c-vol'])];
        if (st.total > pr.volMax) return [F('warn', '총 ' + st.total + 'm로 ' + p.cls + '반 기준(' + pr.volMin + '~' + pr.volMax + 'm)을 넘습니다. 과밀 레인은 하단부터.', ['c-vol', 'z-lane'])];
        return [];
      } },
    { id: 'zoneForbidden', group: '운동량·강도', label: '반에서 쓰지 않는 강도 구간', refs: ['c-vol', 'z-scale'],
      run: function (p, st, pr) {
        const out = [];
        allSets(p).forEach(function (x) {
          const z = num(x.set.zone);
          if (pr.forbidden.indexOf(z) >= 0 && setDist(x.set) > 0) out.push(F('error', p.cls + '반은 Z' + z + '를 쓰지 않습니다(「' + x.block.title + '」 ' + x.set.stroke + ' ' + x.set.reps + '×' + x.set.dist + ').', ['c-vol', p.cls === '시니어' ? 's-senior' : 'z-scale'], { blockId: x.block.id, setId: x.set.id }));
        });
        if (p.cls === '고급' && st.byZone[5] > 0) out.push(F('warn', '고급반 Z5는 월 1~2회만 씁니다. 이번 달 사용 횟수를 확인하세요.', ['c-vol']));
        if (p.cls === '초급' && st.byZone[6] > 0) out.push(F('info', '초급 Z6는 12.5m 킥 대시·놀이 정도로만.', ['c-vol']));
        return out;
      } },
    { id: 'hiShare', group: '운동량·강도', label: '고강도(Z4+) 비중', refs: ['c-vol', 'p8'],
      run: function (p, st, pr) {
        if (!st.total || st.hiDist === 0) return [];
        if (pr.hiMax === 0) return []; // zoneForbidden에서 처리
        if (st.hiPct > pr.hiMax) return [F('warn', '고강도(Z4+) ' + st.hiDist + 'm = ' + st.hiPct + '%로 ' + p.cls + '반 상한(' + pr.hiMax + '%)을 넘습니다.', ['c-vol', 'p8'])];
        return [];
      } },
    { id: 'hiCount', group: '운동량·강도', label: '고강도 세트는 수업당 하나', refs: ['per-var'],
      run: function (p) {
        const hi = allSets(p).filter(function (x) { return num(x.set.zone) >= 4 && x.set.type !== 'test' && setDist(x.set) > 0; });
        return hi.length > 1 ? [F('warn', 'Z4 이상 세트가 ' + hi.length + '개입니다. 고강도는 한 수업에 하나, 주 1~2회.', ['per-var', 'p8'])] : [];
      } },
    { id: 'restRatio', group: '운동량·강도', label: '강도에 맞는 휴식·출발간격', refs: ['z-scale'],
      run: function (p, st, pr) {
        const out = [];
        allSets(p).forEach(function (x) {
          const s = x.set; if (!setDist(s) || s.type === 'walk') return;
          const t = setTime(s, pr); const z = num(s.zone); const tg = { blockId: x.block.id, setId: s.id };
          const label = '「' + x.block.title + '」 ' + s.stroke + ' ' + s.reps + '×' + s.dist;
          if (t.interval && t.rest < 5) out.push(F('warn', label + ' 출발간격 ' + fmtSec(t.interval) + '이 예상 수영 시간(약 ' + fmtSec(t.work) + ')보다 빠듯합니다. 간격을 늘리거나 거리를 줄이세요.', ['z-scale', 'z-lane'], tg));
          else if (z === 4 && t.rest < t.work * 0.5) out.push(F('info', label + ' Z4는 휴식:운동 약 1:1~1:2입니다(예상 휴식 ' + Math.round(t.rest) + '초 / 수영 ' + Math.round(t.work) + '초).', ['z-scale'], tg));
          else if (z >= 5 && t.rest < t.work * 2 && s.reps > 1) out.push(F('info', label + ' Z' + z + '는 휴식 1:2 이상(완전휴식)입니다(예상 휴식 ' + Math.round(t.rest) + '초 / 수영 ' + Math.round(t.work) + '초).', ['z-scale'], tg));
        });
        return out;
      } },
    { id: 'splCap', group: '운동량·강도', label: '고강도 세트 스트로크 수 상한', refs: ['rules5'],
      run: function (p) {
        const hi = allSets(p).filter(function (x) { return num(x.set.zone) >= 4 && setDist(x.set) > 0 && !/SPL|스트로크/.test(text(x.set)); });
        return hi.length ? [F('info', '고강도 세트에 스트로크 수 상한(25m당 기준 +2)을 적어두면 "헛돌기"를 막을 수 있습니다.', ['rules5'], { blockId: hi[0].block.id, setId: hi[0].set.id })] : [];
      } },
    { id: 'equipShare', group: '운동량·강도', label: '도구 사용 거리 상한', refs: ['eq'],
      run: function (p, st, pr) {
        if (!st.total || !st.equipDist) return [];
        const cap = Math.min(pr.equipMax, p.cls === '초급' ? 100 : 34);
        if (st.equipPct > pr.equipMax) return [F('warn', '도구 사용 거리 ' + st.equipDist + 'm = ' + st.equipPct + '%로 ' + p.cls + '반 상한(' + pr.equipMax + '%)을 넘습니다. 도구 25 뒤에 맨몸 25로 같은 큐 확인.', ['eq'])];
        if (p.cls !== '초급' && st.equipPct > cap) return [F('info', '도구 거리 ' + st.equipPct + '%. 일반 원칙은 전체의 1/3 이하입니다.', ['eq'])];
        return [];
      } },
    { id: 'laneCrowd', group: '운동량·강도', label: '과밀 레인 운영', refs: ['z-lane', 't-group'],
      applies: function (p) { return num(p.headcount) >= 8; },
      run: function (p) {
        const rest = allSets(p).filter(function (x) { return x.block.stage === 'main' && !parseSec(x.set.interval) && num(x.set.reps) >= 4 && setDist(x.set) > 0; });
        return rest.length ? [F('info', '레인 인원 ' + p.headcount + '명. 메인의 고정휴식 세트는 출발간격(@) 세트로 바꾸면 마지막 사람이 밀리지 않습니다(5초 간격이면 ' + (num(p.headcount) - 1) * 5 + '초 차이).', ['z-lane', 't-group'], { blockId: rest[0].block.id, setId: rest[0].set.id })] : [];
      } },
    { id: 'progression', group: '운동량·강도', label: '지난주 대비 변화', refs: ['per-var', 'p9'],
      applies: function (p, ctx) { return !!ctx.prev; },
      run: function (p, st, pr, ctx) {
        const out = []; const prev = ctx.prev; const ps = computeStats(prev, ctx.settings);
        if (ps.total && st.total > ps.total * 1.15) out.push(F('warn', '지난주 ' + ps.total + 'm → 이번 ' + st.total + 'm (+' + pct(st.total - ps.total, ps.total) + '%). 주간 증가는 10% 내외가 기준입니다.', ['per-month', 'p9']));
        const pm = (prev.blocks || []).filter(function (b) { return b.stage === 'main'; }).reduce(function (a, b) { return a.concat(b.sets); }, []);
        const cm = (p.blocks || []).filter(function (b) { return b.stage === 'main'; }).reduce(function (a, b) { return a.concat(b.sets); }, []);
        if (pm.length && cm.length) {
          const vars = {};
          const n = Math.max(pm.length, cm.length);
          for (let i = 0; i < n; i++) {
            const a = pm[i], b = cm[i];
            if (!a || !b) { vars['세트 구성'] = 1; continue; }
            if (num(a.reps) !== num(b.reps) || num(a.dist) !== num(b.dist)) vars['거리·반복'] = 1;
            if (String(a.interval || '') !== String(b.interval || '') || String(a.rest || '') !== String(b.rest || '')) vars['간격·휴식'] = 1;
            if ((a.equip || []).join() !== (b.equip || []).join()) vars['도구'] = 1;
            if (a.stroke !== b.stroke) vars['영법'] = 1;
            if (num(a.zone) !== num(b.zone)) vars['강도'] = 1;
          }
          const k = Object.keys(vars);
          if (k.length > 1) out.push(F('info', '메인 세트에서 바뀐 변수가 ' + k.length + '개입니다(' + k.join(', ') + '). 매주 하나만 바꾸면 진전이 보입니다.', ['per-var']));
          if (k.length === 0 && num(p.week) !== 4 && num(p.week) !== 1) out.push(F('info', '메인 세트가 지난주와 같습니다. 변수 하나(간격·도구·영법)만 바꿔보세요.', ['per-var']));
        }
        return out;
      } },

    /* --- 안전 --- */
    { id: 'safetyStem', group: '안전', label: '안전 줄기(뜨기·입영·서기 복귀)', refs: ['p1'],
      applies: function (p) { return ['초급', '중급', '시니어'].indexOf(p.cls) >= 0 && p.goal !== 'safety'; },
      run: function (p) { return hasKw(p, KW.safety) ? [] : [F('info', '이번 수업에 안전 줄기(뜨기·입영·서기 복귀·롤)가 없습니다. 짧게라도 넣으면 모든 레벨의 원칙 1을 지킵니다.', ['p1', 'lv'])]; } },
    { id: 'backFloat', group: '안전', label: '초급 누워 뜨기·배영 킥', refs: ['p2'],
      applies: function (p) { return p.cls === '초급'; },
      run: function (p) { return (hasKw(p, KW.back) || allSets(p).some(function (x) { return x.set.stroke === '배영'; })) ? [] : [F('info', '초급에 누워 뜨기·배영 킥이 없습니다. 앞 수영은 뒤 수영으로 전이되지 않습니다.', ['p2'])]; } },
    { id: 'seniorBalance', group: '안전', label: '시니어 균형·근력 블록', refs: ['s-senior'],
      applies: function (p) { return p.cls === '시니어'; },
      run: function (p) {
        const b = (p.blocks || []).filter(function (x) { return x.stage === 'balance'; });
        const m = b.reduce(function (a, x) { return a + num(x.minutes); }, 0);
        return m < 8 ? [F('warn', '시니어반 균형·근력 블록이 ' + m + '분입니다. 약 10분(한발 서기, 아쿠아봉 자전거, 수중 스쿼트, 저항 걷기)을 권합니다.', ['s-senior'])] : [];
      } },
    { id: 'strokeLevel', group: '안전', label: '반 단계에 맞는 영법·기술', refs: ['lv', 'lv-s'],
      run: function (p) {
        const out = []; const seen = {};
        allSets(p).forEach(function (x) {
          const s = x.set; const t = { blockId: x.block.id, setId: s.id }; let key, f;
          if (p.cls === '초급' && /평영|접영|개인혼영/.test(s.stroke)) { key = s.stroke; f = F('warn', '초급(L0→L3)에 ' + s.stroke + ' 세트가 있습니다. 초급은 자유형·누워 뜨기·배영 킥 중심입니다.', ['lv'], t); }
          else if (p.cls === '중급' && s.stroke === '개인혼영') { key = 'im'; f = F('warn', '중급(L3→L5)에 개인혼영이 있습니다. 접영·IM은 고급 단계입니다.', ['lv'], t); }
          else if (p.cls === '중급' && s.stroke === '접영') { key = 'fly'; f = F('info', '중급 접영은 도입(오리발 돌핀킥·1팔 접영) 수준으로만.', ['lv'], t); }
          else if (p.cls === '시니어' && s.stroke === '접영') { key = 'sfly'; f = F('warn', '시니어 접영은 어깨 가동성을 확인하고, 낮으면 제외합니다.', ['lv-s'], t); }
          if (p.cls === '시니어' && KW.flip.test(text(s))) { key = 'flip'; f = F('warn', '시니어는 플립턴을 제외합니다.', ['lv-s'], t); }
          if (key && !seen[key]) { seen[key] = 1; out.push(f); }
        });
        return out;
      } },
    { id: 'dive', group: '안전', label: '다이빙 스타트 수심·반 조건', refs: ['s-dive'],
      applies: function (p) { return allSets(p).some(function (x) { return x.set.dive || KW.dive.test(text(x.set)); }); },
      run: function (p, st, pr, ctx) {
        const out = []; const c = (ctx.settings && ctx.settings.center) || {};
        const x = allSets(p).find(function (y) { return y.set.dive || KW.dive.test(text(y.set)); }); const t = { blockId: x.block.id, setId: x.set.id };
        if (['초급', '중급', '시니어'].indexOf(p.cls) >= 0) out.push(F('error', p.cls + '반에 다이빙 스타트가 있습니다. 물속 출발·앉은 입수까지만 가르치세요.', ['s-dive'], t));
        if (c.diveAllowed === false) out.push(F('error', '센터 설정에서 다이빙이 허용되지 않습니다.', ['s-dive'], t));
        const d = num(c.depthStart, 0);
        if (!d) out.push(F('warn', '스타트 쪽 수심이 설정에 없습니다. 1.35m 미만이면 다이빙 스타트 금지입니다(설정 → 센터 정보).', ['s-dive'], t));
        else if (d < 1.35) out.push(F('error', '스타트 쪽 수심 ' + d + 'm < 1.35m. 다이빙 스타트 금지.', ['s-dive'], t));
        else if (d < 1.83) out.push(F('info', '수심 ' + d + 'm. 첫 다이빙 지도는 1.83m 이상, 숙달 후 연습 스타트만 1.22m 이상(USA Swimming 103.2.2).', ['s-dive'], t));
        return out;
      } },
    { id: 'breathHold', group: '안전', label: '숨참기·잠영 제한', refs: ['s-hypoxic'],
      applies: function (p) { return allSets(p).some(function (x) { return x.set.breath || KW.breath.test(text(x.set)); }); },
      run: function (p) {
        const out = [];
        allSets(p).forEach(function (x) {
          const s = x.set; if (!(s.breath || KW.breath.test(text(s)))) return; const t = { blockId: x.block.id, setId: s.id };
          if (['초급', '시니어'].indexOf(p.cls) >= 0) out.push(F('error', p.cls + '반에 숨참기·잠영 세트가 있습니다. 금지 항목입니다.', ['s-hypoxic', 's-senior'], t));
          else {
            out.push(F('warn', '숨참기·잠영 세트: 과호흡 금지(심호흡 1회), 1회 25야드 이하, 회복 2분 이상, 경쟁 금지.', ['s-hypoxic'], t));
            if (x.block.stage === 'main' || x.block.stage === 'apply' || x.block.stage === 'cooldown') out.push(F('warn', '잠영은 피로 전, 수업 초반에 둡니다(현재 「' + x.block.title + '」).', ['s-hypoxic'], t));
          }
        });
        return out;
      } },
    { id: 'paddles', group: '안전', label: '패들 사용 조건', refs: ['eq', 'eq-list'],
      applies: function (p) { return allSets(p).some(function (x) { return (x.set.equip || []).indexOf('패들') >= 0; }); },
      run: function (p) {
        const out = [];
        allSets(p).forEach(function (x) {
          if ((x.set.equip || []).indexOf('패들') < 0) return; const t = { blockId: x.block.id, setId: x.set.id };
          if (['초급', '중급', '시니어'].indexOf(p.cls) >= 0) out.push(F('error', p.cls + '반 패들 사용. 패들은 고급 이상에만(시니어는 핑거 패들).', ['eq-list'], t));
          else if (setDist(x.set) > 400) out.push(F('warn', '패들 세트 ' + setDist(x.set) + 'm. 세트당 200~400m 이하, 주 2회 이하.', ['eq'], t));
        });
        return out;
      } },
    { id: 'specials', group: '안전', label: '특이사항 수강생과 충돌하는 세트', refs: ['s-stop', 's-q'],
      applies: function (p) { return (p.specials || []).length > 0; },
      run: function (p, st) {
        const out = []; const sets = allSets(p);
        const has = function (re) { return sets.find(function (x) { return re.test(x.set.stroke + ' ' + (x.set.equip || []).join(' ') + ' ' + text(x.set)); }); };
        (p.specials || []).forEach(function (sp) {
          const who = (sp.who || '?') + ' (' + (sp.note || '') + ')'; const n = sp.note || '';
          if (/어깨/.test(n)) { const x = has(/패들|접영/); if (x) out.push(F('warn', who + ': 어깨 통증 → 패들 금지, 접영·풀 세트는 킥이나 다른 영법으로 대체.', ['s-q', 'eq'], { blockId: x.block.id, setId: x.set.id })); else out.push(F('ok', who + ': 어깨에 부담 큰 세트(패들·접영) 없음.', ['s-q'])); }
          if (/무릎/.test(n)) { const x = has(/평영|오리발/); if (x) out.push(F('warn', who + ': 무릎 → 평영 킥 생략, 긴 오리발 주의.', ['s-q', 'eq-list'], { blockId: x.block.id, setId: x.set.id })); }
          if (/허리/.test(n)) { const x = has(/접영|평영/); if (x) out.push(F('info', who + ': 허리 → 접영 웨이브·평영은 작게, 대체 영법 준비.', ['s-q'], { blockId: x.block.id, setId: x.set.id })); }
          if (/혈압|심장|고혈압|협심|부정맥|베타/.test(n)) { if (st.maxZone >= 4) out.push(F('warn', who + ': 심혈관 관련 → RPE 5 이하, 고강도 세트에서 제외하거나 대체 지시.', ['s-stop', 's-q'])); else out.push(F('info', who + ': RPE 5 이하 유지, 가슴 통증·어지럼 시 즉시 중단(중단 기준 확인).', ['s-stop'])); }
          if (/당뇨|인슐린|저혈당/.test(n)) out.push(F('info', who + ': 식사 여부 확인, 간식 소지, 떨림·식은땀 시 중단 후 당 15~30g.', ['s-stop']));
          if (/공포|무서/.test(n)) { const x = has(/스노클|잠영|잠수/); out.push(F(x ? 'warn' : 'info', who + ': 물 공포 → ' + (x ? '스노클·잠영 세트 제외, ' : '') + '얕은 곳·벽 가까이, 서기 복귀 먼저, 성공으로 끝내기.', ['t-fear'], x ? { blockId: x.block.id, setId: x.set.id } : null)); }
          if (/천식/.test(n)) out.push(F('info', who + ': 흡입기를 수영장 가장자리에.', ['s-q']));
          if (/간질|발작|뇌전증/.test(n)) { const x = has(KW.breath); out.push(F(x ? 'error' : 'warn', who + ': 1:1 관찰 레인, 센터 보고' + (x ? ', 잠영·숨참기 금지' : '') + '.', ['s-q'])); }
        });
        return out;
      } }
  ];

  function analyze(p, ctx) {
    ctx = ctx || {}; const settings = ctx.settings || {};
    const pr = profileOf(p, settings); const st = computeStats(p, settings);
    const disabled = settings.disabledRules || [];
    const findings = []; const checked = [];
    RULES.forEach(function (r) {
      if (disabled.indexOf(r.id) >= 0) return;
      if (r.applies && !r.applies(p, ctx)) return;
      let res = [];
      try { res = r.run(p, st, pr, ctx) || []; } catch (e) { res = [F('info', '규칙 계산 오류: ' + e.message, [])]; }
      res.forEach(function (f) { f.rule = r.id; f.group = r.group; f.label = r.label; findings.push(f); });
      const bad = res.filter(function (f) { return f.level !== 'ok'; });
      checked.push({ id: r.id, group: r.group, label: r.label, refs: r.refs, pass: bad.length === 0 });
    });
    const order = { error: 0, warn: 1, info: 2, ok: 3 };
    findings.sort(function (a, b) { return order[a.level] - order[b.level]; });
    const summary = { error: 0, warn: 0, info: 0, ok: 0 };
    findings.forEach(function (f) { summary[f.level]++; });
    summary.passed = checked.filter(function (c) { return c.pass; }).length;
    summary.checked = checked.length;
    return { stats: st, profile: pr, findings: findings, checked: checked, summary: summary };
  }

  /* ---------------- 표기 ---------------- */
  function setLabel(s) {
    const parts = [];
    const d = num(s.dist);
    const tl = L.TYPES[s.type] && s.type !== 'swim' ? L.TYPES[s.type] : '';
    if ((s.type === 'walk' || s.type === 'float') && !d) parts.push(tl);
    else {
      const st = String(s.stroke || '');
      parts.push(st === '기타' && tl ? tl : (st + (tl && tl !== st ? ' ' + tl : '')));
      if (d) parts.push((num(s.reps, 1) > 1 ? d + '×' + s.reps : d + 'm'));
      const iv = parseSec(s.interval), rs = parseSec(s.rest);
      if (iv) parts.push('@' + fmtSec(iv)); else if (rs) parts.push('(' + rs + '초)');
      parts.push('Z' + num(s.zone));
    }
    return parts.filter(Boolean).join(' ');
  }

  /* ---------------- Claude 연동 (요청문·답 해석) ---------------- */
  function buildClaudePrompt(p, ctx) {
    const settings = (ctx && ctx.settings) || {};
    const pr = profileOf(p, settings); const g = L.GOALS[p.goal] || {};
    const m = L.MONTHS[num(p.month)] || {}; const w = L.WEEKS[num(p.week)] || {};
    const role = p.pattern && L.DAY_ROLES[p.pattern] && L.DAY_ROLES[p.pattern][p.day];
    const prev = ctx && ctx.prev;
    const lines = [];
    lines.push('너는 한국 공공 체육센터 수영 강사의 수업안 설계를 돕는 코치야. 아래 조건으로 50분 수업안 1개를 만들어줘. 설명은 한국어로.');
    lines.push('');
    lines.push('## 수업 조건');
    lines.push('- 반: ' + p.cls + ' (레벨 ' + pr.levels + (p.level ? ', 현재 ' + p.level : '') + ')');
    lines.push('- 방향성(목표): ' + (g.label || p.goal) + ' — ' + (g.desc || ''));
    if (p.pattern) lines.push('- 요일: ' + p.pattern + ' 중 ' + p.day + '요일' + (role ? ' (요일 역할: ' + role.role + ')' : ''));
    if (p.month) lines.push('- ' + p.month + '월 주제: ' + (m.theme || '') + ' / 강조 구간 Z' + (m.zones || []).join('·'));
    if (p.week) lines.push('- 월간 ' + p.week + '주차: ' + (w.purpose || '') + ' (총량 ' + (w.volume || '') + ', 고강도 ' + (w.hi || '') + ')');
    if (p.returnWeek) lines.push('- 복귀·신규 주: 평소보다 부하 30~40% 낮게');
    lines.push('- 수업 ' + num(p.duration, 50) + '분, ' + num(p.pool, 25) + 'm 풀' + (p.headcount ? ', 레인 인원 ' + p.headcount + '명' : ''));
    if (p.cue) lines.push('- 오늘의 외적 큐(유지): ' + p.cue);
    if ((p.specials || []).length) lines.push('- 특이사항: ' + p.specials.map(function (s) { return (s.who || '') + ' ' + (s.note || ''); }).join(' / '));
    if (p.notes) lines.push('- 메모: ' + p.notes);
    lines.push('');
    lines.push('## 반드시 지킬 기준 (가이드)');
    lines.push('- 총거리 ' + pr.volMin + '~' + pr.volMax + 'm, 고강도(Z4+) ' + pr.hiMax + '% 이하, 도구 거리 ' + pr.equipMax + '% 이하');
    lines.push('- 주로 쓰는 구간 Z' + pr.main.join('·') + (pr.limited.length ? ', 제한적으로 Z' + pr.limited.join('·') : '') + (pr.forbidden.length ? ', 쓰지 않음 Z' + pr.forbidden.join('·') : ''));
    lines.push('- 시간 배분(분): 워밍업 ' + pr.minutes.warmup.join('~') + ', 기술 ' + pr.minutes.skill.join('~') + ', 메인 ' + pr.minutes.main.join('~') + ', 확인+정리 ' + pr.minutes.close.join('~') + (pr.minutes.balance ? ', 균형·근력 ' + pr.minutes.balance.join('~') : ''));
    lines.push('- 강도 Z0 회복 / Z1 기초지구력 / Z2 템포 / Z3 역치 / Z4 VO2(휴식:운동 1:1~1:2) / Z5 젖산(휴식 1:2 이상) / Z6 스피드');
    lines.push('- 드릴 뒤에는 같은 큐로 전체 영법을 붙인다(드릴 1 : 전체 2). 새 드릴 최대 2개, 큐는 한 번에 1개, 외적 큐(물·벽·바닥 기준)');
    lines.push('- 고강도 세트는 수업당 하나. 워밍업 Z0~Z1, 정리로 끝내기. 초급·시니어는 숨참기·잠영·다이빙 금지');
    lines.push('- 연습 구조: ' + pr.practice + ' / 피드백: ' + pr.feedback);
    if (prev) {
      lines.push('');
      lines.push('## 지난주 수업안 (메인 세트는 변수 하나만 바꿔서 이어가기)');
      (prev.blocks || []).forEach(function (b) { lines.push('- ' + b.title + ' ' + b.minutes + '분: ' + (b.sets || []).map(setLabel).join(', ')); });
      if (prev.reflection && (prev.reflection.result || prev.reflection.next)) lines.push('- 지난주 회고: ' + (prev.reflection.result || '') + ' / 다음 주 변경: ' + (prev.reflection.next || ''));
    }
    lines.push('');
    lines.push('## 답 형식');
    lines.push('짧은 설계 의도 설명(3줄 이내) 뒤에, 아래 JSON 하나를 ```json 코드블록으로 줘. 키 이름과 값의 형식을 그대로 지켜줘.');
    lines.push('- stage: check(입수·체크) | warmup | skill(기술) | main | apply(확인·놀이) | balance(균형·근력) | startturn | cooldown');
    lines.push('- type: swim | drill | kick | pull | test | play | walk | float');
    lines.push('- stroke: 자유형 | 배영 | 평영 | 접영 | 개인혼영 | 혼합 | 킥 | 걷기');
    lines.push('- zone: 0~6 정수, interval은 출발간격 "m:ss"(없으면 null), rest는 휴식 초(출발간격이면 null)');
    lines.push('- equip: ["킥판","풀부이","오리발","숏핀","패들","핑거 패들","스노클","누들"] 중에서');
    lines.push('```json');
    lines.push(JSON.stringify({ title: '중급 화 평영 타이밍', cue: '당기고, 숨, 차고, 쭉', blocks: [
      { stage: 'warmup', title: '워밍업', minutes: 8, sets: [{ reps: 3, dist: 100, stroke: '혼합', type: 'swim', zone: 1, interval: null, rest: 20, equip: [], desc: '자유형·배영·킥 100씩', easier: '50으로 줄이기', cue: '' }] },
      { stage: 'skill', title: '평영 타이밍', minutes: 18, sets: [{ reps: 4, dist: 25, stroke: '평영', type: 'drill', zone: 1, interval: null, rest: 15, equip: [], desc: '2킥 1풀', easier: '킥판', cue: '팔 먼저, 다리는 나중에', isNew: false }] }] }, null, 0));
    lines.push('```');
    return lines.join('\n');
  }

  function buildReviewPrompt(p, ctx) {
    const a = analyze(p, ctx);
    const lines = ['아래 수영 수업안을 강사 관점에서 검토해줘. 자동 검사 결과도 함께 줄게. 방향성(목표·요일·주차와의 일치), 구성(흐름·시간), 강도, 안전을 기준으로 고칠 점 3가지와 그 이유를 한국어로 짧게 알려줘.', ''];
    lines.push('반: ' + p.cls + ' / 목표: ' + ((L.GOALS[p.goal] || {}).label || '') + ' / ' + (p.pattern || '') + ' ' + (p.day || '') + ' / ' + (p.month || '') + '월 ' + (p.week || '') + '주차 / 오늘의 큐: ' + (p.cue || '없음'));
    (p.blocks || []).forEach(function (b) { lines.push('- ' + b.title + ' ' + b.minutes + '분: ' + (b.sets || []).map(function (s) { return setLabel(s) + (s.desc ? ' [' + s.desc + ']' : ''); }).join(', ')); });
    lines.push('총 ' + a.stats.total + 'm, Z4+ ' + a.stats.hiPct + '%, 도구 ' + a.stats.equipPct + '%');
    lines.push(''); lines.push('자동 검사:');
    a.findings.filter(function (f) { return f.level !== 'ok'; }).forEach(function (f) { lines.push('- [' + ({ error: '오류', warn: '주의', info: '참고' })[f.level] + '] ' + f.msg); });
    return lines.join('\n');
  }

  const STAGE_ALIAS = { '입수': 'check', '체크': 'check', '워밍업': 'warmup', '기술': 'skill', '드릴': 'skill', '제시': 'skill', '메인': 'main', '본운동': 'main', '확인': 'apply', '적용': 'apply', '놀이': 'apply', '균형': 'balance', '근력': 'balance', '스타트': 'startturn', '턴': 'startturn', '정리': 'cooldown', '쿨다운': 'cooldown' };
  const TYPE_ALIAS = { '수영': 'swim', '드릴': 'drill', '킥': 'kick', '풀': 'pull', '측정': 'test', '놀이': 'play', '걷기': 'walk', '뜨기': 'float' };
  function parseClaudeAnswer(raw, base) {
    const t = String(raw || '');
    let js = null;
    const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
    const cand = fence ? fence[1] : t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
    try { js = JSON.parse(cand); } catch (e) { throw new Error('JSON을 찾지 못했습니다. Claude 답에서 ```json 코드블록 전체를 복사해 붙여넣으세요.'); }
    if (!js || !Array.isArray(js.blocks)) throw new Error('blocks 배열이 없습니다.');
    const warnings = [];
    const p = newProgram(Object.assign({}, base || {}, { blocks: [] }));
    p.id = uid('p'); p.createdAt = Date.now(); p.updatedAt = Date.now(); p.prevId = base && base.prevId || null;
    if (js.title) p.title = String(js.title).slice(0, 80);
    if (js.cue) p.cue = String(js.cue).slice(0, 60);
    js.blocks.forEach(function (b, i) {
      let stage = String(b.stage || '').trim();
      if (!L.STAGES[stage]) { const k = Object.keys(STAGE_ALIAS).find(function (a) { return stage.indexOf(a) >= 0 || String(b.title || '').indexOf(a) >= 0; }); stage = k ? STAGE_ALIAS[k] : 'other'; if (!k) warnings.push((i + 1) + '번째 블록 단계를 알 수 없어 기타로 넣었습니다.'); }
      const blk = { id: uid('b'), stage: stage, title: String(b.title || L.STAGES[stage].label).slice(0, 40), minutes: Math.max(0, Math.round(num(b.minutes, 5))), sets: [] };
      (Array.isArray(b.sets) ? b.sets : []).forEach(function (s) {
        let type = String(s.type || 'swim'); if (!L.TYPES[type]) type = TYPE_ALIAS[type] || 'swim';
        let stroke = String(s.stroke || '자유형'); if (L.STROKES.indexOf(stroke) < 0) { warnings.push('영법 "' + stroke + '"을 기타로 바꿨습니다.'); stroke = '기타'; }
        const zone = Math.max(0, Math.min(6, Math.round(num(s.zone, 1))));
        const iv = parseSec(s.interval);
        blk.sets.push(newSet({ reps: Math.max(1, Math.round(num(s.reps, 1))), dist: Math.max(0, num(s.dist, 0)), stroke: stroke, type: type, zone: zone,
          interval: iv ? fmtSec(iv) : null, rest: iv ? null : (s.rest === null || s.rest === undefined ? null : num(parseSec(s.rest), 0)),
          equip: (Array.isArray(s.equip) ? s.equip : []).filter(function (e) { return L.EQUIP.indexOf(e) >= 0; }),
          desc: String(s.desc || '').slice(0, 120), easier: String(s.easier || '').slice(0, 80), cue: String(s.cue || '').slice(0, 60),
          isNew: !!s.isNew, dive: !!s.dive, breath: !!s.breath }));
      });
      p.blocks.push(blk);
    });
    if (!p.blocks.length) throw new Error('블록이 비어 있습니다.');
    return { program: p, warnings: warnings };
  }

  global.SWIM_ENGINE = {
    uid: uid, num: num, fmtSec: fmtSec, parseSec: parseSec, newSet: newSet, newBlock: newBlock, newProgram: newProgram, cloneProgram: cloneProgram,
    templateBlocks: templateBlocks, computeStats: computeStats, analyze: analyze, setLabel: setLabel, setDist: setDist, setTime: setTime,
    profileOf: profileOf, RULES: RULES, buildClaudePrompt: buildClaudePrompt, buildReviewPrompt: buildReviewPrompt, parseClaudeAnswer: parseClaudeAnswer
  };
})(window);
