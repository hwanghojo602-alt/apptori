// 퀴즈 모드: 범위(부위) + 단계(1 팀·공통점 / 2 근육별 작용·신경 / 3 기시·정지·뼈).
// 틀린 문제는 오답 노트로, 피드백에서 공부 카드로 이동.
import { STEPS, stepKeys, stepProgress, unlocked, nextStep, UNLOCK } from './steps.js';

const TYPE_LABEL = {
  team_member: '팀 구성', team_which: '어느 팀?', team_action: '팀 공통 작용', team_nerve: '팀 신경',
  name: '이름 맞히기 (3D)', find: '3D에서 찾기', action: '작용·관절동작', nerve: '신경지배',
  attach_o: '기시', attach_e: '정지', attach_rev: '기시·정지 → 근육', attach_bone: '붙는 뼈', bone: '뼈 랜드마크·부착'
};
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--){ const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickOne = a => a[rnd(a.length)];
const uniqueBy = (list, f) => { const seen = new Set(); return list.filter(x => { const v = f(x); if (seen.has(v)) return false; seen.add(v); return true; }); };

export function createQuiz(ctx){
  const { esc, josa, store, panel, MOVES } = ctx;
  const cfg = { regions: [], step: 1, n: 10, wrongOnly: false };
  let run = null, phase = 'setup';

  const base = k => k.replace(/^a:/, '');
  const muscle = k => ctx.byId[base(k).slice(2)];
  const bone = k => ctx.boneById[k.slice(2)];
  const team = k => ctx.teamById[k.slice(2)];
  const regionsOfItem = x => x.region ? [x.region] : x.regions || [];
  const near = regs => x => regionsOfItem(x).some(r => regs.includes(r));
  function distract(cands, n, isNear){
    return [...shuffle(cands.filter(isNear)), ...shuffle(cands.filter(c => !isNear(c)))].slice(0, n);
  }
  const nerveBase = s => s.split(/[,(—]/)[0].replace(/\s+/g, '').trim();
  const mk = (correct, wrong) => shuffle([{ label: correct, ok: true }, ...wrong.map(w => ({ label: w, ok: false }))]);

  function typesFor(k){
    if (k[0] === 't'){
      const t = team(k), ts = ['team_action'];
      if (t.ids.length >= 2) ts.push('team_member', 'team_which');
      if (t.same_nerve) ts.push('team_nerve');
      return ts;
    }
    if (k.startsWith('a:')){
      const m = muscle(k), ts = ['attach_o', 'attach_e', 'attach_rev'];
      if (ctx.BONES.some(b => b.muscles.includes(m.id))) ts.push('attach_bone');
      return ts;
    }
    if (k[0] === 'm') return ['action', 'nerve', ...(ctx.hasMesh(k) ? ['name', 'find'] : [])];
    return ['bone', ...(ctx.hasMesh(k) ? ['name', 'find'] : [])];
  }
  function pool(c = cfg){
    const steps = c.step ? [c.step] : [1, 2, 3];
    const keys = steps.flatMap(s => stepKeys(ctx, s, c.regions));
    return c.wrongOnly ? keys.filter(k => store.isWrong(k)) : keys;
  }
  const weight = k => store.isWrong(k) ? 5 : !store.seen(k) ? 3 : store.mastered(k) ? .6 : 2;

  /* ---------- question builders ---------- */
  function build(k, type){
    const q = { k, type, choices: null, view: {}, prompt: '', sub: '' };
    const muscles = ctx.DATA.muscles, bones = ctx.BONES, teams = ctx.TEAMS;

    if (k[0] === 't'){
      const t = team(k), isNear = x => x.region === t.region;
      q.team = t;
      if (type === 'team_member'){
        const out = muscles.filter(m => !t.ids.includes(m.id));
        if (t.ids.length >= 3 && Math.random() < .5){
          const ok = distract(out, 1, m => m.region === t.region)[0];
          Object.assign(q, { prompt: `다음 중 <b>${esc(t.short)}</b>에 속하지 <u>않는</u> 것은?`, sub: esc(t.name), choices: mk(ok.ko, shuffle(t.ids.slice()).slice(0, 3).map(id => ctx.byId[id].ko)), answerKey: 'm:' + ok.id });
        } else {
          const okId = pickOne(t.ids);
          Object.assign(q, { prompt: `다음 중 <b>${esc(t.short)}</b>에 속하는 근육은?`, sub: esc(t.name), choices: mk(ctx.byId[okId].ko, distract(out, 3, m => m.region === t.region).map(m => m.ko)) });
        }
      } else if (type === 'team_which'){
        const m = ctx.byId[pickOne(t.ids.filter(id => ctx.byId[id].region === t.region).length ? t.ids.filter(id => ctx.byId[id].region === t.region) : t.ids)];
        const w = distract(teams.filter(x => !x.ids.includes(m.id)), 3, isNear).map(x => x.name);
        Object.assign(q, { prompt: `<b>${esc(m.ko)}</b>${josa(m.ko, '은', '는')} 어느 팀일까요?`, choices: mk(t.name, w) });
      } else if (type === 'team_action'){
        const w = distract(uniqueBy(teams.filter(x => x.action !== t.action), x => x.action), 3, isNear).map(x => x.action);
        Object.assign(q, { prompt: `<b>${esc(t.name)}</b>의 공통 작용은?`, sub: '3D 주황색 = 이 팀', choices: mk(t.action, w), view: { team: true } });
      } else if (type === 'team_nerve'){
        const w = distract(uniqueBy(teams.filter(x => x.same_nerve && nerveBase(x.nerve) !== nerveBase(t.nerve)), x => nerveBase(x.nerve)), 3, isNear).map(x => x.nerve);
        Object.assign(q, { prompt: `<b>${esc(t.name)}</b>의 신경은?`, sub: '3D 주황색 = 이 팀', choices: mk(t.nerve, w), view: { team: true } });
      }
      return q;
    }

    if (k[0] === 'b'){
      const b = bone(k), isNear = near(b.regions);
      if (type === 'name'){
        Object.assign(q, { prompt: '노란색으로 표시된 뼈의 이름은?', sub: '3D를 돌려 보며 위치를 확인하세요.', choices: mk(b.ko, distract(bones.filter(x => x.id !== b.id), 3, isNear).map(x => x.ko)), view: { focus: k } });
      } else if (type === 'find'){
        Object.assign(q, { prompt: `3D에서 <b>${esc(b.ko)}</b>${josa(b.ko, '을', '를')} 찾아 탭하세요`, sub: '근육은 숨겼어요', find: true, view: { find: true } });
      } else {
        const withM = bones.filter(x => x.muscles.length && x.id !== b.id);
        if (!b.muscles.length){
          Object.assign(q, { prompt: '다음 중 근육이 하나도 붙지 않는 뼈는?', choices: mk(b.ko, distract(withM, 3, isNear).map(x => x.ko)) });
        } else if (Math.random() < .5){
          const [lm, d] = pickOne(b.landmarks);
          Object.assign(q, { prompt: `‘${esc(lm)}’${josa(lm, '이', '가')} 있는 뼈는?`, sub: esc(d), choices: mk(b.ko, distract(bones.filter(x => x.id !== b.id && !x.landmarks.some(l => l[0] === lm)), 3, isNear).map(x => x.ko)) });
        } else {
          const okM = ctx.byId[pickOne(b.muscles)];
          Object.assign(q, { prompt: `다음 중 <b>${esc(b.ko)}</b>에 붙는 근육은?`, choices: mk(okM.ko, distract(uniqueBy(muscles.filter(m => !b.muscles.includes(m.id)), m => m.ko), 3, isNear).map(m => m.ko)), view: { focus: k } });
        }
      }
      return q;
    }

    const m = muscle(k), mk_ = 'm:' + m.id, isNear = x => x.region === m.region;
    if (type === 'name'){
      const w = distract(uniqueBy(muscles.filter(x => x.id !== m.id && ctx.hasMesh('m:' + x.id)), x => x.ko), 3, isNear).map(x => x.ko);
      Object.assign(q, { prompt: '노란색으로 표시된 근육의 이름은?', sub: '3D를 돌려 보며 위치를 확인하세요.', choices: mk(m.ko, w), view: { focus: mk_ } });
    } else if (type === 'find'){
      Object.assign(q, { prompt: `3D에서 <b>${esc(m.ko)}</b>${josa(m.ko, '을', '를')} 찾아 탭하세요`, sub: `${ctx.LAYER[m.layer]} 근육 · 위층은 숨겼어요`, find: true, view: { find: true } });
    } else if (type === 'action'){
      if (Math.random() < .5 || !m.moves.length){
        const w = distract(uniqueBy(muscles.filter(x => x.action !== m.action), x => x.action), 3, isNear).map(x => x.action);
        Object.assign(q, { prompt: `<b>${esc(m.ko)}</b>의 작용은?`, sub: '힌트: 이름 뜻과 위치를 떠올려 보세요', choices: mk(m.action, w), view: { focus: mk_ } });
      } else {
        const x = pickOne(m.moves);
        const w = distract(uniqueBy(muscles.filter(y => !y.moves.includes(x)), y => y.ko), 3, isNear).map(y => y.ko);
        Object.assign(q, { prompt: `다음 중 ‘${esc(MOVES[x] || x)}’에 관여하는 근육은?`, choices: mk(m.ko, w) });
      }
    } else if (type === 'nerve'){
      const w = uniqueBy(shuffle(muscles.filter(x => nerveBase(x.nerve) !== nerveBase(m.nerve))), x => nerveBase(x.nerve)).slice(0, 3).map(x => x.nerve);
      Object.assign(q, { prompt: `<b>${esc(m.ko)}</b>의 신경지배는?`, choices: mk(m.nerve, w), view: { focus: mk_ } });
    } else if (type === 'attach_o' || type === 'attach_e'){
      const f = type === 'attach_o' ? 'origin' : 'insertion';
      const w = distract(uniqueBy(muscles.filter(x => x[f] !== m[f]), x => x[f]), 3, isNear).map(x => x[f]);
      Object.assign(q, { prompt: `<b>${esc(m.ko)}</b>의 ${f === 'origin' ? '기시' : '정지'}는?`, sub: ctx.hasAtt(m.id) ? '3D: 파랑 = 기시, 초록 = 정지' : '', choices: mk(m[f], w), view: { focus: mk_, att: true } });
    } else if (type === 'attach_rev'){
      const f = Math.random() < .5 ? 'origin' : 'insertion';
      const w = distract(uniqueBy(muscles.filter(x => x[f] !== m[f]), x => x.ko), 3, isNear).map(x => x.ko);
      Object.assign(q, { prompt: `${f === 'origin' ? '기시' : '정지'}가 다음과 같은 근육은?`, sub: `“${esc(m[f])}”`, choices: mk(m.ko, w) });
    } else if (type === 'attach_bone'){
      const ab = ctx.BONES.filter(b => b.muscles.includes(m.id)), ok = pickOne(ab);
      const w = distract(ctx.BONES.filter(b => !b.muscles.includes(m.id)), 3, near([m.region])).map(b => b.ko);
      Object.assign(q, { prompt: `<b>${esc(m.ko)}</b>${josa(m.ko, '이', '가')} 붙는 뼈는?`, choices: mk(ok.ko, w), view: { focus: mk_, att: true } });
    }
    return q;
  }

  function makeRun(keysOverride){
    const c = { ...cfg };
    const keys = keysOverride || pool(c);
    if (!keys.length) return null;
    const w = new Map(keys.map(k => [k, weight(k)])), used = new Set(), qs = [];
    for (let guard = 0; qs.length < c.n && guard < c.n * 30; guard++){
      let total = 0; for (const v of w.values()) total += v;
      let r = Math.random() * total, k = keys[0];
      for (const [kk, v] of w){ r -= v; if (r <= 0){ k = kk; break; } }
      const ts = typesFor(k).filter(t => !used.has(k + t));
      if (!ts.length){ w.set(k, w.get(k) * .05); continue; }
      const t = pickOne(ts); used.add(k + t); w.set(k, w.get(k) * .15);
      const q = build(k, t);
      if (q.find || (q.choices && q.choices.length >= 3)) qs.push(q);
    }
    if (!qs.length) return null;
    const nextN = c.step && c.step < 3 ? c.step + 1 : 0;
    return { qs, i: 0, answered: null, log: [], cfg: c, nextN, wasOpen: nextN ? unlocked(ctx, nextN, c.regions) : true };
  }

  /* ---------- 3D ---------- */
  function teamView(t){ ctx.setView('quiz', { orange: new Set(t.ids) }); ctx.frameKeys(t.ids.map(i => 'm:' + i)); }
  function apply3D(q, after){
    const k = q.k;
    if (q.team){ if (after || q.view.team) teamView(q.team); else ctx.setView('quiz', {}); }
    else if (after){
      const fk = q.answerKey || (k[0] === 'b' ? k : 'm:' + muscle(k).id);
      ctx.focus('quiz', fk, { att: fk[0] === 'm' && (q.type.startsWith('attach') || !!q.view.att) });
    } else if (q.view.find){
      if (k[0] === 'm'){
        const m = muscle(k);
        ctx.setView('quiz', { layerMin: m.layer });
        ctx.frameKeys(ctx.regionMuscles(m.region).filter(x => x.layer >= m.layer).map(x => 'm:' + x.id), ctx.faceDir(k));
      } else {
        const b = bone(k);
        ctx.setView('quiz', { hideMuscles: true });
        ctx.frameKeys(ctx.regionBones(b.regions[0]).map(x => 'b:' + x.id), ctx.faceDir(k));
      }
    } else if (q.view.focus) ctx.focus('quiz', q.view.focus, { att: !!q.view.att });
    else ctx.setView('quiz', {});
    const attOn = !q.team && k[0] !== 'b' && ctx.hasAtt(muscle(k).id) && (after ? q.type.startsWith('attach') : q.view.att);
    ctx.setLegend(`퀴즈 <strong>${run.i + 1} / ${run.qs.length}</strong>` + (attOn ? '<br><span class="o">● 기시</span> &nbsp;<span class="i">● 정지</span>' : ''));
  }

  /* ---------- screens ---------- */
  const tag = (on, attrs, label) => `<button class="tag ${on ? 'on' : ''}" ${attrs}>${label}</button>`;
  function renderSetup(){
    phase = 'setup'; ctx.quizActive = false;
    const p = pool(), wrongN = pool({ ...cfg, wrongOnly: true }).length;
    const regs = cfg.regions, open = unlocked(ctx, cfg.step || 1, regs);
    panel.innerHTML = `
      <h1>퀴즈</h1>
      <p class="hint">부위를 고르고, 1단계(팀)부터 차근차근. 앞 단계를 ${UNLOCK * 100}% 외우면 다음 단계가 열려요.</p>
      <div class="opt"><b>범위 (여러 개 선택 가능)</b><div class="tags">
        ${tag(!regs.length, 'data-reg="all"', '전신')}
        ${ctx.DATA.regions.map(r => tag(regs.includes(r.id), `data-reg="${r.id}"`, esc(r.ko))).join('')}</div></div>
      <div class="opt"><b>단계</b><div class="choices">
        ${STEPS.map(s => { const pr = stepProgress(ctx, s.n, regs), ok = unlocked(ctx, s.n, regs);
          return `<button class="choice ${cfg.step === s.n ? 'ok' : ''}" data-step="${s.n}"><b>${ok ? '' : '🔒 '}${s.label}</b> <span class="hint">· 외움 ${pr.done}/${pr.total}</span><br><small class="hint">${s.desc}</small></button>`; }).join('')}
      </div>${!open ? `<p class="hint" style="margin-top:6px">아직 잠긴 단계예요. 미리 풀어볼 수는 있지만 ${cfg.step - 1}단계부터 하는 걸 추천해요.</p>` : ''}</div>
      <div class="opt"><b>문항 수</b><div class="tags">
        ${[10, 20, 30].map(n => tag(cfg.n === n, `data-n="${n}"`, n + '문항')).join('')}
        ${tag(cfg.wrongOnly, 'data-wo', `틀린 것만 (${wrongN})`)}</div></div>
      <div class="btns" style="margin-top:18px"><button class="btn primary" data-go-start ${p.length ? '' : 'disabled'}>시작하기</button>
        ${run && run.log.length && run.log.length < run.qs.length ? '<button class="btn" data-resume>이어서 풀기</button>' : ''}</div>
      <p class="hint" style="margin-top:8px">${p.length ? `출제 대상 ${p.length}개 · 오답과 안 푼 것 위주로 나와요.` : cfg.wrongOnly ? '이 범위에는 틀린 문제가 없어요. 👍' : '선택한 조건에 맞는 항목이 없어요.'}</p>`;
    panel.scrollTop = 0;
    ctx.setView('quiz', {});
    ctx.setLegend('');
    ctx.setSheet('full');
  }

  function renderQ(keepScroll){
    phase = 'q'; ctx.quizActive = true;
    const q = run.qs[run.i], a = run.answered;
    const choices = q.choices ? `<div class="choices">${q.choices.map((c, i) => {
      const cls = a ? (c.ok ? 'ok' : a.pick === i ? 'bad' : '') : '';
      return `<button class="choice ${cls}" data-ch="${i}" ${a ? 'disabled' : ''}>${esc(c.label)}</button>`;
    }).join('')}</div>` : (!a ? '<div class="btns" style="margin-top:10px"><button class="btn small" data-giveup>모르겠어요 (정답 보기)</button></div>' : '');
    const st = run.cfg.step;
    panel.innerHTML = `
      <div class="qbar"><span>${st ? st + '단계 · ' : ''}${esc(TYPE_LABEL[q.type])}</span><span>${run.i + 1} / ${run.qs.length} · 정답 ${run.log.filter(l => l.ok).length}</span></div>
      <div class="prog"><i style="width:${run.i / run.qs.length * 100}%"></i></div>
      <div class="qprompt">${q.prompt}</div>
      ${q.sub ? `<div class="hint">${q.sub}</div>` : ''}
      ${choices}
      ${a ? feedback(q, a) : ''}
      <div class="btns" style="margin-top:16px"><button class="linkbtn" data-quit>그만하고 결과 보기</button></div>`;
    if (!keepScroll) panel.scrollTop = 0;
    if (!a) apply3D(q, false);
    ctx.setSheet(q.find && !a ? 'low' : 'half');
  }

  function feedback(q, a){
    const last = run.i + 1 >= run.qs.length;
    let head, body, link;
    if (q.team){
      const t = q.team;
      head = `<b>${esc(t.name)}</b>`;
      body = `<div class="tags" style="margin-top:6px">${t.ids.map(id => `<span class="tag plain">${esc(ctx.byId[id].ko)}</span>`).join('')}</div>
        <dl><dt>공통 작용</dt><dd>${esc(t.action)}</dd><dt>신경</dt><dd>${esc(t.nerve)}</dd><dt>다른 점</dt><dd>${esc(t.diff)}</dd></dl>
        <p class="memo">💡 ${esc(t.why)}</p>`;
      link = q.k;
    } else if (q.k[0] === 'b' && !q.answerKey){
      const b = bone(q.k);
      head = `<b>${esc(b.ko)}</b> <span class="hint">${esc(b.en)}</span>`;
      body = `<ul class="lm">${b.landmarks.slice(0, 4).map(([t, d]) => `<li><b>${esc(t)}</b> <span>— ${esc(d)}</span></li>`).join('')}</ul><p class="memo">💡 ${esc(b.tip)}</p>`;
      link = q.k;
    } else {
      const m = q.answerKey ? ctx.byId[q.answerKey.slice(2)] : muscle(q.k), s3 = q.k.startsWith('a:');
      head = `<b>${esc(m.ko)}</b> <span class="hint">${esc(m.en)}</span>`;
      body = `<dl>${s3 ? `<dt>기시</dt><dd>${esc(m.origin)}</dd><dt>정지</dt><dd>${esc(m.insertion)}</dd>` : `<dt>이름 풀이</dt><dd>${esc(m.etym)}</dd><dt>작용</dt><dd>${esc(m.action)}</dd><dt>신경</dt><dd>${esc(m.nerve)}</dd>`}</dl>
        <p class="memo">💡 ${esc(m.why)}</p>`;
      const tm = ctx.teamsOf(m.id)[0];
      if (tm && !s3) body += `<div class="hint">소속 팀: <b>${esc(tm.name)}</b> — ${esc(tm.action)}</div>`;
      link = q.answerKey || q.k;
    }
    return `<div class="fb ${a.ok ? 'ok' : 'bad'}">
      <strong>${a.ok ? '정답! 👏' : '아쉬워요'}</strong>${a.tapped ? `<div class="hint">탭한 것: ${esc(ctx.nameOf(a.tapped))}</div>` : ''}
      <div style="margin-top:6px">${head}</div>${body}
      <div class="btns"><button class="btn small" data-tostudy="${link}">공부 카드 보기</button><button class="btn small primary" data-next>${last ? '결과 보기' : '다음 →'}</button></div>
    </div>`;
  }

  function answer(ok, extra = {}){
    const q = run.qs[run.i];
    run.answered = { ok, ...extra };
    store.record(q.k, ok);
    run.log.push({ k: q.k, type: q.type, ok });
    renderQ(true); apply3D(q, true);
    requestAnimationFrame(() => panel.querySelector('.fb')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  function next(){ if (run.i + 1 >= run.qs.length) return renderResult(); run.i++; run.answered = null; renderQ(); }

  function renderResult(){
    phase = 'result'; ctx.quizActive = false;
    const log = run.log, c = log.filter(l => l.ok).length, wrong = [...new Set(log.filter(l => !l.ok).map(l => l.k))];
    const pctv = log.length ? Math.round(c / log.length * 100) : 0, regs = run.cfg.regions, st = run.cfg.step;
    const justOpened = run.nextN && !run.wasOpen && unlocked(ctx, run.nextN, regs);
    const prog = st ? stepProgress(ctx, st, regs) : null;
    panel.innerHTML = `
      <h1>결과</h1>
      <div class="card" style="text-align:center"><div class="score">${c}<span style="font-size:24px;color:var(--mute)"> / ${log.length}</span></div>
        <div class="hint" style="margin-top:6px">${pctv >= 90 ? '완벽해요!' : pctv >= 70 ? '좋아요. 틀린 것만 한 번 더 보면 끝!' : '공부 카드를 다시 보고 틀린 것만 풀어 보세요.'}</div>
        ${prog ? `<div class="hint" style="margin-top:10px">${st}단계 외움 ${prog.done}/${prog.total} (${Math.round(prog.pct * 100)}%) — ${UNLOCK * 100}%면 다음 단계</div><div class="prog"><i style="width:${prog.pct * 100}%"></i></div>` : ''}</div>
      ${justOpened ? `<div class="card" style="border-color:var(--ok)"><b>🎉 ${run.nextN}단계가 열렸어요!</b><div class="btns"><button class="btn primary small" data-nextstep>${run.nextN}단계 시작</button></div></div>` : ''}
      <div class="btns" style="margin-top:12px">
        ${wrong.length ? `<button class="btn primary" data-retry>틀린 것만 다시 (${wrong.length})</button>` : ''}
        <button class="btn" data-again>같은 설정으로 새로</button><button class="btn" data-tostudy-r>공부로</button><button class="btn" data-setup>설정 바꾸기</button></div>
      <ul class="res">${log.map(l => `<li><span>${l.ok ? '✅' : '❌'} ${esc(ctx.nameOf(l.k))} <small class="hint">${esc(TYPE_LABEL[l.type])}</small></span><button class="linkbtn" data-tostudy="${l.k}">공부 카드</button></li>`).join('')}</ul>`;
    panel.scrollTop = 0;
    ctx.setView('quiz', {});
    ctx.setLegend(`퀴즈 결과 <strong>${c} / ${log.length}</strong>`);
    ctx.setSheet('full');
    run.wrong = wrong;
  }

  function begin(keys){ const r = makeRun(keys); if (r){ run = r; renderQ(); return true; } return false; }
  function start(opts = {}){
    if (opts.regions) cfg.regions = opts.regions.filter(r => r && r !== 'all');
    cfg.wrongOnly = !!opts.wrongOnly;
    cfg.step = opts.step ?? nextStep(ctx, cfg.regions);
    if (!begin()) renderSetup();
  }

  panel.addEventListener('click', e => {
    if (ctx.mode !== 'quiz') return;
    const t = e.target; let b;
    if (phase === 'setup'){
      if ((b = t.closest('[data-reg]'))){
        const r = b.dataset.reg;
        cfg.regions = r === 'all' ? [] : cfg.regions.includes(r) ? cfg.regions.filter(x => x !== r) : [...cfg.regions, r];
        cfg.step = nextStep(ctx, cfg.regions);
        return renderSetup();
      }
      if ((b = t.closest('[data-step]'))){ cfg.step = +b.dataset.step; return renderSetup(); }
      if ((b = t.closest('[data-n]'))){ cfg.n = +b.dataset.n; return renderSetup(); }
      if (t.closest('[data-wo]')){ cfg.wrongOnly = !cfg.wrongOnly; return renderSetup(); }
      if (t.closest('[data-go-start]')) return begin();
      if (t.closest('[data-resume]')) return renderQ();
      return;
    }
    if ((b = t.closest('[data-tostudy]'))) return ctx.go('study', { anchor: b.dataset.tostudy, region: 'all' });
    if (phase === 'q'){
      if ((b = t.closest('[data-ch]')) && !run.answered){ const i = +b.dataset.ch; return answer(run.qs[run.i].choices[i].ok, { pick: i }); }
      if (t.closest('[data-giveup]') && !run.answered) return answer(false);
      if (t.closest('[data-next]')) return next();
      if (t.closest('[data-quit]')){ run.qs = run.qs.slice(0, run.log.length); return run.log.length ? renderResult() : renderSetup(); }
      return;
    }
    if (phase === 'result'){
      if (t.closest('[data-retry]')){ const n = cfg.n; cfg.n = Math.max(run.wrong.length, Math.min(20, run.wrong.length * 2)); begin(run.wrong); cfg.n = n; return; }
      if (t.closest('[data-again]')){ Object.assign(cfg, run.cfg); if (!begin()) renderSetup(); return; }
      if (t.closest('[data-nextstep]')){ cfg.regions = run.cfg.regions; cfg.step = run.nextN; cfg.wrongOnly = false; if (!begin()) renderSetup(); return; }
      if (t.closest('[data-tostudy-r]')) return ctx.go('study', { region: run.cfg.regions.length === 1 ? run.cfg.regions[0] : 'all' });
      if (t.closest('[data-setup]')) return renderSetup();
    }
  });

  return {
    setup(opts = {}){ if (opts.regions) cfg.regions = opts.regions.filter(r => r && r !== 'all'); cfg.wrongOnly = false; cfg.step = nextStep(ctx, cfg.regions); renderSetup(); },
    start,
    show(){
      if (phase === 'q' && run){ renderQ(); if (run.answered) apply3D(run.qs[run.i], true); }
      else if (phase === 'result' && run) renderResult();
      else renderSetup();
    },
    onPick(k){
      if (phase !== 'q' || !run || run.answered) return;
      const q = run.qs[run.i];
      if (!q.find || !k) return;
      answer(k === q.k, k === q.k ? {} : { tapped: k });
    }
  };
}
