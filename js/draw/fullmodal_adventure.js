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

  function fmCfg() {
    const fm = D.masters.config && D.masters.config.fullmodal;
    return (fm && (fm.adventure || fm.duel)) || {};
  }
  /* ── 슬더스1 4막 인카운터 표 (combat/data/encounters.json) ──
   *  위험도(config/region.js danger: south 1, east 2, north 3, west 4)와 1:1 대응 */
  const ACT_OF = { south: 1, east: 2, north: 3, west: 4 };
  let ENC = null;
  let curRegion = null, curRoot = null;
  fetch('combat/data/encounters.json', { cache: 'no-cache' })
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
  /* 전투에서 실제로 쓸 수 있는 주문 id만: items.json 마법 탭 ∩ combat/data/cards.json.
   * 마법서('2')와 전투 미지원 이벤트 카드(*_card)는 제외된다. */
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
  function regionParam() {
    const meta = advCfg().regions || {};
    const out = {};
    REGIONS.forEach(k => {
      const roots = regionRoots(k);
      const fresh = roots.filter(r => Number(D.getVar('fired_' + r)) !== 1);
      const m = meta[k] || {};
      out[k] = { label: m.label || k, desc: m.desc || '', danger: m.danger || 1,
                 fresh: fresh.length, total: roots.length };
    });
    return out;
  }
  function inTourney() { return Number(D.getSystemVar('_tourney_active')) === 1; }  function tourneyRound() {
    const t = (D.masters.config && D.masters.config.tourney) || {};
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
    const roots = regionRoots(region);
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

    /* 본편 인벤토리에서 습득한 전투 지원 주문 */
    const owned = ownedSpells().map(String).filter(id => spellSet[id]);
    const ownedSet = {};
    owned.forEach(id => { ownedSet[id] = 1; });

    /* 이번 모험에서 보상·상점·시작 드래프트로 등장 가능한 풀 = 기본 세트 ∪ 습득한 주문 */
    const runPool = starters.slice();
    owned.forEach(id => { if (!starterMap[id]) runPool.push(id); });

    /* 보스/결투 최종 승리 시 본편 인벤토리에 새로 해금해 줄 미습득 주문 풀 */

    const regionMode = Number(D.getSystemVar('_adv_region_mode')) === 1;
    if (regionMode) D.setSystemVar('_adv_region_mode', 0);
    const tourney = inTourney() && !regionMode && !runRegion;
    const tr = tourney ? tourneyRound() : null;
    const encRun = (tourney && tr.cfg && tr.cfg.enemies)
      ? { enemies: tr.cfg.enemies, kind: tr.cfg.kind || 'normal' }
      : (encFor(runRegion || curRegion) || cfg.enc || { enemies: [{ id: 'CULTIST' }] });
    const carried = Number(D.getSystemVar('_hp_left')) || 0;

    return {
      base: cfg.app || 'combat/index.html',
      mode: runRegion ? 'region' : (regionMode ? 'adventure' : 'duel'),
      region: runRegion || null,
      nodes: runRegion ? regionNodes(runRegion) : null,
      regions: (runRegion || regionMode) ? regionParam() : null,
      round: tourney ? tr.idx : 0,
      hp: tourney ? Math.max(1, carried > 0 ? carried : startHp()) : startHp(),
      gold: Math.max(0, Number(D.getSystemVar('_coin')) || 0),
      handSize: handSize(),
      draft: draftCount(),          // 지능 기반 시작 추가 마법 선택 횟수 (0~4)
      enc: encRun,
      codex: [],                    // 시작 코덱스는 항상 starterCodex 고정!
      pool: runPool,                // 습득한 주문만 모험 내 코덱스 보상으로 등장 가능
      statMods: {
        _int: num('_int'), _sta: num('_sta'), _mag: num('_mag'),
        _cha: num('_cha'), _chm: num('_chm'), _mor: num('_mor')
      }
    };
  }


  function done(win, payload) {
    launched = false;
    if (payload && payload.abort) {
      global.GAME_LAYERS.showFullModal(null);
      if (regionRun) {
        regionRun = null;
        global.GAME_INTERP.releaseHold();
        return;
      }
      global.GAME_INTERP.resumeFromFullModal();
      return;
    }
    D.setSystemVar('_adventure_result', win ? 1 : 0);
    if (payload) {
      if (payload.hp != null) D.setSystemVar('_hp_left', Math.max(0, Math.round(payload.hp)));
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
    const roots = region ? regionRoots(region) : (advCfg().roots || []);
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
    D.setSystemVar('_tourney_active', 1);
    D.setSystemVar('_tourney_round', 0);
    D.setSystemVar('_hp_left', 0);
    global.GAME_LAYERS.showFullModal(null);
    global.GAME_INTERP.run('duel_club_tourney');
  }

  /* 지역 런 이벤트는 전투 iframe 을 숨기고 본게임 캔버스에서 재생한다.
   * 스케줄 실행(sys_month_execute)이 all_fade_out(검은 암전) 상태로 모험을 띄우므로
   * 오버레이를 걷어낼 때 암전 필터/타이틀 카드를 함께 정리하지 않으면
   * 이벤트가 검은 화면 뒤에서 입력 차단된 채 멈춘다. */
  function revealMainForEvent() {
    const L = global.GAME_LAYERS;
    if (!L) return;
    if (L.filters && L.filters.all && L.filters.all.alpha > 0) L.setFilter('all', 0, 'black');
    if (global.DrawTitleCard && global.DrawTitleCard.active) {
      global.DrawTitleCard.hide();
      L.setVisible('title_card', false);
    }
  }

  function playAdv(nodeId, d, runner) {
    if (advBusy) return false;
    if (d && d.region === 'tourney') { startTournament(); return true; }
    const region = d && d.region ? d.region : null;
    const root = (nodeId && D.trigger(nodeId)) ? nodeId : pickRoot(region);
    curRegion = region; curRoot = root;
    if (!root) { if (global.CombatGame) global.CombatGame.notifyAdvResolved(); return false; }
    advBusy = true;
    if (global.CombatGame) global.CombatGame.hide();
    revealMainForEvent();
    const I = global.GAME_INTERP;
    /* 지역 런 중(스택 고정)이면 그 위에 이벤트 트리거를 얹는다. 아니면 runner/run 사용 */
    if (I.isHolding && I.isHolding()) {
      if (I.runHeld(root) === false) { advBusy = false; return false; }
    } else if (typeof runner === 'function') {
      if (runner(root) === false) { advBusy = false; return false; }
    } else {
      I.run(root);
    }

    /* 이벤트가 끝나면(고정 상태로 돌아오거나 유휴) 2턴 뒤 지역 맵/전투 맵으로 복귀.
     * 대화 선택지 버튼(add_dialog_button)이 떠 있는 동안에는 아직 선택을 기다리는 중이므로 끝난 게 아니다. */
    let idle = 0;
    const timer = setInterval(() => {
      const J = global.GAME_INTERP;
      const DD = global.DrawDialog;
      const pendingChoice = !!(DD && DD.buttons && DD.buttons.length);
      const atRest = !pendingChoice && (J.isHeldAtRest ? J.isHeldAtRest() : !J.running);
      if (J.running && !atRest) { idle = 0; return; }
      if (++idle < 2) return;
      clearInterval(timer);
      advBusy = false;
      if (global.CombatGame) { global.CombatGame.resume(); global.CombatGame.notifyAdvResolved(); }
    }, 150);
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
    return true;
  }
  function isRegionRun() { return !!(regionRun && regionRun.active); }
  /* 지역 런 중 이벤트가 전투를 요청: 같은 전투 앱(지역 맵) 위에 그 전투를 띄운다 */
  function requestFight() {
    if (!regionRun || !regionRun.active) return false;
    if (regionRun.awaitFight) return true;
    const p = buildParams();
    regionRun.awaitFight = true;
    if (global.CombatGame) {
      global.CombatGame.resume();
      global.CombatGame.startFight(p.enc);
    }
    return true;
  }
  /* 일반 노드 전투 승리: 이벤트의 승리 연출을 본게임에서 이어 가도록 깨운다 */
  function onRegionFight(d) {
    if (!regionRun || !regionRun.active) return;
    regionRun.awaitFight = false;
    if (d && d.hp != null) D.setSystemVar('_hp_left', Math.max(0, Math.round(d.hp)));
    D.setSystemVar('_adventure_result', d && d.win ? 1 : 0);
    if (global.CombatGame) global.CombatGame.hide();
    global.GAME_INTERP.resumeFromFullModal();
  }

  global.FullModalAdventure = {
    color: 'rgba(255,180,120,0.9)',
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
