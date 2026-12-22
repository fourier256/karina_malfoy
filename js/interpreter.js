'use strict';
/* interpreter.js — 확정된 신규 액션(cmd) 규격 기반 트리거 인터프리터. */
(function (global) {
  const C = global.GAME_CORE;
  const D = global.GAME_DATA;
  const L = global.GAME_LAYERS;

  let stack = [];
  let waiting = null;
  let running = false;
  let onIdle = null;
  let instant = false;   // 텀 건너뛰기: 대기/타이핑을 즉시 통과
  let heldDepth = -1;    // 지역 런(open_adv_region) 진행 중: 이 스택 깊이로 돌아오면 다시 붙잡아 둔다

  function frame(actions, scope){ return { actions: actions||[], pc:0, _hasScope: !!scope }; }

  function pickRaw(act, keys){
    for(const k of keys){ if(act[k] !== undefined) return act[k]; }
    return undefined;
  }
  function val(act, keys){
    const raw = pickRaw(act, keys);
    if(raw === undefined) return undefined;
    return D.evalExpr(raw);
  }
  function num(act, keys, def){
    const raw = pickRaw(act, keys);
    if(raw === undefined) return def == null ? 0 : def;
    const v = typeof raw === 'number' ? raw : D.evalExpr(raw);
    const n = Number(v);
    return Number.isFinite(n) ? n : (def == null ? 0 : def);
  }
  // 좌변(변수명 자체) 읽기용
  function strKey(act, keys){
    const raw = pickRaw(act, keys);
    return raw == null ? undefined : String(raw);
  }
  // 인자가 정의된 변수명일 경우 변수값으로 역참조, 아니면 문자열 그대로 반환
  function strResolve(act, keys){
    const raw = pickRaw(act, keys);
    return D.resolveStringOrVar(raw);
  }

  function run(triggerId){
    const actions = D.trigger(triggerId);
    if(!actions){ console.warn('트리거 없음:', triggerId); return; }
    D.clearScopes();
    stack = [ frame(actions, false) ];
    waiting = null;
    heldDepth = -1;
    running = true;
    pump();
  }

  function callSub(triggerId, scope){
    if(!triggerId) return false;
    const actions = D.trigger(triggerId);
    if(!actions){ console.warn('서브 트리거 없음:', triggerId); return false; }
    if(scope) D.pushScope(scope);
    stack.push(frame(actions, !!scope));
    return true;
  }

  function popFrame(){
    const fr = stack.pop();
    if(fr && fr._hasScope) D.popScope();
  }

  function touch(){
    if(!waiting) return false;
    if(waiting.kind === 'dialog_touch'){
      global.DrawDialog.setNudge(false);
      waiting = null;
      pump();
      return true;
    }
    if(waiting.kind === 'crawl_touch'){
      global.DrawTextCrawl.setNudge(false);
      waiting = null;
      pump();
      return true;
    }
    return false;
  }

  function resumeFromFullModal(){
    if(waiting && waiting.kind === 'fullmodal'){
      waiting = null;
      pump();
    }
  }

  function pump(){
    if(!running) return;
    let guard = 0;
    while(stack.length){
      // 지역 런 진행 중: 이벤트 서브 트리거가 끝나 원래 깊이로 돌아오면 다시 붙잡아 둔다
      if(heldDepth >= 0 && stack.length <= heldDepth){
        waiting = { kind:'adv_run' };
        return;
      }
      if(waiting) return;
      if(++guard > 100000){ console.error('인터프리터 무한루프 방지 중단'); running = false; return; }
      const fr = stack[stack.length - 1];
      if(fr.pc >= fr.actions.length){ popFrame(); continue; }
      const act = fr.actions[fr.pc++];
      exec(act);
    }
    running = false;
    D.clearScopes();
    if(onIdle) onIdle();
  }

  function exec(act){
    if(!act || !act.cmd) return;
    const h = HANDLERS[act.cmd];
    if(h){ h(act); return; }
    console.warn('알 수 없는 cmd:', act.cmd);
  }

  function isFast(){
    if(instant) return true;
    try { return Number(D.getVar('_fast')) === 1; } catch(e){ return false; }
  }
  function waitTime(sec){
    if(isFast()) return;
    waiting = { kind:'time', until: performance.now() + Math.max(0, Number(sec)||0)*1000 };
  }
  function waitTyping(){
    if(isFast()){ global.DrawDialog.finish(); return; }
    if(global.DrawDialog.typing) waiting = { kind:'typing' };
  }
  function waitCrawlAnim(){ if(global.DrawTextCrawl.animating) waiting = { kind:'crawl_anim' }; }

  const HANDLERS = {

    // 1. 레이어 가시성 ------------------------------------------------
    show_stand(){ L.setVisible('stand', true); },
    hide_stand(){ L.setVisible('stand', false); },
    show_control(){ L.setVisible('control', true); },
    hide_control(){ L.setVisible('control', false); },
    show_hub(){ L.setVisible('hub', true); },
    hide_hub(){ L.setVisible('hub', false); },
    show_dialog(){
      L.setVisible('dialog', true);
      if(global.DrawDialog.pendingStart){
        global.DrawDialog.startNow();
        waitTyping();
      }
    },
    hide_dialog(){
      L.setVisible('dialog', false);
      global.DrawDialog.clear();
      global.DrawDialog.clearButtons();
    },
    show_text_crawl(){
      L.setVisible('text_crawl', true);
      if(global.DrawTextCrawl.pendingStart){
        global.DrawTextCrawl.startNow();
        waitCrawlAnim();
      }
    },
    hide_text_crawl(){
      L.setVisible('text_crawl', false);
      global.DrawTextCrawl.clear();
    },

    // 2. 일반 모달 제어 -----------------------------------------------
    open_modal_inventory(act){
      L.showModal('inventory');
      // fromScript=true 로 넘겨 탭 전환 트리거가 실행 중인 스택을 덮어쓰지 않게 한다.
      if(act.tab) global.ModalInventory.setTab(strResolve(act, ['tab']), true);
      else if(global.ModalInventory.open) global.ModalInventory.open();
    },
    close_modal_inventory(){ L.closeModalKind('inventory'); },
    open_modal_shop(){ L.showModal('shop'); global.ModalShop.open(); },
    close_modal_shop(){ L.closeModalKind('shop'); },
    open_modal_slide(){ L.showModal('slideshow'); if(global.SkipButton) global.SkipButton.show(); },
    close_modal_slide(){ L.closeModalKind('slideshow'); if(global.SkipButton) global.SkipButton.hide(); },
    open_modal_schedule(){ L.showModal('schedule'); },
    close_modal_schedule(){ L.closeModalKind('schedule'); },
    /* 지역 모험 풀 런: 고른 지역의 노드 맵(전투 앱)에서 보스를 잡거나 게임오버될 때까지 붙잡아 둔다 */
    open_adv_region(act){
      const region = strResolve(act, ['region']) || null;
      const FM = global.FullModalAdventure;
      if(!FM || typeof FM.launchRegion !== 'function') return;
      if(!FM.launchRegion(region)) return;
      heldDepth = stack.length;
      waiting = { kind:'adv_run' };
    },

    // 3. 풀 모달 제어 -------------------------------------------------
    open_full_modal_quididch(){ L.showFullModal('quididch'); if(global.FullModalQuidditch) global.FullModalQuidditch.launch(); waiting = { kind:'fullmodal' }; },
    close_full_modal_quididch(){
      L.closeFullModalKind('quididch'); if(global.QuidditchGame) global.QuidditchGame.close();
      if(waiting && waiting.kind==='fullmodal') waiting = null;
    },
    open_full_modal_quidditch(){ L.showFullModal('quididch'); if(global.FullModalQuidditch) global.FullModalQuidditch.launch(); waiting = { kind:'fullmodal' }; },
    close_full_modal_quidditch(){
      L.closeFullModalKind('quididch'); if(global.QuidditchGame) global.QuidditchGame.close();
      if(waiting && waiting.kind==='fullmodal') waiting = null;
    },
    open_full_modal_adventure(act){
      /* 지역 선택 화면으로 열기: {"cmd":"open_full_modal_adventure","regions":true} */
      if(act && act.regions) global.GAME_DATA.setSystemVar('_adv_region_mode', 1);
      L.showFullModal('adventure');
      const FM = global.FullModalAdventure;
      if(FM){
        // 지역 런 진행 중 이벤트가 전투를 요청하면: 새로 열지 말고 같은 전투 앱에서 그 전투를 띄운다
        if(FM.isRegionRun && FM.isRegionRun() && FM.requestFight && FM.requestFight()){ /* 전투 앱 위에 전투 표시 */ }
        else if(FM.launch) FM.launch();
      }
      waiting = { kind:'fullmodal' };
    },
    close_full_modal_adventure(){
      if(global.CombatGame) global.CombatGame.close();
      L.closeFullModalKind('adventure');
      if(waiting && waiting.kind==='fullmodal') waiting = null;
    },

    // 4. 콘텐츠 및 에셋 세팅 -----------------------------------------
    set_dialog(act){
      const text = strResolve(act, ['text','contents']) ?? '';
      const spk  = strResolve(act, ['name']);
      const mug  = strResolve(act, ['mug']);
      const isVis = L.isVisible('dialog');
      global.DrawDialog.setDialog(text, {
        name: spk,
        mug: mug,
        defer: !isVis,
      });
      if(isVis) waitTyping();
    },
    set_text_crawl(act){
      const raw = pickRaw(act, ['text','contents','lines']);
      const lines = (typeof raw === 'string') ? D.resolveStringOrVar(raw) : raw;
      const isVis = L.isVisible('text_crawl');
      global.DrawTextCrawl.setLines(lines || [], { defer: !isVis });
      if(isVis) waitCrawlAnim();
    },
    set_background(act){
      global.DrawBackground.setKey(strResolve(act, ['background','key']));
    },
    set_slide(act){
      global.DrawSlideshow.setSheet(strResolve(act, ['slide','key']));
    },
    set_title_card(act){
      showTitleCard(strResolve(act, ['title','msg','key']));
    },

    // 5. 아이템 및 상점 조작 -----------------------------------------
    add_item(act){
      const itemId = strResolve(act, ['item','item_id','id']);
      D.addItem(itemId, strResolve(act, ['tab']));
    },
    remove_item(act){
      const itemId = strResolve(act, ['item','item_id','id']);
      D.removeItem(itemId);
    },
    reset_shop_item(){
      D.resetShopItems();
    },
    add_shop_item(act){
      const itemId = strResolve(act, ['item','item_id','id']);
      D.addShopItem(itemId, {
        price: act.price != null ? num(act, ['price']) : undefined,
        qty:   act.qty != null ? num(act, ['qty']) : undefined,
      });
    },

    // 6. 대기 / 블로킹 -----------------------------------------------
    wait(act){
      waitTime(num(act, ['time','duration'], 1));
    },
    wait_for_dialog_touch(){
      global.DrawDialog.setNudge(false);
      if(isFast()){ global.DrawDialog.finish(); return; }
      // 타이핑이 끝난 뒤에 터치 대기로 넘긴다(즉시 finish() 하면 타자 효과가 사라진다).
      if(global.DrawDialog.typing){ waiting = { kind:'typing', thenTouch:true }; return; }
      global.DrawDialog.setNudge(true);
      waiting = { kind:'dialog_touch' };
    },
    // 대화상자 선택지 버튼(add_dialog_button)을 누를 때까지 멈춘다.
    // 고른 가지는 서브 트리거로 실행되고, 끝나면 이어서 부모 흐름(예: sys_month_execute)이 계속된다.
    wait_for_dialog_choice(){
      if(!global.DrawDialog.buttons.length) return;
      global.DrawDialog.setNudge(false);
      waiting = isFast() ? { kind:'choice', auto:true } : { kind:'choice' };
    },
    wait_for_text_crawl_touch(){
      global.DrawTextCrawl.finish();
      global.DrawTextCrawl.setNudge(true);
      waiting = { kind:'crawl_touch' };
    },

    // 6-1. 스킵 버튼 / 정산 브리핑 ----------------------------------
    clear_custom_buttons(){ global.DrawCustomButtons.clear(); },
    fast_forward(act){
      const on = pickRaw(act, ['on','value','val']);
      D.setVar('_fast', on === undefined ? 1 : (Number(D.evalExpr(on)) ? 1 : 0));
    },
    show_skip(){ D.setSystemVar('_skip_on', 1); if(global.SkipButton) global.SkipButton.show(); },
    set_skip_on(act){ const on = Number(D.evalExpr(pickRaw(act, ['on','value','val']) ?? 1)) ? 1 : 0; D.setSystemVar('_skip_on', on); if(global.SkipButton){ on ? global.SkipButton.show() : global.SkipButton.hide(); } },
    hide_skip(){ D.setSystemVar('_skip_on', 0); if(global.SkipButton) global.SkipButton.hide(); },
    end_skip(){ instant = false; },
    term_snapshot(){
      const keys = ['_coin','_int','_sta','_mag','_cha','_chm','_mor','_stress','_fatigue','_affection','_madness'];
      for(const k of keys) D.setVar('term_t0_' + k.slice(1), Number(D.getSystemVar(k, true)) || 0);
    },
    settle_brief(){
      const sv  = k => Number(D.getSystemVar(k, true)) || 0;
      const d   = k => Math.round((sv(k) - sv('term_t0_' + k.slice(1))) * 10) / 10;
      let succ = 0;
      try { succ = Number(D.getVar ? D.getVar('term_succ_count') : D.evalExpr('term_succ_count')) || 0; } catch (e) { succ = 0; }
      if (!succ) { const v0 = Number(D.getSystemVar('term_succ_count', true)); if (Number.isFinite(v0)) succ = v0; }
      const names = [['_int','지능'],['_sta','체력'],['_mag','마법'],['_cha','카리스마'],['_chm','매력'],['_mor','도덕성']];
      const gained = names.filter(([k]) => Math.abs(d(k)) >= 0.5).map(([k, n]) => `${n} ${d(k) > 0 ? '+' : ''}${d(k)}`);
      const coin = d('_coin');
      const sgn  = v => (v > 0 ? '+' : '') + v;
      const head  = `이번 열흘 정산이옵니다. 세 번의 판정 중 성공 ${succ}회 · 실패 ${Math.max(0, 3 - succ)}회.`;
      const line2 = `소지금 ${sgn(coin)} G (현재 ${Math.round(sv('_coin'))} G) · ${gained.length ? gained.join(', ') : '능력치 변동 없음'}`;
      const line3 = `스트레스 ${sgn(d('_stress'))} → ${Math.round(sv('_stress'))} · 피로도 ${sgn(d('_fatigue'))} → ${Math.round(sv('_fatigue'))}`;
      global.DrawDialog.setDialog([head, line2, line3].join('\n'), { name:'도비', mug:'dobby_01' });
    },

    // 7. 페이드 필터 연출 --------------------------------------------
    bg_fade_out(act){ fadeFilter('bg', 0, 1, strResolve(act, ['color']) || 'black'); },
    bg_fade_in(act){  fadeFilter('bg', 1, 0, strResolve(act, ['color']) || L.filters.bg.color); },
    fg_fade_out(act){ fadeFilter('fg', 0, 1, strResolve(act, ['color']) || 'black'); },
    fg_fade_in(act){  fadeFilter('fg', 1, 0, strResolve(act, ['color']) || L.filters.fg.color); },
    all_fade_out(act){ fadeFilter('all', 0, 1, strResolve(act, ['color']) || 'black'); },
    all_fade_in(act){  fadeFilter('all', 1, 0, strResolve(act, ['color']) || L.filters.all.color); },

    // 8. 토스트 & 툴팁 -----------------------------------------------
    toast(act){
      const text = strResolve(act, ['text','msg']) ?? '';
      const dur = num(act, ['duration','time'], 2);
      global.DrawToast.show(text, dur);
    },
    tooltip(act){
      const x = num(act, ['x'], C.SCENE_W / 2);
      const y = num(act, ['y'], C.SCENE_H / 2);
      const text = strResolve(act, ['text','msg']) ?? '';
      global.DrawTooltip.show(x, y, text);
    },

    // 9. 변수 및 확률 판정 -------------------------------------------
    set_var(act){
      const k = strKey(act, ['var','name','key','a']);
      const v = val(act, ['val','value','b']);
      if(k) D.setVar(k, v);
    },
    set_system_var(act){
      const k = strKey(act, ['var','name','key','a']);
      const rawVal = pickRaw(act, ['val','value','b']);
      const v = (typeof rawVal === 'number' || typeof rawVal === 'boolean') ? rawVal : D.evalSysExpr(rawVal);
      if(k) D.setSystemVar(k, v);
    },
    eval_chance(act){
      const target = strKey(act, ['var','name']);
      const baseChance = num(act, ['chance'], 0);
      const rawMult = pickRaw(act, ['multiple','mult']);
      const mult = (rawMult === undefined || rawMult === null || rawMult === '') ? 1 : Number(D.evalExpr(rawMult) ?? 0);
      const prob = baseChance * mult;
      const hit = (Math.random() * 100) < prob ? 1 : 0;
      if(target) D.setVar(target, hit);
    },

    // 10. 선택지 및 동적 버튼 (변수명 텍스트·트리거ID 자동 치환) ------
    add_dialog_button(act){
      global.DrawDialog.addButton(
        strResolve(act, ['text','label']) || '',
        strResolve(act, ['trigger_id'])
      );
    },
    add_text_button(act){
      global.DrawCustomButtons.addText(
        num(act, ['x'], 0), num(act, ['y'], 0),
        strResolve(act, ['text','label']) || '',
        strResolve(act, ['trigger_id'])
      );
    },
    add_circle_button(act){
      global.DrawCustomButtons.addCircle(
        num(act, ['x'], 0), num(act, ['y'], 0),
        strResolve(act, ['icon','key']) || '',
        strResolve(act, ['trigger_id'])
      );
    },
    add_long_button(act){
      global.DrawCustomButtons.addLong(
        num(act, ['x'], 0), num(act, ['y'], 0),
        strResolve(act, ['text','label']) || '',
        strResolve(act, ['trigger_id'])
      );
    },

    // 11. 흐름 제어 --------------------------------------------------
    run(act){
      callSub(strResolve(act, ['trigger_id','id']));
    },
    run_if(act){
      const cond = D.testCond(act.condition);
      const tTrue  = strResolve(act, ['trigger_id_true','trigger_id']);
      const tFalse = strResolve(act, ['trigger_id_false']);
      if(cond){ if(tTrue) callSub(tTrue); }
      else { if(tFalse) callSub(tFalse); }
    },
    run_foreach(act){
      const listVal = typeof act.list === 'string' ? D.evalExpr(act.list) : act.list;
      const arr = Array.isArray(listVal) ? listVal : [];
      const varName = strKey(act, ['var']) || 'item';
      const subId = strResolve(act, ['trigger_id']);
      for(let i = arr.length - 1; i >= 0; i--){
        const scope = {};
        scope[varName] = arr[i];
        callSub(subId, scope);
      }
    },
  };

  // ── 페이드 필터 트윈 ──
  const FADE_DUR = 600;
  let fadeJob = null;
  function fadeFilter(which, from, to, color){
    const c = L.resolveColor(color);
    L.setFilter(which, from, c);
    fadeJob = { which, from, to, start: performance.now(), dur: FADE_DUR, color: c };
    waiting = { kind:'fade' };
  }
  function tickFade(now){
    if(!fadeJob) return;
    const p = C.clamp01((now - fadeJob.start) / fadeJob.dur);
    const e = C.smooth(p);
    const a = fadeJob.from + (fadeJob.to - fadeJob.from) * e;
    L.setFilter(fadeJob.which, a, fadeJob.color);
    if(p >= 1){
      L.setFilter(fadeJob.which, fadeJob.to, fadeJob.color);
      fadeJob = null;
      if(waiting && waiting.kind === 'fade'){ waiting = null; pump(); }
    }
  }

  // ── 타이틀 카드 블로킹 ──
  let cardJob = null;
  function showTitleCard(titleKey){
    const spec = global.DrawTitleCard.buildSpec(titleKey);
    global.DrawTitleCard.show(spec);
    L.setVisible('title_card', true);
    const dur = global.DrawTitleCard.totalDur(spec);
    cardJob = { until: performance.now() + dur };
    waiting = { kind:'card' };
  }
  function tickCard(now){
    if(!cardJob) return;
    if(now >= cardJob.until){
      cardJob = null;
      global.DrawTitleCard.hide();
      L.setVisible('title_card', false);
      if(waiting && waiting.kind === 'card'){ waiting = null; pump(); }
    }
  }

  function tickTime(now){
    if(waiting && waiting.kind === 'time' && now >= waiting.until){
      waiting = null;
      pump();
    }
  }
  function pollAnimations(){
    if(!waiting) return;
    if(waiting.kind === 'typing' && !global.DrawDialog.typing){
      if(waiting.thenTouch){
        waiting = { kind:'dialog_touch' };
        global.DrawDialog.setNudge(true);
      } else {
        waiting = null;
        pump();
      }
    } else if(waiting.kind === 'crawl_anim' && !global.DrawTextCrawl.animating){
      waiting = null;
      pump();
    }
  }

  function update(now){
    tickTime(now);
    autoResolveChoice();
    pollAnimations();
    tickFade(now);
    tickCard(now);
  }

  // 빠른/스킵 모드에서 선택지 대기: 기본 선택지(마지막 버튼)로 자동 진행
  function autoResolveChoice(){
    if(!waiting || waiting.kind !== 'choice' || !waiting.auto) return;
    waiting.auto = false;
    const bs = global.DrawDialog.buttons;
    if(!bs.length){ waiting = null; pump(); return; }
    chooseButton(bs[bs.length - 1].trigger);
  }

  function chooseButton(triggerId){
    const wasChoice = !!(waiting && waiting.kind === 'choice');
    global.DrawDialog.clearButtons();
    global.DrawDialog.setNudge(false);
    global.DrawCustomButtons.clear();
    waiting = null;
    if(!triggerId) return;
    // 지역 런 이벤트 안의 선택지: 현재 스택을 유지한 채 고른 가지를 서브 프레임으로 실행
    if(heldDepth >= 0 && stack.length >= heldDepth){
      if(callSub(triggerId)){ running = true; pump(); return; }
    }
    // wait_for_dialog_choice 로 멈춰 둔 부모 흐름이 있으면: 고른 가지만 서브로 실행하고 이어서 부모를 계속한다
    if(wasChoice && stack.length){
      if(callSub(triggerId)){ running = true; pump(); return; }
    }
    run(triggerId);
  }

  // ── 지역 런(open_adv_region) 중 스택 고정 ────────────────────────────
  function holdAtCurrentDepth(){ heldDepth = stack.length; }
  function isHolding(){ return heldDepth >= 0; }
  // 붙잡아 둔 상태에서 이벤트가 끝나 대기 중인가
  function isHeldAtRest(){ return heldDepth >= 0 && (!running || !!(waiting && waiting.kind === 'adv_run')); }
  // 붙잡아 둔 스택 위에 이벤트 트리거를 얹어 실행
  function runHeld(triggerId){
    if(heldDepth < 0){ run(triggerId); return true; }
    waiting = null;
    if(!callSub(triggerId)){ waiting = { kind:'adv_run' }; return false; }
    running = true;
    pump();
    return true;
  }
  // 붙잡아 둔 것을 풀고 원래 트리거 흐름을 이어 간다
  function releaseHold(){
    heldDepth = -1;
    if(waiting && (waiting.kind === 'adv_run' || waiting.kind === 'fullmodal')) waiting = null;
    if(stack.length){ running = true; pump(); }
  }

  global.GAME_INTERP = {
    run, callSub, touch, update, chooseButton,
    resumeFromFullModal,
    holdAtCurrentDepth, isHolding, isHeldAtRest, runHeld, releaseHold,
    skipTerm(){
      instant = true;
      if(waiting && waiting.kind === 'choice'){
        const bs = global.DrawDialog.buttons;
        const trig = bs.length ? bs[bs.length - 1].trigger : null;
        if(trig){ chooseButton(trig); return; }
        waiting = null; pump(); return;
      }
      if(waiting && waiting.kind !== 'dialog_touch') waiting = null;
      pump();
    },
    setSkip(v){ instant = !!v; },
    get instant(){ return instant; },
    set onIdle(fn){ onIdle = fn; },
    get running(){ return running; },
    get waiting(){ return waiting; },
    isWaitingTyping(){ return !!(waiting && waiting.kind === 'typing'); },
    isWaitingCrawlAnim(){ return !!(waiting && waiting.kind === 'crawl_anim'); },
    isWaitingTouch(){ return !!(waiting && (waiting.kind === 'dialog_touch' || waiting.kind === 'crawl_touch')); },
  };
  // ── 버튼 클릭 경로 ─────────────────────────────────────────────
  // 진행 중인 트리거 스택을 유지한 채 서브 프레임으로 실행한다(스킵이 큐를 날리지 않도록).
  function jump(trigId){
    if(!trigId) return false;
    if(stack.length){
      waiting = null;
      if(callSub(trigId)){ pump(); return true; }
    }
    run(trigId); return true;
  }
  global.GAME_INTERP.clickTrigger = function(trigId){
    if(trigId === 'sys_skip_term') return jump(trigId);
    return global.GAME_INTERP.chooseButton(trigId);
  };
  global.GAME_INTERP.jump = jump;

})(window);
