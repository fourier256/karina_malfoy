'use strict';
/* bridge.js — 본편(부모 창)과 전투 앱 사이의 어댑터.
 *  1) 보상 풀 제한: 본편 인벤토리에서 습득한 주문만 모험 중 코덱스 보상으로 등장
 *  2) 지능 기반 시작 드래프트 횟수(0~4회) 연동
 *  3) 능력치 보정: 계열별 대표 능력치로 카드 수치를 스케일
 *  4) 손패 장수: 지능에 따라 4~8장
 *  5) 이벤트 노드 → 부모에 adv_ 이벤트 요청, adv_resolved 수신 시 맵 복귀
 *  6) 모험 '?' 이벤트 보상(카드 변환·강화·정화·획득 / 회복 / 포션 / 유물 / 골드 / 패시브)을
 *     부모의 adv_rewards 메시지로 받아 현재 런(RUN)의 코덱스·체력·유물에 반영한다.
 */
(function () {
  const q = window.COMBAT_PARAMS || {};
  try {
    const sp = new URLSearchParams(location.search);
    if (q.draft == null && sp.has('draft')) q.draft = Number(sp.get('draft')) || 0;
  } catch (e) {}

  /* 현재 지역(모험 4지역 아레나 배경 선택용): south / east / north / west, 기본값 south */
  (function () {
    let r = q.region;
    if (!r) { try { r = new URLSearchParams(location.search).get('region'); } catch (e) {} }
    window.__ARENA_REGION = ['south', 'east', 'north', 'west'].indexOf(r) >= 0 ? r : 'south';
  })();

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
    /* 고양이 반사신경(catsith_turn1_draw_passive): 첫 턴에 카드 1장 추가 드로우 */
    const catsith = (window.RUN && window.RUN.passives && window.RUN.passives.catsith) ? 1 : 0;
    const target = TARGET_HAND() + (this.turn === 1 ? (this.bonusDraw || 0) + catsith : 0);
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


  /* ── 모험 '?' 이벤트 보상 적용 ─────────────────────────────────────────
   * 부모 fullmodal_adventure.js 가 이벤트 종료 시 보낸 ops 를 현재 런(RUN)에 반영한다.
   * RUN(코덱스·체력·유물·골드·포션)은 iframe 안에서 전투↔맵 전환에도 유지되므로
   * 여기서 바꾼 값이 다음 전투에도 그대로 이어진다.
   * ─────────────────────────────────────────────────────────────────── */
  function allSkills() {
    return (ENG._ALL_SKILLS && ENG._ALL_SKILLS.length) ? ENG._ALL_SKILLS : (ENG.SKILLS || []);
  }
  function cloneSk(base) {
    const e = (base.e || []).map(x => Object.assign({}, x));
    return Object.assign({}, base, { e: e, up: false });
  }
  function codexHasExact(id) {
    return !!(window.RUN && Object.keys(window.RUN.codex).some(k => window.RUN.codex[k] && window.RUN.codex[k].i === id));
  }
  /* POOL 필터로 SKILL_BY_ID 가 좁아졌어도 모든 카드(ENG._ALL_SKILLS)를 코덱스에 등록 */
  function registerAny(codex, id) {
    const base = allSkills().find(s => s && s.i === id);
    if (!base) return null;
    const copy = cloneSk(base);
    const replaced = codex[copy.s];
    codex[copy.s] = copy;
    let inf = null;
    const tb = ENG.tierOf(copy.s);
    if (tb === 3 || tb === 4) {
      const ib = allSkills().find(s => s && s.i === (copy.i + '_inf'));
      if (ib) { inf = cloneSk(ib); codex[inf.s] = inf; }
    }
    return { sk: copy, replaced: replaced ? replaced.n : null, inf: inf };
  }
  function relicTierOf(id) {
    const sts = (window.STS && window.STS.relics && window.STS.relics[id]) || null;
    if (sts && sts.tier) return String(sts.tier);
    const ex = ENG.EXTRA_RELICS && ENG.EXTRA_RELICS[id];
    return (ex && ex.tier) || 'Common';
  }
  function potionName(id) {
    return (window.STS && window.STS.potions && window.STS.potions[id] && window.STS.potions[id].n) || id;
  }

  function applyAdvOps(ops) {
    const RUN = window.RUN;
    const res = [];
    if (!RUN || !Array.isArray(ops)) return res;
    const codex = RUN.codex || (RUN.codex = {});

    ops.forEach(op => {
      if (!op || !op.type) return;
      switch (op.type) {
        case 'add_card': {
          if (!op.id) return;
          if (codexHasExact(op.id)) return;          /* 이미 보유 중이면 교체하지 않는다 */
          const r = registerAny(codex, op.id);
          if (r) res.push('주문 획득: ' + r.sk.n + (r.replaced ? ' (' + r.replaced + ' 교체)' : ''));
          break;
        }
        case 'transform_one_higher': {
          /* 변환할 카드 1장 선택: 인피니툼·단일 기본 심볼(R/T/C)은 제외하고 2글자 이상 심볼에서 고른다 */
          const keys = Object.keys(codex).filter(k => codex[k] && codex[k].i && k.indexOf('!') < 0 && !codex[k].inf);
          let cand = keys.filter(k => k.length >= 2);
          if (!cand.length) cand = keys;
          if (!cand.length) break;
          const oldSym = cand[Math.floor(RUN.rng() * cand.length)];
          const old = codex[oldSym];
          const oldTier = ENG.tierOf(oldSym);
          const pool = allSkills().filter(s => s && s.i && !s.inf && s.i !== old.i && ENG.tierOf(s.s) > oldTier && ENG.tierOf(s.s) <= 4);
          if (!pool.length) break;
          const wantTier = Math.min(4, oldTier + 1);
          const near = pool.filter(s => ENG.tierOf(s.s) === wantTier);
          const pickFrom = near.length ? near : pool;
          const nb = pickFrom[Math.floor(RUN.rng() * pickFrom.length)];
          /* 합성 그래프가 깨지지 않도록 심볼 슬롯(oldSym)은 유지하고 카드만 상위 주문으로 바꾼다 */
          const copy = cloneSk(nb);
          copy.s = oldSym;
          codex[oldSym] = copy;
          res.push('카드 변환: ' + old.n + ' → ' + copy.n + ' [' + oldSym + ']');
          break;
        }
        case 'transform_card': {
          const to = allSkills().find(s => s && s.i === op.to);
          if (!to) break;
          const fromKey = Object.keys(codex).find(k => codex[k] && codex[k].i === op.from);
          if (fromKey && fromKey !== to.s) delete codex[fromKey];
          const prev = codex[to.s];
          const copy = cloneSk(to);
          codex[to.s] = copy;
          res.push('카드 변환: ' + (prev ? prev.n : '기초 주문') + ' → ' + copy.n + ' [' + to.s + ']');
          break;
        }
        case 'upgrade_all_basic': {
          const names = [];
          Object.keys(codex).forEach(k => {
            const sk = codex[k];
            if (sk && sk.ra === 'B' && !sk.up && ENG.upgradeCodexSkill(k)) names.push(sk.n);
          });
          if (names.length) res.push('기초 카드 강화: ' + names.join(', '));
          break;
        }
        case 'remove_curses': {
          const names = [];
          Object.keys(codex).forEach(k => {
            const sk = codex[k];
            if (!sk) return;
            if (sk.curse || /(^|_)curse/i.test(String(sk.i)) || /저주/.test(String(sk.n) + String(sk.sh || ''))) {
              names.push(sk.n);
              delete codex[k];
            }
          });
          if (names.length) res.push('저주 카드 정화: ' + names.join(', '));
          break;
        }
        case 'heal_pct': {
          const pct = Number(op.pct) || 0;
          if (pct <= 0) break;
          const amt = Math.max(1, Math.floor(RUN.maxhp * pct / 100));
          const before = RUN.hp;
          ENG.heal(amt);
          res.push('체력 ' + pct + '% 회복: +' + (RUN.hp - before) + ' (' + RUN.hp + '/' + RUN.maxhp + ')');
          break;
        }
        case 'heal_full': {
          const before = RUN.hp;
          RUN.hp = RUN.maxhp;
          res.push('체력 완전 회복: +' + (RUN.hp - before) + ' (' + RUN.hp + '/' + RUN.maxhp + ')');
          break;
        }
        case 'grant_potions': {
          const keys = Object.keys(window.POTION_IMG || {});
          const got = [];
          for (let i = 0; i < (Number(op.n) || 1) && RUN.potions.length < RUN.potionSlots && keys.length; i++) {
            const id = keys[Math.floor(RUN.rng() * keys.length)];
            RUN.potions.push(id);
            got.push(potionName(id));
          }
          res.push(got.length ? ('전투 물약 획득: ' + got.join(', ')) : '물약 슬롯이 가득 찼다');
          break;
        }
        case 'grant_relic': {
          const all = Object.keys(ENG.RELIC_EFFECTS || {}).filter(id => RUN.relics.indexOf(id) < 0);
          let pool;
          if (op.tier === 'rare') pool = all.filter(id => /^(Rare|Uncommon)$/i.test(relicTierOf(id)));
          else pool = all.filter(id => /^Common$/i.test(relicTierOf(id)));
          if (!pool.length) pool = all;
          if (!pool.length) break;
          const rid = pool[Math.floor(RUN.rng() * pool.length)];
          RUN.relics.push(rid);
          ENG.relicOnPickup(rid);
          res.push('유물 획득: ' + ENG.relicInfo(rid).n);
          break;
        }
        case 'add_relic': {
          if (!op.id || RUN.relics.indexOf(op.id) >= 0) break;
          if (!ENG.RELIC_EFFECTS || !ENG.RELIC_EFFECTS[op.id]) break;
          RUN.relics.push(op.id);
          ENG.relicOnPickup(op.id);
          res.push('유물 획득: ' + ENG.relicInfo(op.id).n);
          break;
        }
        case 'gold': {
          const d = Number(op.delta) || 0;
          if (!d) break;
          ENG.gainGold(d);
          res.push('골드 ' + (d > 0 ? '+' : '') + d);
          break;
        }
        case 'passive': {
          RUN.passives = RUN.passives || {};
          if (op.id === 'catsith') {
            RUN.passives.catsith = 1;
            res.push('고양이의 반사신경: 첫 턴 카드 1장 추가 드로우');
          }
          break;
        }
        case 'potion_slot': {
          const n = Math.max(1, Number(op.n) || 1);
          RUN.potionSlots = (Number(RUN.potionSlots) || 3) + n;
          res.push('물약 슬롯 +' + n);
          break;
        }
        case 'warp': {
          if (typeof window.__regionWarp === 'function') {
            const msg = window.__regionWarp(op.target);
            if (msg) res.push(msg);
          }
          break;
        }
      }
    });
    return res;
  }
  window.__applyAdvRewards = applyAdvOps;

  window.addEventListener('message', function (e) {
    const d = e.data;
    if (!d) return;
    if (d.type === 'adv_resolved' && typeof window.__advResume === 'function') {
      const fn = window.__advResume;
      window.__advResume = null;
      fn();
    } else if (d.type === 'adv_rewards' && Array.isArray(d.ops)) {
      let results = [];
      try { results = applyAdvOps(d.ops); } catch (err) { results = []; }
      try { parent.postMessage({ type: 'adv_rewards_ack', results: results }, '*'); } catch (err) {}
    }
  });
})();
