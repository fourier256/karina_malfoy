'use strict';
/* modal_slideshow.js — modal 레이어용 슬라이드쇼 뷰.
 *  DrawSlideshow가 그린 (0,0) 기준 뷰포트 버퍼를 모달 프레임 안 중앙에 blit한다.
 *  수업 등에서 set_slideshow_visible + set_slide로 노출.
 *  프레임 없이 꽉 찬 슬라이드쇼를 원하면 config로 frameless 옵션을 줄 수도 있으나,
 *  일단 모달 프레임 안에 넣는 기본형으로 둔다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { strokeBox } = C;

  const Frame = () => global.ChipModalFrame;

  global.ModalSlideshow = {
    color:'rgba(180,220,255,0.9)',
    draw(ctx){
      const o = Frame().origin();
      Frame().draw(ctx, o.x, o.y, false, false);   // 슬라이드쇼는 보통 닫기 버튼 없이 연출 흐름
      const buf = global.DrawSlideshow.render();
      // 프레임 안 중앙 정렬
      const dx = o.x + (Frame().W - buf.width)/2;
      const dy = o.y + (Frame().H - buf.height)/2 - 1;
      ctx.drawImage(buf, dx, dy);
      strokeBox(ctx, o.x, o.y, Frame().W, Frame().H, this.color);
    },
    // 슬라이드쇼는 연출 흐름이 제어하므로 입력 히트는 기본적으로 없음.
    hitClose(){ return false; },
  };
})(window);
