'use strict';
/* chip_modal_frame.js — 모달을 감싸는 액자. 선택적으로 우상단 x(닫기) 버튼 활성화.
 *  modal 좌표계는 "화면 중앙에서 위로 200px인 점을 기준으로 중앙 정렬, 1048×1048".
 *  이 칩은 프레임 PNG + (옵션) 닫기 버튼만 그린다. 내용은 modal_* 렌더러가 채운다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, LAYOUT, SCENE_W, SCENE_H, strokeBox } = C;

  const W = LAYOUT.modalW, H = LAYOUT.modalH;      // 1048×1048
  // 모달 좌상단(씬 좌표). 중앙 기준점 = (SCENE_W/2, SCENE_H/2 + modalCenterOffsetY)
  function origin(){
    const cx = SCENE_W/2;
    const cy = SCENE_H/2 + LAYOUT.modalCenterOffsetY;   // -200
    return { x: Math.round(cx - W/2), y: Math.round(cy - H/2) };
  }
  // 닫기 버튼 영역(모달 로컬 좌표). 우상단.
  const CLOSE = { x: W-96-24, y: 24, w: 96, h: 96 };

  global.ChipModalFrame = {
    W, H, origin, CLOSE,
    // closable=true면 x 버튼도 그린다. pushedClose=닫기 버튼 눌림.
    draw(ctx, ox, oy, closable, pushedClose){
      ctx.drawImage(IMG.modal_frame, ox, oy, W, H);
      if(closable){
        const c = CLOSE;
        ctx.save();
        if(pushedClose) ctx.globalAlpha = 0.7;
        ctx.drawImage(IMG.modal_close, ox+c.x, oy+c.y, c.w, c.h);
        ctx.restore();
      }
      strokeBox(ctx, ox, oy, W, H, 'rgba(193,160,90,0.9)');
    },
    // 닫기 버튼만 따로 그린다 (내용이 X를 덮지 않도록 최상단에서 호출).
    drawClose(ctx, ox, oy, pushed){
      const c = CLOSE;
      ctx.save();
      if(pushed) ctx.globalAlpha = 0.7;
      ctx.drawImage(IMG.modal_close, ox+c.x, oy+c.y, c.w, c.h);
      ctx.restore();
    },
    // 닫기 버튼 히트테스트(씬 좌표 입력).
    hitClose(px, py){
      const o = origin(), c = CLOSE;
      return px>=o.x+c.x && px<=o.x+c.x+c.w && py>=o.y+c.y && py<=o.y+c.y+c.h;
    },
  };
})(window);
