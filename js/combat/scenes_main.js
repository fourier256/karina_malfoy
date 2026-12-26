/* ════════ 씬들 (1080x1920 세로 · 보상 택1 · 상점 없음) ════════ */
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
      var _mi = ['MonsterMapIcon', 'EventMapIcon', 'EliteMapIcon', 'RestMapIcon', 'ChestMapIcon', 'BossMapIcon'];
      for (var _mj = 0; _mj < _mi.length; _mj++) {
        _one('../assets/image/combat/enemies/normal/' + _mi[_mj] + '.webp');
      }
      /* 지역 런 양피지 지도 배경 — 4지역 배경(본편 sys_exec_adv_* 와 동일 */
      var _mbg = ['forest_south', 'forest_east', 'ruins_north', 'dungeon_west'];
      for (var _mk = 0; _mk < _mbg.length; _mk++) {
        _one('../assets/image/background/' + _mbg[_mk] + '.webp');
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
      '../assets/image/combat/ui/board_hand_frame.webp',
      '../assets/image/combat/ui/card_frame.webp', '../assets/image/combat/ui/deck_popup.webp',
      '../assets/image/combat/ui/tile_R.webp', '../assets/image/combat/ui/tile_T.webp', '../assets/image/combat/ui/tile_C.webp',
      '../assets/image/combat/ui/tile_X.webp', '../assets/image/combat/ui/tile_O.webp', '../assets/image/combat/ui/tile_frame_gold.webp',
      '../assets/image/combat/ui/btn_long.webp', '../assets/image/combat/ui/btn_long_push.webp',
      '../assets/image/combat/ui/btn_text.webp', '../assets/image/combat/ui/btn_text_push.webp',
      '../assets/image/combat/ui/btn_dialog.webp', '../assets/image/combat/ui/btn_dialog_push.webp',
      '../assets/image/combat/ui/btn_circle.webp', '../assets/image/combat/ui/btn_circle_pushed.webp',
      '../assets/image/combat/arena/arena_south.webp', '../assets/image/combat/arena/arena_east.webp',
      '../assets/image/combat/arena/arena_north.webp', '../assets/image/combat/arena/arena_west.webp'
    ];
    for (var _ui = 0; _ui < _uiNew.length; _ui++) { _one(_uiNew[_ui]); }
    /* ── 유물 아이콘: 본편 items.json 의 유물 원본 PNG(../assets/image/items/*.webp)를
       직접 로드한다(복사 없음). 모험 '지역 선택' 화면(adventure)만 유물 바가 없어 건너뛴다. */
    if (_needArt && window.RELICICON) {
      var _relicIds = RELICICON.ids();
      for (var _rx = 0; _rx < _relicIds.length; _rx++) {
        var _ru = RELICICON.url(_relicIds[_rx]);
        if (_ru) _one(_ru);
      }
    }
    /* 이번 런이 들고 시작하는 유물(q.relics)은 모드와 무관하게 확보 */
    if (window.RELICICON) {
      ((_q && _q.relics) || []).forEach(function (rid) {
        var _ru2 = RELICICON.url(rid);
        if (_ru2) _one(_ru2);
      });
    }
    /* 버튼 3-슬라이스용 원본 텍스처 키(ui_btn_*)는 UI._ensureSlice 가 파일에서 직접 읽는다 */
    var _uiKeys = {
      ui_btn_long: '../assets/image/combat/ui/btn_long.webp', ui_btn_long_push: '../assets/image/combat/ui/btn_long_push.webp',
      ui_btn_text: '../assets/image/combat/ui/btn_text.webp', ui_btn_text_push: '../assets/image/combat/ui/btn_text_push.webp',
      ui_btn_dialog: '../assets/image/combat/ui/btn_dialog.webp', ui_btn_dialog_push: '../assets/image/combat/ui/btn_dialog_push.webp',
      ui_btn_circle: '../assets/image/combat/ui/btn_circle.webp', ui_btn_circle_push: '../assets/image/combat/ui/btn_circle_pushed.webp'
    };
    for (var _bk in _uiKeys) {
      if (!this.textures.exists(_bk)) this.load.image(_bk, _uiKeys[_bk]);
    }
    /* 카드 효과·툴팁 JSON */
    this.load.json('cardsdata', '../assets/json/combat/cards.json');
    this.load.json('tipsdata', '../assets/json/combat/tooltips.json');
  }
  create() {
    const cd = this.cache.json.get('cardsdata');
    const td = this.cache.json.get('tipsdata');
    if (cd) ENG.initCards(cd, td);
    else console.error('[cards] ../assets/json/combat/cards.json 로드 실패');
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

    const k = '../assets/image/combat/characters/illustration/karina_malfoy.webp';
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

    const legend = ['MONSTER', 'ELITE', 'EVENT', 'REST', 'TREASURE', 'BOSS'];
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
      case 'TREASURE': this.scene.start('Chest'); break;
      case 'EVENT': this.scene.start('Event'); break;
      default:
        if (prev) RUN.node = n;
        this.draw();
    }
  }
}

/* ── 전투 보상: 골드 자동 → 제안 중 1개 선택 → 즉시 맵 복귀 ── */
/* 결투 클럽 토너먼트·지하 투기장: 이번 런 코덱스에 새로 새긴(기본 코덱스 외) 주문 id 목록.
 * 부모가 다음 라운드 코덱스로 인계한다. */
function duelCodexExtra() {
  const starters = {};
  (ENG.STARTER_CODEX || []).forEach(id => { starters[id] = 1; });
  const out = [];
  Object.keys((RUN && RUN.codex) || {}).forEach(k => {
    const sk = RUN.codex[k];
    if (sk && sk.i && !starters[sk.i]) out.push(sk.i);
  });
  return out;
}
/* 결투 클럽 토너먼트·지하 투기장 승리: 주문 보상 선택(또는 건너뛰기)을 마치면 부모로 승리 결과를 보낸다 */
function finishDuelReward(scene, pickedId) {
  const payload = {
    type: 'combat_result', win: true,
    hp: Math.max(1, Math.round(RUN.hp)), maxhp: RUN.maxhp, gold: RUN.gold,
    turns: (RUN.stats && RUN.stats.turns) || 0,
    kills: (RUN.stats && RUN.stats.kills) || 0,
    dmg: (RUN.stats && RUN.stats.dmgDealt) || 0,
    merges: (RUN.stats && RUN.stats.merges) || 0,
    pickedCard: pickedId || null,
    codexExtra: duelCodexExtra()
  };
  try { parent.postMessage(payload, '*'); } catch (e) {}
}
/* 보상 화면 종료: 지역 '이벤트 노드' 전투였다면 부모에 결과를 통지한 뒤 지역 맵으로 돌아간다 */
function leaveReward(scene, pickedId) {
  const q = window.COMBAT_PARAMS || {};
  /* 결투 클럽 토너먼트·지하 투기장: 보상 화면을 거친 뒤 부모의 duel_club_result / arena_result 흐름으로 복귀 */
  if (q.embed && (q.mode === 'duel_tourney' || q.mode === 'arena')) {
    finishDuelReward(scene, pickedId || null);
    return;
  }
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
  init(d) {
    this.enc = (d && d.enc) || {}; this.duelReward = !!(d && d.duelReward);
    /* 씬 재시작 시 인스턴스가 재사용되므로 교체 확인 플래그를 매번 초기화한다(안 하면 한 번 확인 후 클릭이 막힘) */
    this._confirming = false;
  }
  create() {
    const qp = window.COMBAT_PARAMS || {};
    /* 결투 클럽 토너먼트·지하 투기장: 승리 보상은 모험모드처럼 주문 3택 1.
     * 후보는 인벤토리에 습득한 주문에서만 나오고(bridge.js 가 skillPool 을 제한), 골드·유물 보상은 없다. */
    const duelish = this.duelReward || (qp.embed && (qp.mode === 'duel_tourney' || qp.mode === 'arena'));
    const kind = this.enc.kind || 'normal';
    let gold = 0;
    if (!duelish) {
      gold = kind === 'boss' ? 95 + Math.floor(RUN.rng() * 20)
        : kind === 'elite' ? 45 + Math.floor(RUN.rng() * 20)
          : 18 + Math.floor(RUN.rng() * 15);
      ENG.gainGold(gold);
    }

    const g = this.add.graphics();
    g.fillGradientStyle(0x14110c, 0x14110c, 0x06070b, 0x06070b, 1);
    g.fillRect(0, 0, GW, GH);

    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.label(this, GW / 2, 176, '전투 승리', 44, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    root.add(UI.label(this, GW / 2, 254,
      duelish ? '인벤토리에 습득한 주문 중 1개를 선택하세요' : ('골드 +' + gold + ' (자동 획득) · 아래에서 보상 1개를 선택하세요'),
      22, '#cfd8e6', { origin: [0.5, 0], bold: true }));

    /* 제안: 코덱스 스킬 2 + (엘리트/보스면 유물 1) / 결투 클럽·투기장은 습득 주문 3장 */
    const opts = [];
    if (duelish) {
      const pool = ENG.skillPool(3);
      pool.forEach(sk => opts.push({ type: 'skill', sk: sk }));
      if (!opts.length) { finishDuelReward(this, null); return; }
    } else {
      const pool = ENG.skillPool(2);
      pool.forEach(sk => opts.push({ type: 'skill', sk: sk }));
      if (kind === 'elite' || kind === 'boss') {
        const relPool = Object.keys(ENG.RELIC_EFFECTS).filter(id => RUN.relics.indexOf(id) < 0 && !!UI.relicIconKey(this, id));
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
        root.add(UI.relicIcon(this, x, cy - 100, 150, o.rid));
        root.add(UI.label(this, x, cy + 10, r.n, 26, '#f0d489', { origin: [0.5, 0.5], bold: true }));
        root.add(UI.label(this, x, cy + 60, '유물', 18, '#b8c0cc', { origin: [0.5, 0.5], bold: true }));
        root.add(UI.label(this, x, cy + 110, r.desc || '', 17, '#dfe4ee', { origin: [0.5, 0], wrap: w - 40, align: 'center' }));
      }
      const z = this.add.zone(x, cy, w, 430).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => {
        if (window.CAFX) window.CAFX.sfx('item_get');
        if (o.type === 'skill') {
          if (this._confirming) return;
          const old = RUN.codex[o.sk.s];
          if (old && old.i !== o.sk.i) {
            /* 같은 심볼에 다른 주문이 이미 있으면 응/아니 확인 팝업 */
            this._confirming = true;
            confirmCodexReplace(this, o.sk,
              () => { if (window.__grantCardReward) window.__grantCardReward(o.sk.i); else ENG.registerCodex(o.sk.i); leaveReward(this, o.sk.i); },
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
        leaveReward(this, o.type === 'skill' ? o.sk.i : null);
      });
      root.add(z);
    });

    root.add(UI.btn(this, GW / 2 - 160, 940, 320, 76, '건너뛰기', () => leaveReward(this, null), { size: 24 }));
  }
}

/* ── 휴식처 (캠프) ── */
class RestScene extends Phaser.Scene {
  constructor() { super('Rest'); }
  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x0c1410, 0x0c1410, 0x06070b, 0x06070b, 1);
    g.fillRect(0, 0, GW, GH);

    const backKey = () => window.__REGION_RUN ? 'RegionRun' : 'Map';
    this.campDone = false;
    this._selectedSym = null;
    this.pick = null;

    const root = this.add.container(0, 0);
    root.add(UI.topBar(this));
    root.add(UI.label(this, GW / 2, 210, '휴식처', 46, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    root.add(UI.label(this, GW / 2, 286, '캠프에서 휴식(회복) 또는 단련(코덱스 주문 1개 강화) 중 하나를 고른다', 20, '#98a4b8', { origin: [0.5, 0], bold: true }));

    const heal = Math.floor(RUN.maxhp * 0.3);
    root.add(UI.btn(this, GW / 2 - 250, 400, 500, 150, '휴식\n체력 +' + heal + ' 회복', () => {
      if (this.campDone) return;
      this.campDone = true;
      ENG.heal(heal);
      if (window.CAFX) window.CAFX.sfx('heal');
      this.scene.start(backKey());
    }, { size: 30, variant: 'long' }));

    const upCount = Object.keys(RUN.codex).filter(sym => RUN.codex[sym] && !RUN.codex[sym].up).length;
    root.add(UI.btn(this, GW / 2 - 250, 610, 500, 150,
      '단련\n코덱스 주문 1개 강화' + (upCount ? '' : ' (모두 완료)'), () => {
      if (this.campDone) return;
      this.pickUpgrade();
    }, { size: 30, variant: 'long', color: upCount ? '#f6d98a' : '#9aa08c' }));

    root.add(UI.btn(this, GW / 2 - 150, 860, 300, 72, '떠나기', () => this.scene.start(backKey()), { size: 24 }));
  }

  /* 코덱스 주문 목록에서 아직 강화되지 않은 주문 딱 1개를 골라 강화한다.
   * 이미 강화된 주문은 '강화 완료 ✓' 로 표시되며 다시 고를 수 없다. */
  pickUpgrade() {
    if (this.pick) this.pick.destroy(true);
    const c = this.add.container(0, 0).setDepth(8000);
    this.pick = c;
    this._selectedSym = null;
    c.add(this.add.rectangle(GW / 2, GH / 2, GW, GH, 0x05070b, 0.98).setInteractive());
    c.add(UI.label(this, GW / 2, 70, '단련 · 강화할 코덱스 주문 1개 선택', 36, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    c.add(UI.label(this, GW / 2, 130, '강화되지 않은 주문 1개만 고를 수 있습니다 · 강화를 마치면 캠프가 끝나고 맵으로 돌아갑니다', 18, '#98a4b8', { origin: [0.5, 0] }));

    const keys = Object.keys(RUN.codex).filter(sym => RUN.codex[sym]);
    /* 아직 강화할 수 있는 주문을 위로, 이미 강화된 주문을 아래로 */
    keys.sort((a, b) => (RUN.codex[a].up ? 1 : 0) - (RUN.codex[b].up ? 1 : 0));
    const upCount = keys.filter(sym => !RUN.codex[sym].up).length;

    const top = 186, bottomLimit = GH - 300;
    const cols = keys.length > 9 ? 2 : 1;
    const rows = Math.max(1, Math.ceil(keys.length / cols));
    const rowH = Math.min(122, Math.floor((bottomLimit - top) / rows));
    const boxH = Math.max(66, rowH - 8);
    const gap = 20;
    const X0 = cols === 1 ? 60 : 40;
    const colW = cols === 1 ? GW - 120 : (GW - 80 - gap) / 2;

    const rowsLayer = this.add.container(0, 0);
    c.add(rowsLayer);

    if (!upCount) {
      c.add(UI.label(this, GW / 2, top + 60, '모든 코덱스 주문이 이미 강화 완료 상태입니다', 24, '#a8f0a8', { origin: [0.5, 0], bold: true }));
    }

    const confirm = UI.btn(this, GW / 2 - 230, GH - 230, 460, 96, '주문을 먼저 고르세요', () => {
      if (this.campDone) return;
      if (!this._selectedSym) { UI.tip(this, GW / 2 - 300, GH - 320, '선택 필요', '강화할 주문 1개를 고르세요'); return; }
      const sym = this._selectedSym;
      const sk = RUN.codex[sym];
      if (!sk || sk.up) return;
      this.campDone = true;
      ENG.upgradeCodexSkill(sym);
      if (window.CAFX) window.CAFX.sfx('stat_up');
      this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map');
    }, { size: 26, variant: 'long' });
    c.add(confirm);

    c.add(UI.btn(this, GW / 2 - 160, GH - 112, 320, 72, '취소', () => {
      if (this.campDone) return;
      if (this.pick) { this.pick.destroy(true); this.pick = null; }
    }, { size: 22 }));

    const updateConfirm = () => {
      if (this._selectedSym) {
        const sk = RUN.codex[this._selectedSym];
        confirm.label.setText('강화하기 — ' + (sk.sh || sk.n));
      } else {
        confirm.label.setText('주문을 먼저 고르세요');
      }
    };

    const redraw = () => {
      rowsLayer.removeAll(true);
      keys.forEach((sym, i) => {
        const sk = RUN.codex[sym];
        const row = Math.floor(i / cols), col = i % cols;
        const x = X0 + col * (colW + gap), y = top + row * rowH, w = colW, h = boxH;
        const isSel = this._selectedSym === sym;
        const done = !!sk.up;
        const SC = ENG.schoolOf(sk.sc);
        const g = this.add.graphics();
        if (done) {
          g.fillStyle(0x0d120f, 0.95); g.fillRoundedRect(x, y, w, h, 14);
          g.lineStyle(2, 0x4b5e50, 0.9); g.strokeRoundedRect(x, y, w, h, 14);
        } else if (isSel) {
          g.fillStyle(0x1f1908, 0.98); g.fillRoundedRect(x, y, w, h, 14);
          g.lineStyle(3.5, 0xf0d489, 1); g.strokeRoundedRect(x, y, w, h, 14);
        } else {
          g.fillStyle(0x0b1a12, 0.97); g.fillRoundedRect(x, y, w, h, 14);
          g.lineStyle(2.5, 0xc8a45a, 0.9); g.strokeRoundedRect(x, y, w, h, 14);
        }
        UI.drawRune(g, sk.s, x + 46, y + h / 2, Math.min(52, h - 20), SC);
        rowsLayer.add(g);
        const symLabel = sk.inf ? (sk.base + ' ∞') : sym;
        const title = (done ? '✓ ' : (isSel ? '● ' : '')) + (sk.sh || sk.n) + (done ? '+' : '') + ' [' + symLabel + ']';
        rowsLayer.add(UI.label(this, x + 90, y + 12, title, cols === 1 ? 24 : 19, done ? '#a8f0a8' : (isSel ? '#ffe6a8' : '#f0d489'), { origin: [0, 0], bold: true }));
        const status = done ? '강화 완료 ✓' : (isSel ? '선택됨' : '선택 가능');
        rowsLayer.add(UI.label(this, x + w - 18, y + 14, status, cols === 1 ? 20 : 15, done ? '#6fb58a' : (isSel ? '#ffe6a8' : '#98a4b8'), { origin: [1, 0], bold: true }));
        const desc = done ? ENG.skillDesc(sk) : (ENG.skillDesc(sk) + '\n→ ' + (sk.txu || sk.tx || ''));
        rowsLayer.add(UI.label(this, x + 90, y + (cols === 1 ? 46 : 40), desc, cols === 1 ? 15 : 12, done ? '#7f9c8a' : '#cfd8e6', { origin: [0, 0], wrap: w - 110, ls: cols === 1 ? 2 : 0 }));
        if (!done) {
          const z = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
          z.on('pointerdown', () => {
            if (this.campDone) return;
            this._selectedSym = sym;
            redraw();
            updateConfirm();
          });
          rowsLayer.add(z);
        }
      });
    };
    redraw();
    updateConfirm();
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

    root.add(UI.btn(this, 16, 770, GW - 32, 96, '룬을 파고든다 — HP -5, 골드 +90', () => {
      ENG.hurt(5);
      if (RUN.hp <= 0) { this.scene.start('GameOver'); return; }
      ENG.gainGold(90);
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
      if (window.CAFX) window.CAFX.sfx('door');
      b.destroy();
      const pool = Object.keys(ENG.RELIC_EFFECTS).filter(id => RUN.relics.indexOf(id) < 0 && !!UI.relicIconKey(this, id));
      if (!pool.length) {
        UI.label(this, GW / 2, 640, '상자가 비어 있습니다', 26, '#8f9bb0', { origin: [0.5, 0.5] });
        UI.btn(this, GW / 2 - 150, 780, 300, 72, '계속', () => this.scene.start(window.__REGION_RUN ? 'RegionRun' : 'Map'), { size: 24 });
        return;
      }
      const rid = pool[Math.floor(RUN.rng() * pool.length)];
      const r = ENG.relicInfo(rid);
      RUN.relics.push(rid); ENG.relicOnPickup(rid);
      if (window.__notifyRelic) window.__notifyRelic(rid);
      UI.relicIcon(this, GW / 2, 760, 140, rid);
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
        if (window.CAFX) window.CAFX.sfx('card_play');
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

/* ══════════════════════════════════════════════════════════════════════
 *  CauldronScene — 모험 '?' 이벤트의 코덱스 결과 확인 씬
 *   · 고대 가마솥(deck_transform_one_higher): RUN.codex 주문 1장을 직접 고른 뒤
 *     같은 심볼 슬롯을 유지한 채 더 높은 티어의 상위 주문으로 변환한다.
 *       선택 화면(캠프 RestScene '단련' UI 와 같은 톤) → 변환 결과 화면
 *       ('이전 주문 → 변환된 주문 [심볼]') → [모험 맵으로 돌아가기]
 *   · 성수대 정화 / 고대 서고 강화처럼 이미 적용된 코덱스 변경은 결과 목록으로 확인시킨다.
 *   · bridge.js 가 adv_resolved 때 RegionRunScene.__advResume 을 맡아 두고 이 씬을 띄우며,
 *     [모험 맵으로 돌아가기] 를 누르면 그 콜백이 모험 맵을 다시 그린다.
 * ══════════════════════════════════════════════════════════════════════ */
class CauldronScene extends Phaser.Scene {
  constructor() { super('Cauldron'); }

  init(data) {
    this.spec = (data && data.spec) || { kind: 'cauldron' };
    this._resume = (data && data.resume) || null;
    this._slept = (data && Array.isArray(data.slept)) ? data.slept : [];
    this._selectedSym = null;
    this._closed = false;
    this._result = null;
    this._phase = 'select';
    this.rowRects = {};
    this.confirmRect = null;
    this.backRect = null;
  }

  create() {
    this._phase = this.spec.kind === 'notice' ? 'notice' : 'select';
    if (this.spec.kind === 'notice') this._showNotice();
    else this._showSelect();
  }

  _backdrop() {
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0c1410, 0x0c1410, 0x06070b, 0x06070b, 1);
    bg.fillRect(0, 0, GW, GH);
    /* 뒤에 남아 있는 모험 맵/지역 선택 화면으로 포인터가 새지 않게 전체를 막는다 */
    this.add.rectangle(GW / 2, GH / 2, GW, GH, 0x000000, 0.002).setInteractive();
  }

  /* 결과 확인 후 모험 맵 복귀: 잠재워 둔 맵 씬을 깨우고 bridge 가 맡아 둔 __advResume 콜백을 실행한다 */
  _close() {
    if (this._closed) return;
    this._closed = true;
    const fn = this._resume;
    this._resume = null;
    const sm = this.scene.manager;
    const slept = this._slept || [];
    this._slept = [];
    this.scene.stop();
    slept.forEach(k => { try { if (sm && sm.wake) sm.wake(k); } catch (e) {} });
    if (typeof fn === 'function') { try { fn(); } catch (e) {} }
  }

  /* ── 1) 선택 화면: 캠프 RestScene '단련' 선택 UI 와 같은 톤 ── */
  _showSelect() {
    this.children.removeAll(true);
    this._backdrop();
    const codex = (window.RUN && window.RUN.codex) || {};
    this._selectedSym = null;
    this._done = false;
    this.rowRects = {};
    this.confirmRect = null;
    this.backRect = null;

    const c = this.add.container(0, 0).setDepth(8000);
    c.add(UI.label(this, GW / 2, 54, '고대 가마솥 · 변환할 코덱스 주문 1개 선택', 36, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    c.add(UI.label(this, GW / 2, 114, '선택한 주문은 심볼 슬롯을 유지한 채 더 높은 티어의 상위 주문으로 다시 태어납니다', 19, '#cfd8e6', { origin: [0.5, 0] }));
    c.add(UI.label(this, GW / 2, 148, '이번 모험의 코덱스(RUN.codex)에서만 변환되며 본편 마법 인벤토리는 바뀌지 않습니다', 16, '#98a4b8', { origin: [0.5, 0] }));

    /* 인피니툼(!)·인피니툼 카드는 이미 최상위라 제외한다 */
    let keys = Object.keys(codex).filter(sym => codex[sym] && sym.indexOf('!') < 0 && !codex[sym].inf);
    if (!keys.length) keys = Object.keys(codex).filter(sym => codex[sym]);

    const top = 200, bottomLimit = GH - 320;
    const cols = keys.length > 9 ? 2 : 1;
    const rows = Math.max(1, Math.ceil(keys.length / cols));
    const rowH = Math.min(122, Math.floor((bottomLimit - top) / rows));
    const boxH = Math.max(66, rowH - 8);
    const gap = 20;
    const X0 = cols === 1 ? 60 : 40;
    const colW = cols === 1 ? GW - 120 : (GW - 80 - gap) / 2;

    const rowsLayer = this.add.container(0, 0);
    c.add(rowsLayer);

    if (!keys.length) {
      c.add(UI.label(this, GW / 2, top + 80, '변환할 수 있는 코덱스 주문이 없습니다', 24, '#a8f0a8', { origin: [0.5, 0], bold: true }));
    }

    const confirm = UI.btn(this, GW / 2 - 230, GH - 230, 460, 96, '주문을 먼저 고르세요', () => {
      if (this._done) return;
      if (!this._selectedSym) { UI.tip(this, GW / 2 - 300, GH - 320, '선택 필요', '솥에 던질 코덱스 주문 1개를 고르세요'); return; }
      const res = window.__cauldronTransform ? window.__cauldronTransform(this._selectedSym) : null;
      if (!res) { UI.tip(this, GW / 2 - 320, GH - 320, '변환 불가', '이 주문은 변환할 상위 티어 주문이 없습니다'); return; }
      this._done = true;
      this._result = res;
      this._phase = 'result';
      this._showResult(res);
    }, { size: 26, variant: 'long' });
    c.add(confirm);
    this.confirmRect = { x: GW / 2, y: GH - 230 + 48 };

    c.add(UI.btn(this, GW / 2 - 190, GH - 112, 380, 72, '취소 — 변환하지 않고 돌아간다', () => {
      if (this._done) return;
      this._close();
    }, { size: 19 }));

    const updateConfirm = () => {
      const sk = this._selectedSym ? codex[this._selectedSym] : null;
      confirm.label.setText(sk ? ('솥에 던진다 — ' + (sk.sh || sk.n)) : '주문을 먼저 고르세요');
    };

    const redraw = () => {
      rowsLayer.removeAll(true);
      this.rowRects = {};
      keys.forEach((sym, i) => {
        const sk = codex[sym];
        if (!sk) return;
        const row = Math.floor(i / cols), col = i % cols;
        const x = X0 + col * (colW + gap), y = top + row * rowH, w = colW, h = boxH;
        const isSel = this._selectedSym === sym;
        const cands = window.__cauldronCandidates ? window.__cauldronCandidates(sym) : [];
        const canDo = !!(cands && cands.length);
        const SC = ENG.schoolOf(sk.sc);
        const g = this.add.graphics();
        if (!canDo) {
          g.fillStyle(0x0d120f, 0.95); g.fillRoundedRect(x, y, w, h, 14);
          g.lineStyle(2, 0x4b5e50, 0.9); g.strokeRoundedRect(x, y, w, h, 14);
        } else if (isSel) {
          g.fillStyle(0x1f1908, 0.98); g.fillRoundedRect(x, y, w, h, 14);
          g.lineStyle(3.5, 0xf0d489, 1); g.strokeRoundedRect(x, y, w, h, 14);
        } else {
          g.fillStyle(0x0b1a12, 0.97); g.fillRoundedRect(x, y, w, h, 14);
          g.lineStyle(2.5, 0xc8a45a, 0.9); g.strokeRoundedRect(x, y, w, h, 14);
        }
        UI.drawRune(g, sym, x + 46, y + h / 2, Math.min(52, h - 20), SC);
        rowsLayer.add(g);
        const symLabel = sk.inf ? (sk.base + ' ∞') : sym;
        const title = (isSel ? '● ' : '') + (sk.sh || sk.n) + (sk.up ? '+' : '') + ' [' + symLabel + ']';
        rowsLayer.add(UI.label(this, x + 90, y + 12, title, cols === 1 ? 24 : 19, !canDo ? '#7f9c8a' : (isSel ? '#ffe6a8' : '#f0d489'), { origin: [0, 0], bold: true }));
        const status = !canDo ? '변환 불가' : (isSel ? '선택됨' : '선택 가능');
        rowsLayer.add(UI.label(this, x + w - 18, y + 14, status, cols === 1 ? 20 : 15, !canDo ? '#6b7385' : (isSel ? '#ffe6a8' : '#98a4b8'), { origin: [1, 0], bold: true }));
        rowsLayer.add(UI.label(this, x + 90, y + (cols === 1 ? 46 : 40), ENG.skillDesc(sk), cols === 1 ? 15 : 12, canDo ? '#cfd8e6' : '#7f9c8a', { origin: [0, 0], wrap: w - 110, ls: cols === 1 ? 2 : 0 }));
        this.rowRects[sym] = { x: x + w / 2, y: y + h / 2, w: w, h: h };
        if (canDo) {
          const z = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
          z.on('pointerdown', () => {
            if (this._done) return;
            this._selectedSym = sym;
            redraw();
            updateConfirm();
          });
          rowsLayer.add(z);
        }
      });
    };
    redraw();
    updateConfirm();
  }

  /* ── 2) 변환 결과 확인 화면: '이전 주문 → 변환된 주문 [심볼]' ── */
  _showResult(res) {
    this.children.removeAll(true);
    this._backdrop();
    this.rowRects = {}; this.confirmRect = null; this.backRect = null;

    const c = this.add.container(0, 0).setDepth(8000);
    c.add(UI.label(this, GW / 2, 64, '고대 가마솥 · 변환 완료', 44, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    c.add(UI.label(this, GW / 2, 136, '심볼 슬롯 [' + res.sym + '] 유지 · 이번 모험의 코덱스에 반영되었습니다', 21, '#cfd8e6', { origin: [0.5, 0], bold: true }));

    const cy = 630, cw = 310, ch = 440;
    c.add(UI.label(this, 250, cy - ch / 2 - 30, '이전 주문', 21, '#98a4b8', { origin: [0.5, 0.5], bold: true }));
    c.add(UI.label(this, GW - 250, cy - ch / 2 - 30, '변환된 주문', 21, '#ffe6a8', { origin: [0.5, 0.5], bold: true }));
    const oldCard = UI.codexCard(this, res.oldSkill, { w: cw, h: ch, ds: 17 });
    oldCard.setPosition(250, cy); oldCard.setAlpha(0.66); c.add(oldCard);
    c.add(UI.label(this, GW / 2, cy, '→', 76, '#f0d489', { origin: [0.5, 0.5], bold: true, serif: true }));
    const newCard = UI.codexCard(this, res.newSkill, { w: cw, h: ch, ds: 17 });
    newCard.setPosition(GW - 250, cy); c.add(newCard);

    c.add(UI.label(this, GW / 2, 900, res.oldName + ' → ' + res.newName + ' [' + res.sym + ']', 31, '#ffe6a8', { origin: [0.5, 0.5], bold: true, wrap: GW - 120, align: 'center' }));
    const tierTxt = res.kind === 'same'
      ? '최고 티어 주문 — 같은 티어의 다른 상위 주문으로 변환되었습니다'
      : ('티어 ' + res.slotTier + ' → 티어 ' + res.newTier + ' — 더 높은 티어의 상위 주문으로 변환되었습니다');
    c.add(UI.label(this, GW / 2, 956, tierTxt, 20, '#98a4b8', { origin: [0.5, 0.5] }));

    c.add(UI.label(this, GW / 2, 1018, '변환 후 현재 코덱스', 18, '#98a4b8', { origin: [0.5, 0], bold: true }));
    c.add(UI.codexBar(this, 1046));

    const back = UI.btn(this, GW / 2 - 260, 1230, 520, 104, '모험 맵으로 돌아가기', () => this._close(), { size: 30, variant: 'long' });
    c.add(back);
    this.backRect = { x: GW / 2, y: 1230 + 52 };
    c.add(UI.label(this, GW / 2, 1370, '돌아가면 변환된 주문이 다음 전투의 코덱스 바부터 적용됩니다', 18, '#98a4b8', { origin: [0.5, 0] }));
  }

  /* ── 3) 정화·강화 등 이미 적용된 코덱스 변경 결과 알림 ── */
  _showNotice() {
    this.children.removeAll(true);
    this._backdrop();
    this.rowRects = {}; this.confirmRect = null; this.backRect = null;
    const spec = this.spec || {};
    const c = this.add.container(0, 0).setDepth(8000);
    c.add(UI.label(this, GW / 2, 150, spec.title || '결과 확인', 42, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
    if (spec.subtitle) c.add(UI.label(this, GW / 2, 232, spec.subtitle, 22, '#cfd8e6', { origin: [0.5, 0], bold: true, wrap: GW - 140, align: 'center' }));
    const lines = Array.isArray(spec.lines) ? spec.lines : [];
    const py = 350, pw = GW - 160, px = 80;
    if (lines.length) {
      lines.slice(0, 8).forEach((ln, i) => {
        const y = py + i * 104;
        const g = this.add.graphics();
        g.fillStyle(0x0b1a12, 0.97); g.fillRoundedRect(px, y, pw, 88, 14);
        g.lineStyle(2.5, 0xc8a45a, 0.9); g.strokeRoundedRect(px, y, pw, 88, 14);
        c.add(g);
        c.add(UI.label(this, px + 28, y + 44, '✦ ' + ln, 24, '#f0d489', { origin: [0, 0.5], bold: true, wrap: pw - 56 }));
      });
    } else {
      c.add(UI.label(this, GW / 2, py + 40, spec.empty || '변경된 코덱스 주문이 없습니다', 24, '#98a4b8', { origin: [0.5, 0], bold: true }));
    }
    const back = UI.btn(this, GW / 2 - 260, 1350, 520, 104, '모험 맵으로 돌아가기', () => this._close(), { size: 30, variant: 'long' });
    c.add(back);
    this.backRect = { x: GW / 2, y: 1350 + 52 };
  }
}
window.CauldronScene = CauldronScene;
