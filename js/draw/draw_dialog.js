'use strict';
/* draw_dialog.js — dialog 레이어.
 *  상단 모달(236~1284) 바로 아래(1324~1580)에 위치하여 하단 3×2 버튼(1624~1896)과 겹치지 않는다.
 *
 *  인라인 강조 색상:
 *   · 마법/주문  「...」 · [...] (주문·마법 뒤 또는 알려진 주문 카드 이름; 대괄호 카드 표기 포함)  → 초록 #5ee67d
 *   · 돈/골드    +120G, 250 G, 1,000G, 금화 +500, +500 갈레온 등    → 금색 #ffd24d
 *   · 유물/아이템 「...」 (성물·유물·아이템 뒤 또는 알려진 비-마법 아이템 이름) → 금색 #ffd24d
 *   · 능력치     지능/도덕/체력/마법/매력/카리스마/피로도/스트레스/
 *                광기/호감도/인맥/평가 + 수식어(기숙사·교수·스네이프 교수 등) + 부호 붙은 숫자 → 청록 #4de0d6
 *                ('스트레스 -35 → 0' 같은 화살표 리셋형은 화살표 뒤 숫자까지 같은 색)
 *   · 명시적 태그 [g]...[/g], [gold]...[/gold], [stat]...[/stat] 지원 (태그는 화면에 노출되지 않음)
 *  일반 문자열은 예전과 완전히 같은 경로(ChipDialogBox.bodyText)로 그린다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, LAYOUT, strokeBox, BODY_FONT } = C;
  const D = global.GAME_DATA;

  const BOX_W = LAYOUT.dialogW, BOX_H = LAYOUT.dialogH;   // 1048×256
  const BOX_X = Math.round((SCENE_W - BOX_W) / 2);
  const BOX_Y = 1324;

  const BTN_W = 1048, BTN_H = 96;
  const BTN_X = Math.round((SCENE_W - BTN_W) / 2);
  const BAND_CENTER_Y = Math.round(SCENE_H / 2 - 120);
  const BTN_GAP = 48;

  // 본문 텍스트 기하( chip_dialog_box.js 의 bodyText 호출과 동일 )
  const BODY_SIZE = 30, BODY_LINE_GAP = 10;
  const BODY_TEXT_X = 256 + 32;   // MUG + 32 (ChipDialogBox.MUG 는 256)
  const BODY_TEXT_Y = 96;
  const BODY_MAX_W = BOX_W - (256 + 32) - 32;
  const BODY_DEFAULT_COLOR = '#f2f2f2';

  const RICH_COLORS = { magic:'#5ee67d', gold:'#ffd24d', stat:'#4de0d6' };
  const TAG_COLORS  = { g:RICH_COLORS.magic, gold:RICH_COLORS.gold, stat:RICH_COLORS.stat };

  let name = '', body = '', mugKey = null;
  let started = 0, interval = 32;
  let pendingStart = false;
  let showNudge = false;
  let chars = [];            // 화면에 표시되는 문자(그래핌) 목록 — 마크업 태그 제외
  let charColors = [];       // chars 와 같은 길이의 색상 배열(null이면 기본색)
  let hasColor = false;
  let buttons = [];
  let pressedBtn = -1;
  const segmenter = (typeof Intl.Segmenter==='function') ? new Intl.Segmenter('ko',{granularity:'grapheme'}) : null;

  // ── 인라인 색상 파서 ──────────────────────────────────────────────
  let spellSetCache = null, spellSetSig = '';
  let itemSetCache = null, itemSetSig = '';
  function _itemsArr(){
    let arr = null;
    try {
      const raw = D && D.masters && D.masters.items;
      arr = Array.isArray(raw) ? raw : (raw && raw.items) || null;
    } catch(e){ arr = null; }
    return arr;
  }
  function spellNameSet(){
    const arr = _itemsArr();
    if(!arr) return null;
    const sig = String(arr.length) + ':' + String(arr[0] && arr[0].id);
    if(spellSetCache && spellSetSig === sig) return spellSetCache;
    const set = {};
    for(const it of arr){
      if(it && it.tab === 'magic' && it.name) set[String(it.name)] = 1;
    }
    spellSetCache = set; spellSetSig = sig;
    return set;
  }
  /* 유물·귀중품·복식 등 비-마법 아이템 이름 — 「...」만으로도 금색 강조 */
  function itemNameSet(){
    const arr = _itemsArr();
    if(!arr) return null;
    const sig = String(arr.length) + ':' + String(arr[0] && arr[0].id);
    if(itemSetCache && itemSetSig === sig) return itemSetCache;
    const set = {};
    for(const it of arr){
      if(it && it.tab !== 'magic' && it.name) set[String(it.name)] = 1;
    }
    itemSetCache = set; itemSetSig = sig;
    return set;
  }

  function pushSeg(out, text, color){
    if(!text) return;
    if(out.length && out[out.length-1].color === (color||null)){
      out[out.length-1].text += text;
    } else {
      out.push({ text: text, color: color || null });
    }
  }

  function collect(re, text, color, ranges, pickAll){
    re.lastIndex = 0;
    let m;
    while((m = re.exec(text)) !== null){
      if(m[0].length === 0){ re.lastIndex++; continue; }
      if(pickAll){
        const inner = m[1] || '';
        if(!inner) continue;
        const base = m.index + m[0].indexOf(inner);
        const sub = /「[^」]+」/g; let mm;
        while((mm = sub.exec(inner)) !== null){
          ranges.push({ start: base + mm.index, end: base + mm.index + mm[0].length, color: color });
        }
      } else {
        ranges.push({ start: m.index, end: m.index + m[0].length, color: color });
      }
    }
  }

  function colorizePlain(text, out){
    if(!text) return;
    const ranges = [];

    // 1) 주문/마법 뒤의 「...」 (여러 개가 · 로 이어져도 전부)
    const magicCtx = /(?:주문|마법)\s*((?:「[^」]+」)(?:\s*[·,]\s*「[^」]+」)*)/g;
    collect(magicCtx, text, RICH_COLORS.magic, ranges, true);

    // 2) 알려진 마법 카드 이름은 「...」만으로도 주문으로 강조
    const spells = spellNameSet();
    if(spells){
      const bRe = /「([^」]+)」/g; let bm;
      while((bm = bRe.exec(text)) !== null){
        if(spells[bm[1]]){
          ranges.push({ start: bm.index, end: bm.index + bm[0].length, color: RICH_COLORS.magic });
        }
      }
      // 2-b) 대괄호 카드 표기 [...] 도 알려진 주문/카드 이름이면 동일하게 초록 강조
      //      (예: ([타격 주문]×5, [프로테고]×4, [말포이의 위엄]×1))
      const brRe = /\[([^\[\]]+)\]/g; let brm;
      while((brm = brRe.exec(text)) !== null){
        if(spells[brm[1]]){
          ranges.push({ start: brm.index, end: brm.index + brm[0].length, color: RICH_COLORS.magic });
        }
      }
    }

    // 2-1) 성물/유물/아이템 「...」 → 금색 (맥락 표현 + 알려진 비-마법 아이템 이름)
    collect(/(?:성물|유물|아이템)\s*((?:「[^」]+」)(?:\s*[·,]\s*「[^」]+」)*)/g, text, RICH_COLORS.gold, ranges, true);
    const items = itemNameSet();
    if(items){
      const rRe = /「([^」]+)」/g; let rm;
      while((rm = rRe.exec(text)) !== null){
        if(items[rm[1]]){
          ranges.push({ start: rm.index, end: rm.index + rm[0].length, color: RICH_COLORS.gold });
        }
      }
    }

    // 3) 돈/골드
    collect(/[+\-]\s?\d[\d,]*(?:\.\d+)?\s*(?:G|갈레온)(?![A-Za-z])/g, text, RICH_COLORS.gold, ranges, false);
    collect(/\d[\d,]*\s*(?:G|갈레온)(?![A-Za-z])/g, text, RICH_COLORS.gold, ranges, false);
    collect(/(?:금화|소지금|코인)\s*[+\-]?\s*\d[\d,]*\s*(?:G|갈레온)?/g, text, RICH_COLORS.gold, ranges, false);

    // 4) 능력치 + (수식어 붙은 복합 라벨: 사교 평가 / 스네이프 교수 호감도 / 덤블도어 인맥 등) + 부호 붙은 숫자
    collect(/(?:[가-힣]+[ \t]+){0,3}(?:지능|지력|도덕성?|체력|마법|매력|카리스마|피로도|피로|스트레스|광기|호감도|인맥|마력|품위|평가)\s*[+−\-]\s*\d+(?:\.\d+)?/g, text, RICH_COLORS.stat, ranges, false);
    // 4-b) 화살표 리셋형 ('스트레스 -35 → 0', '카리스마 15 → 30') 은 화살표 뒤 숫자까지 청록
    collect(/(?:[가-힣]+[ \t]+){0,3}(?:지능|지력|도덕성?|체력|마법|매력|카리스마|피로도|피로|스트레스|광기|호감도|인맥|마력|품위|평가)\s*[+−\-]?\s*\d+(?:\.\d+)?\s*→\s*[+−\-]?\s*\d+(?:\.\d+)?/g, text, RICH_COLORS.stat, ranges, false);

    if(!ranges.length){ pushSeg(out, text, null); return; }

    // 겹치는 구간 정리: 앞에서 시작하고 더 긴 구간 우선
    ranges.sort((a,b)=> (a.start - b.start) || ((b.end - b.start) - (a.end - a.start)));
    let pos = 0;
    for(const r of ranges){
      if(r.start < pos) continue;
      if(r.start > pos) pushSeg(out, text.slice(pos, r.start), null);
      pushSeg(out, text.slice(r.start, r.end), r.color);
      pos = r.end;
    }
    if(pos < text.length) pushSeg(out, text.slice(pos), null);
  }

  function parseRichSegments(raw){
    const out = [];
    const s = String(raw == null ? '' : raw);
    const tagRe = /\[(g|gold|stat)\]([\s\S]*?)\[\/\1\]/g;
    let last = 0, m;
    while((m = tagRe.exec(s)) !== null){
      if(m.index > last) colorizePlain(s.slice(last, m.index), out);
      pushSeg(out, m[2], TAG_COLORS[m[1]] || null);
      last = tagRe.lastIndex;
    }
    if(last < s.length) colorizePlain(s.slice(last), out);
    return out;
  }

  function toGraphemes(str){
    return segmenter ? Array.from(segmenter.segment(str), s=>s.segment) : Array.from(str);
  }

  function setDialog(text, opts){
    opts = opts || {};
    name = opts.name != null ? String(opts.name) : '';
    mugKey = opts.mug ? String(opts.mug) : null;
    const segs = parseRichSegments(text);
    chars = []; charColors = []; hasColor = false;
    for(const sg of segs){
      const gs = toGraphemes(sg.text);
      for(const g of gs){
        chars.push(g);
        charColors.push(sg.color || null);
        if(sg.color) hasColor = true;
      }
    }
    body = chars.join('');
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
    name = ''; body = ''; mugKey = null; chars = []; charColors = []; hasColor = false;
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

  // ── 색상 본문 렌더러 (core.bodyText 와 같은 줄바꿈 규칙) ─────────────
  function drawColorLine(ctx, from, to, lineX, yy){
    if(to <= from) return;
    let k = from, prefix = '';
    while(k < to){
      const col = charColors[k] || BODY_DEFAULT_COLOR;
      let e = k + 1;
      while(e < to && (charColors[e] || BODY_DEFAULT_COLOR) === col) e++;
      const seg = chars.slice(k, e).join('');
      const dx = prefix ? ctx.measureText(prefix).width : 0;
      ctx.fillStyle = col;
      ctx.fillText(seg, lineX + dx, yy);
      prefix += seg;
      k = e;
    }
  }

  const NO_LINE_START = new Set(Array.from(')]}）】》」』〉”’、。,.!?…·:;%~\'"'));
  const NO_LINE_END = new Set(Array.from('([{（【《「『〈“‘'));

  function drawColoredBody(ctx, visibleCount, anchorX, anchorY){
    const n = Math.min(Math.max(0, visibleCount), chars.length);
    ctx.save();
    ctx.font = `${BODY_SIZE}px ${BODY_FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    let yy = anchorY;
    let i = 0;
    while(i < n){
      let paraEnd = i;
      while(paraEnd < n && chars[paraEnd] !== '\n') paraEnd++;
      let lineStart = i, lineText = '';
      for(let k = i; k < paraEnd; k++){
        const ch = chars[k];
        const t = lineText + ch;
        if(lineText && ctx.measureText(t).width > BODY_MAX_W){
          /* 금칙 처리: 닫는 문장부호가 다음 줄 맨 앞에 오지 않도록 직전 글자를 함께 넘긴다 */
          let breakAt = k;
          if(NO_LINE_START.has(ch)){
            let b = k - 1;
            while(b > lineStart && NO_LINE_START.has(chars[b])) b--;
            if(b > lineStart) breakAt = b;
            else if(k - 1 > lineStart) breakAt = k - 1;
          } else if(k - 1 > lineStart && NO_LINE_END.has(chars[k-1])){
            breakAt = k - 1;
          }
          drawColorLine(ctx, lineStart, breakAt, anchorX, yy);
          yy += BODY_SIZE + BODY_LINE_GAP;
          lineStart = breakAt;
          lineText = chars.slice(lineStart, k + 1).join('');
        } else {
          lineText = t;
        }
      }
      drawColorLine(ctx, lineStart, paraEnd, anchorX, yy);
      yy += BODY_SIZE + BODY_LINE_GAP;
      i = paraEnd + 1;
    }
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
    get visibleColors(){ return charColors.slice(0, count()); },
    finish(){ pendingStart = false; started = -Infinity; interval = 0; },

    drawBox(ctx){
      const dialogVis = global.GAME_LAYERS.isVisible('dialog');
      if(dialogVis && body){
        if(hasColor){
          const MUG = (global.ChipDialogBox && global.ChipDialogBox.MUG) || 256;
          /* 박스·머그·이름만 먼저 그리고(본문은 비움) 색상 본문을 같은 좌표에 덧그린다 */
          global.ChipDialogBox.draw(ctx, BOX_X, BOX_Y, name, '', mugKey);
          drawColoredBody(ctx, count(), BOX_X + MUG + 32, BOX_Y + BODY_TEXT_Y);
        } else {
          global.ChipDialogBox.draw(ctx, BOX_X, BOX_Y, name, this.visibleText, mugKey);
        }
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
