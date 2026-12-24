'use strict';
/* region.js — 모험 지역 선택 (동 · 서 · 남 · 북) + 결투 클럽 토너먼트 입구
 *  · 부모(본편)가 넘긴 COMBAT_PARAMS.regions 로 지역별 남은 이벤트 수를 표시한다.
 *  · 지역을 고르면 postMessage {type:'adv_region', region} → 부모가 해당 지역 adv_ 트리거를 재생.
 *  · 이벤트가 끝나면 부모가 {type:'adv_resolved'} → 남은 수를 줄이고 화면을 다시 그린다.
 */
(function () {
  const GW = window.GW || 1080, GH = window.GH || 1920;
  const ORDER = ['east', 'south', 'west', 'north'];
  const DEFAULT_META = {
    east:  { label: '금지된 숲',   desc: '유니콘과 켄타우로스, 거미 떼가 사는 어둡고 깊은 숲. 사냥꾼들의 옛 길이 남아 있다.', danger: 2 },
    south: { label: '달빛 초원',   desc: '요정들의 연회와 켈피가 도사리는 안개 낮은 습지. 달이 뜨면 마법 약초가 피어난다.', danger: 1 },
    west:  { label: '심연의 폐허', desc: '봉인된 망령과 바실리스크의 둥지가 잠든 폐허. 어둠의 마법 흔적이 짙게 배어 있다.', danger: 4 },
    north: { label: '호그와트 금역',   desc: '고대 도서관과 성수 분천, 에리즈의 거울이 있는 봉헌 구역. 지식과 광기가 함께 깃든다.', danger: 3 }
  };

  function post(msg) { try { parent.postMessage(msg, '*'); } catch (e) {} }

  class RegionScene extends Phaser.Scene {
    constructor() { super('Region'); }

    create() {
      this.busy = false;
      this.lastRegion = null;
      this.build();

      this._onMsg = (e) => {
        const d = e.data;
        if (!d || d.type !== 'adv_resolved') return;
        this.busy = false;
        const P = window.COMBAT_PARAMS || {};
        const r = this.lastRegion;
        if (r && P.regions && P.regions[r]) {
          const m = P.regions[r];
          m.fresh = Math.max(0, Number(m.fresh || 0) - 1);
          m.fired = Number(m.fired || 0) + 1;
        }
        this.lastRegion = null;
        this.build();
        this.flash('이벤트 완료 · 지역으로 복귀');
      };
      window.addEventListener('message', this._onMsg);
      this.events.once('shutdown', () => window.removeEventListener('message', this._onMsg));
    }

    meta(key) {
      const P = window.COMBAT_PARAMS || {};
      const m = (P.regions && P.regions[key]) || {};
      const d = DEFAULT_META[key] || {};
      return {
        label: m.label || d.label || key,
        desc: m.desc || d.desc || '',
        danger: Number(m.danger || d.danger || 1),
        fresh: m.fresh == null ? null : Number(m.fresh),
        total: m.total == null ? null : Number(m.total)
      };
    }

    card(x, y, w, h, data, accent, onClick) {
      /* 본게임 UI 디자인 언어: 짙은 에메랄드 벽 + 앤틱 골드 테두리 */
      const g = this.add.graphics();
      g.fillStyle(0x08150f, 0.97); g.fillRoundedRect(x, y, w, h, 18);
      g.lineStyle(2.5, 0xc8a45a, 0.9); g.strokeRoundedRect(x, y, w, h, 18);
      g.lineStyle(1, 0x5a4520, 0.9); g.strokeRoundedRect(x + 7, y + 7, w - 14, h - 14, 13);
      g.fillStyle(0xd8b45a, 0.10); g.fillRoundedRect(x + 10, y + 10, 8, h - 20, 4);
      this.root.add(g);

      this.root.add(UI.label(this, x + 40, y + 30, data.label, 38, '#f0d489', { origin: [0, 0], bold: true, serif: true, stroke: '#120c04', strokeW: 4 }));
      this.root.add(UI.label(this, x + 40, y + 92, data.desc, 21, '#d5d2c4', { origin: [0, 0], wrap: w - 350, lineSpacing: 6 }));

      // 위험도 점
      const dy = y + h - 46;
      const dg = this.add.graphics();
      for (let i = 0; i < 4; i++) {
        dg.fillStyle(i < data.danger ? 0xd4624a : 0x2f3428, 1);
        dg.fillCircle(x + 52 + i * 30, dy, 8);
      }
      this.root.add(dg);
      this.root.add(UI.label(this, x + 160, dy, '위험도', 19, '#a9a48f', { origin: [0, 0.5] }));

      if (data.fresh != null) {
        const left = data.fresh > 0 ? ('남은 이벤트 ' + data.fresh) : '탐사 완료';
        this.root.add(UI.label(this, x + w - 40, dy, left, 20,
          data.fresh > 0 ? '#8ee0b0' : '#6b7385', { origin: [1, 0.5] }));
      }

      /* 본게임 btn_long 버튼으로 탐험 시작 */
      const done = data.fresh === 0;
      const act = UI.btn(this, x + w - 292, y + 112, 250, 78, done ? '탐사 완료' : '탐험 시작', () => {
        if (!done) onClick();
      }, { size: 24, variant: 'long', color: done ? '#9aa08c' : '#f6d98a' });
      this.root.add(act);

      const z = this.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      z.on('pointerdown', onClick);
      this.root.add(z);
    }

    build() {
      if (this.root) this.root.destroy(true);
      this.root = this.add.container(0, 0);

      const g = this.add.graphics();
      g.fillGradientStyle(0x0e1018, 0x0e1018, 0x05070b, 0x05070b, 1);
      g.fillRect(0, 0, GW, GH);
      this.root.add(g);

      this.root.add(UI.label(this, GW / 2, 120, '모험', 52, '#f0d489', { origin: [0.5, 0], bold: true, serif: true }));
      this.root.add(UI.label(this, GW / 2, 196, '동 · 서 · 남 · 북 — 어디로 향할까', 24, '#98a4b8', { origin: [0.5, 0] }));

      const exit = UI.btn(this, GW - 236, 92, 196, 70, '나가기', () => {
        post({ type: 'combat_result', win: false, abort: true });
      }, { size: 23, variant: 'text' });
      this.root.add(exit);

      const X = 70, W = GW - 140, H = 300, GAP = 24;
      let y = 290;
      ORDER.forEach((k) => {
        const m = this.meta(k);
        this.card(X, y, W, H, m, 0x8a6a1c, () => {
          if (this.busy) return;
          if (m.fresh === 0) { this.flash('이 지역의 이벤트를 모두 겪었다'); return; }
          this.busy = true;
          this.lastRegion = k;
          post({ type: 'adv_region', region: k });
          this.flash('이동 중…');
        });
        y += H + GAP;
      });

      // 결투 클럽 토너먼트 (특별 입구)
      const th = 210;
      const tg = this.add.graphics();
      tg.fillStyle(0x140f08, 0.98); tg.fillRoundedRect(X, y, W, th, 18);
      tg.lineStyle(3, 0xd9a441, 0.95); tg.strokeRoundedRect(X, y, W, th, 18);
      tg.lineStyle(1, 0x6b4d1e, 0.9); tg.strokeRoundedRect(X + 7, y + 7, W - 14, th - 14, 13);
      this.root.add(tg);
      this.root.add(UI.label(this, X + 40, y + 26, '결투 클럽 토너먼트', 38, '#ffe6a8', { origin: [0, 0], bold: true, serif: true, stroke: '#1a1002', strokeW: 4 }));
      this.root.add(UI.label(this, X + 40, y + 86, '16강 → 8강 → 4강 → 결승. 승리할 때마다 보상을 고르고 곧바로 다음 상대와 붙는다.', 21, '#cfc0a0', { origin: [0, 0], wrap: W - 350, lineSpacing: 6 }));
      this.root.add(UI.label(this, X + 40, y + th - 46, '주기 이벤트 · 10월 15일', 19, '#a89263', { origin: [0, 0.5] }));
      const enter = UI.btn(this, X + W - 292, y + 62, 250, 78, '입장', () => {
        if (this.busy) return;
        this.busy = true;
        post({ type: 'adv_region', region: 'tourney' });
      }, { size: 24, variant: 'long' });
      this.root.add(enter);
      const tz = this.add.zone(X, y, W, th).setOrigin(0, 0).setInteractive({ useHandCursor: true });
      tz.on('pointerdown', () => {
        if (this.busy) return;
        this.busy = true;
        post({ type: 'adv_region', region: 'tourney' });
      });
      this.root.add(tz);
    }

    flash(txt) {
      if (this.toast) this.toast.destroy();
      this.toast = UI.label(this, GW / 2, GH - 96, txt, 24, '#f0d489', { origin: [0.5, 0.5] });
      this.tweens.add({ targets: this.toast, alpha: 0, delay: 1100, duration: 500,
        onComplete: () => { if (this.toast) { this.toast.destroy(); this.toast = null; } } });
    }
  }

  window.RegionScene = RegionScene;
})();

/* ══════════════════════════════════════════════════════════════════════
 *  RegionRunScene — 스케줄 모험의 지역 런 (스탠드얼론 7×15 갈림길 맵)
 *   · 스탠드얼론 버전의 7열×15층 갈림길 맵을 그대로 사용한다.
 *   · 노드: 전투 · 정예 · ?(이벤트) · 휴식처(캠프) · 보물 · 보스 (상점 없음 — 상점 비중은 이벤트로 전환)
 *   · ? 노드에서만 본편 adv_ 이벤트 트리거를 재생한다.
 *   · 캠프/보물은 내장 Rest/Chest 씬을 열고 맵으로 돌아온다.
 *   · 전투 노드는 같은 앱의 Combat 씬을 바로 띄운다.
 * ══════════════════════════════════════════════════════════════════════ */
/* 지역 런 양피지 지도 밑에 깔리는 배경 — 본편 sys_exec_adv_* 의 set_background 와 같은 4지역 배경 */
const REGION_MAP_BG = { south: 'forest_south', east: 'forest_east', north: 'ruins_north', west: 'dungeon_west' };
class RegionRunScene extends Phaser.Scene {
  constructor() { super('RegionRun'); }

  create() {
    const q = window.COMBAT_PARAMS || {};
    const region = q.region || 'south';
    let rr = window.__REGION_RUN;
    if (!rr || rr.region !== region || rr.finished) {
      rr = window.__REGION_RUN = this.newRun(q, region);
    }
    this.syncFloor();
    this.bindResume();
    this.build();
  }

  /* 층 표시(RUN.floor): 지역 런은 진행 중인 노드의 깊이(y+1)로 1~15 를 갱신한다 */
  syncFloor() {
    const rr = window.__REGION_RUN;
    if (!rr || !window.RUN) return;
    const cur = rr.cur ? (Number(rr.cur.y) || 0) + 1 : 1;
    window.RUN.floor = Math.max(1, Math.min(15, cur));
  }

  newRun(q, region) {
    const raw = Array.isArray(q.nodes) ? q.nodes.slice() : [];
    /* '?' 노드는 순수 이벤트(kind==='event') 루트만 쓴다.
     * 예전엔 elite 루트까지 섞여 '?' 노드가 정예 전투를 바로 여는 경우가 있었다. */
    const evPool = raw.filter(n => n && n.kind === 'event' && n.id).map(n => n.id);
    /* ELITE / BOSS 노드는 각 지역의 정예·보스 adv_ 루트를 재생한다(이벤트 대사·보상 포함) */
    const eliteRoot = (raw.find(n => n && n.kind === 'elite' && n.id) || {}).id || null;
    const bossRoot = (raw.find(n => n && n.kind === 'boss' && n.id) || {}).id || null;
    for (let i = evPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = evPool[i]; evPool[i] = evPool[j]; evPool[j] = t;
    }

    const map = window.MAPGEN.build(Math.random);
    this.ensureType(map, 'REST');
    this.ensureType(map, 'EVENT');

    let evIdx = 0;
    for (let y = 0; y < map.H; y++) {
      for (let x = 0; x < map.W; x++) {
        const n = map.grid[y][x];
        if (!n || n.type !== 'EVENT') continue;
        n.eventId = evPool.length ? evPool[(evIdx++) % evPool.length] : null;
      }
    }
    return {
      region: region,
      map: map,
      cur: null,
      cleared: {},
      busy: false,
      eventActive: false,
      fightKind: null,
      directFight: false,
      bossEvent: false,
      evPool: evPool,
      eliteRoot: eliteRoot,
      bossRoot: bossRoot
    };
  }

  ensureType(map, type) {
    let found = false;
    for (let y = 0; y < map.H && !found; y++) {
      for (let x = 0; x < map.W; x++) {
        const n = map.grid[y][x];
        if (n && n.type === type) { found = true; break; }
      }
    }
    if (found) return;
    const cand = [];
    for (let y = 3; y < map.H - 2; y++) {
      for (let x = 0; x < map.W; x++) {
        const n = map.grid[y][x];
        if (n && (n.type === 'EVENT' || n.type === 'ELITE' || (type !== 'EVENT' && n.type === 'MONSTER'))) cand.push(n);
      }
    }
    if (cand.length) cand[Math.floor(Math.random() * cand.length)].type = type;
  }

  reachable() {
    const rr = window.__REGION_RUN;
    if (!rr) return [];
    const M = rr.map;
    if (!rr.cur) {
      const out = [];
      for (let x = 0; x < M.W; x++) if (M.grid[0][x]) out.push(M.grid[0][x]);
      return out;
    }
    const out = [];
    (rr.cur.links || []).forEach(id => {
      const n = MAPGEN.nodeById(M, id);
      if (n) out.push(n);
    });
    return out;
  }

  /* 부모가 이벤트 종료(adv_resolved)를 보내면 bridge.js 가 __advResume 를 호출한다 */
  bindResume() {
    window.__advResume = () => {
      const rr = window.__REGION_RUN;
      if (!rr) return;
      const wasBoss = !!(rr.bossEvent && rr.cur && rr.cur.type === 'BOSS');
      rr.bossEvent = false;
      if (rr.cur) rr.cleared[rr.cur.id] = 1;
      rr.busy = false;
      rr.eventActive = false;
      rr.fightKind = null;
      rr.directFight = false;
      this.bindResume();
      this.build();
      if (wasBoss) {
        /* 보스 이벤트(승리 연출·보상)까지 끝났으니 지역 런을 종료하고 본게임으로 복귀 */
        try {
          parent.postMessage({ type: 'combat_result', win: true,
            hp: (window.RUN && window.RUN.hp) || 1,
            maxhp: (window.RUN && window.RUN.maxhp) || 0,
            gold: (window.RUN && window.RUN.gold) || 0,
            runEnd: true, boss: true }, '*');
        } catch (e) {}
      }
    };
  }

  build() {
    const q = window.COMBAT_PARAMS || {};
    const rr = window.__REGION_RUN;
    if (!rr) return;
    if (this.root) this.root.destroy(true);
    this.root = this.add.container(0, 0);

    const g = this.add.graphics();
    g.fillGradientStyle(0x14110c, 0x14110c, 0x070604, 0x070604, 1);
    g.fillRect(0, 0, GW, GH);
    this.root.add(g);

    /* ── 양피지 지도 패널 (둥근 모서리 유지) ──
     * 지역 배경(cover 크롭·세피아 틴트) 위에 따뜻한 베이지 레이어를 덮어 양피지 지도처럼 보이게 한다.
     * 배경·레이어·비네트는 모두 geometryMask 로 잘라 패널 밖으로 삐져나오지 않는다. */
    const PX0 = 40, PX1 = GW - 40, PY0 = 148, PH = GH - 250, PR = 16;
    const PW = PX1 - PX0;
    const maskShape = this.make.graphics({ x: 0, y: 0, add: false });
    maskShape.fillStyle(0xffffff, 1);
    maskShape.fillRoundedRect(PX0, PY0, PW, PH, PR);
    const panelMask = maskShape.createGeometryMask();

    // 모서리 바탕(마스크 경계 안전용) — 양피지 기본색
    const base = this.add.graphics();
    base.fillStyle(0xd8ccb0, 1); base.fillRoundedRect(PX0, PY0, PW, PH, PR);
    this.root.add(base);

    const bgKey = '../assets/image/background/' + (REGION_MAP_BG[rr.region] || 'forest_south') + '.png';
    if (this.textures.exists(bgKey)) {
      const im = this.add.image((PX0 + PX1) / 2, PY0 + PH / 2, bgKey);
      im.setScale(Math.max(PW / im.width, PH / im.height));   // cover 크롭
      im.setTint(0xcbb48a);                                    // 은은한 세피아 톤
      im.setMask(panelMask);
      this.root.add(im);
    }

    // 따뜻한 베이지 양피지 레이어
    const wash = this.add.graphics();
    wash.fillStyle(0xd8ccb0, 0.76); wash.fillRect(PX0, PY0, PW, PH);
    wash.setMask(panelMask);
    this.root.add(wash);

    // 가장자리 세피아 비네트(상·하·좌·우)
    const VIG = 0x4a3a24;
    const vig = this.add.graphics();
    vig.fillGradientStyle(VIG, VIG, VIG, VIG, 0.32, 0.32, 0, 0);
    vig.fillRect(PX0, PY0, PW, 150);
    vig.fillGradientStyle(VIG, VIG, VIG, VIG, 0, 0, 0.34, 0.34);
    vig.fillRect(PX0, PY0 + PH - 190, PW, 190);
    vig.fillGradientStyle(VIG, VIG, VIG, VIG, 0.26, 0, 0.26, 0);
    vig.fillRect(PX0, PY0, 110, PH);
    vig.fillGradientStyle(VIG, VIG, VIG, VIG, 0, 0.26, 0, 0.26);
    vig.fillRect(PX1 - 110, PY0, 110, PH);
    vig.setMask(panelMask);
    this.root.add(vig);

    // 짙은 세피아 테두리
    const border = this.add.graphics();
    border.lineStyle(4, 0x4b3f2c, 0.95); border.strokeRoundedRect(PX0, PY0, PW, PH, PR);
    this.root.add(border);
    this.root.add(UI.topBar(this));

    const meta = (q.regions && q.regions[rr.region]) || {};
    const label = meta.label || rr.region;
    this.root.add(UI.label(this, GW / 2, 162, label, 34, '#2f2617', { origin: [0.5, 0], bold: true, serif: true, stroke: '#e6d9b8', strokeW: 4 }));
    this.root.add(UI.label(this, GW / 2, 204, '? 노드에서만 이벤트가 일어납니다 · 보스를 처치하면 탐사 완료', 17, '#473a26', { origin: [0.5, 0] }));

    const M = rr.map;
    const x0 = 120, x1 = GW - 120;
    const y0 = GH - 190, y1 = 300;
    const px = (x) => x0 + (x / (M.W - 1)) * (x1 - x0);
    const py = (y) => y0 - (y / (M.H - 1)) * (y0 - y1);
    const jitter = (n) => ((n.id * 37) % 13 - 6) * 1.8;

    const cur = rr.cur;
    const reach = this.reachable();
    const reachIds = reach.map(n => n.id);

    const lg = this.add.graphics();
    for (let y = 0; y < M.H; y++) {
      for (let x = 0; x < M.W; x++) {
        const n = M.grid[y][x];
        if (!n) continue;
        (n.links || []).forEach(id => {
          const nx = id % M.W, ny = Math.floor(id / M.W);
          const nn = M.grid[ny] && M.grid[ny][nx];
          if (!nn) return;
          const ax = px(x) + jitter(n), ay = py(y);
          const bx = px(nx) + jitter(nn), by = py(ny);
          const live = cur && (cur.id === n.id || reachIds.indexOf(id) >= 0);
          lg.lineStyle(live ? 4.5 : 2.5, live ? 0x7a5510 : 0x5b4b36, live ? 0.95 : 0.6);
          lg.beginPath(); lg.moveTo(ax, ay); lg.lineTo(bx, by); lg.strokePath();
        });
      }
    }
    this.root.add(lg);

    for (let y = 0; y < M.H; y++) {
      for (let x = 0; x < M.W; x++) {
        const n = M.grid[y][x];
        if (!n) continue;
        const X = px(x) + jitter(n), Y = py(y);
        const t = MAPGEN.TYPES[n.type] || MAPGEN.TYPES.MONSTER;
        const isReach = reachIds.indexOf(n.id) >= 0;
        const visited = !!rr.cleared[n.id];
        const isCur = cur && cur.id === n.id;
        const isBoss = n.type === 'BOSS';
        const sz = isBoss ? 88 : 54;

        if (isReach) {
          const rg = this.add.graphics();
          rg.fillStyle(0xf0d489, 0.34); rg.fillCircle(X, Y, isBoss ? 56 : 38);
          rg.lineStyle(3.5, 0x7a5510, 0.98); rg.strokeCircle(X, Y, isBoss ? 56 : 38);
          this.root.add(rg);
        }
        /* 양피지 메달리온: 잉크 아이콘 뒤 은은한 크림 원으로 가독성 확보 */
        const hg = this.add.graphics();
        hg.fillStyle(0xe9dfc2, (visited && !isCur) ? 0.38 : (isReach || isCur || isBoss) ? 0.78 : 0.56);
        hg.fillCircle(X, Y, isBoss ? 46 : 30);
        this.root.add(hg);
        if (t.img && this.textures.exists(t.img)) {
          const im = this.add.image(X, Y, t.img);
          im.setScale(sz / Math.max(im.width, im.height));
          im.setAlpha(visited && !isCur ? 0.4 : (isReach || isCur || isBoss) ? 1 : 0.68);
          this.root.add(im);
        } else {
          const cg = this.add.graphics();
          cg.fillStyle(t.col, 1); cg.fillCircle(X, Y, sz / 2);
          cg.setAlpha(visited && !isCur ? 0.4 : (isReach || isCur || isBoss) ? 1 : 0.68);
          this.root.add(cg);
          this.root.add(UI.label(this, X, Y, String(t.n || '?').slice(0, 1), 22, '#ffffff', { origin: [0.5, 0.5], bold: true }));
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
      /* 어두운 바깥 여백 위에서도 잉크 아이콘이 보이도록 작은 양피지 메달리온을 깔아 준다 */
      const med = this.add.graphics();
      med.fillStyle(0xd8ccb0, 1); med.fillCircle(lx - 26, ly, 20);
      med.lineStyle(2, 0x8a6a1c, 0.9); med.strokeCircle(lx - 26, ly, 20);
      this.root.add(med);
      if (t.img && this.textures.exists(t.img)) {
        const im = this.add.image(lx - 26, ly, t.img);
        im.setScale(30 / Math.max(im.width, im.height));
        this.root.add(im);
      } else {
        const cg = this.add.graphics();
        cg.fillStyle(t.col, 1); cg.fillCircle(lx - 26, ly, 12);
        this.root.add(cg);
      }
      this.root.add(UI.label(this, lx - 2, ly, t.n, 15, '#e0cfa2', { origin: [0, 0.5] }));
    });
  }

  enter(n) {
    const rr = window.__REGION_RUN;
    if (!rr || rr.busy || !n) return;
    const reach = this.reachable();
    if (!reach.some(x => x.id === n.id)) return;

    rr.busy = true;
    rr.cur = n;
    rr.cleared[n.id] = 1;
    if (window.RUN) window.RUN.floor = Math.max(1, Math.min(15, (Number(n.y) || 0) + 1));

    if (n.type === 'ELITE' || n.type === 'BOSS') {
      /* 정예·보스 노드도 해당 지역의 adv 정예/보스 루트를 재생한다(대사·보상·승리 연출 포함) */
      const root = n.type === 'ELITE' ? rr.eliteRoot : rr.bossRoot;
      if (root) {
        rr.eventActive = true;
        rr.bossEvent = (n.type === 'BOSS');
        this.bindResume();
        try { parent.postMessage({ type: 'adv_request', nodeId: root, region: rr.region }, '*'); } catch (e) {}
        this.flash('이동 중…');
        return;
      }
    }
    if (n.type === 'MONSTER' || n.type === 'ELITE' || n.type === 'BOSS') {
      this.startFight(n);
      return;
    }
    if (n.type === 'REST') { rr.busy = false; this.scene.start('Rest'); return; }
    if (n.type === 'TREASURE') { rr.busy = false; this.scene.start('Chest'); return; }
    if (n.type === 'EVENT') {
      if (!n.eventId) { rr.busy = false; this.build(); return; }
      rr.eventActive = true;
      this.bindResume();
      try { parent.postMessage({ type: 'adv_request', nodeId: n.eventId, region: rr.region }, '*'); } catch (e) {}
      this.flash('이동 중…');
      return;
    }
    rr.busy = false;
    this.build();
  }

  /* 모험 '?' 이벤트(페어리 포탈) 보상: 지역 맵에서 목표 노드로 즉시 워프 */
  warp(target) {
    const rr = window.__REGION_RUN;
    if (!rr || !rr.map) return null;
    const M = rr.map;
    const cells = [];
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.grid[y][x]) cells.push(M.grid[y][x]);
    let dest = null;
    if (target === 'pre_boss') {
      const boss = cells.find(n => n.type === 'BOSS');
      if (boss) {
        const prev = cells.filter(n => (n.links || []).indexOf(boss.id) >= 0);
        const pool = prev.length ? prev : cells.filter(n => n.y === Math.max(0, boss.y - 1));
        dest = pool[Math.floor(Math.random() * pool.length)] || null;
      }
    } else if (target === 'elite') {
      /* 정예 노드로 이어지는 직전 칸으로 이동 → 정예가 다음 선택지(reachable)로 열린다 */
      const elites = cells.filter(n => n.type === 'ELITE');
      const el = elites.length ? elites[Math.floor(Math.random() * elites.length)] : null;
      if (el) {
        const pres = cells.filter(n => (n.links || []).indexOf(el.id) >= 0);
        dest = pres.length ? pres[Math.floor(Math.random() * pres.length)] : el;
      }
    }
    if (!dest) return null;
    rr.busy = false; rr.eventActive = false; rr.cur = dest;
    if (window.RUN) window.RUN.floor = Math.max(1, Math.min(15, (Number(dest.y) || 0) + 1));
    this.build();
    return '워프: ' + (target === 'pre_boss' ? '보스 직전 구역' : '정예 구역') + '(으)로 이동';
  }

  startFight(n) {
    const rr = window.__REGION_RUN;
    const E = window.ENCOUNTERS || (typeof ENCOUNTERS !== 'undefined' ? ENCOUNTERS : null);
    const kind = n.type === 'BOSS' ? 'boss' : n.type === 'ELITE' ? 'elite' : 'normal';
    let pool = null;
    if (E) {
      if (kind === 'boss') pool = E.boss;
      else if (kind === 'elite') pool = E.elite;
      else pool = n.y < 6 ? E.easy : E.hard;
    }
    const enc = (pool && pool.length) ? pool[Math.floor(Math.random() * pool.length)] : [{ id: 'CULTIST' }];
    rr.fightKind = kind;
    rr.directFight = true;
    window.__regionRunFight = true;
    this.scene.start('Combat', { enc: { enemies: enc, kind: kind } });
  }

  flash(txt) {
    if (this.toast) this.toast.destroy();
    this.toast = UI.label(this, GW / 2, GH - 116, txt, 24, '#3d3423', { origin: [0.5, 0.5], bold: true });
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1100, duration: 500,
      onComplete: () => { if (this.toast) { this.toast.destroy(); this.toast = null; } } });
  }
}
window.RegionRunScene = RegionRunScene;

/* bridge.js 의 adv_rewards 'warp' op → 현재 RegionRun 씬의 워프 실행 */
window.__regionWarp = function (target) {
  try {
    const g = window.GAME;
    const sc = g && g.scene && g.scene.getScene ? g.scene.getScene('RegionRun') : null;
    if (sc && typeof sc.warp === 'function') return sc.warp(target);
  } catch (e) {}
  return null;
};

/* 부모 → 자식: 지역 런 이벤트가 요청한 전투를 같은 앱의 Combat 씬으로 띄운다 */
window.addEventListener('message', function (e) {
  const d = e.data;
  if (!d || d.type !== 'region_combat') return;
  const rr = window.__REGION_RUN;
  const game = window.GAME;
  if (!rr || !game) return;
  const node = rr.cur || null;
  rr.directFight = false;
  rr.fightKind = !node ? 'event' : node.type === 'BOSS' ? 'boss' : node.type === 'ELITE' ? 'elite' : 'event';
  rr.busy = true;
  window.__regionRunFight = true;
  try {
    const active = game.scene.getScenes(true);
    const sc = active && active[0];
    if (sc && sc.scene) sc.scene.start('Combat', { enc: d.enc || { enemies: [{ id: 'CULTIST' }] } });
  } catch (err) {}
});
