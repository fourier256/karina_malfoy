/* ── 런 상태 / 코덱스 스킬 풀 / 심볼 덱 / 유물 매핑 (B 코어) ── */
(function () {
  const E = window.ENG = {};

  E.ORD = { R: 0, T: 1, C: 2 };
  E.LEGAL = ['R', 'T', 'C', 'RR', 'TT', 'RC', 'TC', 'RRR', 'RRC', 'TTT', 'TTC', 'RRRC', 'TTTC'];
  E.fuseKey = function (a, b) {
    return String(a + b).split('').sort((x, y) => E.ORD[x] - E.ORD[y]).join('');
  };

  /* ── 카드 데이터는 assets/json/combat/cards.json 에서 읽는다 (effects 배열 + tooltip) ── */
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

  /* data = assets/json/combat/cards.json, tips = assets/json/combat/tooltips.json (둘 다 선택) */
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
    rebuildRelicEffects();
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
    BURNING_BLOOD: { k: 'endheal', v: 6, t: '전투 종료 시 체력을 6 회복합니다.' },
    BLACK_BLOOD: { k: 'endheal', v: 12, t: '불사조의 눈물을 대체합니다. 전투 종료 시 체력을 12 회복합니다.' },
    MEAT_ON_THE_BONE: { k: 'endheal_low', v: 12, t: '전투 종료 시 체력이 50% 이하라면 체력을 12 회복합니다.' },
    VAJRA: { k: 'str', v: 1, t: '전투 시작 시 힘을 1 얻습니다.' },
    ANCHOR: { k: 'block', v: 10, t: '전투 시작 시 방어도를 10 얻습니다.' },
    BRONZE_SCALES: { k: 'thorns', v: 3, t: '전투 시작 시 가시를 3 얻습니다.' },
    BAG_OF_MARBLES: { k: 'vuln', v: 1, t: '전투 시작 시 적 전체에게 취약을 1 부여합니다.' },
    BAG_OF_PREPARATION: { k: 'draw', v: 2, t: '첫 턴에 카드를 2장 추가로 뽑습니다.' },
    LANTERN: { k: 'draw', v: 1, t: '첫 턴에 카드를 1장 추가로 뽑습니다.' },
    BLOOD_VIAL: { k: 'healstart', v: 2, t: '전투 시작 시 체력을 2 회복합니다.' },
    ODDLY_SMOOTH_STONE: { k: 'dex', v: 1, t: '전투 시작 시 민첩을 1 얻습니다.' },
    STRAWBERRY: { k: 'maxhp', v: 7, t: '획득 시 최대 체력이 7 증가합니다.' },
    MANGO: { k: 'maxhp', v: 14, t: '획득 시 최대 체력이 14 증가합니다.' },
    OLD_COIN: { k: 'gold', v: 300, t: '획득 시 골드를 300 얻습니다.' },
    AKABEKO: { k: 'draw', v: 1, t: '전투 시작 시 카드를 1장 추가로 뽑습니다.' },
    ORICHALCUM: { k: 'orichalcum', v: 6, t: '턴 종료 시 방어도가 없다면 방어도를 6 얻습니다.' },
    PEN_NIB: { k: 'str', v: 1, t: '전투 시작 시 힘을 1 얻습니다.' },
    JUZU_BRACELET: { k: 'draw', v: 1, t: '전투 시작 시 카드를 1장 추가로 뽑습니다.' },
    SUNDIAL: { k: 'draw', v: 1, t: '전투 시작 시 카드를 1장 추가로 뽑습니다.' },
    ART_OF_WAR: { k: 'block', v: 8, t: '전투 시작 시 방어도를 8 얻습니다.' },
    HAPPY_FLOWER: { k: 'block', v: 6, t: '전투 시작 시 방어도를 6 얻습니다.' },
    SLAVERSCOLLAR: { k: 'block', v: 6, t: '전투 시작 시 방어도를 6 얻습니다.' }
  };

  /* ── 모험 '?' 이벤트 유물(본편 items.json relic) → 전투 유물 효과 ──
   * 모험 이벤트가 add_item(relic) 로 주는 유물 8종은 STS 유물 목록에 없어
   * 전투에서 아무 효과가 없었다. 런 안에서 쓸 수 있는 최소 효과를 매핑한다. */
  const RELIC_EXTRA = {
    acromantula_venom_gland: { k: 'str', v: 1, t: '전투 시작 시 힘을 1 얻습니다.', n: '아크로만툴라 독샘', tier: 'Uncommon' },
    basilisk_fang: { k: 'thorns', v: 4, t: '전투 시작 시 가시를 4 얻습니다.', n: '바실리스크 송곳니', tier: 'Rare' },
    bowtruckle_twig: { k: 'block', v: 6, t: '전투 시작 시 방어도를 6 얻습니다.', n: '보우트러클 가지', tier: 'Common' },
    enchanted_plate_shard: { k: 'block', v: 8, t: '전투 시작 시 방어도를 8 얻습니다.', n: '마법 갑주 파편', tier: 'Common' },
    redcap_iron_stud: { k: 'str', v: 1, t: '전투 시작 시 힘을 1 얻습니다.', n: '레드캡 철못', tier: 'Common' },
    silver_patronus_crystal: { k: 'dex', v: 1, t: '전투 시작 시 민첩을 1 얻습니다.', n: '은빛 수호신 수정', tier: 'Uncommon' },
    troll_lord_totem: { k: 'maxhp', v: 10, t: '획득 시 최대 체력이 10 증가합니다.', n: '트롤 군주 토템', tier: 'Rare' },
    unicorn_silver_hair: { k: 'healstart', v: 4, t: '전투 시작 시 체력을 4 회복합니다.', n: '유니콘 은빛 갈기', tier: 'Rare' },
    ollivander_ward_charm: { k: 'block', v: 5, t: '전투 시작 시 방어도를 5 얻습니다.', n: '올리밴더의 방호 부적', tier: 'Common' },
    apprentice_wrist_guard: { k: 'dex', v: 1, t: '전투 시작 시 민첩을 1 얻습니다.', n: '견습생의 손목 보호대', tier: 'Common' },
    wand_core_tuner: { k: 'str', v: 1, t: '전투 시작 시 힘을 1 얻습니다.', n: '지팡이 심 조율기', tier: 'Common' },
    healing_salve_tin: { k: 'healstart', v: 3, t: '전투 시작 시 체력을 3 회복합니다.', n: '상처 치유 연고', tier: 'Common' },
    spell_practice_scroll: { k: 'draw', v: 1, t: '첫 턴에 카드를 1장 추가로 뽑습니다.', n: '주문 연습 두루마리', tier: 'Common' },
    greenhouse_ivy_charm: { k: 'thorns', v: 2, t: '전투 시작 시 가시를 2 얻습니다.', n: '온실 담쟁이 부적', tier: 'Common' },
    sturdy_oak_core: { k: 'block', v: 3, t: '전투 시작 시 방어도를 3 얻습니다.', n: '단단한 참나무 심', tier: 'Common' }
  };
  E.EXTRA_RELICS = {};
  Object.keys(RELIC_EXTRA).forEach(id => {
    const x = RELIC_EXTRA[id];
    E.EXTRA_RELICS[id] = { n: x.n, desc: x.t, tier: x.tier };
  });

  /* 전투 유물 효과 표: engine.js 가 data.js(STS)보다 먼저 로드되므로 로드 시점에는 STS 가 없다.
   * 카드 데이터 초기화(initCards) 시점에 STS 가 준비된 뒤 다시 구축한다. */
  E.RELIC_EFFECTS = {};
  function rebuildRelicEffects() {
    E.RELIC_EFFECTS = {};
    Object.keys(RELIC_CURATED).forEach(id => {
      if (window.STS && STS.relics && STS.relics[id]) E.RELIC_EFFECTS[id] = RELIC_CURATED[id];
    });
    Object.keys(RELIC_EXTRA).forEach(id => {
      E.RELIC_EFFECTS[id] = { k: RELIC_EXTRA[id].k, v: RELIC_EXTRA[id].v, t: RELIC_EXTRA[id].t };
    });
  }
  rebuildRelicEffects();

  E.relicInfo = function (id) {
    id = String(id == null ? '' : id);
    const ex = E.EXTRA_RELICS && E.EXTRA_RELICS[id];
    const stsRel = (window.STS && STS.relics && STS.relics[id]) || null;
    const qn = (window.__RELIC_NAMES && window.__RELIC_NAMES[id]) || null;
    const mi = (window.RELICICON && RELICICON.info) ? RELICICON.info(id) : null;
    /* 전투 패시브가 없는 본편 스토리 유물은 __RELIC_NAMES(부모가 넘긴 이름/설명)로 보여 주고,
       부모 표가 없으면(모험 중 add_relic 등) relicimg.js 의 본편 items.json 표로 채운다 */
    const base = stsRel || (ex ? { n: ex.n, desc: ex.desc, tier: ex.tier }
      : (qn ? { n: qn.n || String(id), desc: qn.d || '', tier: qn.tier || null }
        : (mi ? { n: mi.n, desc: mi.d || '', tier: null } : { n: id, desc: '' })));
    const fx = E.RELIC_EFFECTS[id];
    /* 아이콘은 본편 원본 경로(relicimg.js)를 우선 사용 — 구버전 전투용 relics/* 경로보다 정확 */
    const img = (window.RELICICON && RELICICON.url) ? (RELICICON.url(id) || base.img) : base.img;
    return {
      id: id,
      n: base.n,
      img: img,
      desc: fx ? (fx.t + (base.desc && base.desc !== fx.t ? '\n(원본: ' + base.desc + ')' : '')) : base.desc
    };
  };  

  /* 카드 조회: 모험 모드(bridge.js)는 POOL 에 해당하는 주문만 남기도록 SKILL_BY_ID 를 좁혀 두었기 때문에
   * 보상 폴백(_ALL_SKILLS)에서 나온 주문까지 찾으려면 전체 목록까지 뒤져야 한다. */
  E.findSkill = function (id) {
    if (!id) return null;
    if (E.SKILL_BY_ID && E.SKILL_BY_ID[id]) return E.SKILL_BY_ID[id];
    const all = E._ALL_SKILLS;
    if (all && all.length) {
      const hit = all.find(s => s && s.i === id);
      if (hit) return hit;
    }
    return null;
  };

  /* ── 새 런 ── */
  E.newRun = function () {
    const codex = {};
    E.STARTER_CODEX.forEach(id => {
      const base = E.findSkill(id);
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
    /* POOL 필터로 SKILL_BY_ID 가 좁아져 있어도 전체 카드(_ALL_SKILLS)에서 찾는다.
     * (기존: 필터 밖 보상 카드를 선택해도 base=undefined → 조용히 미등록되는 치명 버그) */
    const base = E.findSkill(skillId);
    if (!base) return null;
    const copy = Object.assign({}, base, { e: cloneEffects(base.e), up: false });
    const replaced = RUN.codex[copy.s];
    RUN.codex[copy.s] = copy;
    /* 3·4티어 주문을 얻어도 인피니툼(_inf)은 자동 등록하지 않는다.
     * 인피니툼은 같은 심볼 3·4티어 2장을 실제로 합성해야 얻어진다 (combat.js canMerge/slide). */
    return { sk: copy, replaced: replaced ? replaced.n : null, inf: null };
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

  /* 보상용 스킬 풀 — 본편에서 이미 배운 주문(POOL/ENG.SKILLS) 중 이번 런 코덱스에 없는 것만.
   * 아직 배우지 않은 주문은 보상으로 절대 등장하지 않는다(본편 인벤토리 = 해금 풀). */
  E.skillPool = function (count) {
    const ownedIds = {};
    Object.keys(RUN.codex).forEach(k => { ownedIds[RUN.codex[k].i] = 1; });
    const avail = s => s.ra !== 'B' && !s.inf && !ownedIds[s.i];
    const pool = E.SKILLS.filter(avail);
    const out = [];
    if (!pool.length) return out;
    if (pool.length <= count) { for (let i = 0; i < pool.length; i++) out.push(pool[i]); return out; }
    let guard = 0;
    while (out.length < count && guard++ < 500) {
      const cand = pool[Math.floor(RUN.rng() * pool.length)];
      if (cand && out.indexOf(cand) < 0) out.push(cand);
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
    });
  };

  E.relicOnPickup = function (id) {
    const f = E.RELIC_EFFECTS[id];
    if (!f) return;
    if (f.k === 'maxhp') { RUN.maxhp += f.v; E.heal(f.v); }
    if (f.k === 'gold') E.gainGold(f.v);
  };

  E.relicEndCombat = function () {
    if (E.has('BURNING_BLOOD')) E.heal(6);
    if (E.has('BLACK_BLOOD')) E.heal(12);
    if (E.has('MEAT_ON_THE_BONE') && RUN.hp < RUN.maxhp * 0.5) E.heal(12);
  };
})();
