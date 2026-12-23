/* ── 런 상태 / 코덱스 스킬 풀 / 심볼 덱 / 유물 매핑 (B 코어) ── */
(function () {
  const E = window.ENG = {};

  E.ORD = { R: 0, T: 1, C: 2 };
  E.LEGAL = ['R', 'T', 'C', 'RR', 'TT', 'RC', 'TC', 'RRR', 'RRC', 'TTT', 'TTC', 'RRRC', 'TTTC'];
  E.fuseKey = function (a, b) {
    return String(a + b).split('').sort((x, y) => E.ORD[x] - E.ORD[y]).join('');
  };

  /* ── 카드 데이터는 data/cards.json 에서 읽는다 (effects 배열 + tooltip) ── */
  E.SCHOOLS = {};
  E.SKILLS = [];
  E.CARD_VERSION = 4;

  const cloneEffects = function (arr) {
    return (arr || []).map(x => {
      const copy = Object.assign({}, x);
      if (x.killBonus) copy.killBonus = Object.assign({}, x.killBonus);
      return copy;
    });
  };

  /* data = data/cards.json, tips = data/tooltips.json (둘 다 선택) */
  E.initCards = function (data, tips) {
    if (E._cardsLoaded) return;
    E._cardsLoaded = true;
    data = data || {};
    const TT = (tips && tips.cards) || {};
    E.SCHOOLS = data.schools || {};
    E.STARTER_CODEX = data.starterCodex || ['defend', 'strike', 'confusion', 'salvio', 'depulso'];
    E.BALANCE = Object.assign({ playerHp: 45 }, data.balance || {});
    E.STARTER_DECK = data.starterDeck || { R: 9, T: 9, C: 6 };
    E.SKILLS = (data.cards || []).map(c => {
      const t = TT[c.id] || {};
      return {
        i: c.id, n: c.name, sh: c.short || c.name, s: c.symbol, ty: c.type, ra: c.rarity,
        base: c.baseSymbol || null, inf: !!c.infinitum,
        sc: c.school || 'charm',
        e: cloneEffects(c.effects),
        tx: t.tooltip != null ? t.tooltip : (c.tooltip || ''),
        txu: t.tooltipUp != null ? t.tooltipUp : (t.tooltip != null ? t.tooltip : (c.tooltipUp || c.tooltip || '')),
        curse: !!c.curse,
        up: false
      };
    });
    E.SKILL_BY_ID = {};
    E.SKILLS.forEach(sk => { E.SKILL_BY_ID[sk.i] = sk; });
  };

  /* 티어: 심볼 개수, 인피니툼(!)은 5티어 */
  E.tierOf = function (key) {
    const k = String(key || '');
    if (k.indexOf('!') >= 0) return 5;
    return k.length;
  };
  E.isInfinitum = function (key) { return String(key || '').indexOf('!') >= 0; };
  /* 보드 고정 장애물: X = 저주(합성 불가), O = 봉인석(턴 종료 시 폭발) */
  E.isBlockTile = function (key) { const k = String(key || ''); return k === 'X' || k === 'O'; };

  E.schoolOf = function (sc) {
    return E.SCHOOLS[sc] || { n: sc || '', c: 0x8b94a5, hi: 0xd6dde8, css: '#c9d2de' };
  };

  E.SKILL_BY_ID = {};

  E.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  };

  /* 기본 심볼 덱: R 9 / T 9 / C 6 (총 24장) */
  E.makeSymbolDeck = function () {
    const deck = [];
    let uid = 1;
    const add = (k, n) => { for (let i = 0; i < n; i++) deck.push({ s: k, uid: uid++ }); };
    const D = E.STARTER_DECK || { R: 9, T: 9, C: 6 };
    add('R', D.R != null ? D.R : 9);
    add('T', D.T != null ? D.T : 9);
    add('C', D.C != null ? D.C : 6);
    return deck;
  };

  /* ── 유물: A 에셋 유지 + B 코어 효과 매핑 ── */
  const RELIC_CURATED = {
    BURNING_BLOOD: { k: 'endheal', v: 6, t: '전투 종료 시 체력 6 회복' },
    BLACK_BLOOD: { k: 'endheal', v: 12, t: '전투 종료 시 체력 12 회복' },
    MEAT_ON_THE_BONE: { k: 'endheal_low', v: 12, t: '전투 종료 시 체력 12 회복 (HP 50% 이하)' },
    VAJRA: { k: 'str', v: 1, t: '전투 시작 시 힘 +1' },
    ANCHOR: { k: 'block', v: 10, t: '전투 시작 시 방어도 10' },
    BRONZE_SCALES: { k: 'thorns', v: 3, t: '전투 시작 시 가시 3' },
    BAG_OF_MARBLES: { k: 'vuln', v: 1, t: '전투 시작 시 적 전체 취약 1' },
    BAG_OF_PREPARATION: { k: 'draw', v: 2, t: '전투 시작 시 2장 추가 드로우' },
    LANTERN: { k: 'draw', v: 1, t: '첫 턴 1장 추가 드로우' },
    BLOOD_VIAL: { k: 'healstart', v: 2, t: '전투 시작 시 체력 2 회복' },
    ODDLY_SMOOTH_STONE: { k: 'dex', v: 1, t: '전투 시작 시 민첩 +1' },
    STRAWBERRY: { k: 'maxhp', v: 7, t: '최대 체력 +7' },
    MANGO: { k: 'maxhp', v: 14, t: '최대 체력 +14' },
    OLD_COIN: { k: 'gold', v: 300, t: '즉시 골드 +300' },
    AKABEKO: { k: 'draw', v: 1, t: '전투 시작 시 1장 추가 드로우' },
    ORICHALCUM: { k: 'orichalcum', v: 6, t: '턴 종료 시 방어도가 0이면 방어도 6' },
    PEN_NIB: { k: 'str', v: 1, t: '전투 시작 시 힘 +1' },
    JUZU_BRACELET: { k: 'draw', v: 1, t: '전투 시작 시 1장 추가 드로우' },
    SUNDIAL: { k: 'draw', v: 1, t: '전투 시작 시 1장 추가 드로우' },
    ART_OF_WAR: { k: 'block', v: 8, t: '전투 시작 시 방어도 8' },
    HAPPY_FLOWER: { k: 'block', v: 6, t: '전투 시작 시 방어도 6' },
    SLAVERSCOLLAR: { k: 'block', v: 6, t: '전투 시작 시 방어도 6' },
    POTION_BELT: { k: 'slot', v: 1, t: '물약 슬롯 +1' }
  };

  /* ── 모험 '?' 이벤트 유물(본편 items.json relic) → 전투 유물 효과 ──
   * 모험 이벤트가 add_item(relic) 로 주는 유물 8종은 STS 유물 목록에 없어
   * 전투에서 아무 효과가 없었다. 런 안에서 쓸 수 있는 최소 효과를 매핑한다. */
  const RELIC_EXTRA = {
    acromantula_venom_gland: { k: 'str', v: 1, t: '전투 시작 시 힘 +1', n: '아크로만툴라 독샘', tier: 'Uncommon' },
    basilisk_fang: { k: 'thorns', v: 4, t: '전투 시작 시 가시 4', n: '바실리스크 송곳니', tier: 'Rare' },
    bowtruckle_twig: { k: 'block', v: 6, t: '전투 시작 시 방어도 6', n: '보우트러클 가지', tier: 'Common' },
    enchanted_plate_shard: { k: 'block', v: 8, t: '전투 시작 시 방어도 8', n: '마법 갑주 파편', tier: 'Common' },
    redcap_iron_stud: { k: 'str', v: 1, t: '전투 시작 시 힘 +1', n: '레드캡 철못', tier: 'Common' },
    silver_patronus_crystal: { k: 'dex', v: 1, t: '전투 시작 시 민첩 +1', n: '은빛 수호신 수정', tier: 'Uncommon' },
    troll_lord_totem: { k: 'maxhp', v: 10, t: '최대 체력 +10', n: '트롤 군주 토템', tier: 'Rare' },
    unicorn_silver_hair: { k: 'healstart', v: 4, t: '전투 시작 시 체력 4 회복', n: '유니콘 은빛 갈기', tier: 'Rare' }
  };
  E.EXTRA_RELICS = {};
  Object.keys(RELIC_EXTRA).forEach(id => {
    const x = RELIC_EXTRA[id];
    E.EXTRA_RELICS[id] = { n: x.n, desc: x.t, tier: x.tier };
  });

  E.RELIC_EFFECTS = {};
  Object.keys(RELIC_CURATED).forEach(id => {
    if (window.STS && STS.relics && STS.relics[id]) E.RELIC_EFFECTS[id] = RELIC_CURATED[id];
  });
  Object.keys(RELIC_EXTRA).forEach(id => {
    E.RELIC_EFFECTS[id] = { k: RELIC_EXTRA[id].k, v: RELIC_EXTRA[id].v, t: RELIC_EXTRA[id].t };
  });

  E.relicInfo = function (id) {
    const ex = E.EXTRA_RELICS && E.EXTRA_RELICS[id];
    const base = (window.STS && STS.relics && STS.relics[id]) || (ex ? { n: ex.n, desc: ex.desc, tier: ex.tier } : { n: id, desc: '' });
    const fx = E.RELIC_EFFECTS[id];
    return {
      id: id,
      n: base.n,
      img: base.img,
      desc: fx ? (fx.t + (base.desc && base.desc !== fx.t ? '\n(원본: ' + base.desc + ')' : '')) : base.desc
    };
  }; 

  /* ── 새 런 ── */
  E.newRun = function () {
    const codex = {};
    E.STARTER_CODEX.forEach(id => {
      const base = E.SKILL_BY_ID[id];
      if (!base) return;
      codex[base.s] = Object.assign({}, base, { e: cloneEffects(base.e), up: false });
    });
    const baseHp = (E.BALANCE && E.BALANCE.playerHp) || 45;
    return {
      seed: Date.now() % 100000,
      bossIdx: Math.floor(Math.random() * 3),
      rng: E.rng(Date.now() % 999983),
      hp: baseHp, maxhp: baseHp, gold: 99, floor: 0, act: 1,
      deck: E.makeSymbolDeck(),
      codex: codex,
      relics: ['BURNING_BLOOD'],
      potions: [], potionSlots: 3,
      seenEvents: [], map: null, node: null, cleared: [],
      stats: { kills: 0, dmgDealt: 0, slides: 0, merges: 0 }, combats: 0
    };
  };

  E.has = function (id) { return !!(RUN && RUN.relics && RUN.relics.indexOf(id) >= 0); };

  E.gainGold = function (n) { RUN.gold = Math.max(0, RUN.gold + n); };
  E.heal = function (n) { RUN.hp = Math.min(RUN.maxhp, RUN.hp + n); };
  E.hurt = function (n) { RUN.hp = Math.max(0, RUN.hp - n); };

  /* 코덱스 등록: 같은 심볼이 있으면 교체 */
  E.registerCodex = function (skillId) {
    const base = E.SKILL_BY_ID[skillId];
    if (!base) return null;
    const copy = Object.assign({}, base, { e: cloneEffects(base.e), up: false });
    const replaced = RUN.codex[copy.s];
    RUN.codex[copy.s] = copy;
    /* 3·4티어 주문을 얻으면 그 인피니툼 주문도 코덱스에 열린다 (2장 합성용) */
    let inf = null;
    const tb = E.tierOf(copy.s);
    if (tb === 3 || tb === 4) {
      const ib = E.SKILL_BY_ID[copy.i + '_inf'];
      if (ib) {
        inf = Object.assign({}, ib, { e: cloneEffects(ib.e), up: false });
        RUN.codex[inf.s] = inf;
      }
    }
    return { sk: copy, replaced: replaced ? replaced.n : null, inf: inf };
  };

  E.upgradeCodexSkill = function (sym) {
    const sk = RUN.codex[sym];
    if (!sk || sk.up) return false;
    sk.up = true;
    const SCALE = { damage: 1, block: 1, blockEnemy: 1, heal: 1, boardWipe: 1, fillO: 1 };
    const PLUS = { debuff: 1, buff: 1, draw: 1, power: 1 };
    (sk.e || []).forEach(e => {
      if (e.upAmount != null) {
        e.amount = e.upAmount;
      } else {
        const v = e.amount;
        if (SCALE[e.kind] && typeof v === 'number') e.amount = Math.round(v * 1.3 + 1);
        else if (PLUS[e.kind] && typeof v === 'number') {
          if (e.kind === 'power' && e.id === 'barricade') e.amount = v;
          else e.amount = v < 0 ? v - 1 : v + 1;
        }
      }
      if (e.kind === 'damage' && e.altAmount != null) {
        e.altAmount = e.upAltAmount != null ? e.upAltAmount : Math.round(e.altAmount * 1.3 + 1);
      }
      if (e.kind === 'blockMult') {
        e.mult = e.upMult != null ? e.upMult : ((e.mult || 2) + 1);
      }
      if (e.kind === 'damage' && e.killBonus && e.killBonus.maxHp) {
        e.killBonus = {
          maxHp: e.killBonus.upMaxHp != null ? e.killBonus.upMaxHp : (e.killBonus.maxHp + 1)
        };
      }
    });
    return true;
  };

  E.skillDesc = function (sk) {
    if (!sk) return '';
    return sk.up ? (sk.txu || sk.tx || '') : (sk.tx || '');
  };

  /* 상점/보상용 스킬 풀 */
  E.skillPool = function (count) {
    const ownedIds = {};
    Object.keys(RUN.codex).forEach(k => { ownedIds[RUN.codex[k].i] = 1; });
    const avail = s => s.ra !== 'B' && !s.inf && !ownedIds[s.i];
    /* 1순위: 본편에서 습득한 주문(=bridge 가 남긴 SKILLS) */
    const pool = E.SKILLS.filter(avail);
    /* 고갈 시: 전체 카드에서 보충 — 신규 플레이어도 코덱스/유물 보상을 받을 수 있어야 한다 */
    if (pool.length < count) {
      const seen = {};
      pool.forEach(s => { seen[s.i] = 1; });
      const all = (E._ALL_SKILLS && E._ALL_SKILLS.length ? E._ALL_SKILLS : E.SKILLS).filter(avail);
      all.forEach(s => { if (!seen[s.i]) { seen[s.i] = 1; pool.push(s); } });
    }
    const out = [];
    let guard = 0;
    while (out.length < count && guard++ < 500) {
      const cand = pool[Math.floor(RUN.rng() * pool.length)];
      if (cand && out.indexOf(cand) < 0) out.push(cand);
      if (pool.length <= count) { out.length = 0; for (let i = 0; i < pool.length; i++) out.push(pool[i]); break; }
    }
    return out;
  };

  /* ── 전투 수치 ── */
  E.calcAttack = function (src, tgt, base) {
    let d = base + (src.str || 0);
    if (tgt && tgt.vuln > 0) d = Math.floor(d * 1.5);
    if (src.weak > 0) d = Math.floor(d * 0.75);
    return Math.max(0, d);
  };
  E.calcBlock = function (src, base) {
    let b = base + (src.dex || 0);
    if (src.frail > 0) b = Math.floor(b * 0.75);
    return Math.max(0, b);
  };

  /* 전투 시작 훅 */
  E.relicStartCombat = function (cs) {
    const P = cs.player;
    Object.keys(E.RELIC_EFFECTS).forEach(id => {
      if (!E.has(id)) return;
      const f = E.RELIC_EFFECTS[id];
      if (f.k === 'str') P.str += f.v;
      else if (f.k === 'dex') P.dex += f.v;
      else if (f.k === 'block') P.block += f.v;
      else if (f.k === 'thorns') P.thorns += f.v;
      else if (f.k === 'vuln') cs.enemies.forEach(e => { e.vuln += f.v; });
      else if (f.k === 'draw') cs.bonusDraw += f.v;
      else if (f.k === 'healstart') { E.heal(f.v); P.hp = RUN.hp; }
      else if (f.k === 'slot') RUN.potionSlots += 0;
    });
  };

  E.relicOnPickup = function (id) {
    const f = E.RELIC_EFFECTS[id];
    if (!f) return;
    if (f.k === 'maxhp') { RUN.maxhp += f.v; E.heal(f.v); }
    if (f.k === 'gold') E.gainGold(f.v);
    if (f.k === 'slot') RUN.potionSlots += f.v;
  };

  E.relicEndCombat = function () {
    if (E.has('BURNING_BLOOD')) E.heal(6);
    if (E.has('BLACK_BLOOD')) E.heal(12);
    if (E.has('MEAT_ON_THE_BONE') && RUN.hp < RUN.maxhp * 0.5) E.heal(12);
  };
})();
