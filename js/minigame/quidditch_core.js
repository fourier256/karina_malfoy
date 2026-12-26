'use strict';
/* quidditch_core.js — 퀴디치 FM 엔진 (DOM 비의존)
 *  원본: Genspark 프로젝트 198a356a (단일 HTML 미니게임) → 엔진/데이터 분리 + 6개 수정 반영
 *
 *  [수정 1] 스태미나 0 → 전투불능(20초 점진 회복, 만회 전 이동 불가, 어두운 표기)
 *  [수정 2] 화면 진동은 골 / 전투불능 발생 시에만
 *  [수정 3] 골 → 정지 → 페이드아웃 → 포지션 리셋 → 페이드인 → 재개
 *  [수정 4] 골든스니치 25점
 *  [수정 5] 능력치 보정 계수 2배 (cfg.tuning.statScale)
 *  [수정 6] 팀 전원 능력치가 카리나의 체력·카리스마로 보정
 *  [수정 7] 선수 최고 속도 제한 = 골든 스니치 최고 속도(270 px/s) × 1.5 = 405 px/s (질량 무관 공통 상한)
 *
 *  데이터: assets/json/quidditch.json (tuning / pool / houses / ...)
 */
(function (global) {
  const QD = {};

  let cfg = null, hooks = {};
  let ROLE_NAME = {}, SLOT_ROLES = [], SLOT_POS = [], POOL = [], HOUSES = {}, OPP_NAMES = [], OPP_IDS = {}, START = [];
  let W = 300, H = 520, CX = 150, CY = 260, FA = 146, FB = 254;
  let HOOP_X = [108, 150, 192], HOOP_Y = [40, 480], HOOP_R = 9;
  let QR = 4.5, BR = 6, BSTRIKE = 410;
  let PITCH = null;   // 일러스트 경기장 배경 이미지 (없으면 도형 경기장으로 fallback)
  const SS = () => Number((cfg && cfg.tuning.statScale) || 1);

  /* [수정 7] 선수 최고 속도 제한 — 골든 스니치 최고 속도의 1.5배
   *  스니치는 jink 마다 150~270 px/s 로 움직이고(gtime 60초 이후 서서히 감소, 최소 ×0.5),
   *  벽 반사(e=1)는 속력 크기를 그대로 보존하므로 스니치의 실제 최고 속도는 270 px/s 다.
   *  질량(무게)과 무관하게 모든 선수에게 같은 속도 상한 405 px/s 을 적용한다
   *  → 무거운 선수의 상한 운동에너지(½mv²)가 더 크다(의도된 설계). */
  const SNITCH_SPEED_MIN = 150, SNITCH_SPEED_RAND = 120;
  const SNITCH_MAX_SPEED = SNITCH_SPEED_MIN + SNITCH_SPEED_RAND; // 270 px/s
  const PLAYER_SPEED_CAP = SNITCH_MAX_SPEED * 1.5;              // 405 px/s
  function clampPlayerSpeed(p) {
    const s = Math.hypot(p.vx, p.vy);
    if (s > PLAYER_SPEED_CAP) { const k = PLAYER_SPEED_CAP / s; p.vx *= k; p.vy *= k; }
    return p;
  }

  const rnd = a => (Math.random() - .5) * 2 * a;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const fwd = t => (t === 0 ? -1 : 1);
  const attackY = t => (t === 0 ? HOOP_Y[0] : HOOP_Y[1]);
  const ownY = t => (t === 0 ? HOOP_Y[1] : HOOP_Y[0]);
  const fmt = t => String(t / 60 | 0).padStart(2, '0') + ':' + String(t % 60 | 0).padStart(2, '0');

  // ── 상태 ──
  let teams = [[], []], ALL = [], Q = null, BL = [], SN = null;
  let parts = [], rings = [], pops = [], score = [0, 0];
  let gtime = 0, DT = 0.016, ended = false, banner = null, shake = 0, uid = 0;
  let oppKey = 'G', HOUSE = [], goal = null, buffInfo = null;

  // ── 설정/버프 ──
  /* 카리나 능력치 → 팀 보정
   *   체력(_sta)      → 선수 전원 스태미나(체력)  staMax
   *   지능(_int)      → 선수 전원 속도            move
   *   카리스마(_cha)  → 선수 전원 기술·사기        skill
   */
  function computeBuff() {
    const k = cfg.karina || { sta: 30, int: 30, cha: 30 };
    const t = cfg.tuning.karinaTeamBuff || {};
    const nz = v => Math.max(0, Math.min(100, Number(v) || 0)) / 100;
    const sta = nz(k.sta), ints = nz(k.int != null ? k.int : 30), cha = nz(k.cha);
    /* 비행술 중급 수료(class_promo_flying_mid) 패시브: 팀 전체 이동속도 +flying_speed_mid_buff% */
    let flyBuff = 0;
    try {
      const G = global.GAME_DATA;
      if (G) flyBuff = Math.max(0, Math.min(50, Number(G.getVar('flying_speed_mid_buff')) || 0));
    } catch (e) {}
    const move = (1 + ints * (t.intWeight || t.staWeight || 0.22)) * (1 + flyBuff / 100);
    return {
      sta, int: ints, cha, move,
      staMax: 1 + sta * (t.staMaxWeight || 0.4),
      skill: 1 + cha * (t.chaSkillWeight || 0.15),
      pct: Math.round((move - 1) * 100),
    };
  }
  let OPP_BOOST = 1;
  QD.setOppBoost = function (v) { OPP_BOOST = Math.max(1, Math.min(1.6, Number(v) || 1)); return OPP_BOOST; };

  QD.init = function (config, h) {
    cfg = config; hooks = h || {};
    ROLE_NAME = cfg.roles; SLOT_ROLES = cfg.slotRoles; SLOT_POS = cfg.slotPos;
    POOL = cfg.pool; HOUSES = cfg.houses; OPP_NAMES = cfg.oppNames; START = cfg.startPos;
    /* 기숙사 키(S/G/R/H) — 마운트가 기숙사별 금장 카드(card_house_<key>.webp)를 고르는 데 쓴다 */
    Object.keys(HOUSES).forEach(hk => { if (HOUSES[hk]) HOUSES[hk].key = hk; });
    /* 상대 선수 이름 → 얼굴 이미지 id (assets/json/quidditch.json 의 oppIds, oppNames 와 같은 순서) */
    OPP_IDS = {};
    if (cfg.oppIds && cfg.oppNames) {
      Object.keys(cfg.oppNames).forEach(hk => {
        const ids = cfg.oppIds[hk] || [];
        (cfg.oppNames[hk] || []).forEach((n, i) => { if (ids[i]) OPP_IDS[n] = ids[i]; });
      });
    }
    /* 연습 경기 누적 성장: qd_trained 회차만큼 선수 스탯을 올려 반영한다 */
    try {
      const G = global.GAME_DATA;
      if (G) {
        const tr = Math.max(0, Number(G.getVar('qd_trained')) || 0);
        if (tr > 0) POOL.forEach(p => {
          ['spd', 'stb', 'skl'].forEach(kk => {
            p[kk] = Math.max(1, Math.min(99, Math.round(Number(p[kk]) + tr * 0.8)));
          });
        });
      }
    } catch (e) {}
    const f = cfg.tuning.field;
    W = f.w; H = f.h; CX = f.cx; CY = f.cy; FA = f.fa; FB = f.fb;
    HOOP_X = f.hoopX; HOOP_Y = f.hoopY; HOOP_R = f.hoopR;
    QR = f.quaffleR; BR = f.bludgerR; BSTRIKE = f.bludgerStrike;
    buffInfo = computeBuff();
    QD.data = { ROLE_NAME, SLOT_ROLES, SLOT_POS, POOL, HOUSES, OPP_NAMES, START, W, H };
    return QD;
  };

  QD.setKarina = function (sta, ints, cha) {
    cfg.karina.sta = Math.max(1, Math.min(100, Math.round(sta)));
    cfg.karina.int = Math.max(1, Math.min(100, Math.round(ints != null ? ints : 30)));
    cfg.karina.cha = Math.max(1, Math.min(100, Math.round(cha)));
    buffInfo = computeBuff();
    if (hooks.onBuff) hooks.onBuff(buffInfo);
    return buffInfo;
  };
  QD.buff = () => buffInfo || (buffInfo = computeBuff());

  // ── 생성 ──
  function staMaxOf(p) {
    const base = (cfg.tuning.ko && cfg.tuning.ko.staminaMax) || 100;
    return base * (p.team === 0 ? (buffInfo ? buffInfo.staMax : 1) : 1);
  }
  function makePlayer(d, role, team, idx) {
    /* 자유 포지션: 실제 경기 역할은 선수가 배치된 슬롯의 역할(role)이 결정한다.
     * 선수 고유 포지션(pos)은 적성 표시일 뿐이라 다른 자리에 넣어도 능력치 감점이 없다. */
    const p = {
      uid: uid++, d, name: d.name, short: d.short || d.name.split(' ').pop(), role, team, idx,
      x: 0, y: 0, vx: 0, vy: 0, m: d.wgt, r: 7 + (d.wgt - 50) / 66 * 5,
      maxSpd: d.spd * 1.55, acc: d.spd * 1.55 * 2.6,
      stab: d.stb, skill: d.skl / 100, ctrl: 1,
      heading: team === 0 ? -Math.PI / 2 : Math.PI / 2, spin: 0,
      wa: Math.random() * 6.28, offT: 0, ox: 0, oy: 0,
      offR: { C: 24, B: 26, K: 10, S: 30 }[role] || 20,
      des: { x: 0, y: 0 }, holdT: 0, passCd: 0, catchCd: 0, swingCd: 0, swingT: 0, swingAng: 0,
      immune: 0, hitT: 0, lastHit: -9, patT: 0, pat: null, aimHoop: null, tgtB: null,
      st: 0, staMax: 0, down: false, downT: 0,
    };
    p.staMax = staMaxOf(p);
    // [수정 6] 우리 팀 전원: 체력·카리스마 보정
    if (team === 0 && buffInfo) {
      p.maxSpd *= buffInfo.move;
      p.acc *= buffInfo.move;
      p.skill = Math.min(1.35, p.skill * buffInfo.skill);
      p.staMax = staMaxOf(p);
    }
    p.st = p.staMax;
    return p;
  }
  function genOpp(role, name) {
    const R = (a, b) => Math.round((a + Math.random() * (b - a)) * OPP_BOOST);
    const t = { C: [64, 84, 64, 96], B: [50, 70, 90, 114], K: [55, 72, 76, 100], S: [84, 95, 50, 64] }[role];
    return { id: OPP_IDS[name] || null, name, pos: role, spd: R(t[0], t[1]), wgt: R(t[2], t[3]), stb: R(50, 86), skl: R(62, 84) };
  }

  // ── 경기 시작 ──
  QD.startMatch = function (lineup, fixedOpp) {
    buffInfo = computeBuff();
    oppKey = fixedOpp || ['G', 'R', 'H'][Math.random() * 3 | 0];
    HOUSE = [HOUSES.S, HOUSES[oppKey]];
    uid = 0; teams = [[], []]; goal = null; ended = false; shake = 0;
    score = [0, 0]; gtime = 0; parts = []; rings = []; pops = []; banner = null;

    for (let i = 0; i < 7; i++) teams[0].push(makePlayer(POOL[lineup[i]], SLOT_ROLES[i], 0, i));
    for (let i = 0; i < 7; i++) teams[1].push(makePlayer(genOpp(SLOT_ROLES[i], OPP_NAMES[oppKey][i]), SLOT_ROLES[i], 1, i));
    ALL = teams[0].concat(teams[1]);
    resetPositions();

    Q = { x: CX, y: CY, vx: rnd(30), vy: rnd(30), holder: null, last: null, throwT: 0, shotTeam: -1 };
    BL = [
      { x: CX - 70, y: CY, vx: rnd(90), vy: rnd(90), struckT: 0, struckTeam: -1, tgt: null, rt: .8 },
      { x: CX + 70, y: CY, vx: rnd(90), vy: rnd(90), struckT: 0, struckTeam: -1, tgt: null, rt: 1.2 },
    ];
    const sn = cfg.tuning.snitch;
    SN = { x: CX, y: CY, vx: 0, vy: 0, visible: false, caught: false, timer: sn.timerMin + Math.random() * (sn.timerMax - sn.timerMin), jinkT: 0, wa: Math.random() * 6.28 };
    setBanner('경기 시작!', '#9dffc8', 1.4);
    return { house: HOUSE, buff: buffInfo };
  };

  function resetPositions() {
    if (!teams[0].length) return;
    teams[0].forEach((p, i) => {
      p.x = START[i][0]; p.y = START[i][1];
      p.vx = p.vy = 0; p.des.x = p.des.y = 0; p.holding = false;
    });
    teams[1].forEach((p, i) => {
      p.x = W - START[i][0]; p.y = H - START[i][1];
      p.vx = p.vy = 0; p.des.x = p.des.y = 0;
    });
    if (Q) { Q.x = CX; Q.y = CY; Q.vx = 0; Q.vy = 0; Q.holder = null; Q.last = null; Q.throwT = 0; Q.shotTeam = -1; }
    BL.forEach((b, i) => {
      b.x = CX + (i === 0 ? -70 : 70); b.y = CY;
      b.vx = rnd(60); b.vy = rnd(60); b.struckT = 0; b.struckTeam = -1; b.tgt = null; b.rt = .8 + i * .4;
    });
    ALL.forEach(p => {
      p.aimHoop = null; p.catchCd = .4; p.holdT = 0;
      // [수정] 골로 포지션을 리셋할 때 체력도 가득 채우고 전투불능을 해제한다
      p.st = p.staMax; p.ctrl = 1;
      p.down = false; p.downT = 0;
      p.hitT = 0; p.swingT = 0; p.swingCd = 0; p.passCd = 0;
      p.immune = Math.max(p.immune, .5);
    });
  }
  QD.resetPositions = resetPositions;

  // ── 경계 ──
  function clampField(x, y, m) {
    const a = FA - m, b = FB - m; let dx = x - CX, dy = y - CY;
    const f = Math.pow(dx / a, 4) + Math.pow(dy / b, 4);
    if (f > 1) { const s = Math.pow(f, -0.25); dx *= s; dy *= s; }
    return { x: CX + dx, y: CY + dy };
  }
  function wallBounce(o, r, e) {
    const a = FA - r, b = FB - r; let dx = o.x - CX, dy = o.y - CY;
    const f = Math.pow(dx / a, 4) + Math.pow(dy / b, 4);
    if (f <= 1) return false;
    const s = Math.pow(f, -0.25); dx *= s; dy *= s; o.x = CX + dx; o.y = CY + dy;
    let nx = dx * dx * dx / Math.pow(a, 4), ny = dy * dy * dy / Math.pow(b, 4);
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const vn = o.vx * nx + o.vy * ny;
    if (vn > 0) { o.vx -= (1 + e) * vn * nx; o.vy -= (1 + e) * vn * ny; }
    return true;
  }

  // ── AI ──
  function seek(p, tx, ty, sf, offScale) {
    p.offT -= DT;
    if (p.offT <= 0) { p.offT = .7 + Math.random() * 1.8; const a = Math.random() * 6.283, r = Math.random() * p.offR; p.ox = Math.cos(a) * r; p.oy = Math.sin(a) * r; }
    tx += p.ox * offScale; ty += p.oy * offScale;
    const t = clampField(tx, ty, p.r + 4);
    const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1;
    let s = p.maxSpd * sf; if (d < 30) s *= Math.max(.35, d / 30);
    let vx = dx / d * s, vy = dy / d * s;
    p.wa += rnd(1) * 6 * DT; const wm = p.maxSpd * .22;
    vx += Math.cos(p.wa) * wm; vy += Math.sin(p.wa) * wm;
    for (const o of teams[p.team]) {
      if (o === p) continue; const ex = p.x - o.x, ey = p.y - o.y, ed = Math.hypot(ex, ey);
      if (ed < 34 && ed > .01) { const k = (34 - ed) / 34 * p.maxSpd * .7; vx += ex / ed * k; vy += ey / ed * k; }
    }
    const vl = Math.hypot(vx, vy), cap = p.maxSpd * Math.max(sf, .5);
    if (vl > cap) { vx *= cap / vl; vy *= cap / vl; }
    p.des.x = vx; p.des.y = vy;
  }
  function think(p) {
    if (p.down) { p.des.x = 0; p.des.y = 0; return; }
    if (p.role === 'C') aiChaser(p); else if (p.role === 'B') aiBeater(p);
    else if (p.role === 'K') aiKeeper(p); else aiSeeker(p);
  }
  function pickHoop(p) {
    const k = teams[1 - p.team][5]; let best = 1, bs = -1e9;
    for (let i = 0; i < 3; i++) {
      const s = Math.abs(HOOP_X[i] - k.x) + Math.random() * 30 - Math.abs(HOOP_X[i] - p.x) * .2;
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }
  function release(p, tx, ty, spd) {
    const dx = tx - Q.x, dy = ty - Q.y, d = Math.hypot(dx, dy) || 1;
    Q.holder = null; Q.vx = dx / d * spd; Q.vy = dy / d * spd;
    Q.last = p; Q.throwT = .35; Q.shotTeam = -1; p.passCd = .8; p.holdT = 0;
  }
  // [수정 5] 슛 정확도/속도 보정 2배
  function shoot(p, gx, gy) {
    const spread = (1 - p.skill) * 32 * SS();
    const spd = Math.min(520, 265 + p.skill * 45 * SS());
    release(p, gx + rnd(spread), gy, spd);
    Q.shotTeam = p.team; addPop(p.x, p.y - 14, '슛!', '#ffffff');
  }
  function passTarget(p, maxD) {
    const f = fwd(p.team); let best = null, bs = -1e9;
    for (const m of teams[p.team]) {
      if (m === p || m.role !== 'C' || m.ctrl < .5 || m.down) continue;
      const d = dist(p, m); if (d < 25 || d > maxD) continue;
      let en = 1e9; for (const o of teams[1 - p.team]) { const e = dist(o, m); if (e < en) en = e; }
      const s = (m.y - p.y) * f * 1.2 - d * .15 + Math.min(en, 60) * .8 + rnd(15);
      if (s > bs) { bs = s; best = m; }
    }
    return best;
  }
  function aiChaser(p) {
    const f = fwd(p.team), ay = attackY(p.team), oy = ownY(p.team), h = Q.holder;
    const ch = teams[p.team].filter(m => m.role === 'C');
    const ci = Math.max(0, ch.indexOf(p)); const laneX = [70, 150, 230][ci] || 150;
    if (h === p) {
      p.holdT += DT; if (p.aimHoop == null) p.aimHoop = pickHoop(p);
      const gx = HOOP_X[p.aimHoop], dg = Math.abs(p.y - ay);
      let pr = 0; for (const o of teams[1 - p.team]) if (dist(o, p) < 42) pr++;
      if (dg < 140 && (dg < 95 || Math.random() < DT * 2)) { shoot(p, gx, ay); p.aimHoop = null; return; }
      if (p.passCd <= 0 && ((pr > 0 && Math.random() < DT * 3) || p.holdT > 3)) {
        const m = passTarget(p, 180);
        if (m) { release(p, m.x + m.vx * .3, m.y + m.vy * .3, 235); p.aimHoop = null; return; }
      }
      seek(p, gx, ay - f * 70, .95, .6); return;
    }
    if (h && h.team === p.team) { seek(p, laneX, h.y + f * (55 + ci * 10), .9, 1.4); return; }
    if (h && h.team !== p.team) {
      let near = null, nd = 1e9;
      for (const m of ch) { const d = dist(m, h); if (d < nd) { nd = d; near = m; } }
      if (near === p) seek(p, h.x + h.vx * .25, h.y + h.vy * .25, 1, .2);
      else seek(p, (laneX + h.x) / 2, (h.y + oy) / 2, .85, 1.3);
      return;
    }
    const sorted = ch.slice().sort((a, b) => dist(a, Q) - dist(b, Q));
    if (sorted.indexOf(p) < 2) seek(p, Q.x + Q.vx * .3, Q.y + Q.vy * .3, 1, .15);
    else seek(p, laneX, CY - f * 30, .8, 1.5);
  }
  function beaterStrike(p, b) {
    let best = null, bs = -1e9;
    for (const o of teams[1 - p.team]) {
      if (o.ctrl < .3 || o.down) continue;
      const d = dist(o, b); if (d > 320) continue;
      let s = -d * .5 + rnd(25);
      if (o === Q.holder) s += 120;
      if (o.role === 'S' && SN.visible) s += 110;
      if (o.role === 'C') s += 20;
      if (s > bs) { bs = s; best = o; }
    }
    let ang;
    if (best) { const t = dist(best, b) / BSTRIKE; ang = Math.atan2(best.y + best.vy * t - b.y, best.x + best.vx * t - b.x); }
    else ang = fwd(p.team) > 0 ? Math.PI / 2 : -Math.PI / 2;
    // [수정 5] 조준 오차/타격력 보정 2배
    ang += rnd((1 - p.skill) * .35 * SS());
    const sp = Math.min(760, BSTRIKE * (.85 + p.skill * .3 * SS()));
    b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
    b.struckT = 1.3; b.struckTeam = p.team; b.tgt = best; b.rt = 1.5;
    b.x = p.x + Math.cos(ang) * (p.r + BR + 2);
    b.y = p.y + Math.sin(ang) * (p.r + BR + 2);
    p.swingCd = .8; p.swingT = .22; p.swingAng = ang;
    burst(b.x, b.y, '220,160,255', 18, 230);
    rings.push({ x: b.x, y: b.y, r: 4, life: .35, max: .35, col: '226,184,255' });
    addPop(p.x, p.y - 14, '딱!', '#e8c8ff');
  }
  function aiBeater(p) {
    const f = fwd(p.team);
    for (const b of BL) {
      if (p.swingCd <= 0 && p.ctrl > .35 && dist(p, b) < p.r + BR + 16 && !(b.struckT > 0 && b.struckTeam === p.team)) { beaterStrike(p, b); break; }
    }
    let b = dist(p, BL[1]) < dist(p, BL[0]) ? BL[1] : BL[0];
    const mate = teams[p.team].find(m => m.role === 'B' && m !== p);
    if (mate) {
      const mb = dist(mate, BL[0]) < dist(mate, BL[1]) ? BL[0] : BL[1];
      if (mb === b && dist(mate, b) < dist(p, b)) b = (b === BL[0] ? BL[1] : BL[0]);
    }
    if (dist(p, b) < 170 || (b.tgt && b.tgt.team === p.team && b.struckT <= 0)) seek(p, b.x + b.vx * .15, b.y + b.vy * .15, 1, .1);
    else {
      const h = Q.holder; let tx, ty;
      if (h && h.team === p.team) { tx = h.x + (p.idx === 3 ? -30 : 30); ty = h.y - f * 20; }
      else { tx = p.idx === 3 ? 95 : 205; ty = CY; }
      seek(p, tx, ty, .8, 1.5);
    }
  }
  function aiKeeper(p) {
    const f = fwd(p.team), oy = ownY(p.team);
    if (Q.holder === p) {
      p.holdT += DT;
      if (p.passCd <= 0 && p.holdT > .6 + Math.random() * .4) {
        const m = passTarget(p, 300);
        if (m) release(p, m.x, m.y, 240); else release(p, p.x + rnd(60), p.y + f * 150, 220);
        return;
      }
      seek(p, p.x, oy + f * 40, .5, .5); return;
    }
    let tx = Math.max(95, Math.min(205, Q.x)), ty = oy + f * 22;
    const near = Math.abs(Q.y - oy) < 110;
    if (!Q.holder && near && dist(p, Q) < 75) { tx = Q.x; ty = Q.y; }
    else if (near) { ty = oy + f * 30; }
    seek(p, tx, ty, 1, .4);
  }
  function aiSeeker(p) {
    if (SN.visible && !SN.caught) { seek(p, SN.x + SN.vx * .2, SN.y + SN.vy * .2, 1, 0); return; }
    p.patT -= DT;
    if (p.patT <= 0 || !p.pat) { p.patT = 1.5 + Math.random() * 2; p.pat = { x: CX + rnd(110), y: CY + rnd(200) }; }
    seek(p, p.pat.x, p.pat.y, .6, 1);
  }

  // ── 효과 ──
  function burst(x, y, col, n, sp) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = Math.random() * sp;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .5, max: .5, col, s: 2 + Math.random() * 2.5 });
    }
  }
  function trail(x, y, col, s, life) { parts.push({ x: x + rnd(1.5), y: y + rnd(1.5), vx: rnd(12), vy: rnd(12), life, max: life, col, s }); }
  function addPop(x, y, t, col) { pops.push({ x, y, t, col, life: .9 }); }
  function setBanner(t, col, dur) { banner = { t, col, life: dur, max: dur }; }
  QD.setBanner = setBanner;

  function dropQ(p) {
    Q.holder = null; Q.vx = p.vx * .5 + rnd(90); Q.vy = p.vy * .5 + rnd(90);
    Q.last = p; Q.throwT = .3; Q.shotTeam = -1; p.catchCd = .8; p.aimHoop = null;
  }

  // [수정 1] 전투불능 진입
  function knockOut(p) {
    if (p.down) return;
    p.down = true;
    p.downT = Number(cfg.tuning.ko.recoverSec) || 20;
    p.st = 0; p.ctrl = 0; p.des.x = p.des.y = 0;
    p.vx *= .2; p.vy *= .2;
    if (Q.holder === p) dropQ(p);
    // [수정 2] 전투불능일 때만 진동
    shake = Math.max(shake, Number(cfg.tuning.shake.ko) || 9);
    addPop(p.x, p.y - 18, '전투불능!', '#ff7a6a');
    burst(p.x, p.y, '255,120,90', 22, 200);
    if (hooks.onKO) hooks.onKO(p);
  }
  QD.knockOut = knockOut;

  // ── 물리 ──
  function hitPlayer(p, b) {
    if (p.down) return;
    const bs = Math.hypot(b.vx, b.vy) || 1;
    const ex = p.x - b.x, ey = p.y - b.y, ed = Math.hypot(ex, ey) || 1;
    let nx = b.vx / bs * .6 + ex / ed * .4, ny = b.vy / bs * .6 + ey / ed * .4;
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const imp = (170 + bs * .9) * Math.pow(85 / p.m, 1.4);
    p.vx = nx * imp + p.vx * .2; p.vy = ny * imp + p.vy * .2;
    clampPlayerSpeed(p);   // [수정 7] 블러저 넉백도 선수 최고 속도(스니치×1.5) 이하로 제한
    p.ctrl = Math.max(0, p.ctrl - (1.05 - p.stab / 200));
    p.spin = Math.random() < .5 ? 14 : -14; p.immune = .5; p.hitT = .5;
    b.vx = -nx * bs * .35 + rnd(40); b.vy = -ny * bs * .35 + rnd(40);
    b.struckT = 0; b.tgt = null; b.rt = .6;
    b.x = p.x - nx * (p.r + BR + 1); b.y = p.y - ny * (p.r + BR + 1);
    if (Q.holder === p) dropQ(p);
    // 스태미나 감소 → 0이면 전투불능
    p.st -= Number(cfg.tuning.stamina.drainHit) || 34;
    if (p.st <= 0) { knockOut(p); }
    burst(p.x, p.y, '255,90,58', 24, 250);
    rings.push({ x: p.x, y: p.y, r: 5, life: .4, max: .4, col: '255,110,80' });
    if (!p.down) addPop(p.x, p.y - 16, '쾅!', '#ff6a4a');
  }
  QD.hitPlayer = hitPlayer;
  // 검증용 훅 (게임 로직에는 영향 없음)
  QD.debug = {
    shoot: (p, gx, gy) => shoot(p, gx, gy),
    beaterStrike: (p, b) => beaterStrike(p, b),
    release: (p, x, y, s) => release(p, x, y, s),
    setShake: v => { shake = v; },
    stats: p => ({ skill: p.skill, maxSpd: p.maxSpd, acc: p.acc, st: p.st, staMax: p.staMax, down: p.down }),
  };
  QD.limits = { snitchMaxSpeed: SNITCH_MAX_SPEED, playerMaxSpeed: PLAYER_SPEED_CAP };

  function stepPlayers() {
    const st = cfg.tuning.stamina, ko = cfg.tuning.ko;
    for (const p of ALL) {
      p.swingCd -= DT; p.swingT -= DT; p.immune -= DT; p.hitT -= DT; p.passCd -= DT; p.catchCd -= DT;

      if (p.down) {
        // [수정 1] 20초 동안 점진 회복. 100% 도달 전에는 이동 불가
        p.downT -= DT;
        const k = Math.max(0, Math.min(1, 1 - p.downT / (Number(ko.recoverSec) || 20)));
        p.st = p.staMax * k;
        p.ctrl = 0;
        p.des.x = 0; p.des.y = 0;
        p.vx *= (1 - DT * 4); p.vy *= (1 - DT * 4);
        if (p.downT <= 0) {
          p.down = false; p.downT = 0; p.st = p.staMax; p.ctrl = 1; p.immune = .6;
          addPop(p.x, p.y - 18, '복귀!', '#9dffc8');
        }
      } else {
        p.ctrl = Math.min(1, p.ctrl + DT * (.25 + p.stab / 100 * .9));
        const spdN = Math.hypot(p.vx, p.vy) / (p.maxSpd || 1);
        if (spdN > .9) p.st -= (Number(st.drainPerSec) || 0) * DT * spdN;
        else if (spdN < .45) p.st = Math.min(p.staMax, p.st + (Number(st.regenPerSec) || 0) * DT);
        if (p.st <= 0) { p.st = 0; knockOut(p); }
      }

      if (!ended && !goal) think(p); else { p.des.x *= .97; p.des.y *= .97; }

      const sp = Math.hypot(p.vx, p.vy);
      let mx = p.acc * (.12 + .88 * p.ctrl) * DT;
      if (p.down) mx = 0;
      if (sp > p.maxSpd * 1.05) {
        const k = Math.max(0, 1 - DT * (.7 + p.stab / 100 * 2.4)), ns = p.maxSpd + (sp - p.maxSpd) * k;
        p.vx *= ns / sp; p.vy *= ns / sp; mx *= .25;
      }
      let dvx = p.des.x - p.vx, dvy = p.des.y - p.vy;
      const dl = Math.hypot(dvx, dvy);
      if (dl > mx && dl > 0) { dvx *= mx / dl; dvy *= mx / dl; }
      p.vx += dvx; p.vy += dvy;
      p.x += p.vx * DT; p.y += p.vy * DT;
      wallBounce(p, p.r, .6);
      clampPlayerSpeed(p);   // [수정 7] 이동·가속·벽 반사 후에도 속도 상한 유지
      const s2 = Math.hypot(p.vx, p.vy);
      if (s2 > 10) {
        let df = Math.atan2(p.vy, p.vx) - p.heading;
        df = Math.atan2(Math.sin(df), Math.cos(df));
        p.heading += df * Math.min(1, DT * 8);
      }
      p.heading += p.spin * DT; p.spin *= 1 - DT * 3;
    }

    for (let i = 0; i < ALL.length; i++) for (let j = i + 1; j < ALL.length; j++) {
      const a = ALL[i], b = ALL[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= a.r + b.r || d < .01) continue;
      const nx = dx / d, ny = dy / d, ov = a.r + b.r - d, ta = a.m + b.m;
      a.x -= nx * ov * b.m / ta; a.y -= ny * ov * b.m / ta;
      b.x += nx * ov * a.m / ta; b.y += ny * ov * a.m / ta;
      const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rv <= 0) continue;
      const J = 1.8 * rv / (1 / a.m + 1 / b.m);
      a.vx -= J / a.m * nx; a.vy -= J / a.m * ny;
      b.vx += J / b.m * nx; b.vy += J / b.m * ny;
      const key = a.uid * 100 + b.uid, last = bumpMap.get(key) || -9;
      if (rv > 35 && gtime - last > .5) {
        bumpMap.set(key, gtime);
        const boost = 120 + rv * .9, sa = Math.pow(b.m / a.m, 1.2), sb = Math.pow(a.m / b.m, 1.2);
        a.vx -= nx * boost * sa; a.vy -= ny * boost * sa;
        b.vx += nx * boost * sb; b.vy += ny * boost * sb;
        a.ctrl = Math.max(0, a.ctrl - Math.min(.9, .35 * sa * (1.2 - a.stab / 100)));
        b.ctrl = Math.max(0, b.ctrl - Math.min(.9, .35 * sb * (1.2 - b.stab / 100)));
        a.spin = rnd(10) * sa; b.spin = rnd(10) * sb;
        burst((a.x + b.x) / 2, (a.y + b.y) / 2, '255,200,120', 10, 160);
        if (hooks.onBump) hooks.onBump(a, b);
        // [수정 2] 충돌로는 진동하지 않음
        const cd = Number(cfg.tuning.stamina.drainCollide) || 6;
        a.st -= cd * sa; b.st -= cd * sb;
        if (a.st <= 0) knockOut(a);
        if (b.st <= 0) knockOut(b);
        if (a.team !== b.team) {
          // [수정 5] 볼 탈취 판정 보정 2배
          const pa = Math.max(0, b.m / ta * 1.1 - a.skill * .3 * SS());
          const pb = Math.max(0, a.m / ta * 1.1 - b.skill * .3 * SS());
          if (Q.holder === a && Math.random() < pa) dropQ(a);
          else if (Q.holder === b && Math.random() < pb) dropQ(b);
        }
      }
      // [수정 7] 충돌 반발(탄성 임펄스 + 추가 bump boost) 뒤에도 두 선수 모두 속도 상한 이하로
      clampPlayerSpeed(a); clampPlayerSpeed(b);
    }
  }
  const bumpMap = new Map();

  function stepBludgers() {
    for (const b of BL) {
      if (b.struckT > 0) {
        b.struckT -= DT;
        const s = Math.hypot(b.vx, b.vy);
        if (s > 200) { b.vx *= 1 - DT * .4; b.vy *= 1 - DT * .4; }
      } else {
        b.rt -= DT;
        if (b.rt <= 0 || !b.tgt) {
          b.rt = 1.2 + Math.random() * 1.6;
          b.tgt = ALL[Math.random() * ALL.length | 0];
          if (b.tgt.role === 'B' && Math.random() < .6) b.tgt = ALL[Math.random() * ALL.length | 0];
        }
        const t = b.tgt, dx = t.x - b.x, dy = t.y - b.y, d = Math.hypot(dx, dy) || 1;
        b.vx += dx / d * 260 * DT + rnd(80) * DT;
        b.vy += dy / d * 260 * DT + rnd(80) * DT;
        const s = Math.hypot(b.vx, b.vy);
        if (s > 175) { b.vx *= 175 / s; b.vy *= 175 / s; }
      }
      b.x += b.vx * DT; b.y += b.vy * DT;
      if (wallBounce(b, BR, .95)) b.struckT = Math.min(b.struckT, .1);
      for (const p of ALL) {
        const d = dist(p, b);
        if (d >= p.r + BR) continue;
        if (b.struckT > 0 && b.struckTeam === p.team) continue;
        if (p.role === 'B' && p.ctrl > .35 && !p.down) {
          if (p.swingCd <= 0) beaterStrike(p, b);
          else {
            const nx = (b.x - p.x) / (d || 1), ny = (b.y - p.y) / (d || 1);
            b.x = p.x + nx * (p.r + BR + 1); b.y = p.y + ny * (p.r + BR + 1);
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
          }
          continue;
        }
        if (p.immune > 0) continue;
        hitPlayer(p, b); break;
      }
      const struck = b.struckT > 0;
      trail(b.x, b.y, struck ? '95,70,70' : '48,40,46', struck ? 3.8 : 2.8, struck ? .38 : .30);
    }
  }

  // [수정 3] 골 시퀀스
  function startGoalSequence(team, points) {
    const g = cfg.tuning.goal;
    score[team] += points;   // 점수는 시퀀스가 소유 (실경로·디버그 경로 일관)
    goal = { t: 0, team, points, reset: false, faderOn: false, faderOff: false };
    setBanner(`골! ${HOUSE[team].name} +${points}`, team === 0 ? '#9dffc8' : HOUSE[1].light, 1.3);
    // [수정 2] 골일 때만 진동
    shake = Math.max(shake, Number(cfg.tuning.shake.goal) || 6);
    burst(Q.x, Q.y, '255,220,90', 30, 260);
    rings.push({ x: Q.x, y: Q.y, r: 6, life: .6, max: .6, col: '255,220,90' });
    if (hooks.onGoal) hooks.onGoal(team, points);
  }
  QD.forceGoal = function (team, opts) {
    startGoalSequence(team == null ? 0 : team, (opts && opts.points) != null ? opts.points : (cfg.tuning.goal.points || 10));
  };
  function updateGoal() {
    const g = cfg.tuning.goal;
    goal.t += DT;
    if (!goal.faderOn && goal.t >= g.pauseSec) { goal.faderOn = true; if (hooks.fader) hooks.fader(true); }
    if (!goal.reset && goal.t >= g.pauseSec + g.blackSec) { resetPositions(); goal.reset = true; }
    if (!goal.faderOff && goal.t >= g.pauseSec + g.blackSec + g.holdSec) { goal.faderOff = true; if (hooks.fader) hooks.fader(false); }
    if (goal.t >= g.pauseSec + g.blackSec + g.holdSec + (g.resumeSec || .5)) { goal = null; if (hooks.onResume) hooks.onResume(); }
  }
  QD.isGoalPaused = () => !!goal;

  function stepQuaffle() {
    Q.throwT -= DT;
    const h = Q.holder;
    if (h) {
      Q.x = h.x + Math.cos(h.heading) * (h.r + 2);
      Q.y = h.y + Math.sin(h.heading) * (h.r + 2);
      Q.vx = h.vx; Q.vy = h.vy;
    } else {
      const py = Q.y;
      Q.vx *= 1 - DT * .5; Q.vy *= 1 - DT * .5;
      Q.x += Q.vx * DT; Q.y += Q.vy * DT;
      wallBounce(Q, QR, .6);
      for (let k = 0; k < 2 && !ended && !goal; k++) {
        const hy = HOOP_Y[k];
        if ((py - hy) * (Q.y - hy) <= 0 && py !== Q.y && HOOP_X.some(x => Math.abs(Q.x - x) < HOOP_R)) {
          const t = k === 0 ? 0 : 1;
          startGoalSequence(t, cfg.tuning.goal.points || 10);
          return;
        }
      }
      for (const p of ALL) {
        if (goal) break;
        if (p.role !== 'C' && p.role !== 'K') continue;
        if (p.down || p.catchCd > 0 || p.ctrl < .4) continue;
        if ((Q.last === p && Q.throwT > 0) || dist(p, Q) > p.r + QR + 3) continue;
        if (Q.shotTeam === p.team) continue;
        if (Q.shotTeam >= 0) {
          // [수정 5] 캐치 확률 보정 2배
          const c0 = p.role === 'K' ? .35 + p.skill * .5 * SS() : .3 + p.skill * .25 * SS();
          const c = Math.max(0, Math.min(.92, c0));
          if (Math.random() > c) { p.catchCd = .5; continue; }
          if (p.role === 'K') addPop(p.x, p.y - 14, '선방!', '#9dffc8');
        } else if (Q.last && Q.last.team !== p.team && Math.hypot(Q.vx, Q.vy) > 150) {
          const c = Math.max(0, Math.min(.9, .5 + p.skill * .3 * SS() * .5));
          if (Math.random() > c) { p.catchCd = .4; continue; }
        }
        Q.holder = p; p.holdT = 0; Q.shotTeam = -1; p.aimHoop = null; break;
      }
    }
    trail(Q.x, Q.y, '255,45,35', 5.2, .52);
    trail(Q.x, Q.y, '255,248,240', 3.8, .18);
  }

  function stepSnitch() {
    if (!SN.visible && !SN.caught) {
      SN.timer -= DT;
      if (SN.timer <= 0) {
        SN.visible = true; SN.x = CX + rnd(90); SN.y = CY + rnd(150);
        setBanner('황금 스니치 출현!', '#ffd84a', 1.6);
      }
    }
    if (!SN.visible || SN.caught) return;
    SN.jinkT -= DT; SN.wa += DT * 40;
    const seekers = [teams[0][6], teams[1][6]];
    if (SN.jinkT <= 0) {
      SN.jinkT = .25 + Math.random() * .6;
      let a = Math.random() * 6.283;
      for (const s of seekers) if (dist(s, SN) < 70) a = Math.atan2(SN.y - s.y, SN.x - s.x) + rnd(1.2);
      const sp = (SNITCH_SPEED_MIN + Math.random() * SNITCH_SPEED_RAND) * Math.max(.5, 1 - Math.max(0, gtime - 60) / 200);
      SN.vx = Math.cos(a) * sp; SN.vy = Math.sin(a) * sp;
    }
    SN.x += SN.vx * DT; SN.y += SN.vy * DT; wallBounce(SN, 4, 1);
    trail(SN.x, SN.y, '255,215,60', 2.6, .5);
    if (ended) return;
    for (const s of seekers) {
      if (s.down) continue;
      // [수정 5] 수색 판정 보정 2배
      if (s.ctrl > .5 && dist(s, SN) < s.r + 6 && Math.random() < DT * (2 + s.skill * 6 * SS() + gtime / 40)) {
        SN.caught = true;
        const pts = cfg.tuning.snitch.points || 25;   // [수정 4] 150 → 25
        score[s.team] += pts;
        burst(SN.x, SN.y, '255,215,60', 40, 280);
        rings.push({ x: SN.x, y: SN.y, r: 6, life: .8, max: .8, col: '255,215,60' });
        addPop(s.x, s.y - 16, '+' + pts, '#ffd84a');
        endMatch(s);
        break;
      }
    }
  }

  function endMatch(s) {
    ended = true;
    setBanner(`${s.short} 스니치 포획!`, '#ffd84a', 2);
    if (hooks.onEnd) hooks.onEnd({
      s, score: score.slice(),
      win: score[0] > score[1] ? 1 : score[0] < score[1] ? -1 : 0,
      time: gtime, house: HOUSE,
    });
  }

  QD.step = function (dt) {
    DT = Math.max(.0001, Math.min(.05, dt || .016));
    if (goal) {
      updateGoal();
      for (const q of parts) { q.x += q.vx * DT; q.y += q.vy * DT; q.vx *= 1 - DT * 3; q.vy *= 1 - DT * 3; q.life -= DT; }
      parts = parts.filter(q => q.life > 0);
      for (const r of rings) { r.life -= DT; r.r += DT * 90; }
      rings = rings.filter(r => r.life > 0);
      shake = Math.max(0, shake - DT * (Number(cfg.tuning.shake.decayPerSec) || 25));
      if (banner) { banner.life -= DT; if (banner.life <= 0) banner = null; }
      return;
    }
    if (!ended) gtime += DT;
    stepPlayers(); stepBludgers(); stepQuaffle(); stepSnitch();
    for (const q of parts) { q.x += q.vx * DT; q.y += q.vy * DT; q.vx *= 1 - DT * 3; q.vy *= 1 - DT * 3; q.life -= DT; }
    parts = parts.filter(q => q.life > 0);
    if (parts.length > 900) parts.splice(0, parts.length - 900);
    for (const r of rings) { r.life -= DT; r.r += DT * 90; }
    rings = rings.filter(r => r.life > 0);
    for (const q of pops) { q.life -= DT; q.y -= DT * 22; }
    pops = pops.filter(q => q.life > 0);
    if (banner) { banner.life -= DT; if (banner.life <= 0) banner = null; }
    shake = Math.max(0, shake - DT * (Number(cfg.tuning.shake.decayPerSec) || 25));
  };

  // ── 렌더 ──
  const rrect = (c, x, y, w, h, r) => {
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  };
  function drawRoleIcon(c, role, x, y, s) {
    c.save(); c.translate(x, y);
    if (role === 'C') {
      c.fillStyle = '#ee3a2b'; c.beginPath(); c.arc(0, 0, s * .8, 0, 7); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = s * .1; c.stroke();
      c.fillStyle = 'rgba(0,0,0,.35)';
      [[-.3, -.05], [.3, -.05], [0, .38]].forEach(a => { c.beginPath(); c.arc(a[0] * s, a[1] * s, s * .14, 0, 7); c.fill(); });
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-s * .3, -s * .42, s * .16, 0, 7); c.fill();
    } else if (role === 'B') {
      c.rotate(-Math.PI / 4); c.lineWidth = s * .09; c.strokeStyle = '#3d220c'; c.fillStyle = '#c4864a';
      rrect(c, -s * .13, s * .1, s * .26, s * .85, s * .1); c.fill(); c.stroke();
      rrect(c, -s * .3, -s * .95, s * .6, s * 1.12, s * .28); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.25)'; rrect(c, -s * .18, -s * .85, s * .12, s * .8, s * .06); c.fill();
    } else if (role === 'K') {
      c.strokeStyle = '#3a2a00'; c.lineWidth = s * .3;
      c.beginPath(); c.arc(0, -s * .28, s * .5, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(0, s * .22); c.lineTo(0, s * .95); c.stroke();
      c.strokeStyle = '#f6cb4c'; c.lineWidth = s * .18;
      c.beginPath(); c.arc(0, -s * .28, s * .5, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(0, s * .22); c.lineTo(0, s * .95); c.stroke();
    } else {
      c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = 'rgba(120,100,40,.7)'; c.lineWidth = s * .05;
      c.beginPath(); c.ellipse(-s * .58, -s * .12, s * .52, s * .2, -.35, 0, 7); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(s * .58, -s * .12, s * .52, s * .2, .35, 0, 7); c.fill(); c.stroke();
      const g = c.createRadialGradient(-s * .12, -s * .12, s * .03, 0, 0, s * .4);
      g.addColorStop(0, '#fff6b0'); g.addColorStop(1, '#e0a800');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * .38, 0, 7); c.fill();
      c.strokeStyle = '#8a6400'; c.lineWidth = s * .07; c.stroke();
    }
    c.restore();
  }
  const ICON = {};
  QD.makeIcons = function (makeCanvas) {
    ['C', 'B', 'K', 'S'].forEach(r => {
      const cv = makeCanvas(); cv.width = cv.height = 64;
      drawRoleIcon(cv.getContext('2d'), r, 32, 32, 26);
      ICON[r] = cv.toDataURL();
    });
    return ICON;
  };
  QD.icons = ICON;

  function fieldPath(c) {
    c.beginPath();
    for (let i = 0; i <= 72; i++) {
      const t = i / 72 * 6.2832, co = Math.cos(t), si = Math.sin(t);
      const x = CX + FA * Math.sign(co) * Math.pow(Math.abs(co), .5);
      const y = CY + FB * Math.sign(si) * Math.pow(Math.abs(si), .5);
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
  }
  function drawHoops(ctx, k, col) {
    const hy = HOOP_Y[k], dir = k === 0 ? -1 : 1;
    for (const x of HOOP_X) {
      ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, hy, HOOP_R, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#f3c74a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(x, hy, HOOP_R, 0, 7); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, hy, HOOP_R + 2.5, 0, 7); ctx.stroke();
      ctx.fillStyle = '#f3c74a'; ctx.beginPath(); ctx.arc(x, hy + dir * (HOOP_R + 3), 1.6, 0, 7); ctx.fill();
    }
  }
  function drawPlayer(ctx, p) {
    const Hh = HOUSE[p.team];
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(2, 4, p.r + 2, p.r * .7, 0, 0, 7); ctx.fill();
    ctx.rotate(p.heading);
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-p.r - 6, 0); ctx.lineTo(p.r + 8, 0); ctx.stroke();
    ctx.fillStyle = '#f2d49a'; ctx.beginPath(); ctx.arc(p.r + 8, 0, 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9a441'; ctx.beginPath();
    ctx.moveTo(-p.r - 3, 0); ctx.lineTo(-p.r - 14, -5.5); ctx.lineTo(-p.r - 11, 0); ctx.lineTo(-p.r - 14, 5.5); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (p.swingT > 0) {
      const k = 1 - p.swingT / .22;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.swingAng - 1.2 + k * 2.4);
      ctx.fillStyle = '#c4864a'; ctx.strokeStyle = '#3d220c'; ctx.lineWidth = 1;
      rrect(ctx, p.r, -2.5, 13, 5, 2.5); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = `rgba(255,255,255,${p.swingT / .22})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 11, p.swingAng - 1.2, p.swingAng - 1.2 + k * 2.4); ctx.stroke();
    }
    ctx.save(); ctx.translate(p.x, p.y);
    if (Q.holder === p) { ctx.fillStyle = 'rgba(255,80,40,.35)'; ctx.beginPath(); ctx.arc(0, 0, p.r + 5, 0, 7); ctx.fill(); }
    const g = ctx.createRadialGradient(-p.r * .35, -p.r * .35, 1, 0, 0, p.r);
    g.addColorStop(0, p.hitT > 0 ? '#ff9a8a' : Hh.light);
    g.addColorStop(1, p.hitT > 0 ? '#a01010' : Hh.c1);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 7); ctx.fill();
    ctx.strokeStyle = p.ctrl < .6 ? '#ff6b5b' : Hh.c2; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = Hh.tx; ctx.font = `900 ${p.r * 1.15}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.idx + 1, 0, .5);
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.beginPath(); ctx.arc(p.r * .85, -p.r * .85, 4.6, 0, 7); ctx.fill();
    drawRoleIcon(ctx, p.role, p.r * .85, -p.r * .85, 3.6);
    // [수정 1] 전투불능: 어두운 오버레이 + 차오르는 회복 링(남은 시간 표시)
    if (p.down) {
      const da = Number(cfg.tuning.ko.darkAlpha) || .62;
      ctx.fillStyle = `rgba(0,0,0,${da})`;
      ctx.beginPath(); ctx.arc(0, 0, p.r + 1, 0, 7); ctx.fill();
      const totalR = Number(cfg.tuning.ko.recoverSec) || 20;
      const rk = Math.max(0, Math.min(1, 1 - p.downT / totalR));
      ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, p.r + 5, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,176,84,.95)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, p.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rk); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = 'rgba(255,214,150,.95)'; ctx.font = '900 8px sans-serif';
      ctx.fillText(Math.max(0, Math.ceil(p.downT)) + 's', 0, p.r + 14);
    }
    ctx.restore();
  }
  function glowBall(ctx, x, y, r, rgb, core, edge) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, `rgba(${rgb},.75)`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 7); ctx.fill();
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 1.3; ctx.stroke();
  }

  QD.draw = function (ctx, SC, OX, OY) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#06100b';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(SC, 0, 0, SC, OX + rnd(shake) * SC, OY + rnd(shake) * SC);
    /* 일러스트 경기장 배경(assets/image/ui/quidditch/quidditch_pitch.webp)이 준비돼 있으면 통짜 이미지를 깐다.
     * 이미지 속 잔디·라인·골대는 이 엔진의 field 좌표계(W×H, 골대 HOOP_X/HOOP_Y)에 맞춰 크롭·보정해 두었다.
     * 이미지가 없거나 로딩 전이면 기존 도형 경기장(줄무늬·라인·골대)으로 fallback. */
    const pitch = (PITCH && PITCH.complete && PITCH.naturalWidth) ? PITCH : null;
    if (pitch) {
      ctx.drawImage(pitch, 0, 0, W, H);
      /* 상대 진영(위)·우리 진영(아래)에 은은한 기숙사 색을 살짝 얹어 소속 구분을 돕는다 */
      ctx.fillStyle = HOUSE[1].c1; ctx.globalAlpha = .06; ctx.fillRect(0, 0, W, CY);
      ctx.fillStyle = HOUSE[0].c1; ctx.fillRect(0, CY, W, CY); ctx.globalAlpha = 1;
    } else {
      ctx.save(); fieldPath(ctx); ctx.clip();
      for (let y = 0; y < H; y += 26) { ctx.fillStyle = ((y / 26 | 0) % 2) ? '#2b6a3b' : '#2f7442'; ctx.fillRect(0, y, W, 26); }
      ctx.fillStyle = HOUSE[1].c1; ctx.globalAlpha = .1; ctx.fillRect(0, 0, W, CY);
      ctx.fillStyle = HOUSE[0].c1; ctx.fillRect(0, CY, W, CY); ctx.globalAlpha = 1;
      ctx.restore();
      fieldPath(ctx); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(CX - FA, CY); ctx.lineTo(CX + FA, CY); ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, CY, 30, 0, 7); ctx.stroke();
      [0, 1].forEach(k => {
        ctx.beginPath(); ctx.ellipse(CX, HOOP_Y[k], 70, 38, 0, k === 0 ? 0 : Math.PI, k === 0 ? Math.PI : Math.PI * 2); ctx.stroke();
      });
      drawHoops(ctx, 0, HOUSE[1].c1); drawHoops(ctx, 1, HOUSE[0].c1);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const q of parts) {
      const a = q.life / q.max;
      ctx.fillStyle = `rgba(${q.col},${a * .85})`;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.s * (.4 + a * .6), 0, 7); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const r of rings) {
      ctx.strokeStyle = `rgba(${r.col},${r.life / r.max})`; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke();
    }
    for (const p of ALL) drawPlayer(ctx, p);
    glowBall(ctx, Q.x, Q.y, QR, '255,60,30', '#ff3b2a', '#7a0d05');
    for (const b of BL) glowBall(ctx, b.x, b.y, BR, b.struckT > 0 ? '230,170,255' : '160,70,255', '#17121f', '#c77dff');
    if (SN.visible || (SN.caught && !SN.gone)) {
      const w = 4 + Math.abs(Math.sin(SN.wa)) * 5;
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.ellipse(SN.x - 5, SN.y - 1, w * .8, 2, -.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(SN.x + 5, SN.y - 1, w * .8, 2, .4, 0, 7); ctx.fill();
      glowBall(ctx, SN.x, SN.y, 3.2, '255,215,60', '#ffd84a', '#8a6400');
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const q of pops) {
      ctx.globalAlpha = Math.min(1, q.life * 2);
      ctx.font = '900 12px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
      ctx.strokeText(q.t, q.x, q.y); ctx.fillStyle = q.col; ctx.fillText(q.t, q.x, q.y);
    }
    ctx.globalAlpha = 1;
    if (banner) {
      const a = Math.min(1, banner.life * 2, (banner.max - banner.life) * 5);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, CY - 22, W, 44);
      ctx.font = '900 22px sans-serif'; ctx.fillStyle = banner.col;
      ctx.fillText(banner.t, CX, CY + 1); ctx.globalAlpha = 1;
    }
  };

  // ── 조회 ──
  QD.state = () => ({ teams, ALL, Q, BL, SN, score, gtime, ended, banner, shake, goal, HOUSE, buff: buffInfo, cfg });
  QD.cards = function () {
    return [0, 1].map(t => teams[t].map(p => ({
      uid: p.uid, team: p.team, idx: p.idx, name: p.name, short: p.short, role: p.role,
      stPct: Math.max(0, Math.min(100, p.st / p.staMax * 100)),
      down: !!p.down, hasBall: Q && Q.holder === p,
      rec: p.down ? Math.max(0, p.downT) : 0,
      ctrl: p.ctrl,
    })));
  };
  QD.fmt = fmt;
  QD.W = () => W; QD.H = () => H;
  /* 일러스트 경기장 배경 등록 (quidditch_mount.js 가 로드한 Image 를 넘긴다). 실패 시 null 로 되돌리면 도형 fallback */
  QD.setPitchImage = function (img) { PITCH = img || null; return PITCH; };
  global.GAME_QD = QD;
})(window);
