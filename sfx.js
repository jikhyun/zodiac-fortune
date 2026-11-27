/* 캐릭터 효과음 (Web Audio로 즉석 합성 — 음원 파일·라이선스 없음)
   - SFX.blip(id): 말할 때 입 프레임마다 짧은 옹알이. 캐릭터마다 음높이·음색이 다르다.
   - SFX.star(i), SFX.flip(), SFX.check(), SFX.reveal(), SFX.tap()
   - 켜고 끄기: SFX.setOn(bool) → localStorage 'sfx' 에 저장. 기본 켬, 작은 볼륨.
   - 브라우저 정책상 첫 터치 뒤에만 소리가 난다. (iOS는 무음 스위치를 따른다) */
(function () {
  // 캐릭터별 목소리: 기본 음(Hz), 파형, 음 흔들림 폭, 길이(ms)
  const VOICE = {
    rat:     { f: 980, w: 'triangle', v: 0.18, d: 55 },  // 찍찍이: 높고 빠름
    ox:      { f: 300, w: 'sine',     v: 0.08, d: 95 },  // 음메순: 낮고 느긋
    tiger:   { f: 520, w: 'square',   v: 0.14, d: 65 },  // 범찌: 힘차게
    rabbit:  { f: 880, w: 'sine',     v: 0.22, d: 70 },  // 토롱이: 통통 튀게
    dragon:  { f: 440, w: 'triangle', v: 0.12, d: 85 },  // 용용: 몽글몽글
    snake:   { f: 620, w: 'sine',     v: 0.06, d: 90 },  // 스르르: 매끄럽게
    horse:   { f: 700, w: 'triangle', v: 0.16, d: 60 },  // 다그닥: 경쾌
    sheep:   { f: 560, w: 'sine',     v: 0.10, d: 110 }, // 몽글이: 졸린 듯 길게
    monkey:  { f: 820, w: 'square',   v: 0.20, d: 50 },  // 꾀돌: 재잘재잘
    rooster: { f: 1040, w: 'triangle', v: 0.15, d: 55 }, // 꼬꼬샤: 높고 또렷
    dog:     { f: 400, w: 'triangle', v: 0.10, d: 80 },  // 멍선생: 듬직
    pig:     { f: 360, w: 'sine',     v: 0.16, d: 85 },  // 꿀꿀복: 동글동글
  };
  let ctx = null, master = null;
  // 저장소가 막힌 환경(쿠키 차단·일부 인앱 브라우저)에서도 SFX가 만들어지도록 감싼다
  const readPref = () => { try { return window.localStorage.getItem('sfx'); } catch { return null; } };
  const writePref = v => { try { window.localStorage.setItem('sfx', v); } catch { /* 저장 불가: 이번 실행 동안만 유지 */ } };
  let on = readPref() !== 'off';
  const VOL = 0.18;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = VOL; master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // 첫 사용자 동작에서 오디오 잠금 해제
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    window.addEventListener(ev, () => { if (on) ensure(); }, { once: true, passive: true }));

  function tone({ f, f2 = f, w = 'sine', d = 80, at = 0, g = 0.6 }) {
    if (!on || !ensure() || ctx.state !== 'running') return;
    const t = ctx.currentTime + at / 1000, dur = d / 1000;
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = w; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.008);
    v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(v); v.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  let last = 0;
  const SFX = {
    get on() { return on; },
    setOn(v) { on = !!v; writePref(on ? 'on' : 'off'); if (on) { ensure(); SFX.tap(); } },
    blip(id) {
      const p = VOICE[id] || VOICE.horse;
      const r = 1 + (Math.random() * 2 - 1) * p.v;           // 음절마다 살짝 다른 높이
      const up = Math.random() < 0.35;                       // 가끔 끝을 올려 귀엽게
      tone({ f: p.f * r, f2: p.f * r * (up ? 1.18 : 0.9), w: p.w, d: p.d, g: p.w === 'square' ? 0.18 : 0.45 });
    },
    star(i = 0) { tone({ f: 660 * Math.pow(1.122, i), f2: 990 * Math.pow(1.122, i), w: 'triangle', d: 110, g: 0.5 }); },
    flip() { tone({ f: 380, f2: 760, w: 'sine', d: 90, g: 0.35 }); },
    tap() { const n = performance.now(); if (n - last < 60) return; last = n; tone({ f: 600, f2: 520, w: 'sine', d: 45, g: 0.25 }); },
    check() { [784, 988, 1319].forEach((f, i) => tone({ f, w: 'triangle', d: 140, at: i * 80, g: 0.45 })); },
    reveal() {
      tone({ f: 200, f2: 90, w: 'triangle', d: 160, g: 0.5 });                       // 구슬 깨짐
      [1047, 1319, 1568, 2093].forEach((f, i) => tone({ f, w: 'sine', d: 220, at: 180 + i * 70, g: 0.3 })); // 반짝
    },
  };
  window.SFX = SFX;
})();
