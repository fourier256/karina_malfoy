'use strict';
/* draw_text_crawl.js — text_crawl 레이어(전체화면 내레이션).
 *  텍스트 리스트를 받아 화면 중앙에 줄마다 순차적으로 슬라이드업 + 페이드인 연출.
 *  다 올라오면 다음 액션으로 진행되며, wait_for_text_crawl_touch 시 깜빡이는 삼각형으로 넛지.
 *  밝은 일러스트 위에서도 읽히도록 반투명 암막 판 + 밝은 금색/진한 외곽선으로 그린다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, TITLE_FONT, smooth } = C;

  let lines = [];
  let started = 0;
  let pendingStart = false;
  let instantDone = false;
  let showNudge = false;

  const LINE_STAGGER = 650;   // 줄 간 등장 간격(ms)
  const LINE_DUR     = 850;   // 한 줄 슬라이드+페이드 시간(ms)
  const SLIDE_DIST   = 42;    // 아래에서 위로 올라오는 슬라이드 거리(px)
  const LINE_SIZE    = 38;
  const LINE_GAP     = 30;
  const MIN_SIZE     = 24;    // 자동 축소 시 최소 폰트 크기 (너무 작아지지 않게)
  const MAX_TEXT_W   = SCENE_W - 96;   // 좌우 48px 여백 — 넘치는 줄은 폰트 자동 축소
  const FRAME_PAD_X  = 44, FRAME_PAD_Y = 34;

  function normalizeLines(input){
    if(Array.isArray(input)){
      const out = [];
      for(const item of input){
        for(const s of String(item ?? '').split('\n')) out.push(s);
      }
      return out;
    }
    if(input == null || input === '') return [];
    return String(input).split('\n');
  }

  function totalAnimMs(){
    if(!lines.length) return 0;
    return (lines.length - 1) * LINE_STAGGER + LINE_DUR;
  }

  /* 줄별 표시 폰트 크기 계산 (넘치는 줄만 축소) */
  function sizeForLine(ctx, text){
    let fs = LINE_SIZE;
    ctx.save();
    ctx.font = `700 ${fs}px ${TITLE_FONT}`;
    const tw = ctx.measureText(text).width;
    ctx.restore();
    if(tw > MAX_TEXT_W) fs = Math.max(MIN_SIZE, Math.floor(fs * MAX_TEXT_W / tw));
    return fs;
  }

  /* 반투명 암막 판 — 밝은 그림 위에서도 2·3번째 줄까지 읽히게 */
  function drawPlate(ctx, cx, top, w, h, alpha){
    if(alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const x = cx - w / 2, r = 28;
    ctx.beginPath();
    ctx.moveTo(x + r, top);
    ctx.arcTo(x + w, top, x + w, top + h, r);
    ctx.arcTo(x + w, top + h, x, top + h, r);
    ctx.arcTo(x, top + h, x, top, r);
    ctx.arcTo(x, top, x + w, top, r);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,0.56)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(212,175,95,0.28)';
    ctx.stroke();
    ctx.restore();
  }

  /* 밝은 금색 + 진한 외곽선/그림자 텍스트 */
  function drawCrawlLine(ctx, text, cx, y, size, alpha){
    if(alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${size}px ${TITLE_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const g = ctx.createLinearGradient(0, y - size * 0.55, 0, y + size * 0.55);
    g.addColorStop(0, '#fffbe8');
    g.addColorStop(0.42, '#ffe9a6');
    g.addColorStop(0.76, '#e2b657');
    g.addColorStop(1, '#b3822e');
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size * 0.13);
    ctx.strokeStyle = 'rgba(8,5,1,0.92)';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.strokeText(text, cx, y);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = g;
    ctx.fillText(text, cx, y);
    ctx.restore();
  }

  function drawNudgeTriangle(ctx, cx, cy){
    const now = performance.now();
    const alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.008));
    const bounce = Math.sin(now * 0.008) * 5;
    const w = 26, h = 16;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(cx - w/2, cy - h/2 + bounce);
    ctx.lineTo(cx + w/2, cy - h/2 + bounce);
    ctx.lineTo(cx,       cy + h/2 + bounce);
    ctx.closePath();
    ctx.fillStyle = '#f4d070';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.restore();
  }

  global.DrawTextCrawl = {
    color:'rgba(255,255,255,0.9)',
    get pendingStart(){ return pendingStart; },

    setLines(input, opts){
      opts = opts || {};
      lines = normalizeLines(input);
      instantDone = false;
      showNudge = false;
      if(opts.defer){
        pendingStart = true;
        started = 0;
      } else {
        pendingStart = false;
        started = performance.now();
      }
    },
    startNow(){
      pendingStart = false;
      instantDone = false;
      started = performance.now();
    },
    finish(){
      pendingStart = false;
      instantDone = true;
    },
    setNudge(v){ showNudge = !!v; },
    clear(){
      lines = [];
      pendingStart = false;
      instantDone = false;
      showNudge = false;
    },
    get animating(){
      if(pendingStart || instantDone || !lines.length) return false;
      return (performance.now() - started) < totalAnimMs();
    },

    draw(ctx){
      if(!lines.length) return;
      const el = instantDone ? Infinity : (pendingStart ? 0 : (performance.now() - started));
      const totalH = lines.length * (LINE_SIZE + LINE_GAP) - LINE_GAP;
      const firstY = SCENE_H / 2 - totalH / 2 + LINE_SIZE / 2;

      /* 줄별 폰트 크기·폭을 먼저 계산해 암막 판 크기를 잡는다 */
      const sizes = [], widths = [];
      let maxW = 0;
      for(let i = 0; i < lines.length; i++){
        const fs = sizeForLine(ctx, lines[i]);
        sizes.push(fs);
        ctx.save(); ctx.font = `700 ${fs}px ${TITLE_FONT}`;
        const w = ctx.measureText(lines[i]).width; ctx.restore();
        widths.push(w);
        if(w > maxW) maxW = w;
      }
      const plateAlpha = instantDone ? 1 : smooth(el / LINE_DUR);
      const plateW = Math.min(SCENE_W - 24, Math.max(360, maxW + FRAME_PAD_X * 2));
      const plateTop = firstY - LINE_SIZE / 2 - FRAME_PAD_Y;
      const plateH = totalH + FRAME_PAD_Y * 2;
      drawPlate(ctx, SCENE_W / 2, plateTop, plateW, plateH, plateAlpha);

      let baseY = firstY;
      for(let i = 0; i < lines.length; i++){
        const appear = i * LINE_STAGGER;
        const p = instantDone ? 1 : smooth((el - appear) / LINE_DUR);
        if(p > 0){
          const yOffset = (1 - p) * SLIDE_DIST;
          drawCrawlLine(ctx, lines[i], SCENE_W / 2, baseY + yOffset, sizes[i], p);
        }
        baseY += LINE_SIZE + LINE_GAP;
      }

      if(showNudge){
        drawNudgeTriangle(ctx, SCENE_W / 2, Math.min(SCENE_H - 120, baseY + 44));
      }
    },
  };
})(window);
