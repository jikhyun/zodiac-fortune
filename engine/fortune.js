/**
 * 운세 생성 — 결정적 계산(점수·해석 키) + 템플릿 문구
 * 규칙: docs/fortune-system.md 4~7절. 같은 입력이면 항상 같은 결과.
 *
 * 출력 모양은 design/mockup/app.js 의 TODAY / TALK / WEEK / PROFILE 과 같다(필드 추가만 있음).
 */
import { computeSaju, dayPillarOfDate, pillarFromIndex } from './manseryeok.js';
import { analyzeChart, tenGod, tenGodOfBranch, branchRelations, generates, controls, TEN_GOD_GROUP } from './analysis.js';
import {
  CHARS, CHAR_IDS, charOfBranch, STEM_EL, BRANCH_EL, SIJIN_RANGE, EL_KO, EL_HANJA, EL_NATURE,
  LUCKY_COLOR_BY_EL, LUCKY_COLORS, WEEKDAY_KO, WEEKDAY_EN, BRANCHES, ELEMENTS, STEMS_KO,
} from './constants.js';
import { FALLBACK_COPY } from './copy-fallback.js';

export { LUCKY_COLORS, CHARS };

/* ---------------- 공통 유틸 ---------------- */
/** FNV-1a 32bit */
export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
const pick = (arr, seed) => (arr && arr.length ? arr[hash32(seed) % arr.length] : undefined);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
const fmtDate = ms => new Date(ms).toISOString().slice(0, 10);
const addDays = (s, n) => { const { y, m, d } = parseDate(s); return fmtDate(Date.UTC(y, m - 1, d + n)); };
const weekday = s => { const { y, m, d } = parseDate(s); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };

/** 받침 유무로 조사 고르기: josa('정재','이야/야') → '정재야' */
export function josa(word, pair) {
  const [withB, withoutB] = pair.split('/');
  const ch = String(word).trim().slice(-1).charCodeAt(0);
  const has = ch >= 0xac00 && ch <= 0xd7a3 ? (ch - 0xac00) % 28 !== 0 : false;
  return word + (has ? withB : withoutB);
}

/** 캐릭터별 짧은 부르는 말 (바이블 말버릇 앞부분) */
export const CALL = { rat: '찍!', ox: '음메~', tiger: '어흥!', rabbit: '깡총,', dragon: '용용~', snake: '스으…', horse: '다그닥!', sheep: '메에…', monkey: '끽끽!', rooster: '꼬꼬!', dog: '멍!', pig: '꿀꿀~' };

/* ---------------- 카테고리 ---------------- */
export const FIXED_CATEGORIES = ['overall', 'love', 'money', 'work', 'relation'];
export const FUN_CATEGORIES = ['lucky_menu', 'lucky_color', 'game', 'contact_timing', 'study', 'shopping_alert', 'travel_direction', 'recharge', 'pet_family', 'dream', 'fandom', 'speech'];
export const ALL_CATEGORIES = [...FIXED_CATEGORIES, ...FUN_CATEGORIES];

/**
 * 십신 → 분야 가중치 W (docs/fortune-system.md 4-1, v0.2). 행 센터링 전 값.
 * 순서: 비견 겁재 식신 상관 편재 정재 편관 정관 편인 정인
 */
const TG_ORDER = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
export const W = {
  overall:          [0.2, -0.3, 0.6, 0.1, 0.4, 0.5, -0.4, 0.5, 0.0, 0.6],
  love:             [-0.1, -0.4, 0.5, 0.3, 0.6, 0.6, 0.4, 0.6, -0.3, 0.2],
  money:            [-0.2, -0.6, 0.5, 0.2, 0.7, 0.8, -0.3, 0.2, -0.4, 0.0],
  work:             [0.2, -0.2, 0.3, -0.3, 0.2, 0.4, 0.4, 0.8, 0.3, 0.6],
  relation:         [0.8, 0.0, 0.5, -0.4, 0.4, 0.1, -0.4, 0.2, -0.3, 0.5],
  lucky_menu:       [0.3, 0.2, 1.0, 0.6, 0.5, 0.3, -0.2, 0.1, -0.2, 0.4],
  lucky_color:      [0.3, 0.1, 0.5, 0.6, 0.6, 0.3, 0.0, 0.4, 0.2, 0.3],
  game:             [0.6, 0.8, 0.2, 0.4, 0.4, -0.1, 0.6, 0.0, 0.2, -0.2],
  contact_timing:   [0.0, -0.4, 0.6, 0.5, 0.4, 0.4, 0.2, 0.4, -0.4, 0.3],
  study:            [0.0, -0.4, 0.3, 0.2, -0.5, -0.2, 0.2, 0.5, 0.8, 1.0],
  shopping_alert:   [-0.3, -0.7, 0.2, -0.2, -0.6, 0.6, 0.1, 0.4, 0.1, 0.4],
  travel_direction: [0.3, 0.2, 0.4, 0.4, 0.8, 0.0, 0.2, 0.0, 0.3, 0.1],
  recharge:         [0.2, -0.3, 0.8, -0.2, -0.1, 0.2, -0.4, 0.0, 0.5, 0.9],
  pet_family:       [0.6, 0.1, 0.5, -0.3, 0.2, 0.3, -0.3, 0.2, 0.0, 0.8],
  dream:            [0.2, 0.1, 0.3, 0.4, 0.3, 0.0, 0.3, 0.2, 1.0, 0.5],
  fandom:           [0.3, -0.3, 0.8, 0.9, 0.5, -0.1, 0.0, 0.0, 0.3, 0.2],
  speech:           [0.1, -0.3, 0.2, -0.7, 0.0, 0.2, -0.2, 0.6, 0.0, 0.4],
};
/** 행 센터링: 각 행에서 행 평균을 빼서 분야끼리 평균 별이 같아지게 한다 */
export const W_CENTERING = true;
const W_EFF = Object.fromEntries(Object.entries(W).map(([k, row]) => {
  const mean = W_CENTERING ? row.reduce((x, y) => x + y, 0) / row.length : 0;
  return [k, row.map(v => Math.round((v - mean) * 1000) / 1000)];
}));
const weightOf = (cat, tg) => W_EFF[cat][TG_ORDER.indexOf(tg)];

/** 지지 관계 가중치 (4-2). 충은 기본 −이지만 이동·승부 분야에서는 "변화·이동"으로 + */
export const REL_W = { 육합: 0.5, 삼합: 0.3, 충: -0.5, 형: -0.2, 파: -0.1, 해: -0.15 };
export const REL_W_SAMHAP_WEAK = 0.15;  // 왕지(子午卯酉)가 없는 반합: 申辰 寅戌 巳丑 亥未
export const REL_W_SELF_HYUNG = -0.1;   // 자형 辰辰 午午 酉酉 亥亥
export const REL_NEG_CAP = -0.5;        // 지지 한 쌍의 음수 합 하한 (합 해소 뒤)
export const CHUNG_POSITIVE_W = 0.4;
const CHUNG_POSITIVE = new Set(['travel_direction', 'game']);
const WANGJI = new Set([0, 3, 6, 9]);

/** 육합이 있으면 같은 쌍의 형·파·해는 합으로 풀린 것으로 보고 점수에서 뺀다 (巳申, 寅亥) */
export const effectiveRelations = rels => (rels.includes('육합') ? rels.filter(r => !['형', '파', '해'].includes(r)) : rels);

/** 지지 한 쌍(a = 일진 지지, b = 내 지지)의 분야별 관계 점수 */
function pairScore(cat, a, b) {
  let pos = 0, neg = 0;
  for (const rel of effectiveRelations(branchRelations(a, b))) {
    let w;
    if (rel === '충' && CHUNG_POSITIVE.has(cat)) w = CHUNG_POSITIVE_W;
    else if (rel === '삼합') w = WANGJI.has(a) || WANGJI.has(b) ? REL_W.삼합 : REL_W_SAMHAP_WEAK;
    else if (rel === '형' && a === b) w = REL_W_SELF_HYUNG;
    else w = REL_W[rel];
    if (w >= 0) pos += w; else neg += w;
  }
  return pos + Math.max(REL_NEG_CAP, neg);
}

/** 용신항 (4-3): 천간 오행 용신 +0.4 / 희신 +0.2 / 기신 −0.2, 지지(본기) +0.2 / +0.1 / −0.1 */
export const YONG_STEM = 0.4, YONG_BRANCH = 0.2;
export const HEE_STEM = 0.2, HEE_BRANCH = 0.1;
export const GI_STEM = -0.2, GI_BRANCH = -0.1;

/** 연애 보너스 (4-1): 천간합(일간), 도화(일지 기준) */
export const STEM_HAP_LOVE_BONUS = 0.3;
const STEM_HAP_CATS = new Set(['love', 'contact_timing']);
export const DOHWA_BONUS = 0.3;
const DOHWA_CATS = new Set(['love', 'contact_timing', 'fandom']);
/** 일지 → 도화 지지: 申子辰→酉, 寅午戌→卯, 巳酉丑→午, 亥卯未→子 */
const DOHWA_OF = [9, 6, 3, 0, 9, 6, 3, 0, 9, 6, 3, 0];

/**
 * raw → 별 (4-4). z = raw − SCORE_CENTER[분야], STAR_CUTS 로 1~5★.
 * SCORE_CENTER·STAR_CUTS 는 고정 표본(1950~2010 출생 500명 × 2026년 365일, 시드 20261127)으로
 * 보정한 상수다. 런타임 계산 금지(결정성). W·관계·용신 수치를 바꾸면 다시 보정한다.
 */
export const SCORE_CENTER = {
  overall:          3.17,
  love:             3.19,
  money:            3.12,
  work:             3.15,
  relation:         3.14,
  lucky_menu:       3.10,
  lucky_color:      3.16,
  game:             3.27,
  contact_timing:   3.23,
  study:            3.12,
  shopping_alert:   3.15,
  travel_direction: 3.22,
  recharge:         3.11,
  pet_family:       3.14,
  dream:            3.11,
  fandom:           3.16,
  speech:           3.16,
};
/** 분야별 z 컷 [1|2, 2|3, 3|4, 4|5]: 표본 누적 1.5% / 13% / 48% / 85% 지점 */
export const STAR_CUTS = {
  overall:          [-1.187, -0.662, -0.037, 0.513],
  love:             [-1.262, -0.687, -0.012, 0.587],
  money:            [-1.267, -0.692, -0.018, 0.633],
  work:             [-1.142, -0.618, -0.017, 0.507],
  relation:         [-1.187, -0.663, -0.038, 0.587],
  lucky_menu:       [-1.063, -0.512, -0.012, 0.562],
  lucky_color:      [-0.893, -0.493, -0.043, 0.382],
  game:             [-1.092, -0.592, -0.042, 0.458],
  contact_timing:   [-1.267, -0.693, -0.042, 0.507],
  study:            [-1.292, -0.742, -0.043, 0.707],
  shopping_alert:   [-1.337, -0.738, -0.038, 0.613],
  travel_direction: [-0.863, -0.462, -0.013, 0.462],
  recharge:         [-1.137, -0.663, -0.038, 0.688],
  pet_family:       [-1.092, -0.618, -0.042, 0.533],
  dream:            [-0.892, -0.493, -0.042, 0.507],
  fandom:           [-1.088, -0.612, -0.038, 0.563],
  speech:           [-1.243, -0.643, -0.018, 0.507],
};
export const OVERALL_MIN_STAR = 2;
export const DAILY_HIDDEN_LUCK = true;
export const toStars = (cat, r) => {
  const z = r - SCORE_CENTER[cat];
  let s = 1;
  for (const c of STAR_CUTS[cat]) if (z >= c) s++;
  return cat === 'overall' ? Math.max(OVERALL_MIN_STAR, s) : s;
};

/** 점수 → 문구 밴드 */
const band = s => (s <= 2 ? 'low' : s === 3 ? 'mid' : 'high');

/** 나쁜 점수일 때 '조심할 것' 키워드 */
const CAUTION_WORD = {
  overall: '서두르기', love: '재촉 톡', money: '충동구매', work: '미루기', relation: '말실수',
  lucky_menu: '과식', lucky_color: '과한 꾸밈', game: '무리한 연승 욕심', contact_timing: '답장 재촉',
  study: '멀티태스킹', shopping_alert: '충동구매', travel_direction: '빠듯한 일정', recharge: '밤샘',
  pet_family: '잔소리', dream: '큰 결정 서두르기', fandom: '과한 굿즈 지출', speech: '말실수',
};

/** 오행 → 행운 메뉴 후보 / 방향 */
export const MENU_BY_EL = {
  wood: ['비빔밥', '쌈밥', '샐러드', '나물 비빔국수', '시금치 김밥'],
  fire: ['떡볶이', '김치찌개', '제육볶음', '닭갈비', '토마토 파스타'],
  earth: ['된장찌개', '카레라이스', '군고구마', '호박죽', '달걀말이'],
  metal: ['칼국수', '순두부찌개', '설렁탕', '감자전', '닭백숙'],
  water: ['짜장면', '김밥', '해물칼국수', '미역국', '검은콩국수'],
};
export const DIRECTION_BY_EL = { wood: '동쪽', fire: '남쪽', earth: '가운데 쪽', metal: '서쪽', water: '북쪽' };

/* ---------------- 문구 ---------------- */
let cachedCopy = null;
/** copy.json 을 읽어 내장 문구와 합친다. 실패하면 내장 문구만. (브라우저: fetch, Node: fs) */
export async function loadCopy(urlOrPath) {
  try {
    let data;
    const isNode = typeof process !== 'undefined' && !!process.versions?.node;
    if (isNode && !(typeof urlOrPath === 'string' && /^https?:/.test(urlOrPath))) {
      const { readFile } = await import('node:fs/promises');
      data = JSON.parse(await readFile(urlOrPath ?? new URL('../data/copy.json', import.meta.url), 'utf8'));
    } else {
      const res = await fetch(urlOrPath ?? new URL('../data/copy.json', import.meta.url));
      if (!res.ok) throw new Error(String(res.status));
      data = await res.json();
    }
    cachedCopy = mergeCopy(data);
  } catch {
    cachedCopy = FALLBACK_COPY;
  }
  return cachedCopy;
}
/** 불러온 문구에 빠진 부분은 내장 문구로 채운다 */
export function mergeCopy(data) {
  if (!data || typeof data !== 'object') return FALLBACK_COPY;
  const out = { version: data.version ?? 1, categories: {}, tenGodFlavor: {}, hostGreeting: {}, weekly: {} };
  for (const k of ALL_CATEGORIES) {
    const a = data.categories?.[k] ?? {}, f = FALLBACK_COPY.categories[k];
    const scoreMap = (x, y) => Object.fromEntries([1, 2, 3, 4, 5].map(s => [s, x?.[s]?.length ? x[s] : y[s]]));
    out.categories[k] = {
      label: a.label ?? f.label, character: a.character ?? f.character,
      summary: scoreMap(a.summary, f.summary), lines: scoreMap(a.lines, f.lines),
      missions: Object.fromEntries(['low', 'mid', 'high'].map(b => [b, a.missions?.[b]?.length ? a.missions[b] : f.missions[b]])),
    };
  }
  for (const tg of TG_ORDER) out.tenGodFlavor[tg] = { ...FALLBACK_COPY.tenGodFlavor[tg], ...(data.tenGodFlavor?.[tg] ?? {}) };
  for (const id of CHAR_IDS) out.hostGreeting[id] = data.hostGreeting?.[id]?.length ? data.hostGreeting[id] : FALLBACK_COPY.hostGreeting[id];
  for (const b of ['best', 'caution']) out.weekly[b] = data.weekly?.[b]?.length ? data.weekly[b] : FALLBACK_COPY.weekly[b];
  return out;
}
const copyOf = opt => opt?.copy ?? cachedCopy ?? FALLBACK_COPY;

/** {placeholder} 채우기 */
export const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));

/** 문구 안에 특정 오행 기운이 적혀 있으면 그날 관련 오행과 맞는 것만 고른다 */
const EL_WORD = { 나무: 'wood', 불: 'fire', 흙: 'earth', 쇠: 'metal', 물: 'water' };
function filterByElement(variants, okEls) {
  const ok = variants.filter(v => {
    const t = Array.isArray(v) ? v.join(' ') : v;
    const m = [...t.matchAll(/(?<![가-힣])(나무|불|흙|쇠|물) 기운/g)].map(x => EL_WORD[x[1]]);
    return m.every(e => okEls.has(e));
  });
  return ok.length ? ok : variants;
}

/* ---------------- 사용자 ---------------- */
/**
 * 사용자 만들기 (사주 계산 + 분석). 결과를 저장해 두고 매일 재사용하면 된다.
 * @param {object} birth computeSaju 입력과 같음 {year,month,day,hour?,minute?,calendar?,isLeapMonth?,timeUnknown?}
 * @param {object} [settings] 만세력 설정
 * @param {string} [id] 문구 변주용 시드(없으면 생년월일시로 만든다)
 */
export function createUser(birth, settings = {}, id) {
  const saju = computeSaju(birth, settings);
  const analysis = analyzeChart(saju);
  const key = id ?? `${birth.calendar ?? 'solar'}:${birth.year}-${birth.month}-${birth.day}:${birth.timeUnknown || birth.hour == null ? 'x' : `${birth.hour}:${birth.minute ?? 0}`}`;
  return { key, birth, saju, analysis };
}
const asUser = u => (u && u.analysis ? u : createUser(u));

/* ---------------- 점수 ---------------- */
/**
 * 하루 해석 키 (문구 없이 계산만)
 * @returns {{date, dayPillar, tenGod, branchTenGod, relations:{day:string[],month:string[]}, yongsinHit, raw:Object, scores:Object}}
 */
export function dayKeys(user, date) {
  const u = asUser(user);
  const A = u.analysis;
  const { y, m, d } = parseDate(date);
  const P = dayPillarOfDate(y, m, d);
  const tg = tenGod(A.dayMaster.stemIndex, P.stemIndex);
  const btg = tenGodOfBranch(A.dayMaster.stemIndex, P.branchIndex);
  const relDay = branchRelations(P.branchIndex, A.dayBranch);
  const relMonth = branchRelations(P.branchIndex, A.monthBranch);
  const stemEl = STEM_EL[P.stemIndex], brEl = BRANCH_EL[P.branchIndex];
  const elTerm = (el, y, h, g) => (el === A.yongsin ? y : el === A.heesin ? h : el === A.gisin ? g : 0);
  const yongBonus = elTerm(stemEl, YONG_STEM, HEE_STEM, GI_STEM) + elTerm(brEl, YONG_BRANCH, HEE_BRANCH, GI_BRANCH);
  const stemHap = Math.abs(P.stemIndex - A.dayMaster.stemIndex) === 5;
  const dohwa = P.branchIndex === DOHWA_OF[A.dayBranch];
  const raw = {}, scores = {};
  for (const cat of ALL_CATEGORIES) {
    let r = 3 + weightOf(cat, tg) + 0.5 * weightOf(cat, btg) + yongBonus;
    r += pairScore(cat, P.branchIndex, A.dayBranch) * 1 + pairScore(cat, P.branchIndex, A.monthBranch) * 0.5;
    if (stemHap && STEM_HAP_CATS.has(cat)) r += STEM_HAP_LOVE_BONUS;
    if (dohwa && DOHWA_CATS.has(cat)) r += DOHWA_BONUS;
    raw[cat] = Math.round(r * 1000) / 1000;
    scores[cat] = toStars(cat, raw[cat]);
  }
  return {
    date, dayPillar: P.ganzhi, pillar: P, tenGod: tg, tenGodGroup: TEN_GOD_GROUP[tg], branchTenGod: btg,
    relations: { day: relDay, month: relMonth }, yongsinHit: stemEl === A.yongsin || brEl === A.yongsin,
    stemHap, dohwa,
    raw, scores,
  };
}

/** 행운 시간: 용신 오행 시진 우선, 그날 지지·내 일지와 합이면 +, 충이면 −. 07~23시 사이에서 고른다. */
export function luckyHour(user, date) {
  const u = asUser(user);
  const A = u.analysis;
  const { y, m, d } = parseDate(date);
  const P = dayPillarOfDate(y, m, d);
  let best = -1, bestScore = -Infinity;
  for (let b = 4; b <= 11; b++) { // 07~23시
    let s = 0;
    if (BRANCH_EL[b] === A.yongsin) s += 2;
    const rDay = branchRelations(b, P.branchIndex), rMe = branchRelations(b, A.dayBranch);
    if (rDay.includes('육합')) s += 1.5;
    if (rMe.includes('육합')) s += 1;
    if (rDay.includes('충')) s -= 2;
    if (rMe.includes('충')) s -= 1;
    s += (hash32(`${u.key}|${date}|hour|${b}`) % 100) / 1000; // 동점 처리
    if (s > bestScore) { bestScore = s; best = b; }
  }
  return { branchIndex: best, branch: BRANCHES[best], range: SIJIN_RANGE[best] };
}

/** 그날 재미 카드 3장 (날짜로만 결정 → 같은 날은 모두 같은 분야) */
export function funCategoriesFor(date) {
  return [...FUN_CATEGORIES].sort((a, b) => hash32(`${date}|fun|${a}`) - hash32(`${date}|fun|${b}`)).slice(0, 3);
}

/* ---------------- 오늘의 운세 ---------------- */
/**
 * 오늘의 운세 (mockup TODAY 모양)
 * @param {object} user createUser() 결과 또는 birth 입력
 * @param {string} date 'YYYY-MM-DD' (한국 날짜)
 * @param {{copy?:object, funCount?:number}} [opt]
 */
export function dailyFortune(user, date, opt = {}) {
  const u = asUser(user);
  const A = u.analysis;
  const copy = copyOf(opt);
  const K = dayKeys(u, date);
  const hostId = charOfBranch(K.pillar.branchIndex);
  const host = CHARS[hostId].name;
  const lh = luckyHour(u, date);
  const luckyColor = LUCKY_COLOR_BY_EL[A.yongsin];
  const menu = pick(MENU_BY_EL[A.yongsin], `${u.key}|${date}|menu`);
  const direction = DIRECTION_BY_EL[A.yongsin];
  const vars = { luckyTime: lh.range, luckyColor, menu, direction, host };
  const okEls = new Set([STEM_EL[K.pillar.stemIndex], BRANCH_EL[K.pillar.branchIndex], A.yongsin]);

  const cats = [...FIXED_CATEGORIES, ...funCategoriesFor(date)];
  const zOf = cat => K.raw[cat] - SCORE_CENTER[cat];
  const stars = Object.fromEntries(cats.map(c => [c, K.scores[c]]));
  // 숨은 행운 (4-4): 8장 중 최고가 3★ 이하이면 z 최고 카드 하나를 +1★ (최대 4★)
  let hiddenLuck = null;
  if (DAILY_HIDDEN_LUCK && Math.max(...cats.map(c => stars[c])) <= 3) {
    hiddenLuck = cats.reduce((b, c) => (zOf(c) > zOf(b) ? c : b), cats[0]);
    stars[hiddenLuck] = Math.min(4, stars[hiddenLuck] + 1);
  }
  const cards = cats.map(cat => {
    const c = copy.categories[cat];
    const score = stars[cat];
    const seed = `${u.key}|${date}|${cat}`;
    const charId = cat === 'overall' || c.character === 'host' ? hostId : c.character;
    const lines = pick(filterByElement(c.lines[score], okEls), seed + '|lines');
    return {
      category: cat, label: c.label, character: CHARS[charId]?.name ?? host, characterId: charId, score,
      summary: fill(pick(filterByElement(c.summary[score], okEls), seed + '|summary'), vars),
      lines: (Array.isArray(lines) ? lines : [lines]).map(l => fill(l, vars)),
      mission: fill(pick(c.missions[band(score)], seed + '|mission'), vars),
      ...(cat === hiddenLuck ? { hiddenLuck: true } : {}),
    };
  });

  const flavor = copy.tenGodFlavor[K.tenGod];
  const overallScore = stars.overall;
  const message = `${CALL[hostId]} ${heroText(copy, flavor, overallScore, cards[0], u.key, date, vars, okEls)}`;

  // 조심할 것: 점수 낮은 순 2개 분야의 키워드
  const sorted = [...cards].sort((a, b) => K.raw[a.category] - K.raw[b.category]);
  const caution = [...new Set(sorted.slice(0, 3).map(c => CAUTION_WORD[c.category]))].slice(0, 2).join(' · ');

  const guardianId = A.guardianId;
  const best = [...cards].sort((a, b) => K.raw[b.category] - K.raw[a.category])[0];
  const worst = sorted[0];
  const talk = [
    { who: host, text: fill(pick(copy.hostGreeting[hostId], `${u.key}|${date}|greet`), vars) },
    { who: A.guardian, text: `${CALL[guardianId]} 나는 네 수호 캐릭터니까 귓속말 하나. 오늘 ${josa(best.label, '은/는')} 기운이 좋고, ${josa(worst.label, '은/는')} 살짝 천천히 가 줘.` },
    { who: host, text: `${CALL[hostId]} ${lh.range}에 중요한 일 몰아서 해 봐!` },
  ];

  const wd = weekday(date);
  const { y, m, d } = parseDate(date);
  return {
    date, dayPillar: K.dayPillar, host, hostId, guardian: A.guardian, guardianId,
    overall: { score: overallScore, keyword: hiddenLuck === 'overall' ? '숨은 행운' : flavor.keyword, message },
    hiddenLuck: hiddenLuck ?? false, // 숨은 행운이 붙은 카드 분야 (없으면 false)
    cards,
    luckyColor, luckyColorTokens: LUCKY_COLORS[luckyColor], luckyTime: lh.range, caution,
    menu, direction,
    talk,
    why: {
      dayPillar: K.dayPillar, myDayPillar: A.dayPillar, tenGod: K.tenGod, relations: K.relations,
      text: whyText(A, K),
    },
    dateLabel: `${m}월 ${d}일 ${WEEKDAY_KO[wd]}요일`,
    shareDate: `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')} ${WEEKDAY_EN[wd]}`,
  };
}

const TG_DESC = {
  비견: '나와 같은 기운이 들어와 친구·동료와 함께할 때 힘이 나는 날', 겁재: '나와 비슷한 기운이 경쟁심을 깨우는 날',
  식신: '내 기운이 자연스럽게 흘러나가 먹고 쉬고 만드는 일이 잘 풀리는 날', 상관: '내 기운이 말과 표현으로 터져 나오는 날',
  편재: '내가 다루는 기운이 커져 뜻밖의 득템 느낌이 있는 날', 정재: '꾸준히 챙긴 것이 보상으로 돌아오는 날',
  편관: '바깥의 압박이 들어오지만 버티면 레벨업하는 날', 정관: '규칙과 평판이 중요해지는 날',
  편인: '촉과 아이디어가 살아나는 날', 정인: '도움과 배려를 받기 좋은 날',
};
/**
 * 히어로 말풍선 문구. 총운 카드와 같은 점수 밴드로 고른다.
 * - copy.tenGodFlavor[십신] 에 low/mid/high 배열이 있으면 그 밴드에서
 * - 없으면 4~5★: 십신 flavor(긍정 톤) / 1~3★: 총운 카드의 같은 점수 대사(카드와 다른 변형, 팁으로 끝남)
 */
function heroText(copy, flavor, score, overallCard, key, date, vars, okEls) {
  const b = band(score), seed = `${key}|${date}|flavor`;
  if (flavor?.[b]?.length) return fill(pick(flavor[b], seed), vars);
  if (b === 'high' && flavor?.overall?.length) return fill(pick(flavor.overall, seed), vars);
  const variants = filterByElement(copy.categories.overall.lines[score], okEls);
  const used = overallCard.lines.join(' ');
  let i = hash32(seed) % variants.length;
  for (let k = 0; k < variants.length; k++) {
    const v = variants[(i + k) % variants.length];
    const txt = (Array.isArray(v) ? v : [v]).map(l => fill(l, vars));
    if (txt.join(' ') !== used || variants.length === 1) return b === 'low' ? txt.join(' ') : txt[0];
  }
  return overallCard.summary;
}

function whyText(A, K) {
  const si = K.pillar.stemIndex, el = STEM_EL[si];
  const ko = STEMS_KO[si];
  let t = `오늘 천간 ${K.pillar.stem}(${ko})${josa(ko, '은/는').slice(ko.length)} ${EL_NATURE[el]} 기운이고, 내 일간 ${A.dayMaster.stem}에게 ${josa(K.tenGod, '이야/야')}. ${TG_DESC[K.tenGod]}.`;
  const rel = K.relations.day;
  if (rel.includes('육합')) t += ' 오늘 지지가 내 일지와 합이라 손발이 잘 맞아.';
  else if (rel.includes('충')) t += ' 오늘 지지가 내 일지와 충이라 변화·이동이 많은 날. 새로운 길로 가 보기 좋아.';
  else if (rel.some(r => ['형', '파', '해'].includes(r))) t += ' 오늘 지지와 내 일지가 살짝 삐걱해서 페이스 조절이 도움 돼.';
  if (K.yongsinHit) t += ` 내게 필요한 ${EL_NATURE[A.yongsin]}(${EL_KO[A.yongsin]}) 기운도 들어와서 보너스!`;
  if (K.stemHap) t += ' 오늘 천간이 내 일간과 합이라 끌림이 생기는 날.';
  if (K.dohwa) t += ' 인기·매력 기운(도화)도 들어왔어.';
  return t;
}

/* ---------------- 이번 주 운세 ---------------- */
/**
 * 이번 주(월~일) 운세 (mockup WEEK 배열 모양 + 요약)
 * @param {object} user
 * @param {string} date 주에 포함된 아무 날짜(보통 오늘). today 표시에도 쓴다.
 */
export function weeklyFortune(user, date, opt = {}) {
  const u = asUser(user);
  const copy = copyOf(opt);
  const wd = weekday(date);
  const monday = addDays(date, -((wd + 6) % 7));
  const days = [];
  for (let i = 0; i < 7; i++) {
    const ds = addDays(monday, i);
    const K = dayKeys(u, ds);
    const { m, d } = parseDate(ds);
    const hostId = charOfBranch(K.pillar.branchIndex);
    const daily = dailyFortune(u, ds, opt);
    days.push({
      date: ds, md: `${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`, wd: WEEKDAY_KO[weekday(ds)], dd: d,
      gz: K.dayPillar, host: CHARS[hostId].name, hostId, score: daily.overall.score,
      line: daily.overall.message, tip: daily.cards[0].mission,
      _raw: K.raw.overall, _daily: daily,
    });
  }
  // 미션 중복 없애기 (결정적): 오늘 → 나머지 날 순서로, 이미 나온 미션이면 같은 점수 밴드의 다음 후보,
  // 다 쓰였으면 그날 다른 카드의 미션을 쓴다.
  const used = new Set();
  const order = [...days.keys()].sort((a, b) => (days[b].date === date) - (days[a].date === date) || a - b);
  for (const i of order) {
    const x = days[i];
    if (!used.has(x.tip)) { used.add(x.tip); continue; }
    const pool = copy.categories.overall.missions[band(x.score)] ?? [];
    const vars = { luckyTime: x._daily.luckyTime, luckyColor: x._daily.luckyColor, menu: x._daily.menu, direction: x._daily.direction };
    const start = hash32(`${u.key}|${x.date}|mission`) % Math.max(1, pool.length);
    const cands = [...pool.map((_, k) => fill(pool[(start + k) % pool.length], vars)), ...x._daily.cards.slice(1).map(c => c.mission)];
    const alt = cands.find(t => !used.has(t));
    if (alt) x.tip = alt;
    used.add(x.tip);
  }
  // 베스트 = raw 최고(동점이면 앞 날), 조심 = raw 최저(동점이면 앞 날, 베스트와 다른 날)
  let bi = 0, ci = -1;
  days.forEach((x, i) => { if (x._raw > days[bi]._raw) bi = i; });
  days.forEach((x, i) => { if (i !== bi && (ci < 0 || x._raw < days[ci]._raw)) ci = i; });
  const dayName = x => `${x.wd}요일`;
  days[bi].best = true;
  days[bi].tip = fill(pick(copy.weekly.best, `${u.key}|${monday}|best`), { day: dayName(days[bi]) });
  days[ci].care = true;
  days[ci].tip = fill(pick(copy.weekly.caution, `${u.key}|${monday}|care`), { day: dayName(days[ci]) });
  const ti = days.findIndex(x => x.date === date);
  if (ti >= 0) days[ti].today = true;
  days.forEach(x => { delete x._raw; delete x._daily; });
  const s = parseDate(monday), e = parseDate(addDays(monday, 6));
  return {
    start: monday, end: addDays(monday, 6),
    label: s.m === e.m ? `${s.m}월 ${s.d}일 ~ ${e.d}일` : `${s.m}월 ${s.d}일 ~ ${e.m}월 ${e.d}일`,
    days, bestIndex: bi, careIndex: ci,
  };
}

/* ---------------- 성분표 (프로필) ---------------- */
const STRONG_DESC = { wood: '마음이 쑥쑥 자라는', fire: '열정이 활활 타오르는', earth: '듬직하게 버텨 주는', metal: '똑 부러지게 정리하는', water: '생각이 깊고 유연한' };
const WEAK_TIP = { wood: '가끔 새로운 걸 시작해 보는 연습!', fire: '가끔 좋아하는 걸 크게 표현해 보는 연습!', earth: '가끔 한 가지를 꾸준히 이어 가는 연습!', metal: '가끔 딱 끊고 정리하는 연습!', water: '가끔 멈춰서 쉬어 가는 연습!' };

/** 내 사주 성분표 (mockup PROFILE 모양) */
export function profileCard(user) {
  const u = asUser(user);
  const A = u.analysis, P = u.saju.pillars;
  const col = (label, p, me) => ({ label, stem: [p.stem, p.stemEl], branch: [p.branch, p.branchEl], ...(me ? { me: true } : {}) });
  const pillars = [];
  if (P.hour) pillars.push(col('시주', P.hour));
  pillars.push(col('일주(나)', P.day, true), col('월주', P.month), col('년주', P.year));
  const g = A.guardianId;
  const say = A.strongest === A.weakest
    ? `${CALL[g]} 너는 다섯 기운이 고르게 섞인 타입이야.`
    : `${CALL[g]} 너는 ${EL_NATURE[A.strongest]} 기운이 많아서 ${STRONG_DESC[A.strongest]} 타입이야. ${EL_NATURE[A.weakest]}(${EL_KO[A.weakest]}) 기운은 조금 적으니까, ${WEAK_TIP[A.weakest]}`;
  return {
    guardian: A.guardian, guardianId: g, dayPillar: A.dayPillar, zodiac: A.zodiac, zodiacId: A.zodiacId,
    pillars, elements: A.elements, total: A.total, percent: A.percent,
    strength: A.strength, yongsin: A.yongsin, yongsinLabel: `${EL_NATURE[A.yongsin]}(${EL_KO[A.yongsin]} ${EL_HANJA[A.yongsin]})`,
    luckyColor: LUCKY_COLOR_BY_EL[A.yongsin],
    say,
    notes: u.saju.notes, timeUnknown: u.saju.timeUnknown,
  };
}

/* ---------------- 띠별 랭킹 (쇼츠용, 생년월일 필요 없음, docs/fortune-system.md 4-5) ---------------- */
export const ZODIAC_REL_W = { 육합: 1.2, 삼합: 0.8, 충: -1.0, 형: -0.5, 파: -0.4, 해: -0.4 };
export const ZODIAC_SAMHAP_WEAK = 0.5;  // 생지-고지 반합 (왕지 없음)
export const ZODIAC_SAME = 0.3;
export const ZODIAC_TOP_STAR = 5;
export const ZODIAC_MIN_STAR = 2;
export const ZODIAC_MAX_STAR = 4;
const REL_PRIORITY = ['육합', '삼합', '충', '형', '파', '해'];
const ZODIAC_KEYWORD = { 육합: '찰떡 케미', 삼합: '팀플 행운', 충: '변화·이동', 형: '페이스 조절', 파: '계획 점검', 해: '대화로 풀기', '같은 띠': '내 무대', 보통: '평온 유지' };
const ZODIAC_TIP = {
  육합: '마음 맞는 사람과 함께하면 두 배로 좋아.', 삼합: '여럿이 같이 하는 일에 운이 붙어.',
  충: '변화가 많은 날. 새로운 길로 가 보거나 자리를 바꿔 보면 오히려 풀려.', 형: '일정은 하나 줄이고, 대신 익숙한 루틴을 지켜 봐.',
  파: '계획이 살짝 바뀔 수 있어. 플랜 B 하나만 챙기면 든든해.', 해: '작은 오해가 생기기 쉬우니 한 번 더 물어보고, 대신 칭찬 한마디로 마무리!',
  '같은 띠': '오늘 당번이 바로 나! 하고 싶던 일을 꺼내 봐.', 보통: '평소 페이스대로 가면 무난해.',
};

/** 띠 하나의 그날 raw (대표 관계 1개 + 오행) */
function zodiacRaw(P, b) {
  const dStemEl = STEM_EL[P.stemIndex], dBrEl = BRANCH_EL[P.branchIndex];
  let raw = 3, relation = '보통';
  if (b === P.branchIndex) { raw += ZODIAC_SAME; relation = '같은 띠'; }
  else {
    const rels = effectiveRelations(branchRelations(b, P.branchIndex));
    const top = REL_PRIORITY.find(r => rels.includes(r));
    if (top) {
      relation = top;
      raw += top === '삼합' && !WANGJI.has(b) && !WANGJI.has(P.branchIndex) ? ZODIAC_SAMHAP_WEAK : ZODIAC_REL_W[top];
    }
  }
  const myEl = BRANCH_EL[b];
  for (const [dayEl, w] of [[dStemEl, 1], [dBrEl, 0.5]]) {
    if (generates(dayEl, myEl)) raw += 0.4 * w; // 그날 기운이 나를 생해 줌
    else if (dayEl === myEl) raw += 0.2 * w;
    else if (controls(dayEl, myEl)) raw -= 0.3 * w;
    else if (controls(myEl, dayEl)) raw += 0.1 * w;
  }
  return { raw: Math.round(raw * 1000) / 1000, relation };
}
const zodiacStars = (rank, raw) => (rank === 1 ? ZODIAC_TOP_STAR : clamp(Math.round(raw), ZODIAC_MIN_STAR, ZODIAC_MAX_STAR));

/**
 * 띠별 오늘의 랭킹 (년지 기준, 사주 없이). 띠는 입춘 기준.
 * @param {string} date 'YYYY-MM-DD'
 * @returns {Array<{charId,name,branch,score,rank,raw,relation,keyword,tip}>} rank 오름차순 12개
 */
export function zodiacRanking(date) {
  const { y, m, d } = parseDate(date);
  const P = dayPillarOfDate(y, m, d);
  const rows = CHAR_IDS.map((id, b) => ({ charId: id, name: CHARS[id].name, branch: BRANCHES[b], ...zodiacRaw(P, b), tie: hash32(`${date}|zodiac|${b}`) }));
  rows.sort((a, b) => b.raw - a.raw || a.tie - b.tie);
  return rows.map((r, i) => ({
    charId: r.charId, name: r.name, branch: r.branch,
    score: zodiacStars(i + 1, r.raw), rank: i + 1, raw: r.raw,
    relation: r.relation, keyword: ZODIAC_KEYWORD[r.relation], tip: ZODIAC_TIP[r.relation],
  }));
}

/**
 * 띠별 이번 주 랭킹 (월~일 7일 raw 합). 띠마다 좋은 날·조심할 날 1개.
 * @param {string} date 주에 포함된 아무 날짜
 * @returns {{start,end,rows:Array<{charId,name,branch,rank,score,total,bestDay,careDay,days}>}}
 */
export function zodiacWeeklyRanking(date) {
  const monday = addDays(date, -((weekday(date) + 6) % 7));
  const dates = [...Array(7)].map((_, i) => addDays(monday, i));
  const per = dates.map(ds => { const { y, m, d } = parseDate(ds); return dayPillarOfDate(y, m, d); });
  const rows = CHAR_IDS.map((id, b) => {
    const days = per.map((P, i) => ({ date: dates[i], wd: WEEKDAY_KO[weekday(dates[i])], ...zodiacRaw(P, b) }));
    const total = Math.round(days.reduce((a, x) => a + x.raw, 0) * 1000) / 1000;
    let bi = 0, ci = -1;
    days.forEach((x, i) => { if (x.raw > days[bi].raw) bi = i; });
    days.forEach((x, i) => { if (i !== bi && (ci < 0 || x.raw < days[ci].raw)) ci = i; });
    return { charId: id, name: CHARS[id].name, branch: BRANCHES[b], total, days,
      bestDay: { ...days[bi], keyword: ZODIAC_KEYWORD[days[bi].relation], tip: ZODIAC_TIP[days[bi].relation] },
      careDay: { ...days[ci], keyword: ZODIAC_KEYWORD[days[ci].relation], tip: ZODIAC_TIP[days[ci].relation] },
      tie: hash32(`${monday}|zodiacWeek|${b}`) };
  });
  rows.sort((a, b) => b.total - a.total || a.tie - b.tie);
  return {
    start: monday, end: dates[6],
    rows: rows.map((r, i) => ({ charId: r.charId, name: r.name, branch: r.branch, rank: i + 1,
      score: zodiacStars(i + 1, r.total / 7), total: r.total, bestDay: r.bestDay, careDay: r.careDay, days: r.days })),
  };
}

export { computeSaju, analyzeChart, pillarFromIndex, ELEMENTS };
