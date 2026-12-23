'use strict';
/* modal_mainmenu.js — 메인 메뉴(새로하기 / 이어하기 / 특전) 모달.
 *
 *  - 게임 진입 시 fsm.js 가 가장 먼저 띄우는 화면. 깔끔한 다크 에메랄드·금장 톤.
 *  - view: 'menu'      새로하기 / 이어하기 / 특전
 *          'confirm'   새로하기 확인 (세이브 초기화 · 메타 기록은 보존)
 *          'bonus'     특전 — 엔딩 도감(클리어 엔딩 ID) + 회차 수(loop_count) + 회차 인계(New Game+)
 *  - 버튼은 모달 로컬 좌표로 그리고, input.js 의 modal-action 경로(hitAction/doAction)로 동작한다.
 *  - 실제 상태 변경(초기화·이어하기·회차 인계)은 각각 트리거(mainmenu_new_game /
 *    mainmenu_continue / mainmenu_ng_plus)가 담당한다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, goldText, bodyText, TITLE_FONT, BODY_FONT, GOTHIC_FONT, strokeBox } = C;
  const D = global.GAME_DATA;

  const Frame = () => global.ChipModalFrame;
  const W = () => Frame().W;   // 1048
  const H = () => Frame().H;   // 1048

  const GOLD = 'rgba(226,190,108,0.95)';
  const GOLD_SOFT = 'rgba(212,175,95,0.55)';
  const TEAL = 'rgba(150,196,172,0.86)';

  let view = 'menu';
  let hitKey = null;
  let pressed = null;
  let scrollY = 0;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ── 버튼 배치 (모달 로컬 좌표) ─────────────────────────────────────────
  const MENU_BTNS = [
    { key: 'new',      label: '새로하기', y: 438, x: 224, w: 600, h: 118 },
    { key: 'continue', label: '이어하기', y: 586, x: 224, w: 600, h: 118 },
    { key: 'bonus',    label: '특전',     y: 734, x: 224, w: 600, h: 118 },
  ];
  const CONFIRM_BTNS = [
    { key: 'confirm_new', label: '초기화하고 새로 시작', y: 650, x: 84,  w: 424, h: 112 },
    { key: 'cancel',      label: '취소',                 y: 650, x: 540, w: 424, h: 112 },
  ];
  // 다음 회차 번호(현재 회차 loop_count+1 의 다음 = loop_count+2) — 라벨을 회차에 맞게 동적으로 표시
  const nextLoop = () => (Number((D.getMeta && D.getMeta().loop_count) || 0) || 0) + 2;
  const BONUS_BTNS = [
    { key: 'ngplus',     label: () => `제 ${nextLoop()}회차 인계로 시작`, y: 746, x: 124, w: 800, h: 92 },
    { key: 'bonus_back', label: '메인으로',          y: 898, x: 324, w: 400, h: 86 },
  ];

  // 특전 목록 뷰포트 (모달 로컬)
  const LIST_X = 56, LIST_Y = 176, LIST_W = 936, LIST_H = 396; // 176~572
  const BONUS_NOTICE_Y = 864; // 잠금 안내문(18px) — 버튼(838 끝)과 메인으로(898 시작) 사이 여백 확보
  const COL_W = 452, COL_GAP = 32, ROW_H = 34;

  // ── 에셋: 엔딩 도감 목록 (config.endingTitles 순서) ────────────────────
  function endingList() {
    const cfg = (D.masters && D.masters.config) || {};
    const titles = cfg.endingTitles || {};
    const keys = Object.keys(titles);
    const order = k => {
      const m = /^career_(\d+)$/.exec(k);
      if (m) return Number(m[1]);
      const p = /^partner_(\d+)$/.exec(k);
      if (p) return 100 + Number(p[1]);
      return 200;
    };
    keys.sort((a, b) => order(a) - order(b));
    return keys.map(k => ({ key: k, title: titles[k] }));
  }
  const mainEndings = () => endingList().filter(e => e.key !== 'hidden_true_end');
  const metaEndings = () => (D.getMeta && D.getMeta().endings) || {};

  function bonusContentH() {
    const n = endingList().length;
    const rows = Math.ceil(n / 2);
    return rows * ROW_H + 8;
  }
  function bonusMaxScroll() { return Math.max(0, bonusContentH() - LIST_H); }

  function canContinue() { return !!(D.hasProgressSave && D.hasProgressSave()); }
  function canNgPlus() { return !!(D.hasClearedEnding && D.hasClearedEnding()); }

  // ── 공용 그리기 ─────────────────────────────────────────────────────────
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawPanel(ctx) {
    // 프레임 내부를 다크 에메랄드 그라데이션으로 덮는다
    const g = ctx.createLinearGradient(0, 0, 0, H());
    g.addColorStop(0, 'rgba(10,36,25,0.94)');
    g.addColorStop(0.45, 'rgba(4,20,13,0.95)');
    g.addColorStop(1, 'rgba(1,8,5,0.96)');
    ctx.save();
    roundRect(ctx, 22, 22, W() - 44, H() - 44, 26);
    ctx.fillStyle = g; ctx.fill();
    // 은은한 상단 금빛 광채
    const rg = ctx.createRadialGradient(W() / 2, 120, 30, W() / 2, 120, 560);
    rg.addColorStop(0, 'rgba(212,175,95,0.16)');
    rg.addColorStop(1, 'rgba(212,175,95,0)');
    ctx.fillStyle = rg; ctx.fill();
    // 이중 금테
    roundRect(ctx, 30, 30, W() - 60, H() - 60, 20);
    ctx.strokeStyle = GOLD_SOFT; ctx.lineWidth = 2; ctx.stroke();
    roundRect(ctx, 40, 40, W() - 80, H() - 80, 14);
    ctx.strokeStyle = 'rgba(212,175,95,0.22)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }

  function divider(ctx, y, halfW) {
    const cx = W() / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(212,175,95,0.38)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(cx - halfW, y); ctx.lineTo(cx - 16, y);
    ctx.moveTo(cx + 16, y); ctx.lineTo(cx + halfW, y); ctx.stroke();
    // 가운데 마름모 장식
    ctx.beginPath();
    ctx.moveTo(cx, y - 6); ctx.lineTo(cx + 6, y); ctx.lineTo(cx, y + 6); ctx.lineTo(cx - 6, y);
    ctx.closePath(); ctx.fillStyle = GOLD; ctx.fill();
    ctx.restore();
  }

  function drawLongButton(ctx, b, disabled, pushed) {
    const x = b.x, y = b.y, w = b.w, h = b.h;
    const label = typeof b.label === 'function' ? b.label() : b.label;
    const base = (pushed && !disabled) ? (IMG.btn_long_push || IMG.btn_long) : IMG.btn_long;
    ctx.save();
    if (disabled) ctx.filter = 'saturate(0.12) brightness(0.40)';
    ctx.drawImage(base, x, y, w, h);
    ctx.restore();
    if (disabled) {
      ctx.save();
      ctx.font = `700 32px ${TITLE_FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#5a5444';
      ctx.fillText(label, x + w / 2, y + h / 2);
      ctx.restore();
    } else {
      let fs = Math.min(38, h * 0.36);
      ctx.save(); ctx.font = `700 ${fs}px ${TITLE_FONT}`;
      const tw = ctx.measureText(label).width; ctx.restore();
      if (tw > w - 48) fs = Math.max(20, Math.floor(fs * (w - 48) / tw));
      goldText(ctx, label, x + w / 2, y + h / 2, fs, TITLE_FONT,
        { align: 'center', baseline: 'middle', weight: 700 });
    }
    strokeBox(ctx, x, y, w, h, 'rgba(120,255,120,0.9)');
  }

  function smallCenter(ctx, text, x, y, size, color, weight) {
    ctx.save();
    ctx.font = `${weight || 500} ${size}px ${BODY_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color || TEAL;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // ── view: menu ─────────────────────────────────────────────────────────
  function drawMenuView(ctx) {
    goldText(ctx, 'MALFOY', W() / 2, 192, 104, GOTHIC_FONT, { align: 'center', baseline: 'middle' });
    smallCenter(ctx, '말포이 가문의 전속 서기 — 7년의 기록', W() / 2, 272, 26, TEAL, 500);
    divider(ctx, 316, 300);

    const contOk = canContinue();
    for (const b of MENU_BTNS) {
      const dis = (b.key === 'continue' && !contOk);
      drawLongButton(ctx, b, dis, pressed === b.key);
    }
    if (!contOk) smallCenter(ctx, '진행 중인 세이브가 없습니다', W() / 2, MENU_BTNS[1].y + MENU_BTNS[1].h + 22, 20, 'rgba(140,150,140,0.8)', 500);

    const m = D.getMeta ? D.getMeta() : { loop_count: 0, endings: {} };
    const unlocked = Object.keys(m.endings || {}).length;
    divider(ctx, 902, 260);
    smallCenter(ctx, `제 ${(Number(m.loop_count) || 0) + 1}회차  ·  수집한 엔딩 ${unlocked} / ${mainEndings().length}`, W() / 2, 944, 24, GOLD, 600);
    smallCenter(ctx, '세이브는 기기에 저장되며, 클리어 기록과 특전은 초기화해도 보존됩니다', W() / 2, 984, 18, 'rgba(150,170,158,0.7)', 400);
  }

  // ── view: confirm ──────────────────────────────────────────────────────
  function drawConfirmView(ctx) {
    goldText(ctx, '새로하기', W() / 2, 250, 66, TITLE_FONT, { align: 'center', baseline: 'middle', weight: 700 });
    divider(ctx, 312, 260);
    drawWrappedCentered(ctx,
      '지금까지의 진행 세이브가 초기화되고, 오프닝부터 새 시간선을 시작합니다.\n' +
      '클리어 기록 · 회차 수 · 특전 해금 데이터는 별도로 보존됩니다.',
      W() / 2, 380, 27, 'rgba(238,240,232,0.95)', 760, 14);

    for (const b of CONFIRM_BTNS) drawLongButton(ctx, b, false, pressed === b.key);
  }

  function drawWrappedCentered(ctx, text, cx, y0, size, color, maxW, gap) {
    ctx.save();
    ctx.font = `500 ${size}px ${BODY_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillStyle = color;
    let y = y0;
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const ch of Array.from(para)) {
        const test = line + ch;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, cx, y); y += size + gap; line = ch;
        } else line = test;
      }
      if (line) { ctx.fillText(line, cx, y); y += size + gap; }
    }
    ctx.restore();
    return y;
  }

  // ── view: bonus (특전) ─────────────────────────────────────────────────
  function drawBonusView(ctx) {
    const m = D.getMeta ? D.getMeta() : { loop_count: 0, endings: {} };
    const met = metaEndings();
    const all = endingList();
    const mains = mainEndings();
    const unlockedMain = mains.filter(e => met[e.key]).length;
    const hiddenOn = !!met['hidden_true_end'];

    goldText(ctx, '특전', W() / 2, 92, 58, TITLE_FONT, { align: 'center', baseline: 'middle', weight: 700 });
    smallCenter(ctx,
      `달성 엔딩 ${unlockedMain} / ${mains.length}   ·   TRUE END ${hiddenOn ? '달성' : '미달성'}   ·   현재 제 ${(Number(m.loop_count) || 0) + 1}회차`,
      W() / 2, 143, 24, GOLD, 600);
    divider(ctx, 168, 320);

    // ── 엔딩 도감 목록 (2열 + 스크롤) ──
    scrollY = clamp(scrollY, 0, bonusMaxScroll());
    ctx.save();
    roundRect(ctx, LIST_X, LIST_Y, LIST_W, LIST_H, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fill();
    ctx.strokeStyle = 'rgba(212,175,95,0.30)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.clip();
    const rowsPerCol = Math.ceil(all.length / 2);
    for (let i = 0; i < all.length; i++) {
      const col = i < rowsPerCol ? 0 : 1;
      const row = col === 0 ? i : i - rowsPerCol;
      const x = LIST_X + 16 + col * (COL_W + COL_GAP);
      const y = LIST_Y + 10 + row * ROW_H - scrollY;
      if (y < LIST_Y - ROW_H || y > LIST_Y + LIST_H) continue;
      const e = all[i];
      const got = !!met[e.key];
      const isHidden = e.key === 'hidden_true_end';
      ctx.save();
      ctx.font = `${got ? 700 : 400} ${got ? 20 : 18}px ${BODY_FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      if (got) {
        ctx.fillStyle = isHidden ? '#ffe7a0' : '#f0d489';
        ctx.fillText(e.title, x, y + ROW_H / 2);
      } else {
        ctx.fillStyle = 'rgba(130,146,138,0.52)';
        ctx.fillText(isHidden ? '??? — 숨겨진 진엔딩' : '???', x, y + ROW_H / 2);
      }
      ctx.restore();
      // 행 밑 옅은 구분선
      ctx.save();
      ctx.strokeStyle = 'rgba(212,175,95,0.07)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y + ROW_H - 1); ctx.lineTo(x + COL_W, y + ROW_H - 1); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 스크롤바 (간이)
    const maxS = bonusMaxScroll();
    if (maxS > 0) {
      const tx = LIST_X + LIST_W + 10;
      const th = Math.max(48, LIST_H * LIST_H / bonusContentH());
      const ty = LIST_Y + (LIST_H - th) * (scrollY / maxS);
      ctx.save();
      ctx.fillStyle = 'rgba(212,175,95,0.18)';
      roundRect(ctx, tx, LIST_Y, 6, LIST_H, 3); ctx.fill();
      ctx.fillStyle = 'rgba(226,190,108,0.85)';
      roundRect(ctx, tx, ty, 6, th, 3); ctx.fill();
      ctx.restore();
    }

    // ── 회차 인계 (New Game+) 패널 ──
    const px = 56, py = 578, pw = W() - 112, ph = 150;
    ctx.save();
    roundRect(ctx, px, py, pw, ph, 14);
    ctx.fillStyle = 'rgba(16,52,36,0.55)'; ctx.fill();
    ctx.strokeStyle = 'rgba(212,175,95,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
    goldText(ctx, `제 ${nextLoop()}회차 인계  (New Game+)`, px + 24, py + 30, 27, TITLE_FONT, { align: 'left', baseline: 'middle', weight: 700 });
    bodyText(ctx, '보스 유물 4종과 습득한 마법 도감을 지닌 채 1991년 9월 1일로 되돌아갑니다.', px + 24, py + 54, 20, BODY_FONT, pw - 48, 6, true);
    const carry = D.ngPlusCarrySummary ? D.ngPlusCarrySummary() : null;
    ctx.save();
    ctx.font = `600 20px ${BODY_FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(226,190,108,0.92)';
    ctx.fillText(carry ? carry : '인계 자산: 보스 유물 0/4종 · 습득 주문 0종', px + 24, py + 120);
    ctx.restore();

    const ngDis = !canNgPlus();
    for (const b of BONUS_BTNS) {
      const dis = (b.key === 'ngplus' && ngDis);
      drawLongButton(ctx, b, dis, pressed === b.key);
    }
    if (ngDis) smallCenter(ctx, `엔딩을 한 번 이상 클리어하면 제 ${nextLoop()}회차 인계가 열립니다`, W() / 2, BONUS_NOTICE_Y, 18, 'rgba(150,160,150,0.78)', 500);
  }

  function currentButtons() {
    if (view === 'confirm') return CONFIRM_BTNS;
    if (view === 'bonus') return BONUS_BTNS;
    return MENU_BTNS;
  }
  function isDisabled(key) {
    if (key === 'continue') return !canContinue();
    if (key === 'ngplus') return !canNgPlus();
    return false;
  }

  // ── 공개 API ───────────────────────────────────────────────────────────
  const ModalMainMenu = {
    color: 'rgba(212,175,95,0.9)',
    open() { view = 'menu'; hitKey = null; pressed = null; scrollY = 0; },
    get view() { return view; },
    setView(v) { view = v; hitKey = null; pressed = null; if (v === 'bonus') scrollY = 0; },

    draw(ctx) {
      const o = Frame().origin();
      Frame().draw(ctx, o.x, o.y, false, false);
      ctx.save();
      ctx.translate(o.x, o.y);   // 모달 로컬 좌표(0..1048)
      drawPanel(ctx);
      if (view === 'confirm') drawConfirmView(ctx);
      else if (view === 'bonus') drawBonusView(ctx);
      else drawMenuView(ctx);
      ctx.restore();
      strokeBox(ctx, o.x, o.y, Frame().W, Frame().H, this.color);
    },

    /* input.js modal-action 경로: onDown 에서 hitAction → onUp 에서 hitAction+doAction */
    hitAction(px, py) {
      const o = Frame().origin();
      const lx = px - o.x, ly = py - o.y;
      for (const b of currentButtons()) {
        if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h) {
          if (isDisabled(b.key)) { hitKey = null; return false; }
          hitKey = b.key;
          return true;
        }
      }
      hitKey = null;
      return false;
    },
    setPressedAction(on) { pressed = on ? hitKey : null; },

    doAction() {
      const k = hitKey;
      if (!k) return;
      const I = global.GAME_INTERP;
      const go = id => { if (D.trigger(id) && I) I.run(id); };
      if (view === 'menu') {
        if (k === 'new') { view = 'confirm'; hitKey = null; pressed = null; }
        else if (k === 'continue') go('mainmenu_continue');
        else if (k === 'bonus') { view = 'bonus'; hitKey = null; pressed = null; scrollY = 0; }
      } else if (view === 'confirm') {
        if (k === 'confirm_new') go('mainmenu_new_game');
        else if (k === 'cancel') { view = 'menu'; hitKey = null; pressed = null; }
      } else if (view === 'bonus') {
        if (k === 'ngplus') go('mainmenu_ng_plus');
        else if (k === 'bonus_back') { view = 'menu'; hitKey = null; pressed = null; }
      }
      pressed = null;
    },

    /* 엔딩 도감 내부 스크롤 (휠 / 드래그) */
    scrollBy(dy) {
      if (view !== 'bonus') return;
      scrollY = clamp(scrollY + dy, 0, bonusMaxScroll());
    },
    get scrollY() { return scrollY; },
  };

  global.ModalMainMenu = ModalMainMenu;
})(window);
