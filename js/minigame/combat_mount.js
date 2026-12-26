'use strict';
/* combat_mount.js — 결투/모험 미니게임 오버레이 호스트.
 * combat/index.html (Phaser 3, 1080×1920) 을 Shadow DOM 안의 iframe 으로 띄운다.
 *  · 전투 결과  : postMessage {type:'combat_result'} → onDone(win, payload)
 *  · 이벤트 노드: postMessage {type:'adv_request'}  → onAdv(nodeId) → 본편 adv_ 트리거 재생
 *  · 이벤트 종료: 부모가 notifyAdvResolved() → 자식이 맵으로 복귀
 */
(function (global) {
  const HOST_ID = 'malfoy-combat-host';
  let host = null, frame = null, cb = null, advCb = null, fightCb = null, open = false, bound = false, hidden = false;
  let fadeEl = null;   // 미니게임 ↔ 이벤트씬 전환 페이드용 검은 오버레이
  /* iframe 재사용 상태: close() 에서 about:blank 로 부수지 않고 숨겨 두었다가
   * open() 시 같은 앱이면 postMessage 로 새 런/모드만 초기화한다 (재로딩·에셋 재요청 없음) */
  let frameReady = false, currentBase = null, reuseTimer = null, reuseToken = 0, pendingParams = null;

  function ensureDom() {
    if (host) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    host.style.cssText = 'position:fixed;inset:0;z-index:9998;display:none;background:#07080b;';
    const root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    const wrap = document.createElement('div');
    /* host(fixed, stage 크기) 안에 정확히 맞춘다 — fixed 로 두면 뷰포트를 잡아 캔버스가 밀린다 */
    wrap.style.cssText = 'position:absolute;inset:0;';
    frame = document.createElement('iframe');
    frame.setAttribute('allow', 'autoplay');
    frame.style.cssText = 'width:100%;height:100%;border:0;display:block;background:#07080b;';
    frame.addEventListener('load', function () {
      try { if (frame && frame.src && frame.src.indexOf('about:blank') < 0) frameReady = true; } catch (e) {}
    });
    wrap.appendChild(frame);
    root.appendChild(wrap);
    document.body.appendChild(host);
  }

  function ensureFadeEl() {
    ensureDom();
    if (fadeEl && fadeEl.parentNode) return fadeEl;
    const root = host.shadowRoot || host;
    fadeEl = document.createElement('div');
    fadeEl.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0;display:none;pointer-events:none;z-index:9;';
    root.appendChild(fadeEl);
    return fadeEl;
  }

  /* 호스트(iframe) 위 검은 오버레이를 from→to 로 fade. 이벤트씬 전환 시 화면을 부드럽게 가린다. */
  function fadeOverlay(from, to, ms, done) {
    const el = ensureFadeEl();
    el.style.display = 'block';
    el.style.opacity = String(from);
    void el.offsetWidth;
    const dur = Math.max(0, Number(ms) || 0);
    if (dur <= 0) {
      el.style.opacity = String(to);
      if (to <= 0.001) el.style.display = 'none';
      if (done) done();
      return;
    }
    const start = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      el.style.opacity = String(to);
      if (to <= 0.001) el.style.display = 'none';
      if (done) done();
    };
    function step() {
      if (finished) return;
      if (host && host.style.display === 'none' && to > 0.5) {
        /* 호스트가 숨겨지면(= 본게임 캔버스로 전환됨) 오버레이 트윈은 종료 */
        finish();
        return;
      }
      const p = Math.min(1, (performance.now() - start) / dur);
      const e = p * p * (3 - 2 * p);
      el.style.opacity = String(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
      else finish();
    }
    step();
  }

  function syncHostRect() {
    if (!host) return;
    const stage = document.getElementById('stage');
    if (stage) {
      const r = stage.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        host.style.left = r.left + 'px';
        host.style.top = r.top + 'px';
        host.style.width = r.width + 'px';
        host.style.height = r.height + 'px';
        host.style.right = 'auto';
        host.style.bottom = 'auto';
        return;
      }
    }
    host.style.left = '0px';
    host.style.top = '0px';
    host.style.width = '100vw';
    host.style.height = '100vh';
    host.style.right = 'auto';
    host.style.bottom = 'auto';
  }

  function show(on) {
    hidden = !on;
    ensureDom();
    if (on && open) syncHostRect();
    host.style.display = (on && open) ? 'block' : 'none';
    /* 다시 보일 때 Phaser 캔버스 경계를 새로 읽게 해 클릭 좌표가 어긋나지 않게 한다.
     * 숨겨져 있던 동안 iframe 뷰포트가 0이 되어 Phaser 가 parentSize=0 으로 캔버스를 접어 버리므로
     * 강제 레이아웃 뒤 getParentBounds→refresh 로 크기를 되살린다. */
    if (on && open) {
      try {
        var w = frame && frame.contentWindow;
        if (w && w.GAME && w.GAME.scale) {
          void host.offsetWidth;
          var sm = w.GAME.scale;
          if (typeof sm.getParentBounds === 'function') sm.getParentBounds(true);
          if (typeof sm.refresh === 'function') sm.refresh();
        }
      } catch (e) {}
    }
  }

  function onMessage(e) {
    const d = e.data;
    if (!d || !d.type) return;
    if (d.type === 'combat_reuse_ack') {
      if (d.token !== reuseToken) return;
      if (reuseTimer) { clearTimeout(reuseTimer); reuseTimer = null; }
      if (d.ok === false) { loadFrame(pendingParams); }
      return;
    }
    if (d.type === 'adv_region') {
      if (advCb) advCb(null, d);
      return;
    }
    if (d.type === 'adv_request') {
      if (advCb) advCb(d.nodeId, d);
      return;
    }
    if (d.type === 'region_fight_result') {
      if (fightCb) fightCb(d);
      return;
    }
    if (d.type !== 'combat_result') return;
    const done = cb;
    cb = null;
    close();
    if (done) done(!!d.win, d);
  }

  function close() {
    cb = null; advCb = null; fightCb = null;
    open = false;
    /* 전투 BGM 잠금 해제 — 전투 결과(승리/패배/중단)로 닫힐 때 부모 문맥 BGM 으로 돌아간다 */
    try { if (global.GameAudio && global.GameAudio.locked) global.GameAudio.unlockBgm({ fade: 800 }); } catch (e) {}
    if (reuseTimer) { clearTimeout(reuseTimer); reuseTimer = null; }
    /* iframe 은 살려 둔 채 숨긴다 — 다음 open() 에서 같은 앱이면 재사용 */
    show(false);
  }

  function buildQuery(params) {
    const p = new URLSearchParams();
    p.set('embed', '1');
    if (params && params.hp != null) p.set('hp', String(params.hp));
    if (params && params.gold != null) p.set('gold', String(params.gold));
    if (params && params.handSize != null) p.set('hand', String(params.handSize));
    if (params && params.draft != null) p.set('draft', String(params.draft));
    if (params && params.enc) p.set('enc', JSON.stringify(params.enc));
    if (params && params.codex) p.set('codex', JSON.stringify(params.codex));
    if (params && params.pool) p.set('pool', JSON.stringify(params.pool));
    if (params && params.statMods) p.set('mods', JSON.stringify(params.statMods));
    if (params && params.mode) p.set('mode', String(params.mode));
    if (params && params.regions) p.set('regions', JSON.stringify(params.regions));
    if (params && params.region) p.set('region', String(params.region));
    if (params && params.nodes) p.set('nodes', JSON.stringify(params.nodes));
    if (params && params.relics) p.set('relics', JSON.stringify(params.relics));
    if (params && params.relicNames) p.set('rnames', JSON.stringify(params.relicNames));
    if (global.__COMBAT_FAST__) p.set('fast', '1');
    return p.toString();
  }

  function loadFrame(params) {
    ensureDom();
    const base = (params && params.base) || 'combat/index.html';
    currentBase = base;
    frameReady = false;
    pendingParams = params || null;
    frame.src = base + '?' + buildQuery(params);
  }

  global.CombatGame = {
    isOpen() { return open && !hidden; },
    open(params, onDone, onAdv, onFight) {
      ensureDom();
      cb = onDone || null;
      advCb = onAdv || null;
      fightCb = onFight || null;
      open = true; hidden = false;
      if (!bound) {
        global.addEventListener('message', onMessage);
        global.addEventListener('resize', () => { if (open && !hidden) syncHostRect(); });
        bound = true;
      }
      const base = (params && params.base) || 'combat/index.html';
      if (frameReady && currentBase === base) {
        /* 이미 로드된 iframe 재사용: 새 런/모드(region/duel/adventure)만 postMessage 로 즉시 초기화 */
        pendingParams = params || null;
        show(true);
        try { if (frame.contentWindow) frame.contentWindow.dispatchEvent(new Event('resize')); } catch (e) {}
        let w = null;
        try { w = frame.contentWindow; } catch (e) {}
        if (w) {
          const token = ++reuseToken;
          try { w.postMessage({ type: 'combat_reuse', params: params || {}, token: token }, '*'); } catch (e) {}
          if (reuseTimer) clearTimeout(reuseTimer);
          /* 응답이 없으면(또는 초기화 실패) 안전하게 전체 재로드 */
          reuseTimer = setTimeout(function () {
            reuseTimer = null;
            if (!open || reuseToken !== token) return;
            /* ack 가 타이머보다 늦게 와도 자식이 이미 이 토큰으로 재사용 초기화를 마쳤다면 재로드하지 않는다 */
            try { if (frame.contentWindow && frame.contentWindow.__combatReuseToken === token) return; } catch (e) {}
            loadFrame(pendingParams);
          }, 2500);
          return;
        }
      }
      loadFrame(params);
      show(true);
    },
    /* 이벤트 재생 중에는 전투 화면을 잠시 가린다 */
    hide() { show(false); },
    resume() { show(true); },
    /* 지역 런: 이미 열린 전투 앱 위에 이벤트 전투를 띄움 */
    startFight(enc) {
      try { if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: 'region_combat', enc: enc || null }, '*'); } catch (e) {}
    },
    /* 모험 '?' 이벤트 보상(카드 변환·강화·회복·유물 등)을 진행 중인 런에 반영 */
    applyAdvRewards(ops) {
      if (!ops || !ops.length) return false;
      try {
        if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: 'adv_rewards', ops: ops }, '*');
        return true;
      } catch (e) { return false; }
    },
    /* 이벤트씬 ↔ 미니게임 전환 페이드: 호스트 위 검은 오버레이 fade */
    fadeOverlay,
    notifyAdvResolved() {
      try { frame.contentWindow.postMessage({ type: 'adv_resolved' }, '*'); } catch (e) {}
    },
    close,
  };
})(window);
