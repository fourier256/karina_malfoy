'use strict';
/* draw_hub.js — hub 레이어. 좌상단 연차/날짜/소지금(year 카드), 우상단 스탯 카드(status).
 *
 *  - 두 패널 모두 전용 버퍼에 (0,0) 기준으로 그린다. 등장/퇴장 애니와 위치 blit은 layers.js 담당.
 *  - 소지금/능력치 "표시값 수렴"은 유지. 수렴 중엔 매 프레임 재렌더, 멈추면 dirty 캐시로 생략.
 *  - status 카드 compact(small) 모드: 모달이 가릴 때 full 상태 ↔ small 상태를 크로스페이드한다.
 *    (이동 애니 없음. small 상태는 card_small.webp 위치 기준으로 그려진 완성본)
 *    진행도(0~1)는 layers.js 가 setCompact()로 넣어 준다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, SCENE_W, LAYOUT, goldText, goldTextAlpha, TITLE_FONT, GOTHIC_FONT, strokeBox, U } = C;
  const D = global.GAME_DATA;

  const M = LAYOUT.margin;

  // ════════════════════════════════════════════════════════════════
  //  좌상단 info — 연차 / 날짜 / 소지금 / 시즌 이벤트 넛지
  // ════════════════════════════════════════════════════════════════
  const INFO_W = 12 * U, INFO_H = 6 * U, INFO_EXTRA_H = 38;
  const infoBuf = new C.Buffer(INFO_W, INFO_H + INFO_EXTRA_H);

  let shownCoin = null, lastCoinTick = 0;
  const COIN_STEP_MS = 16, COIN_MIN_STEP = 1, COIN_SPAN_FRAMES = 40;

  let lastInfoCoin = NaN, lastYearNo = null, lastDate = null, infoDrawn = false;
  let seasonalHidden = false, lastSeasonalHidden = false;   // 모달이 열리면 시즌 예고 줄을 숨긴다

  function convergeCoin() {
    const target = Number(D.coin) || 0;
    if (shownCoin === null) { shownCoin = target; return; }
    const now = performance.now();
    if (now - lastCoinTick < COIN_STEP_MS) return;
    lastCoinTick = now;
    const diff = target - shownCoin;
    if (diff === 0) return;
    const step = Math.max(COIN_MIN_STEP, Math.ceil(Math.abs(diff) / COIN_SPAN_FRAMES));
    shownCoin += diff > 0 ? Math.min(step, diff) : Math.max(-step, diff);
  }

  const fmtCoin = n => Math.round(n).toLocaleString('en-US');
  const fmtDate = full => (global.GAME_STATES && global.GAME_STATES.shortDate)
    ? global.GAME_STATES.shortDate(full)
    : String(full).slice(2);

  function paintInfo() {
    const ctx = infoBuf.begin(INFO_W, INFO_H + INFO_EXTRA_H);
    ctx.drawImage(IMG.year, 0, 0);
    goldText(ctx, String(D.yearNo), 256, 70, 48, TITLE_FONT, { align: 'left', baseline: 'middle', weight: 700 });
    goldText(ctx, fmtDate(D.date), 104, 140, 32, TITLE_FONT, { align: 'center', baseline: 'middle', weight: 700 });
    goldText(ctx, fmtCoin(shownCoin ?? (Number(D.coin) || 0)), 256, 140, 32, TITLE_FONT, { align: 'left', baseline: 'middle', weight: 700 });

    const up = (!seasonalHidden && D.upcomingSeasonal) ? D.upcomingSeasonal(6) : null;
    if (up) {
      const txt = up.monthsAway === 0
        ? `${up.ev.label} · 이번 달`
        : `${up.ev.label}까지 ${up.monthsAway}개월`;
      ctx.save();
      ctx.font = `700 20px ${TITLE_FONT}`;
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(8,18,14,0.72)';
      ctx.fillRect(8, INFO_H + 5, tw + 20, 28);
      ctx.restore();
      goldText(ctx, txt, 18, INFO_H + 19, 20, TITLE_FONT, { align: 'left', baseline: 'middle', weight: 700 });
    }

    strokeBox(ctx, 0, 0, INFO_W, INFO_H, 'rgba(255,220,120,0.9)');
  }

  function renderInfo() {
    convergeCoin();
    const sc = shownCoin ?? (Number(D.coin) || 0);
    const dirty = !infoDrawn
      || sc !== lastInfoCoin
      || D.yearNo !== lastYearNo
      || D.date !== lastDate
      || seasonalHidden !== lastSeasonalHidden;
    if (dirty) {
      paintInfo();
      lastInfoCoin = sc; lastYearNo = D.yearNo; lastDate = D.date; infoDrawn = true;
      lastSeasonalHidden = seasonalHidden;
    }
    return infoBuf.canvas;
  }

  // ════════════════════════════════════════════════════════════════
  //  우상단 status — 스탯 카드(머그샷/아이콘 구멍 + 6각 레이더)
  // ════════════════════════════════════════════════════════════════
  const MUG_COLS = 4, MUG_CELL = 256, ICON_COLS = 3, ICON_CELL = 64;
  const CIRCLES = [
    { cx: 76.25,  cy: 63.50,  r: 54 },    { cx: 245.50, cy: 96.25,  r: 12.25 }, { cx: 163.37, cy: 146.76, r: 12.56 },
    { cx: 328.63, cy: 146.88, r: 12.38 }, { cx: 328.50, cy: 235.12, r: 12.43 }, { cx: 163.24, cy: 235.12, r: 12.56 },
    { cx: 245.12, cy: 286.25, r: 12.68 }, { cx: 259.50, cy: 338.87, r: 15.06 }, { cx: 82.87,  cy: 338.87, r: 14.98 },
    { cx: 302.38, cy: 339.00, r: 14.93 }, { cx: 216.88, cy: 339.00, r: 14.92 },
  ];
  // 아이콘 시트(icon_status.webp, 3열) 셀: 0 머리(지능) · 1 꽃(도덕) · 2 팔근육(체력) · 3 별(마법) · 4 하트(매력) · 5 왕관(카리스마)
  //  카드 구멍 배치: hole 1 = 12시, hole 3 = 2시, hole 4 = 4시, hole 6 = 6시, hole 5 = 8시, hole 2 = 10시
  const SPRITE_MAP = [
    { hole: 0, sheet: 'mug',  idx: 0 },  { hole: 1, sheet: 'icon', idx: 0 },  { hole: 2,  sheet: 'icon', idx: 5 },
    { hole: 3, sheet: 'icon', idx: 1 },  { hole: 4, sheet: 'icon', idx: 2 },  { hole: 5,  sheet: 'icon', idx: 4 },
    { hole: 6, sheet: 'icon', idx: 3 },  { hole: 8, sheet: 'icon', idx: 6 },  { hole: 10, sheet: 'icon', idx: 9 },
    { hole: 7, sheet: 'icon', idx: 10 }, { hole: 9, sheet: 'icon', idx: 11 },
  ];
  const LABELS = [
    { hole: 0, text: 'Malfoy', size: 38, mx: 24, oy: -8 },
    { hole: 8, text: 'Neutral', size: 20, mx: 8,  oy: 0 },   // hole 8 은 statusLabel() 로 동적 표시
  ];
  /* 현재 표정(_mood)과 컨디션(광기·피로·스트레스·호감도)에 따른 동적 상태 라벨.
   *  draw_stand.js 의 currentMood() 와 같은 우선순위를 따른다. */
  function statusLabel(){
    const num = k => Number(D.getSystemVar(k, true)) || 0;
    const raw = String(D.getSystemVar('_mood', true) || 'auto').toLowerCase();
    const pm = String(D.getSystemVar('_potion_mood', true) || '').toLowerCase();
    /* HUD 상태 라벨은 한글 UI 와 통일한다(장식용 'Malfoy' 타이틀만 영문 유지). */
    const MAP = { smile: '미소', angry: '화남', neutral: '평온', mad: '불안정', tired: '지침',
                  calm: '차분', sad: '침울', blush: '수줍', unstable: '불안정', weary: '지침',
                  irritable: '예민', smiling: '미소', flustered: '수줍', downcast: '침울' };
    const pick = m => MAP[m] || (m ? (MAP[m] || '평온') : '평온');
    // 스탠드와 동일하게 _mood 는 무시하고 물약/실제 컨디션만 반영한다.
    if(pm) return pick(pm);
    if(num('_madness') >= 60) return '불안정';
    if(num('_fatigue') >= 60) return '지침';
    if(num('_stress') >= 60) return '예민';
    if(num('_affection') >= 70) return '미소';
    return '평온';
  }
  // 아이콘 구멍 ↔ 능력치 대응의 단일 진실 원천은 config.statsMeta 다.
  //  (구멍 번호는 아이콘 시트 레이아웃이므로 여기 기본값을 두고 config 로 덮어쓴다)
  //  hex 순서 = 12시부터 시계방향(지→덕→체→마→매→카)
  const DEFAULT_HOLES = {
    hex: [
      { key: '_int', hole: 1, icon: 0 }, { key: '_mor', hole: 3, icon: 1 }, { key: '_sta', hole: 4, icon: 2 },
      { key: '_mag', hole: 6, icon: 3 }, { key: '_chm', hole: 5, icon: 4 }, { key: '_cha', hole: 2, icon: 5 },
    ],
    aux: [ { key: '_affection', hole: 8, alert: true }, { key: '_stress', hole: 10, alert: true },
           { key: '_fatigue',   hole: 7, alert: true }, { key: '_madness', hole: 9, alert: true } ],
  };
  let HEX_META = DEFAULT_HOLES.hex.slice();
  let HEX_IDX = HEX_META.map(h => h.hole);
  let BOTTOM_HOLES = DEFAULT_HOLES.aux.map(a => a.hole);
  let ALERT_MAP = {};
  let metaCache = null;

  function refreshMeta() {
    const c = (D.masters && D.masters.config) || {};
    if (metaCache === c.statsMeta) return;
    metaCache = c.statsMeta;
    const hex = (metaCache && Array.isArray(metaCache.hex) && metaCache.hex.length)
      ? metaCache.hex : DEFAULT_HOLES.hex;
    const aux = (metaCache && Array.isArray(metaCache.aux) && metaCache.aux.length)
      ? metaCache.aux : DEFAULT_HOLES.aux;
    HEX_META = hex.filter(h => h && h.hole != null).map(h => ({ key: h.key, hole: h.hole, icon: h.icon }));
    HEX_IDX = HEX_META.map(h => h.hole);
    /* 구멍에 그릴 아이콘 셀도 statsMeta.icon 을 따른다 (구멍↔아이콘 불일치 방지) */
    HEX_META.forEach(h => {
      if (h.icon == null) return;
      const m = SPRITE_MAP.find(s => s.sheet === 'icon' && s.hole === h.hole);
      if (m) m.idx = h.icon;
    });
    BOTTOM_HOLES = aux.filter(a => a.hole != null).map(a => a.hole);
    ALERT_MAP = {};
    aux.forEach(a => { if (a.alert && a.hole != null) ALERT_MAP[a.hole] = a.key; });
    Object.assign(ALERT_MAP, c.hubIconStats || {});
  }
  refreshMeta();

  const ST_W = 12 * U, ST_H = 12 * U;
  const stBuf = new C.Buffer(ST_W, ST_H);
  const overlayBuf = new C.Buffer(ST_W, ST_H);   // 전환 중 full 상태를 따로 그려 두는 버퍼

  let shown = null, lastStTick = 0;
  const ST_STEP_MS = 45;
  let compact = 0;                            // 0 = full, 1 = small (layers.js 가 넣어 준다)

  const bgMask = {};

  function alertTh() {
    const c = (D.masters && D.masters.config && D.masters.config.thresholds) || {};
    return { _affection: (c.affection||[40,65,85])[1], _stress: (c.stress||[40,60])[1],
             _fatigue: (c.fatigue||[40,60])[1], _madness: (c.madness||[30,60])[1] };
  }
  function alertOf(key) {
    if (!key) return 0;
    const th = alertTh()[key] || 60;
    const v = Number(D.getSystemVar(key, true)) || 0;
    return Math.max(0, Math.min(1, (v - th*0.45) / (th*0.75)));
  }

  // 아이콘 셀에서 배경 픽셀만 남긴 마스크 캔버스
  function maskFor(idx) {
    if (bgMask[idx] !== undefined) return bgMask[idx];
    const img = IMG.icon;
    if (!img || !img.naturalWidth) return null;
    const cell = 64, cols = 3;
    const cv = document.createElement('canvas'); cv.width = cell; cv.height = cell;
    const cx = cv.getContext('2d');
    cx.drawImage(img, (idx%cols)*cell, ((idx/cols)|0)*cell, cell, cell, 0, 0, cell, cell);
    let d;
    try { d = cx.getImageData(0,0,cell,cell); } catch(e) { bgMask[idx] = null; return null; }
    const p = d.data, bg = [p[0], p[1], p[2]];
    for (let i = 0; i < p.length; i += 4) {
      const dr = p[i]-bg[0], dg = p[i+1]-bg[1], db = p[i+2]-bg[2];
      const near = (dr*dr + dg*dg + db*db) < 7000;
      p[i] = 255; p[i+1] = 42; p[i+2] = 30;
      p[i+3] = near ? 255 : 0;
    }
    cx.putImageData(d, 0, 0);
    bgMask[idx] = cv;
    return cv;
  }

  function drawAlert(ctx, m, oy, k) {
    if (k <= 0.01) return;
    const c = CIRCLES[m.hole]; if (!c) return;
    const mask = maskFor(m.idx); if (!mask) return;
    ctx.save();
    ctx.globalAlpha = 0.14 + k*0.72;
    ctx.drawImage(mask, c.cx - c.r, c.cy - c.r + oy, c.r*2, c.r*2);
    if (k > 0.55) {
      ctx.globalAlpha = 0.3 + 0.3*Math.abs(Math.sin(performance.now()/420));
      ctx.strokeStyle = '#ff4433'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(c.cx, c.cy + oy, c.r - 1, 0, Math.PI*2); ctx.stroke();
    }
    ctx.restore();
  }
  let lastStKey = null, stDrawn = false;

  // card_small 이 실제 이미지로 로드됐는가 (로드 실패 시 core.js 가 64×64 플레이스홀더 캔버스를 준다)
  function hasSmall() {
    const im = IMG.card_small;
    return !!im && im instanceof HTMLImageElement && im.naturalWidth > 0;
  }
  // small 상태에서 하단 행이 full 보다 위에 있는 거리 = 두 카드의 높이 차
  function getShift() {
    return hasSmall() ? Math.max(0, IMG.card.height - IMG.card_small.height) : 0;
  }

  function syncInit() {
    if (shown === null) shown = D.finalHexArray().slice();
  }

  function convergeStat() {
    syncInit();
    const target = D.finalHexArray();
    const now = performance.now();
    if (now - lastStTick < ST_STEP_MS) return false;
    lastStTick = now;
    let moved = false;
    for (let i = 0; i < shown.length; i++) {
      if (shown[i] < target[i]) { shown[i]++; moved = true; }
      else if (shown[i] > target[i]) { shown[i]--; moved = true; }
    }
    return moved;
  }

  // 스프라이트(머그샷/아이콘) 한 개를 구멍 위치에 그린다. oy: 세로 오프셋
  function drawSprite(ctx, m, oy) {
    const c = CIRCLES[m.hole]; if (!c) return;
    const pulseKey = m.sheet === 'icon' ? ALERT_MAP[m.hole] : null;
    const pulseK = pulseKey ? alertOf(pulseKey) : 0;
    const isMug = m.sheet === 'mug';
    const img = isMug ? IMG.mug : IMG.icon;
    const cols = isMug ? MUG_COLS : ICON_COLS;
    const cell = isMug ? MUG_CELL : ICON_CELL;
    let idx = m.idx;
    // 경고도에 따라 같은 심볼의 붉은 변형 셀(9~11 → +3 반투명홍, +6 주홍)을 쓴다
    if (!isMug && ALERT_MAP[m.hole] && idx >= 9 && idx <= 11) {
      const k = alertOf(ALERT_MAP[m.hole]);
      if (k > 0.25) idx += (k >= 0.62 ? 6 : 3);
    }
    if (!isMug) { global.__iconDbg = global.__iconDbg || {}; global.__iconDbg[m.hole] = { key: ALERT_MAP[m.hole] || null, k: +(ALERT_MAP[m.hole] ? alertOf(ALERT_MAP[m.hole]) : 0).toFixed(2), idx }; }
    const sx = (idx % cols) * cell, sy = ((idx / cols) | 0) * cell, d = c.r * 2;
    ctx.drawImage(img, sx, sy, cell, cell, c.cx - c.r, c.cy - c.r + oy, d, d);
    if (pulseK >= 0.62) {
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(performance.now() / 420));
      ctx.strokeStyle = '#ff4433'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(c.cx, c.cy + oy, c.r - 1, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawSprites(ctx, holes, oy) {
    for (const m of SPRITE_MAP) if (holes.includes(m.hole)) drawSprite(ctx, m, oy);
  }

  // 라벨. bottomOy: 하단 행 소속 라벨(Neutral)에 적용할 세로 오프셋
  function drawLabels(ctx, bottomOy) {
    for (const t of LABELS) {
      const c = CIRCLES[t.hole];
      const oy = BOTTOM_HOLES.includes(t.hole) ? bottomOy : 0;
      const txt = (t.hole === 8) ? statusLabel() : t.text;
      goldText(ctx, txt, c.cx + c.r + t.mx, c.cy + t.oy + oy, t.size, GOTHIC_FONT, { align: 'left', baseline: 'middle' });
    }
  }

  // 6각 레이더(구멍 위치에서 각도순 정렬해 꼭짓점 계산)
  function drawRadar(ctx, statAll) {
    const keyOrder = D.HEX_STATS || ['_int', '_sta', '_mag', '_cha', '_chm', '_mor'];
    const valByKey = {};
    keyOrder.forEach((k, i) => { valByKey[k] = Number(statAll[i]) || 0; });
    const nodes = HEX_META.map(m => {
      const c = CIRCLES[m.hole];
      return c ? { x: c.cx, y: c.cy, r: c.r, v: valByKey[m.key] || 0 } : null;
    }).filter(Boolean);
    if (!nodes.length) return;
    const cx = nodes.reduce((s, p) => s + p.x, 0) / nodes.length;
    const cy = nodes.reduce((s, p) => s + p.y, 0) / nodes.length;
    const sorted = nodes.slice()
      .sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    const R = Math.min(...sorted.map(n => Math.hypot(n.x - cx, n.y - cy) - n.r));
    const pts = sorted.map((n) => {
      const a = Math.atan2(n.y - cy, n.x - cx);
      const rad = R * Math.max(0, Math.min(1, n.v / 100));
      return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad };
    });

    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = 'rgba(45,255,106,0.25)'; ctx.fill();
    ctx.strokeStyle = '#2dff6a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#2dff6a';
    pts.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); });
  }

  // ── full 상태: card.webp + 머그샷 + 육각 아이콘/레이더 + 하단 행(원래 위치) ──
  function paintFullState(ctx, statAll) {
    drawSprites(ctx, [0], 0);
    drawSprites(ctx, HEX_IDX, 0);
    drawSprites(ctx, BOTTOM_HOLES, 0);
    ctx.drawImage(IMG.card, 0, 0);
    drawRadar(ctx, statAll);
    drawLabels(ctx, 0);
  }

  // ── small 상태: card_small.webp + 머그샷 + 하단 행(shift 만큼 위) ──
  function paintSmallState(ctx, shift) {
    drawSprites(ctx, [0], 0);
    drawSprites(ctx, BOTTOM_HOLES, -shift);
    ctx.drawImage(IMG.card_small, 0, 0);
    drawLabels(ctx, -shift);
  }

  function paintStatus() {
    const ctx = stBuf.begin(ST_W, ST_H);
    const statAll = shown ? shown.slice() : D.finalHexArray();
    const s = hasSmall() ? compact : 0;          // small 에셋이 없으면 full 로 유지

    if (s <= 0) {
      paintFullState(ctx, statAll);
    } else if (s >= 1) {
      paintSmallState(ctx, getShift());
    } else {
      // 전환 중: 불투명한 small 상태를 바닥에 깔고, full 상태를 알파 (1-s) 로 위에 얹는다.
      // (공통 부분이 깜빡이지 않고, full 에만 있는 부분은 서서히 사라진다)
      paintSmallState(ctx, getShift());
      const octx = overlayBuf.begin(ST_W, ST_H);
      paintFullState(octx, statAll);
      ctx.save();
      ctx.globalAlpha = 1 - s;
      ctx.drawImage(overlayBuf.canvas, 0, 0);
      ctx.restore();
    }

    strokeBox(ctx, 0, 0, ST_W, ST_H, 'rgba(120,255,200,0.9)');
  }

  function renderStatus() {
    refreshMeta();
    const moved = convergeStat();
    const aKey = Object.values(ALERT_MAP).map(k => alertOf(k).toFixed(2)).join(',');
    const key = (shown ? shown.join(',') : D.finalHexArray().join(',')) + '|' + compact.toFixed(3) + '|' + aKey + '|' + statusLabel();
    if (!stDrawn || moved || key !== lastStKey) {
      paintStatus();
      lastStKey = key; stDrawn = true;
    }
    return stBuf.canvas;
  }

  // ════════════════════════════════════════════════════════════════
  //  공개 API
  // ════════════════════════════════════════════════════════════════
  global.DrawHub = {
    color: 'rgba(255,220,120,0.9)',

    infoRect()   { return { x: M, y: M, w: INFO_W, h: INFO_H }; },
    // small 로 완전히 접힌 뒤에는 card_small 높이, 그 외에는 full 높이
    statusRect() {
      const h = (hasSmall() && compact >= 1) ? IMG.card_small.height : ST_H;
      return { x: SCENE_W - M - ST_W, y: M, w: ST_W, h };
    },

    renderInfo,
    renderStatus,

    // 0 = full, 1 = small. layers.js 가 매 프레임 호출한다.
    setCompact(v) { compact = v < 0 ? 0 : v > 1 ? 1 : v; },
    get compact() { return compact; },
    /* 모달이 HUD 시즌 예고 줄을 가리지 않도록 모달 열림 동안 숨김 */
    setSeasonalHidden(v) { seasonalHidden = !!v; },

    snapCoin()   { shownCoin = Number(D.coin) || 0; infoDrawn = false; },
    snapStatus() { shown = D.finalHexArray().slice(); stDrawn = false; },
    get shownCoin() { return shownCoin == null ? Number(D.coin) || 0 : shownCoin; },
    get shownStat() { return shown ? shown.slice() : D.finalHexArray(); },

    draw(ctx) {
      const i = this.infoRect(), s = this.statusRect();
      ctx.drawImage(renderInfo(), i.x, i.y);
      ctx.drawImage(renderStatus(), s.x, s.y);
    },
  };
})(window);
