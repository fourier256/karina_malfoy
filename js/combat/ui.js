/* ── UI primitives (1080x1920 세로형 + 심볼 룬 렌더러) ── */
(function () {
  const UI = window.UI = {};
  const F = '"Cinzel","Noto Sans KR",serif';
  const FS = '"Noto Sans KR",system-ui,sans-serif';
  UI.FONT = F; UI.FONT_SANS = FS;

  UI.col = {
    bg: 0x0b0d12, panel: 0x1b1f2a, panel2: 0x252b39, edge: 0x5a6478,
    gold: 0xd8b45a, gold2: 0xf0d489, red: 0x8e2b23, red2: 0xc04437,
    blue: 0x2b4d78, blue2: 0x4a86c4, green: 0x3c7a4a,
    attack: 0x8f2e35, skill: 0x2f5f7f, power: 0x6b5520, curse: 0x3a2a4a,
    rare: 0xd8b45a, uncommon: 0x7fb0d8, common: 0xb8c0cc,
    parchment: 0xc6bda9, ink: 0x3a3835,
    symR: 0x38bdf8, symRHi: 0xbfe9ff,
    symT: 0xf97316, symTHi: 0xffd9bf,
    symC: 0xa855f7, symCHi: 0xe9d5ff
  };

  UI.panel = function (scene, x, y, w, h, o) {
    o = o || {};
    const g = scene.add.graphics();
    g.fillStyle(o.fill != null ? o.fill : UI.col.panel, o.alpha != null ? o.alpha : 0.96);
    g.fillRoundedRect(x, y, w, h, o.r != null ? o.r : 12);
    g.lineStyle(o.lw || 2, o.stroke != null ? o.stroke : UI.col.edge, 1);
    g.strokeRoundedRect(x, y, w, h, o.r != null ? o.r : 12);
    if (o.glow) {
      g.lineStyle(2, o.glow, 0.55);
      g.strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, (o.r || 12) + 2);
    }
    return g;
  };

  UI.label = function (scene, x, y, txt, size, color, o) {
    o = o || {};
    const t = scene.add.text(x, y, txt, {
      fontFamily: o.serif ? F : FS,
      fontSize: (size || 22) + 'px',
      color: color || '#e8e6e1',
      fontStyle: o.bold ? 'bold' : 'normal',
      wordWrap: o.wrap ? { width: o.wrap } : undefined,
      align: o.align || 'left',
      lineSpacing: o.ls || 4
    });
    if (o.origin) t.setOrigin(o.origin[0], o.origin[1]);
    if (o.shadow) t.setShadow(0, 2, '#000', 4, true, true);
    if (o.stroke) t.setStroke(o.stroke, o.strokeW || 3);
    return t;
  };

  /* ── 본 게임 버튼 에셋(btn_long / btn_text / btn_dialog / btn_circle) 3-슬라이스 ──
   *  메인 게임 assets/image/ui 버튼을 그대로 복사해 쓴다. 양끝 장식은 원본 비율로 유지하고
   *  가운데만 늘려 폭이 달라도 장식이 찌그러지지 않게 한다. */
  UI.BTN_SRC = {
    long:   { base: 'ui_btn_long',   push: 'ui_btn_long_push',   slice: 104, sh: 128 },
    text:   { base: 'ui_btn_text',   push: 'ui_btn_text_push',   slice: 76,  sh: 128 },
    dialog: { base: 'ui_btn_dialog', push: 'ui_btn_dialog_push', slice: 160, sh: 96 }
  };
  UI._sliceCache = {};
  UI._ensureSlice = function (scene, texKey, part, sliceW) {
    const ck = texKey + '#' + part;
    if (UI._sliceCache[ck] && scene.textures.exists(UI._sliceCache[ck].key)) return UI._sliceCache[ck];
    const srcTex = scene.textures.get(texKey);
    if (!srcTex) return null;
    const img = srcTex.getSourceImage();
    if (!img) return null;
    const W = img.width || img.naturalWidth || 0, H = img.height || img.naturalHeight || 0;
    if (!W || !H) return null;
    const sw = part === 'c' ? Math.max(1, W - sliceW * 2) : Math.min(sliceW, W);
    const sx = part === 'l' ? 0 : part === 'r' ? W - sliceW : sliceW;
    const tk = 'sl_' + texKey + '_' + part;
    if (!scene.textures.exists(tk)) {
      const ct = scene.textures.createCanvas(tk, sw, H);
      if (!ct) return null;
      ct.context.drawImage(img, sx, 0, sw, H, 0, 0, sw, H);
      ct.refresh();
    }
    UI._sliceCache[ck] = { key: tk, w: sw, h: H };
    return UI._sliceCache[ck];
  };

  UI.btn = function (scene, x, y, w, h, label, onClick, o) {
    o = o || {};
    const variant = o.variant || (w >= 300 || w / h >= 3.4 ? 'long' : 'text');
    const meta = UI.BTN_SRC[variant];
    const c = scene.add.container(x, y);
    let imgs = null;
    if (meta && scene.textures.exists(meta.base) && scene.textures.exists(meta.push)) {
      const ps = ['l', 'c', 'r'];
      const b = ps.map(p => UI._ensureSlice(scene, meta.base, p, meta.slice));
      const pu = ps.map(p => UI._ensureSlice(scene, meta.push, p, meta.slice));
      if (b.every(Boolean) && pu.every(Boolean)) {
        const lw = Math.min(w * 0.5, h * meta.slice / meta.sh);
        imgs = ps.map((pt, i) => {
          const im = scene.add.image(0, 0, b[i].key).setOrigin(0, 0);
          im._nKey = b[i].key; im._pKey = pu[i].key;
          if (i === 0) { im.setPosition(0, 0); im.setDisplaySize(lw, h); }
          else if (i === 1) { im.setPosition(lw, 0); im.setDisplaySize(Math.max(1, w - lw * 2), h); }
          else { im.setPosition(w - lw, 0); im.setDisplaySize(lw, h); }
          return im;
        });
        c.add(imgs);
      }
    }
    let g = null;
    if (!imgs) {
      g = scene.add.graphics();
      const drawG = (hover, down) => {
        g.clear();
        g.fillStyle(down ? 0x120f0c : (hover ? 0x3a2a1c : (o.fill || 0x241a12)), 1);
        g.fillRoundedRect(0, 0, w, h, 10);
        g.lineStyle(2.5, hover ? UI.col.gold2 : (o.stroke || UI.col.gold), 1);
        g.strokeRoundedRect(0, 0, w, h, 10);
      };
      drawG(false, false);
      g._drawG = drawG;
      c.add(g);
    }
    const setState = (st) => {
      if (imgs) imgs.forEach(im => im.setTexture(st === 'normal' ? im._nKey : im._pKey));
      else if (g) g._drawG(st !== 'normal', st === 'push');
    };
    const t = UI.label(scene, w / 2, h / 2, label, o.size || (variant === 'dialog' ? 34 : 24), o.color || '#f6d98a', { origin: [0.5, 0.5], bold: true, align: 'center' });
    t.setStroke(o.strokeCol || '#2a1602', 4);
    t.setShadow(0, 2, '#000', 4, true, true);
    /* 폭이 모자라면 글자를 줄여 버튼 밖으로 넘치지 않게 */
    const maxW = w - Math.max(24, h * 0.5);
    if (t.width > maxW && t.width > 0) {
      const cur = parseFloat(t.style.fontSize) || 24;
      t.setFontSize(Math.max(11, Math.floor(cur * maxW / t.width)));
    }
    c.add(t);
    c.setSize(w, h);
    /* 클릭 영역은 버튼 그림과 같은 로컬 (0,0,w,h) — 기존 (w/2,h/2,w,h) 는 중심 오른쪽 아래로 어긋나
     * 버튼 가운데를 눌러도 경계값에 걸려 버튼이 안 눌리는 일이 있었다 */
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    c.on('pointerover', () => { setState('hover'); c.setScale(1.015); });
    c.on('pointerout', () => { setState('normal'); c.setScale(1); });
    c.on('pointerdown', () => { setState('push'); });
    c.on('pointerup', () => { setState('normal'); if (window.CAFX) window.CAFX.sfx('ui_click'); if (onClick) onClick(); });
    c.label = t;
    return c;
  };

  /* 원형 버튼(btn_circle) — (x,y)는 원의 중심 */
  UI.circleBtn = function (scene, cx, cy, size, label, onClick, o) {
    o = o || {};
    const c = scene.add.container(cx - size / 2, cy - size / 2);
    let img = null;
    const keyN = 'ui_btn_circle', keyP = 'ui_btn_circle_push';
    if (scene.textures.exists(keyN)) {
      img = scene.add.image(size / 2, size / 2, keyN).setDisplaySize(size, size);
      c.add(img);
    }
    const t = UI.label(scene, size / 2, size / 2, label, o.size || Math.round(size * 0.42), o.color || '#f6d98a', { origin: [0.5, 0.5], bold: true });
    t.setStroke('#2a1602', 4);
    t.setShadow(0, 2, '#000', 4, true, true);
    c.add(t);
    const st = (on) => { if (img) img.setTexture(on && scene.textures.exists(keyP) ? keyP : keyN); };
    c.setSize(size, size);
    c.setInteractive(new Phaser.Geom.Circle(size / 2, size / 2, size / 2), Phaser.Geom.Circle.Contains);
    c.on('pointerover', () => { st(true); c.setScale(1.04); });
    c.on('pointerout', () => { st(false); c.setScale(1); });
    c.on('pointerdown', () => { st(true); });
    c.on('pointerup', () => { st(false); if (window.CAFX) window.CAFX.sfx('ui_click'); if (onClick) onClick(); });
    return c;
  };

  /* ── 심볼 룬 (TTT = 트라이포스, RRR = 성벽 배열) ── */
  UI.drawRune = function (g, key, cx, cy, size, school) {
    const SC = school || UI.col;
    const COL = { c: SC.c != null ? SC.c : UI.col.symT, hi: SC.hi != null ? SC.hi : UI.col.symTHi };
    const n = { R: 0, T: 0, C: 0 };
    const s = String(key || '');
    for (let i = 0; i < s.length; i++) if (n[s[i]] != null) n[s[i]]++;
    const S = size;
    const lw = Math.max(2, S * 0.042);

    const tri = (x, y, r) => {
      const pts = [];
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
        pts.push(new Phaser.Geom.Point(x + Math.cos(a) * r, y + Math.sin(a) * r));
      }
      g.lineStyle(lw * 2.2, COL.c, 0.32);
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.lineTo(pts[2].x, pts[2].y); g.closePath(); g.strokePath();
      g.fillStyle(COL.c, 0.16);
      g.fillPoints(pts, true);
      g.lineStyle(lw, COL.hi, 0.96);
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); g.lineTo(pts[1].x, pts[1].y); g.lineTo(pts[2].x, pts[2].y); g.closePath(); g.strokePath();
    };

    const box = (x, y, w, h) => {
      g.lineStyle(lw * 2.2, COL.c, 0.32);
      g.strokeRect(x - w / 2, y - h / 2, w, h);
      g.fillStyle(COL.c, 0.14);
      g.fillRect(x - w / 2, y - h / 2, w, h);
      g.lineStyle(lw, COL.hi, 0.96);
      g.strokeRect(x - w / 2, y - h / 2, w, h);
    };

    /* C: 외곽 원 */
    if (n.C > 0) {
      const cr = S * 0.44;
      g.lineStyle(lw * 2.4, COL.c, 0.32);
      g.strokeCircle(cx, cy, cr);
      g.fillStyle(COL.c, 0.10);
      g.fillCircle(cx, cy, cr);
      g.lineStyle(lw, COL.hi, 0.96);
      g.strokeCircle(cx, cy, cr);
    }

    const scale = n.C > 0 ? 0.72 : 1.0;

    /* T: 삼각형 (TTT = 위 1 + 아래 2 트라이포스) */
    if (n.T === 1) {
      tri(cx, cy + S * 0.04, S * 0.36 * scale);
    } else if (n.T === 2) {
      const r = S * 0.26 * scale;
      tri(cx - r * 0.62, cy + S * 0.04, r);
      tri(cx + r * 0.62, cy + S * 0.04, r);
    } else if (n.T >= 3) {
      const r = S * 0.21 * scale;
      tri(cx, cy - r * 0.72, r);
      tri(cx - r * 0.66, cy + r * 0.62, r);
      tri(cx + r * 0.66, cy + r * 0.62, r);
    }

    /* R: 사각형 (RRR = 위 1 + 아래 2 성벽) */
    if (n.T === 0 || n.R > 0) {
      if (n.R === 1) {
        const side = S * 0.56 * scale;
        box(cx, cy, side, side);
      } else if (n.R === 2) {
        const side = S * 0.38 * scale;
        box(cx - side * 0.58, cy, side, side);
        box(cx + side * 0.58, cy, side, side);
      } else if (n.R >= 3) {
        const w = S * 0.34 * scale, h = S * 0.26 * scale;
        box(cx, cy - h * 0.56, w, h);
        box(cx - w * 0.56, cy + h * 0.56, w, h);
        box(cx + w * 0.56, cy + h * 0.56, w, h);
      }
    }
  };

  /* ── 코덱스 스킬 카드 ── */
  UI.codexCard = function (scene, sk, o) {
    o = o || {};
    const w = o.w || 280, h = o.h || 360;
    const c = scene.add.container(0, 0);
    const g = scene.add.graphics();
    const L = -w / 2, T = -h / 2;
    const SC = ENG.schoolOf(sk.sc);
    const col = SC.c;                       /* 카드 상단 띠 = 마법 계열색 */
    const rCol = sk.ra === 'R' ? UI.col.rare : sk.ra === 'U' ? UI.col.uncommon : UI.col.common;

    g.fillStyle(0x000000, 0.45); g.fillRoundedRect(L + 4, T + 6, w, h, 16);
    c.add(g);
    const frameKey = '../assets/image/combat/ui/card_frame.webp';
    if (scene.textures.exists(frameKey)) {
      c.add(scene.add.image(0, 0, frameKey).setDisplaySize(w, h));
    } else {
      g.fillStyle(0x161224, 1); g.fillRoundedRect(L, T, w, h, 16);
      g.lineStyle(3, rCol, 0.95); g.strokeRoundedRect(L, T, w, h, 16);
    }
    const g2 = scene.add.graphics();
    g2.fillStyle(col, 0.88); g2.fillRoundedRect(L + 10, T + 10, w - 20, 46, 10);
    g2.lineStyle(2, rCol, 0.95); g2.strokeRoundedRect(L + 5, T + 5, w - 10, h - 10, 12);
    c.add(g2);

    const nm = sk.n + (sk.up ? '+' : '');
    c.add(UI.label(scene, 0, T + 31, nm, o.ns || 24, sk.up ? '#a8f0a8' : '#fff6e0', { origin: [0.5, 0.5], bold: true, shadow: true }));

    const rg = scene.add.graphics();
    rg.fillStyle(0x06110b, 0.92); rg.fillRoundedRect(-58, T + 68, 116, 116, 14);
    rg.lineStyle(1.5, 0x8a6a2c, 0.8); rg.strokeRoundedRect(-58, T + 68, 116, 116, 14);
    UI.drawRune(rg, sk.s, 0, T + 126, 94, SC);
    c.add(rg);

    c.add(UI.label(scene, 0, T + 196, '[' + sk.s + ']  ' + (sk.ty === 'A' ? '공격' : sk.ty === 'P' ? '파워' : '스킬') + ' · ' + SC.n, 16,
      SC.css || '#ffd98a', { origin: [0.5, 0], bold: true }));
    c.add(UI.label(scene, 0, T + 228, ENG.skillDesc(sk), o.ds || 18, '#e8e2f8', { origin: [0.5, 0], wrap: w - 28, align: 'center', ls: 5 }));
    return c;
  };

  UI.hpBar = function (scene, x, y, w, hp, max, o) {
    o = o || {};
    const c = scene.add.container(x, y);
    const g = scene.add.graphics();
    const h = o.h || 22;
    g.fillStyle(0x0a0a0f, 1); g.fillRoundedRect(0, 0, w, h, h / 2);
    const f = Math.max(0, Math.min(1, hp / Math.max(1, max)));
    g.fillStyle(o.col || 0xb03a34, 1);
    g.fillRoundedRect(2, 2, Math.max(0, (w - 4) * f), h - 4, (h - 4) / 2);
    g.lineStyle(1.5, 0x000000, 0.85); g.strokeRoundedRect(0, 0, w, h, h / 2);
    c.add(g);
    const t = UI.label(scene, w / 2, h / 2, hp + ' / ' + max, o.ts || 15, '#fff', { origin: [0.5, 0.5], bold: true });
    t.setStroke('#000', 3);
    c.add(t);
    return c;
  };

  UI.intent = function (scene, x, y, kind, val, times) {
    const c = scene.add.container(x, y);
    const g = scene.add.graphics();
    const red = 0xc4433a, blue = 0x4a86c4, gold = 0xd8b45a, purple = 0x8e6bb5;
    g.fillStyle(0x0c0f15, 0.92); g.fillCircle(0, 0, 24);
    if (kind && kind.indexOf('ATTACK') === 0) {
      g.lineStyle(2.5, red, 1); g.strokeCircle(0, 0, 24);
      g.fillStyle(red, 1);
      g.beginPath(); g.moveTo(-10, 10); g.lineTo(9, -11); g.lineTo(13, -7); g.lineTo(-6, 13); g.closePath(); g.fillPath();
      if (kind !== 'ATTACK') { g.fillStyle(gold, 1); g.fillCircle(14, -14, 5); }
    } else if (kind === 'DEFEND' || kind === 'DEFEND_BUFF' || kind === 'ATTACK_DEFEND') {
      g.lineStyle(2.5, blue, 1); g.strokeCircle(0, 0, 24);
      g.fillStyle(blue, 1);
      g.beginPath(); g.moveTo(0, -13); g.lineTo(11, -7); g.lineTo(11, 4); g.lineTo(0, 13); g.lineTo(-11, 4); g.lineTo(-11, -7); g.closePath(); g.fillPath();
    } else if (kind === 'BUFF') {
      g.lineStyle(2.5, gold, 1); g.strokeCircle(0, 0, 24);
      g.fillStyle(gold, 1);
      g.beginPath(); g.moveTo(0, -13); g.lineTo(11, 1); g.lineTo(4, 1); g.lineTo(4, 13); g.lineTo(-4, 13); g.lineTo(-4, 1); g.lineTo(-11, 1); g.closePath(); g.fillPath();
    } else if (kind === 'DEBUFF' || kind === 'ATTACK_DEBUFF') {
      g.lineStyle(2.5, purple, 1); g.strokeCircle(0, 0, 24);
      g.fillStyle(purple, 1);
      g.beginPath(); g.moveTo(0, 13); g.lineTo(11, -1); g.lineTo(4, -1); g.lineTo(4, -13); g.lineTo(-4, -13); g.lineTo(-4, -1); g.lineTo(-11, -1); g.closePath(); g.fillPath();
    } else {
      g.lineStyle(2.5, 0x8b94a5, 1); g.strokeCircle(0, 0, 24);
      c.add(UI.label(scene, 0, 0, kind === 'SLEEP' ? 'Z' : '?', 20, '#aab4c4', { origin: [0.5, 0.5], bold: true }));
    }
    c.addAt(g, 0);
    if (val != null) {
      const txt = (times && times > 1) ? (val + 'x' + times) : String(val);
      const t = UI.label(scene, 0, 28, txt, 20, '#ffb3a7', { origin: [0.5, 0], bold: true });
      t.setStroke('#000', 4);
      c.add(t);
    }
    return c;
  };

  /* ── 툴팁 ── */
  UI._tip = null;
  UI.tip = function (scene, x, y, title, body) {
    UI.hideTip();
    const w = 400;
    const c = scene.add.container(x, y).setDepth(9999);
    const t1 = UI.label(scene, 14, 12, title || '', 20, '#f0d489', { bold: true, wrap: w - 28 });
    const t2 = UI.label(scene, 14, 12 + t1.height + 6, body || '', 16, '#dfe4ee', { wrap: w - 28, ls: 4 });
    const h = 12 + t1.height + 6 + t2.height + 14;
    const g = UI.panel(scene, 0, 0, w, h, { fill: 0x10131b, alpha: 0.98, r: 10, glow: UI.col.gold });
    c.add([g, t1, t2]);
    if (c.x + w > GW - 12) c.x = GW - w - 12;
    if (c.x < 12) c.x = 12;
    if (c.y + h > GH - 12) c.y = GH - h - 12;
    if (c.y < 12) c.y = 12;
    UI._tip = c;
    return c;
  };
  UI.hideTip = function () { if (UI._tip) { UI._tip.destroy(true); UI._tip = null; } };

  /* ── 1행: 상단 HUD ── */
  UI.topBar = function (scene) {
    const c = scene.add.container(0, 0).setDepth(460);
    const g = scene.add.graphics();
    g.fillStyle(0x08130d, 0.98); g.fillRect(0, 0, GW, 130);
    g.lineStyle(2, 0x9a7a3c, 0.95); g.lineBetween(0, 130, GW, 130);
    g.lineStyle(1, 0x3a2d14, 0.9); g.lineBetween(0, 134, GW, 134);
    c.add(g);

    const P = RUN;
    if (!P) return c;

    c.add(UI.label(scene, 22, 12, '카리나 말포이', 19, '#e8d7b0', { bold: true }));
    c.add(UI.hpBar(scene, 22, 38, 210, P.hp, P.maxhp, { h: 22, ts: 14 }));

    c.add(UI.label(scene, 256, 12, '골드', 15, '#8f9bb0'));
    c.add(UI.label(scene, 256, 34, String(P.gold), 24, '#f0d489', { bold: true }));

    /* 층 표시는 지역 런(7×15 갈림길) 전용 — 투기장·결투 클럽 토너먼트는 층 개념이 없어 숨긴다 */
    const qmode = (window.COMBAT_PARAMS && window.COMBAT_PARAMS.mode) || '';
    if (qmode !== 'arena' && qmode !== 'duel_tourney') {
      c.add(UI.label(scene, 350, 12, '층', 15, '#8f9bb0'));
      const fl = Math.min(15, Math.max(1, Number(P.floor) || 1));
      c.add(UI.label(scene, 350, 34, fl + '/15', 24, '#e8e6e1', { bold: true }));
    }

    /* (제거) 우상단 코덱스 버튼 — 사용자 요청으로 제거 */
    c.add(UI.relicBar(scene, P.relics, 78));
    return c;
  };

  /* 보상·보물상자 유물 후보 자격: 아이콘 텍스처가 이미 있거나, 로드 가능한 경로(로드 예약)가 있으면 키를 돌려준다 */
  UI.relicIconKey = function (scene, rid) {
    const RI = window.RELICICON;
    if (!RI) return null;
    const k = RI.tex(scene, rid);
    if (k) return k;
    const u = RI.url(rid);
    if (u) { RI.ensure(scene, rid); return u; }
    return null;
  };

  /* ── 유물 아이콘 (모든 화면 공용) ──────────────────────────────────
   * 모험모드에서도 본편 인벤토리 유물 아이콘(relicimg.js → ../assets/image/items/*.webp)이
   * 그대로 보이도록 아이콘 그리기를 이 헬퍼 하나로 모은다.
   *  · 텍스처가 이미 로드돼 있으면 size×size 안에 비율 유지로 맞춰 그린다.
   *  · 아직 없으면 텍스처 로드를 예약하고, 로드가 끝나면 이 슬롯만 다시 그린다(앞글자 폴백→아이콘 교체).
   *  · 아이콘 경로 자체가 없는 유물만 앞글자 플레이스홀더로 남는다. */
  UI.relicIcon = function (scene, x, y, size, rid, opts) {
    opts = opts || {};
    const RI = window.RELICICON;
    const c = scene.add.container(x, y);
    c.__rid = rid; c.__size = size;
    const draw = function () {
      c.removeAll(true);
      const key = RI ? RI.tex(scene, rid) : null;
      if (key) {
        const im = scene.add.image(0, 0, key);
        const mw = Math.max(1, im.width || size), mh = Math.max(1, im.height || size);
        im.setScale(Math.min(size / mw, size / mh));
        if (opts.alpha != null) im.setAlpha(opts.alpha);
        c.add(im);
        c.__placeholder = false;
      } else {
        if (RI && RI.ensure) RI.ensure(scene, rid);
        const r = ENG.relicInfo(rid);
        const txt = String((r && r.n) || rid || '?').slice(0, 1);
        const lb = UI.label(scene, 0, 0, txt, Math.round(size * 0.5), opts.color || '#f0d489', { origin: [0.5, 0.5], bold: true });
        c.add(lb);
        c.__placeholder = true;
      }
    };
    draw();
    if (RI) {
      const key = RI.url(rid);
      if (!scene.__relicSlots) scene.__relicSlots = [];
      const slot = { key: key, redraw: draw, container: c };
      scene.__relicSlots.push(slot);
      c.once('destroy', function () {
        const arr = scene.__relicSlots;
        if (!arr) return;
        const i = arr.indexOf(slot);
        if (i >= 0) arr.splice(i, 1);
      });
    }
    return c;
  };

  UI.relicBar = function (scene, relics, y) {
    const c = scene.add.container(0, 0);
    c.add(UI.label(scene, 18, y + 16, '유물', 15, '#8f9bb0', { bold: true }));
    const list = (relics || []).filter(rid => !!ENG.relicInfo(rid));
    const n = list.length;
    const X0 = 66, XMAX = GW - 54, FULL = 46, SPAN = XMAX - X0;
    /* 20개 이하: 기존 그대로(46간격 · 42칸 · 34아이콘).
       21개 이상: 최소 36간격(칸 32 · 아이콘 26)까지 좁혀 담고, 그래도 넘치면 마지막에 '+N' 배지를 두고
       나머지 이름은 배지를 누르면 툴팁으로 보여 준다.
       (여기서 맞추는 box·iconSz 는 항상 42칸 안에 34아이콘이 들어가는 비율 34/42 를 따른다) */
    let step = FULL, box = 42, iconSz = 34, items = list, hidden = [];
    if (n > 20) {
      step = Math.max(36, Math.min(FULL, Math.floor(SPAN / (n - 1))));
      const fit = Math.floor(SPAN / step) + 1;
      if (fit < n) { items = list.slice(0, fit - 1); hidden = list.slice(fit - 1); }
      box = Math.min(42, step - 4);
      iconSz = Math.round(box * 34 / 42);
    }
    items.forEach((rid, i) => {
      const r = ENG.relicInfo(rid);
      const x = X0 + i * step;
      const g = scene.add.graphics();
      g.fillStyle(0x0a1610, 1); g.fillRoundedRect(x, y + (42 - box) / 2, box, box, Math.min(8, box / 4));
      g.lineStyle(1.5, 0x7b6a48, 1); g.strokeRoundedRect(x, y + (42 - box) / 2, box, box, Math.min(8, box / 4));
      c.add(g);
      c.add(UI.relicIcon(scene, x + box / 2, y + 21, iconSz, rid));
      const hit = scene.add.zone(x + box / 2, y + 21, box, box).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => UI.tip(scene, Math.min(x, GW - 412), y + 50, r.n, r.desc));
      c.add(hit);
    });
    if (hidden.length) {
      const hx = X0 + items.length * step + 2;
      c.add(UI.label(scene, hx, y + 21, '+' + hidden.length, 16, '#f0d489', { origin: [0, 0.5], bold: true }));
      const hz = scene.add.zone(hx + 18, y + 21, 44, 42).setInteractive({ useHandCursor: true });
      hz.on('pointerdown', () => UI.tip(scene, Math.min(hx, GW - 412), y + 50, '유물 더보기 (+' + hidden.length + ')',
        hidden.map(id => ENG.relicInfo(id).n).join(', ')));
      c.add(hz);
    }
    return c;
  };

  /* ── 2행: 코덱스 횡배열 ── */
  UI.codexBar = function (scene, y) {
    const c = scene.add.container(0, 0).setDepth(450);
    const g = scene.add.graphics();
    g.fillStyle(0x0a1710, 0.97); g.fillRect(0, y, GW, 106);
    g.lineStyle(1.5, 0x7a5c2a, 0.9); g.lineBetween(0, y + 106, GW, y + 106);
    c.add(g);

    if (!RUN || !RUN.codex) return c;
    const keys = Object.keys(RUN.codex);
    const itemW = Math.min(146, Math.floor((GW - 28) / Math.max(1, keys.length)) - 8);

    keys.forEach((sym, i) => {
      const sk = RUN.codex[sym];
      const bx = 14 + i * (itemW + 8), by = y + 9, bh = 88;
      const cg = scene.add.graphics();
      const SC = ENG.schoolOf(sk.sc);
      cg.fillStyle(0x0b1a12, 1); cg.fillRoundedRect(bx, by, itemW, bh, 10);
      cg.fillStyle(SC.c, 0.14); cg.fillRoundedRect(bx, by, itemW, bh, 10);
      cg.lineStyle(1.5, sk.up ? 0x66d98a : 0x8a6a2c, 1); cg.strokeRoundedRect(bx, by, itemW, bh, 10);
      cg.lineStyle(1, SC.c, 0.55); cg.strokeRoundedRect(bx + 3, by + 3, itemW - 6, bh - 6, 8);
      UI.drawRune(cg, sym, bx + itemW / 2, by + 30, 44, SC);
      c.add(cg);
      c.add(UI.label(scene, bx + itemW / 2, by + 62, sk.n + (sk.up ? '+' : ''), 14, sk.up ? '#a8f0a8' : '#f2ece0', { origin: [0.5, 0.5], bold: true }));
      c.add(UI.label(scene, bx + itemW / 2, by + 79, sym, 11, '#9fb0c8', { origin: [0.5, 0.5] }));
      const z = scene.add.zone(bx + itemW / 2, by + bh / 2, itemW, bh).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => UI.tip(scene, bx, by + bh + 8, sk.n + (sk.up ? '+' : '') + ' [' + sym + ']', ENG.skillDesc(sk)));
      c.add(z);
    });
    return c;
  };
})();
