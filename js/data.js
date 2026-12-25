'use strict';
/* data.js — 게임 상태(세이브) + localStorage + 마스터 JSON 로딩
 *            + 시스템 변수(_ 접두사) & 전역 변수(vars) + 공용 상점 재고 관리.
 */
(function (global) {
  const E = global.GAME_EXPR;

  const HEX_STATS = ['_int','_sta','_mag','_cha','_chm','_mor'];
  const AUX_STATS = ['_stress','_fatigue','_affection','_madness'];
  const ALL_STATS = [...HEX_STATS, ...AUX_STATS];

  const SYS_ALIAS = {
    _intellect:'_int', intellect:'_int',
    _stamina:'_sta',   stamina:'_sta',
    _magic:'_mag',     magic:'_mag',
    _charisma:'_cha',  charisma:'_cha',
    _charm:'_chm',     charm:'_chm',
    _morality:'_mor',  morality:'_mor',
    stress:'_stress',  fatigue:'_fatigue', affection:'_affection', madness:'_madness',
    coin:'_coin',      date:'_date',       yearNo:'_grade',        _year_no:'_grade', age:'_age',
    _quidditch_result:'_quididch_result',  quidditch_result:'_quididch_result',
    adventure_result:'_adventure_result',
  };

  function normSysKey(k){
    if(!k) return k;
    if(SYS_ALIAS[k]) return SYS_ALIAS[k];
    return k.startsWith('_') ? k : ('_' + k);
  }

  const STAT_RANGE = {
    _int:[0,100], _sta:[0,100], _mag:[0,100],
    _cha:[0,100], _chm:[0,100], _mor:[0,100],
    _stress:[0,100], _fatigue:[0,100], _affection:[0,100], _madness:[0,100],
  };
  function clampStat(key, v){
    const r = STAT_RANGE[key]; if(!r) return v;
    const n = Number(v)||0;
    return n<r[0]?r[0]:(n>r[1]?r[1]:n);
  }

  const SAVE_KEY = 'karina.save.v2';
  const SAVE_VERSION = 2;
  const SCHOOL_START_YEAR = 1991;
  const AGE_BASE = 10;

  const INV_TABS = ['cloth','magic','relic','valuable'];
  // 유물·귀중품 탭도 24칸으로는 금세 포화되어 4대 보스 유물이 증발했으므로 96칸으로 넉넉히 잡는다.
  const INV_SIZE = 96;
  // 마법 탭은 전체 주문 카탈로그(104종)를 보관해야 하므로 다른 탭(96칸)보다 넉넉히 잡는다.
  const MAGIC_INV_SIZE = 160;
  function invCap(tab){ return tab === 'magic' ? MAGIC_INV_SIZE : INV_SIZE; }

  function emptyInv(){
    const o = {};
    for(const t of INV_TABS) o[t] = Array.from({length:invCap(t)}, ()=>null);
    return o;
  }

  function defaultSys(){
    return {
      _int:30, _sta:30, _mag:30,
      _cha:30, _chm:30, _mor:50,
      _stress:0, _fatigue:0, _affection:0, _madness:0,
      _coin:5000,
      _year:1991, _month:9, _day:1,
      _date:'1991.09.01',
      _grade:1, _age:11, _term:1,
      _cloth:'slytherin_uniform', _equip_magic:null, _equip_relic:'hawthorn_wand',
      _potion_age:'', _potion_mood:'', _potion_month:0,
      _mood:'auto',
      _quididch_result:0, _adventure_result:0,
      // 스케쥴 모달 연동용 시스템 변수
      _sched_selected_term:0,
      _term1_act:null, _term2_act:null, _term3_act:null,
      _term1_title:'일정 선택', _term2_title:'일정 선택', _term3_title:'일정 선택',
      _term1_desc:'', _term2_desc:'', _term3_desc:'',
      // 상점 선택 연동용 시스템 변수
      _shop_mode:'buy', _shop_selected_item:null, _shop_selected_price:0,
      // 인벤토리 선택 연동용 시스템 변수
      _inv_tab: 'cloth',
      _inv_selected_slot: -1,
      _inv_selected_item: '',
      _inv_selected_equipped: 0,
    };
  }

  const STARTER_SPELLS = ['defend','strike','confusion','salvio','depulso','repello','kabe','gladius','everte','reductor','impetus','veritas','sonorus','inc_protego','aeternum'];
  function defaultState(){
    const inv = emptyInv();
    STARTER_SPELLS.forEach((id, i) => { inv.magic[i] = id; });   // 마법 탭 = 보유 주문
    inv.cloth[0] = 'slytherin_uniform';                            // 기본 착용 교복
    inv.relic[0] = 'hawthorn_wand';                                // 기본 지팡이
    return {
      version: SAVE_VERSION,
      sys: defaultSys(),
      vars: {},
      inventory: inv,
      shopItems: [],
      firedTriggers: [],
    };
  }

  let state = defaultState();

  let localStack = [];
  function pushScope(vars){ localStack.push(vars || {}); }
  function popScope(){ return localStack.pop(); }
  function clearScopes(){ localStack = []; }

  const masters = {
    config:{}, stats:{}, items:{}, shops:{}, slideshows:{}, backgrounds:{}, talks:{},
    triggers:{},
    cards:{}, cardTips:{},   // assets/json/combat/cards.json · tooltips.json (마법 탭 전체 주문 카탈로그)
    duplicateTriggers: [],   // loadMasters() 가 발견한 중복 trigger.id 목록
  };
  /* 트리거 원본 정의(once / when 메타 포함)와 출처 파일 — trigger(id) 는 호환을 위해 action 배열을 그대로 돌려준다 */
  const triggerDefs = {};
  const triggerSources = {};
  function triggerDef(id){ return triggerDefs[id] || null; }
  function triggerSource(id){ return triggerSources[id] || null; }

  const JSON_ROOT = 'assets/json/';
  const JSON_SINGLE = {
    config:'config.json', stats:'stats.json', items:'items.json',
    shops:'shops.json', slideshows:'slideshows.json', backgrounds:'backgrounds.json',
    talks:'talks.json',
  };
  const SCRIPT_PARTS = [
    'script_system.json',
    'script_item.json',      // 인벤토리 트리거(ui_inventory 등)의 유일한 정의처
    'script_class.json',
    'script_work.json',
    'script_vacation.json',
    'script_part1.json','script_part2.json','script_part3.json',
    'script_part4.json','script_part5.json','script_part6.json','script_part7.json',
  ];

  async function fetchJson(path){
    try { const r = await fetch(JSON_ROOT+path, {cache:'no-store'}); return r.ok ? await r.json() : null; }
    catch(_){ return null; }
  }
  async function fetchJsonRel(path){
    try { const r = await fetch(path, {cache:'no-store'}); return r.ok ? await r.json() : null; }
    catch(_){ return null; }
  }

  /* 중복 트리거 ID 경고 배너 — 조용히 덮어쓰지 않고 화면 상단에 명확히 알린다 */
  function showDuplicateBanner(list){
    if(typeof document === 'undefined' || !document.body) return;
    let el = document.getElementById('dupTriggerBanner');
    if(!el){
      el = document.createElement('div');
      el.id = 'dupTriggerBanner';
      el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#8a1f1f;color:#fff;' +
        'padding:6px 12px;font:13px/1.45 sans-serif;white-space:pre-wrap;border-bottom:2px solid #ffb3b3;text-align:left;';
      document.body.appendChild(el);
    }
    const rows = list.slice(0, 8).map(d => '• ' + d.id + '  (' + d.first + ' ↔ ' + d.duplicate + ')').join('\n');
    el.textContent = '⚠ 중복 트리거 ID ' + list.length + '건 — 먼저 정의된 트리거를 유지합니다.\n' + rows +
      (list.length > 8 ? '\n…외 ' + (list.length - 8) + '건' : '');
  }

  async function loadMasters(){
    /* 재로드(에디터/테스트) 시 이전 정의가 남아 중복으로 오인되지 않게 초기화 */
    for(const k of Object.keys(masters.triggers)) delete masters.triggers[k];
    for(const k of Object.keys(triggerDefs)) delete triggerDefs[k];
    for(const k of Object.keys(triggerSources)) delete triggerSources[k];
    masters.duplicateTriggers = [];
    const single = await Promise.all(Object.entries(JSON_SINGLE).map(async ([k,f])=>[k, await fetchJson(f)]));
    for(const [k,d] of single){
      if(!d) continue;
      if(k==='items') masters.items = d.items || d;
      else masters[k] = d;
    }
    const parts = await Promise.all(SCRIPT_PARTS.map(fetchJson));
    const duplicates = [];
    for(let pi = 0; pi < parts.length; pi++){
      const part = parts[pi];
      const file = SCRIPT_PARTS[pi];
      if(!Array.isArray(part)) continue;
      for(const trig of part){
        if(!trig || !trig.id) continue;
        if(Object.prototype.hasOwnProperty.call(masters.triggers, trig.id)){
          const first = triggerSources[trig.id] || '?';
          duplicates.push({ id: trig.id, first: first, duplicate: file });
          console.error('[GAME_DATA] 중복 트리거 ID: ' + trig.id + ' — ' + first + ' ↔ ' + file + ' (먼저 정의된 것을 유지)');
          continue;   // 덮어쓰지 않는다
        }
        masters.triggers[trig.id] = trig.action || [];
        triggerDefs[trig.id] = trig;
        triggerSources[trig.id] = file;
      }
    }
    masters.duplicateTriggers = duplicates;
    if(duplicates.length) showDuplicateBanner(duplicates);
    // 전투 카드 정의(전체 주문 목록·티어·계열·툴팁). 미니앱에서는 data_bundle 이 대신 응답한다.
    const [cards, cardTips] = await Promise.all([
      fetchJsonRel('assets/json/combat/cards.json'),
      fetchJsonRel('assets/json/combat/tooltips.json'),
    ]);
    masters.cards = cards || {};
    masters.cardTips = cardTips || {};
    return masters;
  }

  function trigger(id){ return masters.triggers[id] || null; }
  /* 에디터 라이브 프리뷰용: 편집 중인 트리거 정의/items 를 런타임 마스터에 즉시 반영 */
  function applyDraft(patch){
    if(!patch) return;
    if(patch.triggers && typeof patch.triggers === 'object'){
      for(const id of Object.keys(patch.triggers)){
        const def = patch.triggers[id];
        if(Array.isArray(def)){ masters.triggers[id] = def; triggerDefs[id] = { id: id, action: def }; }
        else if(def && typeof def === 'object'){
          masters.triggers[id] = Array.isArray(def.action) ? def.action : [];
          triggerDefs[id] = def;
        }
      }
    }
    if(patch.items){
      const incoming = Array.isArray(patch.items) ? patch.items : (patch.items.items || []);
      const cur = Array.isArray(masters.items) ? masters.items : ((masters.items && masters.items.items) || null);
      if(cur && Array.isArray(incoming)){
        const map = {};
        incoming.forEach(it => { if(it && it.id != null) map[String(it.id)] = it; });
        for(let i = 0; i < cur.length; i++){
          const it = cur[i];
          if(it && map[String(it.id)]) cur[i] = map[String(it.id)];
        }
      }
    }
  }
  function background(key){
    const map = masters.backgrounds || {};
    return map[key] || (map.map && map.map[key]) || null;
  }
  function itemById(id){
    if(id == null) return null;
    const items = masters.items;
    if(!items) return null;
    if(!Array.isArray(items) && items[id]) return items[id];
    if(Array.isArray(items)){
      if(typeof id === 'number' && items[id]) return items[id];
      const found = items.find(it => it && (it.id === id || String(it.id) === String(id)));
      if(found) return found;
      const asNum = Number(id);
      if(Number.isInteger(asNum) && items[asNum]) return items[asNum];
    }
    return null;
  }

  // ── 날짜·나이 동기화 ──
  function formatDateYMD(y, m, d){
    return `${y}.${String(m).padStart(2,'0')}.${String(d||1).padStart(2,'0')}`;
  }
  function maxDayOfMonth(m){
    return Number(m) === 2 ? 28 : 30;
  }
  function syncYearMonth(y, m){
    const dt = new Date(Date.UTC(Number(y)||1991, (Number(m)||9)-1, 1));
    const ny = dt.getUTCFullYear();
    const nm = dt.getUTCMonth() + 1;
    const nd = Math.max(1, Math.min(maxDayOfMonth(nm), Number(state.sys._day)||1));
    state.sys._year = ny;
    state.sys._month = nm;
    state.sys._day = nd;
    state.sys._date = formatDateYMD(ny, nm, nd);
    const schoolYearStart = (nm >= 9) ? ny : (ny - 1);
    const grade = Math.max(1, (schoolYearStart - SCHOOL_START_YEAR) + 1);
    state.sys._grade = grade;
    state.sys._age = AGE_BASE + grade;
  }
  function syncDayOnly(d){
    const maxD = maxDayOfMonth(state.sys._month);
    const nd = Math.max(1, Math.min(maxD, Math.round(Number(d)||1)));
    state.sys._day = nd;
    state.sys._date = formatDateYMD(state.sys._year, state.sys._month, nd);
  }
  function syncFromDateStr(str){
    if(str === 'next_month'){
      state.sys._day = 1;
      syncYearMonth(state.sys._year, state.sys._month + 1);
      return;
    }
    const parts = String(str).split('.').map(Number);
    const y = parts[0] || state.sys._year;
    const m = parts[1] || state.sys._month;
    const d = parts[2] || 1;
    state.sys._day = d;
    syncYearMonth(y, m);
  }
  function nextDateStr(value){
    const [y,m] = String(value || state.sys._date).split('.').map(Number);
    const dt = new Date(Date.UTC(y||1991, ((m||9)-1)+1, 1));
    return formatDateYMD(dt.getUTCFullYear(), dt.getUTCMonth()+1, 1);
  }

  // ── 세이브 / 로드 ──
  //  localStorage 직렬화는 200ms 디바운스로 묶고, 체크포인트(set_idle·장착/구매 확정·엔딩·메인메뉴·unload)에서 즉시 flush 한다.
  let dirtySave = false, saveTimer = null;
  function flushSave(){
    if(saveTimer){ clearTimeout(saveTimer); saveTimer = null; }
    dirtySave = false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch(_){}
  }
  function save(){
    dirtySave = true;
    if(saveTimer) return;
    saveTimer = setTimeout(() => { saveTimer = null; if(dirtySave) flushSave(); }, 200);
  }
  function validate(s){
    return !!(s && typeof s==='object' && s.sys && typeof s.sys==='object' && s.inventory);
  }
  function load(){
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
      if(validate(raw)){
        state = Object.assign(defaultState(), raw);
        state.sys = Object.assign(defaultSys(), raw.sys || {});
        for(const k of ALL_STATS) state.sys[k] = clampStat(k, state.sys[k]);
        if(!state.vars || typeof state.vars!=='object') state.vars = {};
        if(!Array.isArray(state.shopItems)) state.shopItems = [];
        if(!Array.isArray(state.firedTriggers)) state.firedTriggers = [];
        migrateState();
        syncFromDateStr(state.sys._date);
      }
    } catch(_){}
    return state;
  }

  // 옛 세이브 보정: 기본 장비(슬리데린 교복·산사나무 지팡이)와 초기 코덱스 주문을 맞춘다.
  function migrateState(){
    const inv = state.inventory;
    for(const t of INV_TABS){
      if(!Array.isArray(inv[t])) inv[t] = [];
      while(inv[t].length < invCap(t)) inv[t].push(null);
    }
    // 1) 슬리데린 교복: 유물 등 다른 탭에 잘못 들어가 있으면 걷어내고 의상 탭에 없으면 채운다.
    for(const t of INV_TABS){
      if(t === 'cloth') continue;
      const arr = inv[t];
      for(let i=0;i<arr.length;i++){
        if(arr[i] != null && String(arr[i]) === 'slytherin_uniform') arr[i] = null;
      }
    }
    const hasUniform = inv.cloth.some(v => v != null && String(v) === 'slytherin_uniform');
    if(!hasUniform){
      const slot = inv.cloth.findIndex(v => v == null);
      if(slot >= 0) inv.cloth[slot] = 'slytherin_uniform';
    }
    // 2) 기본 장착: _cloth 가 비었거나 옛 스탠딩 코드('uniform')면 슬리데린 교복으로 맞춘다.
    const c = state.sys._cloth;
    if(c == null || c === '' || c === 'uniform' || c === 0 || c === '0'){
      if(inv.cloth.some(v => v != null && String(v) === 'slytherin_uniform')) state.sys._cloth = 'slytherin_uniform';
    }
    // 3) 기본 지팡이 백필 + 기본 장착.
    const hasWand = INV_TABS.some(t => inv[t].some(v => v != null && String(v) === 'hawthorn_wand'));
    if(!hasWand){
      const slot = inv.relic.findIndex(v => v == null);
      if(slot >= 0) inv.relic[slot] = 'hawthorn_wand';
    }
    if(state.sys._equip_relic == null || state.sys._equip_relic === '') state.sys._equip_relic = 'hawthorn_wand';
    // 4) 초기 코덱스(기본 주문) 백필.
    for(const id of STARTER_SPELLS){
      if(!inv.magic.some(v => v != null && String(v) === id)){
        const slot = inv.magic.findIndex(v => v == null);
        if(slot >= 0) inv.magic[slot] = id;
      }
    }
  }
  function reset(){ state = defaultState(); clearScopes(); flushSave(); return state; }

  // ── 스탯 및 장착 보정 ──
  // 스토리 스크립트가 쓰는 옛 교복 코드('uniform')는 슬리데린 교복 아이템 id 로 본다.
  function normalizeEquipId(tab, id){
    if(tab === 'cloth' && (id === 'uniform' || id === 0 || id === '0')) return 'slytherin_uniform';
    return id;
  }
  function equipModifiers(){
    const mods = {};
    const slots = [normalizeEquipId('cloth', state.sys._cloth), state.sys._equip_magic, state.sys._equip_relic];
    for(const id of slots){
      const it = itemById(id);
      if(it && it.modifiers){
        for(const [rawK, v] of Object.entries(it.modifiers)){
          const k = normSysKey(rawK);
          mods[k] = (mods[k] || 0) + (Number(v) || 0);
        }
      }
    }
    return mods;
  }
  function finalStat(key){
    const k = normSysKey(key);
    if(!(k in STAT_RANGE)) return state.sys[k];
    const mods = equipModifiers();
    return clampStat(k, Number(state.sys[k]||0) + Number(mods[k]||0));
  }
  function finalHexArray(){ return HEX_STATS.map(finalStat); }

  function hasSystemVar(key){
    const k = normSysKey(key);
    return Object.prototype.hasOwnProperty.call(state.sys, k);
  }
  function getSystemVar(key, useBase){
    const k = normSysKey(key);
    if(!useBase && (k in STAT_RANGE)) return finalStat(k);
    return Object.prototype.hasOwnProperty.call(state.sys, k) ? state.sys[k] : null;
  }

  function setSystemVar(key, val){
    const k = normSysKey(key);
    if(k in STAT_RANGE){
      state.sys[k] = clampStat(k, val);
    } else if(k === '_coin'){
      state.sys._coin = Math.max(0, Math.round(Number(val) || 0));
    } else if(k === '_year'){
      syncYearMonth(Number(val), state.sys._month);
    } else if(k === '_month'){
      syncYearMonth(state.sys._year, Number(val));
    } else if(k === '_day'){
      syncDayOnly(val);
    } else if(k === '_date'){
      syncFromDateStr(val);
    } else {
      state.sys[k] = val;
    }
    save();
    return state.sys[k];
  }

  // ── 전역 변수(set_var) 읽기 / 쓰기 ──
  const INDEX_LHS_RE = /^([A-Za-z_]\w*)\[(.+)\]$/;

  function hasVar(name){
    for(let i = localStack.length - 1; i >= 0; i--){
      if(Object.prototype.hasOwnProperty.call(localStack[i], name)) return true;
    }
    return Object.prototype.hasOwnProperty.call(state.vars, name);
  }
  function getVar(name){
    for(let i = localStack.length - 1; i >= 0; i--){
      if(Object.prototype.hasOwnProperty.call(localStack[i], name)) return localStack[i][name];
    }
    return Object.prototype.hasOwnProperty.call(state.vars, name) ? state.vars[name] : null;
  }

  function setVar(target, val){
    const lhs = String(target).trim();
    const m = INDEX_LHS_RE.exec(lhs);
    if(m){
      const arrName = m[1];
      const idx = Number(evalExpr(m[2]));
      if(!Array.isArray(state.vars[arrName])) state.vars[arrName] = [];
      if(Number.isInteger(idx) && idx >= 0) state.vars[arrName][idx] = val;
      save();
      return val;
    }
    state.vars[lhs] = val;
    save();
    return val;
  }

  function resolveWith(useBaseStat){
    return function(name){
      for(let i=localStack.length-1;i>=0;i--){
        if(Object.prototype.hasOwnProperty.call(localStack[i], name)) return localStack[i][name];
      }
      if(name.startsWith('_') || SYS_ALIAS[name]){
        if(hasSystemVar(name)) return getSystemVar(name, useBaseStat);
      }
      if(Object.prototype.hasOwnProperty.call(state.vars, name)) return state.vars[name];
      return null;
    };
  }
  const resolve = resolveWith(false);
  const resolveBase = resolveWith(true);

  function testCond(src){ return E.test(src, resolve); }
  function evalExpr(src){ return E.eval(src, resolve); }
  function evalSysExpr(src){ return E.eval(src, resolveBase); }

  // 문자열 인자에 변수명이 들어왔을 때 값으로 치환해주는 헬퍼
  function resolveStringOrVar(raw){
    if(raw == null) return undefined;
    const s = String(raw);
    if((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))){
      return s.slice(1, -1);
    }
    if(/^[A-Za-z_]\w*$/.test(s)){
      if(s.startsWith('_') && hasSystemVar(s)){
        const sv = getSystemVar(s, false);
        return sv == null ? '' : String(sv);
      }
      if(hasVar(s)){
        const vv = getVar(s);
        return vv == null ? '' : String(vv);
      }
    }
    return s;
  }

  // 소모품(포션) 판별 — items.json 스키마 기준.
  //  변신약 6종은 `potion` 필드, 회복약 4종은 `karinaModeInv: 'use_*'` 모드.
  //  약방 상점(sys_shop_enter_potion)이 파는 10종과 정확히 일치한다 — 중복 구매를 허용할 대상.
  function isConsumableItem(itemId){
    const it = (itemId && typeof itemId === 'object') ? itemId : itemById(itemId);
    if(!it) return false;
    return !!it.potion || /^use_/.test(String(it.karinaModeInv || ''));
  }

  // ── 인벤토리 & 장착 ──
  function invTab(tab){ return state.inventory[tab] || []; }
  function firstEmptySlot(tab){ return invTab(tab).findIndex(v=>v===null); }

  function addItem(itemId, explicitTab){
    if(itemId == null || itemId === '') return -1;
    const it = itemById(itemId);
    const tab = explicitTab || (it && it.tab) || 'relic';
    if(!state.inventory[tab]) return -1;
    const slot = firstEmptySlot(tab);
    if(slot < 0) return -1;
    state.inventory[tab][slot] = itemId;
    flushSave();
    return slot;
  }

  function removeItem(itemId){
    if(itemId == null || itemId === '') return false;
    if(state.sys._cloth === itemId) state.sys._cloth = null;
    if(state.sys._equip_magic === itemId) state.sys._equip_magic = null;
    if(state.sys._equip_relic === itemId) state.sys._equip_relic = null;
    for(const tab of INV_TABS){
      const arr = state.inventory[tab];
      const idx = arr.findIndex(v => v === itemId || (v!=null && String(v)===String(itemId)));
      if(idx >= 0){
        arr[idx] = null;
        flushSave();
        return true;
      }
    }
    return false;
  }

  function equipSlotForTab(tab){
    if(tab === 'cloth') return '_cloth';
    if(tab === 'magic') return '_equip_magic';
    if(tab === 'relic') return '_equip_relic';
    return null;
  }
  function equippedInTab(tab){
    const sk = equipSlotForTab(tab);
    return sk ? normalizeEquipId(tab, state.sys[sk]) : null;
  }
  function toggleEquip(tab, itemId){
    const sk = equipSlotForTab(tab);
    if(!sk || itemId == null) return false;
    state.sys[sk] = (state.sys[sk] === itemId) ? null : itemId;
    flushSave();
    return true;
  }

  // ── 단일 공용 상점 ──
  function resetShopItems(){
    state.shopItems = [];
    save();
  }
  function addShopItem(itemId, opts){
    if(itemId == null || itemId === '') return;
    opts = opts || {};
    const it = itemById(itemId);
    const price = opts.price != null ? Number(opts.price) : (it && it.price != null ? Number(it.price) : 100);
    const qty = opts.qty != null ? Number(opts.qty) : null;
    state.shopItems.push({ itemId, price, qty });
    save();
  }

  /* ── 좌상단 상시 넛지: 지금 달 기준 가장 가까운 연간 행사 ──
   *  config.events + 5·7학년 5월 국가시험 + 6월 카리나 생일.
   *  반환: { monthsAway, ev: { label, month, day } } | null */
  function upcomingSeasonal(maxMonths){
    const s = state.sys || {};
    const curM = Number(s._month) || 1;
    const curD = Number(s._day) || 1;
    const grade = Number(s._grade) || 1;
    const lim = (maxMonths == null) ? 6 : Number(maxMonths);
    const evs = [];
    const cfg = (masters.config && Array.isArray(masters.config.events)) ? masters.config.events : [];
    cfg.forEach(e => { if(e && e.month) evs.push({ label: String(e.label || ''), month: Number(e.month), day: Number(e.day) || 1 }); });
    if(grade === 5 || grade === 7) evs.push({ label: grade === 5 ? 'O.W.L. 국가시험' : 'N.E.W.T. 국가시험', month: 5, day: 15 });
    evs.push({ label: '카리나 생일', month: 6, day: 1 });
    let best = null;
    evs.forEach(e => {
      const diff = (e.month - curM + 12) % 12;
      if(diff === 0 && e.day < curD) return;   /* 이번 달에 이미 지난 행사는 제외 */
      if(diff > lim) return;
      if(!best || diff < best.monthsAway || (diff === best.monthsAway && e.day < best.ev.day)){
        best = { monthsAway: diff, ev: { label: e.label, month: e.month, day: e.day } };
      }
    });
    return best;
  }

  function hasFired(id){ return state.firedTriggers.includes(id); }
  function markFired(id){ if(id && !hasFired(id)){ state.firedTriggers.push(id); save(); } }

  global.GAME_DATA = {
    HEX_STATS, AUX_STATS, ALL_STATS, STAT_RANGE, INV_TABS, INV_SIZE, MAGIC_INV_SIZE,
    masters, clampStat, normSysKey,
    get state(){ return state; },
    get sys(){ return state.sys; },
    get coin(){ return state.sys._coin; },
    get date(){ return state.sys._date; },
    get yearNo(){ return state.sys._grade; },
    get age(){ return state.sys._age; },
    get shopItems(){ return state.shopItems; },

    loadMasters, save, load, reset, flushSave,
    getMeta, recordEnding, hasClearedEnding, hasProgressSave, startNgPlus, ngPlusCarrySummary, endingTitle,
    trigger, triggerDef, triggerSource, applyDraft, background, itemById,
    upcomingSeasonal,
    equipModifiers, finalStat, finalHexArray,
    hasSystemVar, getSystemVar, setSystemVar,
    hasVar, getVar, setVar, resolveStringOrVar,
    nextDateStr, hasFired, markFired,

    pushScope, popScope, clearScopes,
    resolve, testCond, evalExpr, evalSysExpr,

    invTab, firstEmptySlot, addItem, removeItem, isConsumableItem,
    equipSlotForTab, equippedInTab, toggleEquip,
    resetShopItems, addShopItem,
  };


  // ════════════════════════════════════════════════════════════════════
  //  메타 세이브 — 게임 세이브(SAVE_KEY)와 별도 키로 보존되는 기록
  //   · endings: 클리어한 엔딩 ID 도감   · loop_count: 회차 수 (2회차 인계에서 +1)
  //   · '새로하기'(reset)로도 지워지지 않는다.
  // ════════════════════════════════════════════════════════════════════
  const META_KEY = 'karina.meta.v1';
  const BOSS_RELIC_IDS = ['relic_echo_hourglass','relic_veil_compass','relic_rift_mirror','relic_returning_vow'];
  const BOSS_RELIC_FLAG = {
    relic_echo_hourglass: 'boss_relic_south', relic_veil_compass: 'boss_relic_east',
    relic_rift_mirror: 'boss_relic_north',   relic_returning_vow: 'boss_relic_west',
  };
  let meta = { loop_count: 0, endings: {} };
  function loadMeta(){
    try {
      const m = JSON.parse(localStorage.getItem(META_KEY));
      if(m && typeof m === 'object'){
        meta = { loop_count: Math.max(0, Math.round(Number(m.loop_count) || 0)),
                 endings: (m.endings && typeof m.endings === 'object' && !Array.isArray(m.endings)) ? m.endings : {} };
      }
    } catch(_){}
    return meta;
  }
  function saveMeta(){ try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch(_){} }
  function getMeta(){ return meta; }
  function endingTitle(key){
    const c = masters.config && masters.config.endingTitles;
    return (c && c[key]) || String(key);
  }
  function recordEnding(keys){
    if(!Array.isArray(keys)) keys = [keys];
    for(const k of keys){
      if(!k) continue;
      const cur = meta.endings[k];
      if(cur){ cur.n = (Number(cur.n) || 1) + 1; }
      else { meta.endings[k] = { n: 1, title: endingTitle(k) }; }
    }
    saveMeta();
    return Object.keys(meta.endings);
  }
  function hasClearedEnding(){ return Object.keys(meta.endings || {}).length > 0; }
  // 이어하기 가능 여부: 진행 중(opening_done)이고 아직 클리어하지 않은 세이브
  function hasProgressSave(){
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
      if(!validate(raw)) return false;
      const v = raw.vars || {};
      const cleared = Number(v.game_cleared) === 1 || Number(v.hidden_ending_cleared) === 1;
      if(cleared) return false;
      return (Number(v.opening_done) === 1)
        || (Array.isArray(raw.firedTriggers) && raw.firedTriggers.indexOf('opening') >= 0);
    } catch(_){ return false; }
  }
  function ngPlusCarrySummary(){
    const inv = state.inventory || {};
    const have = BOSS_RELIC_IDS.filter(id => INV_TABS.some(t => (inv[t] || []).some(v => v != null && String(v) === id))).length;
    const spells = (inv.magic || []).filter(v => v != null).length;
    return `인계 자산: 보스 유물 ${have}/4종 · 습득 주문 ${spells}종`;
  }
  // 2회차 인계: 새 1학년(1991.09.01) 상태로 되돌리되 보스 유물 4종(소지분)과 습득한 마법 도감은 유지한다.
  function startNgPlus(){
    const old = state;
    const oldInv = (old && old.inventory) || {};
    const oldVars = (old && old.vars) || {};
    const ns = defaultState();
    // 1) 습득한 마법 도감(보유 주문 전체) 인계
    for(const id of (oldInv.magic || [])){
      if(id == null) continue;
      if(ns.inventory.magic.some(v => v != null && String(v) === String(id))) continue;
      const slot = ns.inventory.magic.findIndex(v => v == null);
      if(slot >= 0) ns.inventory.magic[slot] = id;
    }
    // 2) 보스 유물 4종 인계 (아이템 + 플래그)
    for(const rid of BOSS_RELIC_IDS){
      const owned = INV_TABS.some(t => (oldInv[t] || []).some(v => v != null && String(v) === rid));
      const flag = BOSS_RELIC_FLAG[rid];
      const flagged = Number(oldVars[flag]) === 1;
      if(!owned && !flagged) continue;
      if(!ns.inventory.relic.some(v => v != null && String(v) === rid)){
        const slot = ns.inventory.relic.findIndex(v => v == null);
        if(slot >= 0) ns.inventory.relic[slot] = rid;
      }
      ns.vars[flag] = 1;
      ns.vars.any_boss_cleared_once = 1;
    }
    meta.loop_count = (Number(meta.loop_count) || 0) + 1;
    saveMeta();
    ns.vars.opening_done = 1;
    ns.vars.loop_count = meta.loop_count;
    ns.vars.tutorial_done = 1;
    state = ns;
    clearScopes();
    flushSave();
    return meta.loop_count;
  }

  // 페이지 이탈·백그라운드 전환 시 디바운스 대기분을 즉시 기록
  try {
    global.addEventListener('pagehide', flushSave);
    global.addEventListener('beforeunload', flushSave);
    if(global.document) global.document.addEventListener('visibilitychange', () => { if(global.document.hidden) flushSave(); });
  } catch(_){}

  loadMeta();
  load();
})(window);
