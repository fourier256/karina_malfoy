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
  }

  function onMessage(e) {
    const d = e.data;
    if (!d || !d.type) return;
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
    if (frame) frame.src = 'about:blank';
    show(false);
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
      if (global.__COMBAT_FAST__) p.set('fast', '1');
      const base = (params && params.base) || 'combat/index.html';
      frame.src = base + '?' + p.toString() + '&t=' + Date.now();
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
