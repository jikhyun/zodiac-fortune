/**
 * 원국 분석 — 오행 성분표, 일간, 신강/신약 간이 판정, 용신, 십신, 지지 관계
 * 규칙 출처: docs/fortune-system.md 3절 (v0.2). 모두 순수 함수.
 */
import { STEM_EL, BRANCH_EL, BRANCH_MAIN_STEM, BRANCH_HIDDEN, ELEMENTS, STEMS, BRANCHES, charOfBranch, CHARS, EL_KO } from './constants.js';

/** 강약 컷 (v0.2, 고정 표본으로 확인한 값은 README 참고) */
export const STRENGTH_STRONG = 0.48;
export const STRENGTH_WEAK = 0.33;

const mod = (a, n) => ((a % n) + n) % n;
const elIdx = el => ELEMENTS.indexOf(el); // 목0 화1 토2 금3 수4 (상생 순서)

/** a가 b를 생(生)하면 true (목→화→토→금→수→목) */
export const generates = (a, b) => mod(elIdx(a) + 1, 5) === elIdx(b);
/** a가 b를 극(剋)하면 true (목→토→수→화→금→목) */
export const controls = (a, b) => mod(elIdx(a) + 2, 5) === elIdx(b);

/**
 * 십신: 일간(dayStemIndex) 기준으로 다른 천간(stemIndex)의 십신
 * 같은 음양이면 비견·식신·편재·편관·편인, 다르면 겁재·상관·정재·정관·정인
 */
export function tenGod(dayStemIndex, stemIndex) {
  const me = STEM_EL[dayStemIndex], ot = STEM_EL[stemIndex];
  const same = dayStemIndex % 2 === stemIndex % 2;
  if (me === ot) return same ? '비견' : '겁재';
  if (generates(me, ot)) return same ? '식신' : '상관';
  if (controls(me, ot)) return same ? '편재' : '정재';
  if (controls(ot, me)) return same ? '편관' : '정관';
  return same ? '편인' : '정인'; // ot가 me를 생함
}
/** 지지의 십신 (지지 본기 천간 기준) */
export const tenGodOfBranch = (dayStemIndex, branchIndex) => tenGod(dayStemIndex, BRANCH_MAIN_STEM[branchIndex]);

/** 십신 → 그룹 */
export const TEN_GOD_GROUP = { 비견: '비겁', 겁재: '비겁', 식신: '식상', 상관: '식상', 편재: '재성', 정재: '재성', 편관: '관성', 정관: '관성', 편인: '인성', 정인: '인성' };
/** 일간 오행 기준, 그룹 → 오행 */
export function elementOfGroup(dayEl, group) {
  const i = elIdx(dayEl);
  return ELEMENTS[{ 비겁: i, 식상: mod(i + 1, 5), 재성: mod(i + 2, 5), 관성: mod(i + 3, 5), 인성: mod(i + 4, 5) }[group]];
}

/* ---------- 지지 관계 ---------- */
const pairKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const HAP = new Set([[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]].map(([a, b]) => pairKey(a, b)));
const PA = new Set([[0, 9], [1, 4], [2, 11], [3, 6], [5, 8], [7, 10]].map(([a, b]) => pairKey(a, b)));
const HAE = new Set([[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]].map(([a, b]) => pairKey(a, b)));
// 형: 寅巳申 삼형, 丑戌未 삼형, 子卯 상형, 辰午酉亥 자형
const HYUNG = new Set([[2, 5], [5, 8], [2, 8], [1, 10], [10, 7], [1, 7], [0, 3]].map(([a, b]) => pairKey(a, b)));
const SELF_HYUNG = new Set([4, 6, 9, 11]);
/** 삼합 그룹: 申子辰(수) 寅午戌(화) 巳酉丑(금) 亥卯未(목) */
const SAMHAP = [[8, 0, 4], [2, 6, 10], [5, 9, 1], [11, 3, 7]];

/**
 * 두 지지의 관계 목록
 * @returns {string[]} '육합' | '삼합' | '충' | '형' | '파' | '해' 중 해당하는 것들 (없으면 [])
 */
export function branchRelations(a, b) {
  const out = [];
  const k = pairKey(a, b);
  if (a !== b && HAP.has(k)) out.push('육합');
  if (a !== b && SAMHAP.some(g => g.includes(a) && g.includes(b))) out.push('삼합');
  if (mod(a - b, 12) === 6) out.push('충');
  if ((a !== b && HYUNG.has(k)) || (a === b && SELF_HYUNG.has(a))) out.push('형');
  if (a !== b && PA.has(k)) out.push('파');
  if (a !== b && HAE.has(k)) out.push('해');
  return out;
}

/* ---------- 원국 분석 ---------- */
/**
 * @param {object} saju computeSaju() 결과
 * @returns 분석 객체 (아래 return 참고)
 */
export function analyzeChart(saju) {
  const P = saju.pillars;
  const list = [P.hour, P.day, P.month, P.year].filter(Boolean);
  const elements = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const p of list) { elements[p.stemEl]++; elements[p.branchEl]++; }
  const total = list.length * 2;
  const percent = Object.fromEntries(ELEMENTS.map(e => [e, Math.round(elements[e] / total * 1000) / 10]));

  const dm = P.day.stemIndex;
  const dayEl = STEM_EL[dm];

  // 신강/신약 (v0.2): 일간을 돕는(비겁·인성) 기운의 가중 비율. 월지 3, 일지 1.5, 나머지 1 (일간 제외).
  // 지지는 지장간 비율(BRANCH_HIDDEN)로 나눠 센다. G = 같은 가중으로 센 오행별 세력.
  const G = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const [key, p] of Object.entries(P)) {
    if (!p) continue;
    if (key !== 'day') G[p.stemEl] += 1;
    const w = key === 'month' ? 3 : key === 'day' ? 1.5 : 1;
    for (const [si, r] of BRANCH_HIDDEN[p.branchIndex]) G[STEM_EL[si]] += w * r;
  }
  const all = ELEMENTS.reduce((a, e) => a + G[e], 0);
  const grp = g => G[elementOfGroup(dayEl, g)];
  const support = grp('비겁') + grp('인성');
  const ratio = all ? support / all : 0;
  const strength = ratio >= STRENGTH_STRONG ? '신강' : ratio <= STRENGTH_WEAK ? '신약' : '중화';

  // 용신 (v0.2 간이 억부, docs/fortune-system.md 3절)
  let yGroup;
  if (strength === '신강') {
    if (grp('인성') > grp('비겁')) yGroup = '재성';          // 인성 과다 → 재극인
    else if (grp('관성') > 0) yGroup = '관성';               // 비겁 과다 → 관으로 제어
    else yGroup = '식상';                                    // 관이 없으면 식상으로 설기
  } else if (strength === '신약') {
    const s = grp('식상'), j = grp('재성'), k = grp('관성');
    yGroup = j > s && j > k ? '비겁' : '인성';               // 재다신약 → 비겁 / 그 밖(동률 포함) → 인성
  } else {
    yGroup = ['인성', '비겁', '식상', '재성', '관성'].reduce((b, g) => (grp(g) < grp(b) - 1e-9 ? g : b), '인성');
  }
  const yongsin = elementOfGroup(dayEl, yGroup);
  const heesin = ELEMENTS.find(e => generates(e, yongsin));  // 용신을 생하는 오행
  const gisin = ELEMENTS.find(e => controls(e, yongsin));    // 용신을 극하는 오행
  const power = Object.fromEntries(ELEMENTS.map(e => [e, Math.round(G[e] * 100) / 100]));

  const order = [...ELEMENTS].sort((a, b) => elements[b] - elements[a] || elIdx(a) - elIdx(b));
  const tenGods = {};
  for (const [key, p] of Object.entries(P)) {
    if (!p) continue;
    tenGods[key] = { stem: key === 'day' ? '일간' : tenGod(dm, p.stemIndex), branch: tenGodOfBranch(dm, p.branchIndex) };
  }
  const guardianId = charOfBranch(P.day.branchIndex);
  const zodiacId = charOfBranch(P.year.branchIndex);
  return {
    dayMaster: { stem: STEMS[dm], stemIndex: dm, element: dayEl, yang: dm % 2 === 0 },
    elements, total, percent,
    strongest: order[0], weakest: order[order.length - 1],
    strength, supportRatio: Math.round(ratio * 100) / 100, power,
    yongsin, yongsinKo: EL_KO[yongsin], yongsinGroup: yGroup, heesin, gisin,
    tenGods,
    dayBranch: P.day.branchIndex, monthBranch: P.month.branchIndex, yearBranch: P.year.branchIndex,
    guardianId, guardian: CHARS[guardianId].name,
    zodiacId, zodiac: CHARS[zodiacId].name,
    dayPillar: P.day.ganzhi,
  };
}

export { BRANCHES, BRANCH_EL };
