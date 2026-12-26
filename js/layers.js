'use strict';
/* layers.js — 드로우 스택 매니저 + 최상위 Toast / Tooltip / CustomButtons 모듈.
 *
 *  [GUI 전환 효과]
 *   등장: 논리위치 +FX.dist px 아래에서 알파 0→1 로 올라오며 논리위치에 안착
 *   퇴장: 논리위치에서 -FX.dist px 위로 이동하며 알파 1→0
 *  - 퇴장은 "숨김 호출 시점"에 레이어를 오프스크린에 스냅샷(고스트)해 두고 그것을 페이드시킨다.
 *    (hide_* 핸들러가 직후에 내용을 비우기 때문에 라이브 내용으로는 페이드아웃이 불가능)
 *  - 전환 중에만 오프스크린 버퍼를 쓰고, 평상시(p=1)는 기존처럼 직접 그린다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, BODY_FONT, smooth, clamp01 } = C;

  const visible = {
    background: true,
    stand:      false,
    hub:        false,
    control:    false,
    modal:      false,
    full_modal: false,
    dialog:     false,
    text_crawl: false,
    title_card: false,
  };

  Object.defineProperty(visible, 'consol', {
    get(){ return visible.control; },
    set(v){ setVisible('control', v); },   // 직접 대입해도 전환 효과를 타도록
  });

  let modalKind = null;       // 'inventory' | 'shop' | 'slideshow' | 'schedule' | null
  let fullModalKind = null;   // 'quididch' | 'adventure' | null

  const filters = {
    bg:  { alpha:0, color:'#000' },
    fg:  { alpha:0, color:'#000' },
    all: { alpha:0, color:'#000' },
  };

  // ════════════════════════════════════════════════════════
  //  GUI 전환 효과 엔진
  // ════════════════════════════════════════════════════════
  const FX = {
    enabled: true,   // false면 예전처럼 즉시 나타나고 사라짐
    dur:     220,    // 전환 시간(ms)
    dist:    16,     // 이동 거리(px)
  };

  // 전환 대상 레이어. (text_crawl 을 넣고 싶으면 여기와 painters, logicalOn 에 추가)
  const FX_LAYERS = ['stand', 'hub', 'control', 'modal', 'dialog', 'dialog_btn', 'custom_btn'];

  const fx = {};
  for(const n of FX_LAYERS) fx[n] = { p:0, target:0, ghosts:[] };

  let fxMute = false;      // resetAll 중에는 고스트를 만들지 않는다
  let curDpr = 1;          // compose 때마다 갱신
  let lastFxT = 0;
  let hubSmall = 0;        // [추가] 0=전체, 1=small. 모달이 켜지면 1로 올라간다


  // 각 레이어를 주어진 ctx(논리좌표계)에 그리는 함수
  const painters = {
    stand:      c => global.DrawStand.draw(c),
    hub:        c => { global.DrawHub.setCompact(smooth(hubSmall)); if(global.DrawHub.setSeasonalHidden) global.DrawHub.setSeasonalHidden(logicalOn('modal')); global.DrawHub.draw(c); },
    control:    c => global.DrawConsol.draw(c),
    modal:      c => paintModal(c),
    dialog:     c => { const D = global.DrawDialog; if(D.drawBox) D.drawBox(c); else D.draw(c); },
    dialog_btn: c => { const D = global.DrawDialog; if(D.drawButtons) D.drawButtons(c); },
    custom_btn: c => global.DrawCustomButtons.draw(c),
  };

  function paintModal(c){
    if(modalKind === 'inventory') global.ModalInventory.draw(c);
    else if(modalKind === 'shop') global.ModalShop.draw(c);
    else if(modalKind === 'slideshow') global.ModalSlideshow.draw(c);
    else if(modalKind === 'schedule' && global.ModalSchedule) global.ModalSchedule.draw(c);
    else if(modalKind === 'mainmenu' && global.ModalMainMenu) global.ModalMainMenu.draw(c);
    else if(modalKind === 'status' && !global.ModalStatus){
      // 모듈이 없으면 최소 패널이라도 그려 'X만 보이는' 상태를 만들지 않는다
      const o = global.ChipModalFrame.origin();
      c.save();
      c.fillStyle = 'rgba(6,10,8,0.94)'; c.fillRect(o.x, o.y, global.ChipModalFrame.W, global.ChipModalFrame.H);
      c.strokeStyle = 'rgba(212,175,95,0.9)'; c.lineWidth = 3;
      c.strokeRect(o.x + 2, o.y + 2, global.ChipModalFrame.W - 4, global.ChipModalFrame.H - 4);
      c.fillStyle = '#e9f3ec'; c.font = '700 36px sans-serif'; c.textAlign = 'center';
      c.fillText('STATUS (모듈 미로드)', o.x + global.ChipModalFrame.W/2, o.y + 120);
      c.restore();
    }
    else if(modalKind === 'status' && global.ModalStatus){
      try { global.ModalStatus.draw(c); }
      catch(err){
        console.error('ModalStatus draw 실패', err);
        c.save(); c.fillStyle = '#ff5a4a'; c.font = '700 28px monospace'; c.textAlign = 'center';
        c.fillText('STATUS DRAW ERROR', SCENE_W/2, SCENE_H/2 - 60);
        c.fillText(String(err && err.message || err), SCENE_W/2, SCENE_H/2 - 20);
        c.restore();
      }
    }
    // [수정] 닫기(X)는 언제나 최상단 — 내용/글로우에 가려지지 않도록 마지막에 다시 그린다
    if(modalKind !== 'slideshow' && modalKind !== 'mainmenu' && global.ChipModalFrame){
      const o = global.ChipModalFrame.origin();
      global.ChipModalFrame.drawClose(c, o.x, o.y, false);
    }
  }

  // 모험모드 중 이벤트씬(전투 앱이 숨겨지고 본게임 캔버스에 이벤트가 나오는 중)인가?
  //  → 배경은 solid black, 캐릭터 스탠드(WebM/이미지)와 HUD/UI(hub·control)는 전부 숨긴다.
  function isAdvEventBlackout(){
    const FM = global.FullModalAdventure;
    if(FM && typeof FM.isTransitioning === 'function' && FM.isTransitioning()) return true;
    if(fullModalKind !== 'adventure') return false;
    const CG = global.CombatGame;
    if(!CG || typeof CG.isOpen !== 'function') return false;
    return !CG.isOpen();
  }
  const EVENT_HIDDEN_LAYERS = { stand: 1, hub: 1, control: 1 };

  /* 슬라이드쇼 모달이 떠 있는 동안에는 스탠드 레이어를 그리지 않는다(레이어 레벨 근본 차단).
   * visible.stand 플래그는 그대로 두므로 슬라이드가 닫히면 원래 상태로 자동 복귀한다. */
  function slideshowHidesStand(){ return !!(visible.modal && modalKind === 'slideshow'); }

  // "논리적으로" 지금 켜져 있어야 하는가
  function logicalOn(name){
    if(name === 'stand' && slideshowHidesStand()) return false;
    switch(name){
      case 'modal':      return !!(visible.modal && modalKind);
      case 'dialog_btn': return !!(global.DrawDialog && global.DrawDialog.buttons.length);
      case 'custom_btn': return customBtns.length > 0;
      default:
        if(EVENT_HIDDEN_LAYERS[name] && isAdvEventBlackout()) return false;
        return !!visible[name];
    }
  }

  // ── 오프스크린 캔버스 풀 (최대 3개 보관) ──
  const pool = [];
  function acquireCanvas(){
    const c = pool.pop() || document.createElement('canvas');
    const w = Math.round(SCENE_W * curDpr), h = Math.round(SCENE_H * curDpr);
    if(c.width !== w || c.height !== h){ c.width = w; c.height = h; }
    const g = c.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(curDpr, 0, 0, curDpr, 0, 0);
    return c;
  }
  function releaseCanvas(c){ if(pool.length < 3) pool.push(c); }

  // 숨김 시작: 지금 화면 상태를 고스트로 떠 두고, 라이브 쪽은 0으로 리셋.
  // 반드시 "내용이 지워지기 전"에 호출해야 한다.
  function hideFx(name){
    if(fxMute || !FX.enabled) return;
    const s = fx[name];
    if(!s || s.p <= 0.001) return;       // 아직 화면에 안 나온 상태면 고스트 불필요
    const c = acquireCanvas();
    painters[name](c.getContext('2d'));
    s.ghosts.push({ c, q: s.p });        // 현재 불투명도에서 이어서 사라진다
    s.p = 0;
  }

  function stepFx(now){
    const dt = lastFxT ? Math.min(60, now - lastFxT) : 0;
    lastFxT = now;
    const k = dt / FX.dur;
    const _blk = isAdvEventBlackout();
    if(_blk){
      // 이벤트씬 블랙아웃: 스탠드·HUD 는 고스트 페이드 없이 즉시 제거
      for(const name of FX_LAYERS){
        if(!EVENT_HIDDEN_LAYERS[name]) continue;
        const s = fx[name];
        for(const g of s.ghosts) releaseCanvas(g.c);
        s.ghosts.length = 0;
        s.p = 0; s.target = 0;
      }
    }

    // [추가] 모달이 켜져 있으면 hub 우측 status 를 small 로 접는다
    const wantSmall = logicalOn('modal') ? 1 : 0;
    if(!FX.enabled || fx.hub.p <= 0) hubSmall = wantSmall;   // 효과 off / hub 가 아직 안 보이면 즉시 맞춤
    else hubSmall = wantSmall ? Math.min(1, hubSmall + k) : Math.max(0, hubSmall - k);
    for(const name of FX_LAYERS){
      const s = fx[name];
      s.target = logicalOn(name) ? 1 : 0;
      s.p = s.target ? Math.min(1, s.p + k) : 0;
      for(let i = s.ghosts.length - 1; i >= 0; i--){
        const g = s.ghosts[i];
        g.q -= k;
        if(g.q <= 0){ releaseCanvas(g.c); s.ghosts.splice(i, 1); }
      }
    }
  }

  function resetFx(){
    for(const name of FX_LAYERS){
      const s = fx[name];
      for(const g of s.ghosts) releaseCanvas(g.c);
      s.ghosts.length = 0;
      s.p = 0; s.target = 0;
    }
  }

  function blitAlpha(ctx, canvas, alpha, dy){
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(canvas, 0, dy, SCENE_W, SCENE_H);   // 버퍼는 dpr 해상도, 목적지는 논리좌표
    ctx.restore();
  }

  function drawFxLayer(ctx, name){
    if(EVENT_HIDDEN_LAYERS[name] && isAdvEventBlackout()) return;
    if(name === 'stand' && slideshowHidesStand()) return;   // 슬라이드 중 스탠드(고스트 포함) 렌더 스킵
    if(!FX.enabled){
      if(logicalOn(name)) painters[name](ctx);
      return;
    }
    const s = fx[name];

    // 1) 사라지는 중인 고스트: 위로(-dist) 이동하며 투명해짐
    for(const g of s.ghosts){
      const a = smooth(g.q);
      blitAlpha(ctx, g.c, a, -(1 - a) * FX.dist);
    }

    // 2) 살아있는 레이어
    if(!s.target || s.p <= 0) return;
    if(s.p >= 1){ painters[name](ctx); return; }      // 평상시: 직접 그리기(비용 없음)

    // 등장 중: 버퍼에 그린 뒤 아래(+dist)에서 올라오며 불투명해짐
    const a = smooth(s.p);
    const c = acquireCanvas();
    painters[name](c.getContext('2d'));
    blitAlpha(ctx, c, a, (1 - a) * FX.dist);
    releaseCanvas(c);
  }

  // DrawDialog.clearButtons 를 감싸 선택지 버튼이 사라지기 직전에 스냅샷한다.
  // (draw_dialog.js 가 로드된 뒤 첫 compose 에서 한 번만 설치)
  let dialogHooked = false;
  function hookDialog(){
    const DD = global.DrawDialog;
    if(dialogHooked || !DD || typeof DD.clearButtons !== 'function' || typeof DD.drawButtons !== 'function') return;
    const orig = DD.clearButtons;
    DD.clearButtons = function(){
      if(DD.buttons.length) hideFx('dialog_btn');
      return orig.apply(DD, arguments);
    };
    dialogHooked = true;
  }

  // ════════════════════════════════════════════════════════
  //  가시성 / 모달 제어
  // ════════════════════════════════════════════════════════
  function normLayerName(name){ return name === 'consol' ? 'control' : name; }

  function setVisible(name, v){
    const k = normLayerName(name);
    if(!(k in visible)) return;
    v = !!v;
    if(!v && visible[k] && fx[k]) hideFx(k);   // 플래그를 바꾸기 전에 스냅샷
    visible[k] = v;
    /* 크롤 레이어를 내릴 때는 넛지 표시·라인을 반드시 비운다(잔상 방지) */
    if(k === 'text_crawl' && !v && global.DrawTextCrawl && global.DrawTextCrawl.clear) global.DrawTextCrawl.clear();
  }
  function isVisible(name){ return !!visible[normLayerName(name)]; }

  function audioSfx(name, opts){ try { if(global.GameAudio) global.GameAudio.playSfx(name, opts); } catch(e){} }
  let _prevModalKind = null;
  function showModal(kind){
    if(kind && kind === modalKind && visible.modal) return;
    if(visible.modal && modalKind) hideFx('modal');   // 닫기 or 다른 모달로 교체 → 이전 모달은 고스트로
    modalKind = kind || null;
    visible.modal = !!kind;
    /* 모달 열림음 (일러스트 슬라이드쇼는 스크립트 연출이라 제외) */
    if(kind && kind !== 'slideshow' && kind !== _prevModalKind) audioSfx('modal_open');
    _prevModalKind = kind || null;
  }
  function closeModalKind(kind){
    if(!kind || modalKind === kind){
      const had = !!(visible.modal && modalKind);
      const closedKind = modalKind;
      if(had) hideFx('modal');
      modalKind = null;
      visible.modal = false;
      _prevModalKind = null;
      if(had && closedKind !== 'slideshow') audioSfx('ui_cancel');
    }
  }
  function showFullModal(kind){ fullModalKind = kind; visible.full_modal = !!kind; }
  function closeFullModalKind(kind){ if(!kind || fullModalKind === kind){ fullModalKind = null; visible.full_modal = false; } }

  function resolveColor(c){
    if(!c || c === 'black') return '#000';
    if(c === 'white') return '#fff';
    return String(c);
  }
  function setFilter(which, alpha, color){
    const f = filters[which]; if(!f) return;
    f.alpha = clamp01(alpha);
    if(color) f.color = resolveColor(color);
  }
  function drawFilter(ctx, which){
    const f = filters[which];
    if(!f || f.alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = f.alpha;
    ctx.fillStyle = f.color;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r){
    r = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }

  function measureWrappedLines(ctx, text, maxW, font){
    ctx.save();
    ctx.font = font;
    const result = [];
    for(const para of String(text || '').split('\n')){
      let line = '';
      for(const ch of Array.from(para)){
        const test = line + ch;
        if(ctx.measureText(test).width > maxW && line){
          result.push(line);
          line = ch;
        } else {
          line = test;
        }
      }
      result.push(line);
    }
    ctx.restore();
    return result;
  }

  // ── 상단 Toast ──
  const toasts = [];
  const TOAST_FADE_IN = 180;
  const TOAST_FADE_OUT = 280;

  global.DrawToast = {
    show(text, durationSec){
      const durMs = Math.max(400, (Number(durationSec) || 2) * 1000);
      toasts.push({
        text: String(text == null ? '' : text),
        start: performance.now(),
        dur: durMs,
      });
      if(toasts.length > 4) toasts.shift();
    },
    clear(){ toasts.length = 0; },
    draw(ctx){
      if(!toasts.length) return;
      const now = performance.now();
      /* 상단 HUD(좌상단 날짜 카드·우상단 상태 카드) 아래로 배치해 HUD 를 가리지 않는다 */
      let startY = 36;
      const L = global.GAME_LAYERS;
      if(L && L.isVisible && L.isVisible('hub') && !(L.isAdvEventBlackout && L.isAdvEventBlackout()) && global.DrawHub){
        const ir = global.DrawHub.infoRect();
        const sr = global.DrawHub.statusRect();
        startY = Math.max(ir.y + ir.h + 54, sr.y + sr.h) + 14;
      }
      let curY = startY;
      const fontSize = 30, padX = 36, padY = 20, lineGap = 8, maxW = SCENE_W - 160;
      const fontStr = `${fontSize}px ${BODY_FONT}`;

      for(let i = toasts.length - 1; i >= 0; i--){
        if(now - toasts[i].start >= toasts[i].dur) toasts.splice(i, 1);
      }
      for(const item of toasts){
        const el = now - item.start;
        let alpha = 1;
        if(el < TOAST_FADE_IN) alpha = smooth(el / TOAST_FADE_IN);
        else if(el > item.dur - TOAST_FADE_OUT) alpha = smooth((item.dur - el) / TOAST_FADE_OUT);

        const lines = measureWrappedLines(ctx, item.text, maxW, fontStr);
        ctx.save();
        ctx.font = fontStr;
        let textW = 0;
        for(const ln of lines) textW = Math.max(textW, ctx.measureText(ln).width);
        const bw = Math.ceil(textW + padX * 2);
        const bh = Math.ceil(lines.length * fontSize + (lines.length - 1) * lineGap + padY * 2);
        const bx = Math.round((SCENE_W - bw) / 2);
        const slideOffset = (1 - alpha) * -10;
        const by = Math.round(curY + slideOffset);

        ctx.globalAlpha = alpha;
        roundRectPath(ctx, bx, by, bw, bh, 22);
        ctx.fillStyle = 'rgba(12, 16, 22, 0.90)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(212, 175, 95, 0.85)';
        ctx.stroke();

        ctx.fillStyle = '#f5ecd5';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        let ty = by + padY;
        for(const ln of lines){
          ctx.fillText(ln, SCENE_W / 2, ty);
          ty += fontSize + lineGap;
        }
        ctx.restore();
        curY += bh + 16;
      }
    },
  };

  // ── 최상위 Tooltip (X 버튼으로 닫기) ──
  let activeTooltip = null;

  global.DrawTooltip = {
    get active(){ return !!activeTooltip; },
    show(x, y, text){
      activeTooltip = {
        reqX: Number(x) || SCENE_W / 2,
        reqY: Number(y) || SCENE_H / 2,
        text: String(text == null ? '' : text),
        box: null,
        close: null,
      };
    },
    hide(){ activeTooltip = null; },
    draw(ctx){
      if(!activeTooltip) return;
      const fontSize = 30, padL = 32, padR = 84, padY = 26, lineGap = 10;
      const maxTextW = 680;
      const fontStr = `${fontSize}px ${BODY_FONT}`;
      const lines = measureWrappedLines(ctx, activeTooltip.text, maxTextW, fontStr);

      ctx.save();
      ctx.font = fontStr;
      let textW = 0;
      for(const ln of lines) textW = Math.max(textW, ctx.measureText(ln).width);
      const bw = Math.max(240, Math.ceil(textW + padL + padR));
      const bh = Math.max(92, Math.ceil(lines.length * fontSize + (lines.length - 1) * lineGap + padY * 2));

      let bx = Math.round(activeTooltip.reqX);
      let by = Math.round(activeTooltip.reqY);
      if(bx + bw > SCENE_W - 16) bx = SCENE_W - 16 - bw;
      if(bx < 16) bx = 16;
      if(by + bh > SCENE_H - 16) by = SCENE_H - 16 - bh;
      if(by < 16) by = 16;

      const closeSize = 48;
      const cx = bx + bw - closeSize - 16;
      const cy = by + 16;
      activeTooltip.box = { x:bx, y:by, w:bw, h:bh };
      activeTooltip.close = { x:cx, y:cy, w:closeSize, h:closeSize };

      roundRectPath(ctx, bx, by, bw, bh, 20);
      ctx.fillStyle = 'rgba(12, 16, 22, 0.94)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(218, 182, 102, 0.95)';
      ctx.stroke();

      ctx.fillStyle = '#f5f2e9';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let ty = by + padY;
      for(const ln of lines){
        ctx.fillText(ln, bx + padL, ty);
        ty += fontSize + lineGap;
      }

      roundRectPath(ctx, cx, cy, closeSize, closeSize, 10);
      ctx.fillStyle = 'rgba(193, 160, 90, 0.20)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(218, 182, 102, 0.8)';
      ctx.stroke();

      const m = 14;
      ctx.beginPath();
      ctx.moveTo(cx + m, cy + m); ctx.lineTo(cx + closeSize - m, cy + closeSize - m);
      ctx.moveTo(cx + closeSize - m, cy + m); ctx.lineTo(cx + m, cy + closeSize - m);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f4d070';
      ctx.stroke();
      ctx.restore();
    },
    hitClose(px, py){
      if(!activeTooltip || !activeTooltip.close) return false;
      const c = activeTooltip.close;
      return px>=c.x && px<=c.x+c.w && py>=c.y && py<=c.y+c.h;
    },
    hitBox(px, py){
      if(!activeTooltip || !activeTooltip.box) return false;
      const b = activeTooltip.box;
      return px>=b.x && px<=b.x+b.w && py>=b.y && py<=b.y+b.h;
    },
  };

  // ── 동적 커스텀 배치 버튼 ──
  let customBtns = [];
  let pressedCustom = -1;
  const DEF_CIRCLE_SIZE = 148;
  // 하단 3×2 텍스트 버튼 그리드(x = 16 + col*356, y = 1624 + row*144)의 0..5 인덱스.
  // 그리드 밖 버튼이면 -1.
  function textBtnGridIdx(x, y){
    if(Number(y) >= 1600){
      const col = Math.round((Number(x) - 16) / 356);
      const row = Math.round((Number(y) - 1624) / 144);
      if(col >= 0 && col < 3 && row >= 0 && row < 2) return row * 3 + col;
    }
    return -1;
  }

  global.DrawCustomButtons = {
    get list(){ return customBtns; },
    addText(x, y, text, trigger){
      customBtns.push({ kind:'text', x:Number(x)||0, y:Number(y)||0, text:String(text||''), trigger,
        gridIdx: textBtnGridIdx(x, y) });
    },
    addCircle(x, y, icon, trigger){
      customBtns.push({ kind:'circle', x:Number(x)||0, y:Number(y)||0, icon:String(icon||''), trigger });
    },
    addLong(x, y, text, trigger){
      customBtns.push({ kind:'long', x:Number(x)||0, y:Number(y)||0, text:String(text||''), trigger });
    },
    clear(){
      if(customBtns.length) hideFx('custom_btn');   // 비우기 직전에 스냅샷 → 위로 사라짐
      customBtns = [];
      pressedCustom = -1;
    },
    setPressed(i){ pressedCustom = i; },
    clearPressed(){ pressedCustom = -1; },
    triggerAt(i){ return (i>=0 && i<customBtns.length) ? customBtns[i].trigger : null; },
    gridAt(i){ return (i>=0 && i<customBtns.length) ? (customBtns[i].gridIdx != null ? customBtns[i].gridIdx : -1) : -1; },
    hit(px, py){
      for(let i = customBtns.length - 1; i >= 0; i--){
        const b = customBtns[i];
        if(b.kind === 'text') {
          const isBot = (b.y >= 1600);
          const bw = isBot ? 336 : undefined, bh = isBot ? 128 : undefined;
          if(global.ChipButtonText.hit(px, py, b.x, b.y, bw, bh)) return i;
        }
        if(b.kind === 'circle' && global.ChipButtonCircle.hit(px, py, b.x, b.y, DEF_CIRCLE_SIZE)) return i;
        if(b.kind === 'long' && global.ChipButtonLong.hit(px, py, b.x, b.y)) return i;
      }
      return -1;
    },
    draw(ctx){
      for(let i = 0; i < customBtns.length; i++){
        const b = customBtns[i], pushed = (pressedCustom === i);
        if(b.kind === 'text') {
          const isBot = (b.y >= 1600);
          global.ChipButtonText.draw(ctx, b.x, b.y, b.text, pushed, isBot ? 336 : undefined, isBot ? 128 : undefined, isBot ? 'button_bottom' : undefined);
        }
        else if(b.kind === 'circle') global.ChipButtonCircle.draw(ctx, b.x, b.y, DEF_CIRCLE_SIZE, b.icon, pushed);
        else if(b.kind === 'long') global.ChipButtonLong.draw(ctx, b.x, b.y, b.text, pushed);
      }
    },
  };

  function blit(ctx, buf, x, y){ if(buf) ctx.drawImage(buf, x, y); }

  function compose(ctx){
    // main.js 가 걸어 둔 dpr 스케일을 읽어 오프스크린 버퍼 해상도를 맞춘다.
    const tf = ctx.getTransform ? ctx.getTransform() : null;
    curDpr = (tf && tf.a) || 1;
    hookDialog();
    stepFx(performance.now());

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);

    const _eventBlack = isAdvEventBlackout();
    if(visible.background && !_eventBlack) global.DrawBackground.draw(ctx);
    if(!_eventBlack) drawFilter(ctx, 'bg');

    drawFxLayer(ctx, 'stand');
    if(!_eventBlack) drawFilter(ctx, 'fg');

    if(visible.text_crawl) global.DrawTextCrawl.draw(ctx);   // 자체 줄 애니메이션이 있어 제외
    drawFxLayer(ctx, 'hub');
    drawFxLayer(ctx, 'control');
    drawFxLayer(ctx, 'modal');

    if(visible.full_modal && fullModalKind){
      if(fullModalKind==='quididch' || fullModalKind==='quidditch') global.FullModalQuidditch.draw(ctx);
      else if(fullModalKind==='adventure') global.FullModalAdventure.draw(ctx);
    }

    drawFxLayer(ctx, 'dialog');       // 대화 박스
    drawFxLayer(ctx, 'dialog_btn');   // 선택지 버튼
    drawFxLayer(ctx, 'custom_btn');   // 하단 3×2 등 동적 버튼

    drawFilter(ctx, 'all');
    if(visible.title_card) global.DrawTitleCard.draw(ctx);   // all 필터 위

    global.DrawToast.draw(ctx);
    global.DrawTooltip.draw(ctx);
    /* 사운드 토글 버튼 (최상단 · 상단 두 카드 사이) */
    if(global.GameAudio && global.GameAudio.drawToggle) global.GameAudio.drawToggle(ctx);
  }

  global.GAME_LAYERS = {
    visible, filters, resolveColor, FX,
    isAdvEventBlackout,
    get modalKind(){ return modalKind; },
    get fullModalKind(){ return fullModalKind; },
    setVisible, isVisible,
    showModal, closeModalKind,
    showFullModal, closeFullModalKind,
    setFilter, compose, blit,
    resetAll(){
      fxMute = true;                              // 리셋 중에는 고스트 생성 금지
      for(const k of Object.keys(visible)) visible[k] = false;
      visible.background = true;
      modalKind = null; fullModalKind = null;
      for(const f of Object.values(filters)){ f.alpha=0; f.color='#000'; }
      global.DrawToast.clear();
      global.DrawTooltip.hide();
      global.DrawCustomButtons.clear();
      resetFx();
      fxMute = false;
    },
  };
})(window);
