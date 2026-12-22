'use strict';
/* draw_consol.js — control(구 consol) 레이어. 하단 원형 버튼 6개 횡 배치.
 *  대화 / 소지품 / 외출 / 사교 / 일정 / 메뉴.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, LAYOUT, strokeBox } = C;
  const D = global.GAME_DATA;

  const M = LAYOUT.margin;
  const COUNT = 6;
  const GAP = 12;
  const AVAIL = SCENE_W - M*2 - GAP*(COUNT-1);
  const SIZE = Math.floor(AVAIL / COUNT);
  const ROW_Y = SCENE_H - M - SIZE;

  const DEFAULT_BUTTONS = [
    { key:'dialog',    icon:'icon_dialog',    trigger:'ui_dialog' },
    { key:'inventory', icon:'icon_inventory', trigger:'ui_inventory' },
    { key:'outing',    icon:'icon_outing',    trigger:'ui_outing' },
    { key:'social',    icon:'icon_social',    trigger:'ui_social' },
    { key:'schedule',  icon:'icon_schedule',  trigger:'ui_schedule' },
    { key:'menu',      icon:'icon_menu',      trigger:'ui_menu' },
  ];

  function buttons(){
    const cfg = D.masters.config || {};
    return (cfg.control && cfg.control.buttons)
        || (cfg.consol && cfg.consol.buttons)
        || DEFAULT_BUTTONS;
  }

  function slotXY(i){
    return { x: M + i*(SIZE+GAP), y: ROW_Y };
  }

  let pressed = -1;

  const mod = {
    color:'rgba(120,180,255,0.9)',
    SIZE, COUNT,
    get buttons(){ return buttons(); },

    draw(ctx){
      const list = buttons();
      for(let i = 0; i < list.length && i < COUNT; i++){
        const p = slotXY(i);
        global.ChipButtonCircle.draw(ctx, p.x, p.y, SIZE, list[i].icon, pressed === i);
      }
      strokeBox(ctx, M, ROW_Y, SCENE_W - M*2, SIZE, this.color);
    },

    hit(px, py){
      const list = buttons();
      for(let i = 0; i < list.length && i < COUNT; i++){
        const p = slotXY(i);
        if(global.ChipButtonCircle.hit(px, py, p.x, p.y, SIZE)) return i;
      }
      return -1;
    },
    setPressed(i){ pressed = i; },
    clearPressed(){ pressed = -1; },
    triggerAt(i){
      const list = buttons();
      return (i >= 0 && i < list.length) ? list[i].trigger : null;
    },
  };

  global.DrawConsol = mod;
  global.DrawControl = mod;
})(window);
