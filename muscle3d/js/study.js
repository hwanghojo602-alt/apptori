// 공부 모드: 팀 → 원리 → 암기팁 → 뼈 → 근육 사전. 끝에서 단계별 퀴즈로 연결.
import { STEPS, stepKeys, stepProgress, unlocked, nextStep, UNLOCK } from './steps.js';

export function createStudy(ctx){
  const { esc, store, masteryBadge, panel, MOVES, LAYER } = ctx;
  let cur = 'all';

  const cardId = k => 'card-' + k.replace(/:/g, '-');
  const progBar = (d, n) => `<div class="prog"><i style="width:${n ? d / n * 100 : 0}%"></i></div>`;
  const backBar = left => `<div class="back">${left}${ctx.quizActive ? '<button class="btn small primary" data-qresume>퀴즈로 돌아가기 →</button>' : ''}</div>`;
  const pct = p => Math.round(p.pct * 100) + '%';

  function stepLine(r){
    const regs = r === 'all' ? [] : [r];
    return STEPS.map(s => { const p = stepProgress(ctx, s.n, regs); return `${s.n}단계 ${pct(p)}`; }).join(' · ');
  }

  function index(){
    const wrong = store.wrongKeys().filter(k => ctx.nameOf(k));
    panel.innerHTML = `
      ${ctx.quizActive ? backBar('<span></span>') : ''}
      <h1>공부 자료</h1>
      <div class="card"><b>통째로 외우지 마세요 — 3단계로 쌓아요</b>
        <ol class="pts">
          <li><b>팀과 공통점</b> — 근육은 팀으로 움직이고, 팀원끼리 작용·신경이 같아요. 허벅지 13개도 팀 4개면 끝.</li>
          <li><b>근육별 작용·신경</b> — 이름 뜻과 위치를 보면 작용은 추론돼요.</li>
          <li><b>기시·정지·뼈</b> — 마지막에, 시험용으로.</li>
        </ol>
        <p class="hint">앞 단계를 ${UNLOCK * 100}% 외우면 다음 단계 퀴즈가 열려요. 두 번 연속 맞히면 ✓ 외움.</p></div>
      ${wrong.length ? `<div class="card"><div class="card-h"><b>오답 노트 ${wrong.length}개</b><button class="btn small primary" data-qwrong>오답만 퀴즈</button></div>
        <div class="tags" style="margin-top:8px">${wrong.map(k => `<button class="tag" data-jump="${k}">${esc(ctx.nameOf(k))}</button>`).join('')}</div></div>` : ''}
      <div class="regions">${ctx.LESSONS.map(L => {
        const n = nextStep(ctx, [L.region]), p = stepProgress(ctx, n, [L.region]);
        return `<div class="rcard"><h3>${esc(L.title)}</h3>
          <div class="hint">팀 ${L.teams.length} · 근육 ${ctx.regionMuscles(L.region).length} · 뼈 ${ctx.regionBones(L.region).length}</div>
          ${progBar(p.done, p.total)}<div class="hint" style="margin-top:4px">${stepLine(L.region)}</div>
          <div class="btns"><button class="btn small primary" data-open="${L.region}">공부하기</button><button class="btn small" data-qstart="${L.region}" data-step="${n}">${n}단계 퀴즈</button></div></div>`;
      }).join('')}</div>
      <div class="btns" style="margin-top:18px"><button class="btn small" data-reset>학습 기록 초기화</button></div>
      <div class="foot">기록은 이 기기의 브라우저에만 저장돼요.</div>`;
    panel.scrollTop = 0;
    ctx.setView('study', {});
    ctx.frameKeys(ctx.DATA.muscles.map(m => 'm:' + m.id), ctx.frameDir('front'));
    ctx.setSheet('full');
  }

  const chip = id => ctx.byId[id] ? `<button class="tag" data-jump="m:${id}">${esc(ctx.byId[id].ko)}</button>` : '';
  function teamCard(t){
    const k = 't:' + t.id;
    return `<div class="card team" id="${cardId(k)}">
      <div class="card-h"><div><h3>${esc(t.name)}</h3></div>${masteryBadge(k)}</div>
      <div class="tags" style="margin-top:8px">${t.ids.map(chip).join('')}</div>
      <dl>
        <dt>공통 작용</dt><dd><b>${esc(t.action)}</b></dd>
        <dt>신경</dt><dd>${esc(t.nerve)}</dd>
        <dt>공통점</dt><dd>${esc(t.shared)}</dd>
        <dt>다른 점</dt><dd>${esc(t.diff)}</dd>
      </dl>
      <p class="memo">💡 왜? ${esc(t.why)}</p>
      <div class="btns"><button class="btn small" data-team="${t.id}">3D로 팀 보기</button></div>
    </div>`;
  }
  function muscleCard(m){
    const k = 'm:' + m.id;
    return `<div class="card" id="${cardId(k)}">
      <div class="card-h"><div><h3>${esc(m.ko)}</h3><div class="sub">${esc(m.en)}${m.abbr ? ' · ' + esc(m.abbr) : ''} · ${LAYER[m.layer]}</div></div>${masteryBadge(k)}</div>
      <dl>
        <dt>이름 풀이</dt><dd>${esc(m.etym)}</dd>
        <dt>작용</dt><dd><b>${esc(m.action)}</b></dd>
        <dt>왜?</dt><dd>${esc(m.why)}</dd>
        <dt>신경</dt><dd>${esc(m.nerve)}</dd>
      </dl>
      <div class="tags">${m.moves.map(x => `<button class="tag move" data-mv="${x}">${esc(MOVES[x] || x)}</button>`).join('')}</div>
      <details><summary>3단계 · 기시·정지 ${masteryBadge('a:' + k)}</summary>
        <dl><dt>기시</dt><dd>${esc(m.origin)}</dd><dt>정지</dt><dd>${esc(m.insertion)}</dd></dl></details>
      <p class="memo">PT 포인트: ${esc(m.tip)}</p>
      <div class="btns"><button class="btn small" data-show="${k}">3D로 보기</button>${ctx.hasAtt(m.id) ? `<button class="btn small" data-show="${k}" data-att="1">기시·정지 3D</button>` : ''}</div>
    </div>`;
  }
  function boneCard(b){
    const k = 'b:' + b.id;
    return `<div class="card" id="${cardId(k)}">
      <div class="card-h"><div><h3>${esc(b.ko)}</h3><div class="sub">${esc(b.en)}</div></div>${masteryBadge(k)}</div>
      <ul class="lm">${b.landmarks.map(([t, d]) => `<li><b>${esc(t)}</b> <span>— ${esc(d)}</span></li>`).join('')}</ul>
      ${b.muscles.length ? `<div class="hint" style="margin-top:8px">붙는 근육</div><div class="tags">${b.muscles.map(chip).join('')}</div>` : '<p class="hint">근육이 붙지 않는 뼈예요.</p>'}
      <p class="memo">💡 ${esc(b.tip)}</p>
      <div class="btns"><button class="btn small" data-show="${k}">3D로 보기</button></div>
    </div>`;
  }
  function stepCards(r){
    return STEPS.map(s => {
      const p = stepProgress(ctx, s.n, [r]), open = unlocked(ctx, s.n, [r]);
      return `<div class="card"><div class="card-h"><b>${s.label}</b><span class="hint">${p.done}/${p.total}</span></div>
        <div class="hint">${s.desc}</div>${progBar(p.done, p.total)}
        <div class="btns">${open
          ? `<button class="btn small primary" data-qstart="${r}" data-step="${s.n}">퀴즈 풀기</button>${stepKeys(ctx, s.n, [r]).some(k => store.isWrong(k)) ? `<button class="btn small" data-qstart="${r}" data-step="${s.n}" data-wrong="1">틀린 것만</button>` : ''}`
          : `<span class="hint">🔒 ${s.n - 1}단계를 ${UNLOCK * 100}% 외우면 열려요</span><button class="linkbtn" data-qstart="${r}" data-step="${s.n}">미리 풀어보기</button>`}</div></div>`;
    }).join('');
  }

  function lesson(r){
    const L = ctx.LESSONS.find(l => l.region === r);
    if (!L) return index();
    const ms = ctx.regionMuscles(r), bs = ctx.regionBones(r);
    const placed = new Set();
    const dict = L.teams.map(t => {
      const list = t.ids.filter(id => ctx.byId[id]?.region === r && !placed.has(id));
      list.forEach(id => placed.add(id));
      return list.length ? `<h3 style="margin-top:18px">${esc(t.name)}</h3>${list.map(id => muscleCard(ctx.byId[id])).join('')}` : '';
    }).join('');
    const mv = {};
    ms.forEach(m => m.moves.forEach(x => (mv[x] ||= []).push(m)));
    const order = Object.keys(MOVES);
    panel.innerHTML = `
      ${backBar('<button class="linkbtn" data-open="all">← 목차</button>')}
      <h1>${esc(L.title)}</h1>
      <div class="hint">팀 ${L.teams.length}개 · 근육 ${ms.length} · 뼈 ${bs.length} · ${stepLine(r)}</div>
      <p style="margin-top:12px">${esc(L.overview)}</p>

      <div class="sec">① 팀으로 외우기</div>
      <p class="hint">먼저 이것만 외우세요. 팀 이름 → 구성원 → 공통 작용·신경. 근육 이름을 누르면 아래 사전으로 이동해요.</p>
      ${L.teams.map(teamCard).join('')}

      <div class="sec">② 원리로 이해하기</div>
      <ul class="pts">${L.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      <div class="card"><b>작용 추론 공식</b>
        <ul class="pts"><li>근육은 <b>자기가 지나가는 관절만</b> 움직인다.</li>
        <li>관절 <b>앞</b>을 지나면 굴곡, <b>뒤</b>면 신전, <b>바깥</b>이면 외전, <b>안쪽</b>이면 내전.</li>
        <li>수축하면 정지(움직이는 쪽)를 기시 쪽으로 당긴다.</li></ul></div>

      <div class="sec">③ 암기 팁</div>
      <ul class="pts">${L.memo.map(p => `<li>${esc(p)}</li>`).join('')}</ul>

      <div class="sec">동작별 정리</div>
      <p class="hint">동작을 누르면 3D에 관여 근육이 주황색으로 표시돼요.</p>
      ${Object.entries(mv).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([x, list]) =>
        `<div class="mv"><button class="tag move" data-mv="${x}">${esc(MOVES[x] || x)}</button><span>${list.map(m => esc(m.ko)).join(', ')}</span></div>`).join('')}

      ${bs.length ? `<div class="sec">뼈 ${bs.length}개</div>${bs.map(boneCard).join('')}` : ''}

      <div class="sec">근육 사전 (${ms.length}개)</div>
      <p class="hint">2단계용. 기시·정지는 3단계에서 펼쳐 보세요.</p>
      ${dict}

      <div class="sec">단계별 퀴즈</div>
      ${stepCards(r)}
      <div class="foot">학습용 요약이에요. 세부 내용은 교재로 확인하세요.</div>`;
    panel.scrollTop = 0;
    ctx.setView('study', { region: r });
    ctx.frameKeys(ms.map(m => 'm:' + m.id), ctx.frameDir(['back', 'hip'].includes(r) ? 'back' : 'front'));
    ctx.setSheet('full');
  }

  function showTeam(id, fly = true){
    const t = ctx.teamById[id];
    ctx.setView('study', { region: 'all', orange: new Set(t.ids) });
    ctx.setLegend(`<span style="color:var(--move)">● ${esc(t.name)}</span>`);
    if (fly) ctx.frameKeys(t.ids.map(i => 'm:' + i));
  }
  function anchorTo(k, { fly = true, att = false } = {}){
    const el = document.getElementById(cardId(k));
    panel.querySelectorAll('.card.focus').forEach(c => c.classList.remove('focus'));
    if (el){ el.classList.add('focus'); if (k.startsWith('a:')) el.querySelector('details')?.setAttribute('open', ''); el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    if (k[0] === 't') showTeam(k.slice(2), fly);
    else ctx.focus('study', k.replace(/^a:/, ''), { att: att || k.startsWith('a:'), fly });
  }
  function regionOf(k){
    if (k[0] === 't') return ctx.teamById[k.slice(2)]?.region;
    const base = k.replace(/^a:/, '');
    return base[0] === 'm' ? ctx.byId[base.slice(2)]?.region : ctx.boneById[base.slice(2)]?.regions[0];
  }
  // 'a:m:x' 는 근육 카드(m:x)로 이동
  const cardKey = k => k.startsWith('a:') ? k.slice(2) : k;

  function open(r = 'all', anchor){
    cur = r || 'all';
    if (anchor && cur === 'all') cur = regionOf(anchor) || 'all';
    cur === 'all' ? index() : lesson(cur);
    ctx.renderChips();
    if (anchor){
      ctx.setSheet('half');
      requestAnimationFrame(() => {
        anchorTo(cardKey(anchor), { att: anchor.startsWith('a:') });
        if (anchor.startsWith('a:')) document.getElementById(cardId(cardKey(anchor)))?.querySelector('details')?.setAttribute('open', '');
      });
    }
  }

  panel.addEventListener('click', e => {
    if (ctx.mode !== 'study') return;
    const t = e.target;
    let b;
    if ((b = t.closest('[data-open]'))) return open(b.dataset.open);
    if ((b = t.closest('[data-qresume]'))) return ctx.go('quiz');
    if ((b = t.closest('[data-qwrong]'))) return ctx.go('quiz', { start: { regions: [], step: 0, wrongOnly: true } });
    if ((b = t.closest('[data-qstart]'))) return ctx.go('quiz', { start: { regions: [b.dataset.qstart], step: +b.dataset.step || nextStep(ctx, [b.dataset.qstart]), wrongOnly: !!b.dataset.wrong } });
    if ((b = t.closest('[data-reset]'))){ if (confirm('퀴즈 기록(외움·오답)을 모두 지울까요?')){ store.reset(); index(); } return; }
    if ((b = t.closest('[data-jump]'))){
      const k = cardKey(b.dataset.jump);
      if (document.getElementById(cardId(k))){ ctx.setSheet('half'); return anchorTo(k, { att: b.dataset.jump.startsWith('a:') }); }
      return open(regionOf(b.dataset.jump), b.dataset.jump);
    }
    if ((b = t.closest('[data-team]'))){
      panel.querySelectorAll('.card.focus').forEach(c => c.classList.remove('focus'));
      b.closest('.card')?.classList.add('focus');
      ctx.setSheet('half'); showTeam(b.dataset.team);
      requestAnimationFrame(() => b.closest('.card')?.scrollIntoView({ block: 'start' }));
      return;
    }
    if ((b = t.closest('[data-show]'))){
      const k = b.dataset.show;
      ctx.setSheet('half');
      panel.querySelectorAll('.card.focus').forEach(c => c.classList.remove('focus'));
      b.closest('.card')?.classList.add('focus');
      ctx.focus('study', k, { att: !!b.dataset.att });
      requestAnimationFrame(() => b.closest('.card')?.scrollIntoView({ block: 'start' }));
      return;
    }
    if ((b = t.closest('[data-mv]'))){
      const x = b.dataset.mv, ids = ctx.DATA.muscles.filter(m => m.moves.includes(x)).map(m => m.id);
      panel.querySelectorAll('.tag.on').forEach(c => c.classList.remove('on'));
      panel.querySelectorAll(`[data-mv="${x}"]`).forEach(c => c.classList.add('on'));
      ctx.setView('study', { region: 'all', orange: new Set(ids) });
      ctx.setLegend(`<span style="color:var(--move)">● ${esc(MOVES[x])}</span> · 근육 ${ids.length}개`);
      ctx.setSheet('half');
      ctx.frameKeys(ids.map(id => 'm:' + id));
    }
  });

  return {
    open,
    region: () => cur,
    onPick(k){
      if (!k){
        panel.querySelectorAll('.card.focus,.tag.on').forEach(c => c.classList.remove('focus', 'on'));
        ctx.setView('study', cur === 'all' ? {} : { region: cur });
        return;
      }
      if (document.getElementById(cardId(k))) return anchorTo(k, { fly: false });
      open(regionOf(k), k);
    }
  };
}
