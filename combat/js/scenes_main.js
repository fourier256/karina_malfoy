/* ════════ 씬들 (1080x1920 세로 · 보상 택1 · 상점 카드제거 없음) ════════ */
const ENCOUNTERS = {
  easy: [
    [{ id: 'CULTIST' }],
    [{ id: 'JAWWORM' }],
    [{ id: 'ACIDSLIME_M' }, { id: 'SPIKESLIME_S' }],
    [{ id: 'FUZZYLOUSENORMAL', dmg: 9 }, { id: 'FUZZYLOUSEDEFENSIVE', dmg: 11 }],
    [{ id: 'SLAVERBLUE' }],
    [{ id: 'FUNGIBEAST' }, { id: 'FUNGIBEAST' }]
  ],
  hard: [
    [{ id: 'ACIDSLIME_L' }],
    [{ id: 'GREMLINWARRIOR' }, { id: 'GREMLINTHIEF' }],
    [{ id: 'SLAVERBLUE' }, { id: 'SLAVERRED' }],
    [{ id: 'LOOTER' }, { id: 'FUZZYLOUSENORMAL', dmg: 11 }],
    [{ id: 'GREMLINFAT' }, { id: 'GREMLINWIZARD' }, { id: 'GREMLINWARRIOR' }]
  ],
  elite: [
    [{ id: 'GREMLINNOB' }],
    [{ id: 'LAGAVULIN' }],
    [{ id: 'SENTRY' }, { id: 'SENTRY' }, { id: 'SENTRY' }]
  ],
  boss: [
    [{ id: 'THEGUARDIAN' }],
    [{ id: 'HEXAGHOST' }],
    [{ id: 'SLIMEBOSS' }]
  ]
};

/* ── 타이틀 ── */
class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }
  preload() {
    const box = this.add.graphics();
    box.fillStyle(0x1a1216, 1); box.fillRoundedRect(GW / 2 - 260, GH / 2 - 14, 520, 28, 14);
    const fill = this.add.graphics();
    const t = UI.label(this, GW / 2, GH / 2 - 58, '에셋 불러오는 중...', 24, '#d8c49a', { origin: [0.5, 0.5] });
    this.load.on('progress', (v) => {
      fill.clear(); fill.fillStyle(0xb0673f, 1);
      fill.fillRoundedRect(GW / 2 - 256, GH / 2 - 10, 512 * v, 20, 10);
      t.setText('에셋 불러오는 중... ' + Math.round(v * 100) + '%');
    });
    this.load.on('complete', () => { box.destroy(); fill.destroy(); t.destroy(); });
    /* 지역 '선택' 화면(adventure)만 Graphics 로만 그린다 → 그때만 프리로드를 건너뛴다.
       지역 런(region)·결투(duel)는 전투 씬이 슬더스 아트를 쓰므로 반드시 전부 로드한다.
       (여기서 region 까지 건너뛰면 적·플레이어 텍스처가 없어 도형 목업으로 떨어진다) */
    var _q = window.COMBAT_PARAMS || {};
    var _needArt = !(_q && _q.mode === 'adventure');
    /* 같은 텍스처 키를 두 번 큐에 넣지 않는다(ASSETS 와 아래 수동 목록이 겹칠 수 있음) */
    var _queued = {};
    var _scene = this;
    var _one = function (k) {
      if (!k || _queued[k]) return;
      _queued[k] = 1;
      if (!_scene.textures.exists(k)) _scene.load.image(k, k);
    };
    if (_q && _q.mode === 'region') {
      var _mi = ['MonsterMapIcon', 'EventMapIcon', 'EliteMapIcon', 'RestMapIcon', 'ShopMapIcon', 'ChestMapIcon', 'BossMapIcon'];
      for (var _mj = 0; _mj < _mi.length; _mj++) {
        _one('assets/image/enemies/normal/' + _mi[_mj] + '.png');
      }
    }
    var _list = (window.ASSETS || []);
    var _cap = _needArt ? _list.length : 0;
    var _mx = /[?&]maxassets=(\d+)/.exec(location.search);
    if (_mx) _cap = Math.min(_cap, Number(_mx[1]));
    if (/[?&]noload=1/.test(location.search)) _cap = 0;
    for (var _i = 0; _i < _cap; _i++) { _one(_list[_i]); }
    /* ── 모험모드 비주얼 업그레이드 에셋: 본게임 UI 버튼 · 4지역 아레나 · 보드+손패 통짜 프레임 · 타일 ── */
    var _uiNew = [
      'assets/image/ui/board_hand_frame.png',
      'assets/image/ui/card_frame.png', 'assets/image/ui/deck_popup.png',
      'assets/image/ui/tile_R.png', 'assets/image/ui/tile_T.png', 'assets/image/ui/tile_C.png',
      'assets/image/ui/tile_X.png', 'assets/image/ui/tile_O.png', 'assets/image/ui/tile_frame_gold.png',
      'assets/image/ui/btn_long.png', 'assets/image/ui/btn_long_push.png',
      'assets/image/ui/btn_text.png', 'assets/image/ui/btn_text_push.png',
      'assets/image/ui/btn_dialog.png', 'assets/image/ui/btn_dialog_push.png',
      'assets/image/ui/btn_circle.png', 'assets/image/ui/btn_circle_pushed.png',
      'assets/image/arena/arena_south.png', 'assets/image/arena/arena_east.png',
      'assets/image/arena/arena_north.png', 'assets/image/arena/arena_west.png'
    ];
    for (var _ui = 0; _ui < _uiNew.length; _ui++) { _one(_uiNew[_ui]); }
    /* 버튼 3-슬라이스용 원본 텍스처 키(ui_btn_*)는 UI._ensureSlice 가 파일에서 직접 읽는다 */
    var _uiKeys = {
      ui_btn_long: 'assets/image/ui/btn_long.png', ui_btn_long_push: 'assets/image/ui/btn_long_push.png',
      ui_btn_text: 'assets/image/ui/btn_text.png', ui_btn_text_push: 'assets/image/ui/btn_text_push.png',
      ui_btn_dialog: 'assets/image/ui/btn_dialog.png', ui_btn_dialog_push: 'assets/image/ui/btn_dialog_push.png',
      ui_btn_circle: 'assets/image/ui/btn_circle.png', ui_btn_circle_push: 'assets/image/ui/btn_circle_pushed.png'
    };
    for (var _bk in _uiKeys) {
      if (!this.textures.exists(_bk)) this.load.image(_bk, _uiKeys[_bk]);
    }
    /* 카드 효과·툴팁 JSON */
    this.load.json('cardsdata', 'data/cards.json');
    this.load.json('tipsdata', 'data/tooltips.json');
  }
  create() {
    const cd = this.cache.json.get('cardsdata');
    const td = this.cache.json.get('tipsdata');
    if (cd) ENG.initCards(cd, td);
    else console.error('[cards] data/cards.json 로드 실패');
    /* ── 임베드 모드: 타이틀을 건너뛰고 요청된 전투로 바로 진입 ── */
/* scenes_main.js 수정 1: TitleScene.prototype.create 안의 if (window.COMBAT_PARAMS) 블록 교체 */
    if (window.COMBAT_PARAMS) {
      const q = window.COMBAT_PARAMS;
      RUN = ENG.newRun(); // 항상 starterCodex 기본 마법 세트로 고정 시작!
      if (q.hp) { RUN.maxhp = q.hp; RUN.hp = q.hp; }
      if (q.gold != null) RUN.gold = q.gold;
      (q.relics || []).forEach(id => { if (RUN.relics.indexOf(id) < 0) RUN.relics.push(id); });
      (q.codex || []).forEach(id => ENG.registerCodex(id));

      const sm = this.scene.manager;
      if (!sm.getScene('Draft') && typeof DraftScene === 'function') {
        sm.add('Draft', DraftScene, false);
      }

      if (q.mode === 'adventure' && typeof window.RegionScene === 'function') {
        if (!sm.getScene('Region')) sm.add('Region', window.RegionScene, false);
        this.scene.start('Region');
        return;
      }

      const nextKey = (q.mode === 'region' && typeof window.RegionRunScene === 'function') ? 'RegionRun' : 'Combat';
      const nextData = nextKey === 'Combat' ? { enc: q.enc || { enemies: [{ id: 'CULTIST' }] }, embed: true } : {};
      if (nextKey === 'RegionRun' && !sm.getScene('RegionRun')) {
        sm.add('RegionRun', window.RegionRunScene, false);
      }

      const picks = Math.max(0, Math.min(4, Number(q.draft) || 0));
      if (picks > 0 && ENG.skillPool(1).length > 0) {
        this.scene.start('Draft', { total: picks, step: 1, nextScene: nextKey, nextData: nextData });
        return;
      }

      this.scene.start(nextKey, nextData);
      return;
    }
    const g = this.add.graphics();
    g.fillGradientStyle(0x1a0e0c, 0x1a0e0c, 0x06070b, 0x06070b, 1);
    g.fillRect(0, 0, GW, GH);

    const k = 'assets/image/characters/illustration/karina_malfoy.png';
    if (this.textures.exists(k)) {
      const im = this.add.image(GW / 2, 900, k);
      im.setScale(Math.min(560 / im.width, 600 / im.height));
    }

    UI.label(this, GW / 2, 236, 'KARINA MALFOY', 72, '#e8d7b0', { origin: [0.5, 0.5], bold: true, serif: true, shadow: true });
    UI.label(this, GW / 2, 322, 'CODEX · SLYTHERIN DUELIST', 30, '#b0673f', { origin: [0.5, 0.5], bold: true });
    UI.label(this, GW / 2, 380, '2048 심볼 조합 × 마법 결투', 22, '#98a4b8', { origin: [0.5, 0.5] });

    UI.btn(this, GW / 2 - 200, 1330, 400, 88, '게임 시작', () => {
      RUN = ENG.newRun();
      RUN.map = MAPGEN.build(RUN.rng);
      this.scene.start('Map');
    }, { size: 30 });

    UI.label(this, GW / 2, 1470, '보드 스와이프로 심볼 조합 · 타일을 보드 위쪽 밖으로 끌어 발동', 20, '#7d889c', { origin: [0.5, 0.5] });
    UI.label(this, GW / 2, 1740, 'Slay the Spire 팬 제작 비상업 데모 · Mega Crit 저작물 에셋 사용', 15, '#5f6a7d', { origin: [0.5, 0.5] });
  }
}

/* ── 맵 ── */
class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }
  create() {
    this.bg();
    this.root = this.add.container(0, 0);
    this.draw();
  }
  bg() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x14110c, 0x14110c, 0x070604, 0x070604, 1);
    g.fillRect(0, 0, GW, GH);
    const PX0 = 40, PX1 = GW - 40;
    g.fillStyle(0xc6bda9, 1); g.fillRoundedRect(PX0, 148, PX1 - PX0, GH - 250, 16);
    g.lineStyle(4, 0x4b3f2c, 0.9); g.strokeRoundedRect(PX0, 148, PX1 - PX0, GH - 250, 16);
  }
  draw() {
    if (this.root) this.root.destroy(true);
    this.root = this.add.container(0, 0);
    this.root.add(UI.topBar(this));

    const M = RUN.map;
    this.root.add(UI.label(this, GW / 2, 162, '1막 · 첨탑의 밑바닥', 34, '#3d3423', { origin: [0.5, 0], bold: true, serif: true }));

    const x0 = 120, x1 = GW - 120;
    const y0 = GH - 190, y1 = 300;
    const px = (x) => x0 + (x / (M.W - 1)) * (x1 - x0);
    const py = (y) => y0 - (y / (M.H - 1)) * (y0 - y1);
    const jitter = (n) => ((n.id * 37) % 13 - 6) * 1.8;

    const g = this.add.graphics();
    const cur = RUN.node;
    const reach = this.reachable();
    const reachIds = reach.map(n => n.id);

    for (let y = 0; y < M.H; y++) {
      for (let x = 0; x < M.W; x++) {
        const n = M.grid[y][x];
        if (!n) continue;
        (n.links || []).forEach(id => {
          const nx = id % M.W, ny = Math.floor(id / M.W);
          const ax = px(x) + jitter(n), ay = py(y);
          const bx = px(nx) + jitter(M.grid[ny][nx]), by = py(ny);
          const live = cur && (cur.id === n.id || reachIds.indexOf(id) >= 0);
          g.lineStyle(live ? 4 : 2.5, live ? 0x8a6a1c : UI.col.ink, live ? 0.95 : 0.4);
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.strokePath();
        });
      }
    }
    this.root.add(g);

    for (let y = 0; y < M.H; y++) {
      for (let x = 0; x < M.W; x++) {
        const n = M.grid[y][x];
        if (!n) continue;
        const X = px(x) + jitter(n), Y = py(y);
        const t = MAPGEN.TYPES[n.type] || MAPGEN.TYPES.MONSTER;
        const isReach = reachIds.indexOf(n.id) >= 0;
        const visited = RUN.cleared.indexOf(n.id) >= 0;
        const isCur = cur && cur.id === n.id;
        const isBoss = n.type === 'BOSS';
        const sz = isBoss ? 88 : 54;

        if (isReach) {
          const rg = this.add.graphics();
          rg.fillStyle(0xf0d489, 0.3); rg.fillCircle(X, Y, isBoss ? 56 : 36);
          rg.lineStyle(3, 0x8a6a1c, 0.95); rg.strokeCircle(X, Y, isBoss ? 56 : 36);
          this.root.add(rg);
        }
        if (t.img && this.textures.exists(t.img)) {
          const im = this.add.image(X, Y, t.img);
          im.setScale(sz / Math.max(im.width, im.height));
          im.setAlpha(visited && !isCur ? 0.4 : (isReach || isCur || isBoss) ? 1 : 0.62);
          this.root.add(im);
        } else {
          const cg = this.add.graphics();
          cg.fillStyle(t.col, 1); cg.fillCircle(X, Y, sz / 2);
          this.root.add(cg);
        }
        if (isReach) {
          const z = this.add.zone(X, Y, 86, 86).setInteractive({ useHandCursor: true });
          z.on('pointerdown', () => this.enter(n));
          this.root.add(z);
        }
      }
    }

    const legend = ['MONSTER', 'ELITE', 'EVENT', 'REST', 'SHOP', 'TREASURE', 'BOSS'];
    legend.forEach((k, i) => {
      const lx = 82 + i * 140, ly = GH - 56;
      const t = MAPGEN.TYPES[k];
      if (t.img && this.textures.exists(t.img)) {
        const im = this.add.image(lx - 26, ly, t.img);
        im.setScale(28 / Math.max(im.width, im.height));
        this.root.add(im);
      }
      this.root.add(UI.label(this, lx - 6, ly, t.n, 15, '#c9b98f', { origin: [0, 0.5] }));
    });
  }

  reachable() {
    const M = RUN.map;
    if (!RUN.node) {
      const out = [];
      for (let x = 0; x < M.W; x++) if (M.grid[0][x]) out.push(M.grid[0][x]);
      return out;
    }
    const out = [];
    (RUN.node.links || []).forEach(id => {
      const n = MAPGEN.nodeById(M, id);
      if (n) out.push(n);
    });
    return out;
  }

  enter(n) {
    const prev = RUN.node;
    RUN.node = n;
    if (RUN.cleared.indexOf(n.id) < 0) RUN.cleared.push(n.id);
    RUN.floor = Math.max(RUN.floor, n.y + 1);

    switch (n.type) {
      case 'MONSTER': {
        const pool = n.y < 6 ? ENCOUNTERS.easy : ENCOUNTERS.hard;
        const enc = pool[Math.floor(RUN.rng() * pool.length)];
        this.scene.start('Combat', { enc: { enemies: enc, kind: 'normal' } });
        break;
      }
      case 'ELITE': {
        const enc = ENCOUNTERS.elite[Math.floor(RUN.rng() * ENCOUNTERS.elite.length)];
        this.scene.start('Combat', { enc: { enemies: enc, kind: 'elite' } });
        break;
      }
      case 'BOSS': {
        const enc = ENCOUNTERS.boss[Math.floor(RUN.rng() * ENCOUNTERS.boss.length)];
        this.scene.start('Combat', { enc: { enemies: enc, kind: 'boss' } });
        break;
      }
      case 'REST': this.scene.start('Rest'); break;
      case 'SHOP': this.scene.start('Shop'); break;
      case 'TREASURE': this.scene.start('Chest'); break;
      case 'EVENT': this.scene.start('Event'); break;
      default:
        if (prev) RUN.node = n;
        this.draw();
    }
  }
}

/* ── 전투 보상: 골드 자동 → 제안 중 1개 선택 → 즉시 맵 복귀 ── */
/* 보상 화면 종료: 지역 '이벤트 노드' 전투였다면 부모에 결과를 통지한 뒤 지역 맵으로 돌아간다 */
function leaveReward(scene) {
  if (window.__rewardResumeRegion) {
    window.__rewardResumeRegion = false;
    try {
      parent.postMessage({ type: 'region_fight_result', win: true, hp: RUN.hp, maxhp: RUN.maxhp }, '*');
    } catch (e) {}
  }
  scene.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map');
}

/* ── 코덱스 심볼 교체 확인 팝업 ──
 * 선택한 주문의 심볼(RR 등) 슬롯에 이미 다른 주문이 있으면 바로 덮어쓰지 않고 응/아니 를 묻는다. */
function confirmCodexReplace(scene, sk, onYes, onNo) {
  const old = RUN.codex[sk.s] || {};
  const ov = scene.add.container(0, 0).setDepth(9600);
  /* 뒤의 보상 카드가 눌리지 않게 입력을 막는 어두운 배경 */
  const shade = scene.add.rectangle(GW / 2, GH / 2, GW, GH, 0x000000, 0.78).setInteractive();
  ov.add(shade);
  const px = GW / 2, py = GH / 2, PW = 880, PH = 540;
  const pg = scene.add.graphics();
  pg.fillStyle(0x08150f, 0.98); pg.fillRoundedRect(px - PW / 2, py - PH / 2, PW, PH, 22);
  pg.lineStyle(3, 0xc8a45a, 0.95); pg.strokeRoundedRect(px - PW / 2, py - PH / 2, PW, PH, 22);
  pg.lineStyle(1, 0x5a4520, 0.9); pg.strokeRoundedRect(px - PW / 2 + 8, py - PH / 2 + 8, PW - 16, PH - 16, 16);
  ov.add(pg);
  ov.add(UI.label(scene, px, py - PH / 2 + 52, '코덱스 주문 교체', 34, '#f0d489', { origin: [0.5, 0.5], bold: true, serif: true }));
  ov.add(UI.label(scene, px, py - 120,
    '[' + sk.s + '] 슬롯에 이미 [' + old.n + (old.up ? '+' : '') + '] 주문이 있어요.', 25, '#edf2fa',
    { origin: [0.5, 0.5], bold: true, align: 'center', wrap: PW - 90 }));
  ov.add(UI.label(scene, px, py - 46,
    '[' + sk.n + '] 주문으로 교체할까요?' + (old.up ? '\n(강화된 주문은 교체하면 강화가 사라집니다)' : ''), 22, '#cfd8e6',
    { origin: [0.5, 0.5], align: 'center', wrap: PW - 90 }));
  const yes = UI.btn(scene, px - 320, py + 96, 280, 100, '응', () => { ov.destroy(true); onYes(); }, { size: 34, variant: 'dialog' });
  const no = UI.btn(scene, px + 40, py + 96, 280, 100, '아니', () => { ov.destroy(true); if (onNo) onNo(); }, { size: 34, variant: 'dialog' });
  ov.add(yes); ov.add(no);
  return ov;
}

class RewardScene extends Phaser.Scene {
  constructor() { super('Reward'); }
  init(d) { this.enc = (d && d.enc) || {}; }
  create() {
    const kind = this.enc.kind || 'normal';
    const gold = kind === 'boss' ? 95 + Math.floor(RUN.rng() * 20)
      : kind === 'elite' ? 45 + Math.floor(RUN.rng() * 20)
        : 18 + Math.floor(RUN.rng() * 15);
    ENG.gainGold(gold);

    const g = this.add.graphics();
    g.fillGradientStyle(0x14110c, 0x14110c, 0x06070b, 0x06070b, 1);
    g.fillRect(0, 0, GW, GH);

    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.label(this, GW / 2, 176, '전투 승리', 44, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    root.add(UI.label(this, GW / 2, 254, '골드 +' + gold + ' (자동 획득) · 아래에서 보상 1개를 선택하세요', 22, '#cfd8e6', { origin: [0.5, 0], bold: true }));

    /* 제안: 코덱스 스킬 2 + (엘리트/보스면 유물 1) */
    const opts = [];
    const pool = ENG.skillPool(2);
    pool.forEach(sk => opts.push({ type: 'skill', sk: sk }));
    if (kind === 'elite' || kind === 'boss') {
      const relPool = Object.keys(ENG.RELIC_EFFECTS).filter(id => RUN.relics.indexOf(id) < 0 && ((STS.relics[id] || {}).img && this.textures.exists(STS.relics[id].img)));
      if (relPool.length) opts.push({ type: 'relic', rid: relPool[Math.floor(RUN.rng() * relPool.length)] });
    }
    /* 안전망: 어떤 경우에도 보상 칸이 비지 않도록 보충 — 단, 아직 배우지 않은 주문(_ALL_SKILLS)은 절대 넣지 않는다 */
    if (!opts.length) {
      const inCodex = {};
      Object.keys(RUN.codex).forEach(k => { inCodex[RUN.codex[k].i] = 1; });
      const sk = (ENG.SKILLS || []).filter(s => !s.inf && s.ra !== 'B' && !inCodex[s.i])[0];
      if (sk) opts.push({ type: 'skill', sk: sk });
    }
    if (!opts.length) {
      const relAll = Object.keys(ENG.RELIC_EFFECTS || {}).filter(id => RUN.relics.indexOf(id) < 0);
      if (relAll.length) opts.push({ type: 'relic', rid: relAll[Math.floor(RUN.rng() * relAll.length)] });
    }

    const n = opts.length;
    const w = n === 1 ? 420 : n === 2 ? 340 : 300;
    const gap = 26;
    const totalW = n * w + (n - 1) * gap;
    const startX = (GW - totalW) / 2 + w / 2;
    const cy = 640;

    opts.forEach((o, i) => {
      const x = startX + i * (w + gap);
      if (o.type === 'skill') {
        const card = UI.codexCard(this, o.sk, { w: w, h: 420, ds: 19 });
        card.setPosition(x, cy);
        root.add(card);
      } else {
        const r = ENG.relicInfo(o.rid);
        const cg = this.add.graphics();
        cg.fillStyle(0x08150f, 1); cg.fillRoundedRect(x - w / 2, cy - 210, w, 420, 16);
        cg.lineStyle(2.5, 0xc8a45a, 0.95); cg.strokeRoundedRect(x - w / 2, cy - 210, w, 420, 16);
        cg.lineStyle(1, 0x5a4520, 0.9); cg.strokeRoundedRect(x - w / 2 + 7, cy - 203, w - 14, 406, 11);
        root.add(cg);
        if (r.img && this.textures.exists(r.img)) {
          const im = this.add.image(x, cy - 100, r.img);
          im.setScale(Math.min(150 / im.width, 150 / im.height));
          root.add(im);
        }
        root.add(UI.label(this, x, cy + 10, r.n, 26, '#f0d489', { origin: [0.5, 0.5], bold: true }));
        root.add(UI.label(this, x, cy + 60, '유물', 18, '#b8c0cc', { origin: [0.5, 0.5], bold: true }));
        root.add(UI.label(this, x, cy + 110, r.desc || '', 17, '#dfe4ee', { origin: [0.5, 0], wrap: w - 40, align: 'center' }));
      }
      const z = this.add.zone(x, cy, w, 430).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => {
        if (o.type === 'skill') {
          if (this._confirming) return;
          const old = RUN.codex[o.sk.s];
          if (old && old.i !== o.sk.i) {
            /* 같은 심볼에 다른 주문이 이미 있으면 응/아니 확인 팝업 */
            this._confirming = true;
            confirmCodexReplace(this, o.sk,
              () => { if (window.__grantCardReward) window.__grantCardReward(o.sk.i); else ENG.registerCodex(o.sk.i); leaveReward(this); },
              () => { this._confirming = false; });
            return;
          }
          /* 모험 모드에서도 보상 카드가 이번 런 RUN.codex 에 반영되도록 일괄 처리 */
          if (window.__grantCardReward) window.__grantCardReward(o.sk.i);
          else ENG.registerCodex(o.sk.i);
        } else {
          RUN.relics.push(o.rid); ENG.relicOnPickup(o.rid);
          if (window.__notifyRelic) window.__notifyRelic(o.rid);
        }
        leaveReward(this);
      });
      root.add(z);
    });

    root.add(UI.btn(this, GW / 2 - 160, 940, 320, 76, '건너뛰기', () => leaveReward(this), { size: 24 }));
  }
}

/* ── 상점: 코덱스 스킬 등록 + 유물/물약 (카드 제거 없음) ── */
class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }
  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x14110c, 0x14110c, 0x06070b, 0x06070b, 1);
    g.fillRect(0, 0, GW, GH);

    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.label(this, GW / 2, 166, '상점 · 코덱스 스킬 등록', 36, '#f0d489', { origin: [0.5, 0], bold: true }));
    root.add(UI.label(this, GW / 2, 216, '같은 심볼의 스킬을 사면 기존 스킬이 교체됩니다', 19, '#98a4b8', { origin: [0.5, 0], bold: true }));

    const skills = ENG.skillPool(3);
    skills.forEach((sk, i) => {
      const price = sk.ra === 'R' ? 140 : sk.ra === 'U' ? 95 : 55;
      const x = 200 + i * 340, y = 520;
      const card = UI.codexCard(this, sk, { w: 300, h: 400, ds: 18 });
      card.setPosition(x, y);
      root.add(card);
      const b = UI.btn(this, x - 92, y + 226, 184, 54, price + ' G', () => {
        if (RUN.gold < price) { UI.tip(this, x - 160, y - 200, '골드 부족', '필요 골드: ' + price + ' / 보유: ' + RUN.gold); return; }
        if (this._confirming) return;
        const old = RUN.codex[sk.s];
        const doBuy = () => {
          ENG.gainGold(-price);
          if (window.__grantCardReward) window.__grantCardReward(sk.i);
          else ENG.registerCodex(sk.i);
          this.scene.start('Shop');
        };
        if (old && old.i !== sk.i) {
          this._confirming = true;
          confirmCodexReplace(this, sk, doBuy, () => { this._confirming = false; });
          return;
        }
        doBuy();
      }, { size: 22 });
      root.add(b);
    });

    /* 유물 2종 */
    const relPool = Object.keys(ENG.RELIC_EFFECTS).filter(id => RUN.relics.indexOf(id) < 0 && (window.__REGION_RUN || ((STS.relics[id] || {}).img && this.textures.exists(STS.relics[id].img))));
    const pickedRelics = [];
    for (let i = 0; i < 2 && relPool.length > pickedRelics.length; i++) {
      const avail = relPool.filter(id => pickedRelics.indexOf(id) < 0);
      if (!avail.length) break;
      const rid = avail[Math.floor(RUN.rng() * avail.length)];
      pickedRelics.push(rid);
      const r = ENG.relicInfo(rid);
      const price = 150 + Math.floor(RUN.rng() * 60);
      const x = 300 + i * 300, y = 1100;
      const cg = this.add.graphics();
      cg.fillStyle(0x08150f, 1); cg.fillRoundedRect(x - 130, y - 110, 260, 220, 14);
      cg.lineStyle(2.5, 0xc8a45a, 0.95); cg.strokeRoundedRect(x - 130, y - 110, 260, 220, 14);
      root.add(cg);
      if (r.img && this.textures.exists(r.img)) {
        const im = this.add.image(x, y - 44, r.img);
        im.setScale(Math.min(80 / im.width, 80 / im.height));
        root.add(im);
      }
      root.add(UI.label(this, x, y + 26, r.n, 22, '#f0d489', { origin: [0.5, 0.5], bold: true }));
      const b = UI.btn(this, x - 92, y + 50, 184, 50, price + ' G', () => {
        if (RUN.gold < price) { UI.tip(this, x - 160, y - 170, '골드 부족', '필요 골드: ' + price); return; }
        ENG.gainGold(-price); RUN.relics.push(rid); ENG.relicOnPickup(rid);
        if (window.__notifyRelic) window.__notifyRelic(rid);
        this.scene.start('Shop');
      }, { size: 20 });
      root.add(b);
    }

    /* 물약 */
    const potKeys = Object.keys(window.POTION_IMG || {});
    for (let i = 0; i < 2 && potKeys.length; i++) {
      const pid = potKeys[Math.floor(RUN.rng() * potKeys.length)];
      const price = 50 + Math.floor(RUN.rng() * 30);
      const x = 640 + i * 220, y = 1330;
      const cg = this.add.graphics();
      cg.fillStyle(0x08150f, 1); cg.fillRoundedRect(x - 100, y - 80, 200, 160, 14);
      cg.lineStyle(2, 0x8a6a2c, 0.95); cg.strokeRoundedRect(x - 100, y - 80, 200, 160, 14);
      root.add(cg);
      root.add(UI.potionIcon(this, x, y - 24, pid, 62));
      root.add(UI.label(this, x, y + 30, ((STS.potions && STS.potions[pid] && STS.potions[pid].n) || pid).toString().slice(0, 10), 16, '#cfd8e6', { origin: [0.5, 0.5], bold: true }));
      const b = UI.btn(this, x - 82, y + 44, 164, 44, price + ' G', () => {
        if (RUN.potions.length >= RUN.potionSlots) { UI.tip(this, x - 160, y - 150, '슬롯 가득', '물약 슬롯이 가득 찼습니다.'); return; }
        if (RUN.gold < price) { UI.tip(this, x - 160, y - 150, '골드 부족', '필요 골드: ' + price); return; }
        ENG.gainGold(-price); RUN.potions.push(pid);
        this.scene.start('Shop');
      }, { size: 18 });
      root.add(b);
    }

    root.add(UI.btn(this, GW / 2 - 150, GH - 130, 300, 72, '나가기', () => this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map'), { size: 24 }));
  }
}

/* ── 휴식처 ── */
class RestScene extends Phaser.Scene {
  constructor() { super('Rest'); }
  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x0c1410, 0x0c1410, 0x06070b, 0x06070b, 1);
    g.fillRect(0, 0, GW, GH);

    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.label(this, GW / 2, 210, '휴식처', 46, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));

    const heal = Math.floor(RUN.maxhp * 0.3);
    root.add(UI.btn(this, GW / 2 - 250, 400, 500, 150, '휴식\n체력 +' + heal + ' 회복', () => {      ENG.heal(heal); this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map');
    }, { size: 30, variant: 'long' }));

    root.add(UI.btn(this, GW / 2 - 250, 610, 500, 150, '단련\n코덱스 스킬 1개 강화', () => {
      this.pickUpgrade();
    }, { size: 30, variant: 'long' }));

    root.add(UI.btn(this, GW / 2 - 150, 860, 300, 72, '떠나기', () => this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map'), { size: 24 }));
  }

  pickUpgrade() {
    const c = this.add.container(0, 0).setDepth(8000);
    c.add(this.add.rectangle(GW / 2, GH / 2, GW, GH, 0x05070b, 0.95).setInteractive());
    c.add(UI.label(this, GW / 2, 120, '강화할 코덱스 스킬 선택', 34, '#f0d489', { origin: [0.5, 0], bold: true }));
    const syms = Object.keys(RUN.codex).filter(s => !RUN.codex[s].up);
    if (!syms.length) c.add(UI.label(this, GW / 2, 300, '강화할 스킬이 없습니다', 24, '#cfd8e6', { origin: [0.5, 0] }));
    syms.forEach((sym, i) => {
      const sk = RUN.codex[sym];
      const symLabel = sk.inf ? (sk.base + ' ∞') : sym;
      const b = UI.btn(this, 90, 210 + i * 96, GW - 180, 82, '[' + symLabel + '] ' + (sk.sh || sk.n) + ' → ' + (sk.txu || sk.tx), () => {
        ENG.upgradeCodexSkill(sym);
        this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map');
      }, { size: 19 });
      c.add(b);
    });
    c.add(UI.btn(this, GW / 2 - 120, GH - 130, 240, 68, '취소', () => c.destroy(), { size: 22 }));
  }
}

/* ── 이벤트 ── */
class EventScene extends Phaser.Scene {
  constructor() { super('Event'); }
  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x0e1018, 0x0e1018, 0x05070b, 0x05070b, 1);
    g.fillRect(0, 0, GW, GH);
    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.label(this, GW / 2, 220, '수상한 제단', 42, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    root.add(UI.label(this, GW / 2, 300, '고대의 룬이 희미하게 빛나고 있습니다. 어떤 선택을 하시겠습니까?', 24, '#dfe4ee', { origin: [0.5, 0], wrap: 860, align: 'center' }));

    /* 선택지 버튼은 본게임 대화 선택지와 같은 btn_dialog 에셋 */
    root.add(UI.btn(this, 16, 470, GW - 32, 96, '기도한다 — 골드 +80', () => { ENG.gainGold(80); this.scene.start('Map'); }, { size: 32, variant: 'dialog' }));

    root.add(UI.btn(this, 16, 620, GW - 32, 96, '피를 바친다 — HP -8, 무작위 스킬 1개 강화', () => {
      ENG.hurt(8);
      if (RUN.hp <= 0) { this.scene.start('GameOver'); return; }
      const syms = Object.keys(RUN.codex).filter(s => !RUN.codex[s].up);
      if (syms.length) ENG.upgradeCodexSkill(syms[Math.floor(RUN.rng() * syms.length)]);
      this.scene.start('Map');
    }, { size: 32, variant: 'dialog' }));

    root.add(UI.btn(this, 16, 770, GW - 32, 96, '룬을 파고든다 — 물약 1개 획득, HP -5', () => {
      ENG.hurt(5);
      if (RUN.hp <= 0) { this.scene.start('GameOver'); return; }
      const keys = Object.keys(window.POTION_IMG || {});
      if (keys.length && RUN.potions.length < RUN.potionSlots) RUN.potions.push(keys[Math.floor(RUN.rng() * keys.length)]);
      this.scene.start('Map');
    }, { size: 32, variant: 'dialog' }));

    root.add(UI.btn(this, 16, 920, GW - 32, 96, '그냥 지나친다', () => this.scene.start('Map'), { size: 32, variant: 'dialog' }));
  }
}

/* ── 보물상자 ── */
class ChestScene extends Phaser.Scene {
  constructor() { super('Chest'); }
  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x15120c, 0x15120c, 0x05070b, 0x05070b, 1);
    g.fillRect(0, 0, GW, GH);
    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.label(this, GW / 2, 260, '보물 상자', 46, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));

    const b = UI.btn(this, GW / 2 - 200, 620, 400, 100, '상자를 연다', () => {
      b.destroy();
      const pool = Object.keys(ENG.RELIC_EFFECTS).filter(id => RUN.relics.indexOf(id) < 0 && (window.__REGION_RUN || ((STS.relics[id] || {}).img && this.textures.exists(STS.relics[id].img))));
      if (!pool.length) {
        UI.label(this, GW / 2, 640, '상자가 비어 있습니다', 26, '#8f9bb0', { origin: [0.5, 0.5] });
        UI.btn(this, GW / 2 - 150, 780, 300, 72, '계속', () => this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map'), { size: 24 });
        return;
      }
      const rid = pool[Math.floor(RUN.rng() * pool.length)];
      const r = ENG.relicInfo(rid);
      RUN.relics.push(rid); ENG.relicOnPickup(rid);
      if (window.__notifyRelic) window.__notifyRelic(rid);
      if (r.img && this.textures.exists(r.img)) {
        const im = this.add.image(GW / 2, 760, r.img);
        im.setScale(Math.min(140 / im.width, 140 / im.height));
      }
      UI.label(this, GW / 2, 860, r.n, 30, '#f0d489', { origin: [0.5, 0.5], bold: true });
      UI.label(this, GW / 2, 910, r.desc || '', 19, '#dfe4ee', { origin: [0.5, 0], wrap: 860, align: 'center' });
      UI.btn(this, GW / 2 - 150, 1080, 300, 72, '계속', () => this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map'), { size: 24 });
    }, { size: 28 });
    root.add(b);
  }
}

/* ── 코덱스 보기 ── */
class DeckScene extends Phaser.Scene {
  constructor() { super('Deck'); }
  init(d) { this.from = (d && d.from) || 'Map'; }
  create() {
    this.add.rectangle(GW / 2, GH / 2, GW, GH, 0x05070b, 0.97).setInteractive();
    UI.label(this, GW / 2, 56, '현재 코덱스 (' + Object.keys(RUN.codex).length + '종)', 36, '#f0d489', { origin: [0.5, 0], bold: true });
    const keys = Object.keys(RUN.codex);
    keys.forEach((sym, i) => {
      const sk = RUN.codex[sym];
      const SC = ENG.schoolOf(sk.sc);
      const col = i % 2, row = Math.floor(i / 2);
      const x = 36 + col * 512, y = 132 + row * 126;
      const g = UI.panel(this, x, y, 496, 112, { fill: 0x08150f, stroke: 0x8a6a2c, r: 12 });
      UI.drawRune(g, sym, x + 56, y + 56, 72, SC);
      const symLabel = sk.inf ? ('✦ ' + sk.base + ' ∞') : sym;
      UI.label(this, x + 116, y + 16, (sk.sh || sk.n) + (sk.up ? '+' : '') + ' [' + symLabel + ']', 20, sk.up ? '#a8f0a8' : '#f0d489', { bold: true });
      UI.label(this, x + 116, y + 50, ENG.skillDesc(sk), 16, '#cfd8e6', { wrap: 360 });
    });
    UI.btn(this, GW / 2 - 150, GH - 130, 300, 72, '닫기', () => {
      this.scene.stop();
      if (this.from && this.scene.isPaused(this.from)) this.scene.resume(this.from);
    }, { size: 24 });
  }
}

/* ── 게임오버 / 승리 ── */
class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOver'); }
  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x160a0a, 0x160a0a, 0x04050a, 0x04050a, 1);
    g.fillRect(0, 0, GW, GH);
    const q = window.COMBAT_PARAMS || {};
    const rr = window.__REGION_RUN;
    /* 지역 런: 패배(게임오버) → [본게임으로] 버튼이 combat_result(패배)를 보내 런을 끝낸다 */
    if (q.embed && q.mode === 'region' && rr) {
      UI.label(this, GW / 2, 600, '게임오버', 80, '#c04437', { origin: [0.5, 0.5], bold: true, serif: true });
      UI.label(this, GW / 2, 700, '지역 탐사를 이어 갈 수 없습니다', 30, '#cfd8e6', { origin: [0.5, 0.5] });
      var _reach = rr.cur ? (rr.cur.y + 1) : 0;
      var _tot = rr.map ? rr.map.H : 15;
      UI.label(this, GW / 2, 760,
        '도달 층: ' + _reach + ' / ' + _tot +
        ' · 남은 체력: ' + (RUN ? RUN.hp : 0), 24, '#98a4b8', { origin: [0.5, 0.5] });
      UI.btn(this, GW / 2 - 230, 940, 460, 96, '본게임으로 돌아가기', () => {
        try {
          parent.postMessage({ type: 'combat_result', win: false, hp: 0,
            maxhp: (RUN && RUN.maxhp) || 0, gold: (RUN && RUN.gold) || 0, runEnd: true, gameOver: true }, '*');
        } catch (e) {}
      }, { size: 30 });
      return;
    }
    const win = RUN && RUN.floor >= 15 && RUN.hp > 0;
    UI.label(this, GW / 2, 640, win ? '첨탑 정복!' : '사망', 76, win ? '#f0d489' : '#c04437', { origin: [0.5, 0.5], bold: true, serif: true });
    UI.label(this, GW / 2, 760, '도달 층: ' + (RUN ? RUN.floor : 0) + ' / 15', 28, '#cfd8e6', { origin: [0.5, 0.5] });
    UI.label(this, GW / 2, 810, '처치: ' + (RUN ? RUN.stats.kills : 0) + ' · 슬라이드: ' + (RUN ? RUN.stats.slides : 0) + ' · 조합: ' + (RUN ? RUN.stats.merges : 0), 22, '#98a4b8', { origin: [0.5, 0.5] });
    UI.btn(this, GW / 2 - 180, 940, 360, 84, '다시 시작', () => this.scene.start('Title'), { size: 28 });
  }
}

/* scenes_main.js 수정 3: 파일 맨 아래(GameOverScene 뒤)에 DraftScene 클래스 추가 */
/* ── 지능 보너스 시작 마법 드래프트 (1~4회 · 3지선다) ── */
class DraftScene extends Phaser.Scene {
  constructor() { super('Draft'); }
  init(d) {
    this.total = (d && d.total) || 1;
    this.step = (d && d.step) || 1;
    this.nextScene = (d && d.nextScene) || 'RegionRun';
    this.nextData = (d && d.nextData) || {};
  }
  create() {
    const opts = ENG.skillPool(3);
    /* 습득한 주문 중 코덱스에 없는 주문이 더 이상 없으면 즉시 본 씬으로 진입 */
    if (!opts.length) {
      this.scene.start(this.nextScene, this.nextData);
      return;
    }

    const g = this.add.graphics();
    g.fillGradientStyle(0x12101e, 0x12101e, 0x06070b, 0x06070b, 1);
    g.fillRect(0, 0, GW, GH);

    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.codexBar(this, 136));

    root.add(UI.label(this, GW / 2, 276, '출발 전 마법 준비 (' + this.step + ' / ' + this.total + ')', 42, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    root.add(UI.label(this, GW / 2, 340, '높은 지능 덕분에 습득한 주문 중 하나를 코덱스에 미리 새기고 출발합니다', 21, '#cfd8e6', { origin: [0.5, 0] }));

    const n = opts.length;
    const w = n === 1 ? 400 : n === 2 ? 340 : 300;
    const gap = 26;
    const totalW = n * w + (n - 1) * gap;
    const startX = (GW - totalW) / 2 + w / 2;
    const cy = 690;

    const advance = () => {
      if (this.step < this.total && ENG.skillPool(1).length > 0) {
        this.scene.start('Draft', {
          total: this.total,
          step: this.step + 1,
          nextScene: this.nextScene,
          nextData: this.nextData
        });
      } else {
        this.scene.start(this.nextScene, this.nextData);
      }
    };

    opts.forEach((sk, i) => {
      const x = startX + i * (w + gap);
      const card = UI.codexCard(this, sk, { w: w, h: 420, ds: 19 });
      card.setPosition(x, cy);
      root.add(card);

      const exist = RUN.codex[sk.s];
      if (exist) {
        root.add(UI.label(this, x, cy + 234, '교체: ' + exist.n + ' [' + sk.s + ']', 16, '#ffb37a', { origin: [0.5, 0.5], bold: true }));
      }

      const z = this.add.zone(x, cy, w, 430).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => {
        if (window.__grantCardReward) window.__grantCardReward(sk.i);
        else ENG.registerCodex(sk.i);
        advance();
      });
      root.add(z);
    });

    root.add(UI.btn(this, GW / 2 - 160, 1020, 320, 72, '이번 선택 건너뛰기', () => advance(), { size: 22 }));
  }
}
window.DraftScene = DraftScene;
