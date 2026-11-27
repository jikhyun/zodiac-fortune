/**
 * 만세력 — 생년월일시(한국 현지 시계) → 사주 4기둥
 *
 * 규칙 (docs/fortune-system.md 2절)
 *  - 년주: 입춘(황경 315°) 시각 기준으로 바뀜
 *  - 월주: 12절(節) 시각 기준 월지 + 오호둔법(년간 → 寅월 천간)
 *  - 일주: 60갑자 연속 계산 (율리우스 적일 JDN, 1949-10-01 = 甲子日 기준)
 *  - 시주: 2시간 지지 + 오자둔법(일간 → 子시 천간)
 *  - 자시 처리(jasiMode)
 *      'unified' (기본, 통자시): 23:00부터 다음 날로 본다 → 일주도 다음 날, 시주는 다음 날 子시.
 *      'split'   (야자시/조자시 구분): 23:00~24:00(야자시)은 일주는 그날 그대로,
 *                시주는 다음 날 천간 기준 子시(오자둔법). 00:00~01:00(조자시)은 다음 날 일주 + 子시.
 *  - 경도 보정(longitudeCorrection, 기본 꺼짐): 켜면 일주·시주 판단에 지방평균시(UTC + 경도×4분)를 쓴다.
 *    서울(126.98°E)은 KST보다 약 32분 늦다. 년주·월주(절기)는 실제 순간(UTC)으로 판단하므로 영향 없음.
 *  - 표준시 변천·서머타임(tzHistory, 기본 켜짐): timezone.js 참고. 일주·시주는 서머타임을 뺀 그 시대 표준시로 판단.
 */
import { solarTermInYear, sunLongitudeAtMs } from './astro.js';
import { koreaWallToUtc } from './timezone.js';
import { lunarToSolar, solarToLunar } from './lunar.js';
import { STEMS, BRANCHES, STEM_EL, BRANCH_EL, JIE } from './constants.js';

export const DEFAULT_SETTINGS = Object.freeze({
  jasiMode: 'unified',
  longitudeCorrection: false,
  longitude: 126.978, // 서울
  tzHistory: true,
  fixedOffsetMinutes: null, // 예: 480 → UTC+8 고정 (중국 자료와 대조할 때)
});

const DAY = 86400000;
const mod = (a, n) => ((a % n) + n) % n;

/** 60갑자 index(0=甲子) → 기둥 객체 */
export function pillarFromIndex(i60) {
  const i = mod(i60, 60);
  const s = i % 10, b = i % 12;
  return { index60: i, stemIndex: s, branchIndex: b, stem: STEMS[s], branch: BRANCHES[b], ganzhi: STEMS[s] + BRANCHES[b], stemEl: STEM_EL[s], branchEl: BRANCH_EL[b] };
}
/** 천간·지지 index → 60갑자 index */
export const index60Of = (s, b) => mod(6 * s - 5 * b, 60);
export const pillarOf = (s, b) => pillarFromIndex(index60Of(s, b));

/** 그레고리력 날짜의 율리우스 적일(JDN) */
export function jdn(y, m, d) {
  return Math.floor(Date.UTC(y, m - 1, d) / DAY) + 2440588;
}
/** 그 날짜의 일진(日辰) 기둥. 1949-10-01(JDN 2433191) = 甲子 */
export const dayPillarOfDate = (y, m, d) => pillarFromIndex(jdn(y, m, d) - 11);
/** 'YYYY-MM-DD' 일진 간지 문자열 */
export function dayGanzhi(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return dayPillarOfDate(y, m, d).ganzhi;
}

/** 양력 연도의 12절 시각 목록 (UTC ms, 소한부터) */
export function jieTimes(year) {
  return JIE.map(j => ({ ...j, utcMs: solarTermInYear(year, j.lon) })).sort((a, b) => a.utcMs - b.utcMs);
}

/** 월지 index (寅=2) from 태양 황경 */
const monthBranchFromLon = lon => mod(Math.floor(mod(lon - 315, 360) / 30) + 2, 12);

/**
 * 사주 계산
 * @param {object} input {year, month, day, hour?, minute?, calendar:'solar'|'lunar', isLeapMonth?, timeUnknown?}
 * @param {object} [settings] DEFAULT_SETTINGS 참고
 * @returns {{pillars:{year,month,day,hour}, solarDate, lunarDate, utcMs, dst, timeUnknown, notes:string[], settings}}
 */
export function computeSaju(input, settings = {}) {
  const st = { ...DEFAULT_SETTINGS, ...settings };
  const timeUnknown = !!input.timeUnknown || input.hour == null;
  let { year, month, day } = input;
  let lunarDate = null;
  if (input.calendar === 'lunar') {
    lunarDate = { year, month, day, isLeapMonth: !!input.isLeapMonth };
    ({ year, month, day } = lunarToSolar(lunarDate));
  }
  validateDate(year, month, day);
  const hour = timeUnknown ? 12 : input.hour;
  const minute = timeUnknown ? 0 : (input.minute ?? 0);
  const notes = [];

  const tz = koreaWallToUtc({ year, month, day, hour, minute }, { history: st.tzHistory, fixedOffsetMinutes: st.fixedOffsetMinutes });
  const utcMs = tz.utcMs;
  if (tz.dst) notes.push('서머타임 기간이라 1시간을 빼고 계산했어');
  if (tz.standardOffsetMs !== 9 * 3600000 && st.fixedOffsetMinutes == null && st.tzHistory) notes.push('당시 표준시(UTC+8:30)를 반영했어');

  // ---- 년주 (입춘) ----
  const lichun = solarTermInYear(year, 315);
  const sajuYear = utcMs < lichun ? year - 1 : year;
  const yearP = pillarFromIndex(sajuYear - 4);

  // ---- 월주 (12절) ----
  const lon = sunLongitudeAtMs(utcMs);
  const mb = monthBranchFromLon(lon);
  const monthOrder = mod(mb - 2, 12); // 寅=0
  const ms = mod(yearP.stemIndex * 2 + 2 + monthOrder, 10);
  const monthP = pillarOf(ms, mb);

  // 절기 경계 근처 안내 (±2시간, 시간 모름이면 그날 하루)
  for (const y of [year - 1, year, year + 1]) {
    for (const j of jieTimes(y)) {
      const gap = Math.abs(j.utcMs - utcMs);
      if (gap < (timeUnknown ? DAY : 2 * 3600000)) notes.push(`${j.name} 절입 시각 근처라 ${timeUnknown ? '태어난 시간에 따라 년·월주가 달라질 수 있어' : '시각이 정확한지 확인해 줘'}`);
    }
  }

  // ---- 일주·시주 기준 시각 ----
  let baseMs; // '가짜 UTC'로 표현한 현지 기준 벽시계
  if (st.longitudeCorrection) baseMs = utcMs + st.longitude * 4 * 60000;
  else baseMs = utcMs + tz.standardOffsetMs; // 서머타임 제거된 표준시
  const bd = new Date(baseMs);
  const bh = bd.getUTCHours(), bm = bd.getUTCMinutes();
  let dayNum = Math.floor(baseMs / DAY);
  const lateZi = !timeUnknown && bh >= 23;
  if (lateZi && st.jasiMode === 'unified') dayNum += 1;
  const dayP = pillarFromIndex(dayNum + 2440588 - 11);

  let hourP = null;
  if (!timeUnknown) {
    const hb = mod(Math.floor((bh * 60 + bm + 60) / 120), 12);
    // 오자둔법: 子시 천간 = (일간 × 2) mod 10. 야자시(split)는 다음 날 일간 기준
    const stemBase = lateZi && st.jasiMode === 'split' ? mod(dayP.stemIndex + 1, 10) : dayP.stemIndex;
    hourP = pillarOf(mod(stemBase * 2 + hb, 10), hb);
    if (lateZi || bh === 0) notes.push(st.jasiMode === 'split' ? '자시 출생: 야자시/조자시 구분 기준으로 계산했어' : '자시 출생: 23시부터 다음 날로 보는 기준으로 계산했어');
  }

  return {
    pillars: { year: yearP, month: monthP, day: dayP, hour: hourP },
    solarDate: { year, month, day },
    lunarDate: lunarDate ?? safeSolarToLunar(year, month, day),
    utcMs, dst: tz.dst, timeUnknown, sunLongitude: lon,
    notes: [...new Set(notes)],
    settings: st,
  };
}

function safeSolarToLunar(year, month, day) {
  try { return solarToLunar({ year, month, day }); } catch { return null; }
}

function validateDate(y, m, d) {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) throw new TypeError('날짜는 정수여야 해');
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) throw new RangeError(`없는 날짜야: ${y}-${m}-${d}`);
}

export { lunarToSolar, solarToLunar };
