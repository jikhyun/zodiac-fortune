/**
 * 한국 음력 ↔ 양력 변환 (천문 계산 방식, 데이터 표 없음)
 *
 * 규칙(현행 한국·중국 공통 '시헌력 정기법'):
 *  - 합삭(신월)이 든 날(현지 날짜)이 그 달 초하루.
 *  - 동지(황경 270°)가 든 달 = 11월.
 *  - 동지~다음 동지 사이(세, 歲)에 달이 13개면, 11월 다음부터 처음으로 중기(황경 30°의 배수)가
 *    없는 달이 윤달(앞 달 번호를 이어받음).
 *  - 날짜 판정 기준 시각: 한국 표준시(1954-03-21~1961-08-09, 1912 이전은 UTC+8:30, 그 외 UTC+9).
 *
 * 한계: 합삭·중기가 자정 몇 분 이내에 걸리는 드문 해에는 한국천문연구원(KASI) 역서와 하루 다를 수 있다.
 *       지원 범위 1900~2100. 테스트에서 공개 자료의 설날·추석·윤달과 대조한다.
 */
import { solarTermInYear, newMoonMs, newMoonKBefore } from './astro.js';
import { standardOffsetMs } from './timezone.js';

const DAY = 86400000;
/** UTC ms → 한국 현지 '날짜 번호'(1970-01-01 = 0) */
export function localDayNumber(ms) {
  // 표준시 판정은 대략적인 벽시계로 충분(경계 시각이 0시라 하루 이내 오차 없음)
  const off = standardOffsetMs(ms + 9 * 3600000);
  return Math.floor((ms + off) / DAY);
}
const dayNumberToYmd = n => {
  const d = new Date(n * DAY);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
};
const ymdToDayNumber = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY);

const suiCache = new Map();
/**
 * 세(歲) Y: (Y-1)년 동지가 든 달(11월) ~ Y년 동지가 든 달 직전까지의 달 목록
 * @returns {Array<{start:number,end:number,month:number,leap:boolean,lunarYear:number}>}
 */
function buildSui(Y) {
  if (suiCache.has(Y)) return suiCache.get(Y);
  const ws1 = localDayNumber(solarTermInYear(Y - 1, 270));
  const ws2 = localDayNumber(solarTermInYear(Y, 270));
  // 동지 당일 또는 그 이전 가장 가까운 합삭
  const kAt = wsDay => {
    let k = newMoonKBefore((wsDay + 1) * DAY);
    while (localDayNumber(newMoonMs(k + 1)) <= wsDay) k++;
    while (localDayNumber(newMoonMs(k)) > wsDay) k--;
    return k;
  };
  const k1 = kAt(ws1), k2 = kAt(ws2);
  const starts = [];
  for (let k = k1; k <= k2; k++) starts.push(localDayNumber(newMoonMs(k)));
  const n = k2 - k1; // 12 또는 13
  // 중기 날짜들 (Y-1 동지 ~ Y 동지)
  const zq = [ws1];
  // 대한(300)·우수(330)는 Y년 1~2월, 춘분(0)~소설(240)은 Y년 3~11월
  for (const L of [300, 330, 0, 30, 60, 90, 120, 150, 180, 210, 240]) zq.push(localDayNumber(solarTermInYear(Y, L)));
  zq.push(ws2);
  const hasZq = (a, b) => zq.some(z => z >= a && z < b);
  const months = [];
  let num = 11, leapFound = false, lunarYear = Y - 1;
  for (let i = 0; i < n; i++) {
    const a = starts[i], b = starts[i + 1];
    let leap = false;
    if (i > 0) {
      if (n === 13 && !leapFound && !hasZq(a, b)) { leap = true; leapFound = true; }
      else { num = num % 12 + 1; if (num === 1) lunarYear = Y; }
    }
    months.push({ start: a, end: b, month: num, leap, lunarYear });
  }
  suiCache.set(Y, months);
  return months;
}

/**
 * 음력 → 양력
 * @param {{year:number,month:number,day:number,isLeapMonth?:boolean}} l
 * @returns {{year:number,month:number,day:number}}
 */
export function lunarToSolar({ year, month, day, isLeapMonth = false }) {
  if (year < 1900 || year > 2100) throw new RangeError('음력 변환은 1900~2100년만 지원해');
  const cands = [...buildSui(year), ...buildSui(year + 1)];
  const m = cands.find(x => x.lunarYear === year && x.month === month && x.leap === !!isLeapMonth);
  if (!m) throw new RangeError(`${year}년 음력 ${isLeapMonth ? '윤' : ''}${month}월은 없어`);
  const len = m.end - m.start;
  if (day < 1 || day > len) throw new RangeError(`${year}년 음력 ${isLeapMonth ? '윤' : ''}${month}월은 ${len}일까지야`);
  return dayNumberToYmd(m.start + day - 1);
}

/**
 * 양력 → 음력
 * @returns {{year:number,month:number,day:number,isLeapMonth:boolean,monthDays:number}}
 */
export function solarToLunar({ year, month, day }) {
  const dn = ymdToDayNumber(year, month, day);
  for (const Y of [year, year + 1]) {
    const m = buildSui(Y).find(x => dn >= x.start && dn < x.end);
    if (m) return { year: m.lunarYear, month: m.month, day: dn - m.start + 1, isLeapMonth: m.leap, monthDays: m.end - m.start };
  }
  throw new RangeError('변환 범위를 벗어났어');
}

/** 해당 음력 연도의 윤달 번호 (없으면 0) */
export function leapMonthOf(lunarYear) {
  const m = [...buildSui(lunarYear), ...buildSui(lunarYear + 1)].find(x => x.lunarYear === lunarYear && x.leap);
  return m ? m.month : 0;
}
