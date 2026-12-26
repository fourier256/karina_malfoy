/* ════════ 전투 화면 (1080x1920 세로 5행 레이아웃) ════════
   1행 (y   0~130) : 상단 HUD + 유물 횡배열
   2행 (y 136~242) : 코덱스 횡배열
   3행 (y 250~786) : 카리나 말포이 vs 위저딩월드 적 대치 화면
   4행 (y 800~1564): 남은카드더미(10%) | 4x4 2048 보드(80%) | 사용한카드더미(10%)
   5행 (y 1580~1920): 손패 + 턴 종료 버튼
*/
/* ── 위저딩월드 적 아트 매핑 (encounters.json 실제 등장 키 57종 전부 포함) ──
 *  img: 좌측을 바라보는 512x512 투명 RGBA 스프라이트
 *  s  : 표시 크기 배율 (1.0 = 박스에 꽉 참, 원작 슬더스 스프라이트의 상대 크기감을 유지) */
const WORLD_ART = '../assets/image/combat/enemies/world/';
const ENEMY_ART = {
  /* 1막 — 엑소디움 */
  CULTIST:             { img: WORLD_ART + 'death_eater_acolyte.webp', s: 0.95 },
  JAWWORM:             { img: WORLD_ART + 'grindylow.webp',           s: 0.72 },
  ACIDSLIME_S:         { img: WORLD_ART + 'bundimun.webp',           s: 0.40 },
  ACIDSLIME_M:         { img: WORLD_ART + 'bundimun.webp',           s: 0.56 },
  ACIDSLIME_L:         { img: WORLD_ART + 'bundimun.webp',           s: 0.74 },
  SPIKESLIME_S:        { img: WORLD_ART + 'fire_crab.webp',          s: 0.45 },
  SPIKESLIME_M:        { img: WORLD_ART + 'fire_crab.webp',          s: 0.60 },
  SPIKESLIME_L:        { img: WORLD_ART + 'fire_crab.webp',          s: 0.78 },
  FUZZYLOUSENORMAL:    { img: WORLD_ART + 'cornish_pixie.webp',      s: 0.58 },
  FUZZYLOUSEDEFENSIVE: { img: WORLD_ART + 'bowtruckle.webp',         s: 0.58 },
  GREMLINFAT:          { img: WORLD_ART + 'gnome.webp',              s: 0.70 },
  GREMLINTHIEF:        { img: WORLD_ART + 'doxy.webp',               s: 0.52 },
  GREMLINWIZARD:       { img: WORLD_ART + 'goblin_shaman.webp',      s: 0.68 },
  GREMLINTSUNDERE:     { img: WORLD_ART + 'goblin_guard.webp',       s: 0.68 },
  GREMLINWARRIOR:      { img: WORLD_ART + 'red_cap.webp',            s: 0.72 },
  GREMLINNOB:          { img: WORLD_ART + 'werewolf.webp',           s: 0.97 },
  GREMLIN_LEADER:      { img: WORLD_ART + 'goblin_warlord.webp',     s: 1.00 },
  LAGAVULIN:           { img: WORLD_ART + 'mountain_troll_sleep.webp', awake: WORLD_ART + 'mountain_troll_awake.webp', s: 0.80 },
  SENTRY:              { img: WORLD_ART + 'enchanted_armor.webp',    s: 0.95 },
  SLAVERBLUE:          { img: WORLD_ART + 'snatcher_blue.webp',      s: 0.86 },
  SLAVERRED:           { img: WORLD_ART + 'snatcher_red.webp',       s: 0.86 },
  LOOTER:              { img: WORLD_ART + 'niffler.webp',            s: 0.55 },
  FUNGIBEAST:          { img: WORLD_ART + 'mandrake.webp',           s: 0.62 },
  THEGUARDIAN:         { img: WORLD_ART + 'gargoyle_atk.webp', def: WORLD_ART + 'gargoyle_def.webp', s: 0.82 },
  HEXAGHOST:           { img: WORLD_ART + 'ghost_knight.webp',       s: 1.00 },
  SLIMEBOSS:           { img: WORLD_ART + 'giant_bundimun.webp',     s: 0.74 },
  /* 2막 — 더 시티 */
  SPHERIC_GUARDIAN:    { img: WORLD_ART + 'orb_guardian.webp',       s: 0.78 },
  CHOSEN:              { img: WORLD_ART + 'death_eater_zealot.webp', s: 0.96 },
  SHELL_PARASITE:      { img: WORLD_ART + 'acromantula.webp',        s: 0.64 },
  BYRD:                { img: WORLD_ART + 'swooping_evil.webp',      s: 0.60 },
  MUGGER:              { img: WORLD_ART + 'snatcher_thug.webp',      s: 0.86 },
  SNAKE_PLANT:         { img: WORLD_ART + 'devils_snare.webp',       s: 0.78 },
  SNECKO:              { img: WORLD_ART + 'basilisk.webp',           s: 0.86 },
  CENTURION:           { img: WORLD_ART + 'centaur_warrior.webp',    s: 0.95 },
  MYSTIC:              { img: WORLD_ART + 'centaur_shaman.webp',     s: 0.95 },
  TASKMASTER:          { img: WORLD_ART + 'snatcher_captain.webp',   s: 0.95 },
  BOOK_OF_STABBING:    { img: WORLD_ART + 'monster_book.webp',       s: 1.00 },
  BRONZE_AUTOMATON:    { img: WORLD_ART + 'armored_colossus.webp',   s: 1.00 },
  THE_COLLECTOR:       { img: WORLD_ART + 'dark_collector.webp',     s: 0.96 },
  CHAMP:               { img: WORLD_ART + 'dueling_champion.webp',   s: 0.98 },
  /* 결투 클럽 토너먼트 4명 전용 듀얼리스트 */
  DUEL_LUCIAN_WARREN:  { img: WORLD_ART + 'duel_lucian_warren.webp',  s: 0.98 },
  DUEL_DORIS_CARROW:   { img: WORLD_ART + 'duel_doris_carrow.webp',   s: 0.98 },
  DUEL_ALEX_ROWLE:     { img: WORLD_ART + 'duel_alex_rowle.webp',     s: 0.98 },
  DUEL_CEDRIC_DIGGORY: { img: WORLD_ART + 'duel_cedric_diggory.webp', s: 0.98 },
  /* 3막 — 더 비욘드 */
  DARKLING:            { img: WORLD_ART + 'inferius.webp',           s: 0.76 },
  ORB_WALKER:          { img: WORLD_ART + 'dementor.webp',           s: 0.90 },
  REPULSOR:            { img: WORLD_ART + 'hinkypunk.webp',          s: 0.66 },
  SPIKER:              { img: WORLD_ART + 'manticore.webp',          s: 0.66 },
  EXPLODER:            { img: WORLD_ART + 'blast_ended_skrewt.webp', s: 0.66 },
  SPIRE_GROWTH:        { img: WORLD_ART + 'whomping_willow.webp',    s: 0.95 },
  TRANSIENT:           { img: WORLD_ART + 'apparition.webp',         s: 0.90 },
  MAW:                 { img: WORLD_ART + 'giant_squid.webp',        s: 0.90 },
  WRITHING_MASS:       { img: WORLD_ART + 'giant_tentacula.webp',    s: 0.95 },
  GIANT_HEAD:          { img: WORLD_ART + 'giant_stone_head.webp',   s: 1.00 },
  NEMESIS:             { img: WORLD_ART + 'dementor_lord.webp',      s: 1.00 },
  REPTOMANCER:         { img: WORLD_ART + 'serpent_sorcerer.webp',   s: 0.98 },
  DAGGER:              { img: WORLD_ART + 'cursed_blade.webp',       s: 0.52 },
  AWAKENED_ONE:        { img: WORLD_ART + 'dark_lord.webp',          s: 1.00 },
  TIME_EATER:          { img: WORLD_ART + 'chronomancer_wraith.webp', s: 1.00 },
  DONU:                { img: WORLD_ART + 'death_eater_twin_a.webp', s: 0.95 },
  DECA:                { img: WORLD_ART + 'death_eater_twin_b.webp', s: 0.95 },
  /* 4막 — 디 엔딩 */
  SPIRE_SHIELD:        { img: WORLD_ART + 'shield_knight.webp',      s: 1.00 },
  SPIRE_SPEAR:         { img: WORLD_ART + 'spear_knight.webp',       s: 1.00 },
  CORRUPT_HEART:       { img: WORLD_ART + 'corrupt_heart.webp',      s: 1.00 }
};

const PLAYER_ART = '../assets/image/combat/characters/illustration/karina_malfoy.webp';
const PLAYER_SCALE = 0.86;
/* 3행 대치 화면 공통 바닥선 — 스프라이트를 origin(0.5, 1) 로 두고 발(하단)을 이 선에 맞춘다.
 * 적 HP바(674)·플레이어 HP바(704) 바로 위의 자연스러운 지면 높이. */
const ENEMY_GROUND_Y = 656;
const PLAYER_GROUND_Y = 680;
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
    /* 전투 액터(카리나·적)는 uiRoot 와 별도 컨테이너에 두어, render()→draw() 가 UI 를 다시 그려도
       공격 돌진·피격 점등/떨림 트윈이 끊기지 않게 한다. */
    this.actorRoot = this.add.container(0, 0).setDepth(10);
    this.actorPlayer = null;
    this.actorEnemies = {};
    this._anim = {};
    this._fxSeq = 0;
    this._dustTex();

    this.drawBg();
    this.uiRoot = this.add.container(0, 0).setDepth(20);
    this.tileRoot = this.add.container(0, 0).setDepth(500);
    /* 소환/발동 연출 전용 컨테이너 — draw() 가 tileRoot·uiRoot 를 다시 만들어도 파괴되지 않는다 */
    this.fxRoot = this.add.container(0, 0).setDepth(8600);
    this.dragGfx = this.add.graphics().setDepth(9000);

    this.c = new Combat(this, this.enc);
    this.c.start();
    if (window.CAFX) window.CAFX.enterBattle(this.enc);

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
    const bg = this.add.graphics();
    bg.fillStyle(0x04070a, 1); bg.fillRect(0, 0, GW, GH);
    /* 4개 지역(남/동/북/서) 전용 가로형 아레나 배경 — 3행(대치 화면) 비율 1080×560 */
    const q = window.COMBAT_PARAMS || {};
    const reg = window.__ARENA_REGION || q.region || 'south';
    const key = '../assets/image/combat/arena/arena_' + reg + '.webp';
    this.regionKey = reg;
    if (this.textures.exists(key)) {
      const im = this.add.image(0, 240, key).setOrigin(0, 0).setDisplaySize(GW, 560);
      this.arenaImg = im;
      /* 발판 아래 살짝 진한 어둠 그라데이션을 덧대 보드 프레임과 자연스럽게 이어지게 */
      const sh = this.add.graphics();
      sh.fillGradientStyle(0x04070a, 0x04070a, 0x04070a, 0x04070a, 0, 0, 0.55, 0.55);
      sh.fillRect(0, 742, GW, 58);
    } else {
      bg.fillGradientStyle(0x131926, 0x131926, 0x070a12, 0x070a12, 1);
      bg.fillRect(0, 0, GW, GH);
      bg.fillStyle(0x1b2232, 0.85); bg.fillEllipse(GW / 2, 700, 1000, 170);
      bg.lineStyle(2, 0x2c354a, 0.8); bg.lineBetween(0, 790, GW, 790);
    }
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
    this.closeDeckPopup();
    if (this.uiRoot) { this.uiRoot.destroy(true); this.uiRoot = null; }
    if (this.tileRoot) { this.tileRoot.destroy(true); this.tileRoot = null; }
    this.uiRoot = this.add.container(0, 0).setDepth(20);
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

  /* ── 타일 비주얼 — 본게임 UI 디자인 언어(금장 테두리 + 짙은 에메랄드 바탕 + 룬 심볼) ── */
  tileTextureFor(key) {
    if (key === 'R' || key === 'T' || key === 'C') return '../assets/image/combat/ui/tile_' + key + '.webp';
    if (key === 'X') return '../assets/image/combat/ui/tile_X.webp';
    if (key === 'O') return '../assets/image/combat/ui/tile_O.webp';
    return '../assets/image/combat/ui/tile_frame_gold.webp';
  }

  makeTile(key, size) {
    const c = this.add.container(0, 0);
    const tier = ENG.tierOf(key);
    const obs = ENG.isBlockTile(key);
    const single = (key === 'R' || key === 'T' || key === 'C');
    const tex = this.tileTextureFor(key);
    const skT = this.c.codex[key];
    const border = obs ? (key === 'O' ? 0xffe9a8 : 0xb91c1c) : (TIER_COL[tier] || TIER_COL[1]);
    if (this.textures.exists(tex)) {
      const im = this.add.image(0, 0, tex);
      im.setDisplaySize(size, size);
      c.add(im);
      /* 상위 티어·장애물 타일은 기존 티어 색 링을 유지해 한눈에 구분 */
      if (tier > 1 || obs) {
        const rg = this.add.graphics();
        rg.lineStyle(3, border, 0.95);
        rg.strokeRoundedRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6, 14);
        c.add(rg);
      }
      if (!single && !obs) {
        const rg = this.add.graphics();
        UI.drawRune(rg, key, 0, -14, size * 0.58, skT ? ENG.schoolOf(skT.sc) : null);
        c.add(rg);
      }
    } else {
      const g = this.add.graphics();
      g.fillStyle(0x2a1f4d, 1);
      g.fillRoundedRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6, 16);
      g.lineStyle(3, border, 1);
      g.strokeRoundedRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6, 16);
      UI.drawRune(g, key, 0, -12, size * 0.6, skT ? ENG.schoolOf(skT.sc) : null);
      c.add(g);
    }
    c.add(UI.label(this, -size / 2 + 12, -size / 2 + 8, ENG.isInfinitum(key) ? '✦ ' + String(key).replace('!', ' ∞') : String(key), 13,
      ENG.isInfinitum(key) ? '#ffe9a8' : '#e8d49a', { bold: true, stroke: '#000', strokeW: 3 }));
    const sk = skT;
    c.add(UI.label(this, 0, size / 2 - 22,
      sk ? (sk.sh || sk.n) + (sk.up ? '+' : '') : (obs ? (key === 'O' ? '봉인석' : '저주') : '미등록'),
      sk && sk.inf ? 14 : (obs ? 15 : 17),
      sk ? '#fff6e0' : (key === 'O' ? '#ffe9a8' : '#ff9a8a'),
      { origin: [0.5, 0.5], bold: true, stroke: '#000', strokeW: 3 }));
    return c;
  }

  /* ── 스프라이트 하단 투명 여백 보정 ──
   * 원본 PNG(512×512)는 아래쪽에 투명 여백이 있어(bundimun 20px, fire_crab 28px 등)
   * origin(0.5,1) 만으로는 발이 바닥선에서 뜬다. 텍스처의 실제 불투명 하단에서 바닥선까지의
   * 여백(원본 px)을 한 번 계산해 캐시하고, 표시 y = GROUND + pad × scale 로 보정한다. */
  _bottomPad(key) {
    if (!this._padCache) this._padCache = {};
    if (this._padCache[key] != null) return this._padCache[key];
    let pad = 16;
    try {
      const src = this.textures.get(key).getSourceImage();
      const w = src.width || 512, h = src.height || 512;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(src, 0, 0, w, h);
      const data = g.getImageData(0, 0, w, h).data;
      let lastRow = h - 1;
      outer: for (let y = h - 1; y >= 0; y--) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 16) { lastRow = y; break outer; }
        }
      }
      pad = Math.max(0, (h - 1) - lastRow);
    } catch (e) { pad = 16; }
    this._padCache[key] = pad;
    return pad;
  }

  /* ── 적 텍스처 키·배율 헬퍼 ── */
  enemyTexKey(e) {
    const art = ENEMY_ART[e.key] || {};
    let key = art.img;
    if (e.key === 'LAGAVULIN' && !e.asleep) key = art.awake || art.img;
    if (e.key === 'THEGUARDIAN' && e.mode === 'def') key = art.def || art.img;
    return key || null;
  }

  enemyScaleFallback(e) { return (ENEMY_ART[e.key] || {}).s || 1; }

  /* ── 3행: 대치 화면 ── */
  drawArena() {
    const C = this.c, P = C.player;

    if (C.logs.length) {
      this.uiRoot.add(UI.label(this, GW / 2, 258, C.logs[C.logs.length - 1], 19, '#f2ead2', { origin: [0.5, 0], wrap: 1000, align: 'center', stroke: '#000', strokeW: 4 }));
    }

    const px = 205;
    if (this.textures.exists(PLAYER_ART)) {
      if (!this.actorPlayer || this.actorPlayer.texture.key !== PLAYER_ART) {
        if (this.actorPlayer) this.actorPlayer.destroy();
        this.actorPlayer = this.add.image(px, PLAYER_GROUND_Y, PLAYER_ART);
        this.actorPlayer.setOrigin(0.5, 1);
        this.actorRoot.add(this.actorPlayer);
      }
      if (!this._anim.player) {
        const sc = Math.min(250 / this.actorPlayer.width, 300 / this.actorPlayer.height) * PLAYER_SCALE;
        this.actorPlayer.setScale(sc);
        this.actorPlayer.setPosition(px, Math.round(PLAYER_GROUND_Y + this._bottomPad(PLAYER_ART) * sc));
        this.actorPlayer.clearTint().setAlpha(1).setAngle(0);
      }
      this.actorPlayer._baseX = px;
      this.actorPlayer._baseY = Math.round(PLAYER_GROUND_Y + this._bottomPad(PLAYER_ART) * this.actorPlayer.scaleY);
    } else {
      const g = this.add.graphics();
      g.fillStyle(0x4a2a2a, 1); g.fillRoundedRect(px - 80, PLAYER_GROUND_Y - 220, 160, 220, 14);
      this.uiRoot.add(g);
    }

    if (P.block > 0) {
      const bg = this.add.graphics();
      bg.fillStyle(0x2b4d78, 1); bg.fillCircle(px - 108, PLAYER_GROUND_Y - 10, 27);
      bg.lineStyle(2.5, 0x9fccf5, 1); bg.strokeCircle(px - 108, PLAYER_GROUND_Y - 10, 27);
      this.uiRoot.add(bg);
      this.uiRoot.add(UI.label(this, px - 108, PLAYER_GROUND_Y - 10, String(P.block), 20, '#fff', { origin: [0.5, 0.5], bold: true }));
    }
    this.uiRoot.add(UI.hpBar(this, px - 100, PLAYER_GROUND_Y + 24, 200, P.hp, P.maxhp, { h: 24, ts: 16 }));
    this.drawStatusRow(px - 100, PLAYER_GROUND_Y + 56, P);

    const alive = C.aliveEnemies();
    const n = Math.max(1, alive.length);
    const areaLeft = 430, areaRight = GW - 34;
    const step = (areaRight - areaLeft) / n;

    /* 죽은 적의 스프라이트 정리 */
    const aliveUid = {};
    alive.forEach(e => { aliveUid[e.uid] = 1; });
    Object.keys(this.actorEnemies).forEach(uid => {
      if (!aliveUid[uid]) {
        const sp = this.actorEnemies[uid];
        if (sp) sp.destroy();
        delete this.actorEnemies[uid];
        delete this._anim[uid];
      }
    });

    const intentY = ENEMY_GROUND_Y - 286;   // 의도 아이콘 중심 (기존 370)
    const intentNameY = ENEMY_GROUND_Y - 326; // 적 행동 이름 (기존 330)
    alive.forEach((e, i) => {
      const ex = areaLeft + step * (i + 0.5);
      const ey = ENEMY_GROUND_Y - 110;    // FX 기준점(몸통 중심 부근, 기존 528)
      e._x = ex; e._y = ey;
      const key = this.enemyTexKey(e);
      if (key && this.textures.exists(key)) {
        let im = this.actorEnemies[e.uid];
        if (im && im.texture.key !== key) { im.destroy(); delete this.actorEnemies[e.uid]; im = null; }
        if (!im) {
          im = this.add.image(ex, ENEMY_GROUND_Y, key);
          im.setOrigin(0.5, 1);
          this.actorRoot.add(im);
          this.actorEnemies[e.uid] = im;
        }
        if (!this._anim[e.uid]) {
          const sc = Math.min((n > 1 ? 180 : 240) / im.width, 230 / im.height) * this.enemyScaleFallback(e);
          im.setScale(sc);
          im.setPosition(ex, Math.round(ENEMY_GROUND_Y + this._bottomPad(key) * sc));
          im.clearTint().setAlpha(1).setAngle(0);
        }
        im._baseX = ex;
        im._baseY = Math.round(ENEMY_GROUND_Y + this._bottomPad(key) * im.scaleY);
      } else {
        const g = this.add.graphics();
        g.fillStyle(0x4a2a2a, 1); g.fillRoundedRect(ex - 55, ENEMY_GROUND_Y - 150, 110, 150, 12);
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
        this.uiRoot.add(UI.intent(this, ex, intentY, m.intent, val, m.hits || 1));
        this.uiRoot.add(UI.label(this, ex, intentNameY, m.name || '', 15, '#cfd8e6', { origin: [0.5, 0.5] }));
      }
      if (e.block > 0) {
        const bg = this.add.graphics();
        bg.fillStyle(0x2b4d78, 1); bg.fillCircle(ex - 76, ENEMY_GROUND_Y - 16, 22);
        bg.lineStyle(2, 0x9fccf5, 1); bg.strokeCircle(ex - 76, ENEMY_GROUND_Y - 16, 22);
        this.uiRoot.add(bg);
        this.uiRoot.add(UI.label(this, ex - 76, ENEMY_GROUND_Y - 16, String(e.block), 17, '#fff', { origin: [0.5, 0.5], bold: true }));
      }
      this.uiRoot.add(UI.hpBar(this, ex - 78, ENEMY_GROUND_Y + 18, 156, e.hp, e.maxhp, { h: 22, ts: 14 }));
      if (e.name) this.uiRoot.add(UI.label(this, ex, ENEMY_GROUND_Y + 44, e.name, 16, '#e8d7b0', { origin: [0.5, 0], bold: true, stroke: '#000', strokeW: 3 }));
      this.drawStatusRow(ex - 78, ENEMY_GROUND_Y + 68, e);

      const z = this.add.zone(ex, ENEMY_GROUND_Y - 130, 200, 340).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => { this.targetEnemy = e; this.draw(); });
      this.uiRoot.add(z);

      /* 적 의도(인텐드) 아이콘을 누르면 이번 턴에 적이 하려는 행동의 효과를 툴팁으로 보여 준다 */
      if (e.move) {
        const m = e.move;
        const iz = this.add.zone(ex, intentY, 84, 92).setInteractive({ useHandCursor: true });
        iz.on('pointerdown', () => {
          const info = this.intentExplain(e, m, P);
          const tx = Math.max(12, Math.min(GW - 420, ex - 200));
          UI.tip(this, tx, ey - 40, info[0], info[1]);
        });
        this.uiRoot.add(iz);
      }
    });
    /* (제거) 적 위치 둘레에 그리던 노란 대상 원형 링 — 사용자 요청으로 제거 */
  }

  /* 적 의도 설명 문구: [제목, 본문] */
  intentExplain(e, m, P) {
    const lines = [];
    const hits = m.scaling ? Math.min(10, 2 + (e.turnsTaken || 0)) : (m.hits || 1);
    if (String(m.intent).indexOf('ATTACK') === 0 && m.dmg != null) {
      let calc = m.dmg + (e.str || 0);
      if (e.weak > 0) calc = Math.floor(calc * 0.75);
      if (P && P.vuln > 0) calc = Math.floor(calc * 1.5);
      calc = calc * (e.dmgMul || 1);
      const dmg = Math.max(0, Math.round(calc));
      lines.push('공격: ' + dmg + ' 피해' + (hits > 1 ? ' × ' + hits + '회 (합계 ' + (dmg * hits) + ')' : ''));
    }
    if (m.block) lines.push('방어: 방어도 ' + Math.round(m.block * (e.blkMul || 1)) + ' 획득');
    if (m.str) lines.push('강화: 힘 +' + m.str + ' (공격마다 피해 증가)');
    if (m.strAlly) lines.push('아군 강화: 적 전체 힘 +' + m.strAlly);
    if (m.ritual) lines.push('의식: 매 턴 시작 시 힘 +' + m.ritual + ' (첫 턴 이후)');
    if (m.weakP) lines.push('약화: ' + m.weakP + '턴 동안 내가 주는 피해 -25%');
    if (m.vulnP) lines.push('취약: ' + m.vulnP + '턴 동안 내가 받는 피해 +50%');
    if (m.frailP) lines.push('손상: ' + m.frailP + '턴 동안 내가 얻는 방어도 -25%');
    if (m.hex) lines.push('저주: 저주 카드 ' + m.hex + '장을 손패에 넣음');
    if (m.slimed) lines.push('점액: 저주 카드(X) ' + m.slimed + '장을 더미에 섞음');
    if (m.healAlly) lines.push('치유: 적 전체 체력 +' + m.healAlly);
    if (m.healSelf) lines.push('체력 +' + m.healSelf + ' · 방어도 +20');
    if (m.selfKill) lines.push('자폭: 이번 행동 후 스스로 쓰러짐');
    if (!lines.length) lines.push('특별한 효과 없음');
    const headMap = { ATTACK: '공격 의도', ATTACK_DEFEND: '공격 + 방어', ATTACK_DEBUFF: '공격 + 약화', DEFEND: '방어 의도', DEFEND_BUFF: '방어 + 강화', BUFF: '강화 의도', DEBUFF: '약화 의도', SLEEP: '수면', UNKNOWN: '알 수 없음' };
    const head = headMap[m.intent] || (String(m.intent).indexOf('ATTACK') === 0 ? '공격 의도' : '의도');
    return ['적 의도 — ' + (m.name || head), head + '\n' + lines.join('\n')];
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

  /* ── 4행: 더미(보드 하단 정렬) | 4x4 2048 보드 | 더미 ── */
  pileGeom() {
    const B = this.boardGeom();
    const w = 100, h = 140;
    /* 카드더미를 보드 중앙이 아니라 보드의 최하단부에 얼라인(bottom-align) */
    return { w: w, h: h, leftCx: 72, rightCx: GW - 72, cy: B.y + B.size - h / 2, bottom: B.y + B.size };
  }

  drawBoardRow() {
    const C = this.c;
    const B = this.boardGeom();
    const P = this.pileGeom();

    /* 통짜 보드+손패 프레임 (1080×1128 = 논리 y 792..1920, 4×4 셀·6손패 슬롯 좌표 정확히 일치) */
    if (this.textures.exists('../assets/image/combat/ui/board_hand_frame.webp')) {
      this.uiRoot.add(this.add.image(0, 792, '../assets/image/combat/ui/board_hand_frame.webp').setOrigin(0, 0));
    } else {
      const bg = this.add.graphics();
      bg.fillStyle(0x131024, 0.96); bg.fillRoundedRect(B.x, B.y, B.size, B.size, 22);
      bg.lineStyle(3, 0x5a4c8a, 1); bg.strokeRoundedRect(B.x, B.y, B.size, B.size, 22);
      this.uiRoot.add(bg);
    }

    const frameKey = '../assets/image/combat/ui/card_frame.webp';
    const pile = (cx, cy, cards, title, col, kind) => {
      const cnt = { R: 0, T: 0, C: 0, X: 0 };
      (cards || []).forEach(cd => { const s = cd && cd.s != null ? String(cd.s) : 'R'; cnt[s] = (cnt[s] || 0) + 1; });
      const total = (cards || []).length;
      const gl = this.add.graphics();
      gl.fillStyle(col, 0.16); gl.fillRoundedRect(cx - P.w / 2 - 8, cy - P.h / 2 - 8, P.w + 16, P.h + 16, 18);
      this.uiRoot.add(gl);
      if (this.textures.exists(frameKey)) {
        for (let i = 2; i >= 1; i--) {
          const bk = this.add.image(cx - i * 4, cy - i * 5, frameKey).setDisplaySize(P.w, P.h).setAlpha(0.66).setTint(0x9aa6b8);
          this.uiRoot.add(bk);
        }
        this.uiRoot.add(this.add.image(cx, cy, frameKey).setDisplaySize(P.w, P.h));
      } else {
        const g2 = this.add.graphics();
        g2.fillStyle(0x161b28, 1); g2.fillRoundedRect(cx - P.w / 2, cy - P.h / 2, P.w, P.h, 14);
        g2.lineStyle(2.5, col, 1); g2.strokeRoundedRect(cx - P.w / 2, cy - P.h / 2, P.w, P.h, 14);
        this.uiRoot.add(g2);
      }
      const ring = this.add.graphics();
      ring.lineStyle(2.5, col, 0.95); ring.strokeRoundedRect(cx - P.w / 2 + 3, cy - P.h / 2 + 3, P.w - 6, P.h - 6, 12);
      this.uiRoot.add(ring);

      this.uiRoot.add(UI.label(this, cx, cy - 48, title, 15, '#e8d49a', { origin: [0.5, 0.5], bold: true, stroke: '#000', strokeW: 3 }));
      this.uiRoot.add(UI.label(this, cx, cy - 10, String(total), 40, '#fff6dc', { origin: [0.5, 0.5], bold: true, stroke: '#1a1206', strokeW: 4 }));

      /* 심볼별 미니 카운트: □ R · △ T · ○ C (탭하면 전체 팝업) */
      const symList = [['R', 0x7dd3fc], ['T', 0xffb27a], ['C', 0xd8b4ff]];
      symList.forEach((sp, i) => {
        const sx = cx - 28 + i * 28, sy = cy + 30;
        const mg = this.add.graphics();
        UI.drawRune(mg, sp[0], sx, sy, 18, { c: sp[1], hi: 0xffffff });
        this.uiRoot.add(mg);
        this.uiRoot.add(UI.label(this, sx, sy + 17, String(cnt[sp[0]] || 0), 13, '#e8e2d0', { origin: [0.5, 0.5], bold: true, stroke: '#000', strokeW: 3 }));
      });

      /* (제거) 더미를 눌러 크게 보는 팝업 — 기본 도형 숫자가 이미 더미에 표시되므로 클릭 핸들러 없음 */
    };
    pile(P.leftCx, P.cy, C.drawPile, '남은더미', 0x5a8ac4, 'draw');
    pile(P.rightCx, P.cy, C.discardPile, '사용더미', 0x9a74b0, 'discard');

    for (let i = 0; i < 16; i++) {
      const R = this.cellRect(i);
      const tile = C.board[i];
      if (!tile) continue;
      if (this.hiddenUids.has(tile.uid)) continue;
      const t = this.makeTile(tile.k, R.w);
      t.setPosition(R.cx, R.cy);
      this.tileRoot.add(t);
      this.tiles[tile.uid] = t;
    }

    this.uiRoot.add(UI.label(this, B.x, B.y - 16, '스와이프 = 슬라이드 · 타일 탭 = 설명 · 보드 위쪽 밖으로 드래그 = 발동', 16, '#d8c9a0', { origin: [0, 1], stroke: '#000', strokeW: 3 }));
  }

  /* ── 카드더미 클릭 팝업: 실제 drawPile / discardPile 데이터에서 심볼별 잔여 장수를 센다 ── */
  closeDeckPopup() {
    if (this._deckPopup) { this._deckPopup.destroy(true); this._deckPopup = null; }
  }

  openDeckPopup(kind) {
    this.closeDeckPopup();
    UI.hideTip();
    const C = this.c;
    if (!C) return;
    const cards = kind === 'draw' ? C.drawPile : C.discardPile;
    const counts = { R: 0, T: 0, C: 0, X: 0 };
    (cards || []).forEach(cd => {
      const s = cd && cd.s != null ? String(cd.s) : 'R';
      counts[s] = (counts[s] || 0) + 1;
    });
    const total = (cards || []).length;
    const root = this.add.container(0, 0).setDepth(9500);
    const backdrop = this.add.rectangle(GW / 2, GH / 2, GW, GH, 0x000000, 0.74).setInteractive();
    backdrop.on('pointerdown', () => this.closeDeckPopup());
    root.add(backdrop);

    const px = GW / 2, py = 1130;
    const PW = 800, PH = 700;
    const popKey = '../assets/image/combat/ui/deck_popup.webp';
    if (this.textures.exists(popKey)) {
      root.add(this.add.image(px, py, popKey).setDisplaySize(PW + 60, PH + 60));
    } else {
      const pg = this.add.graphics();
      pg.fillStyle(0x0a1710, 0.98); pg.fillRoundedRect(px - PW / 2, py - PH / 2, PW, PH, 20);
      pg.lineStyle(3, 0xd8b45a, 0.95); pg.strokeRoundedRect(px - PW / 2, py - PH / 2, PW, PH, 20);
      root.add(pg);
    }

    const top = py - PH / 2;
    const isDraw = kind === 'draw';
    root.add(UI.label(this, px, top + 62, isDraw ? '남은 카드 더미' : '사용한 카드 더미', 38, '#f0d489', { origin: [0.5, 0.5], bold: true, serif: true, stroke: '#1a1206', strokeW: 4 }));
    root.add(UI.label(this, px, top + 104, isDraw ? '아래에서 뽑을 카드의 심볼별 장수' : '사용·버려진 카드의 심볼별 장수', 19, '#b9c2cf', { origin: [0.5, 0.5] }));
    const dv = this.add.graphics();
    dv.lineStyle(1.5, 0x8a6a2c, 0.8); dv.lineBetween(px - 320, top + 132, px + 320, top + 132);
    root.add(dv);

    const order = [['R', '사각 룬'], ['T', '삼각 룬'], ['C', '원 룬'], ['X', '저주 카드']];
    const rows = order.filter(o => o[0] !== 'X' || counts.X > 0);
    if (!total) {
      root.add(UI.label(this, px, py - 10, '더미가 비어 있습니다', 28, '#9aa6b8', { origin: [0.5, 0.5], bold: true }));
    } else {
      const rowH = 88, gap = 12;
      const totalRowsH = rows.length * rowH + (rows.length - 1) * gap;
      let ry = py - 8 - totalRowsH / 2 + rowH / 2;
      rows.forEach((o) => {
        const sym = o[0];
        const n = counts[sym] || 0;
        const rg = this.add.graphics();
        rg.fillStyle(0x07130c, 0.9); rg.fillRoundedRect(px - 328, ry - rowH / 2, 656, rowH, 14);
        rg.lineStyle(1.5, 0x8a6a2c, 0.85); rg.strokeRoundedRect(px - 328, ry - rowH / 2, 656, rowH, 14);
        root.add(rg);
        const tkey = this.tileTextureFor(sym);
        if (this.textures.exists(tkey)) root.add(this.add.image(px - 272, ry, tkey).setDisplaySize(70, 70));
        root.add(UI.label(this, px - 212, ry - 15, sym, 30, n ? '#f6d98a' : '#6f7a86', { origin: [0, 0.5], bold: true }));
        root.add(UI.label(this, px - 212, ry + 17, o[1], 17, n ? '#b9c2cf' : '#5d6873', { origin: [0, 0.5] }));
        root.add(UI.label(this, px + 300, ry, String(n), 44, n ? '#fff6dc' : '#5d6873', { origin: [1, 0.5], bold: true, stroke: '#1a1206', strokeW: 4 }));
        root.add(UI.label(this, px + 310, ry + 12, '장', 18, '#b9c2cf', { origin: [0, 0.5] }));
        ry += rowH + gap;
      });
    }

    root.add(UI.label(this, px, py + 232, '총 ' + total + '장', 28, '#f0d489', { origin: [0.5, 0.5], bold: true, stroke: '#1a1206', strokeW: 4 }));

    /* 닫기: 원형 X 버튼(btn_circle) + 하단 닫기 버튼 + 바깥 탭 */
    root.add(UI.circleBtn(this, px + PW / 2 - 46, top + 46, 68, '✕', () => this.closeDeckPopup(), { size: 30 }));
    root.add(UI.btn(this, px - 110, py + PH / 2 - 82, 220, 56, '닫기', () => this.closeDeckPopup(), { size: 22, variant: 'text' }));

    this._deckPopup = root;
  }

  /* ── 5행: 손패 + 턴 종료 ── */
  drawHandRow() {
    const C = this.c;
    const hand = C.hand;
    const y = 1600;
    this.handPos = [];

    this.uiRoot.add(UI.label(this, 26, y - 10, '손패 ' + hand.length + '장 · 슬라이드할 때마다 맨 왼쪽 카드가 보드에 놓입니다', 19, '#f0d489', { bold: true, stroke: '#000', strokeW: 3 }));

    if (C.phase === 'player' && !C.over) {
      /* 보드 하단(최대 y=1572) · 손패 카드(상단 y=1657) · 좌측 손패 안내 라벨과 겹치지 않는 빈 띠에 배치 */
      const eb = UI.btn(this, GW - 244, 1580, 230, 56, '턴 종료 [E]', () => this.onEndTurn(), { size: 21, variant: 'long' });
      this.uiRoot.add(eb);
    }

    const cardY = y + 148;
    const n = hand.length;
    if (!n) {
      this.uiRoot.add(UI.label(this, GW / 2, cardY, '손패가 비었습니다 — 보드 위쪽으로 타일을 끌어 발동하거나 턴을 종료하세요', 21, '#9aa6b8', { origin: [0.5, 0.5] }));
      return;
    }

    const cw = Math.min(132, Math.floor((GW - 60) / n) - 10);
    const ch = 182;
    const totalW = n * cw + (n - 1) * 10;
    const startX = (GW - totalW) / 2 + cw / 2;
    const frameKey = '../assets/image/combat/ui/card_frame.webp';

    hand.forEach((h, i) => {
      const x = startX + i * (cw + 10);
      this.handPos.push({ x: x, y: cardY, w: cw });
      const hsk = this.c.codex[h.s];
      const hsc = hsk ? ENG.schoolOf(hsk.sc) : null;
      const singleSym = (h.s === 'R' || h.s === 'T' || h.s === 'C' || h.s === 'X');
      if (this.textures.exists(frameKey)) {
        this.uiRoot.add(this.add.image(x, cardY, frameKey).setDisplaySize(cw, ch));
      } else {
        const g = this.add.graphics();
        g.fillStyle(0x1b1630, 1); g.fillRoundedRect(x - cw / 2, cardY - ch / 2, cw, ch, 14);
        g.lineStyle(2.5, 0x5a4c8a, 1); g.strokeRoundedRect(x - cw / 2, cardY - ch / 2, cw, ch, 14);
        this.uiRoot.add(g);
      }
      const tkey = this.tileTextureFor(h.s);
      if (singleSym && this.textures.exists(tkey)) {
        const rs = Math.min(cw - 16, 98);
        this.uiRoot.add(this.add.image(x, cardY - 18, tkey).setDisplaySize(rs, rs));
      } else {
        const g2 = this.add.graphics();
        UI.drawRune(g2, h.s, x, cardY - 18, Math.min(cw * 0.62, 84), hsc);
        this.uiRoot.add(g2);
      }
      if (i === 0) {
        const hl = this.add.graphics();
        hl.lineStyle(4, 0xf0d489, 0.95); hl.strokeRoundedRect(x - cw / 2 + 2, cardY - ch / 2 + 2, cw - 4, ch - 4, 12);
        this.uiRoot.add(hl);
        this.uiRoot.add(UI.label(this, x, cardY - ch / 2 + 16, '다음', 13, '#f0d489', { origin: [0.5, 0.5], bold: true, stroke: '#000', strokeW: 3 }));
      }
      this.uiRoot.add(UI.label(this, x, cardY + 66, h.s === 'X' ? '저주(X)' : h.s, 17, h.s === 'X' ? '#ff9a8a' : '#e8d49a', { origin: [0.5, 0.5], bold: true, stroke: '#000', strokeW: 3 }));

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
    card.setPosition(from.x, from.y).setScale(0.52).setDepth(2);
    this.fxRoot.add(card);

    const shadow = this.add.ellipse(from.x, from.y + size * 0.32, size * 0.86, size * 0.3, 0x000000, 0.4).setDepth(1);
    this.fxRoot.add(shadow);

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
            /* 손패 → 보드 착지에는 화면 진동을 넣지 않는다 (진동은 20+ 피해·인피니툼 합성에서만) */
            this.hiddenUids.delete(sp.uid);
            /* fxRoot 의 연출 타일은 제거 — 다음 draw() 가 tileRoot 에 실제 타일을 그린다 */
            if (card && card.active) card.destroy();
            delete this.tiles[sp.uid];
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
      if (i > 1) this.draw();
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
    if (window.CAFX) window.CAFX.sfx('card_play');
    const sp = { uid: card.uid, cell: cell, key: card.s };

    this.busy = true;
    this.hiddenUids.add(sp.uid);
    this.draw();
    this.summonTile(sp, from, () => { this.busy = false; this.draw(); });
  }

  /* ── 사용한 카드더미 → 남은 카드더미 재셔플 연출 ── */
  onReshuffle(n) {
    const P = this.pileGeom();
    const y = P.cy;
    const t = UI.label(this, GW / 2, y - 40,
      '카드더미 재셔플 · ' + n + '장', 26, '#e9d7a8', { origin: [0.5, 0.5], bold: true, stroke: '#000', strokeW: 4 });
    t.setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, y: y - 70, duration: 220, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 320, onComplete: () => t.destroy() });
    for (let i = 0; i < 3; i++) {
      const g = this.add.graphics();
      g.fillStyle(0x8a649a, 0.9);
      g.fillRoundedRect(-26, -34, 52, 68, 8);
      g.lineStyle(2, 0xd8c7f0, 1);
      g.strokeRoundedRect(-26, -34, 52, 68, 8);
      g.x = P.rightCx; g.y = y;
      this.uiRoot.add(g);
      this.tweens.add({
        targets: g, x: P.leftCx, delay: i * 90, duration: 520, ease: 'Cubic.easeInOut',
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
      return;
    }
    const blocked = ((plan && plan.blocked) || this.c.lastBlocked || []).filter(Boolean);
    if (blocked.length) {
      UI.tip(this, GW / 2 - 200, B.y + 120, '이동할 수 없습니다',
        '《' + blocked[0] + '》 심볼은 코덱스에 등록되어 있지 않아 합성되지 않습니다.\n보상에서 해당 조합의 스킬을 등록하면 합칠 수 있습니다.');
    } else {
      UI.tip(this, GW / 2 - 200, B.y + 120, '이동할 수 없습니다', '이 방향으로는 밀 공간도, 합칠 조합도 없습니다.');
    }
  }

  blockedHint(plan) {
    const blocked = ((plan && plan.blocked) || []).filter(Boolean);
    if (!blocked.length) return;
    const B = this.boardGeom();
    UI.tip(this, GW / 2 - 200, B.y + 40, '합성 불가',
      '《' + blocked[0] + '》 심볼은 코덱스에 등록되어 있지 않아 합성되지 않았습니다.\n보상에서 해당 조합의 스킬을 등록하면 합칠 수 있습니다.');
  }

  /* ── 조합 연출: 펀치 + 파티클(티어별) ── */
  mergeFlourish(mg) {
    if (window.CAFX) window.CAFX.sfx('card_merge');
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
    /* 화면 진동은 인피니툼 합성 시에만 */
    if (ENG.isInfinitum(mg.key)) this.cameras.main.shake(90 + tier * 30, 0.004 + tier * 0.0025);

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
      if (this._deckPopup) { down = null; return; }
      if (!this.c || this.c.over || this.c.phase !== 'player' || this.busy) { down = null; return; }
      const idx = this.cellAt(p.x, p.y);
      down = { x: p.x, y: p.y, t: Date.now(), idx: idx };
    });

    this.input.on('pointermove', (p) => {
      if (this._deckPopup) { down = null; return; }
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
      if (this._deckPopup) { down = null; return; }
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
    const ghost = this.makeTile(key, R.w).setPosition(R.cx, R.cy).setDepth(3);
    this.fxRoot.add(ghost);
    this.tweens.add({
      targets: ghost, y: R.cy - 220, scale: 0.55, alpha: 0, angle: 12,
      duration: 260, ease: 'Cubic.easeIn', onComplete: () => ghost.destroy()
    });
    C.fire(idx, tgt);
    if (window.CAFX) window.CAFX.sfx('spell_cast');
  }

  onEndTurn() {
    /* pointerup 핸들러 안에서 endTurn() 을 동기 실행하면 render()→uiRoot 파괴가 Phaser 입력 루프 도중 끼어든다.
     * 다음 틱으로 미뤄 호출한다. */
    this.time.delayedCall(0, () => {
      if (this.c && this.c.phase === 'player' && !this.c.over && !this.busy) this.c.endTurn();
    });
  }

  /* ── 이펙트: 고전 포켓몬식 공격 돌진 · 피격 점등/떨림 · 파티클 ── */
  /* 제자리에서 상대 방향으로 짧게(≈34px) 튀어나갔다가 부드럽게 원위치로 복귀 */
  _lunge(im, flag, dir, dist) {
    if (!im || !im.active) return;
    const token = (this._fxSeq = (this._fxSeq || 0) + 1);
    this._anim[flag] = token;
    const bx = im._baseX != null ? im._baseX : im.x;
    const by = im._baseY != null ? im._baseY : im.y;
    im.x = bx; im.y = by;
    this.tweens.add({
      targets: im, x: bx + dir * (dist || 34), duration: 90, ease: 'Cubic.easeOut',
      onComplete: () => {
        if (!im.active) { if (this._anim[flag] === token) delete this._anim[flag]; return; }
        this.tweens.add({
          targets: im, x: bx, duration: 155, ease: 'Cubic.easeIn',
          onComplete: () => {
            if (im.active) { im.x = bx; im.y = by; }
            if (this._anim[flag] === token) delete this._anim[flag];
          }
        });
      }
    });
  }

  /* 피격: 붉은 점등(≈165ms) + 좌우 떨림(≈8px, 4회 왕복) */
  _hitReact(im, flag, color) {
    if (!im || !im.active) return;
    const token = (this._fxSeq = (this._fxSeq || 0) + 1);
    this._anim[flag] = token;
    const col = color || 0xff4d4d;
    const bx = im._baseX != null ? im._baseX : im.x;
    const by = im._baseY != null ? im._baseY : im.y;
    this.tweens.killTweensOf(im);
    im.x = bx; im.y = by;
    im.setTint(col);
    this.tweens.add({
      targets: im, x: bx + 8, duration: 32, yoyo: true, repeat: 3, ease: 'Sine.easeInOut',
      onComplete: () => { if (im.active) { im.x = bx; im.y = by; } }
    });
    this.tweens.addCounter({
      from: 0, to: 1, duration: 165,
      onUpdate: (tw) => {
        if (!im.active) return;
        const p = tw.getValue();
        im.setTint(p < 0.35 ? 0xff8080 : (p < 0.68 ? 0xffd2c4 : col));
      },
      onComplete: () => {
        if (im.active) im.clearTint();
        if (this._anim[flag] === token) delete this._anim[flag];
      }
    });
  }

  /* 20 이상 피해에만 화면 진동 */
  _shakeByDamage(un) {
    if (un < 20) return;
    const mag = Math.min(0.012, 0.005 + un * 0.00016);
    this.cameras.main.shake(150, mag);
  }

  fxRing(x, y, col, r0, r1, dur) {
    const g = this.add.graphics().setDepth(8720);
    const st = { r: r0, a: 0.95 };
    const draw = () => {
      g.clear();
      g.lineStyle(6, col, st.a); g.strokeCircle(x, y, st.r);
      g.lineStyle(2, 0xffffff, st.a * 0.8); g.strokeCircle(x, y, st.r * 0.82);
    };
    draw();
    this.tweens.add({
      targets: st, r: r1, a: 0, duration: dur || 380, ease: 'Cubic.easeOut',
      onUpdate: draw, onComplete: () => g.destroy()
    });
  }

  /* 마법 파편 파티클 버스트 (10~18개, 300~500ms 페이드아웃) */
  fxBurst(x, y, col, count) {
    const c = col || 0xffd27a;
    const em = this.add.particles(x, y, 'dust', {
      speed: { min: 90, max: 270 },
      angle: { min: 0, max: 360 },
      lifespan: { min: 280, max: 480 },
      scale: { start: 0.52, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [c, 0xffffff, c],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(8750);
    em.explode(count || 14);
    this.fxRing(x, y, c, 22, 92, 330);
    this.time.delayedCall(620, () => { if (em && em.active) em.destroy(); });
  }

  /* 공격 주문 궤적: 지팡이끝 → 대상으로 짧은 마법 섬광이 날아간다 */
  fxBolt(x1, y1, x2, y2, col) {
    const c = col || 0xffe08a;
    const g = this.add.graphics().setDepth(8740);
    const dot = this.add.circle(x1, y1, 11, c, 0.95).setDepth(8741).setBlendMode(Phaser.BlendModes.ADD);
    const st = { t: 0 };
    this.tweens.add({
      targets: st, t: 1, duration: 150, ease: 'Cubic.easeIn',
      onUpdate: () => {
        const px = x1 + (x2 - x1) * st.t, py = y1 + (y2 - y1) * st.t;
        dot.setPosition(px, py);
        g.clear();
        const t0 = Math.max(0, st.t - 0.45), t1 = Math.max(0, st.t - 0.30);
        g.lineStyle(6, c, 0.85 * (1 - st.t * 0.25));
        g.lineBetween(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0, px, py);
        g.lineStyle(2, 0xffffff, 0.9 * (1 - st.t * 0.25));
        g.lineBetween(x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1, px, py);
      },
      onComplete: () => { g.destroy(); dot.destroy(); }
    });
  }

  fxPlayerCast(tgt) {
    const im = this.actorPlayer;
    if (im && im.active) this._lunge(im, 'player', 1, 34);
    const es = this.c && this.c.aliveEnemies ? this.c.aliveEnemies() : [];
    const t = (tgt && !tgt.dead) ? tgt : es[0];
    const tx = (t && t._x) || 760, ty = (t && t._y) || 528;
    this.fxBolt(312, 500, tx, ty, 0xffe08a);
  }

  /* 방어 카드 사용: 은청색·금빛 보호막 링 확산 + 잔잔한 반짝임 */
  fxPlayerGuard() {
    const cx = 205, cy = PLAYER_GROUND_Y - 100;
    this.fxRing(cx, cy, 0x9fd8ff, 42, 152, 430);
    this.fxRing(cx, cy, 0xffe08a, 30, 126, 490);
    const em = this.add.particles(cx, cy, 'dust', {
      x: { min: -72, max: 72 }, y: { min: -130, max: 130 },
      speed: { min: 10, max: 46 },
      angle: { min: 250, max: 290 },
      lifespan: { min: 300, max: 500 },
      scale: { start: 0.24, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: [0xbfe6ff, 0xffe9a8, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(8730);
    em.explode(12);
    this.time.delayedCall(640, () => { if (em && em.active) em.destroy(); });
  }

  fxEnemyAttack(e) {
    const im = this.actorEnemies[e.uid];
    if (!im || !im.active) return;
    this._lunge(im, e.uid, -1, 34);
  }

  fxDamageEnemy(e, un, blocked) {
    const x = e._x || 700, y = e._y || 528;
    if (un > 0) EFX.float(this, x, y - 30, un, '#ff9a8a', 40);
    if (blocked > 0) EFX.float(this, x + 54, y + 10, '방어', '#8fc8f0', 22);
    if (un > 0 || blocked > 0) {
      this.fxBurst(x, y, un > 0 ? 0xffd27a : 0x8fc8f0, un > 0 ? 16 : 9);
      const im = this.actorEnemies[e.uid];
      this._hitReact(im, e.uid, un > 0 ? 0xff4d4d : 0x7fb8ff);
    }
    this._shakeByDamage(un);
  }

  fxDamagePlayer(un, blocked) {
    if (un > 0) EFX.float(this, 205, 500, un, '#ff6b5a', 42);
    if (blocked > 0) EFX.float(this, 280, 540, '방어', '#8fc8f0', 22);
    if (un > 0 || blocked > 0) {
      this.fxBurst(205, PLAYER_GROUND_Y - 100, un > 0 ? 0xff6b5a : 0x8fc8f0, un > 0 ? 14 : 8);
      this._hitReact(this.actorPlayer, 'player', un > 0 ? 0xff4d4d : 0x7fb8ff);
    }
    this._shakeByDamage(un);
  }

  _report(win, extra) {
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
    if (extra && typeof extra === 'object') Object.assign(payload, extra);
    try { parent.postMessage(payload, '*'); } catch (e) {}
    return true;
  }

  onVictory() {
    if (window.CAFX) window.CAFX.finishBattle(true);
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
        if (rr.bossEvent) {
          /* 보스 adv 이벤트의 전투: 보상 화면을 거쳐 부모가 이벤트 승리 분기(보상·연출)를 이어 가게 한다 */
          rr.directFight = false; rr.busy = true;
          window.__rewardResumeRegion = true;
          this.scene.start('Reward', { enc: this.enc });
          return;
        }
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
    /* 결투 클럽 토너먼트 · 지하 투기장: 모험모드 전투 승리처럼 인벤토리 보유 주문 3택 1 보상 화면을 거친다 */
    if (q.embed && (q.mode === 'duel_tourney' || q.mode === 'arena')) {
      const cands = (typeof ENG.skillPool === 'function') ? ENG.skillPool(1) : [];
      if (cands.length) {
        this.scene.start('Reward', { enc: this.enc, duelReward: true });
      } else {
        /* 보상 후보가 될 보유 주문이 없으면 카드 보상만 건너뛰고 승리 보고 */
        this._report(true, { pickedCard: null, codexExtra: duelCodexExtra() });
      }
      return;
    }
    if (this._report(true)) return;
    if (RUN.floor >= 15) this.scene.start('GameOver');
    else this.scene.start('Reward', { enc: this.enc });
  }

  onDeath() {
    if (window.CAFX) window.CAFX.finishBattle(false);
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
