/**
 * 한국 표준시 변천 + 서머타임 (IANA tz database 'Asia/Seoul' 규칙을 옮겨 적은 것)
 *
 * 표준시(UTC 대비)
 *   ~1908-03-31        +8:27:52 (서울 지방평균시) → 이 엔진에서는 +8:30으로 단순화 (문서화된 한계)
 *   1908-04-01 ~ 1911-12-31  +8:30
 *   1912-01-01 ~ 1954-03-20  +9:00
 *   1954-03-21 ~ 1961-08-09  +8:30
 *   1961-08-10 ~             +9:00
 * 서머타임(+1시간): 1948~1951, 1955~1960, 1987~1988 (아래 표). 시작·끝 시각은 현지 시계 기준.
 *
 * 테스트(app/tests/timezone.test.mjs)에서 Node의 Intl(Asia/Seoul)과 교차검증한다.
 */

const H = 3600000;
const M = 60000;

/** [시작(현지 표준시 기준 'YYYY-MM-DDTHH:mm'), 끝(현지 '서머타임 시계' 기준)] */
export const KOREA_DST = [
  ['1948-06-01T00:00', '1948-09-13T00:00'],
  ['1949-04-03T00:00', '1949-09-11T00:00'],
  ['1950-04-01T00:00', '1950-09-10T00:00'],
  ['1951-05-06T00:00', '1951-09-09T00:00'],
  ['1955-05-05T00:00', '1955-09-09T00:00'],
  ['1956-05-20T00:00', '1956-09-30T00:00'],
  ['1957-05-05T00:00', '1957-09-22T00:00'],
  ['1958-05-04T00:00', '1958-09-21T00:00'],
  ['1959-05-03T00:00', '1959-09-20T00:00'],
  ['1960-05-01T00:00', '1960-09-18T00:00'],
  ['1987-05-10T02:00', '1987-10-11T03:00'],
  ['1988-05-08T02:00', '1988-10-09T03:00'],
];

/** 현지 시계 문자열을 '가짜 UTC' ms로 (벽시계 비교용) */
const wall = s => Date.parse(s + ':00Z');

/** 벽시계(가짜 UTC ms) 기준 표준시 오프셋(ms) */
export function standardOffsetMs(wallMs) {
  if (wallMs < wall('1912-01-01T00:00')) return 8.5 * H;
  if (wallMs < wall('1954-03-21T00:00')) return 9 * H;
  if (wallMs < wall('1961-08-10T00:00')) return 8.5 * H;
  return 9 * H;
}

/** 벽시계 시각이 서머타임 구간이면 true. 겹치는 1시간(되돌림 구간)은 서머타임으로 본다. */
export function isDstWall(wallMs) {
  for (const [a, b] of KOREA_DST) if (wallMs >= wall(a) && wallMs < wall(b)) return true;
  return false;
}

/**
 * 한국 현지 시계(년,월,일,시,분)를 실제 UTC ms로 바꾼다.
 * @param {object} p {year,month,day,hour,minute}
 * @param {object} [opt] { history:true (표준시 변천·서머타임 반영), fixedOffsetMinutes (지정 시 고정 오프셋) }
 * @returns {{utcMs:number, offsetMs:number, dst:boolean, standardOffsetMs:number}}
 */
export function koreaWallToUtc({ year, month, day, hour = 12, minute = 0 }, opt = {}) {
  const w = Date.UTC(year, month - 1, day, hour, minute);
  if (opt.fixedOffsetMinutes != null) {
    const off = opt.fixedOffsetMinutes * M;
    return { utcMs: w - off, offsetMs: off, dst: false, standardOffsetMs: off };
  }
  if (opt.history === false) return { utcMs: w - 9 * H, offsetMs: 9 * H, dst: false, standardOffsetMs: 9 * H };
  const std = standardOffsetMs(w);
  const dst = isDstWall(w);
  const off = std + (dst ? H : 0);
  return { utcMs: w - off, offsetMs: off, dst, standardOffsetMs: std };
}
