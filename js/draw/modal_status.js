'use strict';
/* modal_status.js — 능력치 디테일 모달(Status).
 *  idle 화면 우상단 스탯 카드 / 좌상단 날짜 카드를 터치하면 열린다.
 *  - 프레임/탭은 인벤토리·상점과 동일: 좌상단 아치형 금테 탭 2개(카리나 / 퀴디치), 우상단 X, 창 제목 없음.
 *  - 카리나 탭: 육각 레이더(각 꼭짓점에 수치 + 능력치 아이콘), 호감도/스트레스/피로도/광기 바(+아이콘),
 *               하단 '다음 주요 일정' (단일 열 3행: 이름 · 날짜 · D-day)
 *  - 퀴디치 탭: 창 안 클리핑 + 내부 스크롤(휠/드래그/스크롤바 트랙·썸) + 인벤토리와 같은 스크롤바
 *  아이콘은 소형 스테이터스 UI(draw_hub.js)와 같은 IMG.icon(3열 시트) 셀을 그대로 쓴다.
 *  구멍(hole) ↔ 능력치 대응은 config.statsMeta 가 단일 진실 원천이다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, goldText, TITLE_FONT, BODY_FONT } = C;
  const D = global.GAME_DATA;

  const Frame = () => global.ChipModalFrame;
  const W = () => Frame().W;
  const H = () => Frame().H;

  // ── 탭 (modal_inventory.js / modal_shop.js 와 같은 프레임) ──
  const TAB_X = 56, TAB_Y = 56, TAB_W = 210, TAB_GAP = 12, TAB_H_FALLBACK = 160;
  const TAB_GAP_BELOW = 20;

  // ── 내용 좌표 (첨부 목업 1080×1195 → 모달 로컬 1048×1048 기준) ──
  const PAD = 68;                     // 내용 좌우 여백
  const HEX_R = 125, HEX_CY = 432;    // 육각 레이더 반지름·중심 Y
  const LABEL_PAD = 56;               // 꼭짓점에서 라벨 블록까지 거리 (R + 56 = 181)
  const BADGE_R_HEX = 24;             // 능력치 아이콘 원형 배지 반지름
  const BADGE_R_AUX = 15;
  const BAR_H = 24, BAR_GAP = 10, BARS_TOP = 673;   // 4행: 673 / 707 / 741 / 775
  const BAR_X = PAD + 152;                           // 220
  const BAR_RIGHT_MARGIN = 194;                      // 바 오른끝 = W - 194 = 854
  const BAR_VAL_GAP = 44;                            // 우측 수치 중심 = 898
  const EV_HEAD_Y = 828, EV_ROW_H = 26, EV_FIRST_Y = 866;   /* 하단 금장 테두리와 겹치지 않게 5개 일정(최대 970)이 안에 들어오도록 조정 */
  const EV_DATE_X = 356, EV_DDAY_X = 440;

  // ── 스크롤바 (modal_inventory.js 와 같은 값. SRC 값은 원본 이미지 픽셀 기준) ──
  const BAR_CAP_SRC = 64, BAR_INNER_PAD = 4, CUR_CAP_SRC = 12, CUR_MIN_H = 48, SB_MARGIN = 8;
  const SB_COL = 60;                  // 내용 오른쪽 스크롤바 전용 여백

  // 아이콘 시트(IMG.icon) 레이아웃 — draw_hub.js 와 동일
  const ICON_COLS = 3, ICON_CELL = 64;
  // 아이콘 셀: 0 머리 · 1 꽃 · 2 팔근육 · 3 별 · 4 하트 · 5 왕관
  //  구멍 배치: hole 1 = 12시, hole 3 = 2시, hole 4 = 4시, hole 6 = 6시, hole 5 = 8시, hole 2 = 10시
  const HOLE_ICON_IDX = {
    1: 0, 3: 1, 4: 2, 6: 3, 5: 4, 2: 5,      // 지능(머리)·도덕(꽃)·체력(팔근육)·마법(별)·매력(하트)·카리스마(왕관)
    8: 6, 10: 9, 7: 10, 9: 11,               // 호감도, 피로도, 스트레스, 광기
  };
  const DEFAULT_HOLE = {
    _int: 1, _mor: 3, _sta: 4, _mag: 6, _chm: 5, _cha: 2,
    _affection: 8, _stress: 10, _fatigue: 7, _madness: 9,
  };

  // 능력치 메타의 단일 진실 원천은 config.statsMeta 다. 없을 때만 아래 기본값을 쓴다.
  //  hex 배열 순서 = 12시부터 시계방향(지능→도덕성→체력→마법→매력→카리스마). icon = icon_status.webp 셀 인덱스
  const DEFAULT_META = {
    hex: [
      { key: '_int', label: '지능',     hole: 1, icon: 0 },   { key: '_mor', label: '도덕성',   hole: 3, icon: 1 },
      { key: '_sta', label: '체력',     hole: 4, icon: 2 },   { key: '_mag', label: '마법',     hole: 6, icon: 3 },
      { key: '_chm', label: '매력',     hole: 5, icon: 4 },   { key: '_cha', label: '카리스마', hole: 2, icon: 5 },
    ],
    aux: [
      { key: '_affection', label: '호감도',   low: false, hole: 8,  alert: true },
      { key: '_stress',    label: '스트레스', low: true,  hole: 10, alert: true },
      { key: '_fatigue',   label: '피로도',   low: true,  hole: 7,  alert: true },
      { key: '_madness',   label: '광기',     low: true,  hole: 9,  alert: true },
    ],
  };
  let HEX = DEFAULT_META.hex, AUX = DEFAULT_META.aux;
  let tab = 'stat';
  let scrollY = 0;
  let HM = null;   // 육각 라벨 히트박스 { cx, cy, R, pad }

  // 원본 로스터만 한 번 캐싱하고, qd_trained 가산은 렌더링 시점마다 다시 계산한다.
  let RAW_ROSTER = null, rosterLoading = false, rosterCache = null, rosterTrained = null;
  function ensureRoster() {
    if (RAW_ROSTER || rosterLoading) return;
    rosterLoading = true;
    fetch('assets/json/quidditch.json', { cache: 'no-cache' })
      .then(r => r.json())
      .then(j => {
        RAW_ROSTER = (j.pool || []).map(p => ({
          name: p.name, pos: p.pos, spd: Number(p.spd), wgt: Math.round(Number(p.wgt)),
          stb: Number(p.stb), skl: Number(p.skl), nat: p.pos,
        }));
        rosterCache = null; rosterTrained = null;
      })
      .catch(() => { rosterLoading = false; });
  }
  function currentRoster() {
    if (!RAW_ROSTER) return null;
    const tr = Math.max(0, Number(D.getVar('qd_trained')) || 0);
    if (rosterCache && rosterTrained === tr) return rosterCache;
    const g = v => Math.max(1, Math.min(99, Math.round(Number(v) + tr * 0.8)));
    rosterTrained = tr;
    rosterCache = RAW_ROSTER.map(p => ({
      name: p.name, pos: p.pos, spd: g(p.spd), wgt: Math.round(p.wgt),
      stb: g(p.stb), skl: g(p.skl), nat: p.nat,
    }));
    return rosterCache;
  }
  function refreshMeta() {
    const c = (D.masters && D.masters.config && D.masters.config.statsMeta) || null;
    HEX = (c && Array.isArray(c.hex) && c.hex.length) ? c.hex : DEFAULT_META.hex;
    AUX = (c && Array.isArray(c.aux) && c.aux.length) ? c.aux : DEFAULT_META.aux;
  }

  // 다음 주요 일정 기본값 (config.events 로 덮어쓸 수 있다) — config.json events 와 같은 날짜
  const DEFAULT_EVENTS = [
    { label: '퀴디치컵 1차전',      month: 11, day: 20 },
    { label: '퀴디치컵 2차전',      month: 2,  day: 20 },
    { label: '퀴디치컵 결승',       month: 6,  day: 20 },
    { label: '결투 클럽 토너먼트',  month: 10, day: 30 },
    { label: '크리스마스 무도회',   month: 12, day: 24 },
  ];

  function cfgTH() {
    const c = (D.masters && D.masters.config && D.masters.config.thresholds) || {};
    return {
      hex: c.hex || [30, 50, 80],
      _affection: c.affection || [40, 65, 85],
      _stress: c.stress || [40, 60],
      _fatigue: c.fatigue || [40, 60],
      _madness: c.madness || [30, 60],
    };
  }
  // draw_hub.js 의 alertOf 와 같은 식 (경고 단계 아이콘 변형에 쓴다)
  function alertOf(key, th) {
    if (!key) return 0;
    const t = th[key] || [40, 60];
    const v = Number(D.getSystemVar(key, true)) || 0;
    return Math.max(0, Math.min(1, (v - t[1] * 0.45) / (t[1] * 0.75)));
  }

  /* 장비 보정을 반영한 최종 수치(final)와 보정치(bonus) — 표시는 final (+bonus) */
  const baseVal = k => Math.max(0, Math.min(100, Number(D.getSystemVar(k, true)) || 0));
  const val = k => Math.max(0, Math.min(100, Number(D.getSystemVar(k, false)) || 0));
  const bonusOf = k => Math.round((val(k) - baseVal(k)) * 10) / 10;
  function bonusText(k){
    const b = bonusOf(k);
    if (Math.abs(b) < 0.5) return '';
    return (b > 0 ? '(+' : '(') + b + ')';
  }
  function drawBonus(ctx, k, x, y, size){
    const t = bonusText(k);
    if (!t) return;
    ctx.save();
    ctx.font = `700 ${size}px ${TITLE_FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,20,8,0.85)';
    ctx.strokeText(t, x, y);
    ctx.fillStyle = bonusOf(k) > 0 ? '#86ff9c' : '#ff8f7a';
    ctx.fillText(t, x, y);
    ctx.restore();
  }
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const hexPos = (i) => {
    const a = -Math.PI / 2 + i * Math.PI / 3;
    return { x: Math.cos(a), y: Math.sin(a) };
  };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  function iconIdxOf(item, th) {
    const hole = (item && item.hole != null) ? item.hole : DEFAULT_HOLE[item && item.key];
    let idx = (item && typeof item.icon === 'number') ? item.icon : HOLE_ICON_IDX[hole];
    if (idx == null) return null;
    // 스트레스·피로도·광기 아이콘은 경고 수위에 따라 같은 심볼의 붉은 변형 셀(+3 / +6)로 바뀐다
    if (item && item.alert && idx >= 9 && idx <= 11) {
      const k = alertOf(item.key, th || cfgTH());
      if (k > 0.25) idx += (k >= 0.62 ? 6 : 3);
    }
    return idx;
  }

  // ── 아이콘 배지: 소형 스테이터스 UI(card.webp)의 둥근 구멍과 같은 모양 ──
  function drawBadge(ctx, idx, cx, cy, r) {
    ctx.save();
    // 구멍 바탕 (아이콘 시트 배경색과 같은 짙은 초록)
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgb(2,16,5)'; ctx.fill();
    if (idx != null && IMG.icon) {
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2); ctx.clip();
      const sx = (idx % ICON_COLS) * ICON_CELL, sy = ((idx / ICON_COLS) | 0) * ICON_CELL;
      const d = (r - 1.5) * 2 * 1.04;
      ctx.drawImage(IMG.icon, sx, sy, ICON_CELL, ICON_CELL, cx - d / 2, cy - d / 2, d, d);
      ctx.restore();
    }
    // 금테
    ctx.beginPath(); ctx.arc(cx, cy, r - 0.8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226,190,108,0.92)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r - 1.8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(20,10,0,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }

  // ── 다음 일정 계산 ─────────────────────────────────────────────
  function sysNum(k, dflt) {
    const v = Number(D.getSystemVar(k, true));
    return Number.isFinite(v) ? v : dflt;
  }
  /* 게임 달력(2월 28일 · 나머지 30일) 기준 절대 일수 — JS Date(31일·윤년)와 맞추지 않는다 */
  const gameMonthDays = m => Number(m) === 2 ? 28 : 30;
  function gameDayIndex(y, m, d){
    let idx = (Number(y) - 1991) * 358;
    for (let mm = 1; mm < Number(m); mm++) idx += gameMonthDays(mm);
    const dd = Math.max(1, Math.min(gameMonthDays(m), Number(d) || 1));
    return idx + (dd - 1);
  }
  function nextEvent(ev) {
    const y = sysNum('_year', 1991), m = sysNum('_month', 9), d = sysNum('_day', 1);
    const today = gameDayIndex(y, m, d);
    const ed = Math.min(Number(ev.day) || 1, gameMonthDays(ev.month));
    let ty = y;
    let when = gameDayIndex(ty, ev.month, ed);
    if (when < today) { ty += 1; when = gameDayIndex(ty, ev.month, ed); }
    return { days: when - today };
  }

  // 하단 일정: 목업처럼 단일 열 3행 — [이름] [날짜] [D-day]
  function drawEvents(ctx) {
    const cfg = (D.masters && D.masters.config) || {};
    const list = Array.isArray(cfg.events) && cfg.events.length ? cfg.events : DEFAULT_EVENTS;

    ctx.save();
    ctx.font = `700 22px ${TITLE_FONT}`;
    ctx.fillStyle = 'rgba(212,175,95,0.92)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('다음 주요 일정', PAD, EV_HEAD_Y);
    const tw = ctx.measureText('다음 주요 일정').width;
    ctx.strokeStyle = 'rgba(212,175,95,0.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(PAD + tw + 16, EV_HEAD_Y); ctx.lineTo(W() - PAD, EV_HEAD_Y); ctx.stroke();
    ctx.restore();

    /* 가까운 일정(D-day 오름차순)부터 표시한다 */
    const rows = list.map((ev, idx) => ({ ev, idx, n: nextEvent(ev) }))
      .sort((a, b) => (a.n.days - b.n.days) || (a.idx - b.idx));
    rows.forEach(({ ev, n }, i) => {
      const y = EV_FIRST_Y + i * EV_ROW_H;
      const mon = String(ev.month).padStart(2, '0'), dd = String(ev.day).padStart(2, '0');

      goldText(ctx, ev.label, PAD, y, 22, TITLE_FONT, { align: 'left', baseline: 'middle', weight: 700 });

      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = `600 17px ${BODY_FONT}`;
      ctx.fillStyle = 'rgba(170,196,182,0.66)';
      ctx.fillText(`${mon}.${dd}`, EV_DATE_X, y + 1);
      ctx.restore();

      goldText(ctx, n.days <= 0 ? 'D-DAY' : `D-${n.days}`, EV_DDAY_X, y, 24, TITLE_FONT,
        { align: 'left', baseline: 'middle', weight: 700 });
    });
  }

  // ── 육각 레이더 ────────────────────────────────────────────────
  function drawHex(ctx, cx, cy, R, th) {
    const vals = HEX.map(h => val(h.key));

    for (const r of [0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const p = hexPos(i), x = cx + p.x * R * r, y = cy + p.y * R * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = r === 1 ? 'rgba(212,175,95,0.55)' : 'rgba(212,175,95,0.18)';
      ctx.lineWidth = r === 1 ? 2 : 1;
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const p = hexPos(i);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + p.x * R, cy + p.y * R);
      ctx.strokeStyle = 'rgba(212,175,95,0.16)'; ctx.lineWidth = 1; ctx.stroke();
    }
    th.hex.forEach((t, ti) => {
      const r = clamp01(t / 100);
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const p = hexPos(i), x = cx + p.x * R * r, y = cy + p.y * R * r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = ['rgba(120,200,255,0.35)', 'rgba(120,255,180,0.35)', 'rgba(255,190,110,0.40)'][ti] || 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.4; ctx.stroke();
      ctx.restore();
    });

    ctx.beginPath();
    vals.forEach((v, i) => {
      const p = hexPos(i), r = R * clamp01(v / 100);
      const x = cx + p.x * r, y = cy + p.y * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(45,255,106,0.18)'; ctx.fill();
    ctx.strokeStyle = '#2dff6a'; ctx.lineWidth = 2.5; ctx.stroke();

    vals.forEach((v, i) => {
      const p = hexPos(i), r = R * clamp01(v / 100);
      const x = cx + p.x * r, y = cy + p.y * r;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = '#2dff6a'; ctx.fill();

      // 꼭짓점 바깥: 위에 수치, 아래에 능력치 아이콘 (글씨 라벨 대신)
      const lp = hexPos(i);
      const lx = cx + lp.x * (R + LABEL_PAD), ly = cy + lp.y * (R + LABEL_PAD);
      const bt = bonusText(HEX[i].key);
      const numX = bt ? lx - 16 : lx;
      goldText(ctx, String(Math.round(v)), numX, ly - 24, 31, TITLE_FONT,
        { align: 'center', baseline: 'middle', weight: 700 });
      if (bt) drawBonus(ctx, HEX[i].key, numX + 22, ly - 22, 19);
      drawBadge(ctx, iconIdxOf(HEX[i], th), lx, ly + 18, BADGE_R_HEX);
      /* 축 한글 이름 — 아이콘 바깥쪽(오른쪽/왼쪽)에 작게 표시해 수치·레이더와 겹치지 않게 한다 */
      const rightSide = (i <= 3);
      const lab = (HEX[i] && HEX[i].label) || '';
      if (lab) {
        ctx.save();
        ctx.font = `600 18px ${BODY_FONT}`;
        ctx.textAlign = rightSide ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,20,8,0.88)';
        const tx = lx + (rightSide ? BADGE_R_HEX + 10 : -(BADGE_R_HEX + 10));
        ctx.strokeText(lab, tx, ly + 19);
        ctx.fillStyle = 'rgba(226,238,228,0.95)';
        ctx.fillText(lab, tx, ly + 19);
        ctx.restore();
      }
    });
  }

  // ── 보조 수치 바 ───────────────────────────────────────────────
  function drawBar(ctx, x, y, w, h, cur, th, lowIsBad) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(212,175,95,0.5)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    const marks = th.slice().sort((a, b) => a - b);
    if (lowIsBad) {
      const danger = marks[marks.length - 1];
      ctx.fillStyle = 'rgba(255,70,60,0.16)';
      ctx.fillRect(x + w * clamp01(danger / 100), y + 1, w * (1 - clamp01(danger / 100)) - 1, h - 2);
    } else {
      ctx.fillStyle = 'rgba(90,209,255,0.10)';
      ctx.fillRect(x + 1, y + 1, w * clamp01(marks[0] / 100), h - 2);
    }

    const k = clamp01(cur / 100);
    const over = lowIsBad && cur >= marks[marks.length - 1];
    const warn = lowIsBad ? clamp01((cur - marks[0] * 0.6) / Math.max(1, marks[marks.length - 1] - marks[0] * 0.6)) : 0;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    if (over) { grad.addColorStop(0, '#ff6a4a'); grad.addColorStop(1, '#ffb27a'); }
    else if (lowIsBad) { grad.addColorStop(0, '#7fd3a0'); grad.addColorStop(1, '#c9e88a'); }
    else { grad.addColorStop(0, '#5ad1ff'); grad.addColorStop(1, '#9dffc8'); }
    ctx.fillStyle = grad;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * k), h - 2);
    if (warn > 0.02) {
      ctx.save();
      ctx.globalAlpha = warn * 0.5;
      ctx.fillStyle = '#ff2f1e';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.restore();
    }

    marks.forEach(m => {
      const mx = x + w * clamp01(m / 100);
      ctx.beginPath(); ctx.moveTo(mx, y - 4); ctx.lineTo(mx, y + h + 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    });
  }

  // ── 탭 (인벤토리/상점과 같은 아치형 탭 이미지) ─────────────────
  function tabImg(active) { return active ? (IMG.tab_active || IMG.tab) : IMG.tab; }
  function tabHeightOf(im) {
    if (!(im instanceof HTMLImageElement) || !im.naturalWidth) return TAB_H_FALLBACK;
    return Math.round(TAB_W * im.naturalHeight / im.naturalWidth);
  }
  function tabRowH() {
    return Math.max(tabHeightOf(IMG.tab), tabHeightOf(tabImg(true)));
  }
  function tabRect(o, i) {
    const on = (i === 0 ? tab === 'stat' : tab === 'qd');
    const h = tabHeightOf(tabImg(on));
    return { x: o.x + TAB_X + i * (TAB_W + TAB_GAP), y: o.y + TAB_Y + tabRowH() - h, w: TAB_W, h };
  }
  function drawTabs(ctx) {
    // ctx 는 모달 로컬로 translate 된 상태 → 로컬 원점 기준 탭 사각형
    const labels = ['카리나', '퀴디치'];
    const origin = { x: 0, y: 0 };
    for (let i = 0; i < 2; i++) {
      const on = (i === 0 ? tab === 'stat' : tab === 'qd');
      const r = tabRect(origin, i);
      if (tabImg(on)) ctx.drawImage(tabImg(on), r.x, r.y, r.w, r.h);
      goldText(ctx, labels[i], r.x + r.w / 2, r.y + r.h / 2, 34, TITLE_FONT,
        { align: 'center', baseline: 'middle', weight: on ? 700 : 500 });
    }
  }

  // ── 퀴디치 탭: 창 안 클리핑 + 내부 스크롤 + 스크롤바 ─────────────
  const QD_ROW_H = 84, QD_ROWS_START = 92, QD_FOOT = 54;
  const QD_COLS = [
    { key: 'spd', label: '속도', x: 286, col: '#5ad1ff' },
    { key: 'stb', label: '안정', x: 430, col: '#9dff8a' },
    { key: 'skl', label: '기술', x: 574, col: '#e59cff' },
  ];
  const QD_BAR_W = 88, QD_WGT_X = 722;

  function contentTop() { return TAB_Y + tabRowH() + TAB_GAP_BELOW; }
  // 모두 모달 로컬 좌표(0..1048) 기준
  function qdViewport() {
    const top = contentTop();
    return { x: PAD, y: top, w: W() - PAD * 2, h: H() - top - PAD };
  }
  function qdContentW() { return W() - PAD * 2 - SB_COL; }
  function qdContentH() {
    const roster = currentRoster();
    return QD_ROWS_START + (roster ? roster.length : 1) * QD_ROW_H + QD_FOOT;
  }
  function qdMaxScroll(vp) { return Math.max(0, qdContentH() - vp.h); }

  const natW = im => im.naturalWidth || im.width;
  const natH = im => im.naturalHeight || im.height;

  // 세로 3분할: 위 끝(capSrc) / 늘어나는 가운데 / 아래 끝(capSrc). scale 은 가로 배율.
  function sliceV(ctx, im, x, y, w, h, capSrc, scale) {
    if (!im) return;
    const iw = natW(im), ih = natH(im);
    const cap = Math.round(capSrc * scale);
    if (ih <= capSrc * 2 || h <= cap * 2) { ctx.drawImage(im, x, y, w, h); return; }
    ctx.drawImage(im, 0, 0, iw, capSrc, x, y, w, cap);
    ctx.drawImage(im, 0, capSrc, iw, ih - capSrc * 2, x, y + cap, w, h - cap * 2);
    ctx.drawImage(im, 0, ih - capSrc, iw, capSrc, x, y + h - cap, w, cap);
  }

  function scrollGeom() {
    const vp = qdViewport();
    const maxScroll = qdMaxScroll(vp);
    if (maxScroll <= 0) return null;
    const bar = IMG.scroll_bar, cur = IMG.scroll_cursor;
    if (!bar || !cur) return null;
    const margin = vp.w - qdContentW();
    const barW = Math.min(natW(bar), margin - SB_MARGIN);
    const s = barW / natW(bar);
    const barX = vp.x + qdContentW() + Math.round((margin - barW) / 2);
    const capH = Math.round(BAR_CAP_SRC * s);
    const innerY = vp.y + capH + BAR_INNER_PAD;
    const innerH = vp.h - capH * 2 - BAR_INNER_PAD * 2;
    const curW = Math.round(natW(cur) * s);
    const curX = barX + Math.round((barW - curW) / 2);
    const thumbH = Math.min(innerH, Math.max(CUR_MIN_H, Math.round(innerH * vp.h / qdContentH())));
    const thumbY = innerY + Math.round((innerH - thumbH) * (scrollY / maxScroll));
    return { vp, maxScroll, barW, barX, s, innerY, innerH, curW, curX, thumbH, thumbY };
  }

  function drawScrollbar(ctx) {
    const g = scrollGeom();
    if (!g) return;
    sliceV(ctx, IMG.scroll_bar, g.barX, g.vp.y, g.barW, g.vp.h, BAR_CAP_SRC, g.s);
    sliceV(ctx, IMG.scroll_cursor, g.curX, g.thumbY, g.curW, g.thumbH, CUR_CAP_SRC, g.s);
  }

  // vp: 모달 로컬 뷰포트. ctx 는 모달 로컬로 translate 된 상태
  function drawRoster(ctx, vp) {
    ensureRoster();
    const ROSTER = currentRoster();   // qd_trained 를 매번 반영
    const x0 = vp.x, cw = qdContentW();
    const y0 = vp.y - scrollY;   // 내용 좌표(0) → 화면 좌표
    const ROLE = { C: '추격꾼', B: '몰이꾼', K: '파수꾼', S: '수색꾼' };

    ctx.save();
    ctx.beginPath(); ctx.rect(vp.x, vp.y, vp.w, vp.h); ctx.clip();

    goldText(ctx, '슬리데린 퀴디치 팀', x0 + cw / 2, y0 + 30, 30, TITLE_FONT,
      { align: 'center', baseline: 'middle', weight: 700 });

    if (!ROSTER) {
      goldText(ctx, '로스터를 불러오는 중…', x0 + cw / 2, y0 + 120, 24, BODY_FONT,
        { align: 'center', baseline: 'middle' });
      ctx.restore();
      return;
    }

    // 컬럼 헤더
    ctx.save();
    ctx.font = `600 19px ${BODY_FONT}`;
    ctx.fillStyle = 'rgba(190,214,203,0.62)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    QD_COLS.forEach(c => ctx.fillText(c.label, x0 + c.x, y0 + 78));
    ctx.fillText('체급', x0 + QD_WGT_X, y0 + 78);
    ctx.restore();

    const rowH = QD_ROW_H, rowBoxH = rowH - 10;
    const first = Math.max(0, Math.floor((scrollY - QD_ROWS_START) / rowH) - 1);
    const last = Math.min(ROSTER.length - 1, Math.ceil((scrollY + vp.h - QD_ROWS_START) / rowH) + 1);
    for (let i = first; i <= last; i++) {
      const p = ROSTER[i];
      const top = y0 + QD_ROWS_START + i * rowH;
      const cy = top + rowBoxH / 2;
      ctx.save();
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x0, top, cw, rowBoxH);
      ctx.restore();

      goldText(ctx, ROLE[p.nat] || p.pos, x0 + 10, cy, 18, BODY_FONT,
        { align: 'left', baseline: 'middle', weight: 700 });
      goldText(ctx, p.name, x0 + 74, cy, 22, TITLE_FONT,
        { align: 'left', baseline: 'middle', weight: 700 });

      const bar = (bx, v, col) => {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(bx, cy - 8, QD_BAR_W, 16);
        ctx.fillStyle = col;
        ctx.fillRect(bx + 1, cy - 7, (QD_BAR_W - 2) * clamp01(v / 100), 14);
        ctx.restore();
        goldText(ctx, String(v), bx + QD_BAR_W + 12, cy, 19, TITLE_FONT,
          { align: 'left', baseline: 'middle', weight: 700 });
      };
      QD_COLS.forEach(c => bar(x0 + c.x, p[c.key], c.col));
      goldText(ctx, String(p.wgt) + 'kg', x0 + QD_WGT_X, cy, 19, BODY_FONT,
        { align: 'left', baseline: 'middle' });
    }

    goldText(ctx, '연습 경기를 치를수록 전원의 속도 · 안정 · 기술이 조금씩 오른다',
      x0 + cw / 2, y0 + QD_ROWS_START + ROSTER.length * rowH + 22, 20, BODY_FONT,
      { align: 'center', baseline: 'middle' });

    ctx.restore();
  }

  const ModalStatus = {
    color: 'rgba(160,220,255,0.9)',

    open() { tab = 'stat'; scrollY = 0; rosterCache = null; rosterTrained = null; ensureRoster(); },
    get tab() { return tab; },

    draw(ctx) {
      const o = Frame().origin();
      Frame().draw(ctx, o.x, o.y, true, false);
      ctx.save();
      ctx.translate(o.x, o.y);   // 이후 모든 좌표는 모달 로컬(0..1048)
      refreshMeta();
      const th = cfgTH();

      drawTabs(ctx);

      if (tab === 'qd') {
        const vp = qdViewport();
        scrollY = Math.min(scrollY, qdMaxScroll(vp));
        drawRoster(ctx, vp);
        drawScrollbar(ctx);
        ctx.restore();
        return;
      }

      // ── 카리나 탭: 육각 레이더 → 바 4행 → 다음 주요 일정 ──
      const cx = W() / 2, cy = HEX_CY;
      HM = { cx, cy, R: HEX_R, pad: HEX_R + LABEL_PAD };
      drawHex(ctx, cx, cy, HEX_R, th);

      const barRight = W() - BAR_RIGHT_MARGIN;
      let by = BARS_TOP;
      AUX.forEach((a) => {
        const cur = val(a.key);
        const mid = by + BAR_H / 2;
        drawBadge(ctx, iconIdxOf(a, th), PAD + BADGE_R_AUX + 2, mid, BADGE_R_AUX);
        ctx.save();
        ctx.font = `700 21px ${BODY_FONT}`;
        ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(222,235,224,0.92)';
        ctx.fillText(a.label || '', BAR_X - 16, mid + 1);
        ctx.restore();
        drawBar(ctx, BAR_X, by, barRight - BAR_X, BAR_H, cur, th[a.key], a.low);
        goldText(ctx, String(Math.round(cur)), barRight + BAR_VAL_GAP, mid, 26, TITLE_FONT,
          { align: 'center', baseline: 'middle', weight: 700 });
        if (bonusText(a.key)) drawBonus(ctx, a.key, barRight + BAR_VAL_GAP + 26, mid + 1, 17);
        by += BAR_H + BAR_GAP;
      });

      drawEvents(ctx);
      ctx.restore();
    },

    /* 검증·디버그용 훅 */
    get roster(){ ensureRoster(); return currentRoster(); },
    _nextEvent(ev){ return nextEvent(ev); },
    hitClose(px, py) { return Frame().hitClose(px, py); },
    onClose() {
      tab = 'stat'; scrollY = 0;
      /* 점프(callSub)로 닫아 진행 중인 메인 스택이 있더라도 날리지 않는다 */
      if (D.trigger('ui_status_close')) {
        const I = global.GAME_INTERP;
        if (I && I.jump) I.jump('ui_status_close');
        else global.GAME_INTERP.chooseButton('ui_status_close');
      }
      else global.GAME_LAYERS.showModal(null);
    },
    hitTab(px, py) {
      const o = Frame().origin();
      for (let i = 0; i < 2; i++) {
        const r = tabRect(o, i);
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
      }
      return -1;
    },
    selectTabIndex(i) {
      const next = i === 1 ? 'qd' : 'stat';
      if (next !== tab) scrollY = 0;
      tab = next;
      if (tab === 'qd') ensureRoster();
    },
    /* 육각 꼭짓점(수치·아이콘 라벨) 클릭 → 해당 능력치 하나만 브리핑 */
    hitHex(px, py) {
      if (tab !== 'stat' || !HM) return -1;
      const o = Frame().origin();
      const lx = px - o.x, ly = py - o.y;
      for (let i = 0; i < HEX.length; i++) {
        const p = hexPos(i);
        const vx = HM.cx + p.x * HM.pad, vy = HM.cy + p.y * HM.pad;
        if (Math.hypot(lx - vx, ly - (vy - 2)) < 64) return i;
      }
      return -1;
    },
    selectHexIndex(i) {
      if (i < 0) return;
      const I = global.GAME_INTERP;
      /* 이미 트리거가 실행 중이거나 다른 대화 대기 중이면 점프하지 않고 무시(진행 중 스택 보호) */
      if (I && (I.running || I.waiting)) return;
      D.setSystemVar('_hex_pick', i);
      if (D.trigger('status_hex_info')) {
        if (I && I.jump) I.jump('status_hex_info');
        else if (I) I.run('status_hex_info');
      }
    },

    /* ── 내부 스크롤 (휠 / 드래그 / 스크롤바) ── */
    scrollBy(dy) {
      if (tab !== 'qd') return;
      const vp = qdViewport();
      scrollY = clamp(scrollY + dy, 0, qdMaxScroll(vp));
    },
    /* 스크롤바 누름(씬 좌표): 썸이면 잡은 위치(grab), 트랙이면 그 자리로 이동. 스크롤바 밖이면 null */
    hitScrollbar(px, py) {
      if (tab !== 'qd') return null;
      const g = scrollGeom();
      if (!g) return null;
      const o = Frame().origin();
      const lx = px - o.x, ly = py - o.y;
      if (lx < g.barX - 8 || lx > g.barX + g.barW + 8) return null;
      if (ly < g.vp.y || ly > g.vp.y + g.vp.h) return null;
      if (ly >= g.thumbY && ly <= g.thumbY + g.thumbH) return { grab: ly - g.thumbY };
      const span = g.innerH - g.thumbH;
      const k = span > 0 ? clamp((ly - g.thumbH / 2 - g.innerY) / span, 0, 1) : 0;
      scrollY = k * g.maxScroll;
      return { grab: g.thumbH / 2 };
    },
    scrollbarDrag(grab, py) {
      if (tab !== 'qd') return;
      const g = scrollGeom();
      if (!g) return;
      const o = Frame().origin();
      const ly = py - o.y;
      const span = g.innerH - g.thumbH;
      const k = span > 0 ? clamp((ly - grab - g.innerY) / span, 0, 1) : 0;
      scrollY = k * g.maxScroll;
    },
    get scrollY() { return scrollY; },
    scrollRange() {
      if (tab !== 'qd') return { y: scrollY, max: 0 };
      return { y: scrollY, max: qdMaxScroll(qdViewport()) };
    },
    scrollGeom() { return scrollGeom(); },
  };

  global.ModalStatus = ModalStatus;
})(window);
