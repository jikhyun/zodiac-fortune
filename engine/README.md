# 운세 엔진 (app/engine)

빌드 없이 브라우저에서 바로 `import` 하는 순수 ES 모듈이고, Node 24에서 `node --test` 로 검사한다.
외부 라이브러리는 쓰지 않는다. 천문 계산(절기·합삭)을 직접 한다.

```
app/engine/
  astro.js          태양 황경(VSOP87 절단판), 절기 시각, 합삭(Meeus 49장), ΔT
  timezone.js       한국 표준시 변천 + 서머타임 (IANA tz Asia/Seoul 규칙)
  lunar.js          한국 음력 ↔ 양력 (천문 계산, 1900~2100)
  manseryeok.js     사주 4기둥 계산
  analysis.js       오행 성분표, 신강/신약, 용신, 십신, 지지 관계
  fortune.js        오늘의 운세, 이번 주 운세, 성분표, 띠별 랭킹, 문구 채우기
  copy-fallback.js  app/data/copy.json 이 없을 때 쓰는 최소 문구
  constants.js      천간·지지·오행·캐릭터·행운 컬러 토큰
app/tests/*.test.mjs
```

테스트 실행 (app 폴더에서): `node --test "tests/*.test.mjs"`

## 빠른 사용법

```js
import { loadCopy, createUser, dailyFortune, weeklyFortune, profileCard, zodiacRanking } from './engine/fortune.js';

await loadCopy();                       // ../data/copy.json 읽기. 실패하면 내장 문구로 동작
const user = createUser(
  { year: 2000, month: 4, day: 21, hour: 9, minute: 10, calendar: 'solar' },  // 시간 모르면 timeUnknown: true
  { jasiMode: 'unified', longitudeCorrection: false },                        // 설정 (생략 가능)
);
const TODAY   = dailyFortune(user, '2026-11-27');   // 목업 TODAY 모양 (+ talk = 목업 TALK)
const WEEK    = weeklyFortune(user, '2026-11-27').days; // 목업 WEEK 배열
const PROFILE = profileCard(user);                  // 목업 PROFILE
const RANK    = zodiacRanking('2026-11-27');        // 쇼츠용 띠별 순위 (생년월일 필요 없음)
```

날짜 문자열 `'YYYY-MM-DD'` 는 **한국 날짜** 로 넘긴다. (오늘 날짜는 UI가 KST 기준으로 만들어서 넘길 것)

## API

### manseryeok.js
| 함수 | 입력 | 출력 |
|---|---|---|
| `computeSaju(input, settings?)` | `{year, month, day, hour?, minute?, calendar?: 'solar'\|'lunar', isLeapMonth?, timeUnknown?}` | `{pillars:{year,month,day,hour\|null}, solarDate, lunarDate, utcMs, dst, timeUnknown, sunLongitude, notes[], settings}` |
| `dayPillarOfDate(y, m, d)` / `dayGanzhi('YYYY-MM-DD')` | 날짜 | 일진 기둥 / `'乙巳'` |
| `jieTimes(year)` | 양력 연도 | 12절 시각 목록 `{name, hanja, lon, branch, utcMs}` |
| `pillarOf(stemIdx, branchIdx)`, `pillarFromIndex(i60)` | | 기둥 객체 |
| `lunarToSolar({year,month,day,isLeapMonth})`, `solarToLunar({year,month,day})` | | 날짜 |

기둥 객체: `{ganzhi:'乙巳', stem, branch, stemIndex, branchIndex, index60, stemEl, branchEl}` (오행은 `wood/fire/earth/metal/water`).

`notes` 는 사용자에게 보여 줄 안내(서머타임 보정, 자시, 절입 시각 근처 등)다.

### 설정 (`settings`)
| 키 | 기본값 | 설명 |
|---|---|---|
| `jasiMode` | `'unified'` | **통자시**: 23:00부터 다음 날. 일주·시주 모두 다음 날 子시. `'split'` = **야자시/조자시 구분**: 23:00~24:00(야자시)은 일주는 그날 그대로, 시주는 다음 날 천간 기준 子시. 00:00~01:00(조자시)은 두 방식 결과가 같다. |
| `longitudeCorrection` | `false` | 켜면 일주·시주 판단에 지방평균시(UTC + 경도×4분)를 쓴다. 서울은 KST보다 약 32분 늦음. 년·월주(절기)는 실제 순간으로 판단하므로 영향 없음. |
| `longitude` | `126.978` | 경도 보정에 쓰는 경도(서울). |
| `tzHistory` | `true` | 한국 표준시 변천(UTC+8:30 시대)과 서머타임 반영. 끄면 모든 시각을 UTC+9로 본다. |
| `fixedOffsetMinutes` | `null` | 고정 시간대(예: 480 = 중국 표준시). 다른 나라 자료와 대조할 때만. |

### analysis.js
- `analyzeChart(saju)` → `{dayMaster, elements{wood..water}, total(8 또는 6), percent, strongest, weakest, strength('신강'|'중화'|'신약'), supportRatio, power{오행별 가중 세력}, yongsin, yongsinKo, yongsinGroup, heesin, gisin, tenGods{hour,day,month,year: {stem, branch}}, guardianId, guardian, zodiacId, zodiac, dayPillar, dayBranch, monthBranch, yearBranch}`
- `tenGod(dayStemIdx, stemIdx)`, `tenGodOfBranch(dayStemIdx, branchIdx)` (지지는 본기 천간 기준) → `'비견'…'정인'`
- `branchRelations(a, b)` → `['육합','삼합','충','형','파','해']` 중 해당 목록

**(v0.2) 신강/신약(간이 억부)**: 일간을 돕는 기운(비겁·인성)의 가중 비율. 위치 가중 월지 3, 일지 1.5, 나머지 1(일간 제외). 지지는 **지장간 비율**(`BRANCH_HIDDEN`, 월률분야 일수/30)로 나눠 센다. `STRENGTH_STRONG = 0.48` 이상 신강, `STRENGTH_WEAK = 0.33` 이하 신약.
- 컷은 문서 시작값 0.50/0.35에서 고정 표본(1950~2010 출생 500명, 시드 20261127, 10% 시각 모름)으로 보정: 신강 32.4% / 중화 32.2% / 신약 35.4%, 일간 오행별 신약 최대 49%(화). (0.50/0.35 는 29/32/39%)
**(v0.2) 용신**: G = 같은 가중으로 센 십신 그룹 세력.
- 신강: G[인성] > G[비겁] → 재성 / 아니면 G[관성] > 0 → 관성 / 아니면 식상
- 신약: 식상·재성·관성 중 재성이 가장 크면 → 비겁 / 아니면(동률 포함) → 인성
- 중화: G 가장 적은 오행 (동률: 인성 → 비겁 → 식상 → 재성 → 관성)
- 희신 = 용신을 생하는 오행, 기신 = 용신을 극하는 오행. 성분표 %(`elements`, `percent`)는 그대로 본기 개수.

### fortune.js
| 함수 | 출력 |
|---|---|
| `loadCopy(urlOrPath?)` | 문구 객체 (copy.json + 빠진 부분은 내장 문구) — 한 번 부르면 이후 함수들이 자동으로 씀 |
| `createUser(birth, settings?, id?)` | `{key, birth, saju, analysis}` — 저장해 두고 재사용. `id` 를 주면 문구 변주 시드로 쓴다 |
| `dailyFortune(user, date, {copy?})` | 목업 `TODAY` 모양 + `hostId, guardianId, luckyColorTokens, menu, direction, talk(=TALK), why{text…}, dateLabel('11월 27일 금요일'), shareDate('2026.11.27 FRI')`. 카드 8장 = 고정 5장(overall, love, money, work, relation) + 재미 3장(날짜로 결정) |
| `weeklyFortune(user, date, {copy?})` | `{start, end, label('11월 23일 ~ 29일'), days(=목업 WEEK), bestIndex, careIndex}` |
| `profileCard(user)` | 목업 `PROFILE` 모양 + `total, percent, strength, yongsin, yongsinLabel, luckyColor, notes, timeUnknown`. 시간 모르면 `pillars` 3개 |
| `dayKeys(user, date)` | 문구 없는 해석 키: `{dayPillar, tenGod, branchTenGod, relations{day,month}, yongsinHit, stemHap, dohwa, raw{}, scores{}}` (scores 는 숨은 행운 적용 전) |
| `zodiacRanking(date)` | 12개 `{charId, name, branch, score(2~5, 1위만 5), rank(1~12), raw, relation, keyword, tip}` (rank 순) |
| `zodiacWeeklyRanking(date)` | `{start, end, rows: 12개 {charId, name, branch, rank, score, total(7일 raw 합), bestDay, careDay, days[7]}}` — 주간 롱폼용 |
| `zodiacTopicRanking(date, topic)` | (v0.3, 4-6) 분야별 띠 랭킹 12행 rank 순 — 아래 "띠별 분야 랭킹" |
| `zodiacTopicWeekly(date, topic)` | (v0.3) `{start, end, topic, rows: 12행 {…랭킹 행, total, bestDay, careDay, days[7]}}` |
| `zodiacLuckyAnswer(date, topic)` | (v0.3) 답형/그리드형 `{date, topic, dayTheme, rows: 12행 지지 순(子→亥)}` |

카드: `{category, label, character(한글 이름), characterId, score, summary, lines[], mission, hiddenLuck?}`. 총운 카드 캐릭터는 그날 당번. `dailyFortune().hiddenLuck` = 숨은 행운이 붙은 분야(없으면 `false`).

히어로 말풍선(`overall.message`)은 총운 별과 같은 밴드로 고른다: copy.json `tenGodFlavor[십신]` 에 `low/mid/high` 배열이 있으면 그것, 없으면 4~5★ = 십신 flavor, 3★ = 총운 3★ 대사 첫 줄, 2★ = 총운 2★ 대사 전체(팁·대안으로 끝남). 카드 뒷면과 같은 변형은 피한다.

### 점수 산식 (docs/fortune-system.md 4절 v0.2 구현)
```
raw = 3 + Wc[분야][일진 천간의 십신] + 0.5 × Wc[분야][일진 지지(본기)의 십신]
      + 관계(일진 지지 ↔ 내 일지) × 1 + 관계(일진 지지 ↔ 내 월지) × 0.5
      + 용신항 + 연애 보너스
Wc  = W 각 행에서 행 평균을 뺀 값 (W_CENTERING)
관계: 육합 +0.5, 삼합 +0.3 (왕지 子午卯酉 없는 반합은 +0.15), 충 −0.5 (travel_direction·game 은 +0.4),
      형 −0.2 (자형 −0.1), 파 −0.1, 해 −0.15. 육합이 있으면 같은 쌍의 형·파·해는 뺀다(巳申, 寅亥).
      지지 한 쌍의 음수 합은 −0.5 아래로 내려가지 않는다 (REL_NEG_CAP).
용신항: 천간 오행 용신 +0.4 / 희신 +0.2 / 기신 −0.2, 지지(본기) 오행 +0.2 / +0.1 / −0.1
연애: 일진 천간이 일간과 천간합 → love·contact_timing +0.3, 일진 지지가 내 일지 기준 도화 → love·contact_timing·fandom +0.3
별:  z = raw − SCORE_CENTER[분야]; STAR_CUTS[분야] = [c1,c2,c3,c4] 로 z<c1 1★ … z≥c4 5★
     총운은 최저 2★ (OVERALL_MIN_STAR). 하루 8장 중 최고가 3★ 이하이면 z 최고 카드 하나 +1★(최대 4★, "숨은 행운")
```
`W`·관계·용신 상수는 모두 fortune.js 맨 위에 이름 붙은 상수로 있다.

**보정 (SCORE_CENTER·STAR_CUTS)**: 고정 표본 = 1950~2010 출생 500명(mulberry32 시드 20261127, 10% 시각 모름) × 2026년 365일.
분야별 raw 중앙값을 `SCORE_CENTER`, 분야별 z 의 누적 1.5% / 13% / 48% / 85% 지점을 `STAR_CUTS` 로 고정했다(런타임 계산 없음).
분야마다 raw 퍼짐이 달라서(표준편차 0.40~0.65) 컷을 분야별로 둔다. **W·관계·용신 수치를 바꾸면 다시 보정한다.**

보정 표본 결과 (dayKeys 별, %, 1★/2★/3★/4★/5★):
| 분야 | 분포 | 평균 |
|---|---|---|
| overall | 0.0 / 12.5 / 36.8 / 36.3 / 14.3 | 3.53 |
| love | 1.4 / 11.7 / 34.0 / 38.0 / 15.0 | 3.54 |
| money | 1.4 / 11.8 / 34.4 / 36.5 / 16.0 | 3.54 |
| work | 1.7 / 11.3 / 35.3 / 37.4 / 14.3 | 3.51 |
| relation | 1.6 / 11.0 / 36.6 / 35.7 / 15.3 | 3.52 |
| 재미 12분야 | 1★ 1.3~1.7, 2★ 10.4~12.3, 3★ 33.7~36.8, 4★ 34.4~39.2, 5★ 14.1~15.8 | 3.51~3.55 |
분야 간 평균 별 차이 0.04. 숨은 행운은 표본 일수의 10.8%에서 붙고, 화면 기준(숨은 행운 적용 후) 분포는 위와 ±3.5%p 이내(가장 큰 차이: lucky_menu 4★ 39.2 → 42.6).

- 행운 컬러 = 용신 오행 색: 목 초록 / 화 빨강 / 토 노랑 / **금 하양** / 수 남색 (`LUCKY_COLORS` 에 디자인 토큰 포함, design-system.md 1-3)
- 행운 시간 = 07~23시 시진 중 용신 오행(+2), 그날 지지와 육합(+1.5), 내 일지와 육합(+1), 그날 지지와 충(−2), 내 일지와 충(−1). 동점은 시드 해시.
- 행운 메뉴·방향 = 용신 오행 (`MENU_BY_EL`, `DIRECTION_BY_EL`)
- 조심할 것 = 그날 카드 중 raw가 낮은 분야의 키워드 2개
- 주간: 베스트 = raw 최고, 조심 = raw 최저(베스트와 다른 날), 동점이면 앞 날. 일별 별 = 그날 `dailyFortune` 총운 별(숨은 행운 포함).
- 주간 팁 중복 없애기: 오늘 → 월~일 순서로 보고, 이미 나온 미션이면 같은 밴드의 다음 후보, 다 쓰였으면 그날 다른 카드 미션 (결정적)
- 문구 고르기: FNV-1a 해시 시드 `(user.key | date | category)` → 같은 입력이면 같은 문장. 문구에 특정 오행 기운("쇠 기운" 등)이 적혀 있으면 그날 천간·지지·용신 오행과 맞는 문구만 고른다("재물 기운"처럼 앞에 한글이 붙은 말은 오행으로 보지 않는다).
- 채우는 자리표시자: `{luckyTime} {luckyColor} {menu} {direction} {host} {day}`

### 띠별 랭킹 (`zodiacRanking`, `zodiacWeeklyRanking`, 문서 4-5)
각 띠의 년지(입춘 기준) vs 그날 일진.
```
raw = 3 + 대표 관계 1개만: 육합 +1.2 > 삼합 +0.8 (왕지 없는 반합 +0.5) > 충 −1.0 > 형 −0.5 > 파 −0.4 > 해 −0.4
          (육합이면 형·파·해 무시), 그날 지지와 같은 띠 +0.3
      + 오행(일진 천간 기준 ×1, 지지 기준 ×0.5): 그날이 나를 생 +0.4, 같은 오행 +0.2, 나를 극 −0.3, 내가 극 +0.1
정렬: raw 내림차순, 동점은 hash(date|zodiac|branch) → 순위 1~12 유일
별:   1위 5★, 나머지 clamp(round(raw), 2, 4)  → 1★ 띠 없음
keyword: 육합 찰떡 케미 · 삼합 팀플 행운 · 충 변화·이동 · 형 페이스 조절 · 파 계획 점검 · 해 대화로 풀기 · 같은 띠 내 무대 · 보통 평온 유지
주간: 월~일 7일 raw 합으로 순위(동점 hash(monday|zodiacWeek|branch)), 별은 같은 규칙에 raw 평균. 띠마다 raw 최고 날 = bestDay, 최저 날(다른 날) = careDay.
```

## 정확도

| 항목 | 방법 | 검증 |
|---|---|---|
| 절기 시각 | VSOP87 지구 급수 절단판 + FK5 + 장동 + 광행차, ΔT(Espenak–Meeus) | 2024·2026년 26개 절기가 NAOJ·KASI 기준 공개 값과 ±1분 이내 |
| 일진 | JDN 연속 계산 (1949-10-01 甲子) | 11개 기준일 일치 (아래 출처) |
| 표준시·서머타임 | 표 (timezone.js) | 1912~2000 3시간 간격 전 구간을 Node Intl(Asia/Seoul)과 대조, 겹치는 시간 외 전부 일치 |
| 음력 | 천문 계산(합삭·중기, 한국 표준시) | 설날·윤달·특정 날짜 9건 + 1901~2099 왕복 변환 |

검증 출처
- 한국천문연구원 기준 음력 달력 month2k.com (`/lunar/YYYY-MM`, `/dates/division24/2024`)
- 일본 국립천문대 2026 暦要項 (UTC+9) https://eco.mtk.nao.ac.jp/koyomi/yoko/2026/rekiyou262.html
- DateDB 만세력 (2000-01-01 己卯·丙子·戊午), 天气网 万年历 2000년 1월
- 6tail/lunar-javascript README (1986-05-29 → 음력 4월 21일, 丙寅·癸巳·癸酉·子時)

참고: **2026-11-27 은 乙巳일**(음력 10월 19일)이다. 디자인 목업의 예시 `丙午`(그리고 주간 예시 11-23 `壬寅`…)는 하루씩 밀린 값이라 실제 데이터로 바꾸면 당번이 다그닥 → 스르르로 바뀐다.

## 한계 (알고 쓰기)
- **1908-04-01 이전 출생**: 실제로는 서울 지방평균시(UTC+8:27:52)였지만 UTC+8:30으로 계산한다 (차이 2분).
- **서머타임·표준시 변경 시 겹치는 시간**(예: 1987-10-11 02:00~03:00, 1954-03-20 23:30~24:00)은 두 번 존재하는 시각이라 서머타임 쪽으로 본다.
- 북한·해외 출생은 지원하지 않는다(한국 현지 시계 기준). `fixedOffsetMinutes` 로 고정 시간대만 가능.
- **음력**: 합삭이나 중기가 자정 몇 분 이내에 걸리는 드문 해에는 KASI 역서와 하루 다를 수 있다. 1900~2100만 지원. 1912년 이전 한국 역서(시헌력 시절)는 실제 기준이 달랐을 수 있다.
- **절기 직전·직후 2시간 이내 출생**은 계산 오차(약 1분)보다 사용자가 입력한 시각 오차가 더 크다 → `notes` 로 확인 안내를 띄운다.
- 신강/신약·용신은 간이 억부 판정이다(지장간 가중은 반영, 합화·조후는 미반영). 오락용 앱 기준.
- 대운(성별 필요)은 아직 없다.
- 점수 가중치는 saju-master v0.2 검토값(docs/qa/saju-review-2026-11-27.md)이다. 바꾸면 위 보정을 다시 돌린다.

## 문구 안전 규칙
엔진이 만드는 문장(내장 문구, `why`, `talk`, 성분표 `say`, 띠별 `tip`)은 오락용이며 질병·사고·사망 예언, 투자 지시, 이별 단정을 하지 않는다. 낮은 점수 문구는 "피하는 팁 + 대신 하면 좋은 일"로 끝난다. 테스트가 금지어(사망·질병·병원·이별·이혼·주식·코인·투자·큰일 등)를 매번 검사한다.

## 띠별 분야 랭킹 (주제형 쇼츠, docs/fortune-system.md 4-6 v0.3)

생년월일 없이 띠(년지)만으로 분야별 12띠 순위나 띠마다 답 1개를 낸다. 날짜·분야가 같으면 결과도 항상 같다.

```js
import { zodiacTopicRanking, zodiacTopicWeekly, zodiacLuckyAnswer,
  ZODIAC_TOPICS_RANK, ZODIAC_TOPICS_ANSWER, ZODIAC_TOPICS_GRID } from './engine/fortune.js';

const love  = zodiacTopicRanking('2026-11-28', 'love');      // 순위형 (TOP3 + 쉬어가는 띠)
const top3  = love.filter(r => r.tier === 'top');
const rest3 = love.filter(r => r.tier === 'rest');            // r.tip, r.instead 필수 표시
const week  = zodiacTopicWeekly('2026-11-28', 'money');       // 월~일 합산 주간판
const color = zodiacLuckyAnswer('2026-11-28', 'lucky_color'); // 답형: color.dayTheme, row.main / row.point
const time  = zodiacLuckyAnswer('2026-11-28', 'contact_timing'); // 그리드형: row.answer = '15~17시'
```

- 분야 목록: `ZODIAC_TOPICS_RANK`(13개: love contact_timing money work study relation game travel_direction fandom shopping_alert speech pet_family recharge),
  `ZODIAC_TOPICS_ANSWER`(lucky_color, lucky_menu), `ZODIAC_TOPICS_GRID`(그리드 답이 있는 랭킹 분야 9개). 그 밖(overall, dream 등)은 에러.
- **랭킹 행**: `{charId, name, branch, rank, score, stars(=score), tier('top'|'mid'|'rest'), raw, tenGod, tenGodBranch, relation, keys[≤3], key(=keys[0]), keyLine('키 · 키'), tip, instead, rest?{key,tip,instead}, alertLevel?(shopping_alert·speech), answer, answerType, …}`
  - 별은 **등수 고정**: 1위 5★ / 2~4위 4★ / 5~9위 3★ / 10~12위 2★. tier: 1~3 top / 4~9 mid / 10~12 rest(쉬어가는 띠).
  - rest 행은 `key` 가 REST 키로 바뀌고 `tip`·`instead` 가 채워진다(나머지는 null).
  - 동점: raw 를 소수 3자리로 반올림한 뒤 `hash32(`${date}|${topic}|${b}`)` 오름차순 (b = 지지 index 0~11).
  - shopping_alert·speech 의 별은 **안전도**. 경보 표시는 `alertLevel = 6 − 별`.
- **답형(lucky_color / lucky_menu)** 행: `{charId, name, branch, element(도움 오행 H1), reasonKey, main, answer(=main), direction, point?·pointElement?(컬러), taste?(메뉴)}`.
  같은 H1 그룹 안의 `main` 은 항상 서로 다르다(offset + 3k mod 8). `dayTheme` = 6띠 이상이 같은 H1이면 그 오행 id, 아니면 null.
- **그리드 답 (4-6-6a, 초안 — saju-master 검토 전)**: 랭킹 행의 `answer`
  | 분야 | answerType | answer 예 | 추가 필드 |
  |---|---|---|---|
  | contact_timing · game · study · fandom | `time` | `15~17시` (띠와 육합·삼합인 07~23시 시진, 그날 일진과 합이면 우선·충이면 뒤로) | `hourBranch`, fandom 은 `answerWord`(분야 키) |
  | travel_direction | `direction` | `북쪽으로 나가 보기` / rest 띠는 `집콕` | `direction`, `goOut` |
  | shopping_alert | `badge` | `소소하게 OK` / `담아만 두기` / `오늘은 구경만` (alertLevel 1·2 / 3 / 4 → 하루 4·5·3띠) | `badgeLevel` 1~3 |
  | recharge · relation · pet_family | `word` | `낮잠 한숨`, `은사님`, `쓰담쓰담` (십신 그룹별 3후보 중 hash) | |
  | 나머지(love·money·work·speech) | `null` | `null` | |
- 4-5 `zodiacRanking` / `zodiacWeeklyRanking`(총운 띠 랭킹)은 그대로다.
