import * as THREE from 'three';
import { OrbitControls } from '../vendor/jsm/controls/OrbitControls.js';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/jsm/libs/meshopt_decoder.module.js';
import { store, masteryBadge } from './store.js';
import { createStudy } from './study.js';
import { createQuiz } from './quiz.js';

const MOVES = {
  'neck.flex':'목 굴곡','neck.ext':'목 신전','neck.latflex':'목 측굴','neck.rot':'목 회전',
  'scap.elev':'견갑 거상','scap.dep':'견갑 하강','scap.retr':'견갑 후인','scap.prot':'견갑 전인','scap.uprot':'견갑 상방회전','scap.downrot':'견갑 하방회전',
  'shoulder.flex':'어깨 굴곡','shoulder.ext':'어깨 신전','shoulder.abd':'어깨 외전','shoulder.add':'어깨 내전','shoulder.ir':'어깨 내회전','shoulder.er':'어깨 외회전','shoulder.hadd':'어깨 수평내전','shoulder.habd':'어깨 수평외전',
  'elbow.flex':'팔꿈치 굴곡','elbow.ext':'팔꿈치 신전','forearm.pron':'전완 회내','forearm.sup':'전완 회외',
  'wrist.flex':'손목 굴곡','wrist.ext':'손목 신전','wrist.rd':'손목 요측편위','wrist.ud':'손목 척측편위','finger.flex':'손가락 굴곡','finger.ext':'손가락 신전',
  'trunk.flex':'몸통 굴곡','trunk.ext':'몸통 신전','trunk.latflex':'몸통 측굴','trunk.rot':'몸통 회전','trunk.stab':'코어 안정화','breath.insp':'흡기(들숨)',
  'hip.flex':'고관절 굴곡','hip.ext':'고관절 신전','hip.abd':'고관절 외전','hip.add':'고관절 내전','hip.er':'고관절 외회전','hip.ir':'고관절 내회전',
  'knee.flex':'무릎 굴곡','knee.ext':'무릎 신전','ankle.df':'발목 배측굴곡','ankle.pf':'발목 저측굴곡','foot.inv':'발 내번','foot.ev':'발 외번','toe.flex':'발가락 굴곡','toe.ext':'발가락 신전'
};
const LAYER = { 1: '표층', 2: '중간층', 3: '심층' };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 받침에 따라 조사 선택: josa('중둔근','을','를')
function josa(word, a, b){
  const w = String(word).replace(/\s*\([^)]*\)\s*$/, '');
  const c = w.charCodeAt(w.length - 1);
  if (c < 0xAC00 || c > 0xD7A3) return `${a}(${b})`;
  return (c - 0xAC00) % 28 ? a : b;
}

const S = { mode: 'explore', region: 'all', layer: 1, bones: true, sel: null, move: null, att: false, from: null, last: null, pushed: false };
const views = { explore: {}, study: {}, quiz: {} };
let DATA, BONES, LESSONS;
const byId = {}, boneById = {}, REG = {}, teamById = {};
let TEAMS = [];
const M = {};          // key -> [mesh]   key = 'm:id' | 'b:id'
const ATT = {};        // muscle id -> [mesh]
let restSkeleton;

/* ---------------- three ---------------- */
const stage = $('stage');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
catch (e) {
  $('loading').innerHTML = '<div>이 브라우저에서는 3D(WebGL)를 켤 수 없어요.</div><div class="sub">Chrome·Safari 최신 버전에서 열거나, 하드웨어 가속을 켜 주세요.</div>';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 50);
camera.position.set(0, 1.0, 4.2);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xfff6ea, 0x2a2420, 1.4));
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.2, 1.6, 2); camera.add(key);
const rim = new THREE.DirectionalLight(0x9fc4ff, 0.5); rim.position.set(-2, 1, -2); camera.add(rim);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.95, 0);
controls.enableDamping = true; controls.dampingFactor = 0.09;
controls.minDistance = 0.2; controls.maxDistance = 7;
controls.update();

function resize(){
  const c = renderer.domElement, w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(renderer.domElement);

const C = {
  red: new THREE.Color(0xb8453d), hi: new THREE.Color(0xffd23f), move: new THREE.Color(0xff8a3d),
  ghost: new THREE.Color(0x6d5552), bone: new THREE.Color(0xe7dfca), boneGhost: new THREE.Color(0x8d877a),
  ori: new THREE.Color(0x39c6ff), ins: new THREE.Color(0x5be38a), black: new THREE.Color(0)
};
function hash(s){ let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function tone(id){ const h = hash(id); const c = C.red.clone(); c.offsetHSL(((h % 100) / 100 - .5) * 0.035, ((h >> 7) % 100 / 100 - .5) * 0.12, ((h >> 14) % 100 / 100 - .5) * 0.10); return c; }

let tween = null;
function flyTo(target, pos, ms = 650){ tween = { t0: performance.now(), ms, ft: controls.target.clone(), fp: camera.position.clone(), tt: target, tp: pos }; }
function loop(now){
  requestAnimationFrame(loop);
  if (tween){
    let k = Math.min(1, (now - tween.t0) / tween.ms); k = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    controls.target.lerpVectors(tween.ft, tween.tt, k); camera.position.lerpVectors(tween.fp, tween.tp, k);
    if (k >= 1) tween = null;
  }
  controls.update(); renderer.render(scene, camera);
}
function boxOf(list){ const b = new THREE.Box3(); list.forEach(m => b.expandByObject(m)); return b; }
function frame(box, dir){
  if (box.isEmpty()) return;
  const c = box.getCenter(new THREE.Vector3()), r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.12);
  const fov = camera.fov * Math.PI / 180, fit = r / Math.sin(Math.min(fov, fov * camera.aspect) / 2);
  const d = dir.clone().normalize();
  flyTo(c, c.clone().add(d.multiplyScalar(Math.min(Math.max(fit * 1.3, .5), 6))));
}
const curDir = () => camera.position.clone().sub(controls.target);
const DIRS = { front: new THREE.Vector3(0, .12, 1), back: new THREE.Vector3(0, .12, -1), side: new THREE.Vector3(-1, .12, 0) };

let CLOUD = new Float32Array(0);
function buildCloud(){
  const pts = [], v = new THREE.Vector3();
  for (const [k, list] of Object.entries(M)) if (k[0] === 'm') for (const m of list){
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 4){ v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z); }
  }
  CLOUD = Float32Array.from(pts);
}
function centroid(list){
  const c = new THREE.Vector3(), v = new THREE.Vector3(); let n = 0;
  for (const m of list){ const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 2){ c.add(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); n++; } }
  return n ? c.divideScalar(n) : c;
}
function focusList(k){
  const all = M[k] || []; const r = all.filter(m => m.userData.side === 'R');
  if (!r.length || all.length < 2) return all;
  return Math.abs(centroid(r).x) > .07 ? r : all;
}
const BACK_BONES = new Set(['thoracic', 'lumbar', 'sacrum', 'scapula', 'calcaneus']);
function faceDir(k){
  if (k[0] === 'b'){ const id = k.slice(2); return BACK_BONES.has(id) ? DIRS.back.clone() : ['cervical', 'skull'].includes(id) ? DIRS.side.clone() : DIRS.front.clone(); }
  const c = centroid(focusList(k)), local = new THREE.Vector3(); let n = 0;
  for (let i = 0; i < CLOUD.length; i += 3){
    const dx = CLOUD[i] - c.x, dy = CLOUD[i + 1] - c.y, dz = CLOUD[i + 2] - c.z;
    if (dx * dx + dy * dy * .25 + dz * dz < .0081){ local.x += CLOUD[i]; local.y += CLOUD[i + 1]; local.z += CLOUD[i + 2]; n++; }
  }
  const d = n ? c.clone().sub(local.divideScalar(n)) : new THREE.Vector3(0, 0, 1);
  d.y = 0;
  // 같은 높이 몸통의 평균 z보다 뒤에 있으면 뒤에서, 앞이면 앞에서 본다 (깊은 등 근육 대응)
  let z = 0, n2 = 0;
  for (let i = 0; i < CLOUD.length; i += 3) if (Math.abs(CLOUD[i + 1] - c.y) < .05 && Math.abs(CLOUD[i]) < .2){ z += CLOUD[i + 2]; n2++; }
  const back = n2 && Math.abs(c.x) < .25 ? c.z < z / n2 - .015 : null;
  if (d.length() < .006) d.set(0, 0, back ? -1 : 1);
  else if (back !== null){ d.normalize(); const az = Math.max(Math.abs(d.z), .5); d.z = back ? -az : az; }
  d.normalize(); d.y = .18; return d;
}

/* ---------------- appearance ---------------- */
function view(){
  const v = views[S.mode];
  return { focus: v.focus || null, orange: v.orange || null, region: v.region || 'all', layerMin: Math.max(S.layer, v.layerMin || 1),
           showAtt: !!v.showAtt, hideMuscles: !!v.hideMuscles, quiet: !!v.quiet };
}
function setMat(mesh, col, emi, alpha){
  const mat = mesh.material, tr = alpha < 1;
  if (mat.transparent !== tr) mat.needsUpdate = true;
  mat.color.copy(col); mat.emissive.copy(emi ? col : C.black); mat.emissiveIntensity = emi;
  mat.transparent = tr; mat.opacity = alpha; mat.depthWrite = !tr;
  mesh.renderOrder = tr ? 2 : 0;
}
function paint(){
  if (!DATA || !restSkeleton) return;
  const v = view(), f = v.focus, fm = f && f[0] === 'm' ? byId[f.slice(2)] : null, fb = f && f[0] === 'b';
  for (const m of DATA.muscles){
    const k = 'm:' + m.id, isF = f === k, inO = v.orange?.has(m.id);
    const show = isF || inO || (!v.hideMuscles && (v.region === 'all' || m.region === v.region) && m.layer >= v.layerMin);
    for (const mesh of M[k]){
      mesh.visible = show;
      if (isF) setMat(mesh, C.hi, .25, v.showAtt ? .4 : 1);
      else if (v.orange) inO ? setMat(mesh, C.move, .12, 1) : setMat(mesh, C.ghost, 0, .2);
      else if (fb) setMat(mesh, C.ghost, 0, .1);
      else if (fm) setMat(mesh, C.ghost, 0, fm.layer > m.layer ? .07 : .2);
      else setMat(mesh, mesh.userData.tone, 0, 1);
    }
  }
  for (const b of BONES){
    const k = 'b:' + b.id, isF = f === k;
    for (const mesh of M[k]){ mesh.visible = isF || S.bones; setMat(mesh, isF ? C.hi : C.bone, isF ? .22 : 0, 1); }
  }
  restSkeleton.visible = S.bones;
  for (const [id, list] of Object.entries(ATT)) for (const mesh of list) mesh.visible = v.showAtt && f === 'm:' + id;
}

/* ---------------- sheet (phone: 3D on top, panel below) ---------------- */
const mainEl = $('main'), sheet = $('sheet'), panel = $('panel'), grab = $('grab');
const isDesk = () => matchMedia('(min-width:900px)').matches;
let sheetMode = 'peek';
function sheetPx(mode){ const H = mainEl.clientHeight; return mode === 'peek' ? 124 : mode === 'low' ? 178 : mode === 'half' ? Math.round(H * .45) : Math.round(H * .8); }
function setSheet(mode, px){ sheetMode = mode; mainEl.style.setProperty('--sh', (px ?? sheetPx(mode)) + 'px'); resize(); }
let drag = null;
grab.addEventListener('pointerdown', e => {
  if (isDesk()) return;
  drag = { y: e.clientY, h: sheet.getBoundingClientRect().height, moved: false };
  grab.setPointerCapture(e.pointerId);
});
grab.addEventListener('pointermove', e => {
  if (!drag) return;
  const dy = drag.y - e.clientY; if (Math.abs(dy) > 6) drag.moved = true;
  if (drag.moved) setSheet(sheetMode, Math.max(96, Math.min(mainEl.clientHeight * .85, drag.h + dy)));
});
grab.addEventListener('pointerup', () => {
  if (!drag) return;
  let mode;
  if (!drag.moved) mode = { peek: 'half', low: 'half', half: 'full', full: 'peek' }[sheetMode];
  else { const h = sheet.getBoundingClientRect().height; mode = ['peek', 'half', 'full'].reduce((a, b) => Math.abs(sheetPx(b) - h) < Math.abs(sheetPx(a) - h) ? b : a); }
  drag = null; setSheet(mode); refocus();
});
grab.addEventListener('pointercancel', () => { drag = null; setSheet(sheetMode); });
addEventListener('resize', () => setSheet(sheetMode));
function refocus(){
  const v = view();
  if (v.focus) frame(boxOf(focusList(v.focus)), curDir());
  else if (v.orange) frame(boxOf([...v.orange].flatMap(id => M['m:' + id])), curDir());
}

/* ---------------- shared helpers for study / quiz ---------------- */
const nameOf = k => k.startsWith('a:') ? (byId[k.slice(4)]?.ko && byId[k.slice(4)].ko + ' (기시·정지)')
  : k[0] === 't' ? teamById[k.slice(2)]?.short : k[0] === 'm' ? byId[k.slice(2)]?.ko : boneById[k.slice(2)]?.ko;
const teamsOf = id => TEAMS.filter(t => t.ids.includes(id));
const regionMuscles = r => DATA.muscles.filter(m => r === 'all' || m.region === r);
const regionBones = r => BONES.filter(b => r === 'all' || b.regions.includes(r));
function setLegend(html){ $('legend').innerHTML = html; }
function legendFor(v){
  if (v.showAtt) return '<span class="o">● 기시</span> &nbsp;<span class="i">● 정지</span>';
  return '';
}

const ctx = {
  MOVES, LAYER, esc, josa, store, masteryBadge, panel,
  get DATA(){ return DATA; }, get BONES(){ return BONES; }, get LESSONS(){ return LESSONS; },
  byId, boneById, REG, teamById, teamsOf, get TEAMS(){ return TEAMS; }, nameOf, regionMuscles, regionBones,
  setSheet, get sheetMode(){ return sheetMode; }, setLegend,
  // 지정한 모드의 3D 보기 상태를 바꾸고 다시 칠함
  setView(mode, v){ views[mode] = v; if (S.mode === mode){ paint(); legendDefault(); } },
  focus(mode, k, { att = false, fly = true, layerMin } = {}){
    views[mode] = { focus: k, showAtt: att && k[0] === 'm' && !!ATT[k.slice(2)], layerMin };
    if (S.mode === mode){ paint(); legendDefault(); if (fly) frame(boxOf(focusList(k)), faceDir(k)); }
  },
  frameKeys(keys, dir){ const list = keys.flatMap(k => M[k] || []); if (list.length) frame(boxOf(list), dir || curDir()); },
  frameDir(name){ return DIRS[name].clone(); },
  hasAtt: id => !!ATT[id],
  hasMesh: k => !!M[k]?.length,
  faceDir: k => faceDir(k),
  get mode(){ return S.mode; },
  renderChips: () => renderChips(),
  go, refocus
};

/* ---------------- explore panel ---------------- */
const tagBtn = (id, cls) => byId[id] ? `<button class="tag ${cls}" data-go="m:${id}">${esc(byId[id].ko)}</button>` : '';
function exploreRender(){
  if (S.sel) return S.sel[0] === 'm' ? renderMuscle(byId[S.sel.slice(2)]) : renderBone(boneById[S.sel.slice(2)]);
  if (S.move) return renderMove();
  const list = regionMuscles(S.region).filter(m => m.layer >= S.layer);
  const bl = regionBones(S.region);
  panel.innerHTML = `
    <div class="head"><div><h1>${S.region === 'all' ? '전신' : esc(REG[S.region])}</h1>
    <p class="hint">3D에서 근육·뼈를 탭하거나, 이 패널을 위로 끌어올려 목록에서 고르세요.</p></div></div>
    <h2>근육 ${list.length}개</h2>
    <div class="list">${list.map(m => `<button data-go="m:${m.id}" ${S.last === 'm:' + m.id ? 'class="seen"' : ''}>${esc(m.ko)}<small>${esc(m.en)}</small></button>`).join('')}</div>
    <h2>뼈 ${bl.length}개</h2>
    <div class="list">${bl.map(b => `<button data-go="b:${b.id}" ${S.last === 'b:' + b.id ? 'class="seen"' : ''}>${esc(b.ko)}<small>${esc(b.en)}</small></button>`).join('')}</div>
    <div class="btns"><button class="btn small" data-study="${S.region}">이 부위 공부하기</button><button class="btn small" data-quiz="${S.region}">이 부위 퀴즈</button></div>
    <div class="foot">근육 ${DATA.muscles.length}개 · 뼈 ${BONES.length}개 수록 · <button data-credits>출처·라이선스</button></div>`;
}
/* 지금 보고 있는 목록(부위 또는 동작) 안에서 이전·다음으로 넘기기 */
function navList(){
  if (S.from) return DATA.muscles.filter(m => m.moves.includes(S.from)).map(m => 'm:' + m.id);
  if (S.sel && S.sel[0] === 'b') return regionBones(S.region).map(b => 'b:' + b.id);
  return regionMuscles(S.region).filter(m => m.layer >= S.layer).map(m => 'm:' + m.id);
}
function navBar(k){
  const L = navList(), i = L.indexOf(k);
  const back = S.from ? MOVES[S.from] : S.region === 'all' ? '전신' : REG[S.region];
  const nm = x => x ? (x[0] === 'm' ? byId[x.slice(2)].ko : boneById[x.slice(2)].ko) : '';
  const prev = i > 0 ? L[i - 1] : null, next = i >= 0 && i < L.length - 1 ? L[i + 1] : null;
  return `<div class="navbar"><button class="back" data-back>‹ ${esc(back)} 목록</button>
    ${i >= 0 ? `<div class="pn"><button data-go="${prev || ''}" ${prev ? '' : 'disabled'} aria-label="이전: ${esc(nm(prev))}">‹</button><span>${i + 1} / ${L.length}</span><button data-go="${next || ''}" ${next ? '' : 'disabled'} aria-label="다음: ${esc(nm(next))}">›</button></div>` : ''}</div>`;
}
function renderMuscle(m){
  const k = 'm:' + m.id, bones = BONES.filter(b => b.muscles.includes(m.id));
  panel.innerHTML = navBar(k) + `
    <div class="head"><div>
      <h1>${esc(m.ko)}</h1>
      <div class="sub">${esc(m.en)}${m.abbr ? ' · ' + esc(m.abbr) : ''}<br><i>${esc(m.la)}</i></div>
    </div></div>
    <div class="badges"><span class="badge">${esc(REG[m.region])}</span><span class="badge l${m.layer}">${LAYER[m.layer]}</span>${masteryBadge(k)}</div>
    ${ATT[m.id] ? `<div class="btns" style="margin-top:6px"><button class="btn small ${S.att ? 'primary' : ''}" data-att>${S.att ? '기시·정지 숨기기' : '뼈에 기시·정지 표시'}</button></div>` : ''}
    <dl>
      <dt>기시</dt><dd>${esc(m.origin)}</dd>
      <dt>정지</dt><dd>${esc(m.insertion)}</dd>
      <dt>작용</dt><dd>${esc(m.action)}</dd>
      <dt>신경지배</dt><dd>${esc(m.nerve)}</dd>
    </dl>
    <h2>소속 팀</h2><div class="tags">${teamsOf(m.id).map(t => `<button class="tag" data-study="${t.region}" data-anchor="t:${t.id}">${esc(t.name)}</button>`).join('')}</div>
    <div class="tip" style="margin-top:10px"><b>이름 풀이</b> ${esc(m.etym)}<br><b>왜?</b> ${esc(m.why)}</div>
    ${bones.length ? `<h2>붙는 뼈</h2><div class="tags">${bones.map(b => `<button class="tag" data-go="b:${b.id}">${esc(b.ko)}</button>`).join('')}</div>` : ''}
    <h2>관절 동작 — 누르면 같은 동작을 하는 근육이 함께 표시돼요</h2>
    <div class="tags">${m.moves.map(x => `<button class="tag move" data-move="${x}">${esc(MOVES[x] || x)}</button>`).join('')}</div>
    <h2>대표 운동</h2>
    <div class="tags">${m.exercises.map(e => `<span class="tag plain">${esc(e)}</span>`).join('')}</div>
    <h2>스트레칭</h2><div>${esc(m.stretch)}</div>
    ${m.syn.length ? `<h2>협력근</h2><div class="tags">${m.syn.map(i => tagBtn(i, 'syn')).join('')}</div>` : ''}
    ${m.ant.length ? `<h2>길항근</h2><div class="tags">${m.ant.map(i => tagBtn(i, 'ant')).join('')}</div>` : ''}
    <div class="tip"><b>PT 포인트</b><br>${esc(m.tip)}</div>
    <div class="btns"><button class="btn small" data-study="${m.region}" data-anchor="${k}">공부 자료에서 보기</button><button class="btn small" data-quiz="${m.region}">${esc(REG[m.region])} 퀴즈</button></div>
    <div class="foot"><button data-credits>출처·라이선스</button> · 학습용 요약이며 교재로 확인하세요.</div>`;
  panel.scrollTop = 0;
}
function renderBone(b){
  const k = 'b:' + b.id;
  panel.innerHTML = navBar(k) + `
    <div class="head"><div><h1>${esc(b.ko)}</h1><div class="sub">${esc(b.en)}</div></div></div>
    <div class="badges">${b.regions.map(r => `<span class="badge">${esc(REG[r])}</span>`).join('')}<span class="badge">뼈</span>${masteryBadge(k)}</div>
    <h2>주요 랜드마크</h2>
    <ul class="lm">${b.landmarks.map(([t, d]) => `<li><b>${esc(t)}</b> <span>— ${esc(d)}</span></li>`).join('')}</ul>
    <h2>붙는 근육 ${b.muscles.length}개</h2>
    ${b.muscles.length ? `<div class="tags">${b.muscles.map(i => tagBtn(i, '')).join('')}</div>` : '<p class="hint">근육이 붙지 않아요.</p>'}
    <div class="tip"><b>PT 포인트</b><br>${esc(b.tip)}</div>
    <div class="btns"><button class="btn small" data-study="${b.regions[0]}" data-anchor="${k}">공부 자료에서 보기</button></div>`;
  panel.scrollTop = 0;
}
function renderMove(){
  const list = DATA.muscles.filter(m => m.moves.includes(S.move));
  panel.innerHTML = `
    <div class="head"><div><h1>${esc(MOVES[S.move])}</h1><p class="hint">이 동작에 관여하는 근육 ${list.length}개 (주황색)</p></div>
    <button class="x" data-close aria-label="닫기">×</button></div>
    <div class="list">${list.map(m => `<button data-go="m:${m.id}" ${S.last === 'm:' + m.id ? 'class="seen"' : ''}>${esc(m.ko)}<small>${esc(REG[m.region])}</small></button>`).join('')}</div>`;
  panel.scrollTop = 0;
}
function exploreView(){ views.explore = { focus: S.sel, orange: S.move ? new Set(DATA.muscles.filter(m => m.moves.includes(S.move)).map(m => m.id)) : null, region: S.region, showAtt: S.att && S.sel?.[0] === 'm' }; }
function select(k, { fly = true, open = true, hist = true } = {}){
  const fromList = !S.sel;
  if (fromList) S.from = S.move || null;
  else if (S.from && !(k && k[0] === 'm' && byId[k.slice(2)].moves.includes(S.from))) S.from = null;
  S.sel = k; S.move = null;
  if (k && k[0] === 'm'){ const m = byId[k.slice(2)]; if (S.region !== 'all' && m.region !== S.region) setRegion('all', false); }
  if (k && k[0] === 'b'){ const b = boneById[k.slice(2)]; if (S.region !== 'all' && !b.regions.includes(S.region)) setRegion('all', false); }
  if (S.att && !(k && k[0] === 'm' && ATT[k.slice(2)])) S.att = false;
  exploreView(); paint(); exploreRender(); legendDefault();
  setSheet(open ? 'half' : 'peek');
  if (k) frame(boxOf(focusList(k)), fly ? faceDir(k) : curDir());
  if (hist) try {
    const url = k ? '#' + (k[0] === 'b' ? 'bone-' : '') + k.slice(2).replace(/_/g, '-') : location.pathname + location.search;
    if (k && fromList){ history.pushState({ mm: 1 }, '', url); S.pushed = true; } else history.replaceState(history.state, '', url);
  } catch {}
}
/* 목록으로 돌아가기: 부위(또는 동작) 목록을 반쯤 연 채로 보여주고, 방금 본 근육을 표시 */
function backToList({ hist = true } = {}){
  if (hist && S.pushed){ S.pushed = false; try { history.back(); return; } catch {} }
  S.last = S.sel; const mv = S.from;
  S.sel = null; S.att = false; S.from = null; S.move = null;
  if (mv) return showMove(mv);
  exploreView(); paint(); exploreRender(); legendDefault(); setSheet('half');
  const list = regionMuscles(S.region).flatMap(m => M['m:' + m.id]); if (list.length) frame(boxOf(list), curDir());
  if (hist) try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  requestAnimationFrame(() => panel.querySelector('.seen')?.scrollIntoView({ block: 'nearest' }));
}
addEventListener('popstate', () => {
  if (S.mode !== 'explore') return;
  S.pushed = false;
  const h = location.hash.slice(1);
  const k = h ? (h.startsWith('bone-') ? 'b:' + h.slice(5).replace(/-/g, '_') : 'm:' + h.replace(/-/g, '_')) : null;
  if (k && M[k]) select(k, { hist: false }); else if (S.sel) backToList({ hist: false });
});
function showMove(x){
  if (S.sel) S.last = S.sel;
  S.move = x; S.sel = null; S.from = null; exploreView(); paint(); exploreRender(); legendDefault(); setSheet('half');
  frame(boxOf(DATA.muscles.filter(m => m.moves.includes(x)).flatMap(m => M['m:' + m.id])), curDir());
}
function clearSel(){ if (S.sel) S.last = S.sel; S.sel = null; S.move = null; S.from = null; S.att = false; exploreView(); paint(); exploreRender(); legendDefault(); setSheet('peek'); try { history.replaceState(null, '', location.pathname + location.search); } catch {} }

panel.addEventListener('click', e => {
  if (e.target.closest('[data-credits]')) return $('credits').showModal();
  const st = e.target.closest('[data-study]'); if (st) return go('study', { region: st.dataset.study, anchor: st.dataset.anchor });
  const qz = e.target.closest('[data-quiz]'); if (qz) return go('quiz', { setup: { regions: qz.dataset.quiz === 'all' ? [] : [qz.dataset.quiz] } });
  if (S.mode !== 'explore') return; // study / quiz handle their own clicks
  const g = e.target.closest('[data-go]'); if (g && g.dataset.go) return select(g.dataset.go);
  const mv = e.target.closest('[data-move]'); if (mv) return showMove(mv.dataset.move);
  if (e.target.closest('[data-att]')){ S.att = !S.att; exploreView(); paint(); exploreRender(); legendDefault(); return; }
  if (e.target.closest('[data-back]')) return backToList();
  if (e.target.closest('[data-close]')) return clearSel();
});

/* ---------------- regions, legend, tools ---------------- */
function legendDefault(){
  const v = view();
  if (S.mode === 'explore'){
    const n = regionMuscles(S.region).filter(m => m.layer >= S.layer).length;
    const parts = [`<strong>${S.region === 'all' ? '전신' : esc(REG[S.region])}</strong> · 근육 ${n}개`];
    if (S.layer > 1) parts.push(`${LAYER[S.layer]}부터 표시`);
    if (S.move) parts.push(`<span style="color:var(--move)">● ${esc(MOVES[S.move])}</span>`);
    if (v.showAtt) parts.push(legendFor(v));
    setLegend(parts.join('<br>'));
  } else setLegend(legendFor(v) + (S.layer > 1 ? `<br>${LAYER[S.layer]}부터 표시` : ''));
}
function renderChips(){
  const chips = $('regions');
  chips.hidden = S.mode === 'quiz';
  const cur = S.mode === 'study' ? study.region() : S.region;
  chips.innerHTML = `<button class="chip" data-r="all" aria-pressed="${cur === 'all'}">${S.mode === 'study' ? '목차' : '전체'}</button>` +
    DATA.regions.map(r => `<button class="chip" data-r="${r.id}" aria-pressed="${cur === r.id}">${esc(r.ko)}</button>`).join('');
}
function setRegion(r, refit = true){
  S.region = r;
  for (const b of $('regions').children) b.setAttribute('aria-pressed', b.dataset.r === r);
  if (refit){
    S.sel = null; S.move = null; S.att = false; exploreView(); paint(); exploreRender(); legendDefault();
    const list = regionMuscles(r).flatMap(m => M['m:' + m.id]); if (list.length) frame(boxOf(list), curDir());
  }
}
$('regions').addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b) return;
  if (S.mode === 'study') { study.open(b.dataset.r); renderChips(); }
  else setRegion(b.dataset.r);
});
function viewBtn(name){
  const v = view(), d = DIRS[name].clone();
  if (v.focus) return frame(boxOf(focusList(v.focus)), d);
  const list = Object.entries(M).filter(([k]) => k[0] === 'm').flatMap(([, l]) => l).filter(m => m.visible);
  frame(list.length ? boxOf(list) : new THREE.Box3(new THREE.Vector3(-.4, 0, -.2), new THREE.Vector3(.4, 1.75, .2)), d);
}
$('vFront').onclick = () => viewBtn('front');
$('vBack').onclick = () => viewBtn('back');
$('vSide').onclick = () => viewBtn('side');
$('layer').onclick = () => {
  S.layer = S.layer % 3 + 1;
  $('layer').innerHTML = `<b>${LAYER[S.layer]}</b>${S.layer === 1 ? '층' : '부터'}`;
  $('layer').setAttribute('aria-pressed', S.layer > 1);
  paint(); legendDefault(); if (S.mode === 'explore' && !S.sel && !S.move) exploreRender();
};
$('bone').onclick = () => { S.bones = !S.bones; $('bone').setAttribute('aria-pressed', S.bones); paint(); };

/* ---------------- modes ---------------- */
let study, quiz;
function go(mode, opts = {}){
  S.mode = mode;
  for (const t of document.querySelectorAll('.tabs [data-mode]')) t.setAttribute('aria-selected', t.dataset.mode === mode);
  mainEl.classList.toggle('wide', mode === 'study');
  $('results').hidden = true;
  if (mode === 'explore'){
    exploreView(); paint(); legendDefault();
    if (opts.select) select(opts.select); else { exploreRender(); setSheet(S.sel || S.move ? 'half' : 'peek'); }
  } else if (mode === 'study'){
    study.open(opts.region ?? study.region(), opts.anchor);
  } else if (mode === 'quiz'){
    if (opts.setup) quiz.setup(opts.setup); else if (opts.start) quiz.start(opts.start); else quiz.show();
  }
  renderChips(); resize();
}
document.querySelector('.tabs').addEventListener('click', e => { const t = e.target.closest('[data-mode]'); if (t && t.dataset.mode !== S.mode) go(t.dataset.mode); });

/* ---------------- picking ---------------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || performance.now() - down.t > 600) return;
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const cands = Object.values(M).flat().filter(m => m.visible);
  const hits = ray.intersectObjects(cands, false);
  const hit = hits.find(h => !h.object.material.transparent) || hits[0];
  const k = hit?.object.userData.key || null;
  if (S.mode === 'explore'){ if (k) select(k, { fly: false }); else if (S.sel || S.move) clearSel(); }
  else if (S.mode === 'study') study.onPick(k);
  else if (S.mode === 'quiz') quiz.onPick(k);
});

/* ---------------- search ---------------- */
const q = $('q'), res = $('results');
const norm = s => String(s).toLowerCase().replace(/[\s\-_·()]/g, '');
let hits = [], hi = 0;
function doSearch(){
  const t = norm(q.value);
  if (!t){ res.hidden = true; return; }
  const items = [...DATA.muscles.map(m => ({ k: 'm:' + m.id, ko: m.ko, sub: m.en, f: [m.ko, m.en, m.abbr || '', m.la] })),
                 ...BONES.map(b => ({ k: 'b:' + b.id, ko: b.ko, sub: '뼈 · ' + b.en, f: [b.ko, b.en, ...b.landmarks.map(l => l[0])] }))];
  hits = items.filter(it => it.f.some(x => norm(x).includes(t))).slice(0, 8); hi = 0;
  res.innerHTML = hits.length ? hits.map((it, i) => `<button data-k="${it.k}" class="${i === 0 ? 'on' : ''}"><span>${esc(it.ko)}</span><small>${esc(it.sub)}</small></button>`).join('')
    : `<button disabled><span>찾는 항목이 없어요</span><small>한글·영문·약어로 검색</small></button>`;
  res.hidden = false;
}
q.addEventListener('input', doSearch);
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % Math.max(hits.length, 1); [...res.children].forEach((b, i) => b.classList.toggle('on', i === hi)); }
  if (e.key === 'Enter' && hits[hi]) pick(hits[hi].k);
  if (e.key === 'Escape'){ res.hidden = true; q.blur(); }
});
function pick(k){ res.hidden = true; q.value = ''; q.blur(); if (S.mode !== 'explore') go('explore', { select: k }); else select(k); }
res.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) pick(b.dataset.k); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('.search')) res.hidden = true; });

/* ---------------- boot ---------------- */
async function boot(){
  const [md, bd, sd] = await Promise.all(['data/muscles.json', 'data/bones.json', 'data/study.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); })));
  DATA = md; BONES = bd.bones; LESSONS = sd.lessons;
  TEAMS = LESSONS.flatMap(l => l.teams); TEAMS.forEach(t => teamById[t.id] = t);
  DATA.muscles.forEach(m => { byId[m.id] = m; M['m:' + m.id] = []; });
  BONES.forEach(b => { boneById[b.id] = b; M['b:' + b.id] = []; });
  DATA.regions.forEach(r => REG[r.id] = r.ko);
  study = createStudy(ctx); quiz = createQuiz(ctx);
  renderChips(); exploreRender(); setSheet('peek');

  const MODEL_BYTES = 2847326; // models/body.json (glb as base64)
  const r = await fetch('models/body.json');
  if (!r.ok) throw new Error('모델 파일 응답 ' + r.status);
  const total = +r.headers.get('content-length') || MODEL_BYTES, reader = r.body.getReader(), chunks = []; let got = 0;
  for (;;){
    const { done, value } = await reader.read(); if (done) break;
    chunks.push(value); got += value.length;
    $('loadTxt').textContent = `${(Math.min(got, total) / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB`;
    $('barFill').style.width = Math.min(100, got / total * 100) + '%';
  }
  const json = JSON.parse(await new Blob(chunks).text());
  const bin = Uint8Array.from(atob(json.data), c => c.charCodeAt(0));
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(bin.buffer, '');
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    o.geometry.computeVertexNormals();
    const ex = o.userData || {};
    if (ex.skeleton){ o.material = new THREE.MeshStandardMaterial({ color: C.bone, roughness: .75 }); restSkeleton = o; return; }
    if (ex.bone && M['b:' + ex.bone]){
      o.userData.key = 'b:' + ex.bone;
      o.material = new THREE.MeshStandardMaterial({ color: C.bone, roughness: .75 });
      M['b:' + ex.bone].push(o); return;
    }
    if (ex.att && byId[ex.att]){
      o.material = new THREE.MeshStandardMaterial({ color: ex.kind === 'o' ? C.ori : C.ins, emissive: ex.kind === 'o' ? C.ori : C.ins, emissiveIntensity: .35, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      o.renderOrder = 1; o.visible = false;
      (ATT[ex.att] ||= []).push(o); return;
    }
    if (ex.muscle && M['m:' + ex.muscle]){
      o.userData.key = 'm:' + ex.muscle; o.userData.tone = tone(ex.muscle + ex.side);
      o.material = new THREE.MeshStandardMaterial({ color: o.userData.tone, roughness: .62 });
      M['m:' + ex.muscle].push(o);
    }
  });
  scene.add(gltf.scene); gltf.scene.updateMatrixWorld(true);
  $('loading').hidden = true;
  buildCloud(); exploreView(); paint(); resize(); legendDefault();
  const h = location.hash.slice(1);
  const k = h.startsWith('bone-') ? 'b:' + h.slice(5).replace(/-/g, '_') : 'm:' + h.replace(/-/g, '_');
  if (M[k]) select(k); else viewBtn('front');
}
requestAnimationFrame(loop);
boot().catch(err => { $('loading').hidden = false; $('loading').innerHTML = `<div>불러오지 못했어요.</div><div class="sub">${esc(err.message || err)}</div>`; console.error(err); });
