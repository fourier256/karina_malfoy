'use strict';
/* draw_title_card.js — 타이틀카드 레이어 (글자 단위 숫자 롤 + 라벨 페이드)
 *  지원 키(7종):
 *   - term_1_start, term_1_end
 *   - term_2_start, term_2_end
 *   - term_3_start, term_3_end
 *   - next_month (현재 _date → 다음 달 날짜 숫자 롤링)
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, goldTextAlpha, TITLE_FONT } = C;
  const D = global.GAME_DATA;

  const CARD_ENTER_FADE = 500;
  const CARD_HOLD       = 1000;
  const CARD_EXIT_FADE  = 600;

  const SIZE = 96, LABEL_SIZE = 72;
  const ROLL_DUR = 420, STAGGER = 220;
  const LABEL_DELAY = 500, LABEL_OUT = 300, LABEL_IN = 450;
  const ARC = SIZE * 0.9, SWING = SIZE * 0.14, LABEL_GAP = SIZE * 1.1;
  const ease = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

  const TitleCardSpec = {
    change(fromStr, toStr){
      const a = String(fromStr), b = String(toStr), n = Math.max(a.length, b.length);
      const tokens = [];
      for(let i = 0; i < n; i++){
        const ca = a[i] || ' ', cb = b[i] || ' ';
        if(ca !== cb && /[0-9]/.test(cb)) tokens.push({ roll:true, from:ca, to:cb });
        else tokens.push({ char:cb });
      }
      return { tokens, labelFrom:null, labelTo:null };
    },
    term(fromNo, toNo, label){
      const a = String(fromNo), b = String(toNo), n = Math.max(a.length, b.length);
      const tokens = [{char:'T'},{char:'E'},{char:'R'},{char:'M'},{char:' '}];
      for(let i = 0; i < n; i++){
        const ca = a[i] || ' ', cb = b[i] || ' ';
        if(ca !== cb) tokens.push({ roll:true, from:ca, to:cb });
        else tokens.push({ char:cb });
      }
      return { tokens, labelFrom:null, labelTo:label || null };
    },
  };

  function buildSpec(rawTitle){
    const k = String(rawTitle || '').trim().toLowerCase().replace(/\s+/g, '_');
    switch(k){
      case 'term_1_start': return TitleCardSpec.term(1, 1, 'START');
      case 'term_1_end':
      case 'term_1_over':  return TitleCardSpec.term(1, 1, 'END');
      case 'term_2_start': return TitleCardSpec.term(1, 2, 'START');
      case 'term_2_end':
      case 'term_2_over':  return TitleCardSpec.term(2, 2, 'END');
      case 'term_3_start': return TitleCardSpec.term(2, 3, 'START');
      case 'term_3_end':
      case 'term_3_over':  return TitleCardSpec.term(3, 3, 'END');
      case 'next_month': {
        const cur = D.date;
        const nxt = D.nextDateStr(cur);
        return TitleCardSpec.change(cur, nxt);
      }
      default: {
        const tokens = Array.from(String(rawTitle || '')).map(ch => ({ char:ch }));
        return { tokens, labelFrom:null, labelTo:null };
      }
    }
  }

  function rollCount(tokens){ let n = 0; for(const t of tokens) if(t.roll) n++; return n; }
  function rollEnd(tokens){ const n = rollCount(tokens); return n > 0 ? (n - 1) * STAGGER + ROLL_DUR : 0; }
  function labelChanges(spec){ return !!(spec.labelTo && spec.labelFrom && spec.labelTo !== spec.labelFrom); }
  function labelOnlyFadeIn(spec){ return !!(spec.labelTo && !spec.labelFrom); }

  function contentDur(spec){
    const re = rollEnd(spec.tokens || []);
    if(labelChanges(spec)) return re + LABEL_DELAY + LABEL_OUT + LABEL_IN;
    if(labelOnlyFadeIn(spec)) return re + LABEL_DELAY + LABEL_IN;
    return re;
  }

  function totalDur(spec){
    return CARD_ENTER_FADE + contentDur(spec) + CARD_HOLD + CARD_EXIT_FADE;
  }

  function phaseAlpha(spec, el){
    const exitStart = CARD_ENTER_FADE + contentDur(spec) + CARD_HOLD;
    if(el < CARD_ENTER_FADE) return ease(el / CARD_ENTER_FADE);
    if(el >= exitStart)      return 1 - ease((el - exitStart) / CARD_EXIT_FADE);
    return 1;
  }

  function drawGlyph(ctx, ch, x, y, alpha, size){
    goldTextAlpha(ctx, ch, x, y, size, TITLE_FONT, alpha, { align:'center', baseline:'middle', weight:700 });
  }

  let currentSpec = null;
  let startTime = 0;

  function drawContent(ctx, spec, el, globalAlpha){
    const tokens = spec.tokens || [];
    ctx.save();
    ctx.font = `700 ${SIZE}px ${TITLE_FONT}`;
    const widths = tokens.map(t => ctx.measureText((t.roll ? t.to : t.char) || ' ').width);
    ctx.restore();

    const totalW = widths.reduce((a, b) => a + b, 0);
    const hasLabel = labelChanges(spec) || labelOnlyFadeIn(spec) || spec.labelTo || spec.labelFrom;
    const cy = SCENE_H / 2 - (hasLabel ? LABEL_GAP * 0.4 : 0);
    let penX = SCENE_W / 2 - totalW / 2;
    let rollIndex = 0;

    // 등장 페이드 완료 시점부터 롤 애니메이션 시작
    const animEl = Math.max(0, el - CARD_ENTER_FADE);

    for(let i = 0; i < tokens.length; i++){
      const t = tokens[i], w = widths[i], gx = penX + w / 2;
      if(!t.roll){
        drawGlyph(ctx, t.char, gx, cy, globalAlpha, SIZE);
      } else {
        const st = rollIndex * STAGGER;
        const p = ease((animEl - st) / ROLL_DUR);
        if(animEl < st){
          drawGlyph(ctx, t.from, gx, cy, globalAlpha, SIZE);
        } else if(p >= 1){
          drawGlyph(ctx, t.to, gx, cy, globalAlpha, SIZE);
        } else {
          const swing = Math.sin(p * Math.PI) * SWING;
          drawGlyph(ctx, t.from, gx + swing, cy + ARC * p,       (1 - p) * globalAlpha, SIZE);
          drawGlyph(ctx, t.to,   gx + swing, cy - ARC * (1 - p), p * globalAlpha,       SIZE);
        }
        rollIndex++;
      }
      penX += w;
    }

    const re = rollEnd(tokens);
    const ly = cy + LABEL_GAP;
    const drawLabel = (text, a) => {
      goldTextAlpha(ctx, text, SCENE_W / 2, ly, LABEL_SIZE, TITLE_FONT, a * globalAlpha,
        { align:'center', baseline:'middle', weight:700 });
    };

    if(labelChanges(spec)){
      const t0 = re + LABEL_DELAY;
      if(animEl < t0) drawLabel(spec.labelFrom, 1);
      else if(animEl < t0 + LABEL_OUT) drawLabel(spec.labelFrom, 1 - ease((animEl - t0) / LABEL_OUT));
      else drawLabel(spec.labelTo, ease((animEl - t0 - LABEL_OUT) / LABEL_IN));
    } else if(labelOnlyFadeIn(spec)){
      const t0 = re + LABEL_DELAY;
      if(animEl >= t0) drawLabel(spec.labelTo, ease((animEl - t0) / LABEL_IN));
    }
  }

  global.TitleCardSpec = TitleCardSpec;
  global.DrawTitleCard = {
    CARD_ENTER_FADE, CARD_HOLD, CARD_EXIT_FADE,
    ROLL_DUR, STAGGER, LABEL_DELAY, LABEL_OUT, LABEL_IN,
    Spec: TitleCardSpec,
    buildSpec, totalDur,
    get active(){ return !!currentSpec; },
    show(newSpec){ currentSpec = newSpec; startTime = performance.now(); },
    hide(){ currentSpec = null; },

    draw(ctx){
      if(!currentSpec) return;
      const el = performance.now() - startTime;
      const a = phaseAlpha(currentSpec, el);
      if(a <= 0) return;

      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      ctx.restore();

      drawContent(ctx, currentSpec, el, a);
    },
  };
})(window);
