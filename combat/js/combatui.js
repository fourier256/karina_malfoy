/* ════════ 전투 화면 (1080x1920 세로 5행 레이아웃) ════════
   1행 (y   0~130) : 상단 HUD + 유물 횡배열
   2행 (y 136~242) : 코덱스 횡배열
   3행 (y 250~786) : 아이언클래드 vs 적 대치 화면
   4행 (y 800~1564): 남은카드더미(10%) | 4x4 2048 보드(80%) | 사용한카드더미(10%)
   5행 (y 1580~1920): 손패 + 턴 종료 버튼
*/
const ENEMY_ART = {
  CULTIST: { img: 'assets/image/enemies/normal/Cultist-pretty.png' },
  JAWWORM: { img: 'assets/image/enemies/normal/Jaw-worm-pretty.png' },
  ACIDSLIME_S: { img: 'assets/image/enemies/normal/Acid-slime-s-pretty.png' },
  ACIDSLIME_M: { img: 'assets/image/enemies/normal/Acid-slime-m-pretty.png' },
  ACIDSLIME_L: { img: 'assets/image/enemies/normal/Acid-slime-l-pretty.png' },
  SPIKESLIME_S: { img: 'assets/image/enemies/normal/Spike-slime-l-pretty.png' },
  SPIKESLIME_M: { img: 'assets/image/enemies/normal/Spike-slime-l-pretty.png' },
  SPIKESLIME_L: { img: 'assets/image/enemies/normal/Spike-slime-l-pretty.png' },
  FUZZYLOUSENORMAL: { img: 'assets/image/enemies/normal/Louse-red-pretty.png' },
  FUZZYLOUSEDEFENSIVE: { img: 'assets/image/enemies/normal/Louse-green-pretty.png' },
  GREMLINFAT: { img: 'assets/image/enemies/normal/Fat-gremlin-pretty.png' },
  GREMLINWARRIOR: { img: 'assets/image/enemies/normal/Mad-gremlin-pretty.png' },
  GREMLINTHIEF: { img: 'assets/image/enemies/normal/Sneaky-gremlin-pretty.png' },
  GREMLINWIZARD: { img: 'assets/image/enemies/normal/Wizard-gremlin-pretty.png' },
  GREMLINNOB: { img: 'assets/image/enemies/elite/Gremlin Nob.png' },
  LAGAVULIN: { img: 'assets/image/enemies/normal/Lagavulin-zzz-pretty.png', awake: 'assets/image/enemies/normal/Lagavulin-awake-pretty.png' },
  SENTRY: { img: 'assets/image/enemies/normal/Sentry-pretty.png' },
  SLAVERBLUE: { img: 'assets/image/enemies/normal/Slaver-blue-pretty.png' },
  SLAVERRED: { img: 'assets/image/enemies/normal/Slaver-red-pretty.png' },
  LOOTER: { img: 'assets/image/enemies/normal/Looter-pretty.png' },
  FUNGIBEAST: { img: 'assets/image/enemies/normal/Fungi-beast-pretty.png' },
  THEGUARDIAN: { img: 'assets/image/enemies/normal/The-guardian-atk-pretty.png', def: 'assets/image/enemies/normal/The-guardian-def-pretty.png' },
  HEXAGHOST: { img: 'assets/image/bosses/Hexaghost.png' },
  SLIMEBOSS: { img: 'assets/image/enemies/normal/Slime-boss-pretty.png' }
};

const PLAYER_ART = 'assets/image/characters/illustration/Ironclad.png';
const TIER_COL = { 1: 0x6b6096, 2: 0x7dd3fc, 3: 0xc084fc, 4: 0xffd166, 5: 0xfff3c4 };

class CombatScene extends Phaser.Scene {
  constructor() { super('Combat'); }
  init(data) { this.enc = (data && data.enc) || { enemies: [{ id: 'CULTIST' }] }; }

  create() {
    this.busy = false;
    this.tiles = {};
    this.hiddenUids = new Set();
    this.handPos = [];
    this.targetEnemy = null;
    this._dustTex();

    this.drawBg();
    this.uiRoot = this.add.container(0, 0);
    this.tileRoot = this.add.container(0, 0).setDepth(500);
    this.dragGfx = this.add.graphics().setDepth(9000);

    this.c = new Combat(this, this.enc);
    this.c.start();

    this.input.keyboard.on('keydown-E', () => this.onEndTurn());
    this.input.keyboard.on('keydown-LEFT', () => this.trySlide('left'));
    this.input.keyboard.on('keydown-RIGHT', () => this.trySlide('right'));
    this.input.keyboard.on('keydown-UP', () => this.trySlide('up'));
    this.input.keyboard.on('keydown-DOWN', () => this.trySlide('down'));
    this._bindBoard();
  }

  _dustTex() {
    if (this.textures.exists('dust')) return;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1); g.fillCircle(9, 9, 9);
    g.generateTexture('dust', 18, 18);
    g.destroy();
  }

  drawBg() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x131926, 0x131926, 0x070a12, 0x070a12, 1);
    g.fillRect(0, 0, GW, GH);
    g.fillStyle(0x1b2232, 0.85); g.fillEllipse(GW / 2, 700, 1000, 170);
    g.lineStyle(2, 0x2c354a, 0.8); g.lineBetween(0, 790, GW, 790);
    g.fillStyle(0x0d1120, 0.7); g.fillRect(0, 1564, GW, 20);
  }

  render() { this.draw(); }

  boardGeom() {
    const size = 760;
    const x = Math.round((GW - size) / 2);
    const y = 804;
    const pad = 16;
    const cell = Math.floor((size - pad * 5) / 4);
    return { x: x, y: y, size: size, pad: pad, cell: cell };
  }

  cellRect(i) {
    const B = this.boardGeom();
    const r = Math.floor(i / 4), col = i % 4;
    const x = B.x + B.pad + col * (B.cell + B.pad);
    const y = B.y + B.pad + r * (B.cell + B.pad);
    return { x: x, y: y, w: B.cell, h: B.cell, cx: x + B.cell / 2, cy: y + B.cell / 2 };
  }

  cellAt(px, py) {
    const B = this.boardGeom();
    if (px < B.x || px > B.x + B.size || py < B.y || py > B.y + B.size) return -1;
    for (let i = 0; i < 16; i++) {
      const r = this.cellRect(i);
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
    }
    return -1;
  }

  draw() {
    if (!this.c) return;
    UI.hideTip();
    if (this.uiRoot) { this.uiRoot.destroy(true); this.uiRoot = null; }
    if (this.tileRoot) { this.tileRoot.destroy(true); this.tileRoot = null; }
    this.uiRoot = this.add.container(0, 0);
    this.tileRoot = this.add.container(0, 0).setDepth(500);
    this.tiles = {};

    this.uiRoot.add(UI.topBar(this));
    this.uiRoot.add(UI.codexBar(this, 136));
    this.drawArena();
    this.drawBoardRow();
    this.drawHandRow();

    /* 턴 시작 자동 배치분은 손패→보드 소환 연출로 처리 */
    const q = this.c.spawnQueue || [];
    if (!this.busy && q.length) {
      const batch = q.splice(0, q.length);
      this.summonBatch(batch);
    }
  }

  /* ── 타일 비주얼 ── */
  makeTile(key, size) {
    const c = this.add.container(0, 0);
    const g = this.add.graphics();
    const tier = ENG.tierOf(key);
    const border = ENG.isBlockTile(key) ? (key === 'O' ? 0xffe9a8 : 0xb91c1c) : (TIER_COL[tier] || TIER_COL[1]);
    g.fillStyle(0x2a1f4d, 1);
    g.fillRoundedRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6, 16);
    g.lineStyle(3, border, 1);
    g.strokeRoundedRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6, 16);
    const skT = this.c.codex[key];
    UI.drawRune(g, key, 0, -12, size * 0.6, skT ? ENG.schoolOf(skT.sc) : null);
    c.add(g);
    c.add(UI.label(this, -size / 2 + 12, -size / 2 + 8, ENG.isInfinitum(key) ? '✦ ' + String(key).replace('!', ' ∞') : String(key), 13,
      ENG.isInfinitum(key) ? '#ffe9a8' : '#cfc3ff', { bold: true }));
    const sk = skT;
    const obs = ENG.isBlockTile(key);
    c.add(UI.label(this, 0, size / 2 - 22,
      sk ? (sk.sh || sk.n) + (sk.up ? '+' : '') : (obs ? (key === 'O' ? '봉인석' : '저주') : '미등록'),
      sk && sk.inf ? 14 : (obs ? 15 : 17),
      sk ? '#fff6e0' : (key === 'O' ? '#ffe9a8' : '#ff9a8a'),
      { origin: [0.5, 0.5], bold: true, stroke: '#000', strokeW: 3 }));
    return c;
  }

  /* ── 3행: 대치 화면 ── */
  drawArena() {
    const C = this.c, P = C.player;

    if (C.logs.length) {
      this.uiRoot.add(UI.label(this, GW / 2, 258, C.logs[C.logs.length - 1], 19, '#c9d4e8', { origin: [0.5, 0], wrap: 1000, align: 'center' }));
    }

    const px = 205, py = 552;
    if (this.textures.exists(PLAYER_ART)) {
      const im = this.add.image(px, py, PLAYER_ART);
      im.setScale(Math.min(250 / im.width, 300 / im.height));
      this.uiRoot.add(im);
    } else {
      const g = this.add.graphics();
      g.fillStyle(0x4a2a2a, 1); g.fillRoundedRect(px - 80, py - 110, 160, 220, 14);
      this.uiRoot.add(g);
    }

    if (P.block > 0) {
      const bg = this.add.graphics();
      bg.fillStyle(0x2b4d78, 1); bg.fillCircle(px - 108, py + 118, 27);
      bg.lineStyle(2.5, 0x9fccf5, 1); bg.strokeCircle(px - 108, py + 118, 27);
      this.uiRoot.add(bg);
      this.uiRoot.add(UI.label(this, px - 108, py + 118, String(P.block), 20, '#fff', { origin: [0.5, 0.5], bold: true }));
    }
    this.uiRoot.add(UI.hpBar(this, px - 100, py + 152, 200, P.hp, P.maxhp, { h: 24, ts: 16 }));
    this.drawStatusRow(px - 100, py + 184, P);

    const alive = C.aliveEnemies();
    const n = Math.max(1, alive.length);
    const areaLeft = 430, areaRight = GW - 34;
    const step = (areaRight - areaLeft) / n;

    alive.forEach((e, i) => {
      const ex = areaLeft + step * (i + 0.5);
      const ey = 528;
      e._x = ex; e._y = ey;
      const art = ENEMY_ART[e.key] || {};
      let key = art.img;
      if (e.key === 'LAGAVULIN' && !e.asleep) key = art.awake || art.img;
      if (e.key === 'THEGUARDIAN' && e.mode === 'def') key = art.def || art.img;
      if (key && this.textures.exists(key)) {
        const im = this.add.image(ex, ey, key);
        im.setScale(Math.min((n > 1 ? 180 : 240) / im.width, 230 / im.height));
        this.uiRoot.add(im);
      } else {
        const g = this.add.graphics();
        g.fillStyle(0x4a2a2a, 1); g.fillRoundedRect(ex - 55, ey - 75, 110, 150, 12);
        this.uiRoot.add(g);
      }

      if (e.move) {
        const m = e.move;
        let val = null;
        if (String(m.intent).indexOf('ATTACK') === 0 && m.dmg != null) {
          let calc = m.dmg + (e.str || 0);
          if (e.weak > 0) calc = Math.floor(calc * 0.75);
          if (P.vuln > 0) calc = Math.floor(calc * 1.5);
          calc = calc * (e.dmgMul || 1);
          val = Math.max(0, Math.round(calc));
        }
        this.uiRoot.add(UI.intent(this, ex, ey - 158, m.intent, val, m.hits || 1));
        this.uiRoot.add(UI.label(this, ex, ey - 198, m.name || '', 15, '#cfd8e6', { origin: [0.5, 0.5] }));
      }
      if (e.block > 0) {
        const bg = this.add.graphics();
        bg.fillStyle(0x2b4d78, 1); bg.fillCircle(ex - 76, ey + 112, 22);
        bg.lineStyle(2, 0x9fccf5, 1); bg.strokeCircle(ex - 76, ey + 112, 22);
        this.uiRoot.add(bg);
        this.uiRoot.add(UI.label(this, ex - 76, ey + 112, String(e.block), 17, '#fff', { origin: [0.5, 0.5], bold: true }));
      }
      this.uiRoot.add(UI.hpBar(this, ex - 78, ey + 146, 156, e.hp, e.maxhp, { h: 22, ts: 14 }));
      this.drawStatusRow(ex - 78, ey + 176, e);

      const z = this.add.zone(ex, ey + 20, 200, 320).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => { this.targetEnemy = e; this.draw(); });
      this.uiRoot.add(z);
    });

    const tgt = this.targetEnemy && !this.targetEnemy.dead ? this.targetEnemy : alive[0];
    if (tgt) {
      const rg = this.add.graphics();
      rg.lineStyle(3, 0xffd166, 0.9);
      rg.strokeCircle(tgt._x, tgt._y + 10, 96);
      this.uiRoot.add(rg);
    }
  }

  drawStatusRow(x, y, ent) {
    const list = [];
    if (ent.str) list.push(['힘' + ent.str, '#ffb37a']);
    if (ent.dex) list.push(['민' + ent.dex, '#7ee0c0']);
    if (ent.vuln) list.push(['취약' + ent.vuln, '#ff8a6b']);
    if (ent.weak) list.push(['약화' + ent.weak, '#c59bf0']);
    if (ent.frail) list.push(['손상' + ent.frail, '#d8a5b8']);
    if (ent.thorns) list.push(['가시' + ent.thorns, '#9ad88a']);
    if (ent.flamebarrier) list.push(['반격' + ent.flamebarrier, '#ffa94d']);
    if (ent.doubletap) list.push(['연타' + ent.doubletap, '#ffd43b']);
    if (ent.metallicize) list.push(['금속' + ent.metallicize, '#b8c4d8']);
    if (ent.barricade) list.push(['바리', '#8fc4e8']);
    if (ent.demonform) list.push(['악마' + ent.demonform, '#ff6b6b']);
    if (ent.ritual) list.push(['의식' + ent.ritual, '#e0c060']);
    if (ent.enrage) list.push(['격분' + ent.enrage, '#ff6b6b']);
    if (ent.stolen) list.push([ent.stolen + 'G', '#f0d489']);
    list.slice(0, 6).forEach((it, i) => {
      this.uiRoot.add(UI.label(this, x + i * 52, y, it[0], 14, it[1], { bold: true, stroke: '#000', strokeW: 2 }));
    });
  }

  /* ── 4행: 더미 | 2048 보드 | 더미 ── */
  drawBoardRow() {
    const C = this.c;
    const B = this.boardGeom();

    const pile = (cx, cy, count, title, col, onClick) => {
      const g = this.add.graphics();
      g.fillStyle(0x161b28, 1); g.fillRoundedRect(cx - 46, cy - 64, 92, 128, 14);
      g.lineStyle(2.5, col, 1); g.strokeRoundedRect(cx - 46, cy - 64, 92, 128, 14);
      this.uiRoot.add(g);
      this.uiRoot.add(UI.label(this, cx, cy - 12, String(count), 32, '#fff', { origin: [0.5, 0.5], bold: true }));
      this.uiRoot.add(UI.label(this, cx, cy + 30, title, 16, '#a9b6cc', { origin: [0.5, 0.5], bold: true }));
      if (onClick) {
        const z = this.add.zone(cx, cy, 92, 128).setInteractive({ useHandCursor: true });
        z.on('pointerdown', onClick);
        this.uiRoot.add(z);
      }
    };
    pile(72, B.y + B.size / 2, C.drawPile.length, '남은더미', 0x5a8ac4, () => {
      UI.tip(this, 20, B.y, '남은 카드: ' + C.drawPile.length + '장', '턴 시작 시 6장을 뽑습니다.');
    });
    pile(GW - 72, B.y + B.size / 2, C.discardPile.length, '사용더미', 0x8a649a, () => {
      UI.tip(this, GW - 420, B.y, '사용 카드: ' + C.discardPile.length + '장',
        '타일을 발동하면 합쳐져 있던 기본 원소 카드들이 모두 여기로 돌아옵니다.\n턴 종료 시 남은 손패도 여기로 가며, 남은더미가 비면 섞어 다시 채웁니다.');
    });

    const bg = this.add.graphics();
    bg.fillStyle(0x131024, 0.96); bg.fillRoundedRect(B.x, B.y, B.size, B.size, 22);
    bg.lineStyle(3, 0x5a4c8a, 1); bg.strokeRoundedRect(B.x, B.y, B.size, B.size, 22);
    this.uiRoot.add(bg);

    for (let i = 0; i < 16; i++) {
      const R = this.cellRect(i);
      const g = this.add.graphics();
      g.fillStyle(0x1a1728, 1);
      g.fillRoundedRect(R.x + 3, R.y + 3, R.w - 6, R.h - 6, 16);
      g.lineStyle(3, 0x272340, 1);
      g.strokeRoundedRect(R.x + 3, R.y + 3, R.w - 6, R.h - 6, 16);
      this.uiRoot.add(g);

      const tile = C.board[i];
      if (!tile) continue;
      if (this.hiddenUids.has(tile.uid)) continue;
      const t = this.makeTile(tile.k, R.w);
      t.setPosition(R.cx, R.cy);
      this.tileRoot.add(t);
      this.tiles[tile.uid] = t;
    }

    this.uiRoot.add(UI.label(this, B.x, B.y - 6, '스와이프 = 슬라이드 · 타일 탭 = 설명 · 보드 위쪽 밖으로 드래그 = 발동', 16, '#8f9bb0', { origin: [0, 1] }));
  }

  /* ── 5행: 손패 + 턴 종료 ── */
  drawHandRow() {
    const C = this.c;
    const hand = C.hand;
    const y = 1600;
    this.handPos = [];

    this.uiRoot.add(UI.label(this, 26, y - 10, '손패 ' + hand.length + '장 · 슬라이드할 때마다 맨 왼쪽 카드가 보드에 놓입니다', 19, '#ffd98a', { bold: true }));

    if (C.phase === 'player' && !C.over) {
      const eb = UI.btn(this, GW - 244, y - 26, 218, 60, '턴 종료 [E]', () => this.onEndTurn(), { size: 22, fill: 0x5c231c, stroke: 0xff9a8a });
      this.uiRoot.add(eb);
    }

    const cardY = y + 148;
    const n = hand.length;
    if (!n) {
      this.uiRoot.add(UI.label(this, GW / 2, cardY, '손패가 비었습니다 — 보드 위쪽으로 타일을 끌어 발동하거나 턴을 종료하세요', 21, '#7e8ba0', { origin: [0.5, 0.5] }));
      return;
    }

    const cw = Math.min(132, Math.floor((GW - 60) / n) - 10);
    const ch = 182;
    const totalW = n * cw + (n - 1) * 10;
    const startX = (GW - totalW) / 2 + cw / 2;

    hand.forEach((h, i) => {
      const x = startX + i * (cw + 10);
      this.handPos.push({ x: x, y: cardY, w: cw });
      const g = this.add.graphics();
      const hsk = this.c.codex[h.s];
      const hsc = hsk ? ENG.schoolOf(hsk.sc) : null;
      const stroke = h.s === 'X' ? 0xb91c1c : (hsc ? hsc.c : (h.s === 'R' ? UI.col.symR : h.s === 'T' ? UI.col.symT : UI.col.symC));
      g.fillStyle(0x1b1630, 1); g.fillRoundedRect(x - cw / 2, cardY - ch / 2, cw, ch, 14);
      g.lineStyle(i === 0 ? 3.5 : 2.5, i === 0 ? 0xf0d489 : stroke, 1);
      g.strokeRoundedRect(x - cw / 2, cardY - ch / 2, cw, ch, 14);
      UI.drawRune(g, h.s, x, cardY - 16, Math.min(cw * 0.62, 84), hsc);
      this.uiRoot.add(g);
      if (i === 0) {
        this.uiRoot.add(UI.label(this, x, cardY - ch / 2 + 16, '다음', 13, '#f0d489', { origin: [0.5, 0.5], bold: true }));
      }
      this.uiRoot.add(UI.label(this, x, cardY + 62, h.s === 'X' ? '저주(X)' : h.s, 17, h.s === 'X' ? '#ff9a8a' : '#cfd8e6', { origin: [0.5, 0.5], bold: true }));

      const z = this.add.zone(x, cardY, cw, ch).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.tapHand(i));
      this.uiRoot.add(z);
    });
  }

  handCenter() {
    if (!this.handPos.length) return { x: GW / 2, y: 1748 };
    const a = this.handPos[0];
    return { x: a.x, y: a.y };
  }

  /* ── 손패 → 보드 : 하수인 소환식 (떠오른 뒤 낙하) ── */
  summonTile(sp, from, done) {
    const R = this.cellRect(sp.cell);
    const size = R.w;
    const card = this.makeTile(sp.key, size);
    card.setPosition(from.x, from.y).setScale(0.52).setDepth(8600);
    this.tileRoot.add(card);

    const shadow = this.add.ellipse(from.x, from.y + size * 0.32, size * 0.86, size * 0.3, 0x000000, 0.4).setDepth(8500);
    this.tileRoot.add(shadow);

    const riseY = from.y - 150;
    this.tweens.add({
      targets: card,
      y: riseY,
      scale: 1.32,
      duration: 220,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        const lift = Math.max(0, Math.min(1, (from.y - card.y) / 150));
        shadow.setPosition(card.x, card.y + size * 0.72);
        shadow.setAlpha(0.42 - 0.3 * lift);
        shadow.setScale(1 - 0.35 * lift);
      },
      onComplete: () => {
        this.tweens.add({
          targets: card,
          x: R.cx,
          y: R.cy,
          scale: 1,
          duration: 300,
          ease: 'Bounce.easeOut',
          onUpdate: () => shadow.setPosition(card.x, R.cy + size * 0.62),
          onComplete: () => {
            shadow.destroy();
            this.dust(R.cx, R.cy + size * 0.42, 0x9fd8ff, 14);
            this.cameras.main.shake(90, 0.0032);
            this.hiddenUids.delete(sp.uid);
            this.tiles[sp.uid] = card;
            if (done) done();
          }
        });
      }
    });
  }

  summonBatch(batch) {
    this.busy = true;
    batch.forEach(sp => this.hiddenUids.add(sp.uid));
    this.draw();
    let i = 0;
    const next = () => {
      if (i >= batch.length) { this.busy = false; this.draw(); return; }
      const sp = batch[i++];
      const base = this.handPos.length ? this.handPos[0] : { x: GW / 2, y: 1748 };
      this.summonTile(sp, { x: base.x + (i - 1) * 26, y: base.y }, next);
    };
    next();
  }

  tapHand(i) {
    const C = this.c;
    if (!C || C.over || C.phase !== 'player' || this.busy) return;
    const free = C.emptyCells();
    if (!free.length) {
      UI.tip(this, GW / 2 - 220, 1200, '보드가 가득 찼습니다', '심볼을 합쳐 칸을 비우거나 타일을 보드 위쪽으로 끌어 발동하세요.');
      return;
    }
    const card = C.hand[i];
    if (!card) return;
    const from = this.handPos[i] || this.handCenter();

    const cell = free[Math.floor(RUN.rng() * free.length)];
    C.hand.splice(i, 1);
    const baseCards = ENG.isBlockTile(card.s) ? [] : [{ s: card.s, uid: card.uid }];
    C.board[cell] = { k: card.s, uid: card.uid, cards: baseCards };
    C.log('《' + card.s + '》 손패에서 배치');
    const sp = { uid: card.uid, cell: cell, key: card.s };

    this.busy = true;
    this.hiddenUids.add(sp.uid);
    this.draw();
    this.summonTile(sp, from, () => { this.busy = false; this.draw(); });
  }

  /* ── 사용한 카드더미 → 남은 카드더미 재셔플 연출 ── */
  onReshuffle(n) {
    const B = this.boardGeom();
    const y = B.y + B.size / 2;
    const t = UI.label(this, GW / 2, y - 40,
      '카드더미 재셔플 · ' + n + '장', 26, '#e9d7a8', { origin: [0.5, 0.5], bold: true });
    t.setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: y - 70, duration: 220, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 320, onComplete: () => t.destroy() });
    for (let i = 0; i < 3; i++) {
      const g = this.add.graphics();
      g.fillStyle(0x8a649a, 0.9);
      g.fillRoundedRect(-26, -34, 52, 68, 8);
      g.lineStyle(2, 0xd8c7f0, 1);
      g.strokeRoundedRect(-26, -34, 52, 68, 8);
      g.x = GW - 72; g.y = y;
      this.uiRoot.add(g);
      this.tweens.add({
        targets: g, x: 72, delay: i * 90, duration: 520, ease: 'Cubic.easeInOut',
        onComplete: () => g.destroy()
      });
    }
  }

  /* ── 슬라이드: 스르륵 이동 → 도착 후 조합 연출 ── */
  trySlide(dir) {
    const C = this.c;
    if (!C || C.over || C.phase !== 'player' || this.busy) return;
    const plan = C.slide(dir);
    if (!plan) { this.rejectSlide(plan, dir); return; }

    this.busy = true;
    if (plan.spawn) this.hiddenUids.add(plan.spawn.uid);

    const DUR = 155;
    const seen = {};
    const targets = [];
    (plan.moves || []).forEach(m => { seen[m.uid + ':' + m.cell] = 1; targets.push(m); });
    (plan.consumed || []).forEach(cn => { if (!seen['c:' + cn.uid]) { seen['c:' + cn.uid] = 1; targets.push(cn); } });

    targets.forEach(m => {
      const t = this.tiles[m.uid];
      if (!t) return;
      const R = this.cellRect(m.cell);
      this.tweens.add({
        targets: t, x: R.cx, y: R.cy, duration: DUR, ease: 'Cubic.easeOut'
      });
    });

    const after = () => {
      (plan.consumed || []).forEach(cn => {
        const t = this.tiles[cn.uid];
        if (t) t.destroy();
        delete this.tiles[cn.uid];
      });
      this.draw();
      (plan.merges || []).forEach(mg => this.mergeFlourish(mg));
      if (!plan.merges || !plan.merges.length) this.blockedHint(plan);
      const finish = () => { this.busy = false; this.draw(); };
      if (plan.spawn) this.summonTile(plan.spawn, this.handCenter(), finish);
      else this.time.delayedCall(plan.merges && plan.merges.length ? 220 : 40, finish);
    };
    this.time.delayedCall(DUR + 45, after);
  }

  rejectSlide(plan, dir) {
    const B = this.boardGeom();
    if (this.c.slideBlock === 'hand' || !this.c.hand.length) {
      UI.tip(this, GW / 2 - 230, B.y + 120, '손패가 비었습니다',
        '심볼을 밀어 넣을 카드가 손에 없습니다.\n보드 타일을 위쪽 밖으로 끌어 발동하거나 턴을 종료하세요.');
      this.cameras.main.shake(110, 0.004);
      return;
    }
    const blocked = ((plan && plan.blocked) || this.c.lastBlocked || []).filter(Boolean);
    if (blocked.length) {
      UI.tip(this, GW / 2 - 200, B.y + 120, '이동할 수 없습니다',
        '《' + blocked[0] + '》 심볼은 코덱스에 등록되어 있지 않아 합성되지 않습니다.\n상점·보상에서 해당 조합의 스킬을 등록하면 합칠 수 있습니다.');
    } else {
      UI.tip(this, GW / 2 - 200, B.y + 120, '이동할 수 없습니다', '이 방향으로는 밀 공간도, 합칠 조합도 없습니다.');
    }
    this.cameras.main.shake(110, 0.004);
  }

  blockedHint(plan) {
    const blocked = ((plan && plan.blocked) || []).filter(Boolean);
    if (!blocked.length) return;
    const B = this.boardGeom();
    UI.tip(this, GW / 2 - 200, B.y + 40, '합성 불가',
      '《' + blocked[0] + '》 심볼은 코덱스에 등록되어 있지 않아 합성되지 않았습니다.\n상점·보상에서 해당 조합의 스킬을 등록하면 합칠 수 있습니다.');
  }

  /* ── 조합 연출: 펀치 + 파티클(티어별) ── */
  mergeFlourish(mg) {
    const R = this.cellRect(mg.cell);
    const t = this.tiles[mg.uid];
    const tier = Math.max(2, mg.tier || ENG.tierOf(mg.key));

    if (t) {
      t.setScale(1);
      this.tweens.add({
        targets: t, scale: 1.34, duration: 110, yoyo: true, ease: 'Back.easeOut',
        onComplete: () => { if (t.active) t.setScale(1); }
      });
      this.tweens.add({ targets: t, angle: { from: -3, to: 3 }, duration: 70, yoyo: true, repeat: 1 });
    }

    const pal = tier >= 5 ? [0xfff3c4, 0xffffff, 0xffd166, 0x99f6e4]
      : tier >= 4 ? [0xffd166, 0xfff3c4, 0xff9a5c]
      : tier === 3 ? [0xc084fc, 0xe9d5ff, 0x8b5cf6] : [0x7dd3fc, 0xbfe9ff, 0xffffff];
    const count = tier >= 5 ? 70 : tier >= 4 ? 44 : tier === 3 ? 28 : 16;
    this.dust(R.cx, R.cy, pal, count, tier);
    this.ring(R.cx, R.cy, pal[0], R.w * (tier >= 4 ? 0.95 : 0.72), tier);
    this.cameras.main.shake(90 + tier * 30, 0.004 + tier * 0.0025);

    if (tier >= 4) {
      const fl = this.add.rectangle(GW / 2, GH / 2, GW, GH, tier >= 5 ? 0xffffff : 0xfff0c0, tier >= 5 ? 0.24 : 0.16).setDepth(8800);
      this.tweens.add({ targets: fl, alpha: 0, duration: 320, onComplete: () => fl.destroy() });
    }
  }

  dust(x, y, tint, count, tier) {
    const em = this.add.particles(x, y, 'dust', {
      speed: { min: 70, max: 120 + (tier || 2) * 70 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 260, max: 420 + (tier || 2) * 90 },
      scale: { start: 0.85, end: 0 },
      alpha: { start: 1, end: 0 },
      gravityY: 260,
      tint: tint,
      blendMode: 'ADD',
      emitting: false
    }).setDepth(8700);
    em.explode(count);
    this.time.delayedCall(1100, () => { if (em && em.active) em.destroy(); });
  }

  ring(x, y, col, radius, tier) {
    const g = this.add.graphics().setDepth(8650);
    g.lineStyle(6, col, 1); g.strokeCircle(0, 0, radius);
    g.lineStyle(2, 0xffffff, 0.9); g.strokeCircle(0, 0, radius * 0.72);
    g.setPosition(x, y).setScale(0.35).setAlpha(0.95);
    this.tweens.add({
      targets: g, scale: 1.25, alpha: 0, duration: 260 + (tier || 2) * 70, ease: 'Cubic.easeOut',
      onComplete: () => g.destroy()
    });
  }

  /* ── 타일 단순 탭 시 툴팁 표시 ── */
  showTileTip(idx) {
    const tile = this.c && this.c.board[idx];
    if (!tile) return;
    const R = this.cellRect(idx);
    if (tile.k === 'O') {
      UI.tip(this, R.cx - 200, R.y - 110, '봉인석 [O]',
        '이동·합성·발동할 수 없는 고정 타일입니다.\n턴 종료 시 폭발하여 적 전체에게 ' + (tile.dmg || 0) + ' 피해를 주고 사라집니다.');
      return;
    }
    if (tile.k === 'X') {
      UI.tip(this, R.cx - 200, R.y - 110, '저주 [X]',
        '이동·합성·발동할 수 없는 방해 타일입니다.\n턴 종료 시 보드에서 사라집니다.');
      return;
    }
    const sk = this.c.codex[tile.k];
    const cnt = Array.isArray(tile.cards) ? tile.cards.length : 1;
    const castHint = '\n(보드 위쪽 경계 밖으로 끌어 놓으면 발동 · 원소 ' + cnt + '장 반환)';
    if (sk) {
      const symLabel = sk.inf ? (sk.base + ' ∞') : tile.k;
      UI.tip(this, R.cx - 200, R.y - 130,
        (sk.sh || sk.n) + (sk.up ? '+' : '') + ' [' + symLabel + ']',
        ENG.skillDesc(sk) + castHint);
    } else {
      UI.tip(this, R.cx - 200, R.y - 120, '미등록 심볼 [' + tile.k + ']',
        '코덱스에 등록되지 않은 심볼입니다. 발동 시 기본 폭발 효과를 냅니다.' + castHint);
    }
  }

  /* ── 보드 입력 (보드 위쪽 경계 밖으로 드래그해 놓을 때만 발동) ── */
  _bindBoard() {
    let down = null;

    this.input.on('pointerdown', (p) => {
      if (!this.c || this.c.over || this.c.phase !== 'player' || this.busy) { down = null; return; }
      const idx = this.cellAt(p.x, p.y);
      down = { x: p.x, y: p.y, t: Date.now(), idx: idx };
    });

    this.input.on('pointermove', (p) => {
      if (!down) return;
      this.dragGfx.clear();
      if (down.idx < 0) return;
      const R = this.cellRect(down.idx);
      const tile = this.c.board[down.idx];
      if (!tile || ENG.isBlockTile(tile.k)) return;
      const dy = p.y - down.y;
      if (dy > -40) return;

      const B = this.boardGeom();
      const armed = p.y < B.y - 10;
      const baseCol = tile.k.indexOf('R') >= 0 ? 0x7dd3fc : tile.k.indexOf('T') >= 0 ? 0xffb27a : 0xd8b4ff;
      const col = armed ? 0xffe066 : baseCol;

      /* 보드 상단 발동 기준선 표시 */
      this.dragGfx.lineStyle(3, armed ? 0xffe066 : 0x6b7894, armed ? 0.95 : 0.55);
      this.dragGfx.lineBetween(B.x, B.y - 10, B.x + B.size, B.y - 10);

      this.dragGfx.lineStyle(8, col, armed ? 0.95 : 0.65);
      this.dragGfx.lineBetween(R.cx, R.cy, p.x, p.y);
      this.dragGfx.fillStyle(col, 0.95);
      this.dragGfx.fillCircle(p.x, p.y, armed ? 20 : 14);
      this.dragGfx.lineStyle(4, 0xffffff, 0.85);
      this.dragGfx.strokeCircle(R.cx, R.cy, R.w * 0.42);
    });

    this.input.on('pointerup', (p) => {
      this.dragGfx.clear();
      if (!down) return;
      const d = down; down = null;
      const C = this.c;
      if (!C || C.over || C.phase !== 'player' || this.busy) return;

      const B = this.boardGeom();
      const dist = Math.hypot(p.x - d.x, p.y - d.y);

      /* 1. 보드 내 타일을 잡고 보드 위쪽 경계선(B.y - 10) 밖으로 끌어다 놓았을 때만 발동 */
      if (d.idx >= 0 && C.board[d.idx] && p.y < B.y - 10 && dist > 60) {
        this.fireAt(d.idx, p.x);
        return;
      }

      /* 2. 단순 탭: 오발동 방지를 위해 타일 설명 툴팁만 표시 */
      if (d.idx >= 0 && C.board[d.idx] && dist < 24) {
        this.showTileTip(d.idx);
        return;
      }

      /* 3. 보드 영역에서 시작된 스와이프만 4방향 슬라이드로 처리 */
      const startedNearBoard = d.y >= B.y - 20 && d.y <= B.y + B.size + 20;
      if (startedNearBoard && dist >= 36) {
        if (Math.abs(p.x - d.x) > Math.abs(p.y - d.y)) this.trySlide(p.x > d.x ? 'right' : 'left');
        else this.trySlide(p.y > d.y ? 'down' : 'up');
      }
    });
  }

  fireAt(idx, dropX) {
    const C = this.c;
    if (!C || this.busy) return;
    const tile = C.board[idx];
    if (!tile) return;
    if (ENG.isBlockTile(tile.k)) {
      this.showTileTip(idx);
      return;
    }

    const alive = C.aliveEnemies();
    let tgt = this.targetEnemy && !this.targetEnemy.dead ? this.targetEnemy : alive[0];
    if (dropX != null) {
      let best = null, bd = 1e9;
      alive.forEach(e => { const dd = Math.abs(e._x - dropX); if (dd < bd) { bd = dd; best = e; } });
      if (best) tgt = best;
    }

    /* 발동 연출: 타일이 위로 솟았다가 사라짐 */
    const R = this.cellRect(idx);
    const key = tile.k;
    const ghost = this.makeTile(key, R.w).setPosition(R.cx, R.cy).setDepth(8750);
    this.tileRoot.add(ghost);
    this.tweens.add({
      targets: ghost, y: R.cy - 220, scale: 0.55, alpha: 0, angle: 12,
      duration: 260, ease: 'Cubic.easeIn', onComplete: () => ghost.destroy()
    });
    this.cameras.main.shake(70, 0.0025);
    C.fire(idx, tgt);
  }

  onPotionSlotClick(slot) {
    if (this.c && this.c.phase === 'player' && !this.c.over && !this.busy) this.c.usePotion(slot);
  }

  onEndTurn() {
    if (this.c && this.c.phase === 'player' && !this.c.over && !this.busy) this.c.endTurn();
  }

  /* ── 이펙트 ── */
  fxPlayerCast() {
    if (!this.textures.exists(PLAYER_ART)) return;
    const lunge = this.add.image(205, 552, PLAYER_ART).setDepth(8997);
    lunge.setScale(Math.min(250 / lunge.width, 300 / lunge.height));
    this.tweens.add({ targets: lunge, x: 330, alpha: 0.2, duration: 110, yoyo: true, onComplete: () => lunge.destroy() });
  }

  fxEnemyAttack(e) {
    const art = ENEMY_ART[e.key] || {};
    let key = art.img;
    if (e.key === 'LAGAVULIN' && !e.asleep) key = art.awake || art.img;
    if (!key || !this.textures.exists(key)) return;
    const lunge = this.add.image(e._x || 700, e._y || 528, key).setDepth(8997);
    lunge.setScale(Math.min(200 / lunge.width, 220 / lunge.height));
    this.tweens.add({ targets: lunge, x: (e._x || 700) - 120, alpha: 0.25, duration: 110, yoyo: true, onComplete: () => lunge.destroy() });
  }

  fxDamageEnemy(e, un, blocked) {
    const x = e._x || 700, y = e._y || 528;
    if (un > 0) { EFX.float(this, x, y - 30, un, '#ff9a8a', 40); EFX.shake(this, 0.005, 90); }
    if (blocked > 0) EFX.float(this, x + 54, y + 10, '방어', '#8fc8f0', 22);
    EFX.flash(this, { x: x, y: y }, 0xff8844);
  }

  fxDamagePlayer(un, blocked) {
    if (un > 0) { EFX.float(this, 205, 500, un, '#ff6b5a', 42); EFX.shake(this, 0.008, 130); }
    if (blocked > 0) EFX.float(this, 280, 540, '방어', '#8fc8f0', 22);
    EFX.flash(this, { x: 205, y: 552 }, 0xff4444);
  }

  _report(win) {
    const q = window.COMBAT_PARAMS || {};
    if (!q.embed) return false;
    const payload = {
      type: 'combat_result',
      win: !!win,
      hp: Math.max(win ? 1 : 0, Math.round(this.c.player.hp)),
      maxhp: RUN.maxhp,
      gold: RUN.gold,
      turns: RUN.stats ? RUN.stats.turns : 0,
      kills: (RUN.stats && RUN.stats.kills) || 0,
      dmg: (RUN.stats && RUN.stats.dmgDealt) || 0,
      merges: (RUN.stats && RUN.stats.merges) || 0,
    };
    try { parent.postMessage(payload, '*'); } catch (e) {}
    return true;
  }

  onVictory() {
    RUN.hp = Math.max(1, this.c.player.hp);
    /* 지역 런 전투: 일반 노드는 지역 맵으로 복귀, 보스는 여기서 런을 끝내고 본게임으로 복귀 */
    const q = window.COMBAT_PARAMS || {};
    if (q.embed && q.mode === 'region' && window.__regionRunFight) {
      window.__regionRunFight = false;
      const rr = window.__REGION_RUN || {};
      const node = rr.cur || (rr.nodes && rr.nodes[rr.idx]) || null;
      const kind = rr.fightKind || (node && (node.kind || (node.type && node.type.toLowerCase()))) || (this.enc && this.enc.kind) || 'event';
      const direct = !!rr.directFight;
      rr.fightKind = null;
      if (kind === 'boss') {
        rr.directFight = false; rr.busy = true;
        try {
          parent.postMessage({ type: 'combat_result', win: true, hp: RUN.hp, maxhp: RUN.maxhp,
            gold: RUN.gold, runEnd: true, boss: true }, '*');
        } catch (e) {}
        return;
      }
      /* combatui.js 내 onVictory() 의 if (direct) 블록 교체 */
      if (direct) {
        rr.directFight = false; rr.busy = false;
        this.scene.start('Reward', { enc: this.enc }); // ← 바로 RegionRun으로 가지 않고 보상 선택 화면 경유!
        return;
      }
      /* 이벤트 노드 전투도 보상 선택을 거친다 — 선택 후 leaveReward()가 region_fight_result 를 통지 */
      window.__rewardResumeRegion = true;
      rr.busy = true;
      this.scene.start('Reward', { enc: this.enc });
      return;
    }
    if (this._report(true)) return;
    if (RUN.floor >= 15) this.scene.start('GameOver');
    else this.scene.start('Reward', { enc: this.enc });
  }

  onDeath() {
    const q = window.COMBAT_PARAMS || {};
    if (q.embed && q.mode === 'region' && window.__regionRunFight) {
      window.__regionRunFight = false;
      const rr = window.__REGION_RUN || {};
      rr.fightKind = null;
      RUN.hp = 0;
      this.scene.start('GameOver');
      return;
    }
    if (this._report(false)) return;
    this.scene.start('GameOver');
  }
}
