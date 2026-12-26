/* ════════ 전투 코어 (B 코어: 2048 심볼 보드 + 코덱스 스킬) ════════ */
(function () {
  const E = window.ENG;

  /* 배수 수식 없이 본 게임 밸런스에 맞춰 확정된 몬스터 기본 체력 테이블 */
  const MONSTER_STATS = {
    CULTIST:             { n: '광신도',           hp: [34, 38], t: 'normal' },
    JAWWORM:             { n: '턱 벌레',          hp: [28, 31], t: 'normal' },
    ACIDSLIME_S:         { n: '산성 슬라임 (소)', hp: [6, 8],   t: 'normal' },
    ACIDSLIME_M:         { n: '산성 슬라임 (중)', hp: [20, 22], t: 'normal' },
    ACIDSLIME_L:         { n: '산성 슬라임 (대)', hp: [46, 48], t: 'normal' },
    SPIKESLIME_S:        { n: '가시 슬라임 (소)', hp: [7, 10],  t: 'normal' },
    SPIKESLIME_M:        { n: '가시 슬라임 (중)', hp: [20, 22], t: 'normal' },
    SPIKESLIME_L:        { n: '가시 슬라임 (대)', hp: [45, 49], t: 'normal' },
    FUZZYLOUSENORMAL:    { n: '공벌레 (빨강)',    hp: [7, 11],  t: 'normal' },
    FUZZYLOUSEDEFENSIVE: { n: '공벌레 (초록)',    hp: [8, 12],  t: 'normal' },
    GREMLINFAT:          { n: '뚱뚱한 그렘린',    hp: [9, 12],  t: 'normal' },
    GREMLINWARRIOR:      { n: '화난 그렘린',      hp: [14, 17], t: 'normal' },
    GREMLINTHIEF:        { n: '교활한 그렘린',    hp: [7, 10],  t: 'normal' },
    GREMLINWIZARD:       { n: '마법사 그렘린',    hp: [15, 18], t: 'normal' },
    GREMLINNOB:          { n: '귀족 그렘린',      hp: [57, 60], t: 'elite' },
    LAGAVULIN:           { n: '라가불린',         hp: [76, 78], t: 'elite' },
    SENTRY:              { n: '보초기',           hp: [27, 29], t: 'elite' },
    SLAVERBLUE:          { n: '푸른 노예 상인',   hp: [32, 35], t: 'normal' },
    SLAVERRED:           { n: '붉은 노예 상인',   hp: [32, 35], t: 'normal' },
    LOOTER:              { n: '도적',             hp: [31, 34], t: 'normal' },
    FUNGIBEAST:          { n: '동충하초',         hp: [15, 20], t: 'normal' },
    THEGUARDIAN:         { n: '수호자',           hp: [168, 168], t: 'boss' },
    HEXAGHOST:           { n: '육각령',           hp: [175, 175], t: 'boss' },
    SLIMEBOSS:           { n: '대왕 슬라임',      hp: [98, 98],   t: 'boss' },
    /* 결투 클럽 토너먼트 4명 전용 듀얼리스트 (전용 스프라이트 1:1 대응) */
    DUEL_LUCIAN_WARREN:  { n: '루시안 워렌',      hp: [50, 50],   t: 'normal' },
    DUEL_DORIS_CARROW:   { n: '도리스 카로우',    hp: [60, 60],   t: 'elite' },
    DUEL_ALEX_ROWLE:     { n: '알렉스 로우',      hp: [72, 72],   t: 'elite' },
    DUEL_CEDRIC_DIGGORY: { n: '세드릭 디고리',    hp: [90, 90],   t: 'boss' }
  };


  /* ── 신규 몬스터 이동 순환표 (슬더스1 기준) ──
   *  turnsTaken 으로 순환. 수치는 원작 기준값이며 일부 특수 기믹은 단순화했다. */
  const ROT = {
    CHOSEN: [
      { id:'HEX', name:'저주', intent:'DEBUFF', hex:1 },
      { id:'POKE', name:'찌르기', intent:'ATTACK', dmg:5, hits:2 },
      { id:'ZAP', name:'감전', intent:'ATTACK', dmg:18 },
    ],
    BYRD: [
      { id:'FLY', name:'비행', intent:'DEFEND', block:1 },
      { id:'PECK', name:'쪼기', intent:'ATTACK', dmg:5, hits:2 },
      { id:'SWOOP', name:'급강하', intent:'ATTACK', dmg:12 },
    ],
    SHELL_PARASITE: [
      { id:'DOUBLE', name:'이중 타격', intent:'ATTACK', dmg:6, hits:2 },
      { id:'SUCK', name:'흡혈', intent:'ATTACK', dmg:10, heal:10 },
      { id:'FELL', name:'쓰러뜨리기', intent:'ATTACK_DEBUFF', dmg:18, frailP:2 },
    ],
    SPHERIC_GUARDIAN: [
      { id:'ACTIVATE', name:'기동', intent:'DEFEND', block:40 },
      { id:'SLAM', name:'강타', intent:'ATTACK', dmg:10, hits:2 },
      { id:'HARDEN', name:'경화', intent:'DEFEND', block:15 },
    ],
    SNAKE_PLANT: [
      { id:'CHOMP', name:'물어뜯기', intent:'ATTACK', dmg:7, hits:3 },
      { id:'ENFEEBLE', name:'쇠약', intent:'DEBUFF', weakP:2 },
      { id:'BITE', name:'깨물기', intent:'ATTACK', dmg:15 },
    ],
    SNECKO: [
      { id:'TAIL', name:'꼬리 휘두르기', intent:'ATTACK', dmg:18 },
      { id:'GLARE', name:'응시', intent:'DEBUFF', weakP:2 },
      { id:'BITE', name:'깨물기', intent:'ATTACK', dmg:15 },
    ],
    CENTURION: [
      { id:'SLASH', name:'베기', intent:'ATTACK', dmg:12 },
      { id:'FURY', name:'분노', intent:'ATTACK', dmg:6, hits:3 },
      { id:'DEFEND', name:'방패 들기', intent:'DEFEND', block:15 },
    ],
    MYSTIC: [
      { id:'HEAL', name:'치유', intent:'BUFF', healAlly:16 },
      { id:'BUFF', name:'축복', intent:'BUFF', strAlly:2 },
      { id:'ATTACK', name:'주술', intent:'ATTACK', dmg:8 },
    ],
    MUGGER: [
      { id:'MUG', name:'강탈', intent:'ATTACK', dmg:10 },
      { id:'LUNGE', name:'돌진', intent:'ATTACK', dmg:18 },
    ],
    TASKMASTER: [
      { id:'WHIP', name:'채찍', intent:'ATTACK', dmg:7, hits:3 },
      { id:'ENTANGLE', name:'휘감기', intent:'DEBUFF', weakP:2 },
      { id:'WHIP2', name:'채찍', intent:'ATTACK_DEBUFF', dmg:7, hits:3, vulnP:1 },
    ],
    BOOK_OF_STABBING: [
      { id:'MULTI', name:'연속 찌르기', intent:'ATTACK', dmg:6, hits:0, scaling:true },
      { id:'SINGLE', name:'찌르기', intent:'ATTACK', dmg:21 },
    ],
    GREMLIN_LEADER: [
      { id:'ENCOURAGE', name:'고무', intent:'DEFEND_BUFF', block:6, str:3 },
      { id:'RALLY', name:'소집', intent:'BUFF', str:3 },
      { id:'STAB', name:'찌르기', intent:'ATTACK', dmg:6, hits:3 },
    ],
    DARKLING: [
      { id:'CHOMP', name:'물기', intent:'ATTACK', dmg:7, hits:2 },
      { id:'HARDEN', name:'경화', intent:'DEFEND', block:12 },
      { id:'NOXIOUS', name:'맹독 안개', intent:'ATTACK_DEBUFF', dmg:9, vulnP:1 },
    ],
    ORB_WALKER: [
      { id:'LASER', name:'레이저', intent:'ATTACK', dmg:10, hits:2 },
      { id:'CLAW', name:'갈퀴', intent:'ATTACK', dmg:15 },
      { id:'ORB', name:'구체 발사', intent:'ATTACK_DEBUFF', dmg:12, weakP:1 },
    ],
    SPIKER: [
      { id:'THORNS', name:'가시 돋우기', intent:'BUFF', thorns:3 },
      { id:'CUT', name:'베기', intent:'ATTACK', dmg:8 },
    ],
    REPULSOR: [
      { id:'REPULSE', name:'반발', intent:'ATTACK', dmg:15 },
      { id:'WEAKEN', name:'약화', intent:'DEBUFF', weakP:2 },
    ],
    EXPLODER: [
      { id:'SUICIDE', name:'자폭', intent:'ATTACK', dmg:30, selfKill:true },
    ],
    SPIRE_GROWTH: [
      { id:'SMASH', name:'강타', intent:'ATTACK', dmg:22 },
      { id:'CONSTRICT', name:'조이기', intent:'DEBUFF', weakP:1 },
    ],
    TRANSIENT: [
      { id:'ATTACK', name:'덮치기', intent:'ATTACK', dmg:30 },
    ],
    MAW: [
      { id:'ROAR', name:'포효', intent:'BUFF', str:3, weakP:1 },
      { id:'SLAM', name:'강타', intent:'ATTACK', dmg:25 },
      { id:'DROOL', name:'침 흘리기', intent:'DEFEND', block:20 },
    ],
    WRITHING_MASS: [
      { id:'WRITHE', name:'꿈틀', intent:'ATTACK', dmg:15 },
      { id:'PARASITE', name:'기생', intent:'ATTACK_DEBUFF', dmg:12, vulnP:1 },
    ],
    NEMESIS: [
      { id:'SCEPTER', name:'홀', intent:'ATTACK', dmg:12, hits:2 },
      { id:'DEBUFF', name:'저주', intent:'DEBUFF', weakP:1 },
    ],
    GIANT_HEAD: [
      { id:'GLARE', name:'응시', intent:'DEBUFF', weakP:3 },
      { id:'TIME', name:'때가 되었다', intent:'ATTACK', dmg:30 },
    ],
    REPTOMANCER: [
      { id:'SNAKE', name:'뱀의 일격', intent:'ATTACK', dmg:13, hits:2 },
      { id:'SUMMON', name:'소환', intent:'BUFF', str:2 },
    ],
    DAGGER: [
      { id:'STAB', name:'찌르기', intent:'ATTACK', dmg:9 },
      { id:'BOOM', name:'폭발', intent:'ATTACK', dmg:25, selfKill:true },
    ],
    BRONZE_AUTOMATON: [
      { id:'FLAIL', name:'도리깨', intent:'ATTACK', dmg:7, hits:2 },
      { id:'HYPER', name:'초광선', intent:'ATTACK', dmg:45 },
      { id:'STASIS', name:'정지장', intent:'DEFEND', block:20 },
    ],
    THE_COLLECTOR: [
      { id:'FIREBALL', name:'화염구', intent:'ATTACK', dmg:18 },
      { id:'BUFF', name:'수집', intent:'BUFF', str:3 },
      { id:'MEGA', name:'대저주', intent:'DEBUFF', weakP:3 },
    ],
    CHAMP: [
      { id:'EXECUTE', name:'처형', intent:'ATTACK', dmg:16 },
      { id:'TAUNT', name:'도발', intent:'DEFEND_BUFF', block:15, str:2 },
      { id:'HEAVY', name:'강타', intent:'ATTACK', dmg:30 },
    ],
    /* ── 결투 클럽 토너먼트 4명 전용 패턴 ── */
    DUEL_LUCIAN_WARREN: [
      { id:'FOOTWORK', name:'날렵한 발놀림', intent:'BUFF', str:2 },
      { id:'QUICKHEX', name:'경쾌한 저주', intent:'ATTACK', dmg:8 },
      { id:'SPARK', name:'갈라진 섬광', intent:'ATTACK_DEFEND', dmg:7, block:6 },
      { id:'FLURRY', name:'연속 참격', intent:'ATTACK', dmg:5, hits:2 },
    ],
    DUEL_DORIS_CARROW: [
      { id:'WHISPER', name:'어둠의 속삭임', intent:'DEBUFF', weakP:2 },
      { id:'DARKWHIP', name:'저주의 채찍', intent:'ATTACK_DEBUFF', dmg:11, vulnP:1 },
      { id:'SHADOWFIRE', name:'그림자 화염', intent:'ATTACK', dmg:13 },
      { id:'CURTAIN', name:'마력의 장막', intent:'DEFEND_BUFF', block:8, str:2 },
    ],
    DUEL_ALEX_ROWLE: [
      { id:'STANCE', name:'오러의 방어 태세', intent:'DEFEND_BUFF', block:10, str:2 },
      { id:'DISARMHEX', name:'해제의 일격', intent:'ATTACK', dmg:14 },
      { id:'RUPTURE', name:'파열 저주', intent:'ATTACK_DEBUFF', dmg:9, vulnP:2 },
      { id:'SUPPRESS', name:'연속 제압', intent:'ATTACK', dmg:6, hits:2 },
    ],
    DUEL_CEDRIC_DIGGORY: [
      { id:'POISE', name:'챔피언의 여유', intent:'DEFEND_BUFF', block:12, str:2 },
      { id:'BOLTHEX', name:'번개 같은 저주', intent:'ATTACK', dmg:16 },
      { id:'RADIANCE', name:'찬란한 섬광', intent:'ATTACK_DEBUFF', dmg:10, frailP:2 },
      { id:'FINALE', name:'최후의 일격', intent:'ATTACK', dmg:20 },
    ],
    AWAKENED_ONE: [
      { id:'CHOMP', name:'물어뜯기', intent:'ATTACK', dmg:12, hits:2 },
      { id:'SOUL', name:'영혼 흡수', intent:'ATTACK', dmg:20 },
      { id:'REBIRTH', name:'환생', intent:'BUFF', healSelf:200 },
    ],
    TIME_EATER: [
      { id:'REVERB', name:'메아리', intent:'ATTACK', dmg:7, hits:3 },
      { id:'SLAM', name:'머리 강타', intent:'ATTACK', dmg:26 },
      { id:'RIPPLE', name:'파문', intent:'DEFEND', block:20 },
    ],
    DONU: [
      { id:'BEAM', name:'광선', intent:'ATTACK', dmg:10, hits:2 },
      { id:'CIRCLE', name:'힘의 원', intent:'BUFF', str:3 },
    ],
    DECA: [
      { id:'BEAM', name:'광선', intent:'ATTACK', dmg:10, hits:2 },
      { id:'SQUARE', name:'수호의 방', intent:'DEFEND', block:16 },
    ],
    SPIRE_SHIELD: [
      { id:'FORTIFY', name:'방벽', intent:'DEFEND', block:30 },
      { id:'SMASH', name:'강타', intent:'ATTACK', dmg:12 },
    ],
    SPIRE_SPEAR: [
      { id:'SKEWER', name:'꿰뚫기', intent:'ATTACK', dmg:10, hits:2 },
      { id:'BURN', name:'소각', intent:'ATTACK_DEBUFF', dmg:5, hits:2, slimed:1 },
    ],
    CORRUPT_HEART: [
      { id:'BLOOD', name:'혈탄', intent:'ATTACK', dmg:2, hits:15 },
      { id:'DEBUFF', name:'심장 박동', intent:'DEBUFF', weakP:2, vulnP:2, frailP:2 },
      { id:'ECHO', name:'메아리', intent:'ATTACK', dmg:40 },
    ],
  };

  /* ── 위저딩월드 적 표시 이름 (combatui.js ENEMY_ART 스프라이트와 1:1 대응) ── */
  const WORLD_NAME = {
    CULTIST: '죽음을 먹는 자 신도',
    JAWWORM: '그린디로',
    ACIDSLIME_S: '번디먼 (소)', ACIDSLIME_M: '번디먼 (중)', ACIDSLIME_L: '번디먼 (대)',
    SPIKESLIME_S: '불게 (소)', SPIKESLIME_M: '불게 (중)', SPIKESLIME_L: '불게 (대)',
    FUZZYLOUSENORMAL: '콘월 요정', FUZZYLOUSEDEFENSIVE: '보우트러클',
    GREMLINFAT: '정원 노움', GREMLINWARRIOR: '레드캡 전사', GREMLINTHIEF: '독니요정 도지',
    GREMLINWIZARD: '고블린 주술사', GREMLINTSUNDERE: '고블린 경비병',
    GREMLINNOB: '늑대인간', GREMLIN_LEADER: '고블린 장군',
    LAGAVULIN: '산악 트롤', SENTRY: '마법 갑옷 기사',
    SLAVERBLUE: '사냥꾼 (청)', SLAVERRED: '사냥꾼 (적)',
    LOOTER: '니플러', FUNGIBEAST: '맨드레이크',
    THEGUARDIAN: '가고일 수호자', HEXAGHOST: '유령 기사', SLIMEBOSS: '거대 번디먼',
    SPHERIC_GUARDIAN: '수정 구체 수호자', CHOSEN: '죽음을 먹는 자 광신도',
    SHELL_PARASITE: '아크로만툴라', BYRD: '습격 악마', MUGGER: '사냥꾼 깡패',
    SNAKE_PLANT: '악마의 덩굴', SNECKO: '바실리스크',
    CENTURION: '켄타우로스 전사', MYSTIC: '켄타우로스 주술사',
    TASKMASTER: '사냥꾼 대장', BOOK_OF_STABBING: '괴물 책',
    DARKLING: '인페리', ORB_WALKER: '디멘터',
    REPULSOR: '힌키펑크', SPIKER: '맨티코어', EXPLODER: '폭발꼬리 스크루트',
    SPIRE_GROWTH: '때리는 버드나무', TRANSIENT: '찰나의 유령', MAW: '거대 오징어',
    WRITHING_MASS: '거대 독성 촉수', GIANT_HEAD: '거인 석상 머리',
    NEMESIS: '디멘터 군주', REPTOMANCER: '뱀술사', DAGGER: '저주받은 단검',
    BRONZE_AUTOMATON: '마법 갑옷 거상', THE_COLLECTOR: '어둠의 수집가', CHAMP: '결투 챔피언',
    DUEL_LUCIAN_WARREN: '루시안 워렌', DUEL_DORIS_CARROW: '도리스 카로우',
    DUEL_ALEX_ROWLE: '알렉스 로우', DUEL_CEDRIC_DIGGORY: '세드릭 디고리',
    AWAKENED_ONE: '어둠의 군주', TIME_EATER: '시간 마법사 유령',
    DONU: '죽음을 먹는 자 쌍둥이 · 형', DECA: '죽음을 먹는 자 쌍둥이 · 누이',
    SPIRE_SHIELD: '철갑 방패 기사', SPIRE_SPEAR: '철갑 창 기사',
    CORRUPT_HEART: '타락한 호크룩스 심장'
  };

  const mob = function (id) {
    const base = MONSTER_STATS[id];
    const sts = window.STS && STS.monsters && STS.monsters[id];
    if (base) {
      return {
        n: WORLD_NAME[id] || (sts && sts.n) || base.n,
        en: (sts && sts.en) || id,
        hp: base.hp,
        t: base.t
      };
    }
    if (sts) return Object.assign({}, sts, { n: WORLD_NAME[id] || sts.n });
    return { n: WORLD_NAME[id] || id, en: id, hp: [20, 20], t: 'normal' };
  };

  class Combat {
    constructor(scene, enc) {
      this.scene = scene;
      this.enc = enc;
      this.logs = [];
      this.turn = 0;
      this.phase = 'player';
      this.over = false;
      this.bonusDraw = 0;
      this._tid = 1;
      this.codex = RUN.codex;

      this.player = {
        name: '카리나 말포이', hp: RUN.hp, maxhp: RUN.maxhp, block: 0,
        str: 0, dex: 0, strTemp: 0,
        vuln: 0, weak: 0, frail: 0, thorns: 0, metallicize: 0,
        barricade: 0, juggernaut: 0, demonform: 0, combust: 0, firebreathing: 0,
        brutality: 0, berserk: 0, rupture: 0, doubletap: 0,
        rage: 0, flamebarrier: 0, endheal: 0, noDraw: false
      };

      this.drawPile = [];
      this.hand = [];
      this.discardPile = [];
      this.board = new Array(16).fill(null);
      this.enemies = (enc.enemies || []).map((e, i) => this.mkEnemy(e, i));
      this.powersGfx = null;
    }

    log(m) { this.logs.push(m); if (this.logs.length > 40) this.logs.shift(); }

    render() { if (this.scene && this.scene.render) this.scene.render(); }

    /* 씬이 내려간 뒤 EFX.wait 대기에서 깨어난 턴 진행이 죽은 씬을 건드리지 않게 한다 */
    _sceneAlive() {
      try { return !!(this.scene && this.scene.sys && this.scene.sys.isActive && this.scene.sys.isActive()); }
      catch (e) { return false; }
    }

    mkEnemy(init, i) {
      const d = mob(init.id);
      const hp = init.hp != null ? init.hp : Phaser.Math.Between(d.hp[0], d.hp[1]);
      const e = {
        key: init.id, uid: 'e' + i, name: d.n, en: d.en, type: (d.t || 'normal').toLowerCase(),
        hp: hp, maxhp: init.maxhp || hp, block: 0, str: 0, dex: 0,
        dmgMul: init.dmgMul != null ? Number(init.dmgMul) : 1,
        blkMul: init.blkMul != null ? Number(init.blkMul) : 1,
        vuln: 0, weak: 0, frail: 0, thorns: 0, metallicize: 0, ritual: 0, enrage: 0,
        stolen: 0, smoked: false, escapedOut: false,
        asleep: false, move: null, history: [], idx: i, dead: false,
        turnsTaken: 0, louseDmg: init.dmg != null ? init.dmg : Phaser.Math.Between(8, 11),
        mode: null, modeShift: 0, orbCount: 0, reborn: false, p2: 0
      };
      if (init.id === 'LAGAVULIN') { e.asleep = true; e.metallicize = 8; }
      if (init.id === 'THEGUARDIAN') { e.mode = 'atk'; e.modeShift = 30; }
      if (init.id === 'SENTRY') e.mode = (i % 2 === 0) ? 'bolt' : 'beam';
      return e;
    }

    aliveEnemies() { return this.enemies.filter(e => !e.dead); }

    shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(RUN.rng() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
    }

    /* 타일이 품고 있는 원본 기본 심볼 카드들을 사용더미로 반환 (원소 보존) */
    returnTileCards(tile) {
      if (!tile || !Array.isArray(tile.cards)) return;
      tile.cards.forEach(c => {
        if (c && c.s && !E.isBlockTile(c.s)) {
          this.discardPile.push({ s: c.s, uid: c.uid });
        }
      });
    }

    /* ── 전투 시작 ── */
    start() {
      this.log('전투 시작!');
      E.relicStartCombat(this);
      this.drawPile = RUN.deck.map(c => ({ s: c.s, uid: c.uid }));
      this.shuffle(this.drawPile);
      this.pickIntents();
      this.startPlayerTurn(true);
    }

    /* 턴 시작: 6장 드로우 → 보드가 완전히 비어있을 때만 1장 자동 배치 */
    startPlayerTurn(isFirst) {
      if (this.over) return;
      this.turn++;
      if (window.CAFX && !isFirst) window.CAFX.sfx('turn');
      this.phase = 'player';
      const P = this.player;
      if (!P.barricade && !isFirst) P.block = 0;   /* 첫 턴은 '전투 시작 시 방어도' 유물 효과를 유지한다 */
      P.flamebarrier = 0;
      P.rage = 0;
      P.doubletap = 0;
      P.noDraw = false;
      if (P.strTemp) { P.str -= P.strTemp; P.strTemp = 0; }

      if (!isFirst) {
        if (P.demonform > 0) P.str += P.demonform;
        if (P.firebreathing > 0) this.aliveEnemies().forEach(e => this.hurtEnemy(e, P.firebreathing));
        if (P.endheal > 0) { E.heal(P.endheal); P.hp = RUN.hp; this.log('재생: 체력 ' + P.endheal + ' 회복'); }
        if (P.brutality > 0) { this.damagePlayer(1, null, true); this.drawCards(P.brutality); }
        if (P.berserk > 0) { P.vuln += 1; this.drawCards(P.berserk); }
      }

      const n = (((window.COMBAT_PARAMS && window.COMBAT_PARAMS.handSize) || window.__HAND || 6)) + (isFirst ? (this.bonusDraw || 0) : 0);
      /* 목표 장수까지 확실히 채운다 (덱 고갈·자동배치로 모자라지 않게) */
      for (let guard = 0; guard < 40 && this.hand.length < n; guard++) {
        const before = this.hand.length;
        this.drawCards(1);
        if (this.hand.length === before) break;
      }

      /* 보드가 비어있을 때만 손패에서 1장 자동 배치 */
      if (this.emptyCells().length === 16) {
        this.placeFromHand(true);
        this.drawCards(1);   // 자동 배치로 줄어든 손패 보충
      }

      this.log('턴 ' + this.turn + ' — 보드를 밀어 조합하고, 타일을 보드 위쪽으로 끌어 발동!');
      this.render();
    }

    drawCards(n) {
      for (let k = 0; k < n; k++) {
        if (this.player.noDraw) break;
        if (!this.drawPile.length) {
          /* 사용한 카드더미를 섞어서 남은 카드더미로 옮긴다 */
          if (!this.discardPile.length) break;
          const n2 = this.discardPile.length;
          this.drawPile = this.discardPile;
          this.discardPile = [];
          this.shuffle(this.drawPile);
          this.reshuffles = (this.reshuffles || 0) + 1;
          if (RUN.stats) RUN.stats.reshuffles = (RUN.stats.reshuffles || 0) + 1;
          this.log('사용한 카드더미 ' + n2 + '장을 섞어 남은 카드더미로 옮깁니다');
          if (this.scene && this.scene.onReshuffle) this.scene.onReshuffle(n2);
        }
        if (!this.drawPile.length) break;
        this.hand.push(this.drawPile.pop());
      }
    }

    emptyCells() {
      const out = [];
      for (let i = 0; i < 16; i++) if (!this.board[i]) out.push(i);
      return out;
    }

    placeFromHand(silent) {
      if (!this.hand.length) return null;
      const free = this.emptyCells();
      if (!free.length) return null;
      const cell = free[Math.floor(RUN.rng() * free.length)];
      const card = this.hand.shift();
      const baseCards = E.isBlockTile(card.s) ? [] : [{ s: card.s, uid: card.uid }];
      this.board[cell] = { k: card.s, uid: card.uid, cards: baseCards };
      const sp = { uid: card.uid, cell: cell, key: card.s };
      (this.spawnQueue || (this.spawnQueue = [])).push(sp);
      if (!silent) this.log('심볼 《' + card.s + '》 배치');
      return sp;
    }

    /* ── 2048 슬라이드 (합성 결과가 코덱스에 있어야만 합쳐진다) ── */
    canMerge(a, b) {
      if (!a || !b) return null;
      const sa = String(a), sb = String(b);
      if (E.isBlockTile(sa) || E.isBlockTile(sb)) return null;         /* X·O 는 합성되지 않음 */
      if (sa.indexOf('!') >= 0 || sb.indexOf('!') >= 0) return null;   /* 인피니툼끼리는 더 합쳐지지 않음 */
      /* 3·4티어 주문 2장 -> 인피니툼 (같은 심볼).
       * 인피니툼은 일반 주문을 얻을 때 자동 등록되지 않으므로, 코덱스 대신
       * 원본 주문(sa)의 인피니툼 카드(copy.i + '_inf')가 전체 카드 목록에 존재하는지로 판정한다. */
      const tb2 = E.tierOf(sa);
      if (sa === sb && (tb2 === 3 || tb2 === 4)) {
        const inf = sa + '!';
        if (this.codex[inf]) return inf;
        const baseSk = this.codex[sa];
        const ib = (baseSk && baseSk.i) ? E.findSkill(baseSk.i + '_inf') : null;
        return ib ? inf : null;
      }
      const comb = E.fuseKey(a, b);
      if (!comb || comb.length < 2 || comb.length > 4) return null;
      if (!this.codex[comb]) return null;      /* 코덱스 미등록 조합은 합성 불가 */
      return comb;
    }

    slide(dir) {
      if (this.phase !== 'player' || this.over) return null;
      /* 손패가 비어 있으면 슬라이드 불가 */
      if (!this.hand.length) { this.slideBlock = 'hand'; return null; }
      this.slideBlock = null;
      const B = this.board;
      const newB = new Array(16).fill(null);
      const moves = [], merges = [], consumed = [];
      let moved = false;

      const lines = [];
      for (let i = 0; i < 4; i++) {
        const line = [];
        for (let j = 0; j < 4; j++) {
          if (dir === 'left') line.push(i * 4 + j);
          else if (dir === 'right') line.push(i * 4 + (3 - j));
          else if (dir === 'up') line.push(j * 4 + i);
          else line.push((3 - j) * 4 + i);
        }
        lines.push(line);
      }

      this.lastBlocked = [];
      lines.forEach((line) => {
        /* X(저주)·O(봉인석)은 슬라이드하지 않는 장애물 — 라인을 구간으로 쪼갠다 */
        const chunks = [];
        let curChunk = [];
        line.forEach((cell) => {
          const t0 = B[cell];
          if (t0 && E.isBlockTile(t0.k)) {
            if (curChunk.length) { chunks.push(curChunk); curChunk = []; }
            newB[cell] = { k: t0.k, uid: t0.uid, dmg: t0.dmg, cards: [] };   /* 제자리 고정 */
          } else curChunk.push(cell);
        });
        if (curChunk.length) chunks.push(curChunk);

        chunks.forEach((cells) => {
          const vals = cells.map(i => B[i]).filter(Boolean);
          const out = [];
          for (let i = 0; i < vals.length; i++) {
            const cur = vals[i], nxt = vals[i + 1];
            const curCards = Array.isArray(cur.cards) ? cur.cards : [{ s: cur.k, uid: cur.uid }];
            if (nxt) {
              const nxtCards = Array.isArray(nxt.cards) ? nxt.cards : [{ s: nxt.k, uid: nxt.uid }];
              const comb = this.canMerge(cur.k, nxt.k);
              if (!comb) {
                const raw = E.fuseKey(cur.k, nxt.k);
                if (raw && raw.length <= 4 && !this.codex[raw]) this.lastBlocked.push(raw);
              }
              if (comb) {
                /* 3·4티어 2장 합성으로 태어난 인피니툼은 이 순간 코덱스에 등재한다
                 * (자동 등록하지 않으므로, 실제로 합성해 내야 발동 스킬 데이터가 생긴다) */
                if (comb.indexOf('!') >= 0 && !this.codex[comb]) {
                  const baseSk = this.codex[cur.k];
                  const ib = baseSk && E.findSkill(baseSk.i + '_inf');
                  if (ib) this.codex[comb] = Object.assign({}, ib, { e: (ib.e || []).map(x => Object.assign({}, x)), up: false });
                }
                /* 합성 시 구성 원소 카드들을 타일 내부에 합쳐 보존 (사용더미로 보내지 않음) */
                out.push({
                  k: comb,
                  uid: cur.uid,
                  cards: curCards.concat(nxtCards),
                  merged: true,
                  tier: E.tierOf(comb),
                  eaten: nxt.uid
                });
                i++;
                continue;
              }
            }
            out.push({ k: cur.k, uid: cur.uid, cards: curCards, merged: false, tier: E.tierOf(cur.k) });
          }

          out.forEach((t, idx) => {
            const cell = cells[idx];
            newB[cell] = { k: t.k, uid: t.uid, cards: t.cards };
            if (B[cell] == null || B[cell].uid !== t.uid || B[cell].k !== t.k) moved = true;
            if (t.merged) {
              merges.push({ uid: t.uid, cell: cell, key: t.k, tier: t.tier });
              consumed.push({ uid: t.eaten, cell: cell });
            } else {
              moves.push({ uid: t.uid, cell: cell });
            }
          });
          /* 합쳐진 타일은 이동 목록에서도 애니메이션 필요 */
          out.forEach((t, idx) => {
            if (t.merged) moves.push({ uid: t.uid, cell: cells[idx] });
          });
          cells.forEach((cell, idx) => { if (!out[idx] && B[cell]) moved = true; });
        });
      });

      if (!moved) { if (!this.slideBlock) this.slideBlock = 'noop'; return null; }

      this.board = newB;
      RUN.stats.slides++;
      if (merges.length) RUN.stats.merges += merges.length;

      const plan = { dir: dir, moves: moves, merges: merges, consumed: consumed,
                     blocked: (this.lastBlocked || []).slice(), spawn: null };
      const sp = this.placeFromHand(true);
      if (sp) {
        plan.spawn = sp;
        const q = this.spawnQueue || [];
        const k = q.indexOf(sp);
        if (k >= 0) q.splice(k, 1);   /* 연출은 씬이 직접 담당 */
      }
      this.log('슬라이드 ' + (merges.length ? '(조합 ' + merges.length + ')' : ''));
      return plan;
    }

    /* ── 타일 발동 (보드 위쪽 경계 밖으로 드래그) ── */
    fire(idx, tgt) {
      if (this.phase !== 'player' || this.over) return false;
      const tile = this.board[idx];
      if (!tile) return false;
      if (E.isBlockTile(tile.k)) {
        this.log(tile.k === 'O' ? '봉인석은 발동할 수 없습니다' : '저주(X)는 발동할 수 없습니다');
        return false;
      }
      const sk = this.codex[tile.k];
      this.board[idx] = null;
      /* 발동한 타일을 구성하던 원본 기본 원소 카드들을 모두 사용더미로 돌려보낸다 */
      this.returnTileCards(tile);

      if (!sk) {
        /* 미등록 심볼: 심볼 구성만큼 위력이 나오는 폭발 */
        const k = String(tile.k);
        const nT = (k.match(/T/g) || []).length;
        const nC = (k.match(/C/g) || []).length;
        const len = k.length;
        const d = nT > 0 ? (4 + len * 4) : 0;
        const b = nT > 0 ? 0 : (4 + len * 3);
        this.log('《' + k + '》 폭발 — ' + (d ? '피해 ' + d + (nC > 0 ? ' (전체)' : '') : '방어도 ' + b));
        if (b) this.gainBlock(b);
        if (d) {
          const target = (tgt && !tgt.dead) ? tgt : this.aliveEnemies()[0];
          if (nC > 0) this.aliveEnemies().forEach(en => this.hurtEnemy(en, E.calcAttack(this.player, en, d)));
          else if (target) this.hurtEnemy(target, E.calcAttack(this.player, target, d));
        }
        this.checkDeaths();
        this.render();
        return true;
      }

      /* 공격 카드: 지팡이 발사 + 돌진 / 방어 효과 카드: 보호막 링·반짝임 */
      const skFx = Array.isArray(sk.e) ? sk.e : (sk.e ? [sk.e] : []);
      const hasBlock = skFx.some(x => x && (x.kind === 'block' || x.kind === 'blockMult'));
      if (this.scene && sk.ty === 'A' && this.scene.fxPlayerCast) this.scene.fxPlayerCast(tgt);
      if (this.scene && hasBlock && this.scene.fxPlayerGuard) this.scene.fxPlayerGuard();
      this.log('《' + sk.n + (sk.up ? '+' : '') + '》 발동!');
      this.castSkill(sk, tgt);
      this.checkDeaths();

      /* doubletap(연타): 공격 주문이면 스택을 1 소모하여 한 번 더 발동 */
      if (!this.over && sk.ty === 'A' && this.player.doubletap > 0 && this.aliveEnemies().length > 0) {
        this.player.doubletap--;
        this.log('연타 효과로 《' + sk.n + (sk.up ? '+' : '') + '》 재발동!');
        const nextTgt = (tgt && !tgt.dead) ? tgt : this.aliveEnemies()[0];
        this.castSkill(sk, nextTgt);
        this.checkDeaths();
      }

      /* 귀족 그렘린(GREMLINNOB) 격분(enrage): 스킬('S') 발동 시 힘 증가 */
      if (!this.over && sk.ty === 'S') {
        this.aliveEnemies().forEach(en => {
          if (en.enrage > 0) {
            en.str += en.enrage;
            this.log(en.name + ' 격분! 힘 +' + en.enrage);
            if (this.scene) EFX.float(this.scene, en._x || 700, (en._y || 528) - 60, '힘 +' + en.enrage, '#ffb37a', 24);
          }
        });
      }

      this.render();
      return true;
    }

    /* ── 스킬 발동: sk.e = 효과 배열을 순서대로 전부 처리 (assets/json/combat/cards.json) ── */
    castSkill(sk, tgt) {
      const P = this.player;
      const fx = Array.isArray(sk.e) ? sk.e : (sk.e ? [sk.e] : []);
      const all = () => this.aliveEnemies();
      const one = () => (tgt && !tgt.dead) ? tgt : all()[0];
      const targetsOf = (e) => (e.target === 'all' ? all() : [one()]);

      fx.forEach((e) => {
        const v = e.amount != null ? e.amount : 0;
        switch (e.kind) {
          case 'damage': {
            let base = v;
            if (e.scaleBy === 'block') base = P.block;
            if (e.scaleBy === 'handAllT' && this.hand.every(h => h.s === 'T')) {
              base = (e.altAmount != null ? e.altAmount : v);
            }
            if (e.bonusPerStr) base += P.str * e.bonusPerStr;
            if (e.condition === 'targetVulnerable' && !(one() && one().vuln > 0)) break;
            const ts = targetsOf(e).filter(t => t && !t.dead);
            const hits = e.hits || 1;
            const before = RUN.stats.dmgDealt;
            const wasAlive = ts.slice();
            ts.forEach(t => {
              for (let i = 0; i < hits; i++) {
                if (t.dead) break;
                this.hurtEnemy(t, E.calcAttack(P, t, base));
              }
            });
            if (e.lifesteal) {
              const healed = RUN.stats.dmgDealt - before;
              if (healed > 0) { E.heal(healed); P.hp = RUN.hp; this.log('체력 ' + healed + ' 회복'); }
            }
            if (e.killBonus && e.killBonus.maxHp) {
              const killed = wasAlive.some(t => t.dead || t.hp <= 0);
              if (killed) {
                RUN.maxhp += e.killBonus.maxHp; P.maxhp += e.killBonus.maxHp;
                E.heal(e.killBonus.maxHp); P.hp = RUN.hp;
                this.log('처치: 최대 체력 +' + e.killBonus.maxHp);
              }
            }
            break;
          }
          case 'block': this.gainBlock(v); break;
          case 'blockMult': P.block = Math.floor(P.block * (e.mult || 2)); this.log('방어도 배율 ×' + (e.mult || 2)); break;
          case 'buff': {
            if (e.condition === 'enemyIntentAttack' &&
                !all().some(en => en.move && String(en.move.intent).indexOf('ATTACK') === 0)) {
              this.log('공격 의도가 없어 효과 없음'); break;
            }
            if (e.stat === 'str') {
              P.str += v; if (e.duration === 'turn') P.strTemp += v;
              this.log('힘 +' + v + (e.duration === 'turn' ? ' (턴 종료 시 소멸)' : ''));
            } else if (e.stat === 'dex') { P.dex += v; this.log('민첩 +' + v); }
            break;
          }
          case 'debuff': {
            const ts = targetsOf(e).filter(t => t && !t.dead);
            ts.forEach(t => {
              if (e.stat === 'str') { t.str += v; this.log(t.name + ' 힘 ' + (v > 0 ? '+' : '') + v); }
              else if (e.stat === 'vuln') t.vuln = Math.max(0, t.vuln + v);
              else if (e.stat === 'weak') t.weak = Math.max(0, t.weak + v);
              else if (e.stat === 'frail') t.frail = Math.max(0, (t.frail || 0) + v);
              else t[e.stat] = (t[e.stat] || 0) + v;
            });
            break;
          }
          case 'draw':
            if (e.condition === 'targetVulnerable' && !(one() && one().vuln > 0)) break;
            this.drawCards(v);
            break;
          case 'selfDamage': this.damagePlayer(v, null, true); break;
          case 'power': {
            const id = e.id;
            if (id === 'barricade') P.barricade = 1;
            else P[id] = (P[id] || 0) + v;
            this.log('파워 활성화: ' + sk.n);
            break;
          }
          case 'blockEnemy': this.aliveEnemies().forEach(en => { en.block += v; }); break;
          case 'resetBlock': P.block = 0; break;
          case 'heal': E.heal(v); P.hp = RUN.hp; this.log('체력 ' + v + ' 회복'); if (window.CAFX) window.CAFX.sfx('heal'); break;
          case 'maxHp': RUN.maxhp += v; P.maxhp += v; E.heal(v); P.hp = RUN.hp; if (window.CAFX) window.CAFX.sfx('heal'); break;
          case 'boardWipe': {
            let cleared = 0;
            for (let i = 0; i < 16; i++) {
              const t = this.board[i];
              if (t) {
                cleared++;
                this.returnTileCards(t);
                this.board[i] = null;
              }
            }
            for (let n = 0; n < cleared; n++) this.aliveEnemies().forEach(en => { if (!en.dead) this.hurtEnemy(en, E.calcAttack(P, en, v)); });
            this.log('보드를 ' + cleared + '칸 비워 폭발 — 칸당 적 전체 ' + v);
            break;
          }
          case 'fillO': {
            let filled = 0;
            for (let i = 0; i < 16; i++) {
              if (!this.board[i]) {
                this.board[i] = { k: 'O', uid: 'o' + (this._tid++), dmg: v, cards: [] };
                filled++;
              }
            }
            this.log('빈 칸 ' + filled + '개를 봉인석(O)으로 — 턴 종료 시 칸당 적 전체 ' + v + ' 피해');
            break;
          }
          case 'addCard':
            for (let i = 0; i < (e.count || 1); i++) {
              this.discardPile.push({ s: e.symbol || 'T', uid: this._tid++ });
            }
            break;
          case 'shuffle':
            this.shuffle(this.hand); this.log('손패의 순서가 무작위로 섞였습니다'); break;
          case 'special':
            if (e.id === 'strengthDouble') { P.str *= 2; this.log('힘 2배!'); }
            else if (e.id === 'noMoreDraw') P.noDraw = true;
            break;
        }
      });

      if (sk.ty === 'A' && P.rage > 0) this.gainBlock(P.rage);
    }

    gainBlock(n) {
      const b = E.calcBlock(this.player, n);
      this.player.block += b;
      if (b > 0 && window.CAFX) window.CAFX.sfx('shield');
      if (b > 0 && this.player.juggernaut > 0) {
        const es = this.aliveEnemies();
        if (es.length) this.hurtEnemy(es[Math.floor(RUN.rng() * es.length)], this.player.juggernaut);
      }
      return b;
    }

    damagePlayer(raw, from, selfDmg) {
      let d = raw;
      if (!selfDmg && this.player.vuln > 0) d = Math.floor(d * 1.5);
      if (from && from.weak > 0) d = Math.floor(d * 0.75);
      const blocked = selfDmg ? 0 : Math.min(this.player.block, d);
      this.player.block -= blocked;
      const un = Math.max(0, d - blocked);
      if (un > 0 && window.CAFX) window.CAFX.sfx('hit');
      if (un > 0) {
        this.player.hp = Math.max(0, this.player.hp - un);
        RUN.hp = this.player.hp;
        if (this.player.rupture > 0) this.player.str += this.player.rupture;
        if (this.player.hp <= 0) this.die();
      }
      if (!selfDmg && from) {
        if (this.player.thorns > 0) this.hurtEnemy(from, this.player.thorns, true);
        if (this.player.flamebarrier > 0) this.hurtEnemy(from, this.player.flamebarrier, true);
      }
      if (this.scene && this.scene.fxDamagePlayer) this.scene.fxDamagePlayer(un, blocked);
      return un;
    }

    hurtEnemy(e, raw, ignoreBlock) {
      if (!e || e.dead) return 0;
      const d = raw;
      const blocked = ignoreBlock ? 0 : Math.min(e.block, d);
      e.block -= blocked;
      const un = Math.max(0, d - blocked);
      if (un > 0 && window.CAFX) window.CAFX.sfx('hit');
      if (un > 0) {
        e.hp = Math.max(0, e.hp - un);
        RUN.stats.dmgDealt += un;
        if (e.key === 'LAGAVULIN' && e.asleep) {
          e.asleep = false; e.metallicize = 0; e.turnsTaken = 0;
          this.log(e.name + '이(가) 깨어났습니다!');
        }
        if (e.key === 'THEGUARDIAN' && e.mode === 'atk') {
          e.modeShift -= un;
          if (e.modeShift <= 0) {
            e.mode = 'def'; e.block += 20; e.defTurns = 0;
            this.log(e.name + '이(가) 방어 태세로 전환!');
          }
        }
      }
      if (this.scene && this.scene.fxDamageEnemy) this.scene.fxDamageEnemy(e, un, blocked);
      if (e.hp <= 0 && !e.dead) this.killEnemy(e);
      return un;
    }

    killEnemy(e) {
      if (e.key === 'SLIMEBOSS' && !e.split) { this.splitSlime(e, 'ACIDSLIME_M', 'SPIKESLIME_M'); return; }
      if ((e.key === 'ACIDSLIME_L' || e.key === 'SPIKESLIME_L') && !e.split) { this.splitSlime(e, 'ACIDSLIME_M', 'SPIKESLIME_M'); return; }
      e.dead = true;
      RUN.stats.kills++;
      if (e.stolen && e.stolen > 0 && !e.escapedOut) {
        E.gainGold(e.stolen);
        this.log(e.name + ' 처치 (강탈당한 ' + e.stolen + ' 골드 회수!)');
        e.stolen = 0;
      } else {
        this.log(e.name + ' 처치');
      }
    }

    splitSlime(e, a, b) {
      e.split = true;
      e.dead = true;
      const mk = (id) => this.mkEnemy({ id }, this.enemies.length);
      const n1 = mk(a), n2 = mk(b);
      n1.hp = n1.maxhp = Math.max(1, Math.floor(e.maxhp / 2));
      n2.hp = n2.maxhp = Math.max(1, Math.floor(e.maxhp / 2));
      n1.name = '분열된 번디먼'; n2.name = '분열된 번디먼';
      this.enemies.push(n1, n2);
      this.log(e.name + '이(가) 분열했습니다!');
      this.pickIntents();
    }

    checkDeaths() {
      this.enemies.forEach(e => { if (!e.dead && e.hp <= 0) this.killEnemy(e); });
      if (!this.aliveEnemies().length && !this.over) this.victory();
    }

    victory() {
      if (this.over) return;
      this.over = true;
      this.phase = 'over';
      this.player.hp = Math.max(1, this.player.hp);
      RUN.hp = this.player.hp;
      E.relicEndCombat();
      RUN.hp = this.player.hp = Math.min(RUN.maxhp, RUN.hp);
      RUN.combats++;
      this.log('승리!');
      this.render();
      if (this.scene && this.scene.onVictory) this.scene.time.delayedCall(560, () => this.scene.onVictory());
    }

    die() {
      if (this.over) return;
      this.over = true;
      this.phase = 'over';
      RUN.hp = 0;
      this.log('사망...');
      this.render();
      if (this.scene && this.scene.onDeath) this.scene.time.delayedCall(650, () => this.scene.onDeath());
    }

    /* ── 턴 종료 ── */
    async endTurn() {
      if (this.phase !== 'player' || this.over) return;
      this.phase = 'enemy';
      const P = this.player;

      this.hand.forEach(c => this.discardPile.push(c));
      this.hand = [];

      if (P.metallicize > 0) this.gainBlock(P.metallicize);
      if (E.has('ORICHALCUM') && P.block === 0) P.block += 6;
      if (P.combust > 0) {
        this.aliveEnemies().forEach(en => this.hurtEnemy(en, P.combust));
        this.damagePlayer(1, null, true);
      }
      /* 봉인석(O)·저주(X) 정리: O 는 턴 종료 시 폭발, X 는 그냥 사라진다 */
      let sealDmg = 0, sealCnt = 0;
      for (let i = 0; i < 16; i++) {
        const t = this.board[i];
        if (!t) continue;
        if (t.k === 'O') { sealDmg += (t.dmg || 0); sealCnt++; this.board[i] = null; }
        else if (t.k === 'X') { this.board[i] = null; }
      }
      if (sealCnt) {
        this.log('봉인석 ' + sealCnt + '개 폭발 — 적 전체 ' + sealDmg + ' 피해');
        this.aliveEnemies().forEach(en => this.hurtEnemy(en, sealDmg));
      }
      this.checkDeaths();
      this.render();
      await EFX.wait(240);
      if (this.over || !this._sceneAlive()) return;

      await this.enemyTurn();
      if (this.over || !this._sceneAlive()) return;

      ['vuln', 'weak', 'frail'].forEach(k => { if (P[k] > 0) P[k]--; });
      this.aliveEnemies().forEach(e => {
        ['vuln', 'weak', 'frail'].forEach(k => { if (e[k] > 0) e[k]--; });
        /* 의식(ritual): 첫 부여 턴 이후 매 적 턴 종료 시 힘 증가 */
        if (e.ritual > 0 && e.turnsTaken > 1) e.str += e.ritual;
      });
      this.pickIntents();
      this.startPlayerTurn(false);
    }

    async enemyTurn() {
      for (const e of this.aliveEnemies()) {
        if (e.dead) continue;
        e.block = 0;
        e.turnsTaken++;
        if (e.asleep) {
          e.block += e.metallicize;
          if (e.turnsTaken >= 3) { e.asleep = false; e.metallicize = 0; e.turnsTaken = 0; this.log(e.name + '이(가) 잠에서 깨어났습니다'); }
          this.render();
          await EFX.wait(160);
          if (this.over || !this._sceneAlive()) return;
          continue;
        }
        const m = e.move || this.chooseMove(e);
        e.history.push(m.id);
        if (this.scene && this.scene.fxEnemyAttack && !m.escape) this.scene.fxEnemyAttack(e);
        await EFX.wait(170);
        if (this.over || !this._sceneAlive()) return;
        this.execMove(e, m);
        this.checkDeaths();
        this.render();
        await EFX.wait(140);
        if (this.over || !this._sceneAlive()) return;
      }
    }

    execMove(e, m) {
      const P = this.player;
      if (m.escape) {
        e.escapedOut = true;
        e.dead = true;
        this.log(e.name + '이(가) 훔친 골드를 들고 도주했습니다!');
        return;
      }
      if (m.block) e.block += Math.round(m.block * (e.blkMul || 1));
      if (m.str) e.str += m.str;
      if (m.ritual) e.ritual += m.ritual;
      if (m.enrage) e.enrage += m.enrage;
      if (m.hp) this.damagePlayer(m.hp, e);
      if (m.dmg) {
        const times = m.hits || 1;
        let base = Math.round((m.dmg + (e.str || 0)) * (e.dmgMul || 1));
        if (e.weak > 0) base = Math.floor(base * 0.75);
        for (let i = 0; i < times; i++) {
          if (this.over) break;
          this.damagePlayer(base, e);
        }
      }
      if (m.steal && !this.over) {
        const amt = Math.min(RUN.gold, m.steal);
        if (amt > 0) {
          E.gainGold(-amt);
          e.stolen = (e.stolen || 0) + amt;
          this.log(e.name + '이(가) ' + amt + ' 골드를 강탈했습니다!');
        }
      }
      if (m.weakP) P.weak += m.weakP;
      if (m.vulnP) P.vuln += m.vulnP;
      if (m.frailP) P.frail += m.frailP;
      if (m.dexDown) P.dex -= m.dexDown;
      if (m.strDown) P.str = Math.max(0, P.str - m.strDown);
      if (m.slimed) {
        for (let i = 0; i < m.slimed; i++) this.discardPile.push({ s: 'X', uid: this._tid++ });
        this.log('사용더미에 저주 《X》 가 섞였습니다 — 보드에 배치 후 턴 종료 시 정화됩니다');
      }
      if (m.moveMode && e.key === 'THEGUARDIAN') {
        if (e.mode === 'def') {
          e.defTurns = (e.defTurns || 0) + 1;
          if (e.defTurns >= 2) {
            e.mode = 'atk'; e.modeShift = 30; e.defTurns = 0;
            this.log(e.name + '이(가) 공격 태세로 복귀');
          }
        }
      }
      if (m.name) this.log(e.name + ' — ' + m.name);
    }

    pickIntents() {
      this.aliveEnemies().forEach(e => {
        if (e.asleep) { e.move = { id: 'ASLEEP', name: '잠', intent: 'SLEEP' }; return; }
        e.move = this.chooseMove(e);
      });
    }

    /* 배수 수식 없이 확정된 기본 공격력(구 1.5배 수치)을 직접 반환 */
    chooseMove(e) {
      const R = () => RUN.rng();
      const hist = e.history;
      const last = (n) => hist[hist.length - n];
      const M = (id, name, intent, extra) => Object.assign({ id, name, intent }, extra || {});
      const t = e.turnsTaken;

      switch (e.key) {
        case 'CULTIST':
          if (t === 0) return M('INCANT', '주문', 'BUFF', { ritual: 3 });
          return M('DARKSTRIKE', '어둠의 일격', 'ATTACK', { dmg: 9 });
        case 'JAWWORM': {
          if (t === 0) return M('BELLOW', '포효', 'DEFEND_BUFF', { str: 4, block: 6 });
          const opts = [];
          if (last(1) !== 'CHOMP') opts.push({ id: 'CHOMP', p: 45 });
          if (last(1) !== 'THRASH' || last(2) !== 'THRASH') opts.push({ id: 'THRASH', p: 30 });
          if (last(1) !== 'BELLOW' || last(2) !== 'BELLOW') opts.push({ id: 'BELLOW', p: 25 });
          let r = R() * 100, chosen = opts[0] || { id: 'CHOMP' };
          for (const o of opts) { if (r < o.p) { chosen = o; break; } r -= o.p; }
          if (chosen.id === 'CHOMP') return M('CHOMP', '깨물기', 'ATTACK', { dmg: 17 });
          if (chosen.id === 'THRASH') return M('THRASH', '휘두르기', 'ATTACK_DEFEND', { dmg: 11, block: 5 });
          return M('BELLOW', '포효', 'DEFEND_BUFF', { str: 4, block: 6 });
        }
        case 'FUZZYLOUSENORMAL':
          if (R() < 0.25 && last(1) !== 'GROW') return M('GROW', '성장', 'BUFF', { str: 4 });
          return M('BITE', '물기', 'ATTACK', { dmg: e.louseDmg });
        case 'FUZZYLOUSEDEFENSIVE':
          if (R() < 0.25 && last(1) !== 'WEB') return M('WEB', '거미줄', 'DEBUFF', { weakP: 2 });
          return M('BITE', '물기', 'ATTACK', { dmg: e.louseDmg });
        case 'ACIDSLIME_S':
        case 'SPIKESLIME_S': {
          const dmg = e.key === 'ACIDSLIME_S' ? 5 : 8;
          if (last(1) === 'LICK') return M('TACKLE', '몸통 박치기', 'ATTACK', { dmg });
          if (t === 0 && R() < 0.5) return M('TACKLE', '몸통 박치기', 'ATTACK', { dmg });
          return M('LICK', '핥기', 'DEBUFF', { weakP: 1 });
        }
        case 'ACIDSLIME_M': {
          const rr = R();
          if (rr < 0.3 && last(1) !== 'SPIT') return M('SPIT', '부식성 침', 'ATTACK_DEBUFF', { dmg: 11, weakP: 1 });
          if (rr < 0.65 && last(1) !== 'LICK') return M('LICK', '핥기', 'DEBUFF', { weakP: 1 });
          return M('TACKLE', '몸통 박치기', 'ATTACK', { dmg: 15 });
        }
        case 'SPIKESLIME_M': {
          const rr = R();
          if (rr < 0.3 && last(1) !== 'FLAME') return M('FLAME', '화염 박치기', 'ATTACK_DEBUFF', { dmg: 12, slimed: 1 });
          if (rr < 0.6 && last(1) !== 'LICK') return M('LICK', '핥기', 'DEBUFF', { weakP: 1 });
          return M('TACKLE', '몸통 박치기', 'ATTACK', { dmg: 12 });
        }
        case 'ACIDSLIME_L': {
          const rr = R();
          if (rr < 0.3 && last(1) !== 'SPIT') return M('SPIT', '부식성 침', 'ATTACK_DEBUFF', { dmg: 17, slimed: 1 });
          if (rr < 0.6 && last(1) !== 'LICK') return M('LICK', '핥기', 'DEBUFF', { weakP: 1 });
          return M('TACKLE', '몸통 박치기', 'ATTACK', { dmg: 24 });
        }
        case 'SPIKESLIME_L': {
          const rr = R();
          if (rr < 0.3 && last(1) !== 'FLAME') return M('FLAME', '화염 박치기', 'ATTACK_DEBUFF', { dmg: 24, slimed: 1 });
          if (rr < 0.7 && last(1) !== 'LICK') return M('LICK', '핥기', 'DEBUFF', { weakP: 1 });
          return M('TACKLE', '몸통 박치기', 'ATTACK', { dmg: 24 });
        }
        case 'GREMLINFAT': return M('SMASH', '강타', 'ATTACK_DEBUFF', { dmg: 6, weakP: 2 });
        case 'GREMLINTHIEF': return M('PUNCTURE', '찌르기', 'ATTACK', { dmg: 9 });
        case 'GREMLINWARRIOR': return M('SCRATCH', '할퀴기', 'ATTACK', { dmg: 8 });
        case 'GREMLINWIZARD': {
          e.charge = (e.charge || 0) + 1;
          if (e.charge >= 3) { e.charge = 0; return M('ULT', '궁극의 폭발', 'ATTACK', { dmg: 38 }); }
          return M('CHARGE', '충전', 'BUFF', { str: 3 });
        }
        case 'FUNGIBEAST': {
          if (t % 3 === 2) return M('GROW', '성장', 'BUFF', { str: 4 });
          return M('BITE', '물기', 'ATTACK', { dmg: 9 });
        }
        case 'SLAVERBLUE': {
          if (t === 0) return M('STAB', '찌르기', 'ATTACK', { dmg: 20 });
          return last(1) === 'STAB' ? M('RAKE', '갈퀴', 'ATTACK_DEBUFF', { dmg: 11, weakP: 1 }) : M('STAB', '찌르기', 'ATTACK', { dmg: 20 });
        }
        case 'SLAVERRED': {
          if (t === 0) return M('STAB', '찌르기', 'ATTACK', { dmg: 20 });
          if (t === 1) return M('SCRAPE', '긁기', 'ATTACK_DEBUFF', { dmg: 12, vulnP: 1 });
          if (!e.entangled && R() < 0.3) { e.entangled = true; return M('ENTANGLE', '휘감기', 'DEBUFF', { weakP: 2 }); }
          return R() < 0.55 ? M('STAB', '찌르기', 'ATTACK', { dmg: 20 }) : M('SCRAPE', '긁기', 'ATTACK_DEBUFF', { dmg: 12, vulnP: 1 });
        }
        case 'LOOTER': {
          if (e.smoked) return M('ESCAPE', '도주', 'UNKNOWN', { escape: true });
          if (t >= 2 && (e.hp < e.maxhp * 0.4 || t >= 3) && !e.smoked) {
            e.smoked = true;
            return M('SMOKE', '연막탄', 'DEFEND', { block: 6 });
          }
          if (t === 0 || t === 1) return M('MUG', '강탈', 'ATTACK', { dmg: 15, steal: 15 });
          return M('LUNGE', '돌진', 'ATTACK', { dmg: 21, steal: 15 });
        }
        case 'SENTRY': {
          if (e.mode === 'bolt') { e.mode = 'beam'; return M('BOLT', '볼트', 'ATTACK', { dmg: 14 }); }
          e.mode = 'bolt';
          return M('BEAM', '광선', 'ATTACK', { dmg: 15 });
        }
        case 'GREMLINNOB': {
          if (t === 0) return M('BELLOW', '함성', 'BUFF', { enrage: 2 });
          const rr = R();
          if (rr < 0.33 && !(last(1) === 'RUSH' && last(2) === 'RUSH')) return M('RUSH', '돌진', 'ATTACK', { dmg: 21 });
          return M('SKULL', '두개골 강타', 'ATTACK_DEBUFF', { dmg: 9, vulnP: 2 });
        }
        case 'LAGAVULIN': {
          if (t % 3 === 0) return M('SIPHON', '영혼 흡수', 'DEBUFF', { strDown: 2, dexDown: 2 });
          return M('HEAVY', '강타', 'ATTACK', { dmg: 27 });
        }
        case 'THEGUARDIAN': {
          if (e.mode === 'def') {
            const seq = ['DEFEND', 'ROLL', 'TWIN'];
            const i = (e.defTurns || 0) % 3;
            if (seq[i] === 'DEFEND') return M('DEFEND', '방어 태세', 'DEFEND', { block: 20, moveMode: true });
            if (seq[i] === 'ROLL') return M('ROLL', '구르기 공격', 'ATTACK_DEFEND', { dmg: 14, block: 9, moveMode: true });
            return M('TWIN', '쌍격', 'ATTACK', { dmg: 12, hits: 2, moveMode: true });
          }
          if (e.gstep == null) e.gstep = 0;
          const pattern = ['CHARGE', 'BASH', 'VENT', 'WHIRL'];
          const id = pattern[e.gstep % pattern.length];
          e.gstep++;
          if (id === 'CHARGE') return M('CHARGE', '충전', 'DEFEND', { block: 9 });
          if (id === 'BASH') return M('BASH', '맹렬한 강타', 'ATTACK', { dmg: 48 });
          if (id === 'VENT') return M('VENT', '증기 분출', 'ATTACK_DEBUFF', { dmg: 14, weakP: 2, vulnP: 2 });
          return M('WHIRL', '회오리', 'ATTACK', { dmg: 8, hits: 4 });
        }
        case 'HEXAGHOST': {
          if (e.gstep == null) e.gstep = 0;
          const pattern = ['DIVIDER', 'SEAR', 'TACKLE', 'SEAR', 'INFLAME', 'TACKLE', 'SEAR', 'INFERNO'];
          const id = pattern[e.gstep % pattern.length];
          e.gstep++;
          if (id === 'DIVIDER') return M('DIVIDER', '분할', 'ATTACK', { dmg: Math.floor(this.player.hp / 9) + 2, hits: 6 });
          if (id === 'SEAR') return M('SEAR', '그을리기', 'ATTACK_DEBUFF', { dmg: 9, slimed: 1 });
          if (id === 'TACKLE') return M('TACKLE', '태클', 'ATTACK', { dmg: 8, hits: 2 });
          if (id === 'INFLAME') return M('INFLAME', '점화', 'BUFF', { str: 3, slimed: 1 });
          return M('INFERNO', '지옥불', 'ATTACK_DEBUFF', { dmg: 3, hits: 6, slimed: 3 });
        }
        case 'SLIMEBOSS': {
          e.gstep = (e.gstep || 0) + 1;
          if (e.gstep % 3 === 1) return M('GOOP', '끈적한 분출', 'DEBUFF', { slimed: 3 });
          if (e.gstep % 3 === 2) return M('PREP', '준비', 'BUFF', { block: 0 });
          return M('SLAM', '강타', 'ATTACK', { dmg: 53 });
        }
      }
      const rot = ROT[e.key];
      if (rot) {
        let mv;
        if (e.key === 'AWAKENED_ONE' && e.reborn) {
          /* 부활(REBIRTH)은 전투당 1회만 — 2페이즈 진입 후에는 공격 패턴만 번갈아 순환한다 */
          e.p2 = (e.p2 || 0) + 1;
          mv = rot[e.p2 % 2 === 0 ? 1 : 0];
        } else {
          mv = rot[e.turnsTaken % rot.length];
          if (mv.id === 'REBIRTH') { e.reborn = true; this.log(e.name + '이(가) 부활합니다!'); }
        }
        const out = Object.assign({}, mv);
        if (out.scaling) out.hits = Math.min(10, 2 + (e.turnsTaken || 0));
        if (out.healAlly) { this.aliveEnemies().forEach(en => { en.hp = Math.min(en.maxhp, en.hp + out.healAlly); }); }
        if (out.strAlly) { this.aliveEnemies().forEach(en => { en.str += out.strAlly; }); }
        if (out.healSelf) { e.hp = Math.min(e.maxhp, e.hp + out.healSelf); e.block += 20; }
        return out;
      }
      return M('IDLE', '대기', 'UNKNOWN');
    }

  }

  window.Combat = Combat;
})();
