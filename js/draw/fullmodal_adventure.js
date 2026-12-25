'use strict';
/* fullmodal_adventure.js — 결투·모험(전투 앱) 브리지.
 * 전투는 js/minigame/combat_mount.js 가 iframe 오버레이로 띄운다.
 *  · 본편 능력치 → 전투 파라미터 (지능=손패 수, 체력=시작 HP, 보유 주문=풀, 능력치=카드 보정)
 *  · 맵의 이벤트(?) 노드 → adv_* 트리거 재생 후 전투 맵으로 복귀
 *  · 승리 보상 → 본편 마법 인벤토리
 */
(function (global) {
  const D = global.GAME_DATA;
  let launched = false;
  let advBusy = false;
  let regionRun = null;   // 스케줄 모험: { active, region, awaitFight } — 보스/게임오버까지 유지
  let duelCarry = { key: '', codex: [] };   // 결투 클럽 토너먼트·지하 투기장 라운드 간 인계 코덱스(보상으로 고른 주문)

  function fmCfg() {
    const fm = D.masters.config && D.masters.config.fullmodal;
    return (fm && (fm.adventure || fm.duel)) || {};
  }
  /* ── 슬더스1 4막 인카운터 표 (assets/json/combat/encounters.json) ──
   *  위험도(config/region.js danger: south 1, east 2, north 3, west 4)와 1:1 대응 */
  const ACT_OF = { south: 1, east: 2, north: 3, west: 4 };
  let ENC = null;
  let curRegion = null, curRoot = null;
  fetch('assets/json/combat/encounters.json', { cache: 'no-cache' })
    .then(r => r.json()).then(j => { ENC = j; }).catch(() => {});

  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function resolveEnemies(list) {
    return (list || []).map(e => {
      const o = { id: e.id };
      if (Array.isArray(e.hp)) o.hp = randInt(e.hp[0], e.hp[1]);
      else if (e.hp != null) o.hp = e.hp;
      /* 막별 난이도 배율 — 반드시 전투까지 전달되어야 한다 */
      if (e.dmgMul != null) o.dmgMul = Number(e.dmgMul);
      if (e.blkMul != null) o.blkMul = Number(e.blkMul);
      return o;
    });
  }
  function pickOne(arr) { return (arr && arr.length) ? arr[Math.floor(Math.random() * arr.length)] : null; }

  function advCfg() { return (D.masters.config && D.masters.config.adv) || {}; }

  function magicItems() {
    const it = D.masters.items || {};
    const list = Array.isArray(it) ? it : (it.items || []);
    return list.filter(x => x && x.tab === 'magic').map(x => x.id);
  }
  /* 전투에서 실제로 쓸 수 있는 주문 id만: items.json 마법 탭 ∩ assets/json/combat/cards.json.
   * 이벤트 카드(*_card)도 카드 정의가 등록되어 있으면 보상·드래프트 풀에 포함된다.
   * (cards.json 로드 실패 시 폴백에서만 마법서 '2' 와 *_card 를 제외) */
  function combatSpells() {
    const all = magicItems();
    const cards = (D.masters.cards && D.masters.cards.cards) || [];
    if (cards.length) {
      const ok = {};
      cards.forEach(c => { if (c && c.id) ok[c.id] = 1; });
      return all.filter(id => ok[id]);
    }
    return all.filter(id => id !== '2' && !/_card$/.test(String(id)));
  }
  function ownedSpells() {
    const arr = (D.state.inventory && D.state.inventory.magic) || [];
    return arr.filter(v => v != null);
  }
  /* 본편 인벤토리의 유물(영구 연동): 런 시작 시 전부 RUN.relics 로 들고 시작한다 */
  function ownedRelics() {
    const arr = (D.state.inventory && D.state.inventory.relic) || [];
    return arr.filter(v => v != null).map(String);
  }
  /* 전투 패시브가 없는 스토리 유물까지 전투 앱에서 이름/설명으로 보여 주기 위한 표 (보유 유물만) */
  function relicNameMap(ids) {
    const it = D.masters.items || {};
    const list = Array.isArray(it) ? it : (it.items || []);
    const want = {};
    (ids || []).forEach(id => { want[String(id)] = 1; });
    const out = {};
    list.forEach(x => {
      if (x && x.tab === 'relic' && x.id != null && want[String(x.id)]) {
        out[String(x.id)] = { n: x.name || String(x.id), d: x.desc || '', tier: x.tier != null ? x.tier : null };
      }
    });
    return out;
  }
  function num(k) { const v = Number(D.getSystemVar(k, true)); return isFinite(v) ? v : 30; }

  function handSize() {
    const v = 4 + Math.floor((num('_int') - 20) / 20);
    return Math.max(4, Math.min(8, v));
  }
  function startHp() {
    const cfg = fmCfg();
    return Math.round((cfg.hpBase != null ? cfg.hpBase : 40) + num('_sta'));
  }

  /* ── 지역(동/서/남/북) · 토너먼트 ── */
  const REGIONS = ['east', 'south', 'west', 'north'];
  function regionRoots(reg) {
    return (advCfg().roots || []).filter(r => r.indexOf('adv_' + reg + '_') === 0);
  }
  /* ── 지역 `?` 이벤트 진입 가능 여부 ──
   *  선행 아이템(has_*)/능력치 조건이 모자라자마자 adv_node_skip 으로 끝나는 이벤트는
   *  노드 배정·랜덤 선택 풀에서 제외해 다른 이벤트로 대체한다(검은 화면 방지). */
  function advRootRunnable(id) {
    if (!id) return false;
    let acts = null;
    try { acts = D.trigger(id); } catch (e) { acts = null; }
    if (!Array.isArray(acts)) return true;
    for (let i = 0; i < Math.min(acts.length, 3); i++) {
      const a = acts[i];
      if (!a || a.cmd !== 'run_if' || a.condition == null) continue;
      let ok = true;
      try { ok = D.testCond(a.condition); } catch (e) { ok = true; }
      const chosen = ok ? a.trigger_id_true : a.trigger_id_false;
      if (chosen === 'adv_node_skip') return false;
    }
    return true;
  }
  function advRegionRoots(region) {
    return regionRoots(region).filter(r => advRootRunnable(r));
  }

  function regionParam() {
    const meta = advCfg().regions || {};
    const out = {};
    REGIONS.forEach(k => {
      const roots = advRegionRoots(k);
      const fresh = roots.filter(r => Number(D.getVar('fired_' + r)) !== 1);
      const m = meta[k] || {};
      out[k] = { label: m.label || k, desc: m.desc || '', danger: m.danger || 1,
                 fresh: fresh.length, total: roots.length };
    });
    return out;
  }
  function inTourney() { return Number(D.getSystemVar('_tourney_active')) === 1; }
  /* 녹턴앨리 투기장: 결투 클럽 토너먼트와 같은 전투 로직을 쓰되 상태 플래그를 완전히 분리한다. */
  function inArena() { return Number(D.getSystemVar('_arena_active')) === 1; }
  function tourneyRound() {
    const arena = inArena();
    const t = (D.masters.config && (arena ? D.masters.config.arena : D.masters.config.tourney)) || {};
    const rs = t.rounds || [];
    const n = Math.max(0, Math.min(rs.length - 1, Number(D.getSystemVar('_tourney_round')) || 0));
    return { idx: n, cfg: rs[n] || null, total: rs.length };
  }

  /* 지역(막) + 이벤트 성격(elite/boss)으로 인카운터를 고른다.
   *  일반전은 슬더스1처럼 막 초반 3전은 약한 풀, 이후 강한 풀. */
  function encFor(regionOverride) {
    if (!ENC || !ENC.acts) return null;
    const reg = regionOverride || curRegion;
    const act = String(ACT_OF[reg] || 1);
    const a = ENC.acts[act];
    if (!a) return null;
    const id = String(curRoot || '');
    let pool, kind = 'normal';
    if (/boss/i.test(id)) { pool = a.boss; kind = 'boss'; }
    else if (/elite/i.test(id)) { pool = a.elite; kind = 'elite'; }
    else {
      const roots = regionRoots(reg);
      const seen = roots.filter(r => Number(D.getVar('fired_' + r)) === 1).length;
      pool = (seen < 3 ? a.weak : a.strong);
      if (!pool || !pool.length) pool = a.strong;
      if (!pool || !pool.length) pool = a.weak;
    }
    const enc = pickOne(pool);
    if (!enc) return null;
    return { enemies: resolveEnemies(enc.enemies), kind: kind, encName: enc.name, act: Number(act) };
  }

  /* ── 지역 런 노드 목록: 일반 이벤트(섞음) → 정예 → 보스 ── */
  function regionNodes(region) {
    const roots = advRegionRoots(region);
    const isBoss = id => /boss/i.test(id), isElite = id => /elite/i.test(id);
    const ev = roots.filter(id => !isBoss(id) && !isElite(id));
    const el = roots.filter(isElite), bs = roots.filter(isBoss);
    for (let i = ev.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = ev[i]; ev[i] = ev[j]; ev[j] = t;
    }
    return ev.map(id => ({ id, kind: 'event' }))
      .concat(el.map(id => ({ id, kind: 'elite' })))
      .concat(bs.map(id => ({ id, kind: 'boss' })));
  }

  /* fullmodal_adventure.js 내 handSize() 바로 아래에 추가 및 buildParams() 교체 */
  function draftCount() {
    // 기본 지능(30) = 0회, 이후 15마다 +1회 (45→1, 60→2, 75→3, 90+→4회)
    const picks = Math.floor((num('_int') - 30) / 15);
    return Math.max(0, Math.min(4, picks));
  }

  function starterIds() {
    const cardsDoc = (D.masters && D.masters.cards) || {};
    return Array.isArray(cardsDoc.starterCodex) && cardsDoc.starterCodex.length
      ? cardsDoc.starterCodex.map(String)
      : ['defend', 'strike', 'confusion', 'salvio', 'depulso'];
  }

  function buildParams(runRegion) {
    const cfg = fmCfg();
    const all = combatSpells();
    const spellSet = {};
    all.forEach(id => { spellSet[id] = 1; });

    const starters = starterIds();
    const starterMap = {};
    starters.forEach(id => { starterMap[id] = 1; });

    /* 본편 인벤토리에서 습득한 전투 지원 주문 (중복 제거) */
    const owned = Array.from(new Set(ownedSpells().map(String).filter(id => spellSet[id])));
    const ownedSet = {};
    owned.forEach(id => { ownedSet[id] = 1; });

    const regionMode = Number(D.getSystemVar('_adv_region_mode')) === 1;
    if (regionMode) D.setSystemVar('_adv_region_mode', 0);
    const tourney = (inTourney() || inArena()) && !regionMode && !runRegion;
    const arenaMode = inArena() && !regionMode && !runRegion;
    const tr = tourney ? tourneyRound() : null;

    /* 이번 모험에서 보상·시작 드래프트로 등장 가능한 풀 = 기본 세트 ∪ 습득한 주문 */
    const runPool = starters.slice();
    owned.forEach(id => { if (!starterMap[id]) runPool.push(id); });
    /* 결투 클럽 토너먼트·지하 투기장: 승리 보상으로 등장 가능한 주문 = 인벤토리에 습득한 주문만 */
    const duelPool = owned.slice();
    /* 연승 중에는 앞 라운드에서 고른 보상 주문을 다음 라운드 코덱스로 인계한다.
     * 새 대회 시작(라운드 0)이거나 모드가 바뀌면 인계 목록을 비운다. */
    let duelCodex = [];
    if (tourney) {
      const ck = arenaMode ? 'arena' : 'tourney';
      if (tr.idx === 0 || duelCarry.key !== ck) duelCarry = { key: ck, codex: [] };
      duelCodex = duelCarry.codex.slice();
    }
    const encRun = (tourney && tr.cfg && tr.cfg.enemies)
      ? { enemies: tr.cfg.enemies, kind: tr.cfg.kind || 'normal' }
      : (encFor(runRegion || curRegion) || cfg.enc || { enemies: [{ id: 'CULTIST' }] });
    const carried = Number(D.getSystemVar('_hp_left')) || 0;

    return {
      base: cfg.app || 'combat/index.html',
      mode: runRegion ? 'region' : (regionMode ? 'adventure' : (arenaMode ? 'arena' : (tourney ? 'duel_tourney' : 'duel'))),
      region: runRegion || null,
      nodes: runRegion ? regionNodes(runRegion) : null,
      regions: (runRegion || regionMode) ? regionParam() : null,
      round: tourney ? tr.idx : 0,
      hp: tourney ? Math.max(1, carried > 0 ? carried : startHp()) : startHp(),
      gold: Math.max(0, Number(D.getSystemVar('_coin')) || 0),
      handSize: handSize(),
      /* 투기장은 시작 드래프트 없음 — 보상 풀은 토너먼트와 같이 인벤토리 보유 주문만 */
      draft: arenaMode ? 0 : draftCount(),          // 지능 기반 시작 추가 마법 선택 횟수 (0~4)
      enc: encRun,
      codex: duelCodex,             // 시작 코덱스는 starterCodex 고정 + 토너먼트/투기장 연승 중 고른 보상 주문 인계
      pool: tourney ? duelPool : runPool,            // 토너먼트·투기장은 인벤토리 보유 주문만 보상 후보 / 모험은 기본 세트 ∪ 습득 주문
      relics: ownedRelics(),        // 본편 인벤토리의 유물을 전부 들고 시작 (유물 양방향 영구 연동)
      relicNames: relicNameMap(ownedRelics()),
      statMods: {
        _int: num('_int'), _sta: num('_sta'), _mag: num('_mag'),
        _cha: num('_cha'), _chm: num('_chm'), _mor: num('_mor')
      }
    };
  }


  function done(win, payload) {
    launched = false;
    sceneFade = false; sceneFadeSeq++;   // 전환 페이드 중 종료돼도 블랙아웃 플래그가 남지 않게
    if (payload && payload.abort) {
      global.GAME_LAYERS.showFullModal(null);
      if (regionRun) {
        regionRun = null;
        global.GAME_INTERP.releaseHold();
        return;
      }
      /* 중단(Esc)은 패배로 기록 — 직전 전투의 _adventure_result 가 남아 승리로 처리되지 않게 */
      D.setSystemVar('_adventure_result', 0);
      global.GAME_INTERP.resumeFromFullModal();
      return;
    }
    D.setSystemVar('_adventure_result', win ? 1 : 0);
    if (payload) {
      if (payload.hp != null) D.setSystemVar('_hp_left', Math.max(0, Math.round(payload.hp)));
      /* 결투 클럽 토너먼트·지하 투기장: 보상으로 고른 주문이 든 코덱스를 다음 라운드로 인계 */
      if (win && Array.isArray(payload.codexExtra) && (inTourney() || inArena())) {
        duelCarry.codex = payload.codexExtra.map(String).filter(Boolean);
      }
    }
    global.GAME_LAYERS.showFullModal(null);
    const I = global.GAME_INTERP;
    /* 지역 런 종료(보스 클리어 / 게임오버): 붙잡아 둔 스택을 풀어 본게임 흐름(set_idle·정산)을 이어 간다 */
    if (regionRun) {
      regionRun = null;
      I.releaseHold();
      return;
    }
    /* 호출 트리거에 남은 액션(run_if _adventure_result 등)이 있으면 그쪽이 우선 */
    I.resumeFromFullModal();
    if (I.running || I.waiting) return;
    const trig = fmCfg().on_result || null;
    if (trig && D.trigger(trig)) I.run(trig);
  }

  /* ── 이벤트 노드: 아직 안 본 adv_ 루트를 하나 골라 재생 ── */
  function pickRoot(region) {
    const roots = region ? advRegionRoots(region) : (advCfg().roots || []).filter(r => advRootRunnable(r));
    const fresh = roots.filter(r => Number(D.getVar('fired_' + r)) !== 1);
    const pick = (fresh.length ? fresh : roots);
    if (!pick.length) return null;
    const rng = D.masters.config && D.masters.config.rngSeed ? 1 : Math.random();
    return pick[Math.floor(rng * pick.length)];
  }

  /* ── 결투 클럽 토너먼트 시작 ── */
  function startTournament() {
    launched = false;
    advBusy = false;
    if (global.CombatGame) global.CombatGame.close();
    /* _tourney_active/_tourney_round/_hp_left 초기화는 duel_club_tourney 트리거가 한다 */
    global.GAME_LAYERS.showFullModal(null);
    global.GAME_INTERP.run('duel_club_tourney');
  }

  /* ── 미니게임 ↔ 이벤트씬 전환 페이드 ──────────────────────────────
   *  · 들어갈 때 : 전투 iframe 위 검은 오버레이 fade-out → iframe 숨김(본게임 캔버스는 black 배경
   *                + 스탠드/HUD 숨김) → 이벤트 UI 세팅 → all 필터 fade-in
   *  · 나올 때   : all 필터 fade-out → iframe 복귀 + 검은 오버레이 fade-in
   *  · 스크립트가 이미 all_fade_out(all 필터 불투명)/fade 진행 중이면 이중 페이드를 건너뛴다. */
  let sceneFade = false;     // 전환 페이드 중(본게임 캔버스는 검은 이벤트 배경 유지)
  let sceneFadeSeq = 0;

  function fadeWaiting() {
    const J = global.GAME_INTERP;
    return !!(J && J.waiting && J.waiting.kind === 'fade');
  }
  function allAlpha() {
    const L = global.GAME_LAYERS;
    return (L && L.filters && L.filters.all) ? (Number(L.filters.all.alpha) || 0) : 0;
  }
  function animateAll(to, ms, done) {
    const L = global.GAME_LAYERS;
    if (!L || !L.filters || !L.filters.all) { sceneFade = false; if (done) done(); return; }
    const from = allAlpha();
    const col = L.filters.all.color || '#000';
    const seq = ++sceneFadeSeq;
    const start = performance.now();
    function step() {
      if (seq !== sceneFadeSeq) return;
      const p = Math.min(1, (performance.now() - start) / Math.max(1, ms));
      const e = p * p * (3 - 2 * p);
      L.setFilter('all', from + (to - from) * e, col);
      if (p < 1) requestAnimationFrame(step);
      else { L.setFilter('all', to, col); if (done) done(); }
    }
    step();
  }
  /* 이벤트 UI 세팅 직후 검은 화면에서 fade-in. 스크립트가 자체 fade_in 중이면 양보(이중 페이드 방지) */
  function fadeMainIn(ms) {
    if (fadeWaiting()) { sceneFade = false; return; }
    if (allAlpha() <= 0.005) { sceneFade = false; return; }
    animateAll(0, ms || 480, () => { sceneFade = false; });
  }
  /* 이벤트 종료 → 전투 iframe 복귀: 본게임을 검게 fade-out 후 복귀 + 오버레이 fade-in */
  function leaveEventWithFade() {
    const CG = global.CombatGame;
    const go = () => {
      if (CG && typeof CG.fadeOverlay === 'function') CG.fadeOverlay(1, 1, 0);
      if (CG) CG.resume();
      const L = global.GAME_LAYERS;
      if (L && L.setFilter) { sceneFadeSeq++; L.setFilter('all', 0, (L.filters.all && L.filters.all.color) || '#000'); }
      /* 이벤트 보상(카드 변환·강화·회복·유물 등)을 먼저 런에 반영한 뒤 맵 복귀 신호를 보낸다 */
      flushAdvRewards();
      if (CG) CG.notifyAdvResolved();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (CG && typeof CG.fadeOverlay === 'function') CG.fadeOverlay(1, 0, 420, () => { sceneFade = false; });
        else sceneFade = false;
      }));
    };
    if (allAlpha() >= 0.985) { go(); return; }
    sceneFade = true;
    animateAll(1, 320, go);
  }

  /* 지역 런 이벤트는 전투 iframe 을 숨기고 본게임 캔버스에서 재생한다.
   * 스케줄 실행(sys_month_execute)의 all_fade_out(검은 암전)은 여기서 즉시 지우지 않고
   * 전환 페이드가 fade-in 으로 풀어 준다. 타이틀 카드만 정리한다. */
  function revealMainForEvent() {
    const L = global.GAME_LAYERS;
    if (!L) return;
    if (global.DrawTitleCard && global.DrawTitleCard.active) {
      global.DrawTitleCard.hide();
      L.setVisible('title_card', false);
    }
  }

  /* ── 모험 '?' 이벤트 보상 → 전투 런 반영 ─────────────────────────────
   * 이벤트 스크립트는 set_var 플래그 / add_item / _coin 변경으로 보상을 표현하는데
   * 전투 앱의 RUN(코덱스·체력·유물)은 iframe 안에 따로 있어 아무도 읽지 않았다.
   * 이벤트 시작 전후의 본편 상태를 비교해 전투 앱이 실행할 수 있는 op 목록으로 바꿔 보낸다. */
  let advSnap = null;
  function advSnapState() {
    const st = D.state || {};
    const inv = st.inventory || {};
    return {
      vars: Object.assign({}, st.vars || {}),
      magic: (inv.magic || []).slice(),
      relic: (inv.relic || []).slice(),
      coin: Number(D.getSystemVar('_coin')) || 0,
    };
  }
  function combatCardSet() {
    const doc = (D.masters && D.masters.cards) || {};
    const arr = Array.isArray(doc.cards) ? doc.cards : [];
    const set = {};
    arr.forEach(c => { if (c && c.id) set[String(c.id)] = 1; });
    return set;
  }
  function diffAddedIds(before, after) {
    const cnt = {};
    (before || []).forEach(v => { if (v != null) cnt[v] = (cnt[v] || 0) + 1; });
    const out = [];
    (after || []).forEach(v => {
      if (v == null) return;
      if (cnt[v]) { cnt[v]--; return; }
      out.push(v);
    });
    return out;
  }
  function buildAdvOps(before) {
    const ops = [];
    if (!before) return ops;
    const now = advSnapState();
    const v = now.vars, b = before.vars;
    const rose = k => Number(b[k] || 0) !== 1 && Number(v[k] || 0) === 1;
    if (rose('deck_transform_one_higher')) ops.push({ type: 'transform_one_higher' });
    if (rose('transform_basic_strike_to_starlight')) ops.push({ type: 'transform_card', from: 'strike', to: 'starlight_arrow_card' });
    if (rose('upgrade_all_basic_cards')) ops.push({ type: 'upgrade_all_basic' });
    if (rose('remove_all_curse_cards')) ops.push({ type: 'remove_curses' });
    if (rose('adv_heal_30_percent')) ops.push({ type: 'heal_pct', pct: 30 });
    if (rose('adv_heal_full_hp')) ops.push({ type: 'heal_full' });
    if (rose('adv_lose_hp_15')) ops.push({ type: 'lose_hp', amt: 15 });
    if (rose('random_common_relic_gain')) ops.push({ type: 'grant_relic', tier: 'common' });
    if (rose('random_rare_relic_gain')) ops.push({ type: 'grant_relic', tier: 'rare' });
    if (rose('catsith_turn1_draw_passive')) ops.push({ type: 'passive', id: 'catsith' });
    if (rose('warp_to_pre_boss')) ops.push({ type: 'warp', target: 'pre_boss' });
    if (rose('warp_to_south_elite')) ops.push({ type: 'warp', target: 'elite' });

    const cards = combatCardSet();
    diffAddedIds(before.magic, now.magic).forEach(id => {
      if (cards[id]) ops.push({ type: 'add_card', id: id });
    });
    diffAddedIds(before.relic, now.relic).forEach(id => {
      ops.push({ type: 'add_relic', id: id });
    });
    const dcoin = Math.round(now.coin - before.coin);
    if (dcoin !== 0) ops.push({ type: 'gold', delta: dcoin });
    return ops;
  }
  /* 이벤트 보상 플래그는 한 번 소모하면 0으로 되돌린다 — 같은 ? 이벤트(가마솥·성수대 등)를
   * 런 안에서 다시 만났을 때 rose() 가 다시 0→1 을 감지해 보상이 또 발동하도록. */
  const ADV_REWARD_FLAGS = [
    'deck_transform_one_higher', 'transform_basic_strike_to_starlight',
    'upgrade_all_basic_cards', 'remove_all_curse_cards',
    'adv_heal_30_percent', 'adv_heal_full_hp', 'adv_lose_hp_15',
    'random_common_relic_gain', 'random_rare_relic_gain',
    'catsith_turn1_draw_passive',
    'warp_to_pre_boss', 'warp_to_south_elite'
  ];
  function flushAdvRewards() {
    const before = advSnap;
    advSnap = null;
    if (!before) return;
    const ops = buildAdvOps(before);
    ADV_REWARD_FLAGS.forEach(k => { if (Number(D.getVar(k) || 0) === 1) D.setVar(k, 0); });
    if (!ops.length) return;
    const CG = global.CombatGame;
    if (CG && typeof CG.applyAdvRewards === 'function') CG.applyAdvRewards(ops);
  }
  /* 전투 앱이 보상을 런에 적용한 뒤 돌려보내는 요약(adv_rewards_ack)을 토스트로 보여 준다 */
  global.addEventListener('message', function (e) {
    const d = e.data;
    if (!d || d.type !== 'adv_rewards_ack') return;
    const res = Array.isArray(d.results) ? d.results.filter(Boolean) : [];
    if (!res.length) return;
    /* 토스트 문구·표시는 직접 띄운다 — I.jump() 는 진행 중인 모험/보스 waiting·콜스택을 깨뜨린다 */
    const msg = res.join(' · ');
    D.setVar('adv_rewards_text', msg);
    if (global.DrawToast && global.DrawToast.show) global.DrawToast.show(msg, 4);
  });

  /* 모험 중 획득한 유물을 본편 인벤토리(relic 탭)에 영구 추가한다(중복 방지).
   *  · 런 시작 시 buildParams().relics 로 본편 유물을 전부 RUN.relics 에 넣고,
   *  · 모험 보상·보물상자·? 이벤트에서 얻은 유물은 이 메시지로 역류해 저장된다. */
  global.addEventListener('message', function (e) {
    const d = e.data;
    if (!d || d.type !== 'adv_reward_relic') return;
    const id = String(d.id || '');
    if (!id) return;
    const it = D.itemById ? D.itemById(id) : null;
    if (!it || (it.tab && it.tab !== 'relic')) return;
    const inv = (D.state.inventory && D.state.inventory.relic) || [];
    if (inv.some(v => v != null && String(v) === id)) return;   /* 이미 보유 중 — 중복 방지 */
    if (D.firstEmptySlot('relic') < 0) return;                  /* 유물 칸이 꽉 찼으면 추가하지 않는다 */
    const name = it.name || id;
    D.setVar('adv_relic_id', id);
    D.setVar('adv_relic_name', name);
    /* 아이템 추가·토스트를 직접 처리 — I.jump() 는 진행 중인 보스전/모험 waiting·콜스택을 깨뜨린다 */
    D.addItem(id, 'relic');
    const msg = '모험 유물 — ' + name + ' 획득! 마법 인벤토리에 영구 추가됐다';
    D.setVar('adv_relic_msg', msg);
    if (global.DrawToast && global.DrawToast.show) global.DrawToast.show(msg, 4);
    try { global.dispatchEvent(new Event('adv_reward_relic_saved')); } catch (err) {}
  });

  function playAdv(nodeId, d, runner) {
    if (advBusy) return false;
    if (d && d.region === 'tourney') { startTournament(); return true; }
    /* 모험 중 이벤트씬: 전투 iframe 을 숨기고 본게임 캔버스(배경 black · 스탠드/HUD 숨김)에서 재생한다 */
    const region = d && d.region ? d.region : null;
    let root = (nodeId && D.trigger(nodeId)) ? nodeId : pickRoot(region);
    /* 지정된 이벤트가 조건 미달(adv_node_skip 직행)이면 같은 지역의 조건 맞는 다른 이벤트로 대체 */
    if (root && !advRootRunnable(root)) {
      const alt = pickRoot(region);
      if (alt && alt !== root && advRootRunnable(alt)) root = alt;
    }
    curRegion = region; curRoot = root;
    if (!root) { if (global.CombatGame) global.CombatGame.notifyAdvResolved(); return false; }
    advBusy = true;
    sceneFade = true;   // 페이드 동안에도 본게임 캔버스는 검은 이벤트 배경 + 스탠드/HUD 숨김
    const CG = global.CombatGame;

    const begin = () => {
      /* 이전 이벤트에서 소모되지 않고 남은 보상 플래그(구세이브 포함)를 비워 rose() 가 확실히 감지하게 */
      ADV_REWARD_FLAGS.forEach(k => { if (Number(D.getVar(k) || 0) !== 0) D.setVar(k, 0); });
      advSnap = advSnapState();   /* 이벤트 시작 전 본편 상태 스냅샷(보상 diff 기준) */
      if (CG) CG.hide();
      revealMainForEvent();
      const I = global.GAME_INTERP;
      /* 이벤트 UI 세팅 전에 화면을 검게 덮어 두고(이미 스크립트 fade 중이면 그대로 양보) → 세팅 후 fade-in */
      const L = global.GAME_LAYERS;
      if (L && L.setFilter && !fadeWaiting()) {
        sceneFadeSeq++;
        L.setFilter('all', 1, (L.filters.all && L.filters.all.color) || '#000');
      }
      /* 지역 런 중(스택 고정)이면 그 위에 이벤트 트리거를 얹는다. 아니면 runner/run 사용 */
      if (I.isHolding && I.isHolding()) {
        if (I.runHeld(root) === false) { advBusy = false; sceneFade = false; advSnap = null; return; }
      } else if (typeof runner === 'function') {
        if (runner(root) === false) { advBusy = false; sceneFade = false; advSnap = null; return; }
      } else {
        I.run(root);
      }
      /* 이벤트 UI 세팅 직후 검은 화면에서 fade-in */
      requestAnimationFrame(() => requestAnimationFrame(() => fadeMainIn(480)));

      /* 이벤트가 끝나면(고정 상태로 돌아오거나 유휴) 2턴 뒤 지역 맵/전투 맵으로 복귀.
       * 대화 선택지 버튼(add_dialog_button)이 떠 있는 동안에는 아직 선택을 기다리는 중이므로 끝난 게 아니다. */
      let idle = 0;
      const timer = setInterval(() => {
        const J = global.GAME_INTERP;
        const DD = global.DrawDialog;
        const pendingChoice = !!(DD && DD.buttons && DD.buttons.length);
        const atRest = !pendingChoice && (J.isHeldAtRest ? J.isHeldAtRest() : !J.running);
        if (!atRest) { idle = 0; return; }
        if (++idle < 2) return;
        clearInterval(timer);
        advBusy = false;
        leaveEventWithFade();
      }, 150);
    };

    /* 가드: 스크립트가 이미 all_fade_out 로 검게 덮었거나 fade 중이면 페이드 아웃 생략 */
    if (allAlpha() >= 0.985 || fadeWaiting()) { begin(); return true; }
    if (CG && typeof CG.fadeOverlay === 'function') CG.fadeOverlay(0, 1, 300, begin);
    else begin();
    return true;
  }

  /* ── 지역 런(스케줄 모험): 고른 지역의 노드 맵에서 보스/게임오버까지 진행 ── */
  function launchRegion(region) {
    if (launched) return false;
    if (!global.CombatGame) return false;
    if (!region || !regionRoots(region).length) return false;
    regionRun = { active: true, region: region, awaitFight: false };
    advBusy = false;
    launched = true;
    if (global.GAME_LAYERS && global.GAME_LAYERS.showFullModal) global.GAME_LAYERS.showFullModal('adventure');
    global.CombatGame.open(buildParams(region), done, playAdv, onRegionFight);
    if (typeof global.CombatGame.fadeOverlay === 'function') global.CombatGame.fadeOverlay(1, 0, 400);
    if (global.GAME_LAYERS && global.GAME_LAYERS.setFilter) global.GAME_LAYERS.setFilter('all', 0, '#000');
    return true;
  }
  function isRegionRun() { return !!(regionRun && regionRun.active); }
  /* 지역 런 중 이벤트가 전투를 요청: 같은 전투 앱(지역 맵) 위에 그 전투를 띄운다 */
  function requestFight() {
    if (!regionRun || !regionRun.active) return false;
    if (regionRun.awaitFight) return true;
    const p = buildParams();
    regionRun.awaitFight = true;
    const CG = global.CombatGame;
    const go = () => {
      if (!CG) { sceneFade = false; return; }
      CG.resume();
      const L = global.GAME_LAYERS;
      if (L && L.setFilter) { sceneFadeSeq++; L.setFilter('all', 0, (L.filters.all && L.filters.all.color) || '#000'); }
      CG.startFight(p.enc);
      if (typeof CG.fadeOverlay === 'function') CG.fadeOverlay(1, 0, 340, () => { sceneFade = false; });
      else sceneFade = false;
    };
    sceneFade = true;
    if (fadeWaiting() || allAlpha() >= 0.985) { go(); return true; }
    animateAll(1, 240, go);
    return true;
  }
  /* 일반 노드 전투 승리: 이벤트의 승리 연출을 본게임에서 이어 가도록 깨운다 */
  function onRegionFight(d) {
    if (!regionRun || !regionRun.active) return;
    regionRun.awaitFight = false;
    if (d && d.hp != null) D.setSystemVar('_hp_left', Math.max(0, Math.round(d.hp)));
    D.setSystemVar('_adventure_result', d && d.win ? 1 : 0);
    const CG = global.CombatGame;
    sceneFade = true;
    const begin = () => {
      if (CG) CG.hide();
      revealMainForEvent();
      global.GAME_INTERP.resumeFromFullModal();
      requestAnimationFrame(() => requestAnimationFrame(() => fadeMainIn(420)));
    };
    if (allAlpha() >= 0.985 || fadeWaiting()) { begin(); return; }
    if (CG && typeof CG.fadeOverlay === 'function') CG.fadeOverlay(0, 1, 260, begin);
    else begin();
  }

  global.FullModalAdventure = {
    color: 'rgba(255,180,120,0.9)',
    /* 모험 이벤트 연출 재생 중 여부(전투 앱이 숨겨져 본게임 캔버스에 이벤트가 나오는 중) */
    isEventActive() { return !!(global.CombatGame && typeof global.CombatGame.isOpen === 'function' && !global.CombatGame.isOpen()); },
    /* 이벤트씬 전환 페이드 진행 중 여부(본게임 캔버스는 검은 이벤트 배경 유지) */
    isTransitioning() { return !!sceneFade; },
    launch() {
      if (launched) return;
      if (!global.CombatGame) return;
      launched = true;
      global.CombatGame.open(buildParams(), done, playAdv, onRegionFight);
    },
    draw() { this.launch(); },
    hit() { return null; },
    setPressed() {},
    resolve(key) {
      if (global.CombatGame) global.CombatGame.close();
      launched = false;
      done(key === 'win', null);
    },
    /* 디버그/트리거용 */
    params: buildParams,
    playEvent: playAdv,
    startTournament,
    launchRegion, isRegionRun, requestFight, onRegionFight, regionNodes,
  };
})(window);
