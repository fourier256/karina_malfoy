'use strict';
/* audio.js — window.GameAudio : BGM · SFX 사운드 엔진.
 *
 *  - assets/json/audio.json 이 단일 설정 원천 (BGM/SFX 파일 경로 · 기본 볼륨 · 배경→BGM 매핑).
 *  - 브라우저 자동재생 제한: 첫 포인터/키 입력에서 언락하고, 그 전에 요청된 BGM 은 언락 즉시 시작한다.
 *  - BGM: HTMLAudioElement 2대로 크로스페이드(기본 650ms), loop=true.
 *        같은 곡을 다시 요청하면 처음부터 다시 틀지 않는다.
 *        전투/특수 BGM 은 lock 으로 잠가 두어, 그동안의 set_background 가 덮어쓰지 못하게 한다.
 *        unlockBgm() 하면 잠금 전 문맥 BGM(desiredBgm)으로 돌아간다.
 *  - SFX: 이름별 풀(최대 4) 재생 + 같은 이름 연타 방지 쿨다운(기본 60ms).
 *  - 음소거/볼륨: localStorage 'karina.malfoy.audio.v1' (세이브 키 karina.save.v2 / karina.meta.v1 와 분리).
 *  - 탭 비활성화(hidden) 시 BGM 일시정지, 복귀 시 이어 재생.
 *  - 캔버스 HUD 토글: 최상단 중앙(상단 두 카드 사이 빈칸)에 작은 금장 알약 버튼. 클릭=음소거 토글. (M 키도 토글)
 */
(function (global) {
  const CONFIG_URL = 'assets/json/audio.json';
  const LS_FALLBACK = 'karina.malfoy.audio.v1';
  const MAX_SFX_POOL = 4;

  let cfg = null;
  let cfgReady = false;
  let cfgPromise = null;

  const prefs = { muted: false, bgmVolume: null, sfxVolume: null };
  let unlocked = false;          // 사용자 제스처를 받았는가
  let hiddenPaused = false;      // 탭 비활성으로 BGM 을 멈춰 둔 상태인가

  // ── BGM 크로스페이드 덱 ─────────────────────────────────────────────
  const decks = [
    { el: null, key: null, frac: 0, target: 0 },
    { el: null, key: null, frac: 0, target: 0 },
  ];
  let activeDeck = 0;
  let currentBgm = null;         // 지금 재생(또는 언락 대기) 중인 곡 키
  let desiredBgm = null;         // 잠금 중에도 기억해 두는 문맥 BGM
  let locked = false;
  let lockKey = null;
  let pendingOnBg = null;        // 설정 로드 전에 들어온 onBackground 요청
  let fadeRaf = null;

  // ── SFX 풀 ───────────────────────────────────────────────────────────
  const sfxPool = {};
  const sfxLast = {};

  // ── HUD 토글 버튼 (논리 1080×1920 좌표) ─────────────────────────────
  const TOGGLE = { x: 456, y: 18, w: 168, h: 60 };
  let togglePressed = false;

  function clamp01(v) { v = Number(v); return !(v > 0) ? 0 : (v > 1 ? 1 : v); }
  function nowMs() { return (global.performance && performance.now) ? performance.now() : Date.now(); }
  function ver() { return (global.BUILD_TAG ? ('?v=' + encodeURIComponent(global.BUILD_TAG)) : ''); }

  // ── 설정 로드 ────────────────────────────────────────────────────────
  function ensureConfig() {
    if (cfgPromise) return cfgPromise;
    const f = global.fetch || fetch;
    cfgPromise = Promise.resolve().then(function () { return f(CONFIG_URL, { cache: 'no-cache' }); })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        cfg = j;
        cfgReady = true;
        loadPrefs();
        applyPending();
        return cfg;
      })
      .catch(function (err) {
        console.warn('[audio] audio.json 로드 실패 — 무음 모드로 계속:', err && err.message || err);
        cfg = { bgm: {}, sfx: {}, bgToBgm: {}, ending: {}, combat: {}, defaultBgmVolume: 0.5, defaultSfxVolume: 0.75 };
        cfgReady = true;
        loadPrefs();
        return cfg;
      });
    return cfgPromise;
  }

  function applyPending() {
    if (pendingOnBg) {
      const p = pendingOnBg; pendingOnBg = null;
      onBackground(p[0], p[1]);
    }
  }

  // ── 환경설정 저장 ────────────────────────────────────────────────────
  function lsKey() { return (cfg && cfg.storageKey) || LS_FALLBACK; }
  function loadPrefs() {
    try {
      const raw = global.localStorage && localStorage.getItem(lsKey());
      if (!raw) return;
      const j = JSON.parse(raw);
      if (j && typeof j === 'object') {
        prefs.muted = !!j.muted;
        prefs.bgmVolume = (j.bgmVolume == null || isNaN(Number(j.bgmVolume))) ? null : clamp01(j.bgmVolume);
        prefs.sfxVolume = (j.sfxVolume == null || isNaN(Number(j.sfxVolume))) ? null : clamp01(j.sfxVolume);
      }
    } catch (e) {}
  }
  function savePrefs() {
    try {
      if (!global.localStorage) return;
      localStorage.setItem(lsKey(), JSON.stringify({
        muted: prefs.muted, bgmVolume: prefs.bgmVolume, sfxVolume: prefs.sfxVolume,
      }));
    } catch (e) {}
  }

  function effectiveBgmVolume() {
    const b = (prefs.bgmVolume != null) ? prefs.bgmVolume : (cfg ? Number(cfg.defaultBgmVolume) : 0.5);
    return clamp01(isNaN(b) ? 0.5 : b);
  }
  function effectiveSfxVolume() {
    const s = (prefs.sfxVolume != null) ? prefs.sfxVolume : (cfg ? Number(cfg.defaultSfxVolume) : 0.75);
    return clamp01(isNaN(s) ? 0.75 : s);
  }
  function trackVolume(key) {
    const spec = cfg && cfg.bgm && cfg.bgm[key];
    return (spec && spec.volume != null) ? Number(spec.volume) : 1;
  }

  // ── BGM 엔진 ────────────────────────────────────────────────────────
  function makeDeckEl(key) {
    const spec = cfg.bgm[key];
    const el = new Audio(spec.file + ver());
    el.preload = 'auto';
    el.loop = true;
    el.volume = 0;
    return el;
  }

  function applyDeckVolumes() {
    const muted = prefs.muted;
    const base = effectiveBgmVolume();
    for (const d of decks) {
      if (!d.el) continue;
      const v = muted ? 0 : clamp01(base * trackVolume(d.key) * d.frac);
      try { d.el.volume = v; } catch (e) {}
    }
  }

  function stopFade() { if (fadeRaf) { cancelAnimationFrame(fadeRaf); fadeRaf = null; } }

  function stepFade(ms) {
    fadeRaf = null;
    const dt = ms || 16;
    let moving = false;
    for (const d of decks) {
      if (!d.el) continue;
      if (d.frac < d.target) { d.frac = Math.min(d.target, d.frac + dt / fadeDur); moving = true; }
      else if (d.frac > d.target) { d.frac = Math.max(d.target, d.frac - dt / fadeDur); moving = true; }
      if (d.frac <= 0.0001 && d.target <= 0 && d.el && !d.el.paused) { try { d.el.pause(); } catch (e) {} }
    }
    applyDeckVolumes();
    if (moving && typeof requestAnimationFrame === 'function') {
      const t0 = nowMs();
      fadeRaf = requestAnimationFrame(function () { stepFade(Math.min(80, nowMs() - t0)); });
    }
  }
  let fadeDur = 650;
  function runFade() {
    stopFade();
    if (typeof requestAnimationFrame !== 'function') { // rAF 없는 환경(헤드리스 최소 모드) 폴백
      for (const d of decks) if (d.el) d.frac = d.target;
      applyDeckVolumes();
      return;
    }
    const t0 = nowMs();
    fadeRaf = requestAnimationFrame(function () { stepFade(Math.min(80, nowMs() - t0)); });
  }

  function crossfadeTo(key, fadeMs) {
    if (!cfgReady) return;
    if (key && !cfg.bgm[key]) return;
    const dur = (fadeMs == null) ? Number(cfg.crossfadeMs || 600) : Math.max(0, Number(fadeMs) || 0);
    fadeDur = Math.max(1, dur || 1);

    const cur = decks[activeDeck];
    if (!key) {                                    // 페이드아웃 정지
      for (const d of decks) d.target = 0;
      runFade();
      return;
    }
    // 이미 그 곡을 재생 중이면 다시 처음부터 틀지 않는다
    if (cur.key === key && cur.el && !cur.el.paused && cur.frac > 0.5) {
      cur.target = 1;
      return;
    }
    let nextIdx = 1 - activeDeck;
    // 반대쪽 덱이 이미 같은 곡이면 그 덱을 살려 이어 간다
    if (decks[nextIdx].key === key && decks[nextIdx].el) {
      // ok
    } else {
      decks[nextIdx].key = key;
      decks[nextIdx].el = makeDeckEl(key);
      decks[nextIdx].frac = 0;
    }
    const next = decks[nextIdx];
    next.target = 1;
    // 이전 덱은 페이드아웃
    for (let i = 0; i < decks.length; i++) if (i !== nextIdx) decks[i].target = 0;
    activeDeck = nextIdx;
    try {
      next.el.currentTime = 0;
      const p = next.el.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    if (dur <= 0) {
      next.frac = 1;
      for (let i = 0; i < decks.length; i++) if (i !== nextIdx && decks[i].el) { decks[i].frac = 0; try { decks[i].el.pause(); } catch (e) {} }
      applyDeckVolumes();
    } else {
      runFade();
    }
  }

  /* BGM 요청.
   *   opts.lock  : 전투/특수 BGM 잠금 — 해제(unlockBgm) 전까지 다른 요청이 덮어쓰지 못한다
   *   opts.fade  : 크로스페이드 ms
   */
  function playBgm(key, opts) {
    opts = opts || {};
    if (key == null || key === '') { stopBgm(opts); return; }
    if (!cfgReady) {
      if (!opts.lock) desiredBgm = key;
      currentBgm = key;
      ensureConfig();
      return;
    }
    if (!cfg.bgm || !cfg.bgm[key]) { console.warn('[audio] 알 수 없는 BGM:', key); return; }

    if (opts.lock) {
      locked = true; lockKey = key;
      if (currentBgm === key) return;
      currentBgm = key;
      if (unlocked && !document.hidden) crossfadeTo(key, opts.fade);
      return;
    }
    desiredBgm = key;
    if (locked) return;                 // 잠금 중 — 해제될 때 desiredBgm 으로 복귀
    if (currentBgm === key) return;
    currentBgm = key;
    if (unlocked && !document.hidden) crossfadeTo(key, opts.fade);
  }

  function unlockBgm(opts) {
    opts = opts || {};
    locked = false; lockKey = null;
    const want = desiredBgm;
    if (!want || !cfgReady) return;
    if (currentBgm === want) return;
    currentBgm = want;
    if (unlocked && !document.hidden) crossfadeTo(want, opts.fade);
  }

  function stopBgm(opts) {
    opts = opts || {};
    currentBgm = null;
    if (!opts.keepContext) desiredBgm = null;
    if (!cfgReady) return;
    if (unlocked) crossfadeTo(null, opts.fade);
  }

  /* set_background 훅 — bg 를 BGM 으로 매핑.
   * ctx = { endingMode: 'dark'|'happy'|null, isOpening: bool } (interpreter 가 스택에서 판정) */
  function onBackground(bg, ctx) {
    if (!bg || bg === 'black' || bg === 'white') return;
    if (!cfgReady) { pendingOnBg = [bg, ctx]; ensureConfig(); return; }
    ctx = ctx || {};
    let key = null;
    if (ctx.isOpening) key = 'title';
    else if (ctx.endingMode) key = (ctx.endingMode === 'dark') ? ((cfg.ending && cfg.ending.dark) || 'ending_dark') : ((cfg.ending && cfg.ending.happy) || 'ending');
    else key = (cfg.bgToBgm && cfg.bgToBgm[bg]) || null;
    if (key) playBgm(key, { fade: 700 });
  }

  /* 전투 앱(iframe)에서 부르는 전투 BGM 결정·복귀 */
  function enterCombat(mode, enc) {
    if (!cfgReady) { ensureConfig(); }
    const cbt = (cfg && cfg.combat) || {};
    let key = cbt.battle || 'battle';
    const bossModes = cbt.bossModes || ['duel_tourney', 'arena'];
    const isBossMode = bossModes.indexOf(String(mode || '')) >= 0;
    const kind = enc && String(enc.kind || '').toLowerCase();
    let bossEnemy = false;
    if (enc && Array.isArray(enc.enemies) && global.GAME_DATA && global.GAME_DATA.masters) {
      // 전투 앱은 별도 문서 — ENEMY 테이블을 알 수 없으므로 enc.boss / kind 로만 판정
    }
    if (isBossMode || kind === 'boss' || (enc && enc.boss)) key = cbt.boss || 'boss';
    playBgm(key, { lock: true, fade: 450 });
    return key;
  }

  // ── 언락(자동재생 제한 대응) ────────────────────────────────────────
  function onGesture() { unlockAudio(); }
  function attachUnlockListeners() {
    if (!global.addEventListener) return;
    ['pointerdown', 'touchend', 'mousedown', 'keydown'].forEach(function (ev) {
      global.addEventListener(ev, onGesture, { capture: true, passive: true });
    });
  }
  function detachUnlockListeners() {
    if (!global.removeEventListener) return;
    ['pointerdown', 'touchend', 'mousedown', 'keydown'].forEach(function (ev) {
      global.removeEventListener(ev, onGesture, { capture: true });
    });
  }
  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    detachUnlockListeners();
    ensureConfig();
    if (cfgReady) {
      if (currentBgm && cfg.bgm[currentBgm] && !document.hidden) crossfadeTo(currentBgm, 0);
    } else {
      cfgPromise.then(function () {
        if (unlocked && currentBgm && cfg.bgm[currentBgm] && !document.hidden) crossfadeTo(currentBgm, 0);
      });
    }
  }

  // ── 탭 비활성화 → 일시정지 / 복귀 ───────────────────────────────────
  function onVisibility() {
    if (document.hidden) {
      hiddenPaused = true;
      for (const d of decks) { if (d.el && !d.el.paused) { try { d.el.pause(); } catch (e) {} } }
    } else if (hiddenPaused) {
      hiddenPaused = false;
      const d = decks[activeDeck];
      if (d.el && currentBgm && d.key === currentBgm) { try { const p = d.el.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    }
  }

  // ── SFX ─────────────────────────────────────────────────────────────
  function playSfx(name, opts) {
    opts = opts || {};
    if (!name) return false;
    if (!cfgReady) { ensureConfig(); return false; }
    const spec = cfg.sfx && cfg.sfx[name];
    if (!spec) { if (!opts.silent) console.warn('[audio] 알 수 없는 SFX:', name); return false; }
    if (!unlocked || prefs.muted) return false;
    const t = nowMs();
    const cd = (opts.cooldown != null) ? Number(opts.cooldown) : Number(cfg.sfxCooldownMs || 60);
    if (sfxLast[name] && (t - sfxLast[name]) < cd) return false;
    sfxLast[name] = t;

    let pool = sfxPool[name];
    if (!pool) pool = sfxPool[name] = [];
    let slot = null;
    for (let i = 0; i < pool.length; i++) { if (pool[i].el.paused || pool[i].el.ended) { slot = pool[i]; break; } }
    if (!slot) {
      if (pool.length < MAX_SFX_POOL) {
        const el = new Audio(spec.file + ver());
        el.preload = 'auto';
        slot = { el: el };
        pool.push(slot);
      } else {
        slot = pool.shift(); pool.push(slot);
      }
    }
    try {
      slot.el.currentTime = 0;
      slot.el.volume = clamp01(effectiveSfxVolume() * (spec.volume != null ? Number(spec.volume) : 1) * (opts.volume != null ? Number(opts.volume) : 1));
      const p = slot.el.play();
      if (p && p.catch) p.catch(function () {});
      return true;
    } catch (e) { return false; }
  }

  // ── 음소거 / 볼륨 ───────────────────────────────────────────────────
  function setMuted(v) {
    prefs.muted = !!v;
    savePrefs();
    applyDeckVolumes();
    return prefs.muted;
  }
  function toggleMute() {
    const m = setMuted(!prefs.muted);
    if (!m) playSfx('ui_click', { cooldown: 0 });
    return m;
  }
  function setBgmVolume(v) { prefs.bgmVolume = clamp01(v); savePrefs(); applyDeckVolumes(); return prefs.bgmVolume; }
  function setSfxVolume(v) { prefs.sfxVolume = clamp01(v); savePrefs(); return prefs.sfxVolume; }

  // ── HUD 토글 버튼 (캔버스 상단 중앙) ────────────────────────────────
  function hitToggle(x, y) {
    return x >= TOGGLE.x && x <= TOGGLE.x + TOGGLE.w && y >= TOGGLE.y && y <= TOGGLE.y + TOGGLE.h;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawToggle(ctx) {
    const r = TOGGLE;
    const muted = prefs.muted;
    ctx.save();
    // 딥그린 + 앤틱 골드 프레임 (빅토리안 HUD 톤)
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, 'rgba(12,34,24,0.92)');
    g.addColorStop(1, 'rgba(4,16,10,0.92)');
    roundRect(ctx, r.x, r.y, r.w, r.h, 18);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = togglePressed ? 'rgba(255,236,170,0.98)' : 'rgba(212,175,95,0.9)';
    ctx.stroke();
    roundRect(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, 14);
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(212,175,95,0.28)'; ctx.stroke();

    // 스피커 아이콘 (금색)
    const sx = r.x + 36, sy = r.y + r.h / 2;
    ctx.fillStyle = muted ? 'rgba(150,130,95,0.9)' : '#f4d070';
    ctx.beginPath();
    ctx.moveTo(sx - 16, sy - 6); ctx.lineTo(sx - 8, sy - 6); ctx.lineTo(sx + 2, sy - 15);
    ctx.lineTo(sx + 2, sy + 15); ctx.lineTo(sx - 8, sy + 6); ctx.lineTo(sx - 16, sy + 6);
    ctx.closePath(); ctx.fill();
    if (muted) {
      ctx.strokeStyle = '#e06a5a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 8, sy - 8); ctx.lineTo(sx + 22, sy + 8);
      ctx.moveTo(sx + 22, sy - 8); ctx.lineTo(sx + 8, sy + 8); ctx.stroke();
    } else {
      ctx.strokeStyle = '#f4d070'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(sx + 3, sy, 9, -0.85, 0.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx + 3, sy, 15, -0.85, 0.85); ctx.stroke();
    }

    // 라벨
    const C = global.GAME_CORE;
    const font = (C && C.BODY_FONT) || 'system-ui,sans-serif';
    ctx.font = '700 23px ' + font;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const tx = r.x + 68, ty = r.y + r.h / 2 + 1;
    if (muted) {
      ctx.fillStyle = 'rgba(178,164,138,0.95)';
      ctx.fillText('소리 꺼짐', tx, ty);
    } else {
      const tg = ctx.createLinearGradient(0, ty - 14, 0, ty + 14);
      tg.addColorStop(0, '#fff3c4'); tg.addColorStop(0.55, '#f0d489'); tg.addColorStop(1, '#b98f3e');
      ctx.fillStyle = tg;
      ctx.fillText('소리 켜짐', tx, ty);
    }
    ctx.restore();
  }

  // ── 전체 오디오 사전 디코드 검증 (테스트·진단용) ─────────────────────
  function preloadAll() {
    return ensureConfig().then(function () {
      const keys = [];
      Object.keys(cfg.bgm || {}).forEach(function (k) { keys.push(['bgm', k, cfg.bgm[k].file]); });
      Object.keys(cfg.sfx || {}).forEach(function (k) { keys.push(['sfx', k, cfg.sfx[k].file]); });
      const AC = global.AudioContext || global.webkitAudioContext;
      const actx = AC ? new AC() : null;
      const failed = [];
      const results = [];
      return keys.reduce(function (chain, it) {
        return chain.then(function () {
          const url = it[2] + ver();
          return fetch(url, { cache: 'no-cache' }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.arrayBuffer();
          }).then(function (buf) {
            if (buf.byteLength < 200) throw new Error('too small: ' + buf.byteLength);
            if (!actx || !actx.decodeAudioData) throw new Error('no AudioContext');
            return new Promise(function (res, rej) {
              try {
                const p = actx.decodeAudioData(buf.slice(0), function (ad) { res(ad); }, function (e) { rej(e || new Error('decode fail')); });
                if (p && p.then) p.then(res, rej);
              } catch (e) { rej(e); }
            });
          }).then(function (ad) {
            results.push({ type: it[0], key: it[1], file: it[2], duration: +ad.duration.toFixed(2), ok: ad.duration > 0.05 });
            if (!(ad.duration > 0.05)) failed.push(it[1]);
          }).catch(function (e) {
            failed.push(it[1]);
            results.push({ type: it[0], key: it[1], file: it[2], ok: false, error: String(e && e.message || e) });
          });
        });
      }, Promise.resolve()).then(function () {
        if (actx && actx.close) { try { actx.close(); } catch (e) {} }
        return { total: keys.length, ok: keys.length - failed.length, failed: failed, results: results };
      });
    });
  }

  function state() {
    return {
      ready: cfgReady, unlocked: unlocked, muted: prefs.muted,
      currentBgm: currentBgm, desiredBgm: desiredBgm, locked: locked, lockKey: lockKey,
      bgmVolume: effectiveBgmVolume(), sfxVolume: effectiveSfxVolume(),
      playing: !!(decks[activeDeck].el && !decks[activeDeck].el.paused),
      deckKeys: [decks[0].key, decks[1].key], activeDeck: activeDeck,
      storageKey: lsKey(),
    };
  }

  global.GameAudio = {
    ensureConfig: ensureConfig,
    get ready() { return cfgReady; },
    get unlocked() { return unlocked; },
    get currentBgm() { return currentBgm; },
    get desiredBgm() { return desiredBgm; },
    get locked() { return locked; },
    get muted() { return prefs.muted; },
    get bgmVolume() { return effectiveBgmVolume(); },
    get sfxVolume() { return effectiveSfxVolume(); },
    get playing() { const d = decks[activeDeck]; return !!(d.el && !d.el.paused); },
    config: function () { return cfg; },
    playBgm: playBgm, stopBgm: stopBgm, unlockBgm: unlockBgm,
    enterCombat: enterCombat,
    onBackground: onBackground,
    playSfx: playSfx,
    toggleMute: toggleMute, setMuted: setMuted,
    setBgmVolume: setBgmVolume, setSfxVolume: setSfxVolume,
    unlockAudio: unlockAudio,
    hitToggle: hitToggle, drawToggle: drawToggle, toggleRect: function () { return Object.assign({}, TOGGLE); },
    setTogglePressed: function (v) { togglePressed = !!v; },
    preloadAll: preloadAll, state: state,
  };

  attachUnlockListeners();
  if (global.document && global.document.addEventListener) {
    document.addEventListener('visibilitychange', onVisibility);
    // M 키: 음소거 토글 (입력창 포커스 중이면 무시)
    global.addEventListener('keydown', function (e) {
      if (e && (e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target && e.target.tagName) ? String(e.target.tagName).toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea') return;
        toggleMute();
      }
    });
  }
  ensureConfig();
})(window);
