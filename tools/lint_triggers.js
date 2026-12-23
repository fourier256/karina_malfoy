#!/usr/bin/env node
'use strict';
/* lint_triggers.js — 트리거 정적 검증기 (Node CLI + 브라우저 공용 코어)
 *
 * 사용법:
 *   node tools/lint_triggers.js            요약 리포트 출력 (치명 오류가 있으면 exit code 1)
 *   node tools/lint_triggers.js --json     JSON 리포트를 stdout 으로 출력
 *   node tools/lint_triggers.js --list     고아/경고 목록까지 모두 출력
 *   node tools/lint_triggers.js --root <저장소 루트>   (기본: 이 파일의 상위 폴더)
 *
 * 검사 항목:
 *   1) 중복 trigger.id                       [오류]
 *   2) 깨진 참조 (run/run_if/run_foreach/add_*_button/btn_trig, 중첩 choice.then·if 포함) [오류]
 *   3) add_dialog_button 뒤 wait_for_dialog_choice 누락 (버튼 추가 전용 서브트리거 예외 분리) [오류]
 *   4) 에셋 참조 검증 (set_background/mug/add_item 키 존재) [오류]
 *      · set_slide 키가 slideshows.json 에 없으면 [경고] — 전용 일러스트가 제거된 키는
 *        interpreter 가 라이브 연출로 폴백하도록 설계되어 있다 (open_modal_slide 가 모달을 건너뜀)
 *   5) 고아 트리거 (외부 호출 0건, 시스템 진입점 화이트리스트 분리) [경고]
 *   6) 변수 비대칭/오타 (fired_* 읽기만/쓰기만, 일반 변수 읽기만/쓰기만) [경고]
 *
 * 브라우저에서는 window.TriggerLinter.analyze(docs) 로 같은 코어를 쓸 수 있다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('fs'), require('path'));
  } else {
    root.TriggerLinter = factory(null, null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (fs, path) {
  const ROOT_ENTRIES = ['opening', 'set_idle'];   // fsm.js 가 부팅 시 직접 부르는 진입점
  const CHOICE_EXEMPT_IDS = ['yule_partner_add_harry', 'yule_partner_add_noble', 'adv_west_altar_add_smart']; // interpreter.js AUTO_CHOICE_EXEMPT
  const EXPR_FIELDS = ['condition', 'cond', 'when', 'list'];
  const VARREF_FIELDS = ['text', 'contents', 'lines', 'name', 'mug', 'title', 'msg', 'background', 'key', 'slide', 'item', 'item_id', 'id', 'tab', 'color', 'region', 'fired', 'image', 'sound'];
  const REF_FIELDS = ['trigger_id', 'trigger_id_true', 'trigger_id_false', 'fallback'];
  const IGNORE_IDENT = { true: 1, false: 1, null: 1 };

  function isArr(v) { return Array.isArray(v); }
  function str(v) { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }
  function quotedLiteral(v) {
    if (typeof v !== 'string') return null;
    const s = v.trim();
    if (s.length >= 2 && ((s[0] === "'" && s[s.length - 1] === "'") || (s[0] === '"' && s[s.length - 1] === '"'))) {
      return s.slice(1, -1);
    }
    return null;
  }
  function stripQuoted(s) {
    return String(s).replace(/'[^']*'|"[^"]*"/g, "''");
  }
  function identifiers(s) {
    const out = [];
    const re = /[A-Za-z_]\w*/g;
    let m;
    while ((m = re.exec(s))) { if (!IGNORE_IDENT[m[0]]) out.push(m[0]); }
    return out;
  }
  function isIdent(s) { return /^[A-Za-z_]\w*$/.test(s); }

  function itemList(itemsDoc) {
    if (!itemsDoc) return [];
    if (isArr(itemsDoc)) return itemsDoc;
    if (isArr(itemsDoc.items)) return itemsDoc.items;
    return [];
  }
  function itemMap(itemsDoc) {
    const out = {};
    itemList(itemsDoc).forEach(it => { if (it && it.id != null) out[String(it.id)] = it; });
    return out;
  }
  function bgMap(bgDoc) {
    const out = {};
    if (!bgDoc) return out;
    const src = (bgDoc.map && typeof bgDoc.map === 'object') ? bgDoc.map : bgDoc;
    for (const k of Object.keys(src)) { if (typeof src[k] === 'string') out[k] = src[k]; }
    out.black = null; out.white = null;
    return out;
  }
  function slideMap(slDoc) {
    const out = {};
    if (!slDoc) return out;
    const src = (slDoc.map && typeof slDoc.map === 'object') ? slDoc.map : slDoc;
    for (const k of Object.keys(src)) {
      const v = src[k];
      if (typeof v === 'string') out[k] = v;
      else if (v && typeof v === 'object') out[k] = v.file || '';
    }
    return out;
  }
  function mugMap(cfg) {
    const out = {};
    const m = cfg && cfg.mugSheets && cfg.mugSheets.map;
    if (m && typeof m === 'object') for (const k of Object.keys(m)) out[k] = m[k]; // null 값도 유효(초상화 생략)
    return out;
  }

  /* 액션 트리의 모든 오브젝트를 순회 (중첩 then/else/options/switch cases·default 포함) */
  function walkActions(actions, fn, parent) {
    if (!isArr(actions)) return;
    for (let i = 0; i < actions.length; i++) {
      const a = actions[i];
      if (!a || typeof a !== 'object') continue;
      fn(a, parent, i);
      if (isArr(a.then)) walkActions(a.then, fn, a);
      if (isArr(a.else)) walkActions(a.else, fn, a);
      if (isArr(a.options)) {
        for (const op of a.options) {
          if (op && isArr(op.then)) walkActions(op.then, fn, op);
        }
      }
      if (a.cases && typeof a.cases === 'object' && !isArr(a.cases)) {
        for (const k of Object.keys(a.cases)) {
          if (isArr(a.cases[k])) walkActions(a.cases[k], fn, a);
        }
      }
      if (isArr(a.default)) walkActions(a.default, fn, a);
    }
  }

  function analyze(docs) {
    docs = docs || {};
    const scriptFiles = docs.scriptFiles || [];
    const itemsDoc = docs.items || null;
    const slDoc = docs.slideshows || null;
    const bgDoc = docs.backgrounds || null;
    const cfg = docs.config || null;
    const jsText = docs.jsText || '';
    const configText = cfg ? JSON.stringify(cfg) : '';

    const items = itemMap(itemsDoc);
    const slides = slideMap(slDoc);
    const backgrounds = bgMap(bgDoc);
    const mugs = mugMap(cfg);
    // JS 가 쓰는 변수명(런타임 동적 값: _shop_selected_item, adv_relic_id 등) 미리 수집
    const jsVarNames = new Set();
    if (jsText) {
      const re = /(?:getVar|setVar|hasVar|getSystemVar|setSystemVar)\(\s*['"]([A-Za-z_]\w*)['"]/g;
      let m;
      while ((m = re.exec(jsText))) jsVarNames.add(m[1]);
    }
    ['term_t0_int','term_t0_sta','term_t0_mag','term_t0_cha','term_t0_chm','term_t0_mor','term_t0_stress','term_t0_fatigue','term_t0_affection','term_t0_madness','term_t0_coin'].forEach(v => jsVarNames.add(v));
    ['_fast','_skip_on','_mood','_temp_cloth','btn_trig','btn_idx','btn_text','sys_btn_x','sys_btn_y','idx_pushed_btn','idx_selected'].forEach(v => jsVarNames.add(v));

    // ── 1) 트리거 수집 + 중복 검출 ────────────────────────────────────
    const triggers = {};          // id -> { id, file, index, def, actions }
    const duplicates = [];
    let totalTriggerBytes = 0;
    for (const sf of scriptFiles) {
      const file = sf.file || '?';
      const arr = isArr(sf.triggers) ? sf.triggers : [];
      totalTriggerBytes += sf.bytes != null ? sf.bytes : JSON.stringify(arr).length;
      for (let i = 0; i < arr.length; i++) {
        const trig = arr[i];
        if (!trig || !trig.id) continue;
        if (Object.prototype.hasOwnProperty.call(triggers, trig.id)) {
          duplicates.push({ id: trig.id, files: [triggers[trig.id].file, file] });
          continue; // 먼저 정의된 것을 유지
        }
        triggers[trig.id] = { id: trig.id, file: file, index: i, def: trig, actions: isArr(trig.action) ? trig.action : [] };
      }
    }
    const triggerIds = Object.keys(triggers);
    const triggerIdSet = {};
    triggerIds.forEach(id => { triggerIdSet[id] = 1; });

    // ── 2) 변수 쓰기·리터럴 수집 ──────────────────────────────────────
    const varLits = {};        // var -> Set(literal | '@varName')
    const writes = {};         // var -> Set(triggerId)
    const reads = {};          // var -> Set(triggerId)
    function addWrite(k, tid) { if (!k) return; (writes[k] = writes[k] || new Set()).add(tid); }
    function addRead(k, tid) { if (!k) return; (reads[k] = reads[k] || new Set()).add(tid); }
    function addLit(k, lit) {
      if (!k || lit == null) return;
      (varLits[k] = varLits[k] || new Set()).add(lit);
    }

    for (const id of triggerIds) {
      const T = triggers[id];
      walkActions(T.actions, (a) => {
        const cmd = a.cmd;
        if (cmd === 'set_var') {
          const k = a.var || a.name || a.key;
          if (k && isIdent(k)) {
            addWrite(k, id);
            const v = a.val !== undefined ? a.val : (a.value !== undefined ? a.value : a.b);
            if (typeof v === 'string') {
              const q = quotedLiteral(v);
              if (q != null) addLit(k, q);
              else if (isIdent(v.trim())) addLit(k, '@' + v.trim());
            }
          }
        } else if (cmd === 'set_system_var') {
          const k = a.var || a.name || a.key;
          if (k) addWrite(k, id);
        } else if (cmd === 'grant_reward' && a.stats && typeof a.stats === 'object') {
          Object.keys(a.stats).forEach(k => addWrite(k, id));
        } else if (cmd === 'eval_chance') {
          const k = a.var || a.name;
          if (k && isIdent(k)) addWrite(k, id);
        } else if (cmd === 'run_foreach') {
          const k = a.var;
          if (k && isIdent(k)) addWrite(k, id);
        } else if (cmd === 'scene_end') {
          // scene_end 는 기본으로 fired_<트리거 id> 를 쓰고, fired 옵션으로 다른 플래그를 지정할 수 있다
          if (a.mark !== false) addWrite('fired_' + id, id);
          if (typeof a.fired === 'string' && a.fired.trim()) {
            const fv = a.fired.trim();
            addWrite(fv.indexOf('fired_') === 0 ? fv : ('fired_' + fv), id);
          }
        }
      });
    }

    // var 간접 참조 펼치기 (@var)
    let changed = true;
    while (changed) {
      changed = false;
      for (const k of Object.keys(varLits)) {
        const set = varLits[k];
        const add = [];
        for (const v of set) {
          if (v[0] === '@') {
            const tgt = v.slice(1);
            const sub = varLits[tgt];
            if (sub) for (const w of sub) { if (!set.has(w)) add.push(w); }
          }
        }
        if (add.length) { add.forEach(w => set.add(w)); changed = true; }
      }
    }
    function litTargets(name) {
      const out = [];
      const set = varLits[name];
      if (set) for (const v of set) { if (v[0] !== '@') out.push(v); }
      return out;
    }
    function isDeclaredVar(name) {
      return Object.prototype.hasOwnProperty.call(writes, name) || Object.prototype.hasOwnProperty.call(varLits, name);
    }
    function isDynamicValue(name) {
      return isDeclaredVar(name) || (typeof name === 'string' && name.charAt(0) === '_') || jsVarNames.has(name);
    }

    // ── 2b) 읽기 수집 (쓰기·리터럴 수집이 끝난 뒤) ──────────────────
    for (const id of triggerIds) {
      const T = triggers[id];
      walkActions(T.actions, (a) => {
        const cmd = a.cmd;
        // 표현식 필드
        for (const f of EXPR_FIELDS) {
          if (typeof a[f] === 'string') identifiers(stripQuoted(a[f])).forEach(w => addRead(w, id));
        }
        if ((cmd === 'set_var' || cmd === 'set_system_var' || cmd === 'eval_chance') && typeof a.multiple === 'string') {
          identifiers(stripQuoted(a.multiple)).forEach(w => addRead(w, id));
        }
        if (cmd === 'switch' && typeof (a.var || a.name) === 'string') {
          addRead(String(a.var || a.name), id);
        }
        if (cmd === 'set_var') {
          const v = a.val !== undefined ? a.val : (a.value !== undefined ? a.value : a.b);
          if (typeof v === 'string' && quotedLiteral(v) == null) {
            identifiers(stripQuoted(v)).forEach(w => addRead(w, id));
          }
        } else if (cmd === 'set_system_var') {
          for (const f of ['val', 'value', 'b']) {
            if (typeof a[f] === 'string') identifiers(stripQuoted(a[f])).forEach(w => addRead(w, id));
          }
        }
        // 값이 변수명일 수 있는 문자열 필드 (실제로 알려진 변수명일 때만 읽기로 인정)
        for (const f of VARREF_FIELDS) {
          const v = a[f];
          if (typeof v === 'string' && isIdent(v) && isDynamicValue(v) && triggerIdSet[v] !== 1 && !mugs[v] && !backgrounds[v] && !slides[v] && !items[v]) {
            addRead(v, id);
          }
        }
        if (isArr(a.options)) {
          for (const op of a.options) {
            if (op && typeof op.when === 'string') identifiers(stripQuoted(op.when)).forEach(w => addRead(w, id));
            if (op && typeof op.cond === 'string') identifiers(stripQuoted(op.cond)).forEach(w => addRead(w, id));
          }
        }
      });
    }

    // 루트 once:true 트리거는 엔진이 fired_<id> 를 읽어 1회성을 판정한다
    for (const id of triggerIds) {
      const def = triggers[id].def;
      if (def && def.once) addRead('fired_' + id, id);
    }

    // ── 3) 참조 그래프 + 깨진 링크 ────────────────────────────────────
    const refs = {};             // target -> Set(source)
    const brokenLinks = [];
    const dynamicRefs = [];
    function addRef(target, from) { (refs[target] = refs[target] || new Set()).add(from); }
    function resolveRef(val, from, cmd, field) {
      if (val == null) return;
      const s = str(val).trim();
      if (!s) return;
      if (triggerIdSet[s] === 1) { addRef(s, from); return; }
      if (isDeclaredVar(s)) {
        const tg = litTargets(s);
        let resolved = 0;
        for (const t of tg) {
          if (triggerIdSet[t] === 1) { addRef(t, from); resolved++; }
        }
        dynamicRefs.push({ from, cmd, field, variable: s, resolved });
        return;
      }
      if (isIdent(s)) {
        // 변수로도 선언되지 않은 식별자 → 깨진 참조
        brokenLinks.push({ from, cmd: cmd || '', field, target: s });
        return;
      }
      brokenLinks.push({ from, cmd: cmd || '', field, target: s });
    }
    for (const id of triggerIds) {
      const T = triggers[id];
      walkActions(T.actions, (a) => {
        for (const f of REF_FIELDS) {
          if (a[f] !== undefined && a[f] !== null && a[f] !== '') resolveRef(a[f], id, a.cmd, f);
        }
        if (isArr(a.options)) {
          for (const op of a.options) {
            if (op && op.trigger_id !== undefined && op.trigger_id !== null && op.trigger_id !== '') {
              resolveRef(op.trigger_id, id, 'choice.option', 'trigger_id');
            }
          }
        }
      });
      // btn_trig 패턴: set_var btn_trig '...' → add_sys_button/add_text_button 트리거
      const btnTrig = [];
      walkActions(T.actions, (a) => {
        if (a.cmd === 'set_var' && (a.var === 'btn_trig' || a.var === 'pending_trig')) {
          const q = quotedLiteral(a.val);
          if (q != null) btnTrig.push(q);
          else if (isIdent(str(a.val))) resolveRef(a.val, id, 'set_var', 'val');
        }
      });
      btnTrig.forEach(t => resolveRef(t, id, 'set_var(btn_trig)', 'btn_trig'));
    }

    // 새 고수준 명령이 런타임에 부르는 폴백 트리거(암시적 참조)
    for (const id of triggerIds) {
      walkActions(triggers[id].actions, (a) => {
        if (a.cmd === 'resolve_item_info' && triggerIdSet['inv_info_fallback_by_tab'] === 1) addRef('inv_info_fallback_by_tab', id);
        if (a.cmd === 'item_comment') {
          if (triggerIdSet['sys_shop_line_buy'] === 1) addRef('sys_shop_line_buy', id);
          if (triggerIdSet['sys_shop_line_sell'] === 1) addRef('sys_shop_line_sell', id);
        }
      });
    }

    // ── 4) 에셋 참조 검증 ───────────────────────────────────────────
    const missingAssets = { slide: [], background: [], mug: [], item: [] };
    function checkAsset(kind, table, val, id, cmd, field) {
      if (val == null) return;
      const s = str(val).trim();
      if (!s) return;
      if (Object.prototype.hasOwnProperty.call(table, s)) return;
      if (isDynamicValue(s)) return; // 런타임 변수 (동적)
      if (triggerIdSet[s] === 1) return;
      missingAssets[kind].push({ id, cmd, field, key: s });
    }
    for (const id of triggerIds) {
      const T = triggers[id];
      walkActions(T.actions, (a) => {
        if (a.cmd === 'set_background') {
          if (a.background !== undefined) checkAsset('background', backgrounds, a.background, id, a.cmd, 'background');
          if (a.key !== undefined) checkAsset('background', backgrounds, a.key, id, a.cmd, 'key');
        } else if (a.cmd === 'set_slide') {
          if (a.slide !== undefined) checkAsset('slide', slides, a.slide, id, a.cmd, 'slide');
          if (a.key !== undefined) checkAsset('slide', slides, a.key, id, a.cmd, 'key');
        } else if (a.cmd === 'set_dialog' || a.cmd === 'say') {
          if (a.mug !== undefined) checkAsset('mug', mugs, a.mug, id, a.cmd, 'mug');
        } else if (a.cmd === 'add_item') {
          const v = a.item !== undefined ? a.item : (a.item_id !== undefined ? a.item_id : a.id);
          if (v !== undefined) checkAsset('item', items, v, id, a.cmd, 'item');
        } else if (a.cmd === 'scene_start' && a.slide !== undefined) {
          checkAsset('slide', slides, a.slide, id, a.cmd, 'slide');
        } else if (a.cmd === 'scene_start' && a.bg !== undefined) {
          checkAsset('background', backgrounds, a.bg, id, a.cmd, 'bg');
        } else if (a.cmd === 'grant_reward' && isArr(a.items)) {
          for (const it of a.items) {
            const v = (it && typeof it === 'object') ? (it.id !== undefined ? it.id : it.item) : it;
            if (v !== undefined) checkAsset('item', items, v, id, a.cmd, 'items');
          }
        }
      });
    }

    // ── 5) 선택지 대기 누락 ──────────────────────────────────────────
    const choiceMissingWait = [];
    const choiceExempt = [];
    for (const id of triggerIds) {
      const T = triggers[id];
      const flat = T.actions.filter(a => a && typeof a === 'object');
      const hasAdd = flat.some(a => a.cmd === 'add_dialog_button');
      if (!hasAdd) continue;
      const hasWait = flat.some(a => a.cmd === 'wait_for_dialog_choice' || a.cmd === 'wait_for_dialog_button');
      if (hasWait) {
        // wait 가 마지막 add_dialog_button 보다 앞에 있으면 실질 누락
        const lastAdd = flat.map(a => a.cmd).lastIndexOf('add_dialog_button');
        const waitIdx = flat.findIndex(a => a.cmd === 'wait_for_dialog_choice' || a.cmd === 'wait_for_dialog_button');
        if (lastAdd < 0 || waitIdx > lastAdd) continue;
        choiceMissingWait.push({ id, file: T.file, reason: 'wait_before_button' });
        continue;
      }
      const buttonOnly = flat.length > 0 && flat.every(a => a.cmd === 'add_dialog_button');
      if (CHOICE_EXEMPT_IDS.indexOf(id) >= 0 || buttonOnly) {
        choiceExempt.push({ id, file: T.file, reason: CHOICE_EXEMPT_IDS.indexOf(id) >= 0 ? 'engine_exempt' : 'button_adder_subtrigger' });
      } else {
        choiceMissingWait.push({ id, file: T.file, reason: 'no_wait_for_dialog_choice', buttons: flat.filter(a => a.cmd === 'add_dialog_button').length });
      }
    }

    // ── 5b) switch / 새 대기 명령 검증 ────────────────────────────────
    const invalidSwitches = [];
    const waitWithoutButton = [];
    function checkWaitAndSwitch(actions, tid) {
      if (!isArr(actions)) return;
      let sawDialogBtn = false, sawTextBtn = false;
      for (const a of actions) {
        if (!a || typeof a !== 'object') continue;
        if (a.cmd === 'add_dialog_button') sawDialogBtn = true;
        if (a.cmd === 'add_text_button') sawTextBtn = true;
        if (a.cmd === 'set_var' && a.var === 'btn_trig') sawTextBtn = true;
        if (a.cmd === 'wait_for_dialog_button' && !sawDialogBtn) {
          waitWithoutButton.push({ id: tid, file: triggers[tid].file, cmd: a.cmd });
        }
        if (a.cmd === 'wait_for_text_button' && !sawTextBtn) {
          waitWithoutButton.push({ id: tid, file: triggers[tid].file, cmd: a.cmd });
        }
        if (a.cmd === 'wait_for_dialog_button' || a.cmd === 'wait_for_text_button') {
          sawDialogBtn = false; sawTextBtn = false;
        }
        if (a.cmd === 'switch') {
          const v = a.var || a.name;
          if (!v || typeof v !== 'string') {
            invalidSwitches.push({ id: tid, file: triggers[tid].file, reason: 'missing_var' });
          }
          const cs = a.cases;
          if (!cs || typeof cs !== 'object' || isArr(cs)) {
            invalidSwitches.push({ id: tid, file: triggers[tid].file, reason: 'missing_cases' });
          } else {
            for (const k of Object.keys(cs)) {
              if (!/^-?\d+$/.test(k)) {
                invalidSwitches.push({ id: tid, file: triggers[tid].file, reason: 'non_numeric_case_key', key: k });
              } else if (v === 'idx_pushed_btn' && (Number(k) < -1 || Number(k) > 5)) {
                invalidSwitches.push({ id: tid, file: triggers[tid].file, reason: 'unreachable_button_index', key: k });
              } else if (v === 'idx_selected' && Number(k) < 0) {
                invalidSwitches.push({ id: tid, file: triggers[tid].file, reason: 'invalid_choice_index', key: k });
              }
              if (!isArr(cs[k])) {
                invalidSwitches.push({ id: tid, file: triggers[tid].file, reason: 'case_not_array', key: k });
              } else {
                checkWaitAndSwitch(cs[k], tid);
              }
            }
          }
          if (a.default !== undefined && !isArr(a.default)) {
            invalidSwitches.push({ id: tid, file: triggers[tid].file, reason: 'default_not_array' });
          } else if (isArr(a.default)) {
            checkWaitAndSwitch(a.default, tid);
          }
        }
        if (isArr(a.then)) checkWaitAndSwitch(a.then, tid);
        if (isArr(a.else)) checkWaitAndSwitch(a.else, tid);
        if (isArr(a.options)) {
          for (const op of a.options) {
            if (op && isArr(op.then)) checkWaitAndSwitch(op.then, tid);
          }
        }
      }
    }
    for (const id of triggerIds) checkWaitAndSwitch(triggers[id].actions, id);

    // ── 6) 외부 참조 (JS/config) + 고아 ──────────────────────────────
    function quotedIn(text, id) {
      if (!text) return false;
      return text.indexOf("'" + id + "'") >= 0 || text.indexOf('"' + id + '"') >= 0;
    }
    const jsRefs = [];
    const configRefs = [];
    for (const id of triggerIds) {
      if (quotedIn(jsText, id)) jsRefs.push(id);
      else if (quotedIn(configText, id)) configRefs.push(id);
    }
    const jsRefSet = {}; jsRefs.forEach(x => jsRefSet[x] = 1);
    const cfgRefSet = {}; configRefs.forEach(x => cfgRefSet[x] = 1);
    const rootSet = {}; ROOT_ENTRIES.forEach(x => rootSet[x] = 1);
    const orphans = [];
    for (const id of triggerIds) {
      const incoming = refs[id] ? refs[id].size : 0;
      if (incoming > 0) continue;
      if (rootSet[id] || jsRefSet[id] || cfgRefSet[id]) continue;
      const T = triggers[id];
      orphans.push({ id, file: T.file, actions: T.actions.length, bytes: JSON.stringify(T.def).length });
    }

    // ── 7) 변수 비대칭 ───────────────────────────────────────────────
    // (jsVarNames 는 에셋 검증 단계에서 이미 수집했다)
    const nonSys = k => !k.startsWith('_');
    const allRead = Object.keys(reads);
    const allWrite = Object.keys(writes);
    const readSet = new Set(allRead), writeSet = new Set(allWrite);
    const firedReadOnly = allRead.filter(k => k.startsWith('fired_') && !writeSet.has(k)).sort()
      .map(k => ({ name: k, triggers: Array.from(reads[k]).sort() }));
    const firedWriteOnly = allWrite.filter(k => k.startsWith('fired_') && !readSet.has(k)).sort()
      .map(k => ({ name: k, triggers: Array.from(writes[k]).sort() }));
    const readOnly = allRead.filter(k => nonSys(k) && !k.startsWith('fired_') && !writeSet.has(k) && !jsVarNames.has(k) && triggerIdSet[k] !== 1).sort()
      .map(k => ({ name: k, triggers: Array.from(reads[k]).sort() }));
    const writeOnly = allWrite.filter(k => nonSys(k) && !k.startsWith('fired_') && !readSet.has(k) && !jsVarNames.has(k) && k !== 'btn_trig' && k !== 'btn_idx' && k !== 'btn_text').sort()
      .map(k => ({ name: k, triggers: Array.from(writes[k]).sort() }));

    const errorsCount = duplicates.length + brokenLinks.length + choiceMissingWait.length +
      invalidSwitches.length + waitWithoutButton.length +
      missingAssets.background.length + missingAssets.mug.length + missingAssets.item.length;
    const missingSlides = missingAssets.slide.slice();
    missingAssets.slide = [];
    const warningsCount = missingSlides.length + orphans.length + firedReadOnly.length + firedWriteOnly.length + readOnly.length + writeOnly.length;

    return {
      ok: errorsCount === 0,
      summary: {
        files: scriptFiles.length,
        triggers: triggerIds.length,
        bytes: totalTriggerBytes,
        errors: errorsCount,
        warnings: warningsCount,
        orphans: orphans.length,
        missingSlides: missingSlides.length,
        orphanWhitelist: { rootEntries: ROOT_ENTRIES.filter(x => triggerIdSet[x] === 1), jsRefs: jsRefs.length, configRefs: configRefs.length },
        dynamicRefs: dynamicRefs.length,
      },
      errors: {
        duplicateIds: duplicates,
        brokenLinks,
        choiceMissingWait,
        invalidSwitches,
        waitWithoutButton,
        missingAssets,
      },
      warnings: {
        missingSlides: { count: missingSlides.length, list: missingSlides, note: 'slideshows.json 에 없는 set_slide 키 — 전용 일러스트 없음(라이브 연출 폴백)' },
        orphans: { count: orphans.length, list: orphans, whitelist: { rootEntries: ROOT_ENTRIES.filter(x => triggerIdSet[x] === 1), jsRefs, configRefs } },
        vars: { firedReadOnly, firedWriteOnly, readOnly, writeOnly },
        dynamicRefs,
        choiceExempt,
      },
      // 편의 인덱스 (에디터 등에서 사용)
      index: { triggerIds, triggers: triggerIds.map(id => ({ id, file: triggers[id].file, actions: triggers[id].actions.length })) },
    };
  }

  // ── Node 파일 로딩 ───────────────────────────────────────────────
  function loadFromFs(repoRoot) {
    const jsonDir = path.join(repoRoot, 'assets', 'json');
    const scriptFiles = [];
    const jsonErrors = [];
    let names = [];
    try { names = fs.readdirSync(jsonDir).filter(f => /^script_.*\.json$/.test(f)).sort(); } catch (e) { jsonErrors.push({ file: jsonDir, error: String(e.message || e) }); }
    for (const f of names) {
      try {
        const text = fs.readFileSync(path.join(jsonDir, f), 'utf8');
        const data = JSON.parse(text);
        scriptFiles.push({ file: f, triggers: isArr(data) ? data : [], bytes: Buffer.byteLength(text, 'utf8') });
      } catch (e) {
        jsonErrors.push({ file: f, error: String(e.message || e) });
        scriptFiles.push({ file: f, triggers: [], bytes: 0 });
      }
    }
    function readJson(file) {
      try { return JSON.parse(fs.readFileSync(path.join(jsonDir, file), 'utf8')); }
      catch (e) { jsonErrors.push({ file, error: String(e.message || e) }); return null; }
    }
    const docs = {
      scriptFiles,
      items: readJson('items.json'),
      slideshows: readJson('slideshows.json'),
      backgrounds: readJson('backgrounds.json'),
      config: readJson('config.json'),
      jsText: '',
      jsonErrors,
    };
    // JS 소스(동적 진입점·JS 변수 감지용)
    const jsParts = [];
    try {
      for (const f of ['malfoy.html']) {
        const p = path.join(repoRoot, f);
        if (fs.existsSync(p)) jsParts.push(fs.readFileSync(p, 'utf8'));
      }
      function walkJs(dir) {
        if (!fs.existsSync(dir)) return;
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, ent.name);
          if (ent.isDirectory()) { if (ent.name !== 'combat' && ent.name !== 'vendor') walkJs(p); }
          else if (/\.js$/.test(ent.name) && !/phaser/i.test(ent.name)) jsParts.push(fs.readFileSync(p, 'utf8'));
        }
      }
      walkJs(path.join(repoRoot, 'js'));
    } catch (e) { /* ignore */ }
    docs.jsText = jsParts.join('\n');
    const report = analyze(docs);
    report.errors.json = jsonErrors;
    if (jsonErrors.length) { report.ok = false; report.summary.errors += jsonErrors.length; }
    return report;
  }

  return { analyze, loadFromFs, ROOT_ENTRIES, CHOICE_EXEMPT_IDS };
});

// ── CLI ──────────────────────────────────────────────────────────────
if (typeof require !== 'undefined' && require.main === module) {
  const path = require('path');
  const lint = module.exports;
  const args = process.argv.slice(2);
  let jsonMode = false, listMode = false, rootDir = null, quiet = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--json') jsonMode = true;
    else if (a === '--list') listMode = true;
    else if (a === '--quiet' || a === '-q') quiet = true;
    else if (a === '--root' && args[i + 1]) { rootDir = args[++i]; }
    else if (a === '--help' || a === '-h') {
      console.log('사용법: node tools/lint_triggers.js [--json] [--list] [--quiet] [--root <저장소 루트>]');
      process.exit(0);
    }
  }
  const repoRoot = rootDir ? path.resolve(rootDir) : path.resolve(__dirname, '..');
  const report = lint.loadFromFs(repoRoot);
  if (jsonMode) {
    console.log(JSON.stringify(report, null, 2));
  } else if (!quiet) {
    const s = report.summary;
    const e = report.errors;
    const w = report.warnings;
    const kb = (s.bytes / 1024).toFixed(1);
    console.log('=== 트리거 정적 검증 (tools/lint_triggers.js) ===');
    console.log(`파일 ${s.files}개 · 트리거 ${s.triggers}개 · ${kb} KB`);
    console.log('');
    console.log(`치명 오류: ${s.errors}${s.errors === 0 ? ' ✓' : ''}`);
    console.log(`  · JSON 파싱 오류    : ${(e.json || []).length}`);
    console.log(`  · 중복 트리거 ID    : ${e.duplicateIds.length}`);
    e.duplicateIds.forEach(d => console.log(`      - ${d.id}  (${d.files.join(' ↔ ')})`));
    console.log(`  · 깨진 참조         : ${e.brokenLinks.length}`);
    if (listMode || e.brokenLinks.length) e.brokenLinks.slice(0, listMode ? 9999 : 20).forEach(b => console.log(`      - [${b.from}] ${b.cmd}.${b.field} → ${b.target}`));
    console.log(`  · 선택지 대기 누락  : ${e.choiceMissingWait.length}  (버튼 추가 전용 예외 ${w.choiceExempt.length})`);
    if (listMode || e.choiceMissingWait.length) e.choiceMissingWait.forEach(c => console.log(`      - [${c.id}] ${c.reason} (${c.file})`));
    if (listMode || e.invalidSwitches.length) e.invalidSwitches.slice(0, listMode ? 9999 : 20).forEach(c => console.log(`      - [${c.id}] switch ${c.reason}${c.key !== undefined ? ' (' + c.key + ')' : ''} (${c.file})`));
    if (listMode || e.waitWithoutButton.length) e.waitWithoutButton.slice(0, listMode ? 9999 : 20).forEach(c => console.log(`      - [${c.id}] ${c.cmd} without button (${c.file})`));
    if (listMode) w.choiceExempt.forEach(c => console.log(`      예외: [${c.id}] ${c.reason}`));
    const ma = e.missingAssets;
    console.log(`  · 에셋 참조 누락    : ${ma.background.length + ma.mug.length + ma.item.length}  (background ${ma.background.length} / mug ${ma.mug.length} / item ${ma.item.length})`);
    if (listMode || (ma.background.length + ma.mug.length + ma.item.length)) {
      const rows = [].concat(ma.background.map(x => ['bg', x]), ma.mug.map(x => ['mug', x]), ma.item.map(x => ['item', x]));
      rows.slice(0, listMode ? 9999 : 30).forEach(([k, x]) => console.log(`      - [${x.id}] ${k}: ${x.key} (${x.file || ''})`));
    }
    console.log('');
    console.log(`경고: ${s.warnings}`);
    console.log(`  · 슬라이드 키 없음 : ${w.missingSlides.count}  (전용 일러스트 제거 키 — 라이브 연출 폴백, 오류 아님)`);
    if (listMode) w.missingSlides.list.forEach(x => console.log(`      - [${x.id}] slide: ${x.key}`));
    console.log(`  · 고아 트리거      : ${w.orphans.count}  (진입점 화이트리스트: root ${w.orphans.whitelist.rootEntries.join(', ')} / JS ${w.orphans.whitelist.jsRefs.length} / config ${w.orphans.whitelist.configRefs.length})`);
    if (listMode) w.orphans.list.forEach(o => console.log(`      - [${o.file}] ${o.id} (${o.actions} actions)`));
    const v = w.vars;
    console.log(`  · fired_* 읽기만   : ${v.firedReadOnly.length}${v.firedReadOnly.length ? '  ← 쓰기 없는 발동 플래그' : ''}`);
    if (v.firedReadOnly.length) v.firedReadOnly.forEach(x => console.log(`      - ${x.name}`));
    console.log(`  · fired_* 쓰기만   : ${v.firedWriteOnly.length}`);
    if (listMode) v.firedWriteOnly.forEach(x => console.log(`      - ${x.name}`));
    console.log(`  · 변수 읽기만      : ${v.readOnly.length}`);
    if (listMode) v.readOnly.forEach(x => console.log(`      - ${x.name}`));
    console.log(`  · 변수 쓰기만      : ${v.writeOnly.length}`);
    if (listMode) v.writeOnly.forEach(x => console.log(`      - ${x.name}`));
    console.log(`  · 동적 참조(변수 경유): ${w.dynamicRefs.length}`);
    if (listMode) w.dynamicRefs.forEach(d => console.log(`      - [${d.from}] ${d.cmd}.${d.field} → var ${d.variable} (${d.resolved}건 해석)`));
    console.log('');
    console.log(report.ok ? '결과: 치명 오류 없음 (통과)' : '결과: 치명 오류가 있어 실패');
  }
  process.exit(report.ok ? 0 : 1);
}
