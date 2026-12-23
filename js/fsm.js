'use strict';
/* fsm.js — 부트 트리거 결정 및 체인 종료 콜백.
 *  모든 레이어 가시성과 모달 개폐는 JSON 트리거의 show_hide_open_modal_* 가 제어한다.
 */
(function (global) {
  const D = global.GAME_DATA;
  const L = global.GAME_LAYERS;
  const I = global.GAME_INTERP;

  function onChainIdle(){
    // 트리거 실행이 모두 끝난 상태. 열린 모달이나 동적 버튼은 그대로 유지한다.
  }

  function setupDefaultIdle(){
    L.setVisible('text_crawl', false);
    L.setVisible('dialog', false);
    L.setVisible('stand', true);
    L.setVisible('hub', true);
    L.setVisible('control', true);
  }

  function bootTrigger(){
    const opened = D.getVar('opening_done') || D.hasFired('opening');
    if(opened && D.trigger('set_idle')) return 'set_idle';
    if(!opened && D.trigger('opening')) return 'opening';
    if(D.trigger('set_idle')) return 'set_idle';
    return null;
  }

  global.GAME_FSM = {
    onChainIdle, bootTrigger, setupDefaultIdle,
    start(){
      I.onIdle = onChainIdle;
      /* 게임 진입 시에는 항상 메인 메뉴(새로하기 / 이어하기 / 특전)를 먼저 띄운다 */
      if(D.trigger('ui_main_menu')){ I.run('ui_main_menu'); return; }
      const t = bootTrigger();
      if(t === 'opening'){
        D.markFired('opening');
        D.setVar('opening_done', 1);
      }
      if(t && D.trigger(t).length){
        I.run(t);
      } else {
        setupDefaultIdle();
      }
    },
    runTrigger(id){ I.run(id); },
  };
})(window);
