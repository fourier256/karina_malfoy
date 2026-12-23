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
  function applyArenaRegion() {
    let r = q.region;
    if (!r) { try { r = new URLSearchParams(location.search).get('region'); } catch (e) {} }
    window.__ARENA_REGION = ['south', 'east', 'north', 'west'].indexOf(r) >= 0 ? r : 'south';
  }
  applyArenaRegion();

  let POOL   = Array.isArray(q.pool) ? q.pool : null;             // 기본 주문 + 본편에서 습득한 주문
  let MODS   = q.statMods || null;
  let RAW_CARDS = null, RAW_TIPS = null;                          // iframe 재사용 시 카드 데이터 재구축용
  window.__RELIC_NAMES = q.relicNames || {};                      // 본편 유물 이름/설명(전투 패시브 없는 스토리 유물 표시용)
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
  /* POOL = 스타터 + 본편에서 습득한 주문만 남긴다 → ENG.skillPool()이 습득 주문만 보상으로 제시 */
  function applyPoolFilter() {
    const all = ENG._ALL_SKILLS || ENG.SKILLS || [];
    if (POOL !== null) {
      const set = {};
      (ENG.STARTER_CODEX || []).forEach(id => { set[id] = 1; });
      POOL.forEach(id => { set[id] = 1; });
      ENG.SKILLS = all.filter(s => {
        if (set[s.i]) return true;
        const m = /^(.*)_inf$/.exec(s.i);
        return !!(m && set[m[1]]);
      });
    } else {
      ENG.SKILLS = all.slice();
    }
    ENG.SKILL_BY_ID = {};
    ENG.SKILLS.forEach(s => { ENG.SKILL_BY_ID[s.i] = s; });
  }
  ENG.initCards = function (data, tips) {
    RAW_CARDS = data; RAW_TIPS = tips;
    /* 이미 초기화된 뒤 다시 불리면(스탠드얼론 타이틀 재진입 등) 필터된 목록을 _ALL_SKILLS 로 덮어쓰지 않는다 */
    if (!ENG._cardsLoaded) {
      origInit.call(ENG, data, tips);
      /* 필터 전 원본 목록 — 습득 주문 풀이 바닥났을 때 보상/드래프트가 빈 화면이 되지 않도록 폴백에 쓴다 */
      ENG._ALL_SKILLS = ENG.SKILLS.slice();
      applyPoolFilter();
      window.__statMods = applyStatMods();
    } else if (!ENG._ALL_SKILLS || !ENG._ALL_SKILLS.length) {
      ENG._ALL_SKILLS = ENG.SKILLS.slice();
      applyPoolFilter();
      window.__statMods = applyStatMods();
    }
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
          if (window.__notifyRelic) window.__notifyRelic(rid);
          res.push('유물 획득: ' + ENG.relicInfo(rid).n);
          break;
        }
        case 'add_relic': {
          if (!op.id || RUN.relics.indexOf(op.id) >= 0) break;
          if (!ENG.RELIC_EFFECTS || !ENG.RELIC_EFFECTS[op.id]) break;
          RUN.relics.push(op.id);
          ENG.relicOnPickup(op.id);
          if (window.__notifyRelic) window.__notifyRelic(op.id);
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

  /* ── 전투 보상·상점·드래프트에서 고른 주문을 이번 런의 RUN.codex 에만 등록 ──
   * 설계: 본편 inventory.magic 은 '해금된 주문 풀'이고 모험 전투 보상은 이미 배운 주문 중에서만
   * 등장한다. 선택한 카드는 이번 런의 코덱스에만 들어가며 본편 인벤토리로는 역류하지 않는다. */
  window.__grantCardReward = function (id) {
    if (!id || !window.RUN) return null;
    const codex = window.RUN.codex || (window.RUN.codex = {});
    return registerAny(codex, String(id));
  };

  /* 모험 중 획득한 유물을 부모(본편) 인벤토리에 영구 추가하도록 통지 (유물은 양방향 영구 연동) */
  window.__notifyRelic = function (id) {
    if (!id || !window.RUN) return;
    const qq = window.COMBAT_PARAMS || {};
    if (!qq.embed) return;
    if (qq.mode !== 'region' && qq.mode !== 'adventure') return;
    try { parent.postMessage({ type: 'adv_reward_relic', id: String(id) }, '*'); } catch (e) {}
  };

  /* ── iframe 재사용: 새로고침 없이 새 런/모드만 초기화 ──
   * combat_mount.js 가 close() 후 iframe 을 살려 두고 open() 시 이 메시지를 보낸다. */
  function normalizeParams(p) {
    p = p || {};
    return {
      embed: true,
      mode: p.mode || 'duel',
      region: p.region || null,
      nodes: Array.isArray(p.nodes) ? p.nodes : null,
      regions: p.regions || null,
      hp: p.hp != null ? Number(p.hp) : null,
      gold: p.gold != null ? Number(p.gold) : null,
      handSize: p.handSize != null ? Number(p.handSize) : null,
      draft: p.draft != null ? Number(p.draft) : 0,
      enc: p.enc || { enemies: [{ id: 'CULTIST' }] },
      relics: Array.isArray(p.relics) ? p.relics : [],
      relicNames: p.relicNames || null,
      codex: Array.isArray(p.codex) ? p.codex : [],
      pool: Array.isArray(p.pool) ? p.pool : null,
      statMods: p.statMods || null
    };
  }

  window.__combatReset = function (rawParams) {
    const game = window.GAME;
    if (!game || !game.scene) return false;
    const np = normalizeParams(rawParams);
    /* q 객체 참조 유지: TARGET_HAND 등이 q.handSize 를 클로저로 읽는다 */
    Object.assign(q, np);
    POOL = np.pool; MODS = np.statMods;
    window.__RELIC_NAMES = np.relicNames || {};
    applyArenaRegion();
    window.__HAND = q.handSize || 6;

    /* 카드 풀 필터·능력치 보정을 새 파라미터로 다시 계산 */
    if (RAW_CARDS) {
      ENG._cardsLoaded = false;
      origInit.call(ENG, RAW_CARDS, RAW_TIPS);
      ENG._ALL_SKILLS = ENG.SKILLS.slice();
      applyPoolFilter();
      window.__statMods = applyStatMods();
    } else {
      applyPoolFilter();
    }

    window.RUN = ENG.newRun();
    const R = window.RUN;
    if (q.hp) { R.maxhp = q.hp; R.hp = q.hp; }
    if (q.gold != null) R.gold = q.gold;
    (q.relics || []).forEach(id => { if (R.relics.indexOf(id) < 0) R.relics.push(id); });
    (q.codex || []).forEach(id => ENG.registerCodex(id));
    window.__REGION_RUN = null;
    window.__regionRunFight = false;
    window.__rewardResumeRegion = false;
    window.__advResume = null;

    const sm = game.scene;
    const ensure = (key, cls) => { if (cls && !sm.getScene(key)) { try { sm.add(key, cls, false); } catch (e) {} } };
    ensure('Draft', typeof window.DraftScene === 'function' ? window.DraftScene : null);
    ensure('Region', window.RegionScene || null);
    ensure('RegionRun', window.RegionRunScene || null);

    let targetKey, targetData;
    if (q.mode === 'adventure' && typeof window.RegionScene === 'function') {
      targetKey = 'Region'; targetData = {};
    } else {
      const regionRun = (q.mode === 'region' && typeof window.RegionRunScene === 'function');
      targetKey = regionRun ? 'RegionRun' : 'Combat';
      targetData = regionRun ? {} : { enc: q.enc || { enemies: [{ id: 'CULTIST' }] }, embed: true };
      const picks = Math.max(0, Math.min(4, Number(q.draft) || 0));
      if (picks > 0 && ENG.skillPool(1).length > 0) {
        targetKey = 'Draft';
        targetData = { total: picks, step: 1, nextScene: regionRun ? 'RegionRun' : 'Combat',
                       nextData: regionRun ? {} : { enc: q.enc || { enemies: [{ id: 'CULTIST' }] }, embed: true } };
      }
    }

    /* 현재 떠 있는 씬을 모두 내린 뒤 목표 씬 시작 */
    const scenes = sm.getScenes(false);
    let driver = null;
    scenes.forEach(sc => {
      try { if (sc.scene && sc.scene.isActive() && !driver) driver = sc; } catch (e) {}
    });
    if (!driver) driver = sm.getScene('Title') || scenes[0] || null;
    scenes.forEach(sc => {
      if (sc === driver) return;
      try {
        if (sc.scene && (sc.scene.isActive() || sc.scene.isPaused() || sc.scene.isSleeping())) sc.scene.stop();
      } catch (e) {}
    });
    if (driver && driver.scene) driver.scene.start(targetKey, targetData);
    else { try { sm.start(targetKey, targetData); } catch (e) { return false; } }
    return true;
  };

  window.addEventListener('message', function (e) {
    const d = e.data;
    if (!d) return;
    if (d.type === 'combat_reuse') {
      let ok = false;
      try { ok = window.__combatReset(d.params); } catch (err) { ok = false; }
      try { parent.postMessage({ type: 'combat_reuse_ack', token: d.token, ok: ok }, '*'); } catch (err) {}
      return;
    }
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
