'use strict';
/* bridge.js — 본편(부모 창)과 전투 앱 사이의 어댑터.
 *  1) 보상 풀 제한: 본편 인벤토리에서 습득한 주문만 모험 중 코덱스 보상으로 등장
 *  2) 지능 기반 시작 드래프트 횟수(0~4회) 연동
 *  3) 능력치 보정: 계열별 대표 능력치로 카드 수치를 스케일
 *  4) 손패 장수: 지능에 따라 4~8장
 *  5) 이벤트 노드 → 부모에 adv_ 이벤트 요청, adv_resolved 수신 시 맵 복귀
 *  6) 모험 '?' 이벤트 보상(카드 변환·강화·정화·획득 / 회복 / 유물 / 골드 / 패시브)을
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
    let reg = ['south', 'east', 'north', 'west'].indexOf(r) >= 0 ? r : 'south';
    /* 녹턴앨리 지하 투기장(mode === 'arena')은 밝은 달빛 초원 대신 어두운 석조 폐허 톤(arena_west)을 쓴다 */
    if (q.mode === 'arena' && !r) reg = 'west';
    window.__ARENA_REGION = reg;
  }
  applyArenaRegion();

  /* ── 전투 앱 사운드 브리지 ────────────────────────────────────────────
   *  전투는 iframe(같은 출처)이라 부모 창의 window.GameAudio 를 그대로 쓴다.
   *  · enterBattle: 전투 시작 BGM(battle / boss) 을 잠금(lock)으로 전환
   *  · finishBattle: 승리/패배 스팅 + 잠금 해제(부모 문맥 BGM 복귀)
   *  · mapBgm: 지역 선택 / 지역 런 지도 = adventure BGM */
  var CAFX = window.CAFX = {
    _battle: false,
    ga: function () {
      try { if (window.parent && window.parent !== window && window.parent.GameAudio) return window.parent.GameAudio; } catch (e) {}
      return window.GameAudio || null;
    },
    sfx: function (name, opts) { var g = this.ga(); if (g) { try { g.playSfx(name, opts); } catch (e) {} } },
    bgm: function (key, opts) { var g = this.ga(); if (g) { try { g.playBgm(key, opts); } catch (e) {} } },
    enterBattle: function (enc) {
      var q = window.COMBAT_PARAMS || {};
      var kind = (enc && enc.kind) ? String(enc.kind) : 'normal';
      var mode = q.mode || 'duel';
      var boss = (kind === 'boss') || !!(enc && enc.boss) || mode === 'duel_tourney' || mode === 'arena';
      var key = boss ? 'boss' : 'battle';
      this._battle = true;
      this.bgm(key, { lock: true, fade: 450 });
      return key;
    },
    finishBattle: function (win) {
      this._battle = false;
      var g = this.ga(); if (!g) return;
      try { g.playSfx(win ? 'victory' : 'defeat', { cooldown: 600 }); } catch (e) {}
      try { g.unlockBgm({ fade: 900 }); } catch (e) {}
    },
    mapBgm: function () {
      this._battle = false;
      this.bgm('adventure', { fade: 600 });
    }
  };

  let POOL   = Array.isArray(q.pool) ? q.pool : null;             // 기본 주문 + 본편에서 습득한 주문
  /* 결투 클럽 토너먼트·지하 투기장: 승리 보상 후보를 '인벤토리에 습득한 주문'(q.pool)으로만 제한한다.
   * 풀 필터(applyPoolFilter)는 스탯 보정 때문에 기본 세트까지 통과시키므로, 보상 후보는 skillPool 단계에서
   * 한 번 더 좁혀 미습득·기본 세트 주문이 섞이지 않게 한다. */
  let REWARD_ONLY = null;
  function updateRewardOnly() {
    if (q.mode === 'arena' || q.mode === 'duel_tourney') {
      const set = {};
      (Array.isArray(q.pool) ? q.pool : []).forEach(id => { set[String(id)] = 1; });
      REWARD_ONLY = set;
    } else {
      REWARD_ONLY = null;
    }
  }
  updateRewardOnly();
  const origSkillPool = ENG.skillPool;
  ENG.skillPool = function (count) {
    if (!REWARD_ONLY) return origSkillPool.call(ENG, count);
    const cur = {};
    Object.keys((window.RUN && window.RUN.codex) || {}).forEach(k => { cur[window.RUN.codex[k].i] = 1; });
    const before = ENG.SKILLS;
    ENG.SKILLS = (before || []).filter(s => s && REWARD_ONLY[s.i] && !cur[s.i]);
    let out = [];
    try { out = origSkillPool.call(ENG, count); } finally { ENG.SKILLS = before; }
    return out;
  };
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
    /* 고양이 반사신경(catsith_turn1_draw_passive): 첫 턴에 카드 1장 추가 드로우.
     * origTurn 내부 드로우 목표(n = 손패 + bonusDraw)에 미리 합산해 한 번의 render()로 끝낸다.
     * (전 턴은 this.turn === 0 상태에서 진입) */
    const catsith = (window.RUN && window.RUN.passives && window.RUN.passives.catsith) ? 1 : 0;
    if (this.turn === 0 && catsith) this.bonusDraw = (this.bonusDraw || 0) + catsith;
    origTurn.apply(this, arguments);
    this.handSizeDbg = COMBAT_PARAMS_HAND;
    const target = TARGET_HAND() + (this.turn === 1 ? (this.bonusDraw || 0) : 0);
    const handBefore = this.hand.length;
    for (let g = 0; g < 40 && this.hand.length < target; g++) {
      const before = this.hand.length;
      this.drawCards(1);
      if (this.hand.length === before) break;
    }
    var el = document.getElementById('dbg');
    if (el) el.textContent = 'HAND=' + this.hand.length + ' TARGET=' + target +
      ' PILE=' + this.drawPile.length + ' DECK=' + (window.RUN ? RUN.deck.length : -1) +
      ' PARAM=' + JSON.stringify(q.handSize) + ' PCODE=' + (this.handSizeDbg || '');
    /* 추가 드로우가 실제로 있었고 소환 연출 중이 아닐 때만 다시 그린다.
     * (render() 는 tileRoot 를 파괴하므로 소환 트윈 도중 호출하면 busy 고착 → 턴 교착) */
    if (this.hand.length !== handBefore && this.scene && this.scene.render && !this.scene.busy) this.scene.render();
  };

  const origCreate = CombatScene.prototype.create;
  CombatScene.prototype.create = function () {
    origCreate.apply(this, arguments);
    window.__initPhase = false;
  };


  /* ── 모험 '?' 이벤트 보상 적용 ─────────────────────────────────────────
   * 부모 fullmodal_adventure.js 가 이벤트 종료 시 보낸 ops 를 현재 런(RUN)에 반영한다.
   * RUN(코덱스·체력·유물·골드)은 iframe 안에서 전투↔맵 전환에도 유지되므로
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
    /* 3·4티어 주문을 얻어도 인피니툼(_inf)은 자동 등록하지 않는다.
     * 인피니툼은 같은 심볼 3·4티어 2장을 실제로 합성해야 얻어진다 (combat.js canMerge/slide). */
    return { sk: copy, replaced: replaced ? replaced.n : null, inf: null };
  }
  function relicTierOf(id) {
    const sts = (window.STS && window.STS.relics && window.STS.relics[id]) || null;
    if (sts && sts.tier) return String(sts.tier);
    const ex = ENG.EXTRA_RELICS && ENG.EXTRA_RELICS[id];
    return (ex && ex.tier) || 'Common';
  }
  /* 이벤트 보상 중 화면 확인이 필요한 항목(가마솥 선택 / 정화·강화 결과 알림).
   * applyAdvOps 에서 예약하고, adv_resolved 때 CauldronScene 으로 띄운 뒤 맵 복귀를 미룬다. */
  let pendingAdvUi = null;

  /* ── 고대 가마솥(? 이벤트): 선택한 코덱스 주문 1장을 상위 주문으로 변환 ──
   *  · 합성 그래프가 깨지지 않도록 심볼 슬롯(oldSym)은 유지하고 카드만 바꾼다.
   *  · 더 높은 티어(+1 우선)를 고르고, 최고 티어(4)면 같은 티어의 다른 주문으로 대체한다. */
  function skillTierAt(sym, sk) {
    const slotTier = ENG.tierOf(String(sym));
    const own = sk && sk.ownSym ? String(sk.ownSym) : String(sym);
    return Math.max(slotTier, ENG.tierOf(own));
  }
  function transformCandidates(oldSym) {
    const RUN = window.RUN;
    const old = (RUN && RUN.codex) ? RUN.codex[oldSym] : null;
    if (!old || String(oldSym).indexOf('!') >= 0 || old.inf) return [];
    const all = allSkills().filter(s => s && s.i && !s.inf && !s.curse && !/저주/.test(String(s.n || '')) && String(s.s).indexOf('!') < 0);
    const oldTier = skillTierAt(oldSym, old);
    const oldId = old.i;
    const higher = all.filter(s => s.i !== oldId && ENG.tierOf(s.s) > oldTier && ENG.tierOf(s.s) <= 4);
    const wantTier = Math.min(4, oldTier + 1);
    const near = higher.filter(s => ENG.tierOf(s.s) === wantTier);
    if (near.length) return near;
    if (higher.length) return higher;
    return all.filter(s => s.i !== oldId && ENG.tierOf(s.s) === oldTier);
  }
  window.__cauldronCandidates = function (sym) {
    try { return transformCandidates(String(sym)).map(s => ({ i: s.i, n: s.n, s: s.s, tier: ENG.tierOf(s.s) })); }
    catch (e) { return []; }
  };
  window.__cauldronTransform = function (sym) {
    const RUN = window.RUN;
    if (!RUN || !RUN.codex) return null;
    sym = String(sym);
    const old = RUN.codex[sym];
    if (!old) return null;
    const pool = transformCandidates(sym);
    if (!pool.length) return null;
    const nb = pool[Math.floor(RUN.rng() * pool.length)];
    const oldSnap = cloneSk(old);
    oldSnap.s = sym; oldSnap.up = !!old.up;
    const copy = cloneSk(nb);
    copy.s = sym;                 /* 심볼 슬롯 유지 */
    copy.ownSym = nb.s;           /* 새 주문 본래 심볼(티어 추적용 — 연속 변환 판정) */
    RUN.codex[sym] = copy;
    const oldTier = skillTierAt(sym, old);
    const newTier = ENG.tierOf(nb.s);
    return {
      sym: sym, oldSkill: oldSnap, newSkill: copy,
      oldName: old.n + (old.up ? '+' : ''), newName: copy.n + (copy.up ? '+' : ''),
      newId: copy.i, newSymbol: nb.s, slotTier: oldTier, newTier: newTier,
      kind: newTier > oldTier ? 'higher' : 'same'
    };
  };
  /* 확인 씬을 띄우지 못했을 때만 쓰는 폴백: 예전처럼 무작위 1장을 변환 */
  function randomTransformOneHigher() {
    const RUN = window.RUN;
    const codex = RUN && RUN.codex;
    if (!codex) return;
    const keys = Object.keys(codex).filter(k => codex[k] && codex[k].i && k.indexOf('!') < 0 && !codex[k].inf);
    let cand = keys.filter(k => k.length >= 2);
    if (!cand.length) cand = keys;
    if (!cand.length) return;
    window.__cauldronTransform(cand[Math.floor(RUN.rng() * cand.length)]);
  }
  /* 이벤트 결과 확인 씬(CauldronScene)을 현재 모험 맵/지역 선택 화면 위에 띄운다.
   * 결과 씬이 떠 있는 동안 뒤의 맵 씬은 sleep 시켜 — 화면에는 결과 씬 하나만 렌더한다
   * (입력 간섭 방지 + WebGL 부담 절감). 결과 화면을 닫으면 깨워서 지도가 다시 그려진다. */
  function openAdvUi(spec, resume) {
    const game = window.GAME;
    if (!game || !game.scene || typeof window.CauldronScene !== 'function') return false;
    try {
      const sm = game.scene;
      if (!sm.getScene('Cauldron')) sm.add('Cauldron', window.CauldronScene, false);
      const slept = [];
      sm.getScenes(true).forEach(sc => {
        try {
          const k = sc.sys && sc.sys.settings ? sc.sys.settings.key : null;
          if (k && k !== 'Cauldron') { sm.sleep(k); slept.push(k); }
        } catch (e) {}
      });
      sm.start('Cauldron', { spec: spec, resume: resume || null, slept: slept });
      if (typeof sm.bringToTop === 'function') sm.bringToTop('Cauldron');
      return true;
    } catch (e) { return false; }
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
          /* 고대 가마솥: 어떤 주문을 바꿀지 사용자가 직접 고르도록 선택 UI 를 예약한다.
           * 실제 변환은 adv_resolved 직후 CauldronScene 이 window.__cauldronTransform 으로 수행. */
          pendingAdvUi = { kind: 'cauldron' };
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
          /* 결과를 토스트(전투 앱 뒤에 가려짐) 대신 확인 화면으로 보여 준다 */
          if (!pendingAdvUi) pendingAdvUi = {
            kind: 'notice',
            title: '고대 서고 · 기초 주문 강화',
            subtitle: names.length ? '기초 주문 ' + names.length + '장이 강화(+)되었습니다' : '강화할 기초 주문이 없습니다',
            lines: names.map(n => n + ' → ' + n + '+')
          };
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
          /* 결과를 토스트(전투 앱 뒤에 가려짐) 대신 확인 화면으로 보여 준다 */
          if (!pendingAdvUi) pendingAdvUi = {
            kind: 'notice',
            title: '성수대 정화 결과',
            subtitle: names.length ? '저주 카드 ' + names.length + '장을 일괄 정화했습니다' : '정화할 저주 카드가 없었습니다',
            lines: names.map(n => n + ' — 저주 정화')
          };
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
        case 'lose_hp': {
          const amt = Math.max(1, Number(op.amt) || 0);
          const before = RUN.hp;
          RUN.hp = Math.max(1, RUN.hp - amt);
          res.push('체력 감소: -' + (before - RUN.hp) + ' (' + RUN.hp + '/' + RUN.maxhp + ')');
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
          const rid0 = op.id == null ? '' : String(op.id);
          if (!rid0 || RUN.relics.indexOf(rid0) >= 0) break;
          /* 전투 패시브가 없는 본편 스토리 유물(아이콘 표에 있음)도 런에 넣는다 */
          const known = (ENG.RELIC_EFFECTS && ENG.RELIC_EFFECTS[rid0]) || (window.RELICICON && RELICICON.url(rid0));
          if (!known) break;
          RUN.relics.push(rid0);
          ENG.relicOnPickup(rid0);
          if (window.__notifyRelic) window.__notifyRelic(rid0);
          res.push('유물 획득: ' + ENG.relicInfo(rid0).n);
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

  /* ── 전투 보상·드래프트에서 고른 주문을 이번 런의 RUN.codex 에만 등록 ──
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
    updateRewardOnly();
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
    pendingAdvUi = null;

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
      /* 재사용 초기화 성공 시점에만 토큰을 세운다 — 부모 타이머가 ack 지연 중에도 재로드를 건너뛸 수 있게 */
      if (ok) window.__combatReuseToken = d.token;
      try { parent.postMessage({ type: 'combat_reuse_ack', token: d.token, ok: ok }, '*'); } catch (err) {}
      return;
    }
    if (d.type === 'adv_resolved') {
      const fn = (typeof window.__advResume === 'function') ? window.__advResume : null;
      window.__advResume = null;
      if (pendingAdvUi) {
        const spec = pendingAdvUi;
        pendingAdvUi = null;
        /* 가마솥 선택 / 정화·강화 결과 확인 화면을 띄우고, [모험 맵으로 돌아가기] 가 fn() 을 호출한다 */
        if (openAdvUi(spec, fn)) return;
        if (spec.kind === 'cauldron') { try { randomTransformOneHigher(); } catch (err) {} }
      }
      if (fn) fn();
    } else if (d.type === 'adv_rewards' && Array.isArray(d.ops)) {
      let results = [];
      try { results = applyAdvOps(d.ops); } catch (err) { results = []; }
      try { parent.postMessage({ type: 'adv_rewards_ack', results: results }, '*'); } catch (err) {}
    }
  });

  /* ── 포인터 좌표 변환 하드닝 ─────────────────────────────────────────────
   * Phaser 기본 변환은 부트 때 캐시한 canvasBounds 와 displayScale 에 의존한다.
   * iframe/호스트 크기·레이아웃이 바뀐 뒤 캐시가 낡으면 클릭 좌표가 "표시 배율만큼"
   * 밀려 버튼이 안 눌리는 일이 생긴다(턴 종료·게임오버 버튼 등).
   * 매 포인터 이벤트마다 
   * live getBoundingClientRect() 로 직접 환산해 그런 어긋남을 원천 차단한다. */
  (function installRobustPointerTransform(){
    function patch(){
      var g = window.GAME;
      if (!g || !g.input || !g.scale || !g.scale.canvas) return false;
      if (g.input.__robustPointer) return true;
      var sm = g.scale;
      g.input.transformPointer = function(pointer, pageX, pageY, wasMove){
        var pos = pointer.position, prev = pointer.prevPosition;
        if (!pos || !prev) return;
        prev.x = pos.x; prev.y = pos.y;
        var r = sm.canvas.getBoundingClientRect();
        var bw = (sm.baseSize && sm.baseSize.width) || window.GW || 1080;
        var bh = (sm.baseSize && sm.baseSize.height) || window.GH || 1920;
        var rw = r.width || bw, rh = r.height || bh;
        var x = (pageX - r.left - (window.pageXOffset || 0)) * (bw / rw);
        var y = (pageY - r.top - (window.pageYOffset || 0)) * (bh / rh);
        var h = pointer.smoothFactor;
        if (wasMove && h !== 0) { pos.x = x * h + prev.x * (1 - h); pos.y = y * h + prev.y * (1 - h); }
        else { pos.x = x; pos.y = y; }
      };
      g.input.__robustPointer = true;
      return true;
    }
    if (!patch()) {
      var tries = 0;
      var t = setInterval(function(){
        if (patch() || ++tries > 400) clearInterval(t);
      }, 40);
    }
  })();
})();
