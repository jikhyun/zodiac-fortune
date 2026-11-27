/** 공통 상수 — 천간·지지·오행·캐릭터 (docs/characters-bible.md 와 동일) */

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
export const BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];

export const ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water'];
export const EL_KO = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
export const EL_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
export const EL_NATURE = { wood: '나무', fire: '불', earth: '흙', metal: '쇠', water: '물' };

/** 천간 오행 (index = 천간 index) */
export const STEM_EL = ['wood', 'wood', 'fire', 'fire', 'earth', 'earth', 'metal', 'metal', 'water', 'water'];
/** 지지 오행 */
export const BRANCH_EL = ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water'];
/** 지지 본기(정기) 천간 index: 子癸 丑己 寅甲 卯乙 辰戊 巳丙 午丁 未己 申庚 酉辛 戌戊 亥壬 */
export const BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];

/** 지지 index → 캐릭터 */
export const CHAR_IDS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'sheep', 'monkey', 'rooster', 'dog', 'pig'];
export const CHARS = {
  rat: { name: '찍찍이', branch: '子', el: 'water', catch: '찍! 내가 알아봤는데~' },
  ox: { name: '음메순', branch: '丑', el: 'earth', catch: '음메~ 천천히 가도 돼.' },
  tiger: { name: '범찌', branch: '寅', el: 'wood', catch: '어흥! 오늘은 질러!' },
  rabbit: { name: '토롱이', branch: '卯', el: 'wood', catch: '깡총, 설레는 냄새 나~' },
  dragon: { name: '용용', branch: '辰', el: 'earth', catch: '용용~ 스케일 키워봐!' },
  snake: { name: '스르르', branch: '巳', el: 'fire', catch: '스으… 내가 다 봤지.' },
  horse: { name: '다그닥', branch: '午', el: 'fire', catch: '다그닥! 일단 나가자!' },
  sheep: { name: '몽글이', branch: '未', el: 'earth', catch: '메에… 오늘은 쉬어도 돼.' },
  monkey: { name: '꾀돌', branch: '申', el: 'metal', catch: '끽끽! 좋은 수 있다?' },
  rooster: { name: '꼬꼬샤', branch: '酉', el: 'metal', catch: '꼬꼬! 오늘 컬러는 이거야.' },
  dog: { name: '멍선생', branch: '戌', el: 'earth', catch: '멍! 친구 챙겨~' },
  pig: { name: '꿀꿀복', branch: '亥', el: 'water', catch: '꿀꿀~ 맛있는 거 먹자.' },
};
export const charOfBranch = bi => CHAR_IDS[((bi % 12) + 12) % 12];

/** 2시간 시진 (지지 index 순). 표시용 범위 */
export const SIJIN_RANGE = ['23~01시', '01~03시', '03~05시', '05~07시', '07~09시', '09~11시', '11~13시', '13~15시', '15~17시', '17~19시', '19~21시', '21~23시'];

/** 12절(節): 월지 시작점 황경. 寅월 = 입춘 315° */
export const JIE = [
  { name: '입춘', hanja: '立春', lon: 315, branch: 2 },
  { name: '경칩', hanja: '驚蟄', lon: 345, branch: 3 },
  { name: '청명', hanja: '淸明', lon: 15, branch: 4 },
  { name: '입하', hanja: '立夏', lon: 45, branch: 5 },
  { name: '망종', hanja: '芒種', lon: 75, branch: 6 },
  { name: '소서', hanja: '小暑', lon: 105, branch: 7 },
  { name: '입추', hanja: '立秋', lon: 135, branch: 8 },
  { name: '백로', hanja: '白露', lon: 165, branch: 9 },
  { name: '한로', hanja: '寒露', lon: 195, branch: 10 },
  { name: '입동', hanja: '立冬', lon: 225, branch: 11 },
  { name: '대설', hanja: '大雪', lon: 255, branch: 0 },
  { name: '소한', hanja: '小寒', lon: 285, branch: 1 },
];

/** 행운 컬러 이름(오행별)과 디자인 토큰 (docs/design-system.md 1-3) */
export const LUCKY_COLOR_BY_EL = { wood: '초록', fire: '빨강', earth: '노랑', metal: '하양', water: '남색' };
export const LUCKY_COLORS = {
  빨강: { tint: '#FFE1DC', deep: '#C0392B', plate: '#FFC6BC' },
  초록: { tint: '#E2F4DC', deep: '#2F7340', plate: '#C5E8BA' },
  노랑: { tint: '#FFF1C7', deep: '#8A5F0E', plate: '#FBE09A' },
  하양: { tint: '#EEF0F4', deep: '#5E6676', plate: '#DADEE6' },
  남색: { tint: '#DEE5F7', deep: '#2E3F8F', plate: '#C3CFEF' },
  분홍: { tint: '#FFE3EE', deep: '#A33A66', plate: '#F9C9DC' },
};

export const WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
export const WEEKDAY_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/**
 * 지장간 비율 (월률분야 일수 / 30). [천간 index, 비율] 목록. 강약·용신 세력 계산에만 쓴다.
 * 출처: docs/fortune-system.md 3절 (v0.2)
 */
export const BRANCH_HIDDEN = [
  [[8, 0.33], [9, 0.67]],            // 子 壬 癸
  [[9, 0.30], [7, 0.10], [5, 0.60]], // 丑 癸 辛 己
  [[4, 0.23], [2, 0.23], [0, 0.54]], // 寅 戊 丙 甲
  [[0, 0.33], [1, 0.67]],            // 卯 甲 乙
  [[1, 0.30], [9, 0.10], [4, 0.60]], // 辰 乙 癸 戊
  [[4, 0.23], [6, 0.23], [2, 0.54]], // 巳 戊 庚 丙
  [[2, 0.33], [5, 0.30], [3, 0.37]], // 午 丙 己 丁
  [[3, 0.30], [1, 0.10], [5, 0.60]], // 未 丁 乙 己
  [[4, 0.23], [8, 0.23], [6, 0.54]], // 申 戊 壬 庚
  [[6, 0.33], [7, 0.67]],            // 酉 庚 辛
  [[7, 0.30], [3, 0.10], [4, 0.60]], // 戌 辛 丁 戊
  [[4, 0.23], [0, 0.23], [8, 0.54]], // 亥 戊 甲 壬
];
