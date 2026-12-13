/* =========================================================================
   자료실 데이터 (기준·근거)
   - 화면(UI)과 분리된 순수 데이터입니다. UI를 바꿔도 이 파일은 그대로 둡니다.
   - 출처: '수영 강사 프로그램 설계 가이드 (A to Z)' (2026-12-13, 원문 검증 반영)
   - grade: 연구 / 합의 / 논쟁 / 실무
   ========================================================================= */
(function (global) {
  'use strict';

  /* ---------- 반 유형별 기준 (사용자가 자료실에서 수정 가능) ---------- */
  const CLASS_PROFILES = {
    '초급': {
      levels: 'L0→L3', volMin: 300, volMax: 600, hiMax: 0, equipMax: 100,
      main: [0, 1], limited: [6], forbidden: [3, 4, 5],
      minutes: { warmup: [8, 8], skill: [25, 28], main: [5, 8], close: [6, 6] },
      pace: 160, strokes: ['자유형', '배영', '킥', '혼합'],
      style: 'A 명령형 → B 연습형', practice: '구획 연습, 단순화 드릴, 짧은 반복',
      feedback: '긍정 피드백 자주, 큐 1개, 비언어 칭찬'
    },
    '중급': {
      levels: 'L3→L5', volMin: 600, volMax: 1200, hiMax: 5, equipMax: 40,
      main: [0, 1, 2], limited: [3, 6], forbidden: [5],
      minutes: { warmup: [8, 8], skill: [18, 20], main: [12, 15], close: [6, 6] },
      pace: 135, strokes: ['자유형', '배영', '평영', '킥', '혼합'],
      style: 'C 상호학습형, E 포함형', practice: '영법 2개 이상 혼합, 제약 과제',
      feedback: '요약 피드백, 짝 관찰'
    },
    '고급': {
      levels: 'L5→L6', volMin: 1000, volMax: 1600, hiMax: 10, equipMax: 30,
      main: [1, 2, 3], limited: [4, 6], forbidden: [],
      minutes: { warmup: [9, 9], skill: [14, 15], main: [16, 18], close: [6, 6] },
      pace: 115, strokes: ['자유형', '배영', '평영', '접영', '개인혼영', '킥', '혼합'],
      style: 'C 상호학습형, F 유도발견형', practice: '접영 구획 → IM 혼합, 턴 도입',
      feedback: '외적 큐 + 결과 목표'
    },
    '상급': {
      levels: 'L6→L7', volMin: 1200, volMax: 2000, hiMax: 20, equipMax: 30,
      main: [1, 2, 3, 4], limited: [5], forbidden: [],
      minutes: { warmup: [10, 10], skill: [10, 12], main: [20, 22], close: [5, 5] },
      pace: 105, strokes: ['자유형', '배영', '평영', '접영', '개인혼영', '킥', '혼합'],
      style: 'D 자기점검형', practice: '무선 혼합, 템포 변주, 출발간격 인터벌',
      feedback: '자기점검(SPL·기록), 결과지식 늘림'
    },
    '연수': {
      levels: 'L7→L9', volMin: 1200, volMax: 2500, hiMax: 25, equipMax: 30,
      main: [1, 2, 3, 4, 5, 6], limited: [], forbidden: [],
      minutes: { warmup: [10, 10], skill: [8, 10], main: [22, 25], close: [4, 4] },
      pace: 95, strokes: ['자유형', '배영', '평영', '접영', '개인혼영', '킥', '혼합'],
      style: 'D 자기점검형, F 유도발견형', practice: '레이스 페이스, 제한적 변주, 스타트·턴 블록',
      feedback: '큐 최소화, 내적 큐 금지'
    },
    '시니어': {
      levels: 'S1→S4', volMin: 500, volMax: 1000, hiMax: 0, equipMax: 30,
      main: [0, 1, 2], limited: [3], forbidden: [4, 5, 6],
      minutes: { warmup: [10, 12], skill: [10, 12], main: [12, 15], close: [7, 8], balance: [10, 10] },
      pace: 170, strokes: ['자유형', '배영', '평영', '킥', '혼합', '걷기'],
      style: 'A 명령형, E 포함형', practice: '혼합 연습, 휴식 넓게, 균형·근력 블록',
      feedback: '긍정·관계 중심, 짧은 명시적 큐 + 비유'
    }
  };

  /* ---------- 강도 구간 Z0~Z6 ---------- */
  const ZONES = [
    { z: 0, name: '회복·기술', rpe: '1~2', talk: '편하게 문장', rest: '자유, 드릴 위주', pace: '없음', ex: '8×25 드릴 :20', factor: 1.15, restRatio: 0 },
    { z: 1, name: '기초지구력', rpe: '2~4', talk: '문장 가능', rest: '고정휴식 10~20초', pace: 'CSS +10초/100m 이상', ex: '6×100 :15', factor: 1.0, restRatio: 0 },
    { z: 2, name: '템포', rpe: '4~5', talk: '짧은 문장', rest: '10~20초', pace: 'CSS +5~8초/100m', ex: '4×200 :20', factor: 0.93, restRatio: 0 },
    { z: 3, name: '역치', rpe: '5~6', talk: '단어 몇 개', rest: '짧은 고정휴식 또는 출발간격', pace: 'CSS, 균등 스플릿', ex: '8×100 @CSS :15~20', factor: 0.88, restRatio: 0 },
    { z: 4, name: 'VO2', rpe: '7~8', talk: '한두 단어', rest: '휴식:운동 약 1:1~1:2', pace: '400m 페이스', ex: '6×75 넉넉한 출발간격', factor: 0.83, restRatio: 0.5 },
    { z: 5, name: '젖산·레이스', rpe: '9~10', talk: '불가', rest: '긴 휴식(1:2 이상)', pace: '100~200m 레이스 페이스', ex: '4×50 전력 :2~3분', factor: 0.78, restRatio: 2 },
    { z: 6, name: '스피드', rpe: '최대 기술', talk: '불가', rest: '완전휴식', pace: '10~25m 최대', ex: '6×12.5 대시 + 12.5 이지', factor: 0.75, restRatio: 2 }
  ];

  /* ---------- 블록(단계) 유형 ---------- */
  const STAGES = {
    check:   { label: '입수·체크', group: 'close' },
    warmup:  { label: '워밍업', group: 'warmup' },
    skill:   { label: '기술(제시·드릴)', group: 'skill' },
    main:    { label: '메인 세트', group: 'main' },
    apply:   { label: '확인·적용·놀이', group: 'close' },
    balance: { label: '균형·근력', group: 'balance' },
    startturn: { label: '스타트·턴', group: 'skill' },
    cooldown:{ label: '쿨다운·정리', group: 'close' },
    other:   { label: '기타', group: 'other' }
  };

  /* ---------- 프로그램 방향성(목표) ---------- */
  const GOALS = {
    newskill:  { label: '새 기술 도입', desc: '새 영법·동작을 처음 가르친다. 기술 블록 비중이 크고 메인 강도는 낮다.' },
    refine:    { label: '기술 정교화·효율', desc: '배운 기술을 반복·교정하고, 드릴→전체 영법 연결과 스트로크 수로 효율을 본다.' },
    aerobic:   { label: '유산소 기초', desc: 'Z1~Z2 중심으로 오래 편하게 수영하는 능력을 기른다.' },
    threshold: { label: '역치(핵심 세트)', desc: 'Z3 핵심 세트로 지속 속도를 올린다. 주 1회.' },
    speed:     { label: 'VO2·스피드', desc: 'Z4 이상 짧은 고강도와 충분한 휴식. 주 1~2회 이하.' },
    test:      { label: '평가·측정', desc: '4주차 평가 주간. 기록·스트로크 수·통과 기준을 확인하고 부하를 낮춘다.' },
    recovery:  { label: '회복·재미', desc: '강도를 낮추고 영법 다양화·놀이·이벤트로 즐거움을 준다.' },
    safety:    { label: '안전·생존수영', desc: '뜨기·입영·서기 복귀·롤 등 안전 줄기를 집중한다.' },
    senior:    { label: '시니어 건강', desc: '수중 걷기, 균형·근력 블록, 저강도 수영으로 건강을 관리한다.' }
  };

  /* ---------- 연간 계획 (월별 강조 구간) ---------- */
  const MONTHS = {
    1: { theme: '적응·기술 재정립(신규 등록 많음)', zones: [0, 1], extra: '스트림라인, 돌핀킥', measure: '4주차 기준기록' },
    2: { theme: '유산소 기초 I', zones: [1, 2], extra: '턴 기초', measure: '' },
    3: { theme: '유산소 기초 II + 역치 도입', zones: [1, 2, 3], extra: '출발 기초', measure: 'CSS 1차(고급 이상)' },
    4: { theme: '역치 발달', zones: [1, 2, 3], extra: '레이스 페이스 25m', measure: '' },
    5: { theme: 'VO2·페이스', zones: [3, 4], extra: 'USRPT 도입', measure: '' },
    6: { theme: '상반기 정점·테스트', zones: [4, 5, 6], extra: '대회 있으면 2주 테이퍼', measure: 'CSS 2차, 기록' },
    7: { theme: '전환·하계(혼잡·휴가)', zones: [0, 1, 2], extra: '영법 다양화', measure: '' },
    8: { theme: '하계 유지', zones: [1, 2, 6], extra: '스타트·턴 집중', measure: '복귀자 부하 하향' },
    9: { theme: '하반기 기초 재구축', zones: [1, 2, 3], extra: '', measure: 'CSS 3차' },
    10: { theme: '역치·VO2', zones: [3, 4], extra: 'USRPT, 브로큰 스윔', measure: '' },
    11: { theme: '특이적·레이스', zones: [4, 5, 6], extra: '대회 있으면 테이퍼', measure: '기록' },
    12: { theme: '회복·평가·이벤트', zones: [0, 1, 2], extra: '이벤트 세트', measure: '연간 비교' }
  };

  /* ---------- 월간 4주 사이클 ---------- */
  const WEEKS = {
    1: { purpose: '새 주제 도입, 기초 드릴', volume: '기준', hi: '낮음' },
    2: { purpose: '반복·교정, 드릴→전체 연결', volume: '+10% 내외', hi: '중간' },
    3: { purpose: '속도 속 기술 유지, 핵심 세트', volume: '+10% 내외', hi: '가장 높음' },
    4: { purpose: '평가·회복, 진급 체크', volume: '−30~40%', hi: '테스트 1회' },
    5: { purpose: '자유 세트(게임·릴레이·원하는 영법)', volume: '자유', hi: '낮음' }
  };

  /* ---------- 요일 역할 ---------- */
  const DAY_ROLES = {
    '월수금': {
      '월': { role: '새 기술 + Z0~Z1', maxZone: 1, wantZone: null },
      '수': { role: '핵심 세트 Z3(~Z4)', maxZone: 4, wantZone: 3 },
      '금': { role: '스피드·영법 다양화·재미 Z6 + Z1~Z2', maxZone: 6, wantZone: 6 }
    },
    '화목': {
      '화': { role: '새 기술 + Z0~Z2 + 짧은 스피드', maxZone: 6, wantZone: null },
      '목': { role: '복습 5분 + 핵심 세트 Z3~Z4', maxZone: 4, wantZone: 3 }
    },
    '매일': {
      '월': { role: '기술·Z1', maxZone: 1, wantZone: null },
      '화': { role: '역치 Z3', maxZone: 3, wantZone: 3 },
      '수': { role: '회복·드릴·킥 Z0~Z1', maxZone: 1, wantZone: null },
      '목': { role: 'VO2·레이스 Z4~Z5', maxZone: 5, wantZone: 4 },
      '금': { role: '스피드 + 스타트·턴 + Z1~Z2', maxZone: 6, wantZone: 6 }
    }
  };

  /* ---------- 세트 뱅크 20개 (구조화) ---------- */
  // type: swim|drill|kick|pull|test|play  interval/rest: 초
  const SET_BANK = [
    { n: 1, cls: '초급', purpose: '호흡 리듬', text: '사이드 킥 25 × 6 (30초), 6킥마다 호흡', zone: '1', tip: "킥판 없이, 도착 후 '좋았던 1가지' 말하기",
      sets: [{ reps: 6, dist: 25, stroke: '자유형', type: 'kick', zone: 1, rest: 30, desc: '사이드 킥, 6킥마다 호흡' }] },
    { n: 2, cls: '초급', purpose: '자유형 연결', text: '(킥 12.5 + 자유형 12.5) × 8 (30초)', zone: '1~2', tip: '레인 중간에 강사, 반은 킥판 허용',
      sets: [{ reps: 8, dist: 25, stroke: '자유형', type: 'swim', zone: 1, rest: 30, desc: '킥 12.5 + 자유형 12.5', equip: ['킥판'] }] },
    { n: 3, cls: '초급', purpose: '배영 뜨기', text: '배영 킥 25 × 4 + 배영 25 × 4 (30초)', zone: '1', tip: '머리 위 킥판 → 없이',
      sets: [{ reps: 4, dist: 25, stroke: '배영', type: 'kick', zone: 1, rest: 30, desc: '배영 킥(누워 뜨기)' }, { reps: 4, dist: 25, stroke: '배영', type: 'swim', zone: 1, rest: 30, desc: '배영' }] },
    { n: 4, cls: '초급', purpose: '성취 확인', text: '자유형 25 × 4 측정, 스트로크 수 기록', zone: '2', tip: '매달 같은 세트로 비교',
      sets: [{ reps: 4, dist: 25, stroke: '자유형', type: 'test', zone: 2, rest: 45, desc: '측정: 스트로크 수 기록' }] },
    { n: 5, cls: '중급', purpose: '평영 타이밍', text: '(2킥 1풀 25 + 평영 25) × 4 (30초)', zone: '1~2', tip: "'팔 먼저' 구호",
      sets: [{ reps: 4, dist: 25, stroke: '평영', type: 'drill', zone: 1, rest: 15, desc: '2킥 1풀', cue: '팔 먼저, 다리는 나중에' }, { reps: 4, dist: 25, stroke: '평영', type: 'swim', zone: 2, rest: 30, desc: '평영' }] },
    { n: 6, cls: '중급', purpose: '유산소 기초', text: '자유형 50 × 8 @1:30', zone: '2', tip: '홀짝 번갈아 양측 호흡',
      sets: [{ reps: 8, dist: 50, stroke: '자유형', type: 'swim', zone: 2, interval: 90, desc: '홀짝 번갈아 양측 호흡' }] },
    { n: 7, cls: '중급', purpose: '접영 도입', text: '오리발 돌핀킥 25 × 4 + 1팔 접영 25 × 4', zone: '2', tip: '오리발 착용, 50% 강도',
      sets: [{ reps: 4, dist: 25, stroke: '접영', type: 'kick', zone: 2, rest: 30, desc: '오리발 돌핀킥', equip: ['오리발'] }, { reps: 4, dist: 25, stroke: '접영', type: 'drill', zone: 2, rest: 30, desc: '1팔 접영', equip: ['오리발'] }] },
    { n: 8, cls: '중급', purpose: '영법 교대', text: '(자유형 50 + 배영 50) × 4 @2:30', zone: '2', tip: '중간 휴식에 피드백 1개',
      sets: [{ reps: 4, dist: 100, stroke: '혼합', type: 'swim', zone: 2, interval: 150, desc: '자유형 50 + 배영 50' }] },
    { n: 9, cls: '중급', purpose: '효율', text: '자유형 50 × 6, 스트로크 수 −1 도전 (20초)', zone: '2', tip: "외적 큐: '물을 더 멀리 밀어'",
      sets: [{ reps: 6, dist: 50, stroke: '자유형', type: 'swim', zone: 2, rest: 20, desc: '스트로크 수 −1 도전', cue: '물을 더 멀리 밀어' }] },
    { n: 10, cls: '고급', purpose: 'CSS 측정', text: '400 + 200 타임 트라이얼 (충분한 휴식)', zone: '3~4', tip: '분기 1회, CSS 계산 후 기록 카드',
      sets: [{ reps: 1, dist: 400, stroke: '자유형', type: 'test', zone: 4, rest: 300, desc: '400 타임 트라이얼' }, { reps: 1, dist: 200, stroke: '자유형', type: 'test', zone: 4, rest: 120, desc: '200 타임 트라이얼' }] },
    { n: 11, cls: '고급', purpose: '역치', text: '자유형 100 × 6 @CSS+10초 출발', zone: '3', tip: '마지막 2개 SPL 유지 확인',
      sets: [{ reps: 6, dist: 100, stroke: '자유형', type: 'swim', zone: 3, interval: 125, desc: '@CSS+10초 출발, 마지막 2개 SPL 유지' }] },
    { n: 12, cls: '고급', purpose: '4영법', text: 'IM 100 × 4 @2:30', zone: '2~3', tip: '전환 턴 큐 하나씩',
      sets: [{ reps: 4, dist: 100, stroke: '개인혼영', type: 'swim', zone: 2, interval: 150, desc: 'IM, 전환 턴 큐 하나씩' }] },
    { n: 13, cls: '고급', purpose: '피라미드', text: '50-100-150-100-50 (20초)', zone: '2~3', tip: '장거리일수록 페이스 일정',
      sets: [{ reps: 1, dist: 450, stroke: '자유형', type: 'swim', zone: 2, rest: 100, desc: '피라미드 50-100-150-100-50 (각 20초 휴식)' }] },
    { n: 14, cls: '고급', purpose: '스피드', text: '25 × 8 @1:00 (빠르게 12.5 + 편하게 12.5)', zone: '5~6', tip: '짧게, 기술 붕괴 시 중단',
      sets: [{ reps: 8, dist: 25, stroke: '자유형', type: 'swim', zone: 6, interval: 60, desc: '빠르게 12.5 + 편하게 12.5' }] },
    { n: 15, cls: '상급', purpose: '역치 지속', text: '200 × 4 @CSS 페이스 (20초)', zone: '3', tip: '레인 내 5초 간격 출발',
      sets: [{ reps: 4, dist: 200, stroke: '자유형', type: 'swim', zone: 3, rest: 20, desc: '@CSS 페이스' }] },
    { n: 16, cls: '상급', purpose: 'VO2', text: '100 × 5 @2:30, 최대의 90%', zone: '4', tip: '고강도 주 1회만',
      sets: [{ reps: 5, dist: 100, stroke: '자유형', type: 'swim', zone: 4, interval: 150, desc: '최대의 90%' }] },
    { n: 17, cls: '상급', purpose: '디센딩', text: '4 × 100 디센딩 1→4 × 2라운드', zone: '2→4', tip: '첫 번째를 일부러 느리게',
      sets: [{ reps: 8, dist: 100, stroke: '자유형', type: 'swim', zone: 3, rest: 20, desc: '4×100 디센딩 1→4, 2라운드 (Z2→Z4)' }] },
    { n: 18, cls: '연수', purpose: '스타트', text: '스타트 + 15m × 8 (충분한 휴식)', zone: '6', tip: '영상 촬영 허용 시 비교',
      sets: [{ reps: 8, dist: 15, stroke: '자유형', type: 'swim', zone: 6, rest: 90, desc: '스타트 + 15m', dive: true }] },
    { n: 19, cls: '연수', purpose: '턴', text: '턴 위주 25 (벽 앞 10m 빠르게, 턴, 5m 활주) × 10', zone: '5', tip: '턴만 집중 측정(5m in–5m out)',
      sets: [{ reps: 10, dist: 25, stroke: '자유형', type: 'swim', zone: 5, rest: 60, desc: '벽 앞 10m 빠르게 → 턴 → 5m 활주' }] },
    { n: 20, cls: '연수', purpose: '경기 속도(USRPT식)', text: '25 × 12 @0:40, 목표 페이스 실패 시 1회 쉼', zone: '5', tip: '대회 4~6주 전, 근거 약함 표기',
      sets: [{ reps: 12, dist: 25, stroke: '자유형', type: 'swim', zone: 5, interval: 40, desc: 'USRPT식, 실패 시 1회 쉼' }] }
  ];

  /* ---------- 오류 → 원인 → 드릴 → 외적 큐 ---------- */
  const ERRORS = [
    ['자유형', '다리가 가라앉음', '머리 들림, 숨 참음', '스트림라인 킥, 숨 내쉬며 엎드려 뜨기', '바닥의 라인을 봐'],
    ['자유형', '호흡 시 머리 들기', '회전 부족, 숨을 물속에서 안 내쉼', '사이드 킥(6킥 후 호흡), 바블-바블-호흡', '한쪽 눈은 물에 남겨'],
    ['자유형', '팔이 몸 중앙선 넘어 입수', '어깨 유연성, 호흡 시 균형 잡기', '레인 로프 옆 한팔 수영, 넓은 입수 연습', '레일 두 개 위로 손을 올려'],
    ['자유형', '손바닥이 아래로 누르기만(캐치 없음)', '팔꿈치가 먼저 떨어짐', '스컬링(앞), 주먹 쥐고 수영, 6-1-6', '팔뚝으로 물을 잡아'],
    ['자유형', '무릎으로 차는 킥', '엉덩이 사용 부족', '수직 킥, 등 대고 킥, 짧은 오리발 킥', '발등으로 물을 밀어 올려'],
    ['자유형', '팔이 앞에서 너무 오래 멈춤(오버글라이드)', 'TI식 과도한 글라이드', '템포 트레이너, 스트로크 수 늘리기 연습', '앞손은 바로 물을 잡아'],
    ['자유형', '팔 휘두르기·숨 가쁨', '템포만 빠름, 캐치 없음', '캐치업 → 3/4 캐치업, 손가락 끌기', '손이 앞에서 만나게'],
    ['배영', '엉덩이가 앉은 자세', '턱을 당겨 머리 들림', '머리에 킥판·컵 올리고 킥', '귀를 물에 담가'],
    ['배영', '무릎이 수면 위로', '자전거 타기 킥', '수면 아래 킥, 손 머리 위 스트림라인 킥', '수면을 발등으로 끓여'],
    ['배영', '입수가 머리 뒤 중앙', '어깨 회전 부족', '한팔 배영, 3스트로크 사이드 정지', '시계 11시, 1시'],
    ['배영', '평평하게 누움(회전 없음)', '몸통 고정', '6킥 사이드 → 스위치', '어깨를 턱 쪽으로 보여줘'],
    ['평영', '가위차기(비대칭)', '발목 플렉스 부족, 한쪽 무릎 돌림', '벽 잡고 킥, 누워서 평영 킥, 킥판 킥', '발바닥 안쪽으로 물을 차'],
    ['평영', '무릎을 배 아래로 끌어당김', '고관절 과다 굴곡', '엎드려 뒤꿈치 엉덩이 터치', '뒤꿈치를 엉덩이로 가져와'],
    ['평영', '팔이 너무 넓게·뒤로', '팔을 다리처럼 씀', "평영 팔 + 돌핀킥/풀부이, '어깨 앞에서 끝'", '팔은 눈앞에서만'],
    ['평영', '글라이드 없음', '타이밍', '2킥 1풀, 3초 글라이드', '차고, 세 셋'],
    ['평영', '팔과 다리 동시', '타이밍', '당기기-숨-차기-뻗기 구호', '팔 먼저, 다리는 나중에'],
    ['접영', '웨이브 없이 팔로만', '몸통 웨이브 미숙', '물속 바디 돌핀, 오리발 돌핀킥', '가슴으로 물을 눌러'],
    ['접영', '호흡 시 머리 높이 들기', '상체를 세움', '1팔 접영(호흡 옆), 턱 수면 호흡', '턱이 물을 스치게'],
    ['접영', '리커버리에서 팔이 물에 걸림', '푸시 부족, 웨이브 타이밍', '오리발 접영, 3킥 1풀', '허벅지까지 밀고 던져'],
    ['접영', '두 번째 킥 없음', '타이밍', '킥-킥 구호 접영, 오리발', '손 들어갈 때 하나, 나올 때 둘']
  ].map(function (r, i) { return { id: 'err' + (i + 1), stroke: r[0], error: r[1], cause: r[2], drill: r[3], cue: r[4] }; });

  /* ---------- 영법별 외적 큐 모음 ---------- */
  const CUES = [
    ['자유형', '자세', '바닥의 라인을 따라가 / 정수리로 벽을 향해'],
    ['자유형', '캐치', '팔뚝으로 벽을 잡아 / 큰 통을 안아'],
    ['자유형', '풀·푸시', '물을 발 쪽으로 밀어 / 허벅지를 스치고 나와'],
    ['자유형', '호흡', '한쪽 눈은 물에 남겨 / 어깨 위 공기주머니로 숨'],
    ['자유형', '킥', '발등으로 물을 털어 / 수면을 작게 끓여'],
    ['배영', '자세', '천장을 봐 / 머리 위 컵을 쏟지 말고'],
    ['배영', '팔', '11시·1시에 꽂아 / 주머니에서 꺼내듯 올려'],
    ['평영', '팔', '눈앞의 작은 하트 / 물을 가슴 앞으로 모아'],
    ['평영', '킥', '발바닥으로 벽을 밀어 / 뒤꿈치로 엉덩이를 살짝 터치'],
    ['평영', '타이밍', '당기고, 숨, 차고, 쭉~'],
    ['접영', '웨이브', '머리로 물속 터널을 통과해 / 가슴으로 물을 눌러'],
    ['접영', '호흡', '턱이 물을 스치게'],
    ['접영', '킥', '손 들어갈 때 하나, 나올 때 둘'],
    ['스타트', '입수', '한 구멍으로 들어가'],
    ['턴', '접근', '벽까지 속도를 가져가']
  ];

  /* ---------- 자료실 기준 문서 ---------- */
  // ruleIds: 이 기준을 자동으로 검사하는 피드백 규칙
  const ENTRIES = [
    /* 설계 원칙 10 */
    { id: 'p1', cat: '설계 원칙', title: '1. 안전 역량은 영법과 나란히 가르친다', grade: '연구', ruleIds: ['safetyStem'],
      body: '모든 레벨에 뜨기·입영·서기 복귀를 넣고, 거리 기록을 안전의 증거로 보지 않는다. 25m 통과 아동의 94%가 멈춰 뜨지 못했다.',
      source: 'Stallman 외 2017 수중 역량, 네덜란드 Zwem-ABC, 호주 RLSSA, Junge 2010' },
    { id: 'p2', cat: '설계 원칙', title: '2. 앞 수영은 뒤 수영으로 전이되지 않는다', grade: '연구', ruleIds: ['backFloat'],
      body: '배영·누워 뜨기를 초급부터 별도로 가르치고 평가한다. 앞 25m 가능자의 49%가 뒤로 12.5m 불가.', source: 'Junge 2010(Stallman 인용)' },
    { id: 'p3', cat: '설계 원칙', title: '3. 큐는 몸이 아니라 물·벽·결과에 건다(외적 초점)', grade: '연구', ruleIds: ['cueExternal', 'cueMissing'],
      body: '"손을 당겨" 대신 "물을 발끝 쪽으로 밀어". 파지 효과 g=0.58(출판편향 보정 시 약 0.15로 축소, McKay 2024). 효과는 작지만 해롭지 않은 원칙으로 쓴다.',
      source: 'Wulf OPTIMAL, Freudenheim 2010, Chua 2021, McKay 2024' },
    { id: 'p4', cat: '설계 원칙', title: '4. 드릴 1 : 전체 영법 2', grade: '합의', ruleIds: ['drillTransfer'],
      body: '드릴 25m 뒤에는 같은 큐로 전체 영법 25~50m를 붙인다. 드릴 단독의 전이 근거는 없다.', source: 'Naylor & Briggs, CLA, Arellano 2010' },
    { id: 'p5', cat: '설계 원칙', title: '5. 정답 자세 하나로 모두를 교정하지 않는다', grade: '연구', ruleIds: [],
      body: '안전·부상·명백한 비효율만 처방하고, 나머지는 결과(속도·스트로크 수·편안함)로 평가한다.', source: 'Seifert 2007, Komar 2023, Swim Smooth 유형론' },
    { id: 'p6', cat: '설계 원칙', title: '6. 새 영법은 구획 연습, 익숙해지면 혼합 연습', grade: '연구', ruleIds: ['practiceStructure'],
      body: '도입 2~3주는 한 동작 반복, 그 후 영법·속도·템포를 섞는다. 전이 SMD 0.55.', source: 'Czyż 2024 메타분석, Guadagnoli & Lee' },
    { id: 'p7', cat: '설계 원칙', title: '7. 강도는 심박이 아니라 RPE·대화·휴식으로 관리한다', grade: '연구', ruleIds: ['restRatio'],
      body: 'CR10 RPE + 대화 테스트 + 출발간격. 수영 최대심박은 지상보다 약 7~15회/분 낮고, 베타차단제는 심박 상승을 둔화시킨다.',
      source: 'Wallace 2009, Hauber 1997, Olstad 2019' },
    { id: 'p8', cat: '설계 원칙', title: '8. 부피의 대부분은 저강도, 핵심 세트는 주 1~2회', grade: '연구', ruleIds: ['hiShare', 'hiCount', 'dayRole'],
      body: '주당 고강도 2회 이하, 고강도 사이엔 저강도 하루. 경쟁 선수 근거를 성인에 응용.', source: 'Seiler 80/20, González-Ravé 2021, Pla 2019' },
    { id: 'p9', cat: '설계 원칙', title: '9. 부하는 갑자기 올리지 않는다', grade: '연구', ruleIds: ['returnWeek', 'progression'],
      body: '1월 신규, 명절·휴관·휴가 복귀 주는 30~40% 낮춘다(감소폭은 [실무]).', source: 'McKenzie 2023, USMS' },
    { id: 'p10', cat: '설계 원칙', title: '10. 재등록을 가르는 것은 즐거움과 관계다', grade: '연구', ruleIds: [],
      body: '이름 부르기, 고정 짝, 긍정·구체 피드백, 부정 언어 금지.', source: '자기결정이론, 윤민영 외 2024' },

    /* 반별 기준 */
    { id: 'c-vol', cat: '반별 기준', title: '반별 50분 총거리와 고강도 비중', grade: '실무', ruleIds: ['volume', 'hiShare', 'zoneForbidden', 'equipShare'],
      body: '초급 300~600m(고강도 0%) · 중급 600~1,200m(5% 이하) · 고급 1,000~1,600m(약 10%) · 상급 1,200~2,000m(10~20%) · 연수 1,200~2,500m(15~25%) · 시니어 500~1,000m(0%). 과밀 레인은 하단부터 시작한다(탄천: 연수 약 1,200m, 실버연수 약 700m).',
      source: '가이드 [실무], 탄천종합운동장 운영 사례', table: 'profiles' },
    { id: 'c-time', cat: '반별 기준', title: '반별 시간 배분 (분)', grade: '실무', ruleIds: ['timeAlloc'],
      body: '초급 워밍업 8 / 제시+드릴 25~28 / 메인 5~8 / 확인+정리 6 · 중급 8 / 18~20 / 12~15 / 6 · 고급 9 / 14~15 / 16~18 / 6 · 상급 10 / 10~12 / 20~22 / 5 · 연수 10 / 8~10 / 22~25 / 4 · 시니어 10~12 / 10~12 + 균형·근력 10 / 12~15 / 7~8', source: '가이드 50분 프로토콜' },
    { id: 'c-design', cat: '반별 기준', title: '반별 연습 구조·피드백·교수 스타일', grade: '합의', ruleIds: ['practiceStructure', 'cueExternal'],
      body: '초급: 구획 연습·단순화 드릴, 긍정 피드백 자주, 명령형→연습형 · 중급: 영법 2개 이상 혼합, 요약 피드백·짝 관찰 · 고급: 접영 구획→IM 혼합, 외적 큐+결과 목표 · 상급: 무선 혼합·템포 변주, 자기점검 · 연수: 레이스 페이스, 큐 최소화·내적 큐 금지 · 시니어: 혼합 연습·휴식 넓게·균형·근력 블록', source: 'Fitts & Posner, Mosston, Stoate & Wulf 2011' },

    /* 50분 프로토콜 */
    { id: 'proto', cat: '50분 프로토콜', title: '50분 8단 흐름', grade: '합의', ruleIds: ['warmupFirst', 'cooldownLast', 'hasMain', 'timeTotal'],
      body: '0~3분 입수·체크·오늘의 목표 → 3~12분 워밍업(Z0~Z1, 마지막 빌드 2~4개) → 12~15분 제시(큐 1개 + 시범 2회, 설명 30초 이내) → 15~27분 드릴→전체 → 27~30분 묶음 피드백 → 30~45분 메인 세트 → 45~47분 확인(측정·놀이) → 47~50분 쿨다운·정리(이지 100m + 느낀 점 1개 + 다음 예고).',
      source: '교수법 연구 + 훈련과학 통합' },
    { id: 'rules5', cat: '50분 프로토콜', title: '현장 규칙 5가지', grade: '실무', ruleIds: ['newDrills', 'cueMissing', 'splCap'],
      body: '① 한 수업 새 드릴은 최대 2개, 큐는 한 번에 1개. ② 새 기술은 피로 전에, 같은 기술은 수업 안에서 두 번 나눠 배치. ③ 드릴은 같은 것을 3~4주 이어 쓴다. ④ 고강도 세트에는 스트로크 수 상한(25m당 기준 +2). ⑤ 부정적 언어 피드백 금지.',
      source: '캐나다수영 2024, 국내 피드백 연구 2024' },

    /* 강도 */
    { id: 'z-scale', cat: '강도 구간', title: '통합 강도 스케일 Z0~Z6', grade: '합의', ruleIds: ['restRatio', 'zoneForbidden'], table: 'zones',
      body: 'Z0 회복·기술(RPE 1~2) · Z1 기초지구력(2~4, 고정휴식 10~20초) · Z2 템포(4~5) · Z3 역치(5~6, CSS) · Z4 VO2(7~8, 휴식:운동 1:1~1:2) · Z5 젖산·레이스(9~10, 휴식 1:2 이상) · Z6 스피드(완전휴식).',
      source: 'British Swimming, Swimming Canada 2024, Maglischo, Urbanchek' },
    { id: 'z-css', cat: '강도 구간', title: 'CSS 측정법', grade: '연구', ruleIds: [],
      body: '200m와 400m를 전력으로 잰다. CSS = (400 기록 − 200 기록) ÷ 2 (100m당 초). 예: 400m 7:00, 200m 3:20 → 1:50/100m. CSS는 4mmol 젖산 속도와 r=0.91.', source: 'Wakayoshi 1993' },
    { id: 'z-lane', cat: '강도 구간', title: '과밀 레인 운영', grade: '실무', ruleIds: ['laneCrowd'],
      body: '레인에 8명이 5초 간격으로 출발하면 마지막 사람은 35초 늦다. 과밀 레인의 고정휴식 세트는 출발간격 세트로 바꾼다. 빠른 사람은 거리를 늘리고(100→125), 느린 사람은 마지막 25를 생략한다. 거리는 같게, 휴식·도구로 강도 조절.', source: '가이드 [실무]' },

    /* 주기화 */
    { id: 'per-year', cat: '주기화', title: '연간 계획 (월별 메조 주제)', grade: '실무', ruleIds: ['monthTheme'], table: 'months',
      body: '1월 적응·기술 재정립 → 2~3월 유산소 기초 → 4월 역치 → 5월 VO2·페이스 → 6월 상반기 정점 → 7~8월 전환·하계 → 9월 기초 재구축 → 10월 역치·VO2 → 11월 레이스 → 12월 회복·평가. 초급·중급은 강조 구간만 따르고 진도는 레벨 사다리를 따른다.', source: 'González-Ravé 2022 등' },
    { id: 'per-month', cat: '주기화', title: '월간 4주 사이클', grade: '실무', ruleIds: ['weekCycle'],
      body: '1주 새 주제 도입(기준, 고강도 낮음) · 2주 반복·교정(+10%) · 3주 속도 속 기술 유지, 핵심 세트(+10%, 고강도 가장 높음) · 4주 평가·회복(−30~40%, 테스트 1회) · 5주차 자유 세트. 3:1 비율은 검증한 1차 연구가 없는 현장 관행이다.', source: '주기화 문헌의 코칭 관행' },
    { id: 'per-day', cat: '주기화', title: '요일 배정', grade: '실무', ruleIds: ['dayRole'],
      body: '월수금: 월 새 기술 + Z0~Z1 / 수 핵심 세트 Z3(~Z4) / 금 스피드·다양화·재미 · 화목: 화 새 기술 + Z0~Z2 + 짧은 스피드 / 목 복습 5분 + 핵심 세트 Z3~Z4 · 매일: 월 기술·Z1 / 화 역치 / 수 회복·드릴 / 목 VO2·레이스 / 금 스피드+스타트·턴. 화목반은 진도 속도를 월수금의 약 70%로.', source: 'Seiler 80/20 응용' },
    { id: 'per-var', cat: '주기화', title: '세트 변형 규칙', grade: '실무', ruleIds: ['progression', 'hiCount'],
      body: '같은 세트를 4주 반복하면 진전이 보인다. 매주 하나의 변수(간격·도구·영법)만 바꾼다. 수준 차가 크면 간격 같게, 도구 허용이 운영이 쉽다. 고강도(Z4 이상)는 한 수업에 하나, 주 1~2회.', source: '가이드 세션 뱅크' },

    /* 레벨 */
    { id: 'lv', cat: '레벨 사다리', title: '레벨 사다리 L0~L9', grade: '실무', ruleIds: ['strokeLevel'],
      body: 'L0 물 적응 · L1 뜨기·글라이드 · L2 킥·초기 추진 (초급) · L3 자유형 25m · L4 배영 25m·입영 1분 · L5 평영 25m·3영법 100m (중급) · L6 접영·오픈턴 (고급) · L7 IM 100m·자유형 200m·플립턴 (상급) · L8 400m 연속 · L9 800~1,500m·IM 200 (연수).',
      source: 'Swim England, 미국 적십자, Zwem-ABC, RLSSA, Stallman, 국내 센터 승급 기준' },
    { id: 'lv-s', cat: '레벨 사다리', title: '시니어 트랙 S1~S4', grade: '실무', ruleIds: ['strokeLevel', 'seniorBalance'],
      body: 'S1 안전 입·퇴수, 누워 뜨기 1분, 수중 걷기 10분 · S2 기초배영 또는 고개 든 평영 25m, 10분 저강도 · S3 영법 2개 50m, 연속 15분 · S4 영법 2개 100m, 연속 20분. 어깨 가동성이 낮으면 접영·플립턴 제외.', source: 'Swim England 성인 프레임워크, Fujimoto 2001' },

    /* 교수법 */
    { id: 't-cue', cat: '교수법', title: '외적 큐 작성 규칙', grade: '연구', ruleIds: ['cueExternal', 'cueMissing'],
      body: '① 신체 부위 대신 물·벽·레인·도구를 주어로 쓴다. ② 한 번에 하나, 5단어 안팎. ③ 약간 먼 외적 초점("벽 쪽으로")이 가까운 것("손바닥으로")보다 낫다. ④ 비유 큐도 외적 초점의 한 형태. 설명은 몸으로, 수행 큐는 외적으로.', source: 'Wulf, 이론 총람' },
    { id: 't-fb', cat: '교수법', title: '피드백 4단 공식', grade: '합의', ruleIds: [],
      body: '관찰(1랩 끝까지 보기) → 칭찬 1개(구체적) → 교정 1개(외적 큐) → 바로 다시 해보기. 피드백 빈도 자체는 결정적이지 않다(McKay 2022). "관찰 후 1개, 구체적·외적·긍정".', source: 'McKay 2022, 국내 피드백 연구 2024' },
    { id: 't-group', cat: '교수법', title: '대집단(한 레인 10~20명) 운영 기법', grade: '실무', ruleIds: ['laneCrowd'],
      body: '웨이브 출발(5초 간격, 오른쪽 통행) · 반 레인 분할(앞 12.5 드릴, 뒤 12.5 연결) · 강사 위치 순환 · 속도별 순서 · 짝 관찰 · 스테이션 · 시각 신호 · 첫 2주 안에 이름 외우기 · 레인 끝 방수 기록 카드.', source: '가이드 현장 도구' },
    { id: 't-fear', cat: '교수법', title: '물 공포 성인 프로토콜 (L0)', grade: '실무', ruleIds: ['specials'],
      body: '인정·통제권 주기 → 얕은 곳·벽 가까이 → 호흡부터(입→코·입→얼굴→머리) → 서기 복귀를 먼저 → 보조→도구→독립 → 눈 뜨기 → 성공으로 끝내기. 물 공포자에게 스노클 사용 금지.', source: 'Swim England 성인, Langendorfer (RCT 근거 거의 없음)' },

    /* 도구 */
    { id: 'eq', cat: '도구', title: '도구 사용 원칙 5가지', grade: '실무', ruleIds: ['equipShare', 'paddles', 'specials'],
      body: '① 도구 25m 후 반드시 맨몸 25m로 같은 큐 확인. ② 한 수업 도구 거리는 전체의 1/3 이하. ③ 패들은 주 2회 이하, 통증 시 즉시 중단(어깨 통증자 금지, 고급 이상, 세트 200~400m 이하). ④ 도구를 쓰면 출발 간격 5~10초 늘림. ⑤ "쓸 사람은 써도 된다" 식 선택권.', source: '가이드 도구 가이드, De Matos 2023' },
    { id: 'eq-list', cat: '도구', title: '도구별 목적·주의', grade: '연구', ruleIds: ['paddles'],
      body: '킥판: 다리 고립(머리 들린 자세 주의) · 풀부이: 팔 고립, 세트의 25% 이하 · 오리발: 속도 체험·접영 웨이브(무릎·고관절 부담, 의존 주의) · 숏핀: 중급~, 시니어는 짧게 · 패들: 고급 이상, 어깨 통증자 금지 · 핑거 패들: 시니어 가능 · 스노클: 물 공포자 금지 · 누들: L0~L1·시니어, 빨리 줄인다.', source: '가이드 도구 표' },

    /* 안전 */
    { id: 's-dive', cat: '안전', title: '다이빙 스타트 수심 기준', grade: '연구', ruleIds: ['dive'],
      body: '수심 1.35m 미만에서 다이빙 스타트 금지(World Aquatics: 벽에서 1~6m 구간 1.35m 이상). 첫 지도는 1.83m 이상(USA Swimming 규칙 103.2.2), 숙달 후 연습 스타트는 1.22m 이상. 센터 규정을 먼저 확인하고, 허용되지 않으면 물속 출발·앉은 입수까지만.', source: 'World Aquatics, USA Swimming 103.2.2, Swim England' },
    { id: 's-hypoxic', cat: '안전', title: '저산소 실신 예방', grade: '연구', ruleIds: ['breathHold'],
      body: '입수 전 과호흡 금지(심호흡 1회만), 정지 숨참기 훈련 금지, 잠영 경쟁 금지, 잠영은 1회 25야드 이하·수업 초반·회복 2분 이상. 시니어는 숨참기·잠영·과호흡·전력 질주 금지.', source: 'USA Swimming 2018 권고' },
    { id: 's-stop', cat: '안전', title: '시니어·질환자 즉시 중단 기준', grade: '연구', ruleIds: ['specials'],
      body: '가슴 압박·통증, 팔·등·턱 통증, 식은땀, 메스꺼움, 불규칙 맥박, 어지럼 → 즉시 퇴수·119·AED · 설명 안 되는 숨참 → 중단 · 저혈당 증상 → 당 15~30g · 수업 전 혈압 200/115 초과 → 입수 금지 · 오한·청색 입술 → 퇴수·보온. 베타차단제 복용자는 "약간 힘든"까지만, 혈관확장제 복용자는 정리운동을 천천히.', source: 'AHA, ADA 2016, ACSM' },
    { id: 's-law', cat: '안전', title: '법규와 기관 기준', grade: '연구', ruleIds: [],
      body: '수상안전요원 2명 이상(교습 전용·자격자 있으면 1명), 강습 중인 강사는 안전요원 인원으로 세지 않음, 수심 0.9~2.7m·벽면 수심 표시. 강사 대 수강생 비율 참고: Swim England 성인 초보 1:12.', source: '체육시설법 시행규칙 별표4·6, 법제처 19-0447' },
    { id: 's-senior', cat: '안전', title: '시니어반 구성과 금지 사항', grade: '연구', ruleIds: ['seniorBalance', 'breathHold', 'zoneForbidden'],
      body: '입수 전 체크 3분 → 수중 걷기·관절 워밍업 8~10분 → 균형·근력 블록 10분 → 수영 15~18분 → 정리 7~8분. WHO 2020: 65세 이상 주 3일 이상 균형·근력 복합 활동. 금지: 숨참기 경쟁, 잠영, 과호흡, 전력 질주.', source: 'WHO 2020, Kim 2020(RCT 11편)' },
    { id: 's-q', cat: '안전', title: '시니어 건강 질문지 10문항', grade: '실무', ruleIds: ['specials'],
      body: '심장 질환·운동 제한 / 운동 중 가슴 통증 / 어지럼·실신 / 고혈압약(RPE 5 이하) / 당뇨약·식사 여부 / 6개월 내 수술·입원 / 어깨·무릎·허리 통증(평영 킥 생략, 패들 금지) / 천식(흡입기) / 간질·발작(1:1 관찰) / 오늘 컨디션. 의료 판단을 대신하지 않는다.', source: 'ACSM 사전 참가 선별, WHO 2020' }
  ];

  global.SWIM_LIB = {
    version: '2026-12-13',
    CLASS_PROFILES: CLASS_PROFILES, ZONES: ZONES, STAGES: STAGES, GOALS: GOALS,
    MONTHS: MONTHS, WEEKS: WEEKS, DAY_ROLES: DAY_ROLES, SET_BANK: SET_BANK,
    ERRORS: ERRORS, CUES: CUES, ENTRIES: ENTRIES,
    STROKES: ['자유형', '배영', '평영', '접영', '개인혼영', '혼합', '킥', '걷기', '기타'],
    TYPES: { swim: '수영', drill: '드릴', kick: '킥', pull: '풀', test: '측정', play: '놀이', walk: '걷기·체조', float: '뜨기·안전' },
    EQUIP: ['킥판', '풀부이', '오리발', '숏핀', '패들', '핑거 패들', '스노클', '누들']
  };
})(window);
