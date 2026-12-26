'use strict';
/* fullmodal_quidditch.js — 퀴디치 미니게임 브리지.
 * 실제 게임은 js/minigame/quidditch_mount.js 가 Shadow DOM 오버레이로 띄운다.
 * 결과는 시스템 변수 _quididch_result 에 1(승)/0(패) 로 기록 후 복귀.
 */
(function (global) {
  const C = global.GAME_CORE;
  const D = global.GAME_DATA;
  let launched = false;

  /* ── 퀴디치/이벤트씬(슬라이드 컷신) 표시 + all fade 전환 ────────────────
   * 이벤트 트리거는 `set_background + show_stand + show_hub + set_slide +
   * open_modal_slide + show_dialog` 순서로 실행돼, 슬라이드 액자 뒤로 본편
   * 배경·캐릭터 스탠드·허브 HUD(그리고 떠 있다면 퀴디치 오버레이)가 그대로
   * 비친다. 슬라이드 이벤트씬(modalKind==='slideshow')이 떠 있는 동안은
   * 배경을 solid black(#000000)으로 덮고 스탠드와 HUD/UI(본편 허브·콘솔,
   * 퀴디치 보드·카드·상하단 바 포함)를 모두 숨겼다가, 이벤트씬이 닫히면
   * 직전 상태 그대로 원복한다. (퀴디치 스토리 이벤트는 물론 모험모드
   * 이벤트 노드의 슬라이드 컷신에도 같은 방식으로 적용된다.)
   *
   * 전환 연출 (all fade out → 세팅 → all fade in):
   *   · 들어갈 때 : 이전 화면(퀴디치 오버레이 또는 본편 캔버스)을 검게 가리고
   *                 (all fade out) → 배경 black + 스탠드/HUD/퀴디치 UI 숨김 +
   *                 슬라이드·대화 세팅 → 검은 화면에서 부드럽게 드러낸다(all fade in).
   *   · 나올 때   : 이벤트씬 화면을 검게 가리고(스냅샷 유지) → 원래 배경/스탠드/HUD/
   *                 퀴디치 오버레이 원복 → 검은 화면에서 원복된 화면을 드러낸다.
   *   · 스크립트가 이미 all_fade_out/in 을 부르고 있으면(페이드 진행 중이거나 all 필터가
   *     이미 검게 덮인 상태) 이중 깜빡임이 나지 않도록 즉시 세팅/원복만 하고 양보한다.
   *   · 퀴디치/전투 DOM 오버레이(z-index 2147483000 / 9998)는 캔버스 all 필터보다 위에
   *     있으므로, 그 호스트를 덮어야 할 때는 최상단 DOM 검은 오버레이(#qdEvFade)로 가린다.
   *   · 모험모드(fullmodal_kind==='adventure' 또는 전투 전환 페이드 중)는
   *     fullmodal_adventure.js 가 자체 전환 페이드를 넣으므로 기존 즉시 세팅 방식만 유지한다.
   */
  const L = global.GAME_LAYERS;
  const FADE_OUT_MS = 320;   // 가림 (all fade out)
  const FADE_IN_MS  = 480;   // 드러냄 (all fade in)
  /* QA용 배율(기본 1). window.__QD_EV_FADE_SCALE = 4 등으로 전환 페이드를 느리게 관찰할 수 있다 */
  function fadeScale() { const s = Number(global.__QD_EV_FADE_SCALE); return (s > 0 && isFinite(s)) ? s : 1; }

  let cutscene = null;   // { bgKey, stand, hub, control, hostNeed:Map<el, display> }
  // phase: idle | enter-out | enter-in | shown | leave-out | leave-in | abort-in
  let phase = 'idle';
  let phMode = 'canvas'; // 이번 페이즈를 그리는 채널: 'canvas'=all 필터, 'dom'=#qdEvFade 오버레이
  let phT0 = 0, phDur = 0, phFrom = 0, phTo = 0, curA = 0;
  let suppressUi = false;   // enter-out 동안 새 이벤트 UI(슬라이드/대화)를 그리지 않는다
  let supSave = null;
  let snapCv = null;        // leave-out 동안 보여줄 직전 이벤트씬 캔버스 스냅샷
  let domFadeEl = null;     // DOM 호스트(퀴디치 오버레이·전투 iframe)까지 덮는 전체 검은 오버레이

  function isSlideCutscene() {
    if (!(L && L.visible && L.visible.modal && L.modalKind === 'slideshow')) return false;
    /* 월간 일정(sys_month_execute: 수업·알바·휴식·모험·정산) 중 슬라이드는 일정 배경 위에 그대로 띄운다.
     * 퀴디치 이벤트 컷신용 검은 이벤트씬 전환(배경 black + 스탠드/HUD 숨김)은 일정 흐름 밖에서만 적용. */
    const I = global.GAME_INTERP;
    if (I && typeof I.isMonthRunning === 'function' && I.isMonthRunning()) return false;
    return true;
  }
  function qdHostEl() { return document.getElementById('qdHost'); }
  function combatHostEl() { return document.getElementById('malfoy-combat-host'); }
  function currentHosts() {
    const els = [];
    const qh = qdHostEl(); if (qh) els.push(qh);
    const ch = combatHostEl(); if (ch) els.push(ch);
    return els;
  }
  function anyDomHostVisible() {
    return currentHosts().some(el => el.style.display !== 'none');
  }

  function allAlpha() {
    return (L && L.filters && L.filters.all) ? (Number(L.filters.all.alpha) || 0) : 0;
  }
  function allColor() {
    return (L && L.filters && L.filters.all && L.filters.all.color) || '#000';
  }
  function fadeWaiting() {
    const I = global.GAME_INTERP;
    return !!(I && I.waiting && I.waiting.kind === 'fade');
  }
  /* 스크립트가 all 페이드를 운전 중인가(페이드 작업 진행 중 또는 이미 검게 덮인 상태) */
  function scriptOwnsFade() { return fadeWaiting() || allAlpha() >= 0.985; }
  /* 모험모드 전환은 fullmodal_adventure.js 가 담당 → 이 훅은 기존 즉시 세팅만 유지 */
  function isAdvContext() {
    if (L && L.fullModalKind === 'adventure') return true;
    const FM = global.FullModalAdventure;
    return !!(FM && typeof FM.isTransitioning === 'function' && FM.isTransitioning());
  }

  /* ── 최상단 DOM 검은 오버레이 (퀴디치/전투 오버레이 위까지 덮는다) ── */
  function ensureDomFade() {
    if (domFadeEl && domFadeEl.isConnected) return domFadeEl;
    const el = document.createElement('div');
    el.id = 'qdEvFade';
    el.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;' +
      'z-index:2147483647;transition:none;';
    document.body.appendChild(el);
    domFadeEl = el;
    return el;
  }
  function setDomFade(a) {
    const el = ensureDomFade();
    const v = Math.max(0, Math.min(1, Number(a) || 0));
    el.style.opacity = String(v);
    el.style.pointerEvents = v > 0.5 ? 'auto' : 'none';   // 암전 중 입력 차단
  }
  /* 페이드 중 캔버스 입력이 눌리지 않도록: canvas 경로는 L.filters.all.alpha>0.5 로 막히고,
   * dom 경로는 위 오버레이 pointer-events 로 막는다. */

  /* ── 이벤트씬 세팅/원복 ─────────────────────────────────────────── */
  function applyEventScene() {
    const BG = global.DrawBackground;
    if (BG && BG.key !== 'black') BG.setKey('black');
    if (L.visible.stand) L.visible.stand = false;       // hideFx 고스트 없이 즉시 숨김
    if (L.visible.hub) L.visible.hub = false;
    if (L.visible.control) L.visible.control = false;
    for (const el of currentHosts()) {
      const cur = el.style.display;
      if (cur !== 'none') {
        if (cutscene) cutscene.hostNeed.set(el, cur);   // 이벤트 도중 열린 오버레이 기억
        el.style.display = 'none';
      }
    }
  }

  function enterEventScene() {
    if (cutscene) return;
    const BG = global.DrawBackground;
    const hostNeed = new Map();
    for (const el of currentHosts()) hostNeed.set(el, el.style.display);
    cutscene = {
      bgKey: BG ? BG.key : 'black',
      stand: !!L.visible.stand,
      hub: !!L.visible.hub,
      control: !!L.visible.control,
      hostNeed,
    };
    applyEventScene();
  }

  /* 이벤트씬 종료 후 직전 상태 원복. host 는 '마지막으로 게임/스크립트가 원한 상태'
   * (이벤트 도중 열거나 닫은 것 포함)로 되돌린다. */
  function restoreEventScene() {
    if (!cutscene) return;
    const s = cutscene;
    cutscene = null;
    const BG = global.DrawBackground;
    if (BG && BG.key === 'black') BG.setKey(s.bgKey);
    if (s.stand) L.setVisible('stand', true);
    if (s.hub) L.setVisible('hub', true);
    if (s.control) L.setVisible('control', true);
    for (const el of currentHosts()) {
      if (!s.hostNeed.has(el)) continue;
      const want = s.hostNeed.get(el);
      if (want != null && want !== 'none') el.style.display = want;
    }
  }

  /* 퀴디치 오버레이 open/close 가 이벤트 도중 일어나면 원복 목표 상태를 기록해 둔다 */
  (function wrapQuidditchGame() {
    const QG = global.QuidditchGame;
    if (!QG || QG.__qdEvFadeWrapped) return;
    const oOpen = QG.open, oClose = QG.close;
    QG.open = function () {
      if (cutscene) { const h = qdHostEl(); if (h) cutscene.hostNeed.set(h, 'block'); }
      return oOpen.apply(this, arguments);
    };
    QG.close = function () {
      if (cutscene) { const h = qdHostEl(); if (h) cutscene.hostNeed.set(h, 'none'); }
      return oClose.apply(this, arguments);
    };
    QG.__qdEvFadeWrapped = true;
  })();

  /* ── 전환 페이드 헬퍼 ──────────────────────────────────────────── */
  function easeIO(p) { p = p <= 0 ? 0 : p >= 1 ? 1 : p; return p * p * (3 - 2 * p); }

  function stepFade(t) {
    const p = Math.min(1, Math.max(0, (t - phT0) / Math.max(1, phDur)));
    const a = phFrom + (phTo - phFrom) * easeIO(p);
    if (phMode === 'dom') setDomFade(a);
    else L.setFilter('all', a, '#000');
    return a;
  }
  function fadeDone(t) { return (t - phT0) >= phDur; }

  function startEnterOut(t) {
    phMode = anyDomHostVisible() ? 'dom' : 'canvas';
    phFrom = (phMode === 'canvas') ? allAlpha() : 0;
    if (phFrom > 0.985) phFrom = 0;
    phTo = 1; phDur = FADE_OUT_MS * fadeScale(); phT0 = t; curA = phFrom;
    if (phMode === 'dom') setDomFade(curA);
    else L.setFilter('all', curA, '#000');
    phase = 'enter-out';
    suppressUi = true;
  }

  function finishEnterOut(t) {
    enterEventScene();          // 배경 black + 스탠드/HUD/퀴디치 UI 숨김 (직전 상태 스냅샷)
    suppressUi = false;
    setDomFade(0);              // 호스트까지 덮던 DOM 검은막 제거(캔버스는 black + all 필터로 이어짐)
    if (fadeWaiting()) {        // 그 사이 스크립트가 페이드를 가져갔으면 양보
      phase = 'shown';
      return;
    }
    phMode = 'canvas';
    L.setFilter('all', 1, '#000');
    phFrom = 1; phTo = 0; phDur = FADE_IN_MS * fadeScale(); phT0 = t; curA = 1;
    phase = 'enter-in';
  }

  function captureSnapshot(cv) {
    if (!cv || !cv.width || !cv.height) { snapCv = null; return; }
    if (!snapCv) snapCv = document.createElement('canvas');
    if (snapCv.width !== cv.width || snapCv.height !== cv.height) {
      snapCv.width = cv.width; snapCv.height = cv.height;
    }
    const g = snapCv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, snapCv.width, snapCv.height);
    g.drawImage(cv, 0, 0);
  }

  function startLeaveOut(t, ctx) {
    /* 캔버스에는 아직 직전에 그린 이벤트씬 프레임이 남아 있다 → 스냅샷으로 보존 */
    captureSnapshot(ctx && ctx.canvas);
    /* 종료 직후 스크립트가 새로 열어 둔 DOM 오버레이(퀴디치 등)는 '보여야 할 상태'로
     * 기억해 두고 페이드 아웃 동안 잠시 숨긴다(검게 가린 뒤 복귀). */
    if (cutscene) {
      for (const el of currentHosts()) {
        if (el.style.display !== 'none') {
          cutscene.hostNeed.set(el, el.style.display);
          el.style.display = 'none';
        }
      }
    }
    if (allAlpha() !== 0) L.setFilter('all', 0, allColor());   // 자체 전환은 DOM 검은막+스냅샷으로
    phMode = 'dom';
    phFrom = 0; phTo = 1; phDur = FADE_OUT_MS * fadeScale(); phT0 = t; curA = 0;
    setDomFade(0);
    phase = 'leave-out';
  }

  function finishLeaveOut(t) {
    snapCv = null;
    restoreEventScene();        // 배경/스탠드/HUD + 마지막으로 원한 DOM 오버레이 상태 복원
    phase = 'leave-in';
    phFrom = 1; phTo = 0; phDur = FADE_IN_MS * fadeScale(); phT0 = t; curA = 1;
    if (anyDomHostVisible()) {  // 퀴디치/전투 오버레이가 다시 떴다 → DOM 검은막으로 드러냄
      phMode = 'dom';
      L.setFilter('all', 0, '#000');
      setDomFade(1);
    } else {                    // 본편 캔버스 → all 필터로 드러냄
      phMode = 'canvas';
      L.setFilter('all', 1, '#000');
      setDomFade(0);
    }
  }

  function cancelTransition() {
    phase = 'idle';
    cutscene = null;
    suppressUi = false;
    supSave = null;
    snapCv = null;
    if (domFadeEl) setDomFade(0);
  }

  /* ── 매 프레임 compose 직전/직후 훅 ───────────────────────────────── */
  function frameBegin(ctx) {
    suppressUi = false;
    if (!L) return;
    const t = performance.now();
    const active = isSlideCutscene();
    /* 모험모드 전환은 양보, 스크립트 all 페이드는 legacy 경로에서 처리 */
    const adv = isAdvContext();

    switch (phase) {
      case 'idle': {
        if (active && !cutscene) {
          if (adv || fadeWaiting()) {
            /* 스크립트가 all_fade_in/out 을 운전 중 → 이중 페이드 없이 즉시 세팅 후 양보 */
            enterEventScene();
            phase = 'shown';
          } else if (allAlpha() >= 0.985) {
            /* 이미 검게 덮인 화면에서 열림 → 세팅 후 검은 화면에서 fade in */
            enterEventScene();
            phMode = 'canvas';
            L.setFilter('all', 1, '#000');
            phFrom = 1; phTo = 0; phDur = FADE_IN_MS * fadeScale(); phT0 = t; curA = 1;
            phase = 'enter-in';
          } else {
            startEnterOut(t);
          }
        } else if (!active && cutscene) {
          if (adv || scriptOwnsFade()) {
            restoreEventScene();
            phase = 'idle';
          } else {
            startLeaveOut(t, ctx);
          }
        }
        break;
      }

      case 'enter-out': {
        if (fadeWaiting()) { finishEnterOut(t); break; }
        if (!active) {
          /* 페이드 아웃 도중 이벤트가 닫힘 → 보던 화면을 다시 드러낸다 */
          phFrom = curA; phTo = 0; phDur = FADE_IN_MS * fadeScale(); phT0 = t;
          phase = 'abort-in';
          break;
        }
        curA = stepFade(t);
        if (fadeDone(t)) finishEnterOut(t);
        else suppressUi = true;
        break;
      }

      case 'enter-in': {
        if (!active) {
          /* 드러내는 도중 이벤트가 닫힘 → 원복하고 남은 검은 정도에서 fade in */
          restoreEventScene();
          phMode = 'canvas';
          phFrom = curA; phTo = 0; phDur = FADE_IN_MS * fadeScale(); phT0 = t;
          phase = 'abort-in';
          break;
        }
        applyEventScene();
        if (fadeWaiting()) { phase = 'shown'; break; }   // 스크립트 페이드에 양보
        curA = stepFade(t);
        if (fadeDone(t)) phase = 'shown';
        break;
      }

      case 'shown': {
        if (active) { applyEventScene(); break; }
        if (adv || scriptOwnsFade()) {
          restoreEventScene();
          phase = 'idle';
        } else {
          startLeaveOut(t, ctx);
        }
        break;
      }

      case 'leave-out': {
        if (fadeWaiting()) {
          /* 스크립트가 페이드를 시작 → 우리 오버레이를 거두고 원복, 이후는 스크립트에 양보 */
          snapCv = null;
          restoreEventScene();
          setDomFade(0);
          phase = 'idle';
          break;
        }
        curA = stepFade(t);
        if (fadeDone(t)) finishLeaveOut(t);
        break;
      }

      case 'leave-in': {
        if (active && !cutscene) {
          /* 복귀 페이드 도중 새 이벤트가 곧바로 열림 */
          if (phMode === 'dom') setDomFade(0);
          else L.setFilter('all', 0, '#000');
          phase = 'idle';
          break;
        }
        if (fadeWaiting()) {
          if (phMode === 'dom') setDomFade(0);
          phase = 'idle';
          break;
        }
        curA = stepFade(t);
        if (fadeDone(t)) {
          phase = 'idle';
          if (phMode === 'dom') setDomFade(0);
        }
        break;
      }

      case 'abort-in': {
        if (active && !cutscene) { phase = 'idle'; break; }
        curA = stepFade(t);
        if (fadeDone(t)) phase = 'idle';
        break;
      }
    }

    /* 전환 페이드 도중에는 새 이벤트 UI(슬라이드/대화)를 그리지 않는다 */
    if (suppressUi && L.visible) {
      supSave = { modal: L.visible.modal, dialog: L.visible.dialog };
      L.visible.modal = false;
      L.visible.dialog = false;
    } else {
      supSave = null;
    }
  }

  function frameEnd(ctx) {
    if (supSave && L && L.visible) {
      L.visible.modal = supSave.modal;
      L.visible.dialog = supSave.dialog;
      supSave = null;
    }
    /* leave-out: 캔버스 전체를 직전 이벤트씬 스냅샷으로 덮고, 그 위 DOM 검은막이 0→1 로 가린다 */
    if (phase === 'leave-out' && snapCv && ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.drawImage(snapCv, 0, 0);
      ctx.restore();
    }
  }

  if (L && typeof L.compose === 'function') {
    const origCompose = L.compose;
    L.compose = function (ctx) {
      frameBegin(ctx);
      const r = origCompose.apply(this, arguments);
      frameEnd(ctx);
      return r;
    };
  }
  if (L && typeof L.resetAll === 'function') {
    const origResetAll = L.resetAll;
    L.resetAll = function () {
      cancelTransition();   // 리셋 중에는 원복하지 않는다
      return origResetAll.apply(this, arguments);
    };
  }

  function onResultTrigger() {
    const fm = D.masters.config && D.masters.config.fullmodal;
    const cfg = fm && (fm.quididch || fm.quidditch);
    return cfg ? cfg.on_result : null;
  }

  let series = null;

  function finish(win) {
    try { if (global.GameAudio) global.GameAudio.playSfx(win ? 'success' : 'fail', { cooldown: 500 }); } catch (e) {}
    const r = global.QuidditchGame && global.QuidditchGame.lastResult;
    if (r && r.score) {
      D.setSystemVar('_qd_last_my', r.score[0]);
      D.setSystemVar('_qd_last_opp', r.score[1]);
    }
    launched = false;
    D.setSystemVar('_quididch_result', win ? 1 : 0);
    try { if (L && L.filters && L.filters.all) L.filters.all.alpha = 0; } catch (e) {}
    try { if (domFadeEl) { domFadeEl.style.display = 'none'; domFadeEl.style.transition = 'none'; domFadeEl.style.opacity = '0'; } } catch (e) {}
    global.GAME_LAYERS.showFullModal(null);
    const I = global.GAME_INTERP;
    I.resumeFromFullModal();
    if (I.running || I.waiting) return;
    const trig = onResultTrigger();
    if (trig && D.trigger(trig)) I.run(trig);
  }

  /* 시리즈 스냅샷 — 결과 화면이 '다음 경기'/'본편으로'를 고르게 한다 */
  function seriesSnapshot() {
    if (!series) return null;
    return { active: true, wins: series.wins, losses: series.losses, played: series.played, need: series.need, best: series.best };
  }
  function openMatch(opp, boost) {
    global.QuidditchGame.open({
      onDone: onMatch,
      opp: opp || null,
      boost: boost || 1,
      series: seriesSnapshot(),
    });
    try {
      const df = ensureDomFade();
      df.style.transition = 'none';
      df.style.opacity = '1';
      df.style.display = 'block';
      try { if (L && L.filters && L.filters.all) L.filters.all.alpha = 0; } catch (e) {}
      requestAnimationFrame(() => requestAnimationFrame(() => {
        df.style.transition = 'opacity 420ms ease-out';
        df.style.opacity = '0';
        setTimeout(() => { try { df.style.display = 'none'; df.style.transition = 'none'; } catch (e) {} }, 460);
      }));
    } catch (e) {}
  }
  /* 한 경기를 시리즈 전적에 반영. 반환값 = 시리즈 종료 여부 */
  function countMatch(win) {
    if (!series || series.counted) return false;
    if (win) series.wins++; else series.losses++;
    series.played++;
    series.counted = true;
    D.setSystemVar('_prac_wins', series.wins);
    D.setSystemVar('_prac_losses', series.losses);
    return series.wins >= series.need || series.losses >= series.need || series.played >= series.best;
  }
  function onMatch(win) {
    if (typeof win === 'boolean') { try { if (global.GameAudio) global.GameAudio.playSfx(win ? 'success' : 'fail'); } catch (e) {} }
    /* 'forfeit' = 현재 3판 2선승제 매치업 기권(패배).
     * 이번 매치업의 남은 판을 패배로 채워 series 패배로 종료하고, _quididch_result=0(패)을
     * 본편에 한 번 돌려준다. 컵 시즌의 다른 라운드·승점은 건드리지 않는다. (구 null 신호도 같은 기권 처리) */
    if (win === 'forfeit' || win === null) {
      if (series) {
        const s = series;
        while (s.losses < s.need) { s.losses++; s.played++; }
        D.setSystemVar('_prac_wins', s.wins);
        D.setSystemVar('_prac_losses', s.losses);
        series = null;
      }
      finish(false);
      return;
    }
    if (!series) { finish(win); return; }
    const over = countMatch(!!win);
    if (over) { const s = series; series = null; finish(s.wins > s.losses); return; }
    series.counted = false;   // 다음 경기의 결과를 다시 집계할 수 있도록 초기화 (경기당 1회)
    setTimeout(() => { if (launched) openMatch(series.opp, series.boost); }, 1100);
  }

  function done(win) {
    launched = false;
    D.setSystemVar('_quididch_result', win ? 1 : 0);
    global.GAME_LAYERS.showFullModal(null);
    const I = global.GAME_INTERP;
    I.resumeFromFullModal();
    if (I.running || I.waiting) return;
    const trig = onResultTrigger();
    if (trig && D.trigger(trig)) I.run(trig);
  }

  global.FullModalQuidditch = {
    color: 'rgba(120,200,255,0.9)',
    launch(opts) {
      if (launched) return;
      if (!global.QuidditchGame) return;
      launched = true;
      /* 연습 경기: _qd_series_opp 가 설정돼 있으면 3판 2선승 시리즈로 진행 */
      const opp = (opts && opts.opp) || D.getSystemVar('_qd_series_opp') || null;
      if (opp) {
        const lv = Number(D.getVar('qd_house_' + opp)) || 0;
        series = { best: 3, need: 2, wins: 0, losses: 0, played: 0, counted: false, opp: String(opp), boost: 1 + lv * 0.02 };
        D.setSystemVar('_prac_wins', 0);
        D.setSystemVar('_prac_losses', 0);
      } else {
        series = null;
      }
      D.setSystemVar('_qd_series_opp', '');
      openMatch(series ? series.opp : null, series ? series.boost : 1);
    },
    draw() { this.launch(); },
    hit() { return null; },
    setPressed() {},
    resolve(key) { done(key === 'win'); },
    /* 디버그용: 이벤트씬 전환 페이드 상태('idle' | 'enter-out' | 'enter-in' | 'shown' | 'leave-out' | 'leave-in' | 'abort-in') */
    get eventFadePhase() { return phase; },
  };
})(window);
