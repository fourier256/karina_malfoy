'use strict';
/* input.js — 포인터 입력 → 우선순위 히트테스트 → 트리거/모달 액션 발화. */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H } = C;
  const L = global.GAME_LAYERS;
  const I = global.GAME_INTERP;

  let canvas = null;
  let pointerId = null;
  let downHit = null;
  let startY = 0, lastY = 0, dragged = false;

  function toScene(e){
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * SCENE_W / r.width,
      y: (e.clientY - r.top)  * SCENE_H / r.height,
    };
  }

  function blockedByFade(){ return L.filters.all.alpha > 0.5; }
  /* 사운드 효과음 (js/audio.js · window.GameAudio) */
  function sfx(n, opts){ try { if(global.GameAudio) global.GameAudio.playSfx(n, opts); } catch(e){} }

  function activeModalModule(){
    if(!L.visible.modal) return null;
    const k = L.modalKind;
    if(k === 'inventory') return global.ModalInventory;
    if(k === 'shop') return global.ModalShop;
    if(k === 'slideshow') return global.ModalSlideshow;
    if(k === 'schedule') return global.ModalSchedule;
    if(k === 'status') return global.ModalStatus;
    if(k === 'mainmenu') return global.ModalMainMenu;
    return null;
  }

  function onDown(p){
    // 0. 사운드 토글 버튼 (최상단 HUD · 페이드 중에도 동작)
    if(global.GameAudio && global.GameAudio.hitToggle && global.GameAudio.hitToggle(p.x, p.y)){
      if(global.GameAudio.setTogglePressed) global.GameAudio.setTogglePressed(true);
      return { kind:'audio-toggle' };
    }
    // 1. 최상위 Tooltip
    if(global.DrawTooltip.active){
      if(global.DrawTooltip.hitClose(p.x, p.y)) return { kind:'tooltip-close' };
      if(global.DrawTooltip.hitBox(p.x, p.y)) return { kind:'tooltip-consume' };
    }

    // 2. 전체 암전 차단
    if(blockedByFade()) return null;


    // 3. full_modal
    if(L.visible.full_modal){
      // 어드벤처 전투 앱이 숨겨져 있으면(지역 이벤트 연출 재생 중) 아래 대화/선택지 입력으로 통과한다
      const advEventPlaying = global.GAME_LAYERS.fullModalKind==='adventure' && global.CombatGame && !global.CombatGame.isOpen();
      if(!advEventPlaying){
        const kind = L.fullModalKind;
        const mod = (kind==='quididch' || kind==='quidditch') ? global.FullModalQuidditch
                  : kind==='adventure' ? global.FullModalAdventure : null;
        if(mod){
          const k = mod.hit(p.x, p.y);
          if(k){ mod.setPressed(k); return { kind:'fullmodal', key:k, mod }; }
        }
        return { kind:'fullmodal-empty' };
      }
    }

    // 4. 동적 커스텀 버튼 (대화상자 하단 3×2 버튼 등)
    if(global.DrawCustomButtons.list.length){
      const ci = global.DrawCustomButtons.hit(p.x, p.y);
      if(ci >= 0){
        global.DrawCustomButtons.setPressed(ci);
        return { kind:'custom-btn', idx:ci };
      }
    }

    // 5. dialog 선택지 버튼
    if(global.DrawDialog.buttons.length){
      const bi = global.DrawDialog.hitButton(p.x, p.y);
      if(bi >= 0){
        global.DrawDialog.setPressedBtn(bi);
        return { kind:'choice', idx:bi };
      }
      return { kind:'dialog-consume' };
    }

    // 6. 타이핑/크롤 진행 중 스킵 또는 터치 대기 해제
    if(I.isWaitingTyping() || I.isWaitingCrawlAnim() || I.isWaitingTouch()){
      return { kind:'advance' };
    }

    // 7. 일반 modal (인벤토리 / 상점 / 스케쥴 / 슬라이드쇼)
    const mod = activeModalModule();
    if(mod){
      if(mod.hitClose && mod.hitClose(p.x, p.y)) return { kind:'modal-close', mod };
      if(mod.hitHex){
        const hx = mod.hitHex(p.x, p.y);
        if(hx >= 0) return { kind:'modal-hex', mod, index:hx };
      }
      if(mod.hitSchedBtn){
        const sk = mod.hitSchedBtn(p.x, p.y);
        if(sk){ mod.setPressedBtn(sk); return { kind:'sched-btn', key:sk, mod }; }
      }
      if(mod.hitTerm){
        const ti = mod.hitTerm(p.x, p.y);
        if(ti >= 0) return { kind:'sched-term', idx:ti, mod };
      }
      if(mod.hitAction && mod.hitAction(p.x, p.y)){
        if(mod.setPressedAction) mod.setPressedAction(true);
        return { kind:'modal-action', mod };
      }
      if(mod.hitTab){
        const t = mod.hitTab(p.x, p.y);
        if(t >= 0) return { kind:'modal-tab', idx:t, mod };
      }
      // 스크롤바(썸/트랙) 누름 — 내용 셀보다 먼저 잡는다
      if(mod.hitScrollbar){
        const sb = mod.hitScrollbar(p.x, p.y);
        if(sb) return { kind:'modal-scrollbar', mod, grab:sb.grab };
      }
      if(mod.hitCell){
        const c = mod.hitCell(p.x, p.y);
        if(c >= 0) return { kind:'modal-cell', idx:c, mod };
      }
      const o = global.ChipModalFrame.origin();
      if(p.x>=o.x && p.x<=o.x+global.ChipModalFrame.W && p.y>=o.y && p.y<=o.y+global.ChipModalFrame.H){
        return { kind:'modal-scroll', mod };
      }
    }

    // 7-1. HUD 카드(우상단 상태 / 좌상단 날짜) → 능력치 상세 모달
    //      진행 중인 트리거·대기(선택지 등)가 있으면 열지 않는다. I.run('ui_status') 가
    //      메인 스택을 통째로 날려 진행 중인 월간 스케줄/이벤트를 증발시키기 때문.
    if(L.visible.hub && global.DrawHub && !L.isAdvEventBlackout()
       && !I.running && !I.waiting && L.visible.control){
      const s = global.DrawHub.statusRect();
      if(p.x>=s.x-10 && p.x<=s.x+s.w+10 && p.y>=s.y-10 && p.y<=s.y+s.h+18) return { kind:'hub-status' };
      const i = global.DrawHub.infoRect();
      if(p.x>=i.x-10 && p.x<=i.x+i.w+10 && p.y>=i.y-10 && p.y<=i.y+i.h+10) return { kind:'hub-date' };
    }

    // 8. 하단 control 원형 버튼
    if(L.visible.control && !L.isAdvEventBlackout()){
      const i = global.DrawConsol.hit(p.x, p.y);
      if(i >= 0){
        global.DrawConsol.setPressed(i);
        return { kind:'control', idx:i };
      }
    }
    return null;
  }

  function onUp(p){
    if(!downHit){ clearPressed(); return; }
    const h = downHit;
    clearPressed();

    if(h.kind === 'audio-toggle'){
      if(global.GameAudio && global.GameAudio.hitToggle && global.GameAudio.hitToggle(p.x, p.y)) global.GameAudio.toggleMute();
      return;
    }

    if(h.kind === 'tooltip-close'){
      if(global.DrawTooltip.hitClose(p.x, p.y)){ sfx('ui_cancel'); global.DrawTooltip.hide(); }
      return;
    }
    if(blockedByFade()) return;

    switch(h.kind){
      case 'hub-status':
      case 'hub-date': {
        /* 진행 중인 트리거·대기 상태에서는 열지 않는다 — I.run('ui_status') 가
         * 인터프리터 메인 스택을 통째로 날려 월간 스케줄/이벤트를 증발시키기 때문. */
        if(I.running || I.waiting || !L.isVisible('control')) break;
        /* 능력치 모달 열기는 ui_status 트리거가 단일 진실 원천 */
        const D = global.GAME_DATA;
        if(D && D.trigger('ui_status')) I.run('ui_status');
        else L.showModal('status');
        sfx('ui_click');
        break;
      }
      case 'fullmodal': {
        const k = h.mod.hit(p.x, p.y);
        if(k === h.key){ sfx('ui_click'); h.mod.resolve(k); }
        break;
      }
      case 'custom-btn': {
        const ci = global.DrawCustomButtons.hit(p.x, p.y);
        if(ci === h.idx){
          sfx('ui_click');
          if(I.isWaitingTextButton && I.isWaitingTextButton()){
            I.clickTextButton(ci);
          } else {
            const trig = global.DrawCustomButtons.triggerAt(ci);
            if(I.clickTrigger) I.clickTrigger(trig); else I.chooseButton(trig);
          }
        }
        break;
      }
      case 'choice': {
        const bi = global.DrawDialog.hitButton(p.x, p.y);
        if(bi === h.idx){
          if(global.DrawDialog.isDisabled && global.DrawDialog.isDisabled(bi)){
            sfx('ui_error');
            if(global.DrawToast) global.DrawToast.show('소지금이 부족합니다.', 1.6);
            break;
          }
          sfx('ui_click');
          if(I.isWaitingDialogButton && I.isWaitingDialogButton()){
            I.clickDialogButton(bi);
          } else {
            const trig = global.DrawDialog.triggerAt(bi);
            I.chooseButton(trig);
          }
        }
        break;
      }
      case 'advance': {
        sfx('dialog_next');
        if(I.isWaitingTyping()) global.DrawDialog.finish();
        else if(I.isWaitingCrawlAnim()) global.DrawTextCrawl.finish();
        else I.touch();
        break;
      }
      case 'modal-close': {
        if(h.mod && h.mod.hitClose && h.mod.hitClose(p.x, p.y)){
          // 텍스트 버튼 대기 중 X 닫기: idx_pushed_btn = -1 로 취소하고, 닫기/정리는 스크립트 전환(-1 분기)이 한다.
          if(I.isWaitingTextButton && I.isWaitingTextButton()){
            I.cancelTextButton();
            break;
          }
          if(h.mod.onClose) h.mod.onClose();
          else L.showModal(null);
        }
        break;
      }
      case 'sched-btn': {
        const sk = h.mod.hitSchedBtn(p.x, p.y);
        if(sk === h.key){ sfx('ui_click'); h.mod.triggerSchedBtn(sk); }
        break;
      }
      case 'sched-term': {
        const ti = h.mod.hitTerm(p.x, p.y);
        if(ti === h.idx){ sfx('ui_click'); h.mod.selectTerm(ti); }
        break;
      }
      case 'modal-action': {
        if(h.mod.hitAction && h.mod.hitAction(p.x, p.y) && h.mod.doAction){ sfx('ui_click'); h.mod.doAction(); }
        break;
      }
      case 'modal-hex': {
        if(h.mod.selectHexIndex){ sfx('ui_click'); h.mod.selectHexIndex(h.index); }
        break;
      }
      case 'modal-tab': {
        const t = h.mod.hitTab(p.x, p.y);
        if(t === h.idx){ sfx('ui_tab'); h.mod.selectTabIndex(t); }
        break;
      }
      case 'modal-cell': {
        if(!dragged){
          const c = h.mod.hitCell(p.x, p.y);
          if(c === h.idx && h.mod.selectCell){ sfx('ui_click'); h.mod.selectCell(c); }
        }
        break;
      }
      case 'modal-scrollbar': {
        // 스크롤바는 누르는 즉시 처리한다(썸 잡기·트랙 이동은 onDown 에서 끝남)
        break;
      }
      case 'control': {
        const i = global.DrawConsol.hit(p.x, p.y);
        if(i === h.idx){
          const trig = global.DrawConsol.triggerAt(i);
          if(trig){ sfx('ui_click'); I.run(trig); }
        }
        break;
      }
    }
  }

  function clearPressed(){
    if(global.GameAudio && global.GameAudio.setTogglePressed) global.GameAudio.setTogglePressed(false);
    global.DrawConsol.clearPressed();
    global.DrawDialog.clearPressedBtn();
    global.DrawCustomButtons.clearPressed();
    if(global.ModalSchedule && global.ModalSchedule.setPressedBtn) global.ModalSchedule.setPressedBtn(null);
    if(global.ModalInventory && global.ModalInventory.setPressedAction) global.ModalInventory.setPressedAction(false);
    if(global.ModalShop && global.ModalShop.setPressedAction) global.ModalShop.setPressedAction(false);
    if(global.ModalMainMenu && global.ModalMainMenu.setPressedAction) global.ModalMainMenu.setPressedAction(false);
    if(global.FullModalQuidditch) global.FullModalQuidditch.setPressed(null);
    if(global.FullModalAdventure) global.FullModalAdventure.setPressed(null);
  }

  function attach(cv){
    canvas = cv;
    cv.addEventListener('pointerdown', e=>{
      if(pointerId!==null || (e.pointerType==='mouse' && e.button!==0)) return;
      const p = toScene(e);
      const hit = onDown(p);
      if(!hit) return;
      downHit = hit;
      pointerId = e.pointerId;
      startY = lastY = p.y;
      dragged = false;
      cv.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    cv.addEventListener('pointermove', e=>{
      if(pointerId !== e.pointerId || !downHit) return;
      const p = toScene(e);
      if(downHit.kind === 'modal-cell' || downHit.kind === 'modal-scroll'){
        const dy = lastY - p.y;
        if(Math.abs(p.y - startY) > 12) dragged = true;
        if(dragged && downHit.mod && downHit.mod.scrollBy) downHit.mod.scrollBy(dy);
      }
      if(downHit.kind === 'modal-scrollbar' && downHit.mod && downHit.mod.scrollbarDrag){
        dragged = true;
        downHit.mod.scrollbarDrag(downHit.grab, p.y);
      }
      lastY = p.y;
    });
    cv.addEventListener('pointerup', e=>{
      if(pointerId !== e.pointerId) return;
      pointerId = null;
      const p = toScene(e);
      onUp(p);
      downHit = null;
      dragged = false;
      e.preventDefault();
    });
    // 마우스 휠 스크롤: 모달 위에서 세로 휠 → 모달 내부 스크롤 (스크롤 가능한 모달만)
    cv.addEventListener('wheel', e=>{
      if(blockedByFade()) return;
      const mod = activeModalModule();
      if(!mod || !mod.scrollBy) return;
      const o = global.ChipModalFrame && global.ChipModalFrame.origin();
      if(o){
        const p = toScene(e);
        const fr = global.ChipModalFrame;
        if(p.x < o.x || p.x > o.x + fr.W || p.y < o.y || p.y > o.y + fr.H) return;
      }
      const r = canvas.getBoundingClientRect();
      const k = r.height > 0 ? SCENE_H / r.height : 1;
      mod.scrollBy(e.deltaY * k);
      e.preventDefault();
    }, { passive:false });
    const cancel = ()=>{ pointerId=null; downHit=null; dragged=false; clearPressed(); };
    cv.addEventListener('pointercancel', cancel);
    cv.addEventListener('lostpointercapture', cancel);
    global.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', ()=>{ if(document.hidden) cancel(); });
  }

  global.GAME_INPUT = { attach };
})(window);
