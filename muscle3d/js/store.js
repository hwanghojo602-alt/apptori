// 학습 기록: 이 기기 브라우저에만 저장됨 (localStorage). 저장이 막혀 있어도 앱은 동작.
const KEY = 'mm3d.progress.v1';
let data = { items: {} };
try { const raw = localStorage.getItem(KEY); if (raw) data = JSON.parse(raw) || data; if (!data.items) data.items = {}; } catch {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} }

export const store = {
  get(k){ return data.items[k] || { c: 0, w: 0, s: 0 }; },
  // c: 맞힌 횟수, w: 틀린 횟수, s: 연속 정답
  record(k, ok){
    const it = data.items[k] || (data.items[k] = { c: 0, w: 0, s: 0 });
    if (ok){ it.c++; it.s++; } else { it.w++; it.s = 0; }
    it.t = Date.now(); save();
  },
  mastered(k){ return (data.items[k]?.s || 0) >= 2; },
  isWrong(k){ const it = data.items[k]; return !!it && it.w > 0 && it.s === 0; },
  seen(k){ const it = data.items[k]; return !!it && it.c + it.w > 0; },
  wrongKeys(){ return Object.keys(data.items).filter(k => this.isWrong(k)); },
  reset(){ data = { items: {} }; save(); }
};

// 외움 상태 배지 HTML
export function masteryBadge(k){
  const it = store.get(k);
  if (store.mastered(k)) return '<span class="badge ok">✓ 외움</span>';
  if (store.isWrong(k)) return '<span class="badge bad">오답 노트</span>';
  if (it.c + it.w) return `<span class="badge">정답 ${it.c}/${it.c + it.w}</span>`;
  return '<span class="badge">아직 안 풂</span>';
}
