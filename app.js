/* 십이지 운세 스튜디오 — 앱 화면. 계산·문구는 engine/ (docs/fortune-system.md)
   개인정보(생년월일)는 이 기기의 localStorage 에만 저장한다. 서버 전송 없음. */
import { loadCopy, createUser, dailyFortune, weeklyFortune, profileCard, josa, CALL, LUCKY_COLORS } from './engine/fortune.js';
import { dayPillarOfDate } from './engine/manseryeok.js';
import { charOfBranch, EL_NATURE } from './engine/constants.js';

/* ---------- 캐릭터 (docs/characters-bible.md v0.2) ---------- */
const CHARS = {
  rat:     { name: '찍찍이', branch: '子', el: 'water', hex: '#D6D6DE', catch: '찍! 내가 알아봤는데~' },
  ox:      { name: '음메순', branch: '丑', el: 'earth', hex: '#E8D3B9', catch: '음메~ 천천히 가도 돼.' },
  tiger:   { name: '범찌',   branch: '寅', el: 'wood',  hex: '#FFB27A', catch: '어흥! 오늘은 질러!' },
  rabbit:  { name: '토롱이', branch: '卯', el: 'wood',  hex: '#F9D3E3', catch: '깡총, 설레는 냄새 나~' },
  dragon:  { name: '용용',   branch: '辰', el: 'earth', hex: '#BFE8D6', catch: '용용~ 스케일 키워봐!' },
  snake:   { name: '스르르', branch: '巳', el: 'fire',  hex: '#D9C6F2', catch: '스으… 내가 다 봤지.' },
  horse:   { name: '다그닥', branch: '午', el: 'fire',  hex: '#F5E1A0', catch: '다그닥! 일단 나가자!' },
  sheep:   { name: '몽글이', branch: '未', el: 'earth', hex: '#FFF4DC', catch: '메에… 오늘은 쉬어도 돼.' },
  monkey:  { name: '꾀돌',   branch: '申', el: 'metal', hex: '#E5B98A', catch: '끽끽! 좋은 수 있다?' },
  rooster: { name: '꼬꼬샤', branch: '酉', el: 'metal', hex: '#FFFBF5', catch: '꼬꼬! 오늘 컬러는 이거야.' },
  dog:     { name: '멍선생', branch: '戌', el: 'earth', hex: '#C8DCEB', catch: '멍! 친구 챙겨~' },
  pig:     { name: '꿀꿀복', branch: '亥', el: 'water', hex: '#FFCBA8', catch: '꿀꿀~ 맛있는 거 먹자.' },
};
const BY_NAME = Object.fromEntries(Object.entries(CHARS).map(([id, c]) => [c.name, id]));
const BEAD = {
  wood: '#4F9D5E', fire: '#E0574A', earth: '#F2C94C', water: '#2E3F8F',
  metal: 'linear-gradient(135deg, #F4F5F8, #B9BFCB 60%, #8E95A3)',
};
const EL_KO = { wood: '목', fire: '화', earth: '토', metal: '금', water: '수' };
const EL_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
const EL_PLATE = { wood: '#E2F4DC', fire: '#FFE1DC', earth: '#FFF1C7', metal: '#EEF0F4', water: '#DEE5F7' };
/* 행운 컬러 토큰 (docs/design-system.md 1-3, 하양 포함) */
const LUCKY = { ...LUCKY_COLORS };

/* ---------- 저장소 (이 기기에만) ---------- */
const KEY_PROFILE = 'saju.profile.v1';
const store = {
  get(k, def = null) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가(사생활 보호 모드 등) */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};
const DEFAULT_SETTINGS = { jasiMode: 'unified', longitudeCorrection: false };

/* ---------- 상태 ---------- */
let COPY = null;
let lastSettings = null;                 // '생일 다시 입력' 때 설정은 유지
let saved = store.get(KEY_PROFILE);      // { birth, settings }
let user = null, TODAY = null, WEEK = null, WEEKDATA = null, PROFILE = null;
let NEXTWEEK = null, weekNext = false;   // 주말용 '다음 주 미리 보기'
let todayStr = kstToday();

function kstToday() { return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); }
function hostOf(date) { const [y, m, d] = date.split('-').map(Number); return charOfBranch(dayPillarOfDate(y, m, d).branchIndex); }

function buildUser() {
  if (!saved) { user = null; return; }
  try {
    user = createUser(saved.birth, { ...DEFAULT_SETTINGS, ...saved.settings });
  } catch (e) {
    console.warn('저장된 생일을 읽지 못했어', e);
    user = null; saved = null; store.del(KEY_PROFILE);
  }
}
function computeAll() {
  todayStr = kstToday();
  if (!user) { TODAY = WEEKDATA = WEEK = PROFILE = null; return; }
  TODAY = dailyFortune(user, todayStr, { copy: COPY });
  // 베스트·쉬어가는 날은 오늘 포함 남은 날에서만 고른다 (docs/fortune-system.md 4)
  WEEKDATA = weeklyFortune(user, todayStr, { copy: COPY, from: todayStr });
  NEXTWEEK = null; weekNext = false;
  WEEK = WEEKDATA.days;
  PROFILE = profileCard(user);
  weekSel = Math.max(0, WEEK.findIndex(w => w.today));
}

/* ---------- 헬퍼 ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const moodFor = n => (n <= 2 ? 'worry' : n === 3 ? 'default' : n === 4 ? 'wink' : 'happy');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pickBy = (arr, seed) => { let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return arr[h % arr.length]; };

function charHTML(idOrName, { size = 72, mood = 'default', plate = '', cls = '', tiny = false } = {}) {
  const id = CHARS[idOrName] ? idOrName : BY_NAME[idOrName];
  const c = CHARS[id];
  return `<div class="char ${tiny || size < 56 ? 'tiny' : ''} ${cls}" data-id="${id}" data-mood="${mood}"
    style="--size:${size}px;--body:${c.hex};--bead:${BEAD[c.el]};--plate:${plate || 'transparent'}">
    <div class="plate"></div>
    <div class="ph" aria-hidden="true"><div class="face"><i class="eye l"></i><i class="eye r"></i><i class="cheek l"></i><i class="cheek r"></i></div><i class="bead"></i><span class="name">${c.name}</span></div>
    <img src="${frameSrc(id, mood)}" alt="${c.name}" onload="charLoaded(this)"
      onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src='characters/${id}.webp'}else this.remove()">
  </div>`;
}
function charLoaded(img) { img.parentNode.classList.add('loaded'); }
window.charLoaded = charLoaded; // 모듈 스크립트라 인라인 onload에서 쓰도록 노출
const STAR = 'M12 2.6l2.8 5.9 6.5.8-4.8 4.5 1.2 6.4L12 17.1l-5.7 3.1 1.2-6.4-4.8-4.5 6.5-.8z';
function starsHTML(n, size = 18, filled = n) {
  let s = '';
  for (let i = 1; i <= 5; i++) s += `<svg viewBox="0 0 24 24" class="${i <= filled ? 'on' : 'off'}" style="animation-delay:${i * 90}ms"><path d="${STAR}"/></svg>`;
  return `<span class="stars" role="img" aria-label="별 5개 중 ${n}개" style="--star-size:${size}px">${s}</span>`;
}
/* ---------- 표정·말하기 ----------
   표정 이미지: characters/<id>/<mood>.webp (default, happy, worry, surprise, wink, sleepy, talk-a, talk-o)
   없으면 characters/<id>.webp 한 장으로 대체된다. */
const MOODS = ['default', 'happy', 'worry', 'surprise', 'wink', 'sleepy'];
const frameSrc = (id, frame) => `characters/${id}/${MOODS.includes(frame) || frame.startsWith('talk') ? frame : 'default'}.webp`;
function setFrame(el, frame) {
  const img = el && $('img', el);
  if (img && !img.dataset.fb) img.src = frameSrc(el.dataset.id, frame);
}
function setMood(el, mood) {
  if (!el) return;
  el.dataset.mood = mood;
  if (!el.classList.contains('talking')) setFrame(el, mood);
}
/* 말하기: 입 모양 프레임(talk-a/talk-o)을 글자 수만큼 번갈아 보여 준다 */
const MOUTH = ['talk-a', 'talk-o', 'talk-a', 'rest', 'talk-o', 'talk-a', 'rest'];
function speak(el, text = '', { rate = 75, min = 900, max = 4200 } = {}) {
  if (!el) return Promise.resolve();
  clearInterval(el._talk);
  const total = Math.min(max, Math.max(min, [...text].length * rate));
  el.classList.add('talking');
  let i = 0;
  return new Promise(res => {
    el._talk = setInterval(() => {
      const f = MOUTH[i++ % MOUTH.length];
      setFrame(el, f === 'rest' ? el.dataset.mood : f);
      if (f !== 'rest') window.SFX?.blip(el.dataset.id);
    }, 115);
    setTimeout(() => { clearInterval(el._talk); el.classList.remove('talking'); setFrame(el, el.dataset.mood); res(); }, total);
  });
}
function preloadFrames(ids) {
  ids.forEach(id => [...MOODS, 'talk-a', 'talk-o'].forEach(f => { const i = new Image(); i.src = frameSrc(id, f); }));
}
/* 그림 한 장 미리 받기. 실패해도 멈추지 않게 항상 resolve (true=받음). 표정 파일이 없으면 한 장짜리로 대체 */
function preloadImg(id, frame) {
  return new Promise(res => {
    const i = new Image();
    i.onload = () => res(true);
    i.onerror = () => { if (i.dataset.fb) return res(false); i.dataset.fb = '1'; i.src = `characters/${id}.webp`; };
    i.src = frameSrc(id, frame);
  });
}
/* 여러 장을 받되 최대 ms 까지만 기다린다 */
function preloadAll(list, ms = 2500) {
  return Promise.race([Promise.all(list.map(([id, f]) => preloadImg(id, f))), sleep(ms)]);
}
const FIRST_FRAMES = ['default', 'happy', 'talk-a', 'talk-o'];
function retrigger(el, cls) {
  if (!el) return;
  el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
}
function applyLucky(el, name) {
  const l = LUCKY[name]; if (!l || !el) return;
  el.style.setProperty('--lucky-tint', l.tint); el.style.setProperty('--lucky-deep', l.deep); el.style.setProperty('--lucky-plate', l.plate);
}
const sfxOn = () => !!window.SFX?.on;
/* 효과음 버튼: 스피커 아이콘(켬)/음소거 아이콘(끔) + '효과음' 라벨. 상태는 aria-pressed (L5) */
const SND_ICON = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${on
  ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'
  : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}</svg>`;
const sndInner = () => `<span class="snd-pill">${SND_ICON(sfxOn())}<span>효과음</span></span>`;
function sndBtnHTML(id) { return `<button class="snd-btn" id="${id}" aria-pressed="${sfxOn()}" aria-label="효과음">${sndInner()}</button>`; }
function paintSnd() {
  $$('.snd-btn').forEach(b => { b.setAttribute('aria-pressed', String(sfxOn())); b.innerHTML = sndInner(); });
  $$('[data-set="sfx"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === (sfxOn() ? 'on' : 'off'))));
}
const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M21.2 12h-2.6M5.4 12H2.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8M18.5 18.5l-1.8-1.8M7.3 7.3L5.5 5.5"/><circle cx="12" cy="12" r="6.4"/></svg>';

/* ---------- 라우팅 ---------- */
const enterHooks = {};
let current = null;
function go(id) {
  if (!user && id !== 'onboarding') id = 'onboarding';
  if (!$('#' + id)) id = user ? 'today' : 'onboarding';
  if (id === 'settings' && current && current !== 'settings' && current !== 'onboarding') settingsFrom = current;
  current = id;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  $('.tabbar').classList.toggle('hidden', id === 'onboarding');
  if (id === 'onboarding') hideInstallHint();
  $('.statusbar').style.background = id === 'today' && TODAY ? LUCKY[TODAY.luckyColor].tint : '';
  $$('.tab').forEach(t => { const on = t.dataset.go === id; t.setAttribute('aria-selected', String(on)); if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  const sc = $('#' + id); sc.scrollTop = 0;
  if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
  enterHooks[id] && enterHooks[id]();
}
document.addEventListener('click', e => {
  if (e.target.closest('.snd-btn')) { e.stopPropagation(); window.SFX?.setOn(!sfxOn()); paintSnd(); return; }
  if (e.target.closest('button,.chip,[data-go]')) window.SFX?.tap();
  const b = e.target.closest('[data-go]');
  if (b) go(b.dataset.go);
});

/* =========================================================
   ① 온보딩
   ========================================================= */
// [키, 표시 이름, 범위, 캐릭터, 대표 시, 분]
const SIJIN = [
  ['야자', '자시·밤', '23~24', 'rat', 23, 30], ['조자', '자시·새벽', '00~01', 'rat', 0, 30],
  ['축', '축시', '01~03', 'ox', 2, 0], ['인', '인시', '03~05', 'tiger', 4, 0], ['묘', '묘시', '05~07', 'rabbit', 6, 0],
  ['진', '진시', '07~09', 'dragon', 8, 0], ['사', '사시', '09~11', 'snake', 10, 0], ['오', '오시', '11~13', 'horse', 12, 0],
  ['미', '미시', '13~15', 'sheep', 14, 0], ['신', '신시', '15~17', 'monkey', 16, 0], ['유', '유시', '17~19', 'rooster', 18, 0],
  ['술', '술시', '19~21', 'dog', 20, 0], ['해', '해시', '21~23', 'pig', 22, 0],
];
const THIS_YEAR = +kstToday().slice(0, 4);
const ob = { step: 0, y: null, m: null, d: null, time: null, exact: '', cal: 'solar', leap: false, err: '', made: null };
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function introLine() {
  const id = hostOf(todayStr);
  const g = COPY?.hostGreeting?.[id];
  return `${g?.length ? pickBy(g, todayStr) : `${CALL[id]} 오늘 당번은 나야.`} 생일 알려 주면 바로 봐 줄게!`;
}

function renderOnboarding() {
  const root = $('#onboarding');
  const prog = ob.step >= 1 && ob.step <= 3
    ? `<div class="ob-top"><button class="ob-back" aria-label="이전" data-ob="back">‹</button>
       <div class="ob-progress" role="progressbar" aria-label="입력 단계" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${ob.step}" aria-valuetext="${ob.step}/3 단계">${[1, 2, 3].map(i => `<i class="${i <= ob.step ? 'on' : ''}"></i>`).join('')}</div>
       <span class="caption">${ob.step}/3</span></div>` : '';
  let body = '';
  if (ob.step === 0) {
    const hid = hostOf(todayStr);
    const [, mm, dd] = todayStr.split('-').map(Number);
    body = `<div class="ob-body ob-intro">
      <span class="caption">${mm}월 ${dd}일 · 오늘의 당번 ${CHARS[hid].name}</span>
      <div class="bubble main tail-down" style="--tail-x:calc(50% - 9px)">${esc(introLine())}</div>
      ${charHTML(hid, { size: 200, mood: 'happy', plate: EL_PLATE[CHARS[hid].el], cls: 'pop bob' })}
      <p class="ob-sub" style="margin:0">질문 3개면 끝. 30초 걸려.</p>
      <p class="trust">가입 없이 무료 · 생일은 이 기기에만 저장돼요</p>
    </div>
    <div class="ob-foot"><button class="btn btn-primary" data-ob="next">시작하기</button>
      ${user ? '<button class="btn btn-ghost" data-go="today">그냥 오늘 운세로 갈게</button>' : ''}</div>`;
  } else if (ob.step === 1) {
    const years = Array.from({ length: THIS_YEAR - 1920 + 1 }, (_, i) => THIS_YEAR - i);
    // 양력은 그달 날수까지, 음력은 30일까지 보여 준다(작은달·윤달 여부는 확정 때 엔진이 검사).
    // 오늘 이후 양력 날짜는 목록에서 뺀다(음력은 확정 때 검사).
    const [, tM, tD] = todayStr.split('-').map(Number);
    const solarThisYear = ob.cal === 'solar' && ob.y === THIS_YEAR;
    const maxM = solarThisYear ? tM : 12;
    if (ob.m != null && ob.m > maxM) ob.m = maxM;
    // 연·월을 아직 안 골랐으면 일 목록은 넉넉히(31일, 2월은 29일) 보여 준다.
    const maxD = ob.cal === 'lunar' ? 30
      : ob.m == null ? 31
      : Math.min(daysIn(ob.y ?? 2000, ob.m), solarThisYear && ob.m === tM ? tD : 31);
    if (ob.d != null && ob.d > maxD) ob.d = maxD;
    const dateReady = ob.y != null && ob.m != null && ob.d != null;
    const opt = (v, sel) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${v}</option>`;
    const ph = (label, sel) => `<option value="" disabled ${sel == null ? 'selected' : ''}>${label}</option>`;
    body = `<div class="ob-body">
      <h1 class="ob-q">언제 태어났어?</h1>
      <p class="ob-sub">태어난 날로 너를 지켜 줄 수호 캐릭터가 정해져.</p>
      <div class="seg" role="group" aria-label="달력 종류" style="margin-bottom:12px">
        <button aria-pressed="${ob.cal === 'solar'}" data-cal="solar">양력</button>
        <button aria-pressed="${ob.cal === 'lunar'}" data-cal="lunar">음력</button>
      </div>
      <div class="date-row">
        <div class="field"><label for="obY">년</label><select id="obY" class="${ob.y == null ? 'empty' : ''}">${ph('년', ob.y)}${years.map(y => opt(y, ob.y)).join('')}</select></div>
        <div class="field"><label for="obM">월</label><select id="obM" class="${ob.m == null ? 'empty' : ''}">${ph('월', ob.m)}${Array.from({ length: maxM }, (_, i) => opt(i + 1, ob.m)).join('')}</select></div>
        <div class="field"><label for="obD">일</label><select id="obD" class="${ob.d == null ? 'empty' : ''}">${ph('일', ob.d)}${Array.from({ length: maxD }, (_, i) => opt(i + 1, ob.d)).join('')}</select></div>
      </div>
      ${ob.cal === 'lunar' ? `<label class="leap-row"><input type="checkbox" id="obLeap" ${ob.leap ? 'checked' : ''}> 윤달이야</label>` : ''}
      <p class="note">주민등록상 생일은 대부분 양력이야. 헷갈리면 양력으로 두고 나중에 바꿔도 돼.</p>
    </div>
    <div class="ob-foot">
      ${dateReady ? '' : `<p class="foot-hint" id="obDateHint">${['년', '월', '일'].filter((_, i) => [ob.y, ob.m, ob.d][i] == null).join('·')}을 골라 주면 다음으로 갈 수 있어</p>`}
      <button class="btn btn-primary" data-ob="next" ${dateReady ? '' : 'disabled aria-describedby="obDateHint"'}>다음</button></div>`;
  } else if (ob.step === 2) {
    body = `<div class="ob-body">
      <h1 class="ob-q">몇 시쯤 태어났어?</h1>
      <p class="ob-sub">2시간 단위면 충분해. 몰라도 괜찮아.</p>
      <div class="time-grid">
        ${SIJIN.map(([k, label, t, id]) => `<button class="chip" aria-pressed="${ob.time === k}" data-time="${k}"><b>${label}</b><small>${t}시 · ${CHARS[id].name}</small></button>`).join('')}
        <button class="chip unknown" aria-pressed="${ob.time === '모름'}" data-time="모름"><b>잘 모르겠어</b><small>시간 빼고 볼게 · 조금 덜 자세해</small></button>
      </div>
      <div class="field exact-time" style="margin-top:12px"><label for="obExact">정확한 시각을 알면 (선택)</label>
        <input id="obExact" type="time" value="${esc(ob.exact)}" ${ob.time === '모름' ? 'disabled' : ''}></div>
      <p class="note">밤 11시~새벽 1시(자시)에 태어났다면 앱마다 날짜 계산이 다를 수 있어. 기준은 나중에 설정(톱니)에서 바꿀 수 있어.</p>
    </div>
    <div class="ob-foot"><button class="btn btn-primary" data-ob="next" ${ob.time || ob.exact ? '' : 'disabled'}>다음</button></div>`;
  } else if (ob.step === 3) {
    const tLabel = ob.exact ? ob.exact : ob.time === '모름' ? '시간 모름' : SIJIN.find(s => s[0] === ob.time)?.[1];
    body = `<div class="ob-body">
      <h1 class="ob-q">이대로 볼까?</h1>
      <p class="ob-sub">${ob.cal === 'lunar' ? `음력${ob.leap ? '(윤달)' : ''}` : '양력'} ${ob.y}년 ${ob.m}월 ${ob.d}일 · ${esc(tLabel)}</p>
      ${ob.err ? `<p class="note err" role="alert">${esc(ob.err)}</p>
      <button class="btn btn-ghost" data-ob="toDate">날짜 고치러 가기</button>` : ''}
      <div class="mystery" aria-hidden="true"><div class="orb mini"><span>?</span></div></div>
      <p class="mystery-cap">이 구슬 안에 너를 지켜 줄 수호 캐릭터가 기다리고 있어</p>
      <p class="note">고칠 게 있으면 위의 ‹ 버튼으로 돌아가면 돼.</p>
      <p class="trust">가입 없이 무료 · 생일은 이 기기에만 저장돼요</p>
    </div>
    <div class="ob-foot"><button class="btn btn-primary" data-ob="finish">내 수호 캐릭터 만나기</button></div>`;
  } else {
    const u = ob.made, A = u.analysis, gid = A.guardianId, dEl = u.saju.pillars.day.stemEl;
    body = `<div class="ob-body reveal">
      <span class="caption" id="revealCap">태어난 날의 기운(일주)을 읽는 중…</span>
      <div class="orb-wrap" id="orbWrap">
        <div class="orb" id="orb"><i class="half l"></i><i class="half r"></i></div>
        ${charHTML(gid, { size: 190, mood: 'happy', plate: EL_PLATE[CHARS[gid].el] })}
      </div>
      <div class="reveal-info" id="revealInfo">
        <div class="bubble tail-up main" style="font-size:18px;line-height:26px">${esc(revealLine(gid))}</div>
        <div class="reveal-meta">
          <span class="chip chip-sm chip-el el-${dEl}">타고난 기운 ${EL_NATURE[dEl]}(${EL_KO[dEl]}) · 일주 ${A.dayPillar}</span>
          <span class="chip chip-sm">띠 배지 · ${A.zodiac}</span>
        </div>
        <p class="caption" style="margin:0">당번은 매일 바뀌어도, 수호 캐릭터는 늘 네 편이야.</p>
      </div>
    </div>
    <div class="ob-foot"><button class="btn btn-primary" id="obDone" data-go="today" disabled>오늘 운세 보러 가기</button>
      <button class="btn btn-ghost" data-ob="restart">처음부터 다시</button></div>`;
  }
  root.innerHTML = `<div class="ob">${prog}${body}</div>`;
  if (ob.step === 0) setTimeout(() => speak($('#onboarding .ob-intro .char'), introLine()), 500);
  if (ob.step === 4) playReveal();
}
const revealLine = gid => `${CHARS[gid].catch} 나는 네 수호 캐릭터 ${josa(CHARS[gid].name, '이야/야')}!`;

async function playReveal() {
  const orb = $('#orb'), wrap = $('#orbWrap');
  // 구슬이 흔들리는 동안 공개용 그림을 받는다. 다 받거나 2.5초가 지나면 깬다(오프라인·실패여도 진행).
  const ready = ob.ready ?? Promise.resolve();
  await sleep(300); orb.classList.add('wait');
  await Promise.all([ready, sleep(900)]);
  if (!orb.isConnected) return; // 그사이 다른 화면으로 갔으면 그만
  orb.classList.remove('wait'); orb.classList.add('crack');
  window.SFX?.reveal();
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('i'); s.className = 'sparkle';
    const a = (i / 10) * Math.PI * 2; s.style.setProperty('--dx', Math.cos(a) * 100 + 'px'); s.style.setProperty('--dy', Math.sin(a) * 100 + 'px');
    s.style.left = 'calc(50% - 6px)'; s.style.top = 'calc(50% - 6px)'; wrap.appendChild(s);
    requestAnimationFrame(() => s.classList.add('go'));
  }
  await sleep(200); $('.char', wrap)?.classList.add('show');
  await sleep(500); $('#revealInfo')?.classList.add('show');
  speak($('.char', wrap), revealLine(ob.made.analysis.guardianId));
  const cap = $('#revealCap'); if (cap) cap.textContent = '찾았다! 너를 지켜 줄 친구야';
  const done = $('#obDone'); if (done) done.disabled = false;
}

function finishOnboarding() {
  if (ob.y == null || ob.m == null || ob.d == null) { ob.step = 1; renderOnboarding(); return; }
  const sj = SIJIN.find(s => s[0] === ob.time);
  const birth = { year: ob.y, month: ob.m, day: ob.d, calendar: ob.cal };
  if (ob.cal === 'lunar') birth.isLeapMonth = ob.leap;
  if (ob.exact) { const [h, mi] = ob.exact.split(':').map(Number); birth.hour = h; birth.minute = mi; }
  else if (sj) { birth.hour = sj[4]; birth.minute = sj[5]; }
  else birth.timeUnknown = true;
  const settings = { ...DEFAULT_SETTINGS, ...(saved?.settings ?? lastSettings ?? {}) };
  try {
    const u = createUser(birth, settings);
    const sd = u.saju.solarDate;
    const iso = `${sd.year}-${String(sd.month).padStart(2, '0')}-${String(sd.day).padStart(2, '0')}`;
    if (iso > todayStr) throw new RangeError('아직 오지 않은 날짜야. 생일을 다시 골라 줘.');
    ob.made = u;
  } catch (e) {
    ob.err = e instanceof RangeError ? e.message : '날짜를 다시 확인해 줘';
    renderOnboarding(); return;
  }
  ob.err = '';
  // H1: 공개에 쓰는 수호 캐릭터 프레임을 먼저 받고(최대 2.5초 기다림), 이어서 오늘 화면 첫 프레임도 받아 둔다
  const gid = ob.made.analysis.guardianId;
  ob.ready = preloadAll(['happy', 'talk-a', 'talk-o'].map(f => [gid, f]), 2500)
    .then(() => {
      const hid = hostOf(todayStr);
      preloadAll([...new Set([hid, gid])].flatMap(id => FIRST_FRAMES.map(f => [id, f])), 8000);
    });
  saved = { birth, settings };
  store.set(KEY_PROFILE, saved);
  user = ob.made;
  computeAll(); renderAll();
  ob.step = 4; renderOnboarding();
}

$('#onboarding').addEventListener('click', e => {
  const t = e.target.closest('[data-ob],[data-time],[data-cal]');
  if (!t) return;
  if (t.dataset.time) { ob.time = t.dataset.time; ob.exact = ''; renderOnboarding(); return; } // 시진 칩 vs 정확한 시각: 마지막에 고른 쪽이 이긴다
  if (t.dataset.cal) { ob.cal = t.dataset.cal; ob.err = ''; renderOnboarding(); return; }
  const a = t.dataset.ob;
  if (a === 'finish') { finishOnboarding(); return; }
  if (a === 'next') {
    if (ob.step === 1 && (ob.y == null || ob.m == null || ob.d == null)) return; // 생년월일을 다 골라야 다음으로
    ob.step = Math.min(3, ob.step + 1);
  }
  if (a === 'back') ob.step = Math.max(0, ob.step - 1);
  if (a === 'toDate') { ob.step = 1; ob.err = ''; }
  if (a === 'restart') { ob.step = 0; ob.time = null; ob.exact = ''; ob.err = ''; }
  renderOnboarding();
});
$('#onboarding').addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'obY' || id === 'obM' || id === 'obD') {
    ob[id.slice(2).toLowerCase()] = e.target.value === '' ? null : +e.target.value;
    renderOnboarding();
    $('#' + id)?.focus(); // 다시 그려도 키보드 위치 유지
  }
  if (id === 'obLeap') { ob.leap = e.target.checked; ob.err = ''; }
  if (id === 'obExact') { ob.exact = e.target.value; if (ob.exact) ob.time = null; renderOnboarding(); } // 마지막에 고른 쪽이 이긴다
});
enterHooks.onboarding = () => { if (ob.step === 4 && !ob.made) ob.step = 0; renderOnboarding(); };

/* =========================================================
   ② 오늘의 운세
   ========================================================= */
let talkIdx = 0;
const missionKey = () => `saju.missions.${todayStr}`;
/* M4: 오늘 화면에 늘 보이는 내 수호 캐릭터 한마디 (오늘 제일 좋은 분야 카드로 안내) */
function guardStripHTML(d) {
  const g = d.guardianId;
  const SKIP = new Set(['overall', 'shopping_alert', 'speech', 'lucky_menu', 'lucky_color']); // "제일 좋아"가 어색한 카드
  let bi = -1;
  d.cards.forEach((c, i) => { if (!SKIP.has(c.category) && (bi < 0 || c.score > d.cards[bi].score)) bi = i; });
  if (bi < 0) bi = 0;
  const best = d.cards[bi];
  const say = `${CALL[g]} 오늘은 ${josa(best.label, '이/가')} 제일 좋아!`;
  return `<button class="guard-strip" data-guard-card="${bi}" aria-label="내 수호 캐릭터 ${esc(d.guardian)}: ${esc(say)} ${esc(best.label)} 카드 보기">
    ${charHTML(g, { size: 40, mood: 'wink', plate: EL_PLATE[CHARS[g].el] })}
    <span class="gs-txt"><small>내 수호 캐릭터 ${esc(d.guardian)}</small><b>${esc(say)}</b></span><span class="gs-go" aria-hidden="true">›</span>
  </button>`;
}
function renderToday() {
  const d = TODAY;
  const root = $('#today');
  if (!d) { root.innerHTML = ''; return; }
  applyLucky(root, d.luckyColor);
  const done = new Set(store.get(missionKey(), []));
  root.innerHTML = `
  <div class="today-hero">
    <div class="today-head">
      <div class="date-chip">${esc(d.dateLabel)}<span>${d.dayPillar}일</span></div>
      <div class="head-tools">${sndBtnHTML('sndToday')}<button class="icon-btn" data-go="settings" aria-label="설정">${GEAR}</button></div>
    </div>
    <div class="hero-stage">
      <div class="bubble main tail-down hero-bubble" id="heroBubble" style="--tail-x:calc(50% - 9px)">${esc(d.overall.message)}</div>
      ${charHTML(d.hostId, { size: 176, mood: 'default', plate: LUCKY[d.luckyColor].plate, cls: 'bob' })}
      <div class="hero-meta">
        <span id="heroStars">${starsHTML(d.overall.score, 32, 0)}</span>
        <span class="kw-chip">${esc(d.overall.keyword)}</span>
      </div>
      ${guardStripHTML(d)}
    </div>
  </div>
  <div class="quick">
    <button class="chip" id="qWhy" aria-pressed="false">왜 이 별점이야?</button>
    <button class="chip" id="qMore" aria-pressed="false">${talkIdx >= d.talk.length ? '다 들었어' : '더 듣기'}</button>
    <button class="chip" id="qMission">오늘 미션</button>
  </div>
  <div class="why" id="why">
    ${esc(d.why.text)}
    <small class="why-terms">어려운 말로는: 오늘 ${d.why.dayPillar}일 × 내 일주 ${d.why.myDayPillar} · ${esc(d.why.terms ?? '')}</small>
  </div>
  <div class="convo" id="convo">${d.talk.slice(0, talkIdx).map(talkRow).join('')}</div>
  <div class="deck-head"><span class="section-title" style="margin:0">분야별 카드</span><span class="caption">밀어서 넘기고, 탭해서 뒤집기</span></div>
  <div class="deck" id="deck">
    ${d.cards.map((c, i) => cardHTML(c, i, done.has(c.category))).join('')}
  </div>
  <div class="dots" id="deckDots">${d.cards.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>
  <div class="lucky-row">
    <div class="lucky-box"><small>행운 컬러</small><b><i class="swatch"></i>${esc(d.luckyColor)}</b></div>
    <div class="lucky-box"><small>행운 시간</small><b>${esc(d.luckyTime)}</b></div>
  </div>
  <div class="caution">조심할 것 · ${esc(d.caution)}</div>
  <p class="caption disclaimer">재미로 보는 운세이고 의료·법률·투자 판단의 근거가 아니에요.</p>
  ${visitLineHTML()}`;
  bindToday();
}
function talkRow(t) {
  return `<div class="convo-row">${charHTML(t.who, { size: 40, plate: '#fff' })}
    <div class="bubble tail-left"><span class="who">${esc(t.who)}</span>${esc(t.text)}</div></div>`;
}
function cardHTML(c, i, checked = false) {
  const id = c.characterId || BY_NAME[c.character], ch = CHARS[id];
  const soft = `color-mix(in srgb, ${ch.hex} 55%, #fff)`;
  return `<div class="card-slot ${i === 0 ? 'center' : ''}">
    <div class="card" role="button" tabindex="0" aria-pressed="false" aria-expanded="false" aria-label="${esc(c.label)} 카드, 탭해서 뒤집기" data-i="${i}">
      <div class="face-side face-front">
        <span class="chip chip-sm chip-el el-${ch.el} cat-label">${ch.name}</span>
        ${charHTML(id, { size: 104, mood: moodFor(c.score), plate: soft })}
        <div class="field-name">${esc(c.label)}</div>
        ${starsHTML(c.score, 20)}
        <p class="summary">${esc(c.summary)}</p>
        ${c.hiddenLuck ? '<span class="chip chip-sm">숨은 행운 +1</span>' : ''}
        <span class="hint">탭해서 뒤집기 ↻</span>
      </div>
      <div class="face-side face-back">
        <div class="back-head">${charHTML(id, { size: 40, mood: moodFor(c.score), plate: soft })}${ch.name}${starsHTML(c.score, 14)}</div>
        <div class="lines">${c.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>
        <div class="mission">
          <div class="m-txt"><small>오늘의 미션</small><b>${esc(c.mission)}</b></div>
          <button class="check" aria-pressed="${checked}" aria-label="미션 완료 표시" data-cat="${c.category}">✓</button>
        </div>
      </div>
    </div>
  </div>`;
}
const heroChar = () => $('#today .hero-stage .char');

async function playStars() {
  const wrap = $('#heroStars'); if (!wrap || !TODAY) return;
  const n = TODAY.overall.score;
  wrap.innerHTML = starsHTML(n, 32, 0);
  setMood(heroChar(), 'sleepy');
  await sleep(350);
  const svgs = $$('svg', wrap);
  for (let i = 0; i < n; i++) {
    svgs[i].classList.replace('off', 'on');
    svgs[i].style.animation = 'none'; void svgs[i].offsetWidth; svgs[i].style.animation = 'pop 360ms var(--ease-pop) both';
    setMood(heroChar(), moodFor(i + 1));
    window.SFX?.star(i);
    await sleep(220);
  }
  await sleep(200);
  speak(heroChar(), TODAY.overall.message);
}

let heroTimer;
function heroReact(mood, text, ms = 2200) {
  const c = heroChar(), b = $('#heroBubble');
  if (!c || !b) return;
  setMood(c, mood); retrigger(c, 'wobble');
  if (text) { b.textContent = text; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; speak(c, text); }
  clearTimeout(heroTimer);
  heroTimer = setTimeout(() => { setMood(heroChar(), moodFor(TODAY.overall.score)); const hb = $('#heroBubble'); if (text && hb) hb.textContent = TODAY.overall.message; }, ms);
}

function bindToday() {
  $('#qWhy').onclick = e => {
    const open = $('#why').classList.toggle('open'); e.currentTarget.setAttribute('aria-pressed', String(open));
  };
  $('#qMore').onclick = async e => {
    const btn = e.currentTarget, TALK = TODAY.talk;
    if (talkIdx >= TALK.length || btn.dataset.busy) return;
    btn.dataset.busy = '1'; btn.setAttribute('aria-pressed', 'true');
    const convo = $('#convo');
    while (talkIdx < TALK.length) {
      const typing = document.createElement('div'); typing.className = 'convo-row';
      typing.innerHTML = `${charHTML(TALK[talkIdx].who, { size: 40, plate: '#fff' })}<span class="typing"><i></i><i></i><i></i></span>`;
      convo.appendChild(typing); typing.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      await sleep(650);
      const said = TALK[talkIdx];
      typing.outerHTML = talkRow(said); talkIdx++;
      await speak($('#convo .convo-row:last-child .char'), said.text, { max: 2600 });
      await sleep(150);
    }
    btn.textContent = '다 들었어'; delete btn.dataset.busy;
  };
  $('#qMission').onclick = () => {
    const deck = $('#deck');
    deck.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const first = $('.card', deck);
    deck.scrollTo({ left: 0, behavior: 'smooth' });
    setTimeout(() => setFlipped(first, true), 450);
  };

  $('#today .guard-strip').onclick = e => {
    const i = +e.currentTarget.dataset.guardCard, d = $('#deck'), s = $$('.card-slot', d)[i];
    d.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (s) d.scrollTo({ left: s.offsetLeft + s.offsetWidth / 2 - d.clientWidth / 2, behavior: 'smooth' });
    speak($('#today .guard-strip .char'), e.currentTarget.querySelector('b').textContent);
  };
  const deck = $('#deck');
  function setFlipped(card, on) { card.classList.toggle('flipped', on); card.setAttribute('aria-pressed', String(on)); card.setAttribute('aria-expanded', String(on)); }
  deck.addEventListener('click', e => {
    if (deck.dataset.moved === '1') return;
    const chk = e.target.closest('.check');
    if (chk) {
      e.stopPropagation();
      const on = chk.getAttribute('aria-pressed') !== 'true';
      chk.setAttribute('aria-pressed', String(on));
      const done = new Set(store.get(missionKey(), []));
      on ? done.add(chk.dataset.cat) : done.delete(chk.dataset.cat);
      store.set(missionKey(), [...done]);
      if (on) {
        window.SFX?.check();
        heroReact('happy', `${CALL[TODAY.hostId]} 미션 하나 클리어!`);
        toast(`미션 완료! ${josa(TODAY.host, '이/가')} 신났어`);
      }
      return;
    }
    const card = e.target.closest('.card'); if (!card) return;
    setFlipped(card, !card.classList.contains('flipped'));
    window.SFX?.flip();
    if (card.classList.contains('flipped')) { heroReact('surprise', null, 600); setTimeout(maybeShowInstall, 1500); } // 첫 운세를 본 뒤 홈 화면 추가 안내
  });
  deck.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) { e.preventDefault(); e.target.click(); }
  });
  const slots = $$('.card-slot', deck), dots = $$('#deckDots i');
  deck.addEventListener('scroll', () => {
    const mid = deck.scrollLeft + deck.clientWidth / 2;
    let best = 0, dist = Infinity;
    slots.forEach((s, i) => { const d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid); if (d < dist) { dist = d; best = i; } });
    slots.forEach((s, i) => s.classList.toggle('center', i === best));
    dots.forEach((d, i) => d.classList.toggle('on', i === best));
  }, { passive: true });
  let sx = 0, sl = 0, down = false;
  deck.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    down = true; sx = e.clientX; sl = deck.scrollLeft; deck.dataset.moved = '0';
  });
  deck._move = e => {
    if (!down) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 6) { deck.dataset.moved = '1'; deck.classList.add('dragging'); }
    deck.scrollLeft = sl - dx;
  };
  deck._up = () => {
    if (!down) return; down = false;
    if (deck.classList.contains('dragging')) {
      deck.classList.remove('dragging');
      const i = $$('.card-slot', deck).findIndex(s => s.classList.contains('center'));
      const s = slots[i]; deck.scrollTo({ left: s.offsetLeft + s.offsetWidth / 2 - deck.clientWidth / 2, behavior: 'smooth' });
    }
    setTimeout(() => { deck.dataset.moved = '0'; }, 0);
  };
}
// 덱 드래그용 전역 리스너는 한 번만 (다시 그려도 쌓이지 않게)
window.addEventListener('pointermove', e => { const d = $('#deck'); d && d._move && d._move(e); });
window.addEventListener('pointerup', () => { const d = $('#deck'); d && d._up && d._up(); });
enterHooks.today = () => { playStars(); installOnRevisit(); };

/* =========================================================
   ③ 이번 주
   ========================================================= */
let weekSel = 0;
const dayMood = w => (w.care ? 'sleepy' : w.best ? 'happy' : moodFor(w.score));
const shownWeek = () => (weekNext && NEXTWEEK ? NEXTWEEK : WEEKDATA);
function nextMonday() { const t = Date.parse(WEEKDATA.end + 'T00:00:00Z') + 86400000; return new Date(t).toISOString().slice(0, 10); }
function renderWeek() {
  if (!WEEKDATA) { $('#week').innerHTML = ''; return; }
  const W = shownWeek(), days = W.days;
  const best = days.find(w => w.best), care = days.find(w => w.care);
  const left = WEEKDATA.days.filter(w => !w.past).length; // 오늘 포함 남은 날
  const canPeek = left <= 2;
  if (!canPeek) weekNext = false;
  $('#week').innerHTML = `
  <div class="week-head">
    <div><div class="section-title" style="margin:0">${weekNext ? '다음 주 미리 보기' : '이번 주 운세'}</div><span class="caption">${esc(W.label)}</span></div>
    ${canPeek ? `<button class="chip week-peek" data-week="${weekNext ? 'this' : 'next'}">${weekNext ? '‹ 이번 주' : '다음 주 미리 보기 ›'}</button>` : ''}
  </div>
  ${!weekNext && canPeek ? `<p class="week-note">이번 주는 ${left === 1 ? '오늘 하루' : '이틀'} 남았어. 다음 주 흐름도 미리 볼 수 있어!</p>` : ''}
  <div class="week-grid" role="group" aria-label="7일 캘린더">
    ${days.map((w, i) => `<button class="day ${w.best ? 'best' : ''} ${w.care ? 'care' : ''} ${w.today ? 'today' : ''} ${w.past ? 'past' : ''}" aria-pressed="${i === weekSel}" data-day="${i}"
        aria-label="${w.md} ${w.wd}요일${w.past ? '(지난 날)' : ''}, ${w.host} 당번, 별 5개 중 ${w.score}개${w.best ? ', 베스트 데이' : ''}${w.care ? ', 쉬어가는 날' : ''}">
      ${w.today ? '<span class="tag">오늘</span>' : w.best ? '<span class="tag">베스트</span>' : w.care ? '<span class="tag">쉼</span>' : ''}
      ${w.best ? '<i class="shine"></i>' : ''}
      <span class="wd">${w.wd}</span><span class="dd">${w.dd}</span>
      ${charHTML(w.hostId, { size: 34, mood: dayMood(w), tiny: true })}
      <span class="minibar">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= w.score ? 'on' : ''}"></i>`).join('')}</span>
    </button>`).join('')}
  </div>
  <div class="day-detail" id="dayDetail"></div>
  <div class="week-pick ${care ? '' : 'single'}">
    <div class="pick best">${charHTML(best.hostId, { size: 44, mood: 'happy', plate: '#fff' })}<div><small>${weekNext ? '다음 주 베스트' : '베스트 데이'}</small><b>${best.md} ${best.wd}</b><span>${esc(best.tip)}</span></div></div>
    ${care ? `<div class="pick care">${charHTML(care.hostId, { size: 44, mood: 'sleepy', plate: '#fff' })}<div><small>쉬어가는 날</small><b>${care.md} ${care.wd}</b><span>${esc(care.tip)}</span></div></div>` : ''}
  </div>
  <div class="trend">
    <div class="caption" style="margin-bottom:4px">별 흐름</div>
    ${trendSVG(days)}
  </div>`;
  renderDayDetail();
}
function renderDayDetail() {
  const w = shownWeek().days[weekSel];
  const el = $('#dayDetail');
  el.innerHTML = `${charHTML(w.hostId, { size: 76, mood: dayMood(w), plate: '#FFF3E4', cls: 'pop' })}
    <div style="flex:1;min-width:0">
      <div class="dt">${w.md} ${w.wd} · ${w.gz}일 · 당번 ${w.host}${w.past ? ' · 지난 날' : ''}</div>
      <div class="line">${esc(w.line)}</div>
      ${starsHTML(w.score, 16)}
      <div class="tip" style="margin-top:6px">${esc(w.tip)}</div>
    </div>`;
  retrigger(el, 'pop');
}
function trendSVG(WEEK) {
  const W = 320, H = 96, px = i => 22 + i * ((W - 44) / 6), py = s => H - 20 - (s - 1) * 15;
  const pts = WEEK.map((w, i) => `${px(i)},${py(w.score)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="7일 별 흐름 그래프">
    ${[1, 2, 3, 4, 5].map(s => `<line x1="12" x2="${W - 12}" y1="${py(s)}" y2="${py(s)}" stroke="#F0E2D0" stroke-width="1"/>`).join('')}
    <polyline points="${pts}" fill="none" stroke="#6E5F5A" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${WEEK.map((w, i) => `<circle cx="${px(i)}" cy="${py(w.score)}" r="${w.today ? 7 : 5}" fill="#FFC94D" stroke="${w.today ? '#3B2F2F' : '#C98A10'}" stroke-width="2"/>
      <text x="${px(i)}" y="${H - 2}" text-anchor="middle" font-size="11" fill="#6E5F5A">${w.wd}</text>`).join('')}
  </svg>`;
}
$('#week').addEventListener('click', e => {
  const t = e.target.closest('[data-week]');
  if (t) {
    weekNext = t.dataset.week === 'next';
    if (weekNext && !NEXTWEEK) NEXTWEEK = weeklyFortune(user, nextMonday(), { copy: COPY, today: todayStr });
    weekSel = weekNext ? 0 : Math.max(0, WEEK.findIndex(w => w.today));
    renderWeek();
    $('#week .week-peek')?.focus();
    return;
  }
  const d = e.target.closest('[data-day]'); if (!d) return;
  weekSel = +d.dataset.day;
  $$('#week .day').forEach((b, i) => b.setAttribute('aria-pressed', String(i === weekSel)));
  renderDayDetail();
});

/* =========================================================
   ④ 내 사주 성분표 + 설정
   ========================================================= */
const PILLAR_EASY = { '시주': '태어난 시', '일주(나)': '태어난 날', '월주': '태어난 달', '년주': '태어난 해' };
function renderProfile() {
  const p = PROFILE;
  if (!p) { $('#profile').innerHTML = ''; return; }
  const meEl = p.pillars.find(x => x.me).stem[1];
  $('#profile').innerHTML = `
  <div class="week-head"><div class="section-title" style="margin:0">내 사주 성분표</div></div>
  <div class="passport">
    <div class="pp-top">
      ${charHTML(p.guardianId, { size: 112, mood: 'happy', plate: EL_PLATE[CHARS[p.guardianId].el], cls: 'bob' })}
      <div>
        <div class="label">내 수호 캐릭터</div>
        <div class="nm">${p.guardian}</div>
        <div class="pp-tags">
          <span class="chip chip-sm chip-el el-${meEl}">태어난 날 ${p.dayPillar}</span>
          <span class="chip chip-sm">띠 · ${p.zodiac}</span>
        </div>
      </div>
    </div>
    <div class="pillars">
      ${p.pillars.map(x => `<div class="pillar ${x.me ? 'me' : ''}"><small>${PILLAR_EASY[x.label] ?? x.label}<em>${x.label.replace('(나)', '·나')}</em></small>
        <div class="gz"><span class="el-${x.stem[1]}">${x.stem[0]}</span><span class="el-${x.branch[1]}">${x.branch[0]}</span></div></div>`).join('')}
    </div>
  </div>
  <div class="radar-card">
    <div class="caption" style="padding:2px 4px 0">내 기운 성분 (${p.total}글자 중)</div>
    ${radarSVG(p.elements)}
    <div class="el-bars">
      ${Object.entries(p.elements).map(([k, v]) => `<div class="el-bar">
        <span class="chip chip-sm chip-el el-${k}" style="justify-content:center">${EL_KO[k]} ${EL_HANJA[k]}</span>
        <span class="track"><span class="fill" style="width:${v / p.total * 100}%;background:var(--${k}-d);opacity:.55"></span></span>
        <span class="cnt">${v}/${p.total}</span></div>`).join('')}
    </div>
    <p class="caption" style="margin:8px 4px 0">기운 균형 · ${p.strength} · 도움 되는 기운 ${esc(p.yongsinLabel)} · 행운 컬러 ${esc(p.luckyColor)}</p>
  </div>
  <div class="guard-say">${charHTML(p.guardianId, { size: 44, mood: 'wink', plate: EL_PLATE[CHARS[p.guardianId].el] })}<div class="bubble tail-left">${esc(p.say)}</div></div>
  ${p.timeUnknown ? '<p class="caption" style="margin-top:14px">태어난 시간을 몰라서 시간은 빼고 계산했어(시주 제외, 6글자).</p>' : ''}
  ${p.notes?.length ? `<p class="caption" style="margin-top:6px">${p.notes.map(esc).join(' · ')}</p>` : ''}
  <button class="btn btn-secondary to-settings" data-go="settings">${GEAR}설정 · 생일 다시 입력</button>
  <p class="caption disclaimer">재미로 보는 운세이고 의료·법률·투자 판단의 근거가 아니에요. 생일 정보는 이 기기에만 저장돼요.</p>`;
}

/* =========================================================
   ⑦ 설정 (오늘 화면 톱니·성분표에서 들어옴. 설정 UI는 여기 한 곳)
   ========================================================= */
let settingsFrom = 'today';
// 배포 직후 브라우저가 예전 index.html(설정 화면 없음)을 캐시에서 줄 수 있어서, 없으면 만든다
if (!$('#settings')) {
  const sec = document.createElement('section');
  sec.className = 'screen'; sec.id = 'settings'; sec.setAttribute('aria-label', '설정');
  $('.screens').appendChild(sec);
}
function renderSettings() {
  if (!saved) { $('#settings').innerHTML = ''; return; }
  const st = { ...DEFAULT_SETTINGS, ...saved.settings };
  const seg = (key, opts, label) => `<div class="seg seg-sm" role="group" aria-label="${label}">${opts.map(([v, l]) => `<button data-set="${key}" data-val="${v}" aria-pressed="${String(v) === String(key === 'sfx' ? (sfxOn() ? 'on' : 'off') : st[key])}">${l}</button>`).join('')}</div>`;
  $('#settings').innerHTML = `
  <div class="set-head"><button class="ob-back" data-act="back" aria-label="뒤로">‹</button><div class="section-title" style="margin:0">설정</div></div>
  <div class="settings">
    <div class="set-row"><span>효과음</span>${seg('sfx', [['on', '켬'], ['off', '끔']], '효과음')}</div>
    <div class="set-row"><span>밤 11시~새벽 1시 출생<small>날짜를 넘기는 기준(자시)</small></span>${seg('jasiMode', [['unified', '밤 11시부터'], ['split', '자정부터']], '자시 기준')}</div>
    <div class="set-row"><span>태어난 곳 시간 보정<small>서울 기준 약 32분 늦춰 계산(경도 보정)</small></span>${seg('longitudeCorrection', [['false', '끔'], ['true', '켬']], '경도 보정')}</div>
    <button class="btn btn-secondary" data-act="reset" style="width:100%;margin-top:12px">생일 다시 입력</button>
  </div>
  <p class="caption disclaimer">재미로 보는 운세이고 의료·법률·투자 판단의 근거가 아니에요. 생일 정보는 이 기기에만 저장돼요. 방문자 수는 GoatCounter로 쿠키 없이 익명으로 세요(생일 정보는 보내지 않아요).</p>`;
}
enterHooks.settings = () => renderSettings();
$('#settings').addEventListener('click', e => {
  if (e.target.closest('[data-act="back"]')) { go(settingsFrom); return; }
  const b = e.target.closest('[data-set]');
  if (b) {
    const k = b.dataset.set, v = b.dataset.val;
    if (k === 'sfx') { window.SFX?.setOn(v === 'on'); paintSnd(); return; }
    saved.settings = { ...DEFAULT_SETTINGS, ...saved.settings, [k]: k === 'longitudeCorrection' ? v === 'true' : v };
    store.set(KEY_PROFILE, saved);
    buildUser(); computeAll(); renderAll();
    $(`#settings [data-set="${k}"][data-val="${v}"]`)?.focus(); // 다시 그려도 키보드 위치 유지
    toast('설정을 바꿨어. 운세를 다시 계산했어');
    return;
  }
  if (e.target.closest('[data-act="reset"]')) {
    if (!confirm('저장된 생일을 지우고 처음부터 다시 입력할까?')) return;
    store.del(KEY_PROFILE);
    const b = saved?.birth;
    lastSettings = saved?.settings ?? lastSettings; saved = null; user = null;
    // 생일 다시 입력: 고치기 쉽게 전에 넣은 날짜는 채워 두고, 시간은 새로 고른다
    Object.assign(ob, { step: 1, time: null, exact: '', err: '', made: null,
      y: b?.year ?? null, m: b?.month ?? null, d: b?.day ?? null, cal: b?.calendar ?? 'solar', leap: !!b?.isLeapMonth });
    computeAll(); renderAll(); go('onboarding');
  }
});
function radarSVG(vals) {
  const keys = ['wood', 'fire', 'earth', 'metal', 'water'];
  const cx = 150, cy = 140, R = 96, max = Math.max(4, ...Object.values(vals));
  const ang = i => (-90 + i * 72) * Math.PI / 180;
  const pt = (i, r) => [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r];
  const mid = (i, r) => { const a = (-90 + i * 72 + 36) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  const edge = R * Math.cos(Math.PI / 5);
  const wedges = keys.map((k, i) => {
    const a = mid(i - 1, edge), b = pt(i, R), c = mid(i, edge);
    return `<polygon points="${cx},${cy} ${a} ${b} ${c}" fill="var(--${k})" opacity=".55"/>`;
  }).join('');
  const rings = [1, 2, 3, 4].map(l => `<polygon points="${keys.map((_, i) => pt(i, R * l / 4)).join(' ')}" fill="none" stroke="#F0E2D0" stroke-width="1.5"/>`).join('');
  const spokes = keys.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, R)[0]}" y2="${pt(i, R)[1]}" stroke="#F0E2D0" stroke-width="1.5"/>`).join('');
  const poly = keys.map((k, i) => pt(i, R * Math.max(vals[k], .3) / max)).join(' ');
  const dots = keys.map((k, i) => { const [x, y] = pt(i, R * Math.max(vals[k], .3) / max); return `<circle cx="${x}" cy="${y}" r="5" fill="var(--${k}-d)" stroke="#fff" stroke-width="2"/>`; }).join('');
  const labels = keys.map((k, i) => {
    const [x, y] = pt(i, R + 22);
    return `<text x="${x}" y="${y + 5}" text-anchor="middle" font-family="Jua, sans-serif" font-size="15" fill="var(--${k}-d)">${EL_KO[k]} ${EL_HANJA[k]}</text>`;
  }).join('');
  return `<svg viewBox="0 0 300 275" role="img" aria-label="오행 레이더 차트: ${keys.map(k => `${EL_KO[k]} ${vals[k]}`).join(', ')}">
    ${wedges}${rings}${spokes}
    <polygon class="radar-poly" points="${poly}" fill="rgba(255,255,255,.6)" stroke="#3B2F2F" stroke-width="2.5" stroke-linejoin="round"/>
    ${dots}${labels}
  </svg>`;
}
enterHooks.profile = () => renderProfile();

/* =========================================================
   ⑤ 공유 카드
   ========================================================= */
let shareColor = null;
const APP_URL = 'jikhyun.github.io/zodiac-fortune'; // 카드에 적는 공개 주소 (개인 정보 없음)
/* 공유 카드는 수호 캐릭터가 주인공: 당번의 첫 감탄사를 수호 캐릭터 말투로 바꾼다 */
function guardianMessage(d) {
  const m = d.overall.message, pre = CALL[d.hostId] + ' ';
  return m.startsWith(pre) ? `${CALL[d.guardianId]} ${m.slice(pre.length)}` : m;
}
function renderShare() {
  const d = TODAY;
  if (!d) { $('#share').innerHTML = ''; return; }
  if (!shareColor || !LUCKY[shareColor]) shareColor = d.luckyColor;
  $('#share').innerHTML = `
  <div class="week-head"><div class="section-title" style="margin:0">공유 카드</div></div>
  <div class="share-wrap">
    <div class="share-card" id="shareCard" aria-label="공유 카드 미리보기: 내 수호 캐릭터 ${esc(d.guardian)}, 오늘 당번 ${esc(d.host)}">
      <div class="sc-top">
        <div class="sc-date">${esc(d.shareDate)}<br>${d.dayPillar}일</div>
        <div class="sc-host">${charHTML(d.hostId, { size: 34, mood: 'default', plate: '#fff', tiny: true })}<span>오늘 당번<br><b>${esc(d.host)}</b></span></div>
      </div>
      <div class="sc-kw">${esc(d.overall.keyword)}</div>
      ${starsHTML(d.overall.score, 22)}
      <div class="sc-char">${charHTML(d.guardianId, { size: 132, mood: 'happy', cls: 'bob' })}</div>
      <div class="sc-guard">내 수호 캐릭터 <b>${esc(d.guardian)}</b></div>
      <div class="sc-bubble">${esc(guardianMessage(d))}</div>
      <div class="sc-grid">
        <div class="sc-cell"><small>행운 컬러</small><b id="scColor">${esc(d.luckyColor)}</b></div>
        <div class="sc-cell"><small>행운 시간</small><b>${esc(d.luckyTime)}</b></div>
        <div class="sc-cell"><small>오늘의 미션</small><b>${esc(d.cards[0].mission)}</b></div>
        <div class="sc-cell"><small>조심할 것</small><b>${esc(d.caution)}</b></div>
      </div>
      <div class="sc-brand">십이지 운세 스튜디오<span>${APP_URL}</span></div>
    </div>
    <div class="caption">카드 배경 색 고르기</div>
    <div class="color-pick" role="group" aria-label="배경 색">
      ${Object.entries(LUCKY).map(([k, v]) => `<button aria-label="${k}" aria-pressed="${k === shareColor}" data-color="${k}" style="background:${v.plate}"></button>`).join('')}
    </div>
    <div class="share-actions">
      <button class="btn btn-secondary" data-act="save">이미지 저장</button>
      <button class="btn btn-primary" data-act="share">공유하기</button>
    </div>
  </div>`;
  applyLucky($('#shareCard'), shareColor);
}
$('#share').addEventListener('click', async e => {
  const c = e.target.closest('[data-color]');
  if (c) {
    shareColor = c.dataset.color; applyLucky($('#shareCard'), shareColor);
    $$('#share [data-color]').forEach(b => b.setAttribute('aria-pressed', String(b === c)));
    retrigger($('#shareCard .sc-char .char'), 'wobble');
  }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  if (a.dataset.act === 'save') {
    try { await saveShareImage(); toast('이미지를 저장했어'); } catch (err) { console.warn(err); toast('이미지를 만들지 못했어'); }
  } else {
    await shareText();
  }
});

function shareMessage() {
  const d = TODAY;
  return `[${d.dateLabel} 오늘의 운세] 내 수호 캐릭터 ${d.guardian} · ${'★'.repeat(d.overall.score)}${'☆'.repeat(5 - d.overall.score)} ${d.overall.keyword}\n${guardianMessage(d)}\n행운 컬러 ${d.luckyColor} · 행운 시간 ${d.luckyTime} (오늘 당번 ${d.host})\n너의 수호 캐릭터도 만나 봐!`;
}
async function shareText() {
  const url = location.origin + location.pathname; // 개인 정보 없는 앱 주소만
  const text = shareMessage();
  if (navigator.share) {
    try { await navigator.share({ title: '십이지 운세 스튜디오', text, url }); return; }
    catch (err) { if (err && err.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('운세를 복사했어. 붙여 넣어 공유해 줘'); }
  catch { toast('공유를 지원하지 않는 브라우저야'); }
}

/* 공유 카드를 1080×1920 PNG로 그린다 */
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function wrapLines(ctx, text, maxW, maxLines = 3) {
  const out = []; let line = '';
  for (const ch of [...String(text)]) {
    if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch.trimStart(); if (out.length === maxLines) break; }
    else line += ch;
  }
  if (out.length < maxLines && line) out.push(line);
  return out;
}
const loadFrame = (id, f) => loadImg(frameSrc(id, f)).catch(() => loadImg(`characters/${id}.webp`)).catch(() => null);
/* 1080×1920 카드: 주인공은 수호 캐릭터, 당번은 오른쪽 위에 작게. 생년월일·내 사주 글자는 넣지 않는다 */
async function drawShareCanvas() {
  const d = TODAY, L = LUCKY[shareColor] || LUCKY[d.luckyColor];
  const W = 1080, H = 1920;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  try { await document.fonts.ready; } catch { /* */ }
  const DISP = '"Jua", "Gowun Dodum", sans-serif', BODY = '"Gowun Dodum", sans-serif';
  const [gImg, hImg] = await Promise.all([loadFrame(d.guardianId, 'happy'), loadFrame(d.hostId, 'default')]);
  ctx.fillStyle = L.tint; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = L.plate; ctx.beginPath(); ctx.arc(W / 2, 760, 380, 0, Math.PI * 2); ctx.fill();
  // 위: 날짜(왼쪽) + 오늘 당번(오른쪽, 작게)
  ctx.textAlign = 'left'; ctx.fillStyle = '#6E5F5A'; ctx.font = `40px ${BODY}`;
  ctx.fillText(d.shareDate, 80, 130); ctx.fillText(`${d.dayPillar}일`, 80, 182);
  const hx = W - 80 - 300, hy = 80;
  ctx.fillStyle = 'rgba(255,255,255,.85)'; roundRect(ctx, hx, hy, 300, 120, 60); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx + 60, hy + 60, 48, 0, Math.PI * 2); ctx.fill();
  if (hImg) ctx.drawImage(hImg, hx + 10, hy + 10, 100, 100);
  ctx.fillStyle = '#6E5F5A'; ctx.font = `28px ${BODY}`; ctx.fillText('오늘 당번', hx + 124, hy + 50);
  ctx.fillStyle = '#3B2F2F'; ctx.font = `40px ${DISP}`; ctx.fillText(d.host, hx + 124, hy + 96);
  // 키워드 + 별
  ctx.textAlign = 'center'; ctx.fillStyle = '#3B2F2F'; ctx.font = `150px ${DISP}`; ctx.fillText(d.overall.keyword, W / 2, 370);
  const star = new Path2D(STAR);
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.translate(W / 2 - 5 * 36 + i * 72, 405); ctx.scale(3, 3);
    ctx.fillStyle = i < d.overall.score ? '#FFC94D' : 'rgba(59,47,47,.15)'; ctx.fill(star); ctx.restore();
  }
  // 주인공: 내 수호 캐릭터
  if (gImg) ctx.drawImage(gImg, W / 2 - 280, 490, 560, 560);
  ctx.font = `44px ${DISP}`;
  const gl = `내 수호 캐릭터 ${d.guardian}`, gw = ctx.measureText(gl).width + 80;
  ctx.fillStyle = '#3B2F2F'; roundRect(ctx, W / 2 - gw / 2, 1060, gw, 80, 40); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(gl, W / 2, 1115);
  ctx.font = `52px ${DISP}`;
  const msg = wrapLines(ctx, guardianMessage(d), 860, 2);
  const by = 1170, bh = 60 + msg.length * 66;
  ctx.fillStyle = '#fff'; roundRect(ctx, 80, by, W - 160, bh, 36); ctx.fill();
  ctx.fillStyle = '#3B2F2F'; msg.forEach((l, i) => ctx.fillText(l, W / 2, by + 80 + i * 66));
  const cells = [['행운 컬러', d.luckyColor], ['행운 시간', d.luckyTime], ['오늘의 미션', d.cards[0].mission], ['조심할 것', d.caution]];
  const gy = by + bh + 36, cw = (W - 160 - 24) / 2, ch = 172;
  cells.forEach(([k, v], i) => {
    const x = 80 + (i % 2) * (cw + 24), y = gy + Math.floor(i / 2) * (ch + 24);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; roundRect(ctx, x, y, cw, ch, 28); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#6E5F5A'; ctx.font = `30px ${BODY}`; ctx.fillText(k, x + 30, y + 48);
    ctx.fillStyle = '#3B2F2F'; ctx.font = `40px ${DISP}`;
    wrapLines(ctx, v, cw - 60, 2).forEach((l, j) => ctx.fillText(l, x + 30, y + 102 + j * 46));
  });
  // 아래: 앱 이름 + 웹 주소
  ctx.textAlign = 'center'; ctx.fillStyle = '#6E5F5A';
  ctx.font = `36px ${DISP}`; ctx.fillText('십이지 운세 스튜디오', W / 2, H - 100);
  ctx.font = `32px ${BODY}`; ctx.fillText(APP_URL, W / 2, H - 52);
  return cv;
}
async function saveShareImage() {
  const cv = await drawShareCanvas();
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  if (!blob) throw new Error('toBlob 실패');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `운세-${todayStr}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
enterHooks.share = () => renderShare();

/* =========================================================
   ⑥ 홈 화면 추가 안내 (한 번만)
   ========================================================= */
const KEY_A2HS = 'saju.a2hs.v1', KEY_FIRST = 'saju.firstDay.v1';
let deferredInstall = null, a2hsShownThisSession = false;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
window.addEventListener('appinstalled', () => { store.set(KEY_A2HS, 'installed'); hideInstallHint(); });
const isStandalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch { return false; } };
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function maybeShowInstall() {
  if (!user || !TODAY || current !== 'today' || isStandalone() || a2hsShownThisSession || store.get(KEY_A2HS)) return;
  a2hsShownThisSession = true;
  store.set(KEY_A2HS, 'shown'); // 한 번 보여 주면 다시 안 띄운다
  const g = TODAY.guardianId;
  const how = deferredInstall ? '<button class="btn btn-primary a2hs-go" data-a2hs="install">홈 화면에 추가</button>'
    : isIOS() ? '<p class="a2hs-how">아래 <b>공유 버튼</b> → <b>홈 화면에 추가</b>를 눌러 줘</p>'
    : '<p class="a2hs-how">브라우저 메뉴에서 <b>홈 화면에 추가</b>(앱 설치)를 눌러 줘</p>';
  const el = document.createElement('div');
  el.className = 'a2hs'; el.id = 'a2hs'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '홈 화면 추가 안내');
  el.innerHTML = `${charHTML(g, { size: 48, mood: 'wink', plate: EL_PLATE[CHARS[g].el] })}
    <div class="a2hs-body"><p class="a2hs-say">${esc(CALL[g])} 홈 화면에 두면 매일 1초 만에 열려!</p>${how}</div>
    <button class="a2hs-x" data-a2hs="close" aria-label="안내 닫기">×</button>`;
  $('.phone').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
}
function hideInstallHint() { const el = $('#a2hs'); if (el) { el.classList.remove('show'); setTimeout(() => el.remove(), 260); } }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a2hs]'); if (!b) return;
  if (b.dataset.a2hs === 'install' && deferredInstall) {
    const p = deferredInstall; deferredInstall = null;
    try { p.prompt(); const r = await p.userChoice; if (r?.outcome === 'accepted') store.set(KEY_A2HS, 'installed'); } catch { /* */ }
  }
  hideInstallHint();
});
/* 두 번째 날 방문이면 오늘 화면에서 안내 */
function installOnRevisit() {
  const first = store.get(KEY_FIRST);
  if (!first) { store.set(KEY_FIRST, todayStr); return; }
  if (first < todayStr) setTimeout(maybeShowInstall, 3000);
}

/* ---------- 전체 다시 그리기 ---------- */
function renderAll() {
  talkIdx = 0;
  const hid = TODAY ? TODAY.hostId : hostOf(todayStr);
  $('#tabTodayIco').innerHTML = charHTML(hid, { size: 30, tiny: true });
  renderToday(); renderWeek(); renderProfile(); renderShare(); renderSettings();
  const sb = $('#sbSnd'); if (sb) sb.innerHTML = sndBtnHTML('sndBtn');
  paintSnd();
}

/* 상태바 시계 (데스크톱 미리보기용; 모바일·설치 앱에서는 CSS로 숨김) */
function tickClock() { const c = $('#sbClock'); if (c) { const n = new Date(); c.textContent = `${n.getHours()}:${String(n.getMinutes()).padStart(2, '0')}`; } }

/* 날이 바뀌면 다시 계산 */
function checkNewDay() {
  if (kstToday() === todayStr) return;
  computeAll(); renderAll(); loadVisits();
  if (current === 'today') playStars();
  if (current === 'onboarding') renderOnboarding();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkNewDay(); });
setInterval(() => { tickClock(); checkNewDay(); }, 30000);

/* ---------- 오늘 방문자 수 (GoatCounter 공개 카운터, 최대 4시간 늦게 반영) ---------- */
let VISITS = null; // {date, count}
function visitLineHTML() {
  return VISITS && VISITS.date === todayStr ? `<p class="caption visit-count">👀 오늘 방문자 <b>${esc(VISITS.count)}</b>명</p>` : '';
}
async function loadVisits() {
  if (!/^https?:$/.test(location.protocol) || /^(localhost|127\.)/.test(location.hostname)) return;
  const date = todayStr;
  try {
    const r = await fetch(`https://zodiac-fortune.goatcounter.com/counter/TOTAL.json?start=${date}&end=${date}`, { cache: 'no-store' });
    if (!r.ok) return;
    const j = await r.json();
    if (!j || j.count == null || /^0$/.test(String(j.count).trim())) return; // 0명은 숨김
    VISITS = { date, count: String(j.count) };
    if (TODAY) renderToday();
  } catch { /* 네트워크 실패 시 표시 안 함 */ }
}

/* ---------- 시작 ---------- */
async function start() {
  COPY = await loadCopy();
  // 지난 날짜의 미션 체크 기록은 지운다
  try { Object.keys(localStorage).filter(k => k.startsWith('saju.missions.') && k !== missionKey()).forEach(k => localStorage.removeItem(k)); } catch { /* */ }
  buildUser();
  computeAll();
  if (user) preloadFrames([TODAY.hostId, TODAY.guardianId]);
  else preloadFrames([hostOf(todayStr)]);
  renderAll();
  renderOnboarding();
  tickClock();
  loadVisits();
  const want = location.hash.slice(1);
  go(user ? (want && want !== 'onboarding' ? want : 'today') : 'onboarding');
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== current) go(h); });
}
start();
