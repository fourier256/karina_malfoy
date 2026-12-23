'use strict';
/* draw_dialog.js — dialog 레이어.
 *  상단 모달(236~1284) 바로 아래(1324~1580)에 위치하여 하단 3×2 버튼(1624~1896)과 겹치지 않는다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, LAYOUT, strokeBox } = C;
  const D = global.GAME_DATA;

  const BOX_W = LAYOUT.dialogW, BOX_H = LAYOUT.dialogH;   // 1048×256
  const BOX_X = Math.round((SCENE_W - BOX_W) / 2);
  const BOX_Y = 1324;

  const BTN_W = 1048, BTN_H = 96;
  const BTN_X = Math.round((SCENE_W - BTN_W) / 2);
  const BAND_CENTER_Y = Math.round(SCENE_H / 2 - 120);
  const BTN_GAP = 48;

  let name = '', body = '', mugKey = null;
  let started = 0, interval = 32;
  let pendingStart = false;
  let showNudge = false;
  let chars = [];
  const segmenter = (typeof Intl.Segmenter==='function') ? new Intl.Segmenter('ko',{granularity:'grapheme'}) : null;

  let buttons = [];
  let pressedBtn = -1;

  function setDialog(text, opts){
    opts = opts || {};
    name = opts.name != null ? String(opts.name) : '';
    mugKey = opts.mug ? String(opts.mug) : null;
    body = String(text == null ? '' : text);
    chars = segmenter ? Array.from(segmenter.segment(body), s=>s.segment) : Array.from(body);
    interval = Number.isFinite(opts.interval) ? Math.max(0, opts.interval) : 32;
    showNudge = false;
    if(opts.defer){
      pendingStart = true;
      started = 0;
    } else {
      pendingStart = false;
      started = performance.now();
    }
  }

  function startNow(){
    pendingStart = false;
    started = performance.now();
  }

  function clear(){
    name = ''; body = ''; mugKey = null; chars = [];
    pendingStart = false; showNudge = false;
  }

  function count(){
    if(pendingStart) return 0;
    if(interval === 0) return chars.length;
    return Math.min(chars.length, Math.floor((performance.now() - started) / interval));
  }

  function layoutButtons(n){
    const ys = [];
    const total = n*BTN_H + (n-1)*BTN_GAP;
    let y = BAND_CENTER_Y - total/2;
    for(let i = 0; i < n; i++){ ys.push(Math.round(y)); y += BTN_H + BTN_GAP; }
    return ys;
  }

  function drawNudgeTriangle(ctx, cx, cy){
    const now = performance.now();
    const alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.008));
    const bounce = Math.sin(now * 0.008) * 4;
    const w = 22, h = 14;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(cx - w/2, cy - h/2 + bounce);
    ctx.lineTo(cx + w/2, cy - h/2 + bounce);
    ctx.lineTo(cx,       cy + h/2 + bounce);
    ctx.closePath();
    ctx.fillStyle = '#f4d070';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.restore();
  }

  global.DrawDialog = {
    color:'rgba(255,160,120,0.9)',
    BOX_X, BOX_Y, BOX_W, BOX_H,

    setDialog, startNow, clear,
    get pendingStart(){ return pendingStart; },
    setNudge(v){ showNudge = !!v; },

    addButton(label, trigger, opts){ buttons.push({ label, trigger, needCoin: Number(opts && opts.needCoin) || 0 }); },
    /* 유료 선택지 잔액 부족 → 비활성 표시 (need_coin) */
    isDisabled(i){
      const b = buttons[i];
      if(!b || !(b.needCoin > 0)) return false;
      const coin = Number(D && D.coin) || 0;
      return coin < b.needCoin;
    },
    clearButtons(){ buttons = []; pressedBtn = -1; },
    get buttons(){ return buttons; },
    get empty(){ return !body; },
    get typing(){ return !pendingStart && count() < chars.length; },
    get visibleText(){ return chars.slice(0, count()).join(''); },
    finish(){ pendingStart = false; started = -Infinity; interval = 0; },

    drawBox(ctx){
      const dialogVis = global.GAME_LAYERS.isVisible('dialog');
      if(dialogVis && body){
        global.ChipDialogBox.draw(ctx, BOX_X, BOX_Y, name, this.visibleText, mugKey);
        if(showNudge && !buttons.length){
          drawNudgeTriangle(ctx, BOX_X + BOX_W - 38, BOX_Y + BOX_H - 30);
        }
      }
    },
    drawButtons(ctx){
      if(!buttons.length) return;
      const ys = layoutButtons(buttons.length);
      for(let i = 0; i < buttons.length; i++){
        global.ChipButtonDialog.draw(ctx, BTN_X, ys[i], buttons[i].label, pressedBtn === i, this.isDisabled(i));
      }
      strokeBox(ctx, 0, 0, SCENE_W, SCENE_H, this.color);
    },
    draw(ctx){ this.drawBox(ctx); this.drawButtons(ctx); },


    hitButton(px, py){
      if(!buttons.length) return -1;
      const ys = layoutButtons(buttons.length);
      for(let i = 0; i < buttons.length; i++){
        if(global.ChipButtonDialog.hit(px, py, BTN_X, ys[i])) return i;
      }
      return -1;
    },
    hitBox(px, py){
      return px>=BOX_X && px<=BOX_X+BOX_W && py>=BOX_Y && py<=BOX_Y+BOX_H;
    },
    setPressedBtn(i){ pressedBtn = i; },
    clearPressedBtn(){ pressedBtn = -1; },
    triggerAt(i){ return (i >= 0 && i < buttons.length) ? buttons[i].trigger : null; },
  };
})(window);
