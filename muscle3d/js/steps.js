// 학습 단계: 1 팀과 공통점 → 2 근육별 작용·신경 → 3 기시·정지·뼈. 앞 단계를 80% 외우면 다음 단계가 열림.
export const UNLOCK = 0.8;
export const STEPS = [
  { n: 1, label: '1단계 · 팀과 공통점', desc: '어떤 근육이 한 팀인지, 팀의 공통 작용·신경' },
  { n: 2, label: '2단계 · 근육별 작용·신경', desc: '근육 이름·위치, 각자의 작용과 신경' },
  { n: 3, label: '3단계 · 기시·정지·뼈', desc: '기시·정지, 뼈 랜드마크' }
];
const inRegs = (regions, r) => !regions.length || regions.includes(r);
export function stepKeys(ctx, n, regions = []){
  if (n === 1) return ctx.TEAMS.filter(t => inRegs(regions, t.region)).map(t => 't:' + t.id);
  const ms = ctx.DATA.muscles.filter(m => inRegs(regions, m.region));
  if (n === 2) return ms.map(m => 'm:' + m.id);
  return [...ms.map(m => 'a:m:' + m.id), ...ctx.BONES.filter(b => !regions.length || b.regions.some(r => regions.includes(r))).map(b => 'b:' + b.id)];
}
export function stepProgress(ctx, n, regions = []){
  const keys = stepKeys(ctx, n, regions), done = keys.filter(k => ctx.store.mastered(k)).length;
  return { done, total: keys.length, pct: keys.length ? done / keys.length : 0 };
}
export const unlocked = (ctx, n, regions = []) => n === 1 || stepProgress(ctx, n - 1, regions).pct >= UNLOCK;
// 지금 풀면 좋은 단계
export function nextStep(ctx, regions = []){
  for (const s of [1, 2, 3]) if (stepProgress(ctx, s, regions).pct < UNLOCK) return s;
  return 3;
}
