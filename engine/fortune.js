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
      text: whyText(A, K), terms: whyTerms(A, K),
    },
    dateLabel: `${m}월 ${d}일 ${WEEKDAY_KO[wd]}요일`,
    shareDate: `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')} ${WEEKDAY_EN[wd]}`,
  };
}

const TG_DESC = {
  비견: '친구·동료와 함께할 때 힘이 나는 날', 겁재: '은근한 경쟁심이 깨어나는 날',
  식신: '먹고 쉬고 만드는 일이 술술 풀리는 날', 상관: '하고 싶은 말과 표현이 터져 나오는 날',
  편재: '뜻밖의 득템 느낌이 있는 날', 정재: '꾸준히 챙긴 것이 보상으로 돌아오는 날',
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

/* "왜 이 별점이야?" — 쉬운 말을 먼저, 명리 용어는 괄호나 whyTerms(작은 글씨)로 뒤에 (docs/design-system.md 근거 칩) */
function whyText(A, K) {
  const el = STEM_EL[K.pillar.stemIndex];
  let t = `오늘은 ${EL_NATURE[el]} 기운이 들어와서, 너한텐 ${TG_DESC[K.tenGod]}이야.`;
  const rel = K.relations.day;
  if (rel.includes('육합')) t += ' 오늘이랑 너랑 손발이 척척 맞아(일지 육합).';
  else if (rel.includes('충')) t += ' 변화·이동이 많은 날이라 새로운 길로 가 보기 좋아(일지 충).';
  else {
    const r = rel.filter(x => ['형', '파', '해'].includes(x));
    if (r.length) t += ` 리듬이 살짝 삐걱하니까 페이스 조절이 도움 돼(일지 ${r.join('·')}).`;
  }
  if (K.yongsinHit) t += ` 너한테 필요한 ${EL_NATURE[A.yongsin]}(${EL_KO[A.yongsin]}) 기운도 들어와서 보너스!`;
  if (K.stemHap) t += ' 마음이 끌리는 일이 생기기 쉬운 날이기도 해(천간합).';
  if (K.dohwa) t += ' 인기·매력 기운(도화)도 들어왔어.';
  return t;
}
function whyTerms(A, K) {
  const si = K.pillar.stemIndex;
  return `오늘 천간 ${K.pillar.stem}(${STEMS_KO[si]}) · 내 일간 ${A.dayMaster.stem} · 관계(십신) ${K.tenGod}`;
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
  // 베스트 = raw 최고(동점이면 앞 날), 쉬어가는 날(care) = raw 최저(동점이면 앞 날, 베스트와 다른 날)
  // opt.from 이 있으면 그 날짜 이전(지난 날)은 고르지 않는다. 남은 날이 1일뿐이면 care 없음(-1).
  const from = opt.from ?? monday;
  const cand = [...days.keys()].filter(i => days[i].date >= from);
  let bi = cand.length ? cand[0] : 0, ci = -1;
  if (!cand.length) cand.push(...days.keys());
  cand.forEach(i => { if (days[i]._raw > days[bi]._raw) bi = i; });
  cand.forEach(i => { if (i !== bi && (ci < 0 || days[i]._raw < days[ci]._raw)) ci = i; });
  const dayName = x => `${x.wd}요일`;
  days[bi].best = true;
  days[bi].tip = fill(pick(copy.weekly.best, `${u.key}|${monday}|best`), { day: dayName(days[bi]) });
  if (ci >= 0) {
    days[ci].care = true;
    days[ci].tip = fill(pick(copy.weekly.caution, `${u.key}|${monday}|care`), { day: dayName(days[ci]) });
  }
  const todayMark = opt.today ?? date;
  const ti = days.findIndex(x => x.date === todayMark);
  if (ti >= 0) days[ti].today = true;
  days.forEach(x => { if (x.date < todayMark) x.past = true; });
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

/* ---------------- 띠별 분야 랭킹 (주제형 쇼츠, docs/fortune-system.md 4-6, v0.3) ---------------- */
export const ZODIAC_TOPICS_RANK = ['love', 'contact_timing', 'money', 'work', 'study', 'relation', 'game', 'travel_direction', 'fandom', 'shopping_alert', 'speech', 'pet_family', 'recharge'];
export const ZODIAC_TOPICS_ANSWER = ['lucky_color', 'lucky_menu'];
export const ZODIAC_TOPICS_ALERT = ['shopping_alert', 'speech'];
/** 그리드형 답이 있는 랭킹 분야 (4-6-6a 초안) */
export const ZODIAC_TOPICS_GRID = ['contact_timing', 'game', 'study', 'fandom', 'travel_direction', 'shopping_alert', 'recharge', 'relation', 'pet_family'];

/** 4-6-1: 띠만 있을 때 "나" = 년지 본기 천간 (子癸 丑己 寅甲 卯乙 辰戊 巳丙 午丁 未己 申庚 酉辛 戌戊 亥壬) */
export const REF_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];
export const ZT_SAME = 0.2;
export const ZT_STEM_HAP = 0.3, ZT_DOHWA = 0.3, ZT_YUKHAP_EXTRA = 0.2, ZT_LOVE_BONUS_CAP = 0.6;
export const ZT_YEOKMA = 0.3, ZT_SPEECH_HYUNG_HAE = -0.1;
/** 역마: 申子辰→寅, 寅午戌→申, 巳酉丑→亥, 亥卯未→巳 */
export const YEOKMA_OF = [2, 11, 8, 5, 2, 11, 8, 5, 2, 11, 8, 5];
const ZT_LOVE_CATS = new Set(['love', 'contact_timing']);
const TG_GROUP_ORDER = ['비겁', '식상', '재성', '관성', '인성'];
const round3 = x => Math.round(x * 1000) / 1000;

/** 4-6-5 해석 키 */
const ZT_KEY10 = {
  love: ['친구 같은 편안함', '내 페이스 지키기', '자연스러운 매력', '표현력 UP', '설렘형 만남', '안정형 다정함', '두근두근 직진', '믿음직한 인상', '혼자 마음 정리', '따뜻한 배려'],
  money: ['더치페이 깔끔', '지갑 단속', '알뜰 맛집', '구독 정리', '작은 득템(쿠폰·포인트)', '꾸준함 보상', '고정비 점검', '계획 소비', '영수증 정리', '선물·나눔 운'],
};
const ZT_KEY5 = {
  contact_timing: ['편한 안부', '센스 있는 톡', '먼저 연락', '정중한 한 줄', '답장 여유 OK'],
  work: ['협업 파트너', '아이디어 발산', '성과 정리', '인정받는 날', '배움·서류 운'],
  relation: ['친구 찬스', '분위기 메이커', '챙겨 주는 손', '예의가 빛나는 날', '도움 받는 날'],
  study: ['스터디 메이트', '정리 노트', '실전 문제', '시험 모드', '집중력 UP'],
  game: ['팀전 찬스', '센스 플레이', '전략 운영', '랭크전 근성', '기본기 복습'],
  travel_direction: ['친구랑 외출', '맛집 탐방', '새 동네 탐험', '계획형 외출', '조용한 산책'],
  fandom: ['덕메 케미', '덕질 에너지', '굿즈 득템(예산 안에서)', '티켓팅 집중', '다시보기 정주행'],
  shopping_alert: ['따라 사기 주의', '먹을 것만 OK', '장바구니 묵히기', '필요한 것만', '지갑 단단'],
  speech: ['맞장구 OK', '말 한 번 더 고르기', '칭찬이 효자', '존댓말 모드', '듣기 모드'],
  pet_family: ['같이 놀기', '간식 타임', '챙겨 주기', '규칙 지키기', '포근한 시간'],
  recharge: ['친구랑 수다', '맛있는 휴식', '정리하며 리셋', '일찍 쉬기', '혼자만의 시간'],
};
/** 4-6-5 REST (10~12위 쉬어가는 띠) */
export const ZT_REST = {
  love: { key: '마음 충전 중', tip: '큰 고백은 서두르지 않기', instead: '나를 꾸미는 시간, 좋아하는 노래 플리 만들기' },
  contact_timing: { key: '답장 여유', tip: '연락은 내일로 미뤄도 OK', instead: '하고 싶은 말을 메모해 두기' },
  money: { key: '지갑 휴식', tip: '큰 결제는 하루 미루기', instead: '장바구니 정리, 포인트·쿠폰 확인' },
  work: { key: '숨 고르기', tip: '일정 하나 줄이기', instead: '할 일 목록 정리' },
  relation: { key: '거리 두고 충전', tip: '단톡 답은 천천히', instead: '고마운 사람 한 명에게 이모티콘' },
  study: { key: '짧게 자주', tip: '긴 공부 몰아치기 대신', instead: '25분 집중 + 5분 휴식' },
  game: { key: '연습판 데이', tip: '랭크전은 쉬기', instead: '일반전, 리플레이 보기' },
  travel_direction: { key: '동네 힐링', tip: '먼 길은 다음에', instead: '가까운 카페·산책' },
  fandom: { key: '다시보기 데이', tip: '새로 지르기 대신', instead: '최애 영상 다시보기, 응원 댓글' },
  shopping_alert: { key: '장바구니 묵히기', tip: '결제 버튼 앞에서 하루만', instead: '찜 목록 정리' },
  speech: { key: '듣기 모드', tip: '농담 수위 낮추기', instead: '칭찬 한마디' },
  pet_family: { key: '각자 충전', tip: '잔소리는 넣어 두기', instead: '같이 간식 하나' },
  recharge: { key: '충전 우선', tip: '무리한 약속 줄이기', instead: '따뜻한 차, 일찍 쉬기' },
};
const ztTopicKey = (topic, tg) => (ZT_KEY10[topic] ? ZT_KEY10[topic][TG_ORDER.indexOf(tg)] : ZT_KEY5[topic][TG_GROUP_ORDER.indexOf(TEN_GOD_GROUP[tg])]);

const pillarOf = date => { const { y, m, d } = parseDate(date); return dayPillarOfDate(y, m, d); };
function checkTopic(topic, list) {
  if (!list.includes(topic)) throw new Error(`unknown topic: ${topic} (allowed: ${list.join(', ')})`);
}

/** 띠 하나의 그날 분야 raw (4-6-2 + 4-6-3). 정렬 전 소수 셋째 자리 반올림. */
function zodiacTopicRaw(topic, P, b) {
  const me = REF_STEM[b];
  const tg1 = tenGod(me, P.stemIndex);
  const tg2 = tenGod(me, REF_STEM[P.branchIndex]);
  let raw = 3 + weightOf(topic, tg1) + 0.5 * weightOf(topic, tg2);
  let relation = '보통', rels = [];
  if (b === P.branchIndex) { raw += ZT_SAME; relation = '같은 띠'; }
  else {
    raw += pairScore(topic, P.branchIndex, b);
    rels = effectiveRelations(branchRelations(P.branchIndex, b));
    relation = REL_PRIORITY.find(r => rels.includes(r)) ?? '보통';
  }
  const bonusKeys = [];
  if (ZT_LOVE_CATS.has(topic)) {
    let bonus = 0;
    if (Math.abs(P.stemIndex - me) === 5) { bonus += ZT_STEM_HAP; bonusKeys.push('끌림'); }
    if (P.branchIndex === DOHWA_OF[b]) { bonus += ZT_DOHWA; bonusKeys.push('인기·매력'); }
    if (rels.includes('육합')) { bonus += ZT_YUKHAP_EXTRA; bonusKeys.push('짝꿍 기운'); }
    raw += Math.min(ZT_LOVE_BONUS_CAP, bonus);
  } else if (topic === 'fandom' && P.branchIndex === DOHWA_OF[b]) { raw += ZT_DOHWA; bonusKeys.push('인기·매력'); }
  if (topic === 'travel_direction' && P.branchIndex === YEOKMA_OF[b]) { raw += ZT_YEOKMA; bonusKeys.push('발길 가벼운 날'); }
  if (topic === 'speech' && (rels.includes('형') || rels.includes('해'))) { raw += ZT_SPEECH_HYUNG_HAE; bonusKeys.push('말 한 번 더 확인'); }
  // 관계 키: 4-5 ZODIAC_KEYWORD. travel_direction·game 충 = "변화·이동 찬스", love·contact_timing 육합 = "짝꿍 기운". '보통'이면 키 없음.
  let relKey = null;
  if (relation === '충' && CHUNG_POSITIVE.has(topic)) relKey = '변화·이동 찬스';
  else if (relation === '육합' && ZT_LOVE_CATS.has(topic)) relKey = '짝꿍 기운';
  else if (relation !== '보통') relKey = ZODIAC_KEYWORD[relation];
  const keys = [...new Set([ztTopicKey(topic, tg1), relKey, ...bonusKeys].filter(Boolean))];
  return { raw: round3(raw), tenGod: tg1, tenGodBranch: tg2, relation, keys };
}

/** 4-6-4 등수 → 별·tier */
const ztStars = rank => (rank === 1 ? 5 : rank <= 4 ? 4 : rank <= 9 ? 3 : 2);
const ztTier = rank => (rank <= 3 ? 'top' : rank <= 9 ? 'mid' : 'rest');

/* ---- 4-6-6 답형: 도움 오행·컬러·메뉴 ---- */
const elI = el => ELEMENTS.indexOf(el);
const elAt = i => ELEMENTS[((i % 5) + 5) % 5];
/** 띠 오행 Z 에서 본 그날 오행 X 의 그룹 → [도움 오행, reasonKey] */
export function helperElement(Z, X) {
  if (X === Z) return [elAt(elI(Z) + 1), '에너지 발산'];      // 비겁 → 식상
  if (generates(X, Z)) return [elAt(elI(Z) + 2), '실속 챙기기']; // 인성 → 재성
  if (generates(Z, X)) return [elAt(elI(Z) + 4), '힘 채우기'];   // 식상 → 인성
  if (controls(Z, X)) return [Z, '내 편 만들기'];               // 재성 → 비겁
  return [elAt(elI(Z) + 4), '부드럽게 버티기'];                  // 관성 → 인성
}
export const ZT_COLOR = {
  wood: ['초록', '연두', '민트', '올리브', '청록', '카키', '세이지 그린', '피스타치오'],
  fire: ['빨강', '주황', '분홍', '코랄', '버건디', '보라', '라벤더', '체리 레드'],
  earth: ['노랑', '머스터드', '베이지', '카멜', '브라운', '오트밀', '황토색', '테라코타'],
  metal: ['흰색', '아이보리', '실버', '라이트 그레이', '펄 화이트', '샴페인 골드', '쿨 그레이', '메탈릭 골드'],
  water: ['검정', '네이비', '차콜', '미드나잇 블루', '인디고', '딥 블루', '블루 블랙', '먹색'],
};
export const ZT_MENU = {
  wood: ['새콤 쫄면', '쌈밥', '나물 비빔밥', '월남쌈', '바질 페스토 파스타', '도토리묵무침', '그린 샐러드', '레몬에이드'],
  fire: ['숯불 고기구이', '화덕 피자', '토마토 파스타', '아메리카노', '다크 초콜릿', '딸기 디저트', '직화 닭꼬치', '레드벨벳 케이크'],
  earth: ['군고구마', '단호박죽', '카레라이스', '감자전', '찐 옥수수', '꿀떡', '된장찌개', '호떡'],
  metal: ['설렁탕', '닭백숙', '마늘빵', '생강차', '하얀 순두부', '크림 파스타', '무생채 비빔밥', '우유 푸딩'],
  water: ['짜장면', '미역국', '김밥', '굴국밥', '흑임자 라떼', '오징어먹물 파스타', '고등어구이', '조개 칼국수'],
};
export const ZT_TASTE = { wood: '새콤', fire: '쌉쌀·불향', earth: '달콤', metal: '알싸', water: '짭짤' };
export const ZT_DIR = { wood: '동쪽', fire: '남쪽', earth: '가까운 동네', metal: '서쪽', water: '북쪽' };

/** 4-6-6 행운 컬러·메뉴 12행 (지지 순) */
function luckyRows(date, topic, P) {
  const X1 = STEM_EL[P.stemIndex], X2 = STEM_EL[REF_STEM[P.branchIndex]];
  const base = CHAR_IDS.map((id, b) => {
    const Z = STEM_EL[REF_STEM[b]];
    const [H1, reasonKey] = helperElement(Z, X1);
    const [H2] = helperElement(Z, X2);
    return { charId: id, name: CHARS[id].name, branch: BRANCHES[b], b, element: H1, reasonKey, H2 };
  });
  const LIST = topic === 'lucky_color' ? ZT_COLOR : ZT_MENU;
  const counts = {};
  for (const r of base) {
    const k = counts[r.element] = (counts[r.element] ?? -1) + 1; // 같은 H1 그룹 안 순번 (지지 오름차순)
    const offset = hash32(`${date}|${topic}|${r.element}`) % 8;
    r.mainIdx = (offset + 3 * k) % 8;
    r.main = LIST[r.element][r.mainIdx];
  }
  const rows = base.map(r => {
    const out = { charId: r.charId, name: r.name, branch: r.branch, element: r.element, reasonKey: r.reasonKey, main: r.main, answer: r.main, direction: ZT_DIR[r.element] };
    if (topic === 'lucky_color') {
      out.point = r.H2 !== r.element ? ZT_COLOR[r.H2][hash32(`${date}|lucky_color|point|${r.b}`) % 8] : ZT_COLOR[r.element][(r.mainIdx + 4) % 8];
      out.pointElement = r.H2;
    } else out.taste = ZT_TASTE[r.element];
    return out;
  });
  const theme = Object.entries(counts).find(([, k]) => k + 1 >= 6);
  return { dayTheme: theme ? theme[0] : null, rows };
}

/* ---- 4-6-6a 그리드 답 (초안) ---- */
const SIJIN_DAY = [4, 5, 6, 7, 8, 9, 10, 11]; // 07~23시 (辰~亥)
const isHap = (a, b) => { const r = branchRelations(a, b); return r.includes('육합') || r.includes('삼합'); };
/** 띠 b 의 그날 추천 시진 index */
export function zodiacGoodHour(date, topic, b) {
  const P = pillarOf(date);
  const cands = SIJIN_DAY.filter(c => c !== b && isHap(c, b));
  const score = c => (isHap(c, P.branchIndex) ? 1 : 0) - (branchRelations(c, P.branchIndex).includes('충') ? 1 : 0);
  const tie = c => hash32(`${date}|${topic}|time|${b}|${c}`);
  return cands.reduce((best, c) => (score(c) > score(best) || (score(c) === score(best) && tie(c) < tie(best)) ? c : best));
}
export const ZT_WORDS = {
  recharge: [['친구랑 수다', '동네 산책', '노래방 한 곡'], ['달달한 간식', '플리 만들기', '그림 끄적이기'], ['책상 정리', '사진첩 정리', '찜 목록 정리'], ['일찍 자기', '따뜻한 샤워', '루틴 지키기'], ['혼자만의 시간', '낮잠 한숨', '책 몇 장']],
  relation: [['친구', '동기', '형제자매'], ['후배', '동생', '단톡방 친구'], ['아빠', '오랜만인 친구', '이웃'], ['선배', '선생님', '팀장님'], ['엄마', '할머니·할아버지', '은사님']],
  pet_family: [['같이 산책', '공놀이', '같이 사진'], ['간식 타임', '새 장난감', '노래 들려주기'], ['장난감 정리', '방석 빨래', '빗질'], ['규칙 연습', '산책 매너', '발 닦기'], ['꼭 안아 주기', '같이 낮잠', '쓰담쓰담']],
};
export const ZT_ALERT_BADGE = ['소소하게 OK', '담아만 두기', '오늘은 구경만'];
const ALERT3 = alertLevel => (alertLevel <= 2 ? 1 : alertLevel === 3 ? 2 : 3);

/** 랭킹 행 하나에 그리드 답을 붙인다 (없는 분야는 answer: null) */
function gridAnswer(date, topic, P, row, b) {
  switch (topic) {
    case 'contact_timing': case 'game': case 'study': case 'fandom': {
      const c = zodiacGoodHour(date, topic, b);
      const out = { answer: SIJIN_RANGE[c], answerType: 'time', hourBranch: BRANCHES[c] };
      if (topic === 'fandom') out.answerWord = row.keys[0];
      return out;
    }
    case 'travel_direction': {
      if (row.tier === 'rest') return { answer: '집콕', answerType: 'direction', direction: null, goOut: false };
      const [H1] = helperElement(STEM_EL[REF_STEM[b]], STEM_EL[P.stemIndex]);
      const dir = ZT_DIR[H1];
      return { answer: `${josa(dir, '으로/로')} 나가 보기`, answerType: 'direction', direction: dir, goOut: true };
    }
    case 'shopping_alert': {
      const lv = ALERT3(row.alertLevel);
      return { answer: ZT_ALERT_BADGE[lv - 1], answerType: 'badge', badgeLevel: lv };
    }
    case 'recharge': case 'relation': case 'pet_family': {
      const list = ZT_WORDS[topic][TG_GROUP_ORDER.indexOf(TEN_GOD_GROUP[row.tenGod])];
      return { answer: list[hash32(`${date}|${topic}|word|${b}`) % list.length], answerType: 'word' };
    }
    default: return { answer: null, answerType: null };
  }
}

/** rank 순 rows 에 별·tier·rest 키·경보를 붙인다 (일간·주간 공통) */
function finishRankRows(topic, rows) {
  return rows.map((r, i) => {
    const rank = i + 1, stars = ztStars(rank), tier = ztTier(rank);
    const out = { ...r, rank, score: stars, stars, tier };
    if (tier === 'rest') {
      const rest = ZT_REST[topic];
      out.keys = [rest.key, ...r.keys.slice(1)].filter((k, j, a) => a.indexOf(k) === j).slice(0, 3);
      out.rest = { ...rest };
      out.tip = rest.tip; out.instead = rest.instead;
    } else {
      out.keys = r.keys.slice(0, 3);
      out.tip = null; out.instead = null;
    }
    out.key = out.keys[0];
    out.keyLine = out.keys.join(' · ');
    if (ZODIAC_TOPICS_ALERT.includes(topic)) out.alertLevel = 6 - stars;
    return out;
  });
}

/**
 * 띠별 분야 랭킹 (4-6-2~4-6-5). 생년월일 없이 띠(년지)만으로.
 * @param {string} date 'YYYY-MM-DD' (KST)
 * @param {string} topic ZODIAC_TOPICS_RANK 중 하나
 * @returns rank 순 12행 {charId, name, branch, rank, score(=stars), stars, tier, raw, tenGod, tenGodBranch, relation,
 *          keys[], key, keyLine, tip, instead, rest?, alertLevel?(경보형), answer, answerType, …}
 */
export function zodiacTopicRanking(date, topic) {
  checkTopic(topic, ZODIAC_TOPICS_RANK);
  const P = pillarOf(date);
  const rows = CHAR_IDS.map((id, b) => ({ charId: id, name: CHARS[id].name, branch: BRANCHES[b], b, ...zodiacTopicRaw(topic, P, b), _tie: hash32(`${date}|${topic}|${b}`) }));
  rows.sort((x, y) => y.raw - x.raw || x._tie - y._tie);
  return finishRankRows(topic, rows).map(r => {
    const { b, _tie, ...rest } = r;
    return { ...rest, ...gridAnswer(date, topic, P, r, b) };
  });
}

/**
 * 띠별 분야 주간판 (4-6-4 주간판): 월~일 7일 raw 합으로 정렬, 띠마다 가장 좋은 날·낮은 날(서로 다른 날).
 * @returns {{start, end, topic, rows: rank 순 12행 {…, total, bestDay, careDay, days[7]}}}
 */
export function zodiacTopicWeekly(date, topic) {
  checkTopic(topic, ZODIAC_TOPICS_RANK);
  const monday = addDays(date, -((weekday(date) + 6) % 7));
  const dates = [...Array(7)].map((_, i) => addDays(monday, i));
  const per = dates.map(pillarOf);
  const rows = CHAR_IDS.map((id, b) => {
    const days = per.map((P, i) => {
      const z = zodiacTopicRaw(topic, P, b);
      return { date: dates[i], wd: WEEKDAY_KO[weekday(dates[i])], dayPillar: P.ganzhi, raw: z.raw, relation: z.relation, keys: z.keys };
    });
    const total = round3(days.reduce((a, x) => a + x.raw, 0));
    let bi = 0, ci = -1;
    days.forEach((x, i) => { if (x.raw > days[bi].raw) bi = i; });
    days.forEach((x, i) => { if (i !== bi && (ci < 0 || x.raw < days[ci].raw)) ci = i; });
    // 주간 해석 키는 가장 좋은 날 키를 대표로 쓴다
    return { charId: id, name: CHARS[id].name, branch: BRANCHES[b], total, raw: total, keys: days[bi].keys,
      bestDay: days[bi], careDay: days[ci], days, _tie: hash32(`${monday}|${topic}Week|${b}`) };
  });
  rows.sort((x, y) => y.total - x.total || x._tie - y._tie);
  return { start: monday, end: dates[6], topic, rows: finishRankRows(topic, rows).map(({ _tie, raw, ...r }) => r) };
}

/**
 * 답형: 띠마다 답 1개 (4-6-6 컬러·메뉴, 4-6-6a 그리드 초안). rows 는 지지 순(子→亥).
 * - lucky_color / lucky_menu: {dayTheme, rows:{charId, name, branch, element(H1), reasonKey, main, answer, point?, pointElement?, taste?, direction}}
 * - 그리드 분야(ZODIAC_TOPICS_GRID): {dayTheme:null, rows: 랭킹 행(answer 포함)을 지지 순으로}
 */
export function zodiacLuckyAnswer(date, topic) {
  checkTopic(topic, [...ZODIAC_TOPICS_ANSWER, ...ZODIAC_TOPICS_GRID]);
  if (ZODIAC_TOPICS_ANSWER.includes(topic)) return { date, topic, ...luckyRows(date, topic, pillarOf(date)) };
  const rk = zodiacTopicRanking(date, topic);
  return { date, topic, dayTheme: null, rows: BRANCHES.map(br => rk.find(r => r.branch === br)) };
}

export { computeSaju, analyzeChart, pillarFromIndex, ELEMENTS };
