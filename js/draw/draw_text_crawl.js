'use strict';
/* draw_text_crawl.js — text_crawl 레이어(전체화면 내레이션).
 *  텍스트 리스트를 받아 화면 중앙에 줄마다 순차적으로 슬라이드업 + 페이드인 연출.
 *  다 올라오면 다음 액션으로 진행되며, wait_for_text_crawl_touch 시 깜빡이는 삼각형으로 넛지.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, goldTextAlpha, TITLE_FONT, smooth } = C;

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
  const MAX_TEXT_W   = SCENE_W - 80;   // 좌우 40px 여백 — 넘치는 줄은 폰트 자동 축소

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

  function drawBackdrop(ctx){
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);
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
      //drawBackdrop(ctx);
      const el = instantDone ? Infinity : (pendingStart ? 0 : (performance.now() - started));
      const totalH = lines.length * (LINE_SIZE + LINE_GAP) - LINE_GAP;
      let baseY = SCENE_H / 2 - totalH / 2 + LINE_SIZE / 2;

      for(let i = 0; i < lines.length; i++){
        const appear = i * LINE_STAGGER;
        const p = instantDone ? 1 : smooth((el - appear) / LINE_DUR);
        if(p > 0){
          const yOffset = (1 - p) * SLIDE_DIST;
          /* 줄 폭이 캔버스를 넘으면 이 줄만 폰트를 줄여 양끝 잘림 방지 (줄 간격은 LINE_SIZE 유지) */
          let fs = LINE_SIZE;
          ctx.save();
          ctx.font = `600 ${fs}px ${TITLE_FONT}`;
          const tw = ctx.measureText(lines[i]).width;
          ctx.restore();
          if(tw > MAX_TEXT_W) fs = Math.max(20, Math.floor(fs * MAX_TEXT_W / tw));
          goldTextAlpha(
            ctx, lines[i],
            SCENE_W / 2, baseY + yOffset,
            fs, TITLE_FONT, p,
            { align:'center', baseline:'middle', weight:600 }
          );
        }
        baseY += LINE_SIZE + LINE_GAP;
      }

      if(showNudge){
        drawNudgeTriangle(ctx, SCENE_W / 2, Math.min(SCENE_H - 120, baseY + 44));
      }
    },
  };
})(window);
