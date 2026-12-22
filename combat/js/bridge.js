'use strict';
/* bridge.js — 본편(부모 창)과 전투 앱 사이의 어댑터.
 *  1) 보상 풀 제한: 본편 인벤토리에서 습득한 주문만 모험 중 코덱스 보상으로 등장
 *  2) 지능 기반 시작 드래프트 횟수(0~4회) 연동
 *  3) 능력치 보정: 계열별 대표 능력치로 카드 수치를 스케일
 *  4) 손패 장수: 지능에 따라 4~8장
 *  5) 이벤트 노드 → 부모에 adv_ 이벤트 요청, adv_resolved 수신 시 맵 복귀
 */
(function () {
  const q = window.COMBAT_PARAMS || {};
  try {
    const sp = new URLSearchParams(location.search);
    if (q.draft == null && sp.has('draft')) q.draft = Number(sp.get('draft')) || 0;
  } catch (e) {}

  const POOL   = Array.isArray(q.pool) ? q.pool : null;             // 기본 주문 + 본편에서 습득한 주문
  const MODS   = q.statMods || null;
  window.__HAND = q.handSize || 6;
  window.__initPhase = true;

  const SCHOOL_STAT = { charm: '_chm', mind: '_int', trans: '_mag', nature: '_sta', fire: '_mag', dark: '_mor' };
  const SCALE_KIND = { damage: 1, block: 1, blockEnemy: 1, heal: 1, boardWipe: 1, fillO: 1 };

  function multFor(sch) {
    if (!MODS) return 1;
    const key = SCHOOL_STAT[sch] || '_mag';
    const v = Number(MODS[key]);
    if (!isFinite(v)) return 1;
    if (key === '_mor') return Math.max(0.6, 1 + (30 - v) * 0.01);
    return Math.max(0.6, 1 + (v - 30) * 0.01);
  }

  function applyStatMods() {
    if (!MODS) return 0;
    let n = 0;
    (ENG.SKILLS || []).forEach(sk => {
      const m = multFor(sk.sc);
      if (Math.abs(m - 1) < 0.005) return;
      (sk.e || []).forEach(e => {
        if (!SCALE_KIND[e.kind] || typeof e.amount !== 'number') return;
        e.amount = Math.max(1, Math.round(e.amount * m));
        if (typeof e.upAmount === 'number') e.upAmount = Math.max(1, Math.round(e.upAmount * m));
        if (typeof e.altAmount === 'number') e.altAmount = Math.max(1, Math.round(e.altAmount * m));
        n++;
      });
    });
    return n;
  }

  const origInit = ENG.initCards;
  ENG.initCards = function (data, tips) {
    origInit.call(ENG, data, tips);
    /* POOL = 스타터 + 본편에서 습득한 주문만 남긴다 → ENG.skillPool()이 습득 주문만 보상으로 제시 */
    const set = {};
    (ENG.STARTER_CODEX || []).forEach(id => { set[id] = 1; });
    if (POOL) POOL.forEach(id => { set[id] = 1; });

    /* 필터 전 원본 목록 — 습득 주문 풀이 바닥났을 때 보상/드래프트가 빈 화면이 되지 않도록 폴백에 쓴다 */
    ENG._ALL_SKILLS = ENG.SKILLS.slice();
    if (POOL !== null) {
      ENG.SKILLS = ENG.SKILLS.filter(s => {
        if (set[s.i]) return true;
        const m = /^(.*)_inf$/.exec(s.i);
        return !!(m && set[m[1]]);
      });
      ENG.SKILL_BY_ID = {};
      ENG.SKILLS.forEach(s => { ENG.SKILL_BY_ID[s.i] = s; });
    }
    window.__statMods = applyStatMods();
  };

  const COMBAT_PARAMS_HAND = (q && q.handSize) || null;
  const TARGET_HAND = function () {
    const v = Number(q.handSize);
    return isFinite(v) && v > 0 ? v : 6;
  };
  const origTurn = Combat.prototype.startPlayerTurn;
  Combat.prototype.startPlayerTurn = function () {
    origTurn.apply(this, arguments);
    this.handSizeDbg = COMBAT_PARAMS_HAND;
    const target = TARGET_HAND() + (this.turn === 1 ? (this.bonusDraw || 0) : 0);
    for (let g = 0; g < 40 && this.hand.length < target; g++) {
      const before = this.hand.length;
      this.drawCards(1);
      if (this.hand.length === before) break;
    }
    var el = document.getElementById('dbg');
    if (el) el.textContent = 'HAND=' + this.hand.length + ' TARGET=' + target +
      ' PILE=' + this.drawPile.length + ' DECK=' + (window.RUN ? RUN.deck.length : -1) +
      ' PARAM=' + JSON.stringify(q.handSize) + ' PCODE=' + (this.handSizeDbg || '');
    if (this.scene && this.scene.render) this.scene.render();
  };

  const origCreate = CombatScene.prototype.create;
  CombatScene.prototype.create = function () {
    origCreate.apply(this, arguments);
    window.__initPhase = false;
  };


  window.addEventListener('message', function (e) {
    const d = e.data;
    if (d && d.type === 'adv_resolved' && typeof window.__advResume === 'function') {
      const fn = window.__advResume;
      window.__advResume = null;
      fn();
    }
  });
})();
